/**
 * My Universe Season 2 Reset — Server-Authoritative Season Loader & Archive Helpers
 *
 * Conforms to docs/UNIVERSE-SEASON-2-RESET-CONTRACT-FOR-GEMINI.md.
 *
 * Key invariants:
 * - Imports UNIVERSE_SEASON from shared/universe/constants.js (never duplicated).
 * - Controlled by UNIVERSE_SEASON_2_STARTS_AT (ISO-8601 timestamp). When unset, invalid,
 *   or in the future, Season 2 is inactive and all existing Season 1 behaviour is unchanged.
 * - Old records are archived (create-only, never overwritten) or hidden by date; NEVER deleted.
 * - Fresh Season 2 playground state keeps ONLY `stewardLabel` and `journey.accommodations`
 *   (comfort settings), with 100 credits, empty creditLedger, week 1, and no old skills/history.
 */

import { Timestamp } from 'firebase-admin/firestore';
import { UNIVERSE_SEASON } from '../../../shared/universe/constants.js';
import { initialPlaygroundState } from '../../../src/features/universe/playground/playgroundModel.js';
import { formatCoopStewardName } from './crewCommon.js';
import { sendUniverseError } from './http.js';

export { UNIVERSE_SEASON };

const COMFORT_KEYS = Object.freeze([
  'tts',
  'untimed',
  'calmVisuals',
  'readableType',
  'hideStrategySpoilers'
]);

/**
 * Parses `UNIVERSE_SEASON_2_STARTS_AT` (ISO string).
 * Returns epoch milliseconds when valid and <= nowMs; otherwise returns null (Season 2 inactive).
 */
export function getSeason2StartMs(nowMs = Date.now(), rawOverride = undefined) {
  const raw = rawOverride !== undefined ? rawOverride : process.env.UNIVERSE_SEASON_2_STARTS_AT;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  if (parsed > nowMs) return null;
  return parsed;
}

export function isSeason2Active(nowMs = Date.now(), rawOverride = undefined) {
  return getSeason2StartMs(nowMs, rawOverride) !== null;
}

export function getSeason2StartTimestamp(nowMs = Date.now(), rawOverride = undefined) {
  const startMs = getSeason2StartMs(nowMs, rawOverride);
  return startMs !== null ? Timestamp.fromMillis(startMs) : null;
}

export function getActiveUniverseSeason(nowMs = Date.now(), rawOverride = undefined) {
  return isSeason2Active(nowMs, rawOverride) ? UNIVERSE_SEASON : 1;
}

/**
 * Extracts epoch milliseconds from a Firestore Timestamp, ISO string, Date, or epoch number.
 * Returns null if missing or invalid.
 */
