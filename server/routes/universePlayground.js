import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { sendUniverseError } from '../lib/universe/http.js';
import { isSafeId } from '../lib/universe/missions.js';
import {
  CREW_MISSION_ID_SET,
  CREW_ROLE_ID_SET,
  MATHS_BAND_ID_SET,
  formatCoopStewardName,
  resolveVerifiedClassmateUids
} from '../lib/universe/crewCommon.js';
import {
  PLAYGROUND_VERSION,
  GOAL_REWARDS,
  claimPlanet,
  initialPlaygroundState,
  runWeeklyUniverseEvent,
  sendPlanetaryAid
} from '../../src/features/universe/playground/playgroundModel.js';
import { PLANET_GALAXY_MAP, UNIVERSE_GALAXIES, selectBalancedPlanet } from '../lib/universe/planetAllocation.js';
import { buildAstronomyBulletin, getCachedDonkiSpaceWeather } from '../lib/universe/realPhysicsHazards.js';
import { buildLearnerContext } from '../lib/universe/learnerContext.js';
import { generateUniverseMission } from '../lib/universe/architect.js';
import {
  FACILITY_RULES,
  completeMissionWithEvidence,
  computeDevelopmentStage,
  unlockFacilityServer
} from '../lib/universe/livingProgression.js';
import { simulateSpaceshipDesign } from '../../src/features/universe/lab/spaceshipSim.js';
import { CREW_CREDITS, CREW_GALAXIES, galaxyInfo, missionById } from '../../src/features/universe/playground/crewMissions.js';
import { BUILD_CREDITS } from '../../src/features/universe/playground/missionBuilds.js';
import { MATHS_CHALLENGES, MATHS_CREDITS } from '../../src/features/universe/playground/mathsChallenges.js';
import { GALAXY_COMPLETE_CREDITS, SUIT_COLORS, characterById, galaxyProgress } from '../../src/features/universe/playground/journey.js';
import {
  UNIVERSE_SEASON,
  getSeason2StartMs,
  isBeforeSeason2Start,
  isPlaygroundVisibleInActiveSeason,
  isSeason2Active,
  loadOrResetPlaygroundState,
  rejectOutdatedSeasonWrite
} from '../lib/universe/season.js';

const MAX_PLANETS = 32;
const MAX_LOG_ENTRIES = 30;
const MAX_JOURNEY_MATHS = 128;
const MAX_JOURNEY_BYTES = 16384;
const MAX_STRETCH_WINS = 32;
const MAX_REFLECTIONS = 24;
const MAX_REFLECTION_TEXT = 300;
const VALID_ATMOSPHERES = new Set(['thin', 'toxic', 'breathable', 'shielded']);
const VALID_ACCOMMODATION_KEYS = Object.freeze([
  'tts',
  'untimed',
  'calmVisuals',
  'readableType',
  'hideStrategySpoilers'
]);
const VALID_HAZARD_MODES = new Set(['storm', 'frost', 'blizzard', 'supercell']);

const KNOWN_PARTS = {
  hull: new Set(['lightweight-alloy', 'composite-frame', 'titanium-hull']),
  propulsion: new Set(['ion-thruster', 'chemical-booster', 'plasma-drive']),
  power: new Set(['solar-array', 'rtg-core', 'fusion-microcell']),
  shield: new Set(['thermal-shield', 'radiation-canopy', 'oxygen-scrubber'])
};

const GOAL_CREDIT_MAP = new Map(GOAL_REWARDS.map((g) => [g.id, g.credits]));
const VALID_MATHS_CHALLENGE_IDS = new Set(MATHS_CHALLENGES.map((c) => c.id));
const VALID_SUIT_COLORS = new Set(SUIT_COLORS);

function playgroundDocRef(db, orgId, uid) {
  return db.collection('orgs').doc(orgId).collection('universePlayground').doc(uid);
}

function clampStat(val, fallback = 30) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function sanitizeActiveHazard(rawHazard) {
  if (!rawHazard || typeof rawHazard !== 'object' || Array.isArray(rawHazard)) return null;
  const rawName = typeof rawHazard.name === 'string' && rawHazard.name.trim()
    ? rawHazard.name
    : (typeof rawHazard.title === 'string' && rawHazard.title.trim() ? rawHazard.title : 'Planetary Hazard');
  const rawSummary = typeof rawHazard.summary === 'string'
    ? rawHazard.summary
    : (typeof rawHazard.desc === 'string' ? rawHazard.desc : '');
  const rawDamage = rawHazard.damage !== undefined ? Number(rawHazard.damage) : Number(rawHazard.penalty);
  const damage = Number.isFinite(rawDamage) ? Math.max(0, Math.min(50, Math.round(rawDamage))) : 10;
  return {
    id: isSafeId(rawHazard.id) ? rawHazard.id : 'solar-flare',
    type: isSafeId(rawHazard.type) ? rawHazard.type : 'solar-flare',
    name: rawName.slice(0, 80),
    summary: rawSummary.slice(0, 240),
    recommendedRole: typeof rawHazard.recommendedRole === 'string' ? rawHazard.recommendedRole.slice(0, 64) : 'Safety Officer',
    week: Number.isInteger(rawHazard.week) && rawHazard.week >= 1 ? rawHazard.week : 1,
    damage
  };
}

function sanitizePlanetRecord(pid, rawPlanet) {
  if (!isSafeId(pid) || !rawPlanet || typeof rawPlanet !== 'object' || Array.isArray(rawPlanet)) {
    return null;
  }
  const activeHazard = sanitizeActiveHazard(rawPlanet.activeHazard);

  return {
    planetId: pid,
    habitability: clampStat(rawPlanet.habitability, 35),
    biodiversity: clampStat(rawPlanet.biodiversity, 10),
    shielding: clampStat(rawPlanet.shielding, 20),
    research: clampStat(rawPlanet.research, 15),
    atmosphere: VALID_ATMOSPHERES.has(rawPlanet.atmosphere) ? rawPlanet.atmosphere : 'thin',
    discoveredSpecies: Array.isArray(rawPlanet.discoveredSpecies)
      ? rawPlanet.discoveredSpecies.filter(isSafeId).slice(0, 20)
      : [],
    cultivatedSpecies: Array.isArray(rawPlanet.cultivatedSpecies)
      ? rawPlanet.cultivatedSpecies.filter(isSafeId).slice(0, 20)
      : [],
    features: Array.isArray(rawPlanet.features)
      ? rawPlanet.features.filter(isSafeId).slice(0, 20)
      : [],
    activeHazard
  };
}

function sanitizeSavedShips(rawShips) {
  if (!Array.isArray(rawShips)) return [];
  const sanitized = [];
  for (const ship of rawShips) {
    if (!ship || typeof ship !== 'object' || Array.isArray(ship)) continue;
    if (!isSafeId(ship.id) || ship.id.length > 80) continue;
    if (!Number.isInteger(ship.version) || ship.version < 1) continue;
    if (typeof ship.name !== 'string' || !ship.name.trim() || ship.name.length > 80) continue;
    if (typeof ship.purpose !== 'string' || ship.purpose.length > 120) continue;
    if (!Number.isInteger(ship.passengers) || ship.passengers < 1 || ship.passengers > 12) continue;

    const parts = ship.parts;
    if (!parts || typeof parts !== 'object' || Array.isArray(parts)) continue;
    if (!KNOWN_PARTS.hull.has(parts.hull)) continue;
    if (!KNOWN_PARTS.propulsion.has(parts.propulsion)) continue;
    if (!KNOWN_PARTS.power.has(parts.power)) continue;
    if (!KNOWN_PARTS.shield.has(parts.shield)) continue;

    const sim = ship.simulation;
    if (!sim || typeof sim !== 'object' || Array.isArray(sim)) continue;
    const diagnostics = Array.isArray(sim.diagnostics)
      ? sim.diagnostics.slice(0, 6).filter((d) => typeof d === 'string').map((d) => d.slice(0, 200))
      : [];
    const metrics = (sim.metrics && typeof sim.metrics === 'object' && !Array.isArray(sim.metrics)) ? {
      totalMassKg: Number(sim.metrics.totalMassKg) || 0,
      thrustToWeightRatio: Number(sim.metrics.thrustToWeightRatio) || 0,
      powerOutputKw: Number(sim.metrics.powerOutputKw) || 0,
      powerDrawKw: Number(sim.metrics.powerDrawKw) || 0,
      powerBalanceKw: Number(sim.metrics.powerBalanceKw) || 0,
      deltaVKms: Number(sim.metrics.deltaVKms) || 0,
      shieldRating: Number(sim.metrics.shieldRating) || 0,
      maxSafePassengers: Number(sim.metrics.maxSafePassengers) || 0
    } : {};

    const reflection = typeof ship.reflection === 'string' ? ship.reflection.slice(0, 500) : '';
    const savedAt = typeof ship.savedAt === 'string' && !isNaN(Date.parse(ship.savedAt))
      ? ship.savedAt
      : new Date().toISOString();

    sanitized.push({
      id: ship.id,
      version: ship.version,
      name: ship.name.trim(),
      purpose: ship.purpose,
      passengers: ship.passengers,
      parts: {
        hull: parts.hull,
        propulsion: parts.propulsion,
        power: parts.power,
        shield: parts.shield
      },
      simulation: {
        passed: Boolean(sim.passed),
        metrics,
        diagnostics
      },
      reflection,
      savedAt
    });

    if (sanitized.length >= 20) break;
  }
  return sanitized;
}