export function extractTimestampMs(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
  if (typeof val?.toMillis === 'function') {
    const ms = val.toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val?.seconds === 'number') {
    const ns = typeof val.nanoseconds === 'number' ? val.nanoseconds : 0;
    return val.seconds * 1000 + Math.floor(ns / 1_000_000);
  }
  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val === 'string' && val.trim()) {
    const ms = Date.parse(val.trim());
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * Returns true if Season 2 is active (seasonStartMs !== null) and the given timestamp
 * is missing or strictly before seasonStartMs.
 */
export function isBeforeSeason2Start(val, seasonStartMs) {
  if (seasonStartMs === null || seasonStartMs === undefined) return false;
  const ms = extractTimestampMs(val);
  if (ms === null) return true;
  return ms < seasonStartMs;
}

export function playgroundDocRef(db, orgId, uid) {
  return db.collection('orgs').doc(orgId).collection('universePlayground').doc(uid);
}

export function playgroundArchiveDocRef(db, orgId, docId) {
  return db.collection('orgs').doc(orgId).collection('universePlaygroundArchive').doc(docId);
}

export function isPlaygroundOnSeason2(data) {
  return Boolean(data && data.season === UNIVERSE_SEASON);
}

export function isPlaygroundVisibleInActiveSeason(data, nowMs = Date.now()) {
  if (!isSeason2Active(nowMs)) return Boolean(data);
  return isPlaygroundOnSeason2(data);
}

export function extractPreservedAccommodations(existingData) {
  const raw = existingData?.journey?.accommodations;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const key of COMFORT_KEYS) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function emptySeasonCreditLedger() {
  return { goals: [], spark: [], aid: [], crewWins: [], builds: [], maths: [], galaxies: [] };
}

/**
 * Builds a completely fresh Season 2 playground record.
 * Never copies old credits, ledger, skills, facilities, completed missions, or history.
 * Keeps ONLY `stewardLabel` and `journey.accommodations` (comfort settings).
 */
export function buildFreshSeason2PlaygroundState(
  existingData = {},
  callerDisplayName = '',
  nowIso = new Date().toISOString()
) {
  const labelCandidate = callerDisplayName || existingData?.stewardLabel || '';
  const stewardLabel = labelCandidate ? formatCoopStewardName(labelCandidate, 'Classmate') : 'Classmate';
  const accommodations = extractPreservedAccommodations(existingData);
  const base = initialPlaygroundState('thalassa');

  return {
    ...base,
    credits: 100,
    week: 1,
    ...(accommodations ? { journey: { accommodations } } : {}),
    stewardLabel,
    unlockedFacilities: [],
    completedMissionIds: [],
    verifiedCompetencies: [],
    developmentStage: 'initial_settlement',
    developmentHistory: [],
    missionHistory: [],
    creditLedger: emptySeasonCreditLedger(),
    season: UNIVERSE_SEASON,
    updatedAt: nowIso
  };
}

/**
 * Guard for playground write endpoints when Season 2 is active.
 * Checks BEFORE reading or resetting any Firestore record.
 * Returns true if the request was rejected (409 SEASON_OUTDATED), false if allowed to proceed.
 */
export function rejectOutdatedSeasonWrite(req, res, nowMs = Date.now()) {
  if (!isSeason2Active(nowMs)) return false;
  if (req.body?.season === UNIVERSE_SEASON) return false;
  sendUniverseError(
    req,
    res,
    409,
    'SEASON_OUTDATED',
    'My Universe has moved to Season 2. Reload the page to continue.',
    { currentSeason: UNIVERSE_SEASON }
  );
  return true;
}

/**
 * Season-aware playground loader/resetter to run inside an existing Firestore transaction.
 *
 * Caller MUST supply pre-read `pgSnap` and `archiveSnap` (if reading alongside other docs),
 * or pass them as null when no writes have occurred yet in `transaction`.
 *
 * When Season 2 is active and `pgSnap` exists with `season !== UNIVERSE_SEASON`:
 *  1. Archives the full prior record to `orgs/{orgId}/universePlaygroundArchive/{uid}_s{priorSeason}`
 *     (create-only; never overwrites an existing archive).
 *  2. Replaces the live record with a fresh Season 2 state (keeping only stewardLabel + comfort settings).
 */
export async function ensurePlaygroundSeasonInTransaction(
  transaction,
  {
    db,
    orgId,
    uid,
    callerDisplayName = '',
    nowMs = Date.now(),
    pgSnap = null,
    archiveSnap = null,
    skipResetWrite = false
  }
) {
  const season2Active = isSeason2Active(nowMs);
  const pgRef = playgroundDocRef(db, orgId, uid);

  if (!season2Active) {
    const snap = pgSnap || (await transaction.get(pgRef));
    return {
      exists: snap.exists,
      data: snap.exists ? snap.data() || {} : null,
      archived: false,
      reset: false,
      season2Active: false
    };
  }

  const defaultArchiveRef = playgroundArchiveDocRef(db, orgId, `${uid}_s1`);
  let snap = pgSnap;
  let archSnap = archiveSnap;
  if (!snap || !archSnap) {
    const [readPg, readArch] = await Promise.all([
      snap ? Promise.resolve(snap) : transaction.get(pgRef),
      archSnap ? Promise.resolve(archSnap) : transaction.get(defaultArchiveRef)
    ]);
    snap = readPg;
    archSnap = readArch;
  }

  if (!snap.exists) {
    return {
      exists: false,
      data: null,
      archived: false,
      reset: false,
      season2Active: true
    };
  }

  const existing = snap.data() || {};
  if (existing.season === UNIVERSE_SEASON) {
    return {
      exists: true,
      data: existing,
      archived: false,
      reset: false,
      season2Active: true
    };
  }

  const priorSeason = Number.isInteger(existing.season) && existing.season >= 1 ? existing.season : 1;
  let targetArchiveRef = defaultArchiveRef;
  let targetArchiveSnap = archSnap;
  if (priorSeason !== 1) {
    targetArchiveRef = playgroundArchiveDocRef(db, orgId, `${uid}_s${priorSeason}`);
    targetArchiveSnap = await transaction.get(targetArchiveRef);
  }

  const nowIso = new Date(nowMs).toISOString();
  let archived = false;
  if (!targetArchiveSnap.exists) {
    transaction.create(targetArchiveRef, {
      ...existing,
      archivedFromSeason: priorSeason,
      archivedAt: nowIso,
      archivedAtTs: Timestamp.fromMillis(nowMs)
    });
    archived = true;
  }

  const fresh = buildFreshSeason2PlaygroundState(existing, callerDisplayName, nowIso);
  if (!skipResetWrite) {
    transaction.set(pgRef, fresh);
  }

  return {
    exists: true,
    data: fresh,
    archived,
    reset: true,
    season2Active: true
  };
}

/**
 * Standalone season-aware loader for `orgs/{orgId}/universePlayground/{uid}`.
 * Uses a Firestore transaction when Season 2 is active so concurrent first requests
 * produce at most one archive and one reset.
 */
export async function loadOrResetPlaygroundState(
  db,
  { orgId, uid, callerDisplayName = '', nowMs = Date.now(), initializeIfMissing = false }
) {
  const season2Active = isSeason2Active(nowMs);
  const pgRef = playgroundDocRef(db, orgId, uid);

  if (!season2Active) {
    const snap = await pgRef.get();
    return {
      exists: snap.exists,
      data: snap.exists ? snap.data() || {} : null,
      archived: false,
      reset: false,
      initialized: false,
      season2Active: false
    };
  }

  if (typeof db?.runTransaction === 'function') {
    return db.runTransaction(async (transaction) => {
      const result = await ensurePlaygroundSeasonInTransaction(transaction, {
        db,
        orgId,
        uid,
        callerDisplayName,
        nowMs
      });
      if (!result.exists && initializeIfMissing) {
        const nowIso = new Date(nowMs).toISOString();
        const fresh = buildFreshSeason2PlaygroundState({}, callerDisplayName, nowIso);
        transaction.set(pgRef, fresh);
        return {
          exists: true,
          data: fresh,
          archived: false,
          reset: false,
          initialized: true,
          season2Active: true
        };
      }
      return { ...result, initialized: false };
    });
  }

  // Fallback for minimal mock DBs in pure unit tests without runTransaction
  const snap = await pgRef.get();
  if (!snap.exists) {
    if (initializeIfMissing) {
      const nowIso = new Date(nowMs).toISOString();
      const fresh = buildFreshSeason2PlaygroundState({}, callerDisplayName, nowIso);
      await pgRef.set(fresh);
      return { exists: true, data: fresh, archived: false, reset: false, initialized: true, season2Active: true };
    }
    return { exists: false, data: null, archived: false, reset: false, initialized: false, season2Active: true };
  }
  const existing = snap.data() || {};
  if (existing.season === UNIVERSE_SEASON) {
    return { exists: true, data: existing, archived: false, reset: false, initialized: false, season2Active: true };
  }
  const priorSeason = Number.isInteger(existing.season) && existing.season >= 1 ? existing.season : 1;
  const archiveRef = playgroundArchiveDocRef(db, orgId, `${uid}_s${priorSeason}`);
  const archSnap = await archiveRef.get();
  const nowIso = new Date(nowMs).toISOString();
  let archived = false;
  if (!archSnap.exists) {
    await archiveRef.set({
      ...existing,
      archivedFromSeason: priorSeason,
      archivedAt: nowIso,
      archivedAtTs: Timestamp.fromMillis(nowMs)
    });
    archived = true;
  }
  const fresh = buildFreshSeason2PlaygroundState(existing, callerDisplayName, nowIso);
  await pgRef.set(fresh);
  return { exists: true, data: fresh, archived, reset: true, initialized: false, season2Active: true };
}

/**
 * Helper to archive a fixed-ID document (lock, draft, or gallery doc) before its first
 * Season 2 overwrite. Create-only: never overwrites an existing archive.
 */
export function archiveFixedIdDocInTransaction(
  transaction,
  { archiveRef, archiveSnap, existingData, kind, sourceId, nowMs = Date.now() }
) {
  if (!existingData || archiveSnap?.exists) return false;
  const nowIso = new Date(nowMs).toISOString();
  transaction.create(archiveRef, {
    ...existingData,
    archivedKind: kind,
    archivedSourceId: sourceId,
    archivedFromSeason: 1,
    archivedAt: nowIso,
    archivedAtTs: Timestamp.fromMillis(nowMs)
  });
  return true;
}