function isSafeAidId(id) {
  if (typeof id !== 'string' || id.length < 1 || id.length > 140) return false;
  return /^[a-zA-Z0-9_:-]+$/.test(id);
}

function isSafeShortId(id) {
  return isSafeId(id) && id.length <= 64;
}

function sanitizeShortIdList(raw, maxItems = 64) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (!isSafeShortId(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeCrewMissions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [missionId, rec] of Object.entries(raw)) {
    if (!CREW_MISSION_ID_SET.has(missionId)) continue;
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;

    const status = rec.status === 'success' ? 'success' : 'attempted';
    const rawAttempts = Number(rec.attempts);
    const attempts = Number.isFinite(rawAttempts)
      ? Math.max(0, Math.min(999, Math.round(rawAttempts)))
      : 0;

    const rolesWon = [];
    const seenRoles = new Set();
    if (Array.isArray(rec.rolesWon)) {
      for (const r of rec.rolesWon) {
        if (CREW_ROLE_ID_SET.has(r) && !seenRoles.has(r)) {
          seenRoles.add(r);
          rolesWon.push(r);
        }
      }
    }

    const entry = {
      status,
      attempts,
      rolesWon
    };

    if (CREW_ROLE_ID_SET.has(rec.lastRole)) {
      entry.lastRole = rec.lastRole;
    } else if (rolesWon.length > 0) {
      entry.lastRole = rolesWon[rolesWon.length - 1];
    }

    if (rec.wonAt !== undefined && rec.wonAt !== null) {
      const wonAtNum = Number(rec.wonAt);
      if (Number.isFinite(wonAtNum) && wonAtNum > 0) {
        entry.wonAt = Math.round(wonAtNum);
      }
    }

    if (typeof rec.built === 'boolean') {
      entry.built = rec.built;
    }

    if (rec.builtAt !== undefined && rec.builtAt !== null) {
      const builtAtNum = Number(rec.builtAt);
      if (Number.isFinite(builtAtNum) && builtAtNum > 0) {
        entry.builtAt = Math.round(builtAtNum);
      }
    }

    clean[missionId] = entry;
  }
  return clean;
}

function sanitizeBuildLayouts(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  let planetCount = 0;
  for (const [planetId, entry] of Object.entries(raw)) {
    if (planetCount >= MAX_PLANETS) break;
    if (!isSafeId(planetId)) continue;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;

    const cleanItems = [];
    if (Array.isArray(entry.items)) {
      for (const item of entry.items) {
        if (cleanItems.length >= 80) break;
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        if (!isSafeShortId(item.partId)) continue;
        const xNum = Number(item.x);
        const zNum = Number(item.z);
        if (!Number.isFinite(xNum) || !Number.isFinite(zNum)) continue;
        const rotNum = item.rot === undefined || item.rot === null ? 0 : Number(item.rot);
        const rot = Number.isFinite(rotNum) ? Math.max(0, Math.min(3, Math.round(rotNum))) : 0;
        cleanItems.push({
          partId: item.partId,
          x: Math.max(0, Math.min(8, Math.round(xNum))),
          z: Math.max(0, Math.min(8, Math.round(zNum))),
          rot
        });
      }
    }

    let savedAt;
    if (typeof entry.savedAt === 'string' && !Number.isNaN(Date.parse(entry.savedAt))) {
      savedAt = entry.savedAt.slice(0, 64);
    } else if (typeof entry.savedAt === 'number' && Number.isFinite(entry.savedAt) && entry.savedAt > 0) {
      savedAt = Math.round(entry.savedAt);
    } else {
      savedAt = new Date().toISOString();
    }

    clean[planetId] = { items: cleanItems, savedAt };
    planetCount += 1;
  }
  return clean;
}

function sanitizePositiveTs(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function sanitizeClassmateName(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\u0000-\u001f\u007f@]/g, '').trim().slice(0, 20);
  return cleaned;
}

function sanitizeReflectionText(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\S+@\S+\.\S+/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_REFLECTION_TEXT);
}

export function sanitizeJourney(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};

  // 1. character: { id, suit }
  if (raw.character && typeof raw.character === 'object' && !Array.isArray(raw.character)) {
    const base = characterById(raw.character.id);
    if (base) {
      const suit = VALID_SUIT_COLORS.has(raw.character.suit) ? raw.character.suit : base.suit;
      out.character = { id: base.id, suit };
    }
  }

  // 2. active galaxyId
  if (typeof raw.active === 'string' && galaxyInfo(raw.active)) {
    out.active = raw.active;
  }

  // 3. landed: { [galaxyId]: true }
  if (raw.landed && typeof raw.landed === 'object' && !Array.isArray(raw.landed)) {
    const landed = {};
    for (const [gid, v] of Object.entries(raw.landed)) {
      if (v === true && galaxyInfo(gid)) landed[gid] = true;
    }
    if (Object.keys(landed).length > 0) out.landed = landed;
  }

  // 4. crews: { [galaxyId]: { roleId, classmates: [{ name, roleId }] } }
  if (raw.crews && typeof raw.crews === 'object' && !Array.isArray(raw.crews)) {
    const crews = {};
    for (const [gid, rec] of Object.entries(raw.crews)) {
      if (!galaxyInfo(gid) || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
      const roleId = CREW_ROLE_ID_SET.has(rec.roleId) ? rec.roleId : null;
      const classmates = [];
      if (Array.isArray(rec.classmates)) {
        for (const m of rec.classmates) {
          if (classmates.length >= 6) break;
          if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
          const name = sanitizeClassmateName(m.name);
          if (!name || !CREW_ROLE_ID_SET.has(m.roleId)) continue;
          classmates.push({ name, roleId: m.roleId });
        }
      }
      crews[gid] = { roleId, classmates };
    }
    if (Object.keys(crews).length > 0) out.crews = crews;
  }

  // 5. crewWins: { [missionId]: timestamp } (tracks Journey-played crew wins separately from legacy crewMissions)
  if (raw.crewWins && typeof raw.crewWins === 'object' && !Array.isArray(raw.crewWins)) {
    const crewWins = {};
    for (const [mid, ts] of Object.entries(raw.crewWins)) {
      if (!CREW_MISSION_ID_SET.has(mid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) crewWins[mid] = cleanTs;
    }
    if (Object.keys(crewWins).length > 0) out.crewWins = crewWins;
  }

  // 6. stories: { [galaxyId]: { sceneId?, segment?, decisions?, skipped? } }
  if (raw.stories && typeof raw.stories === 'object' && !Array.isArray(raw.stories)) {
    const stories = {};
    for (const [gid, entry] of Object.entries(raw.stories)) {
      if (!galaxyInfo(gid) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const cleanEntry = {};
      if (typeof entry.sceneId === 'string' && isSafeShortId(entry.sceneId)) {
        cleanEntry.sceneId = entry.sceneId;
      }
      if (entry.segment !== undefined && entry.segment !== null) {
        const seg = Number(entry.segment);
        if (Number.isInteger(seg) && seg >= 0 && seg <= 200) {
          cleanEntry.segment = seg;
        }
      }
      if (entry.decisions && typeof entry.decisions === 'object' && !Array.isArray(entry.decisions)) {
        const decisions = {};
        let count = 0;
        for (const [dk, dv] of Object.entries(entry.decisions)) {
          if (count >= 20) break;
          if (isSafeShortId(dk) && typeof dv === 'string' && isSafeShortId(dv)) {
            decisions[dk] = dv;
            count += 1;
          }
        }
        if (count > 0) cleanEntry.decisions = decisions;
      }
      if (entry.skipped === true) cleanEntry.skipped = true;
      if (Object.keys(cleanEntry).length > 0) stories[gid] = cleanEntry;
    }
    if (Object.keys(stories).length > 0) out.stories = stories;
  }

  // 7. labs: { [planetId]: timestamp }
  if (raw.labs && typeof raw.labs === 'object' && !Array.isArray(raw.labs)) {
    const labs = {};
    let count = 0;
    for (const [pid, ts] of Object.entries(raw.labs)) {
      if (count >= MAX_PLANETS) break;
      if (!isSafeShortId(pid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) {
        labs[pid] = cleanTs;
        count += 1;
      }
    }
    if (count > 0) out.labs = labs;
  }

  // 8. kits: { [missionId]: true }
  if (raw.kits && typeof raw.kits === 'object' && !Array.isArray(raw.kits)) {
    const kits = {};
    for (const [mid, v] of Object.entries(raw.kits)) {
      if (v === true && CREW_MISSION_ID_SET.has(mid)) kits[mid] = true;
    }
    if (Object.keys(kits).length > 0) out.kits = kits;
  }

  // 9. storms: { [planetId]: { best, runs, lastAt, allWindsPassed?, hazardMode? } }
  if (raw.storms && typeof raw.storms === 'object' && !Array.isArray(raw.storms)) {
    const storms = {};
    let count = 0;
    for (const [pid, rec] of Object.entries(raw.storms)) {
      if (count >= MAX_PLANETS) break;
      if (!isSafeShortId(pid) || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
      const bestNum = Number(rec.best);
      if (!Number.isFinite(bestNum)) continue;
      const best = Math.max(0, Math.min(100, Math.round(bestNum)));
      const runsNum = Number(rec.runs);
      const runs = Number.isFinite(runsNum) ? Math.max(0, Math.min(10_000, Math.round(runsNum))) : 1;
      const lastAt = sanitizePositiveTs(rec.lastAt) ?? Date.now();
      const entry = { best, runs, lastAt };
      if (rec.allWindsPassed === true) entry.allWindsPassed = true;
      if (typeof rec.hazardMode === 'string' && VALID_HAZARD_MODES.has(rec.hazardMode)) {
        entry.hazardMode = rec.hazardMode;
      }
      storms[pid] = entry;
      count += 1;
    }
    if (count > 0) out.storms = storms;
  }

  // 10. maths: { [mathsOrPlanetStepId]: timestamp }
  if (raw.maths && typeof raw.maths === 'object' && !Array.isArray(raw.maths)) {
    const maths = {};
    let count = 0;
    for (const [mid, ts] of Object.entries(raw.maths)) {
      if (count >= MAX_JOURNEY_MATHS) break;
      if (!isSafeShortId(mid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) {
        maths[mid] = cleanTs;
        count += 1;
      }
    }
    if (count > 0) out.maths = maths;
  }

  // 11. galaxiesRewarded: { [galaxyId]: timestamp } (pay-once galaxy completion bonus)
  if (raw.galaxiesRewarded && typeof raw.galaxiesRewarded === 'object' && !Array.isArray(raw.galaxiesRewarded)) {
    const galaxiesRewarded = {};
    for (const [gid, ts] of Object.entries(raw.galaxiesRewarded)) {
      if (!galaxyInfo(gid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) galaxiesRewarded[gid] = cleanTs;
    }
    if (Object.keys(galaxiesRewarded).length > 0) out.galaxiesRewarded = galaxiesRewarded;
  }

  // 12. accommodations: { tts?, untimed?, calmVisuals?, readableType?, hideStrategySpoilers? }
  if (raw.accommodations && typeof raw.accommodations === 'object' && !Array.isArray(raw.accommodations)) {
    const accommodations = {};
    for (const key of VALID_ACCOMMODATION_KEYS) {
      if (typeof raw.accommodations[key] === 'boolean') {
        accommodations[key] = raw.accommodations[key];
      }
    }
    if (Object.keys(accommodations).length > 0) out.accommodations = accommodations;
  }

  // 13. compacted: { [galaxyId]: timestamp } (galaxies unlocked via Readiness Challenge)
  if (raw.compacted && typeof raw.compacted === 'object' && !Array.isArray(raw.compacted)) {
    const compacted = {};
    for (const [gid, ts] of Object.entries(raw.compacted)) {
      if (!galaxyInfo(gid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) compacted[gid] = cleanTs;
    }
    if (Object.keys(compacted).length > 0) out.compacted = compacted;
  }

  // 14. stretchWins: { [stretchId]: timestamp } (Architect Stretch mastery records)
  if (raw.stretchWins && typeof raw.stretchWins === 'object' && !Array.isArray(raw.stretchWins)) {
    const stretchWins = {};
    let count = 0;
    for (const [sid, ts] of Object.entries(raw.stretchWins)) {
      if (count >= MAX_STRETCH_WINS) break;
      if (!isSafeShortId(sid)) continue;
      const cleanTs = sanitizePositiveTs(ts);
      if (cleanTs !== null) {
        stretchWins[sid] = cleanTs;
        count += 1;
      }
    }
    if (count > 0) out.stretchWins = stretchWins;
  }

  // 15. reflections: { [key]: { text, at } } (bounded, PII-stripped learner reflections)
  if (raw.reflections && typeof raw.reflections === 'object' && !Array.isArray(raw.reflections)) {
    const reflections = {};
    let count = 0;
    for (const [rKey, rec] of Object.entries(raw.reflections)) {
      if (count >= MAX_REFLECTIONS) break;
      if (!isSafeShortId(rKey) || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
      const text = sanitizeReflectionText(rec.text);
      if (!text) continue;
      const at = sanitizePositiveTs(rec.at) ?? Date.now();
      reflections[rKey] = { text, at };
      count += 1;
    }
    if (count > 0) out.reflections = reflections;
  }

  if (Object.keys(out).length === 0) return {};
  if (Buffer.byteLength(JSON.stringify(out), 'utf8') > MAX_JOURNEY_BYTES) return null;
  return out;
}

function mergeTimestampMap(existingMap, incomingMap, maxKeys) {
  const merged = {};
  const add = (src) => {
    if (!src || typeof src !== 'object') return;
    for (const [k, ts] of Object.entries(src)) {
      if (merged[k] === undefined && Object.keys(merged).length >= maxKeys) break;
      merged[k] = merged[k] !== undefined ? Math.min(merged[k], ts) : ts;
    }
  };
  add(existingMap);
  add(incomingMap);
  return Object.keys(merged).length > 0 ? merged : null;
}

function mergeBoolMap(existingMap, incomingMap) {
  const merged = { ...(existingMap || {}), ...(incomingMap || {}) };
  return Object.keys(merged).length > 0 ? merged : null;
}

export function mergeJourneyState(existingRaw, incomingRaw) {
  const existing = sanitizeJourney(existingRaw);
  const incoming = sanitizeJourney(incomingRaw);
  if (!existing && !incoming) return null;
  if (!incoming) return existing;
  if (!existing) return incoming;

  const out = {};
  const character = incoming.character || existing.character;
  if (character) out.character = character;
  const active = incoming.active || existing.active;
  if (active) out.active = active;

  const landed = mergeBoolMap(existing.landed, incoming.landed);
  if (landed) out.landed = landed;

  const crews = { ...(existing.crews || {}), ...(incoming.crews || {}) };
  if (Object.keys(crews).length > 0) out.crews = crews;

  const crewWins = mergeTimestampMap(existing.crewWins, incoming.crewWins, 16);
  if (crewWins) out.crewWins = crewWins;

  const stories = { ...(existing.stories || {}), ...(incoming.stories || {}) };
  if (Object.keys(stories).length > 0) out.stories = stories;

  const labs = mergeTimestampMap(existing.labs, incoming.labs, MAX_PLANETS);
  if (labs) out.labs = labs;

  const kits = mergeBoolMap(existing.kits, incoming.kits);
  if (kits) out.kits = kits;

  const storms = {};
  for (const pid of new Set([...Object.keys(existing.storms || {}), ...Object.keys(incoming.storms || {})])) {
    if (Object.keys(storms).length >= MAX_PLANETS) break;
    const a = existing.storms?.[pid];
    const b = incoming.storms?.[pid];
    if (a && b) {
      const mergedStorm = {
        best: Math.max(a.best, b.best),
        runs: Math.max(a.runs, b.runs),
        lastAt: Math.max(a.lastAt, b.lastAt)
      };
      if (a.allWindsPassed === true || b.allWindsPassed === true) {
        mergedStorm.allWindsPassed = true;
      }
      const mode = b.hazardMode || a.hazardMode;
      if (mode) mergedStorm.hazardMode = mode;
      storms[pid] = mergedStorm;
    } else {
      storms[pid] = b || a;
    }
  }
  if (Object.keys(storms).length > 0) out.storms = storms;

  const maths = mergeTimestampMap(existing.maths, incoming.maths, MAX_JOURNEY_MATHS);
  if (maths) out.maths = maths;

  const galaxiesRewarded = mergeTimestampMap(existing.galaxiesRewarded, incoming.galaxiesRewarded, 16);
  if (galaxiesRewarded) out.galaxiesRewarded = galaxiesRewarded;

  const accommodations = mergeBoolMap(existing.accommodations, incoming.accommodations);
  if (accommodations) out.accommodations = accommodations;

  const compacted = mergeTimestampMap(existing.compacted, incoming.compacted, 16);
  if (compacted) out.compacted = compacted;

  const stretchWins = mergeTimestampMap(existing.stretchWins, incoming.stretchWins, MAX_STRETCH_WINS);
  if (stretchWins) out.stretchWins = stretchWins;

  const reflections = {};
  for (const rKey of new Set([...Object.keys(existing.reflections || {}), ...Object.keys(incoming.reflections || {})])) {
    if (Object.keys(reflections).length >= MAX_REFLECTIONS) break;
    const a = existing.reflections?.[rKey];
    const b = incoming.reflections?.[rKey];
    if (a && b) {
      reflections[rKey] = b.at >= a.at ? b : a;
    } else {
      reflections[rKey] = b || a;
    }
  }
  if (Object.keys(reflections).length > 0) out.reflections = reflections;

  return sanitizeJourney(out) || existing;
}

export function sanitizePlaygroundState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version !== PLAYGROUND_VERSION) return null;
  if (!Number.isInteger(raw.credits) || raw.credits < 0 || raw.credits > 1_000_000) return null;
  if (!isSafeId(raw.claimedPlanetId)) return null;
  if (!Number.isInteger(raw.week) || raw.week < 1 || raw.week > 10_000) return null;
  if (!raw.planets || typeof raw.planets !== 'object' || Array.isArray(raw.planets)) return null;
  const planetEntries = Object.entries(raw.planets);
  if (planetEntries.length > MAX_PLANETS) return null;

  const cleanPlanets = {};
  for (const [pid, pVal] of planetEntries) {
    const cleanP = sanitizePlanetRecord(pid, pVal);
    if (!cleanP) return null;
    cleanPlanets[pid] = cleanP;
  }

  let cleanCompletedGoals = [];
  if (Array.isArray(raw.completedGoals)) {
    const seenGoalIds = new Set();
    for (const g of raw.completedGoals) {
      const gid = typeof g === 'string' ? g : g?.goalId;
      if (!gid || typeof gid !== 'string' || !isSafeId(gid)) return null;
      if (seenGoalIds.has(gid)) return null; // Reject duplicate goalId
      seenGoalIds.add(gid);
    }
    cleanCompletedGoals = raw.completedGoals.slice(-100);
  }

  const crewRole = CREW_ROLE_ID_SET.has(raw.crewRole) ? raw.crewRole : null;
  const mathsBand = MATHS_BAND_ID_SET.has(raw.mathsBand) ? raw.mathsBand : null;
  const journey = raw.journey !== undefined ? sanitizeJourney(raw.journey) : undefined;
  if (raw.journey !== undefined && journey === null) return null;

  return {
    version: PLAYGROUND_VERSION,
    credits: raw.credits,
    claimedPlanetId: raw.claimedPlanetId,
    completedGoals: cleanCompletedGoals,
    syncedSparkGoalIds: Array.isArray(raw.syncedSparkGoalIds)
      ? raw.syncedSparkGoalIds.filter(isSafeId).slice(-100)
      : [],
    aidedThisWeek: Array.isArray(raw.aidedThisWeek)
      ? raw.aidedThisWeek.filter(isSafeAidId).slice(0, 20)
      : [],
    week: raw.week,
    weeklyBulletin: Array.isArray(raw.weeklyBulletin) ? raw.weeklyBulletin.slice(0, 10) : [],
    captainsLog: Array.isArray(raw.captainsLog) ? raw.captainsLog.slice(0, MAX_LOG_ENTRIES) : [],
    savedShips: sanitizeSavedShips(raw.savedShips),
    crewMissions: sanitizeCrewMissions(raw.crewMissions),
    ...(crewRole ? { crewRole } : {}),
    buildLayouts: sanitizeBuildLayouts(raw.buildLayouts),
    buildSeenParts: sanitizeShortIdList(raw.buildSeenParts, 64),
    mathsSolved: sanitizeShortIdList(raw.mathsSolved, 64),
    ...(mathsBand ? { mathsBand } : {}),
    ...(journey !== undefined ? { journey } : {}),
    planets: cleanPlanets
  };
}

const MAX_LEDGER_ENTRIES = 200;

function emptyCreditLedger() {
  return {
    goals: [],
    spark: [],
    aid: [],
    crewWins: [],
    builds: [],
    maths: [],
    galaxies: []
  };
}

function capLedgerList(list, max = MAX_LEDGER_ENTRIES) {
  const unique = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    if (typeof item !== 'string' || !item || seen.has(item)) continue;
    seen.add(item);
    unique.push(item);
  }
  return unique.length > max ? unique.slice(unique.length - max) : unique;
}

function isStoredCreditLedger(raw) {
  return Boolean(raw && typeof raw === 'object' && !Array.isArray(raw));
}

function sanitizeCreditLedger(raw) {
  if (!isStoredCreditLedger(raw)) return emptyCreditLedger();
  return {
    goals: capLedgerList(raw.goals),
    spark: capLedgerList(raw.spark),
    aid: capLedgerList(raw.aid),
    crewWins: capLedgerList(raw.crewWins),
    builds: capLedgerList(raw.builds),
    maths: capLedgerList(raw.maths),
    galaxies: capLedgerList(raw.galaxies)
  };
}

function seedCreditLedgerFromExisting(existing = {}) {
  const existingWeek = Number.isInteger(existing?.week) && existing.week >= 1 ? existing.week : 1;
  const goals = (Array.isArray(existing.completedGoals) ? existing.completedGoals : [])
    .map((g) => (typeof g === 'string' ? g : g?.goalId))
    .filter((id) => typeof id === 'string' && GOAL_CREDIT_MAP.has(id));

  const spark = (Array.isArray(existing.syncedSparkGoalIds) ? existing.syncedSparkGoalIds : [])
    .filter((id) => typeof id === 'string' && id.trim().length > 0);

  const aid = (Array.isArray(existing.aidedThisWeek) ? existing.aidedThisWeek : [])
    .filter((id) => typeof id === 'string' && id.trim().length > 0)
    .map((id) => `${existingWeek}:${id}`);

  const crewWins = [];
  const builds = [];
  const existingCrewMissions =
    existing.crewMissions && typeof existing.crewMissions === 'object' ? existing.crewMissions : {};
  for (const [missionId, rec] of Object.entries(existingCrewMissions)) {
    if (!missionById(missionId)) continue;
    if (rec?.status === 'success') crewWins.push(missionId);
    if (rec?.built === true && rec?.status === 'success') builds.push(missionId);
  }

  const maths = (Array.isArray(existing.mathsSolved) ? existing.mathsSolved : [])
    .filter((id) => typeof id === 'string' && VALID_MATHS_CHALLENGE_IDS.has(id));

  const galaxies = Object.keys(
    existing.journey?.galaxiesRewarded && typeof existing.journey.galaxiesRewarded === 'object'
      ? existing.journey.galaxiesRewarded
      : {}
  ).filter((gid) => Boolean(galaxyInfo(gid)));

  return sanitizeCreditLedger({ goals, spark, aid, crewWins, builds, maths, galaxies });
}

function resolveCreditLedger(existing = {}) {
  return isStoredCreditLedger(existing?.creditLedger)
    ? sanitizeCreditLedger(existing.creditLedger)
    : seedCreditLedgerFromExisting(existing);
}

export function defaultMinWeekGapHours() {
  const raw = process.env.UNIVERSE_MIN_WEEK_GAP_HOURS;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function preserveStoredPlanetHazards(existingPlanets, incomingPlanets) {
  const storedMap = existingPlanets && typeof existingPlanets === 'object' ? existingPlanets : {};
  const result = {};
  for (const [pid, cleanPlanet] of Object.entries(incomingPlanets || {})) {
    const storedHazard = sanitizeActiveHazard(storedMap[pid]?.activeHazard);
    // Client may only clear a stored hazard (null when resolving); it may never create or edit one.
    const authoritativeHazard = storedHazard && cleanPlanet.activeHazard === null ? null : storedHazard;
    result[pid] = {
      ...cleanPlanet,
      activeHazard: authoritativeHazard
    };
  }
  return result;
}

function hasStoredHazardForWeek(existing, planetId, week) {
  if (!existing || typeof existing !== 'object' || !planetId) return false;
  const storedPlanet = existing.planets && typeof existing.planets === 'object' ? existing.planets[planetId] : null;
  if (!storedPlanet?.activeHazard || typeof storedPlanet.activeHazard !== 'object') return false;
  const hazardWeek = Number.isInteger(storedPlanet.activeHazard.week) ? storedPlanet.activeHazard.week : null;
  return hazardWeek === week;
}

function preserveServerFields(
  existing = {},
  nextState = {},
  callerDisplayName = '',
  { creditLedger = null, weekAdvancedAt } = {}
) {
  const labelCandidate = callerDisplayName || existing?.stewardLabel || '';
  const stewardLabel = labelCandidate ? formatCoopStewardName(labelCandidate, 'Classmate') : (existing?.stewardLabel || 'Classmate');
  const {
    creditLedger: _ignoredClientLedger,
    weekAdvancedAt: _ignoredClientWeekAdvancedAt,
    ...safeNextState
  } = nextState || {};
  const preservedLedger = creditLedger
    ? sanitizeCreditLedger(creditLedger)
    : (isStoredCreditLedger(existing?.creditLedger) ? sanitizeCreditLedger(existing.creditLedger) : null);
  const existingWeekAdvancedAt =
    typeof existing?.weekAdvancedAt === 'number' && Number.isFinite(existing.weekAdvancedAt) && existing.weekAdvancedAt > 0
      ? existing.weekAdvancedAt
      : null;
  const preservedWeekAdvancedAt =
    typeof weekAdvancedAt === 'number' && Number.isFinite(weekAdvancedAt) && weekAdvancedAt > 0
      ? Math.round(weekAdvancedAt)
      : (weekAdvancedAt === null ? null : existingWeekAdvancedAt);
  return {
    ...safeNextState,
    stewardLabel,
    unlockedFacilities: Array.isArray(existing?.unlockedFacilities) ? existing.unlockedFacilities : [],
    completedMissionIds: Array.isArray(existing?.completedMissionIds) ? existing.completedMissionIds : [],
    verifiedCompetencies: Array.isArray(existing?.verifiedCompetencies) ? existing.verifiedCompetencies : [],
    developmentStage: existing?.developmentStage || 'initial_settlement',
    developmentHistory: Array.isArray(existing?.developmentHistory) ? existing.developmentHistory : [],
    missionHistory: Array.isArray(existing?.missionHistory) ? existing.missionHistory : [],
    ...(preservedLedger ? { creditLedger: preservedLedger } : {}),
    ...(preservedWeekAdvancedAt !== null ? { weekAdvancedAt: preservedWeekAdvancedAt } : {})
  };
}

async function resolvePeerStewardName(db, peerUid, pgData) {
  if (typeof pgData?.stewardLabel === 'string' && pgData.stewardLabel.trim() && pgData.stewardLabel !== 'Classmate') {
    return formatCoopStewardName(pgData.stewardLabel, 'Classmate');
  }
  try {
    const userRef = db.collection('users')?.doc?.(peerUid);
    if (typeof userRef?.get === 'function') {
      const uSnap = await userRef.get();
      if (uSnap?.exists) {
        const rawName = uSnap.data()?.displayName || '';
        if (rawName && !String(rawName).includes('@')) {
          return formatCoopStewardName(rawName, 'Classmate');
        }
      }
    }
  } catch {
    // Non-fatal fallback to privacy-safe label
  }
  return formatCoopStewardName(pgData?.stewardLabel || '', 'Classmate');
}

export function createUniversePlaygroundRouter({
  getDb = getFirestore,
  getMinWeekGapHours = defaultMinWeekGapHours,
  now = () => Date.now(),
  getSpaceWeather = getCachedDonkiSpaceWeather
} = {}) {
  const router = Router();

  function resolveMinWeekGapMs() {
    const hours = Number(getMinWeekGapHours());
    return Number.isFinite(hours) && hours > 0 ? hours * 60 * 60 * 1000 : 0;
  }

  function withSeasonDoc(doc, season2Active) {
    return season2Active ? { ...doc, season: UNIVERSE_SEASON } : doc;
  }

  router.get('/', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to access your Universe Playground.');
    }

    try {
      const db = getDb();
      const nowMs = now();
      const season2Active = isSeason2Active(nowMs);
      const ref = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs,
        initializeIfMissing: season2Active
      });

      if (!loaded.exists) {
        const starter = preserveServerFields({}, initialPlaygroundState('thalassa'), caller.displayName, {
          creditLedger: emptyCreditLedger()
        });
        await ref.set({ ...starter, updatedAt: new Date(nowMs).toISOString() });
        return res.status(200).json({ state: starter, source: 'initialized' });
      }

      const data = loaded.data || {};
      const baseClean = sanitizePlaygroundState(data) || initialPlaygroundState('thalassa');
      const clean = preserveServerFields(data, baseClean, caller.displayName);
      const source = loaded.initialized ? 'initialized' : 'firestore';
      return res.status(200).json({
        ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
        state: clean,
        source
      });
    } catch (err) {
      console.error('[Universe Playground GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load playground state.');
    }
  });

  router.put('/state', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to save your Universe Playground.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const clean = sanitizePlaygroundState(req.body?.state);
    if (!clean) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Invalid playground state payload.', { field: 'state' });
    }

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const ref = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const existing = loaded.exists ? (loaded.data || {}) : {};

      // Server-authoritative pay-once credit ledger (closes toggle-replay loophole)
      const prevCredits = typeof existing.credits === 'number' ? existing.credits : 100;
      const baseLedger = resolveCreditLedger(existing);

      const ledgerGoals = new Set(baseLedger.goals);
      let newlyAddedGoalRewards = 0;
      for (const g of clean.completedGoals) {
        const gid = typeof g === 'string' ? g : g?.goalId;
        if (gid && GOAL_CREDIT_MAP.has(gid) && !ledgerGoals.has(gid)) {
          ledgerGoals.add(gid);
          newlyAddedGoalRewards += GOAL_CREDIT_MAP.get(gid) ?? 0;
        }
      }

      const ledgerSpark = new Set(baseLedger.spark);
      let sparkCredits = 0;
      for (const id of clean.syncedSparkGoalIds) {
        if (id && !ledgerSpark.has(id)) {
          ledgerSpark.add(id);
          sparkCredits += 50;
        }
      }

      // Server owns week, weeklyBulletin, aidedThisWeek, and planet hazards (PUT may only clear a stored hazard to null).
      const serverWeek = Number.isInteger(existing?.week) && existing.week >= 1 ? existing.week : 1;
      const storedWeeklyBulletin = Array.isArray(existing?.weeklyBulletin) ? existing.weeklyBulletin.slice(0, 10) : [];
      const storedAidedThisWeek = Array.isArray(existing?.aidedThisWeek)
        ? existing.aidedThisWeek.filter(isSafeAidId).slice(0, 20)
        : [];
      const authoritativePlanets = preserveStoredPlanetHazards(existing?.planets, clean.planets);

      const ledgerCrewWins = new Set(baseLedger.crewWins);
      const ledgerBuilds = new Set(baseLedger.builds);
      let crewWinCredits = 0;
      let crewBuildCredits = 0;
      for (const [missionId, rec] of Object.entries(clean.crewMissions || {})) {
        const mission = missionById(missionId);
        if (!mission) continue;
        const wasEverWon = ledgerCrewWins.has(missionId);
        const isWon = rec?.status === 'success';
        if (isWon && !wasEverWon) {
          ledgerCrewWins.add(missionId);
          const tier = galaxyInfo(mission.galaxyId)?.tier;
          crewWinCredits += CREW_CREDITS[tier] ?? 0;
        }
        if (rec?.built === true && !ledgerBuilds.has(missionId) && (isWon || wasEverWon)) {
          ledgerBuilds.add(missionId);
          crewBuildCredits += BUILD_CREDITS;
        }
      }

      const ledgerMaths = new Set(baseLedger.maths);
      let mathsCredits = 0;
      for (const challengeId of clean.mathsSolved || []) {
        if (VALID_MATHS_CHALLENGE_IDS.has(challengeId) && !ledgerMaths.has(challengeId)) {
          ledgerMaths.add(challengeId);
          mathsCredits += MATHS_CREDITS;
        }
      }

      const rawMergedJourney = mergeJourneyState(existing?.journey, clean.journey);
      const candidateForJourney = {
        ...clean,
        ...(rawMergedJourney ? { journey: rawMergedJourney } : {})
      };

      const ledgerGalaxies = new Set(baseLedger.galaxies);
      let galaxyCompleteCredits = 0;
      for (const g of CREW_GALAXIES) {
        const gid = g.galaxyId;
        if (
          rawMergedJourney?.galaxiesRewarded?.[gid] &&
          !ledgerGalaxies.has(gid) &&
          galaxyProgress(candidateForJourney, gid).complete
        ) {
          ledgerGalaxies.add(gid);
          galaxyCompleteCredits += GALAXY_COMPLETE_CREDITS;
        }
      }

      // Only keep galaxiesRewarded entries that are verified & recorded in creditLedger.galaxies
      let mergedJourney = rawMergedJourney;
      if (rawMergedJourney?.galaxiesRewarded) {
        const verifiedRewarded = {};
        for (const [gid, ts] of Object.entries(rawMergedJourney.galaxiesRewarded)) {
          if (ledgerGalaxies.has(gid)) verifiedRewarded[gid] = ts;
        }
        const { galaxiesRewarded: _dropUnverified, ...restJourney } = rawMergedJourney;
        mergedJourney = Object.keys(verifiedRewarded).length > 0
          ? { ...restJourney, galaxiesRewarded: verifiedRewarded }
          : restJourney;
      }

      const nextLedger = sanitizeCreditLedger({
        goals: Array.from(ledgerGoals),
        spark: Array.from(ledgerSpark),
        aid: baseLedger.aid,
        crewWins: Array.from(ledgerCrewWins),
        builds: Array.from(ledgerBuilds),
        maths: Array.from(ledgerMaths),
        galaxies: Array.from(ledgerGalaxies)
      });

      const maxAllowedCredits =
        prevCredits +
        newlyAddedGoalRewards +
        sparkCredits +
        crewWinCredits +
        crewBuildCredits +
        mathsCredits +
        galaxyCompleteCredits;
      const authorizedCredits = Math.max(0, Math.min(clean.credits, maxAllowedCredits));

      // Server-authoritative progression fields, week, hazards, bulletin, aidedThisWeek, and creditLedger cannot be forged via PUT /state
      const merged = {
        ...preserveServerFields(
          existing,
          {
            ...clean,
            ...(mergedJourney ? { journey: mergedJourney } : {}),
            week: serverWeek,
            planets: authoritativePlanets,
            weeklyBulletin: storedWeeklyBulletin,
            aidedThisWeek: storedAidedThisWeek,
            credits: authorizedCredits
          },
          caller.displayName,
          {
            creditLedger: nextLedger
          }
        ),
        updatedAt: new Date(nowMs).toISOString()
      };
      await ref.set(withSeasonDoc(merged, season2Active));
      return res.status(200).json({
        ok: true,
        ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
        state: merged
      });
    } catch (err) {
      console.error('[Universe Playground PUT Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not save playground state.');
    }
  });

  router.post('/weekly-event', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to trigger a weekly event.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const planetIds = req.body?.planetIds;
    if (!Array.isArray(planetIds) || planetIds.length === 0 || planetIds.length > 50 || !planetIds.every(isSafeId)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'planetIds must be a non-empty list of valid planet IDs.', { field: 'planetIds' });
    }

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const ref = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const existingData = loaded.exists ? (loaded.data || {}) : {};
      const minWeekGapMs = resolveMinWeekGapMs();
      const prevAdvancedAt =
        typeof existingData?.weekAdvancedAt === 'number' && Number.isFinite(existingData.weekAdvancedAt) && existingData.weekAdvancedAt > 0
          ? existingData.weekAdvancedAt
          : null;
      if (minWeekGapMs > 0 && prevAdvancedAt !== null && nowMs - prevAdvancedAt < minWeekGapMs) {
        return sendUniverseError(req, res, 429, 'RATE_LIMITED', 'Weekly event cannot advance again yet.');
      }

      const current = loaded.exists ? (sanitizePlaygroundState(existingData) || initialPlaygroundState(planetIds[0])) : initialPlaygroundState(planetIds[0]);
      const next = preserveServerFields(existingData, runWeeklyUniverseEvent(current, planetIds), caller.displayName, {
        weekAdvancedAt: nowMs
      });
      await ref.set(withSeasonDoc({ ...next, updatedAt: new Date(nowMs).toISOString() }, season2Active));
      return res.status(200).json({
        ok: true,
        ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
        state: next
      });
    } catch (err) {
      console.error('[Universe Playground Weekly Event Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not trigger weekly universe event.');
    }
  });

  /**
   * POST /api/universe/playground/allocate
   * Balanced, capacity-aware server-side planet assignment for the signed-in learner.
   */
  router.post('/allocate', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to allocate an exoplanet.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const worldsCol = db.collection('orgs').doc(caller.orgId).collection('universeWorlds');
      const worldSnaps = await worldsCol.get();
      const existingAssignments = {};
      if (worldSnaps && typeof worldSnaps.forEach === 'function') {
        worldSnaps.forEach((doc) => {
          const data = doc.data();
          if (Array.isArray(data?.stewardUids)) existingAssignments[doc.id] = data.stewardUids;
        });
      }

      const cfgRef = db.collection('orgs').doc(caller.orgId).collection('universeConfig').doc('settings');
      const cfgSnap = typeof cfgRef?.get === 'function' ? await cfgRef.get() : null;
      const orgConfig = cfgSnap?.exists ? cfgSnap.data() : req.body?.config;

      const allocation = selectBalancedPlanet({
        uid: caller.uid,
        existingAssignments,
        config: orgConfig
      });
      if (!allocation.ok) {
        return sendUniverseError(req, res, 409, 'CAPACITY_REACHED', `Cannot allocate planet: ${allocation.reason}`);
      }

      if (!allocation.reused) {
        const currentStewards = existingAssignments[allocation.planetId] || [];
        await worldsCol.doc(allocation.planetId).set({
          planetId: allocation.planetId,
          galaxyId: allocation.galaxyId,
          stewardUids: [...currentStewards, caller.uid],
          updatedAt: new Date(nowMs).toISOString()
        });
      }

      const pgRef = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const existingData = loaded.exists ? (loaded.data || {}) : {};
      const currentPg = loaded.exists
        ? (sanitizePlaygroundState(existingData) || initialPlaygroundState(allocation.planetId))
        : initialPlaygroundState(allocation.planetId);
      const nextPg = preserveServerFields(existingData, claimPlanet(currentPg, allocation.planetId), caller.displayName);
      await pgRef.set(withSeasonDoc({ ...nextPg, updatedAt: new Date(nowMs).toISOString() }, season2Active));

      return res.status(200).json({
        ok: true,
        ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
        allocation,
        state: nextPg
      });
    } catch (err) {
      console.error('[Universe Allocation Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not allocate exoplanet.');
    }
  });

  /**
   * GET /api/universe/playground/context
   * Minimal, PII-free Learner Intelligence summary for the signed-in learner.
   */
  router.get('/context', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to load learner context.');
    }

    try {
      const db = getDb();
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs: now()
      });
      const pgData = loaded.exists ? (loaded.data || {}) : {};
      const pg = loaded.exists ? (sanitizePlaygroundState(pgData) || initialPlaygroundState('thalassa')) : initialPlaygroundState('thalassa');
      const previousMissionTitles = Array.isArray(pgData?.missionHistory) ? pgData.missionHistory : [];
      const context = buildLearnerContext({
        uid: caller.uid,
        orgId: caller.orgId,
        playgroundState: pg,
        previousMissionTitles
      });
      return res.status(200).json({ ok: true, context });
    } catch (err) {
      console.error('[Universe Context Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load learner intelligence context.');
    }
  });

  /**
   * POST /api/universe/playground/missions/generate
   * Runs Learner Intelligence -> AI Universe Architect -> Validation Pipeline -> stores mission.
   */
  router.post('/missions/generate', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to generate a STEM mission.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const pgRef = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const pgData = loaded.exists ? (loaded.data || {}) : {};
      const pg = loaded.exists ? (sanitizePlaygroundState(pgData) || initialPlaygroundState('thalassa')) : initialPlaygroundState('thalassa');
      const previousMissionTitles = Array.isArray(pgData?.missionHistory) ? pgData.missionHistory : [];

      const context = buildLearnerContext({
        uid: caller.uid,
        orgId: caller.orgId,
        playgroundState: pg,
        previousMissionTitles
      });
      const generated = await generateUniverseMission({ context });
      const nowIso = new Date(nowMs).toISOString();
      const missionId = `m-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const missionRecord = {
        id: missionId,
        uid: caller.uid,
        orgId: caller.orgId,
        createdAt: nowIso,
        ...generated.mission
      };

      await db.collection('orgs').doc(caller.orgId).collection('universeMissions').doc(missionId).set(missionRecord);
      const nextPg = preserveServerFields(pgData, pg, caller.displayName);
      await pgRef.set(withSeasonDoc({
        ...nextPg,
        missionHistory: [...previousMissionTitles, missionRecord.title].slice(-25),
        updatedAt: nowIso
      }, season2Active));

      return res.status(200).json({ ok: true, source: generated.source, mission: missionRecord });
    } catch (err) {
      console.error('[Universe Architect Generate Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not generate STEM mission.');
    }
  });

  /**
   * GET /api/universe/playground/progression
   * Returns facility rules, current developmentStage, unlockedFacilities, and history.
   */
  router.get('/progression', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to view planet progression.');
    }

    try {
      const db = getDb();
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs: now()
      });
      const data = loaded.exists ? (loaded.data || {}) : initialPlaygroundState('thalassa');
      const unlockedFacilities = Array.isArray(data.unlockedFacilities) ? data.unlockedFacilities : [];
      const developmentStage = computeDevelopmentStage(unlockedFacilities);
      return res.status(200).json({
        ok: true,
        facilityRules: FACILITY_RULES,
        developmentStage,
        unlockedFacilities,
        completedMissionIds: Array.isArray(data.completedMissionIds) ? data.completedMissionIds : [],
        verifiedCompetencies: Array.isArray(data.verifiedCompetencies) ? data.verifiedCompetencies : [],
        developmentHistory: Array.isArray(data.developmentHistory) ? data.developmentHistory : []
      });
    } catch (err) {
      console.error('[Universe Progression GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load progression state.');
    }
  });

  /**
   * POST /api/universe/playground/missions/:missionId/complete
   * Records mission completion with supporting evidence idempotently.
   */
  router.post('/missions/:missionId/complete', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to complete a mission.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const { missionId } = req.params;
    if (!isSafeId(missionId)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Invalid missionId.');
    }

    try {
      const db = getDb();
      const seasonStartMs = getSeason2StartMs(nowMs);
      const season2Active = seasonStartMs !== null;
      const missionRef = db.collection('orgs').doc(caller.orgId).collection('universeMissions').doc(missionId);
      const missionSnap = await missionRef.get();
      if (!missionSnap.exists) {
        return sendUniverseError(req, res, 404, 'NOT_FOUND', 'Mission not found.');
      }
      const mission = missionSnap.data();
      if (season2Active && isBeforeSeason2Start(mission.createdAt || mission.generatedAt, seasonStartMs)) {
        return sendUniverseError(req, res, 404, 'NOT_FOUND', 'Mission not found.');
      }
      if (mission.uid && mission.uid !== caller.uid) {
        return sendUniverseError(req, res, 403, 'FORBIDDEN', 'Cannot complete another learner’s mission.');
      }

      const pgRef = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const current = loaded.exists ? (loaded.data || {}) : initialPlaygroundState('thalassa');

      const result = completeMissionWithEvidence({
        playgroundState: current,
        mission,
        evidence: req.body?.evidence
      });
      if (!result.ok) {
        const status = result.code === 'DUPLICATE_COMPLETION' ? 409 : 400;
        return sendUniverseError(req, res, status, result.code, result.message);
      }

      const nowIso = new Date(nowMs).toISOString();
      await pgRef.set(withSeasonDoc({ ...result.state, updatedAt: nowIso }, season2Active));
      await missionRef.set({ ...mission, completedAt: nowIso, status: 'completed' });
      return res.status(200).json({
        ok: true,
        creditsAwarded: result.creditsAwarded,
        historyEntry: result.historyEntry,
        state: result.state
      });
    } catch (err) {
      console.error('[Universe Mission Complete Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not complete mission.');
    }
  });

  /**
   * POST /api/universe/playground/facilities/unlock
   * Server-authoritative facility unlock gated by credits, completed missions, and competencies.
   */
  router.post('/facilities/unlock', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to unlock planetary facilities.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const facilityId = req.body?.facilityId;
    if (!isSafeId(facilityId)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Valid facilityId is required.', { field: 'facilityId' });
    }

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const pgRef = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const current = loaded.exists ? (loaded.data || {}) : initialPlaygroundState('thalassa');

      const result = unlockFacilityServer({ playgroundState: current, facilityId });
      if (!result.ok) {
        const status = result.code === 'NOT_FOUND' ? 404 : result.code === 'ALREADY_UNLOCKED' ? 409 : 403;
        return sendUniverseError(req, res, status, result.code, result.message);
      }

      await pgRef.set(withSeasonDoc({ ...result.state, updatedAt: new Date(nowMs).toISOString() }, season2Active));
      return res.status(200).json({
        ok: true,
        facility: result.facility,
        developmentStage: result.developmentStage,
        notification: result.notification,
        state: result.state
      });
    } catch (err) {
      console.error('[Universe Facility Unlock Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not unlock facility.');
    }
  });

  /**
   * GET /api/universe/playground/projects
   * Lists the signed-in learner's saved Spaceship Builder projects.
   */
  router.get('/projects', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to view lab projects.');
    }
    try {
      const db = getDb();
      const seasonStartMs = getSeason2StartMs(now());
      const col = db.collection('orgs').doc(caller.orgId).collection('universeProjects');
      const snaps = typeof col.where === 'function'
        ? await col.where('uid', '==', caller.uid).get()
        : await col.get();
      const projects = [];
      if (snaps && typeof snaps.forEach === 'function') {
        snaps.forEach((doc) => {
          const d = doc.data();
          if (d?.uid !== caller.uid) return;
          if (seasonStartMs !== null && isBeforeSeason2Start(d.createdAt, seasonStartMs)) return;
          projects.push({ id: doc.id, ...d });
        });
      }
      return res.status(200).json({ ok: true, projects });
    } catch (err) {
      console.error('[Universe Projects GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load lab projects.');
    }
  });

  /**
   * POST /api/universe/playground/projects
   * Saves a Spaceship Builder design version and re-verifies physics simulation server-side.
   */
  router.post('/projects', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to save lab projects.');
    }
    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const { name, purpose, passengers, parts, reflection } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || !parts || typeof parts !== 'object') {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Spaceship name and parts are required.');
    }

    try {
      const verifiedSimulation = simulateSpaceshipDesign({ name, purpose, passengers, parts });
      const projectId = `proj-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const record = {
        id: projectId,
        uid: caller.uid,
        orgId: caller.orgId,
        labType: 'engineering',
        projectType: 'spaceship-builder',
        name: verifiedSimulation.craftName,
        purpose: verifiedSimulation.purpose,
        passengers: verifiedSimulation.passengers,
        parts: verifiedSimulation.parts,
        simulationRun: verifiedSimulation,
        reflection: typeof reflection === 'string' ? reflection.trim().slice(0, 1000) : '',
        createdAt: new Date(nowMs).toISOString()
      };
      const db = getDb();
      await db.collection('orgs').doc(caller.orgId).collection('universeProjects').doc(projectId).set(record);
      return res.status(200).json({ ok: true, project: record });
    } catch (err) {
      console.error('[Universe Projects POST Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not save lab project.');
    }
  });

  /**
   * GET /api/universe/playground/galaxies
   * Returns org-wide galaxy collaboration stats and planet steward counts.
   */
  router.get('/galaxies', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to view galaxy stats.');
    }
    try {
      const db = getDb();
      const snaps = await db.collection('orgs').doc(caller.orgId).collection('universeWorlds').get();
      const stats = Object.fromEntries(
        UNIVERSE_GALAXIES.map((g) => [g.id, { ...g, stewardCount: 0 }])
      );
      if (snaps && typeof snaps.forEach === 'function') {
        snaps.forEach((doc) => {
          const d = doc.data();
          const gid = d?.galaxyId || PLANET_GALAXY_MAP[doc.id] || 'lyra-spiral';
          if (stats[gid] && Array.isArray(d?.stewardUids)) {
            stats[gid].stewardCount += d.stewardUids.length;
          }
        });
      }
      return res.status(200).json({ ok: true, galaxies: Object.values(stats) });
    } catch (err) {
      console.error('[Universe Galaxies GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load galaxy collaboration stats.');
    }
  });

  /**
   * GET /api/universe/playground/classmates
   * Classroom Co-Op Privacy Mode: returns privacy-safe ("First L.") planet snapshots
   * strictly for verified classmates in the caller's classIds. Never exposes emails,
   * full surnames, private reflections, or cross-class learners.
   */
  router.get('/classmates', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to view Classroom Co-Op planets.');
    }

    try {
      const db = getDb();
      const nowMs = now();
      const peerUids = resolveVerifiedClassmateUids(caller);
      if (peerUids.length === 0) {
        return res.status(200).json({ ok: true, privacyMode: 'first-name-initial', peers: [] });
      }

      const snaps = await Promise.all(
        peerUids.map((peerUid) => playgroundDocRef(db, caller.orgId, peerUid).get())
      );

      const peers = [];
      for (let i = 0; i < peerUids.length; i += 1) {
        const peerId = peerUids[i];
        const snap = snaps[i];
        if (!snap?.exists) continue;
        const raw = snap.data() || {};
        // Treat classmates not yet on Season 2 as having no outpost; never reset another learner's record.
        if (!isPlaygroundVisibleInActiveSeason(raw, nowMs)) continue;
        const clean = sanitizePlaygroundState(raw);
        if (!clean) continue;

        const stewardName = await resolvePeerStewardName(db, peerId, raw);
        const claimedId = clean.claimedPlanetId || 'thalassa';
        const planet = clean.planets[claimedId] || sanitizePlanetRecord(claimedId, {});

        peers.push({
          peerId,
          stewardName,
          claimedPlanetId: claimedId,
          week: clean.week,
          shipCount: Array.isArray(clean.savedShips) ? clean.savedShips.length : 0,
          unlockedFacilities: Array.isArray(raw.unlockedFacilities) ? raw.unlockedFacilities.slice(0, 10) : [],
          developmentStage: raw.developmentStage || 'initial_settlement',
          planet
        });
      }

      return res.status(200).json({
        ok: true,
        privacyMode: 'first-name-initial',
        peers
      });
    } catch (err) {
      console.error('[Universe Classmates GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load Classroom Co-Op planets.');
    }
  });

  /**
   * GET /api/universe/playground/visit/:peerId
   * Classroom Co-Op Privacy Mode: read-only 3D visit snapshot of a verified classmate's planet.
   */
  router.get('/visit/:peerId', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to visit a classmate planet.');
    }

    const { peerId } = req.params;
    if (!isSafeId(peerId)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Valid classmate ID required.');
    }

    const peerUids = resolveVerifiedClassmateUids(caller);
    if (!peerUids.includes(peerId)) {
      return sendUniverseError(
        req,
        res,
        403,
        'FORBIDDEN',
        'Classroom Co-Op Privacy Mode only allows visiting classmates in your verified class.'
      );
    }

    try {
      const db = getDb();
      const nowMs = now();
      const snap = await playgroundDocRef(db, caller.orgId, peerId).get();
      if (!snap.exists) {
        return sendUniverseError(req, res, 404, 'NOT_FOUND', 'This classmate has not established a planet outpost yet.');
      }

      const raw = snap.data() || {};
      // Treat classmates not yet on Season 2 as having no outpost; never reset another learner's record.
      if (!isPlaygroundVisibleInActiveSeason(raw, nowMs)) {
        return sendUniverseError(req, res, 404, 'NOT_FOUND', 'This classmate has not established a planet outpost yet.');
      }
      const clean = sanitizePlaygroundState(raw) || initialPlaygroundState('thalassa');
      const stewardName = await resolvePeerStewardName(db, peerId, raw);
      const requestedPlanetId = typeof req.query?.planetId === 'string' && isSafeId(req.query.planetId)
        ? req.query.planetId
        : clean.claimedPlanetId;
      const planetId = clean.planets[requestedPlanetId] ? requestedPlanetId : clean.claimedPlanetId;
      const record = clean.planets[planetId] || sanitizePlanetRecord(planetId, {});

      return res.status(200).json({
        ok: true,
        privacyMode: 'first-name-initial',
        visit: {
          peerId,
          stewardName,
          claimedPlanetId: clean.claimedPlanetId,
          planetId,
          record,
          unlockedFacilities: Array.isArray(raw.unlockedFacilities) ? raw.unlockedFacilities.slice(0, 10) : [],
          developmentStage: raw.developmentStage || 'initial_settlement',
          savedShipsCount: Array.isArray(clean.savedShips) ? clean.savedShips.length : 0
        }
      });
    } catch (err) {
      console.error('[Universe Visit Peer GET Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load classmate planet.');
    }
  });

  /**
   * POST /api/universe/playground/aid
   * Server-authoritative co-op aid for classmates hit by weekly Universe Creator hazards
   * or live Classroom Co-Op peer worlds.
   */
  router.post('/aid', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to send planetary aid.');
    }

    const nowMs = now();
    if (rejectOutdatedSeasonWrite(req, res, nowMs)) return;

    const targetPlanetId = req.body?.targetPlanetId;
    const targetPeerId = req.body?.targetPeerId;
    if (!isSafeId(targetPlanetId)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Valid targetPlanetId is required.');
    }

    try {
      const db = getDb();
      const season2Active = isSeason2Active(nowMs);
      const pgRef = playgroundDocRef(db, caller.orgId, caller.uid);
      const loaded = await loadOrResetPlaygroundState(db, {
        orgId: caller.orgId,
        uid: caller.uid,
        callerDisplayName: caller.displayName,
        nowMs
      });
      const existingData = loaded.exists ? (loaded.data || {}) : {};
      const current = loaded.exists
        ? (sanitizePlaygroundState(existingData) || initialPlaygroundState('thalassa'))
        : initialPlaygroundState('thalassa');

      const callerWeek = Number.isInteger(current.week) && current.week >= 1 ? current.week : 1;
      const callerLedger = resolveCreditLedger(existingData);

      // Live Classroom Co-Op peer aid path
      if (targetPeerId !== undefined && targetPeerId !== null) {
        if (!isSafeId(targetPeerId)) {
          return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Valid targetPeerId is required.');
        }
        const peerUids = resolveVerifiedClassmateUids(caller);
        if (!peerUids.includes(targetPeerId)) {
          return sendUniverseError(req, res, 403, 'FORBIDDEN', 'You can only send aid to classmates in your verified class.');
        }

        const aidKey = `${targetPeerId}:${targetPlanetId}`;
        const ledgerAidKey = `${callerWeek}:${aidKey}`;
        if ((current.aidedThisWeek || []).includes(aidKey) || callerLedger.aid.includes(ledgerAidKey)) {
          return sendUniverseError(req, res, 409, 'AID_REJECTED', 'Cannot send aid: already-aided', {
            details: { reason: 'already-aided' }
          });
        }

        const peerRef = playgroundDocRef(db, caller.orgId, targetPeerId);
        const peerSnap = await peerRef.get();
        if (!peerSnap.exists) {
          return sendUniverseError(req, res, 404, 'NOT_FOUND', 'Classmate planet outpost not found.');
        }

        const peerRaw = peerSnap.data() || {};
        // Treat classmates not yet on Season 2 as having no outpost; never reset another learner's record.
        if (!isPlaygroundVisibleInActiveSeason(peerRaw, nowMs)) {
          return sendUniverseError(req, res, 404, 'NOT_FOUND', 'Classmate planet outpost not found.');
        }

        const peerClean = sanitizePlaygroundState(peerRaw) || initialPlaygroundState(targetPlanetId);
        const peerSteward = await resolvePeerStewardName(db, targetPeerId, peerRaw);
        const senderLabel = formatCoopStewardName(caller.displayName || existingData.stewardLabel || '', 'Classmate');
        const nowIso = new Date(nowMs).toISOString();

        const peerPlanet = peerClean.planets[targetPlanetId] || sanitizePlanetRecord(targetPlanetId, {});
        const updatedPeerPlanet = {
          ...peerPlanet,
          habitability: Math.min(100, (peerPlanet.habitability || 35) + 10),
          activeHazard: null
        };
        const nextPeer = preserveServerFields(peerRaw, {
          ...peerClean,
          planets: { ...peerClean.planets, [targetPlanetId]: updatedPeerPlanet },
          captainsLog: [
            {
              at: nowIso,
              type: 'coop-aid-received',
              planetId: targetPlanetId,
              note: `Classmate ${senderLabel} sent an orbital relief pod (+10% Habitability).`
            },
            ...(peerClean.captainsLog || [])
          ].slice(0, MAX_LOG_ENTRIES)
        }, peerRaw.stewardLabel);
        await peerRef.set(withSeasonDoc({ ...nextPeer, updatedAt: nowIso }, season2Active));

        const creditDelta = 10;
        const nextCallerLedger = sanitizeCreditLedger({
          ...callerLedger,
          aid: [...callerLedger.aid, ledgerAidKey]
        });

        const nextCaller = preserveServerFields(existingData, {
          ...current,
          credits: current.credits + creditDelta,
          aidedThisWeek: [...(current.aidedThisWeek || []), aidKey].slice(0, 20),
          captainsLog: [
            {
              at: nowIso,
              type: 'coop-aid',
              planetId: targetPlanetId,
              note: `Sent relief pod to ${peerSteward}’s ${targetPlanetId} (+10 Cr co-op bonus).`
            },
            ...(current.captainsLog || [])
          ].slice(0, MAX_LOG_ENTRIES)
        }, caller.displayName, { creditLedger: nextCallerLedger });
        await pgRef.set(withSeasonDoc({ ...nextCaller, updatedAt: nowIso }, season2Active));

        return res.status(200).json({
          ok: true,
          ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
          creditDelta,
          peerSteward,
          state: nextCaller
        });
      }

      // Weekly hazard aid path: validate strictly against stored state before mutating anything
      if (current.claimedPlanetId === targetPlanetId) {
        return sendUniverseError(req, res, 400, 'AID_REJECTED', 'Cannot send aid: own-planet', {
          details: { reason: 'own-planet' }
        });
      }
      if (!hasStoredHazardForWeek(existingData, targetPlanetId, callerWeek)) {
        return sendUniverseError(req, res, 400, 'AID_REJECTED', 'Cannot send aid: no-hazard', {
          details: { reason: 'no-hazard' }
        });
      }

      const ledgerAidKey = `${callerWeek}:${targetPlanetId}`;
      if ((current.aidedThisWeek || []).includes(targetPlanetId) || callerLedger.aid.includes(ledgerAidKey)) {
        return sendUniverseError(req, res, 409, 'AID_REJECTED', 'Cannot send aid: already-aided', {
          details: { reason: 'already-aided' }
        });
      }

      const result = sendPlanetaryAid(current, targetPlanetId);
      if (!result.ok) {
        const status = result.reason === 'already-aided' ? 409 : 400;
        return sendUniverseError(req, res, status, 'AID_REJECTED', `Cannot send aid: ${result.reason}`, {
          details: { reason: result.reason }
        });
      }

      const nextCallerLedger = sanitizeCreditLedger({
        ...callerLedger,
        aid: [...callerLedger.aid, ledgerAidKey]
      });
      const nextState = preserveServerFields(existingData, result.state, caller.displayName, {
        creditLedger: nextCallerLedger
      });
      await pgRef.set(withSeasonDoc({ ...nextState, updatedAt: new Date(nowMs).toISOString() }, season2Active));
      return res.status(200).json({
        ok: true,
        ...(season2Active ? { season: UNIVERSE_SEASON } : {}),
        creditDelta: result.creditDelta,
        state: nextState
      });
    } catch (err) {
      console.error('[Universe Aid POST Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not send planetary aid.');
    }
  });

  /**
   * GET /api/universe/playground/astronomy-bulletin
   * Offline, PII-free NASA Exoplanet Archive physics profile & weekly discovery spotlight.
   * Optional query params: ?planetId=<id>&week=<int 1..10000>.
   */
  router.get('/astronomy-bulletin', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to load the astronomy bulletin.');
    }

    let requestedPlanetId = null;
    if (req.query?.planetId !== undefined && req.query?.planetId !== '') {
      const rawPid = String(req.query.planetId).trim();
      if (!isSafeId(rawPid) || !PLANET_GALAXY_MAP[rawPid]) {
        return sendUniverseError(req, res, 400, 'INVALID_PLANET', 'Unknown planetId for astronomy bulletin.');
      }
      requestedPlanetId = rawPid;
    }

    let requestedWeek = null;
    if (req.query?.week !== undefined && req.query?.week !== '') {
      const parsedWeek = Number(req.query.week);
      if (!Number.isInteger(parsedWeek) || parsedWeek < 1 || parsedWeek > 10000) {
        return sendUniverseError(req, res, 400, 'INVALID_WEEK', 'week must be an integer between 1 and 10000.');
      }
      requestedWeek = parsedWeek;
    }

    try {
      let planetId = requestedPlanetId;
      let week = requestedWeek;

      if (!planetId || !week) {
        const db = getDb();
        const pgSnap = await playgroundDocRef(db, caller.orgId, caller.uid).get();
        const pg = pgSnap.exists ? (sanitizePlaygroundState(pgSnap.data()) || initialPlaygroundState('thalassa')) : initialPlaygroundState('thalassa');
        if (!planetId) {
          planetId = (pg.claimedPlanetId && PLANET_GALAXY_MAP[pg.claimedPlanetId]) ? pg.claimedPlanetId : 'thalassa';
        }
        if (!week) {
          week = Number.isInteger(pg.week) && pg.week >= 1 ? pg.week : 1;
        }
      }

      const spaceWeather = typeof getSpaceWeather === 'function' ? await getSpaceWeather() : null;
      const bulletin = buildAstronomyBulletin({ planetId, week, spaceWeather });
      return res.status(200).json({ ok: true, bulletin });
    } catch (err) {
      console.error('[Universe Astronomy Bulletin Error]:', err);
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load astronomy bulletin.');
    }
  });

  return router;
}
