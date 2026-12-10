/**
 * Mission journey: the path a learner follows through My Universe.
 *
 * Everyone starts in the first galaxy. Each galaxy has a planet and, in order:
 *   1. lab   – set up a field lab with wind sensors and a rain gauge (Build Bay checklist)
 *   2. storm – face a storm on the planet surface and score at least STORM_PASS_SCORE
 *              (only on planets that have a storm site)
 *   3. crew  – win the galaxy's crew mission with a crew of live classmates or AI crewmates
 * Each step also has a mission maths checkpoint (journeyMaths.js, Grade 6+). A step is done only
 * when its activity and its maths are both done.
 * After those, the planet's missions (planetMissions.js) open one at a time until all are done.
 * Each planet mission is 2–3 linked maths steps, sometimes with a Build Bay build.
 * Finishing every step opens the next galaxy. Locked galaxies can be viewed, not played.
 * Before landing the learner picks a character, a role and a crew, then reads the opening of the
 * comic story (where the galaxy has one) up to the point where the roles start work.
 *
 * Pure model, no React. Journey progress lives in state.journey. The only credits the journey pays
 * on its own are GALAXY_COMPLETE_CREDITS, once per galaxy, when every step of that galaxy is done
 * (journey.galaxiesRewarded; the server enforces pay-once through its credit ledger).
 */

import { CREW_GALAXIES, galaxyInfo, missionById } from './crewMissions.js';
import { getLayout } from './buildBay.js';
import { LAB_BUILDS, LAB_BUILD_ID, checkMissionBuild, labBuildFor } from './missionBuilds.js';
import { missionMaths, missionMathsById } from './journeyMaths.js';
import { electiveMissionsFor, planetMissionById, planetMissionsFor, planetStepById } from './planetMissions.js';

export const STORM_PASS_SCORE = 60;

/** Bonus paid once per galaxy when its last journey step is done. The server imports this value. */
export const GALAXY_COMPLETE_CREDITS = 25;

/** The planet each galaxy's journey lands on (the planet of its crew mission). */
export const JOURNEY_PLANETS = {
  'lyra-spiral': 'thalassa',
  'aurora-elliptical': 'aurelia',
  'cygnus-nebula': 'nyxara',
  'helix-rift': 'tempestra'
};

/** Planets whose surface has a storm site (see surfaceStorm.js SURFACE_BASES). */
export const STORM_PLANETS = new Set(['thalassa', 'ignis']);

export const STEP_INFO = {
  lab: { title: 'Set up the field lab', short: 'Field lab', hint: 'Place a lab, two wind sensors and a rain gauge, joined to your pad.' },
  storm: { title: 'Survive the storm', short: 'Storm test', hint: `Build on the ground, predict, then face the storm. Score ${STORM_PASS_SCORE} or more to pass.` },
  crew: { title: 'Win the crew mission', short: 'Crew mission', hint: 'Solve your role’s tasks with your crew. Every role must be right.' }
};

/** Storm Comic Story heroes learners can pick as their explorer (approved art in storyArt.js). */
export const CHARACTERS = [
  { id: 'mira', name: 'Mira', role: 'scientist', roleTitle: 'Scientist', tagline: 'Reads the storm before it hits', suit: '#22c55e', accent: '#bbf7d0', portraitSrc: '/cosmos/story/characters/scientist.webp', hair: 'bob', hairColor: '#1e293b', skin: '#9a6b4c' },
  { id: 'kai', name: 'Kai', role: 'engineer', roleTitle: 'Engineer', tagline: 'Builds frames that never bend', suit: '#f59e0b', accent: '#fde68a', portraitSrc: '/cosmos/story/characters/engineer.webp', hair: 'spiky', hairColor: '#1f2937', skin: '#e9b48f' },
  { id: 'juno', name: 'Juno', role: 'designer', roleTitle: 'Designer', tagline: 'Turns scale plans into shelter', suit: '#f472b6', accent: '#fbcfe8', portraitSrc: '/cosmos/story/characters/designer.webp', hair: 'twin', hairColor: '#ec4899', skin: '#f3d1bf' },
  { id: 'orin', name: 'Orin', role: 'navigator', roleTitle: 'Navigator', tagline: 'Charts the safest route home', suit: '#60a5fa', accent: '#bfdbfe', portraitSrc: '/cosmos/story/characters/navigator.webp', hair: 'curly', hairColor: '#7c2d12', skin: '#f1c7a6' },
  { id: 'byte', name: 'Byte', role: 'technologist', roleTitle: 'Systems Technologist', tagline: 'Keeps every sensor online', suit: '#22d3ee', accent: '#cffafe', portraitSrc: '/cosmos/story/characters/technologist.webp', hair: 'pony', hairColor: '#1f2937', skin: '#7c4e32' },
  { id: 'sela', name: 'Sela', role: 'envoy', roleTitle: 'Community Envoy', tagline: 'Leaves no settler behind', suit: '#a78bfa', accent: '#ddd6fe', portraitSrc: '/cosmos/story/characters/envoy.webp', hair: 'swept', hairColor: '#1e1b4b', skin: '#9c6848' },
  // Nira has no approved comic portrait yet: portraitSrc is null, so JourneyCharacter draws the SVG avatar with a medical badge.
  { id: 'nira', name: 'Nira', role: 'medic', roleTitle: 'Health Officer', tagline: 'Keeps every crewmate breathing easy', suit: '#f43f5e', accent: '#fecdd3', portraitSrc: null, hair: 'pony', hairColor: '#3b0764', skin: '#c68a63' }
];
const LEGACY_CHARACTER_IDS = {
  nova: 'mira',
  kiro: 'kai',
  amaya: 'juno',
  tavi: 'orin',
  rin: 'byte',
  sol: 'sela'
};
export const SUIT_COLORS = ['#22c55e', '#f59e0b', '#f472b6', '#60a5fa', '#22d3ee', '#a78bfa', '#f43f5e', '#e2e8f0'];
const ALLOWED_SUIT_COLORS = new Set([...SUIT_COLORS, '#f97316', '#a3e635', '#facc15', '#8b5cf6', '#14b8a6']);
export const characterById = (id) => {
  const canonical = LEGACY_CHARACTER_IDS[id] || id;
  return CHARACTERS.find((c) => c.id === canonical) || null;
};
export const characterByRole = (roleId) => CHARACTERS.find((c) => c.role === roleId) || null;

const journeyOf = (state) => (state?.journey && typeof state.journey === 'object' ? state.journey : {});

export function getCharacter(state) {
  const pick = journeyOf(state).character;
  const base = characterById(pick?.id);
  return base ? { ...base, suit: ALLOWED_SUIT_COLORS.has(pick.suit) ? pick.suit : base.suit } : null;
}

export function setCharacter(state, id, suit = null) {
  const base = characterById(id);
  if (!base) return state;
  const j = journeyOf(state);
  return { ...state, journey: { ...j, character: { id: base.id, suit: ALLOWED_SUIT_COLORS.has(suit) ? suit : base.suit } } };
}

export const journeyPlanet = (galaxyId) => JOURNEY_PLANETS[galaxyId] || null;

/** The core steps for a galaxy, in order. The storm step only where the planet has a storm site. */
export function coreSteps(galaxyId) {
  const planetId = journeyPlanet(galaxyId);
  return STORM_PLANETS.has(planetId) ? ['lab', 'storm', 'crew'] : ['lab', 'crew'];
}

/** Every step for a galaxy, in order: the core steps, then the planet missions. */
export function journeySteps(galaxyId) {
  return [...coreSteps(galaxyId), ...planetMissionsFor(galaxyId).map((m) => m.id)];
}

const solvedItem = (state, id) => Boolean(journeyOf(state).maths?.[id]);

/** The planet's own Step 1 lab. A layout that already met the original (weather) lab still counts, so nobody loses a finished step. */
export function labStatus(state, planetId) {
  const items = getLayout(state, planetId);
  const own = checkMissionBuild(labBuildFor(planetId), items);
  return own.done ? own : (checkMissionBuild(LAB_BUILD_ID, items).done ? { ...own, done: true, legacy: true } : own);
}

export function bestStorm(state, planetId) {
  const s = journeyOf(state).storms?.[planetId];
  return Number.isFinite(s?.best) ? s.best : null;
}

/** The activity part of a step: the lab built, the storm passed or the crew mission won. */
/** Title and hint for a galaxy's own Step 1 lab. */
export function labInfo(galaxyId) {
  const lab = LAB_BUILDS[labBuildFor(galaxyId)];
  return { title: lab.title, short: lab.thing.replace(/^./, (c) => c.toUpperCase()), hint: lab.intro, labBuild: labBuildFor(galaxyId) };
}

export function activityDone(state, galaxyId, step) {
  const pm = planetMissionById(step);
  if (pm) return !pm.build || state?.crewMissions?.[pm.build]?.built === true;
  const planetId = journeyPlanet(galaxyId);
  const info = galaxyInfo(galaxyId);
  if (step === 'lab') return Boolean(journeyOf(state).labs?.[planetId]) || labStatus(state, planetId).done;
  if (step === 'storm') return (bestStorm(state, planetId) ?? -1) >= STORM_PASS_SCORE;
  // Only a win played in a crew run counts (journey.crewWins), never an old crewMissions status.
  if (step === 'crew') return Boolean(info?.missionId && journeyOf(state).crewWins?.[info.missionId]);
  return false;
}

/** The maths checkpoint of a step (true when the step has none). */
export function mathsDone(state, galaxyId, step) {
  const pm = planetMissionById(step);
  if (pm) return pm.steps.every((s) => solvedItem(state, s.id));
  const m = missionMaths(galaxyId, step);
  return !m || solvedItem(state, m.id);
}

/** How many maths steps of a planet mission are solved. */
export function missionStepsSolved(state, missionId) {
  const pm = planetMissionById(missionId);
  return pm ? pm.steps.filter((s) => solvedItem(state, s.id)).length : 0;
}

export const stepDone = (state, galaxyId, step) => activityDone(state, galaxyId, step) && mathsDone(state, galaxyId, step);

/** Records a solved maths checkpoint or planet mission step. Gives no credits. */
export function solveMissionMaths(state, mathsId, now = Date.now()) {
  if (!missionMathsById(mathsId) && !planetStepById(mathsId)) return state;
  const j = journeyOf(state);
  if (j.maths?.[mathsId]) return state;
  return { ...state, journey: { ...j, maths: { ...(j.maths || {}), [mathsId]: now } } };
}

/** Where the comic story stopped before landing (resumes after the crew tasks). */
export const storyPrelude = (state, galaxyId) => journeyOf(state).stories?.[galaxyId] || null;

export function saveStoryPrelude(state, galaxyId, at, skipped = false) {
  if (!galaxyInfo(galaxyId)) return state;
  const j = journeyOf(state);
  const entry = at ? { sceneId: at.sceneId, segment: at.segment, decisions: at.decisions || {} } : { skipped: true };
  return { ...state, journey: { ...j, stories: { ...(j.stories || {}), [galaxyId]: skipped ? { ...entry, skipped: true } : entry } } };
}

/** Steps with done/open flags. A step opens when every step before it is done. */
export function galaxyProgress(state, galaxyId) {
  const ids = journeySteps(galaxyId);
  let open = true;
  const steps = ids.map((id) => {
    const activity = activityDone(state, galaxyId, id);
    const maths = mathsDone(state, galaxyId, id);
    const done = activity && maths;
    const pm = planetMissionById(id);
    const info = pm
      ? { kind: 'planet', title: pm.title, short: pm.title, hint: pm.brief, build: pm.build || null, solvedSteps: missionStepsSolved(state, id), totalSteps: pm.steps.length, domain: pm.domain || null, recommendedRoles: pm.recommendedRoles || [] }
      : { kind: 'core', ...STEP_INFO[id], ...(id === 'lab' ? labInfo(galaxyId) : {}) };
    const out = { id, done, activity, maths, mathsId: pm ? null : missionMaths(galaxyId, id)?.id || null, open: open || done, ...info };
    if (!done) open = false;
    return out;
  });
  const doneCount = steps.filter((s) => s.done).length;
  return { steps, doneCount, total: steps.length, complete: doneCount === steps.length, next: steps.find((s) => !s.done) || null };
}

/**
 * The one-line objective pinned at the top while the Build Bay or a storm test hides the journey
 * card: { text, met }. `met` turns true the moment the step's activity is done (its maths checkpoint,
 * if any, waits on the planet).
 */
export function activeGoal(state, galaxyId, stepId, planetName = 'your planet') {
  const step = galaxyProgress(state, galaxyId).steps.find((s) => s.id === stepId);
  if (!step) return null;
  const met = activityDone(state, galaxyId, stepId);
  if (stepId === 'storm') {
    const best = bestStorm(state, journeyPlanet(galaxyId));
    return { text: `Goal: Pass the ${planetName} Storm Test ≥ ${STORM_PASS_SCORE} / 100${best != null ? ` · best ${best}` : ''}`, met };
  }
  if (stepId === 'lab') return { text: `Goal: ${labInfo(galaxyId).title} on ${planetName}`, met };
  if (stepId === 'crew') return { text: `Goal: ${STEP_INFO.crew.title}`, met };
  return { text: `Goal: ${step.title}${step.build ? ' (build it on your base)' : ''}`, met };
}

/** True when the learner opened this galaxy early by passing its Readiness Challenge. */
export const isGalaxyCompacted = (state, galaxyId) => Boolean(journeyOf(state).compacted?.[galaxyId]);

/** Records a passed Readiness Challenge: the galaxy opens now (journey.compacted[galaxyId] = time). */
export function compactGalaxy(state, galaxyId, now = Date.now()) {
  const info = galaxyInfo(galaxyId);
  if (!info || info.tier === 1 || isGalaxyCompacted(state, galaxyId)) return state;
  const j = journeyOf(state);
  return { ...state, journey: { ...j, compacted: { ...(j.compacted || {}), [galaxyId]: now } } };
}

/**
 * The first galaxy is always open. A later galaxy opens when every step of the one before is
 * done, or when the learner passed its Readiness Challenge (curriculum compacting). Earlier
 * galaxies stay playable. Locked galaxies are view only: no landing, claiming, building or missions there.
 */
export function isGalaxyUnlocked(state, galaxyId) {
  const info = galaxyInfo(galaxyId);
  if (!info) return false;
  if (info.tier === 1) return true;
  if (isGalaxyCompacted(state, galaxyId)) return true;
  const below = CREW_GALAXIES.find((g) => g.tier === info.tier - 1);
  return below ? galaxyProgress(state, below.galaxyId).complete : false;
}

/**
 * The message for a galaxy the learner cannot play yet, or null when it is open.
 * nameOf(galaxyId) gives the display name.
 */
export function galaxyLockMessage(state, galaxyId, nameOf = (id) => id) {
  const info = galaxyInfo(galaxyId);
  if (!info || isGalaxyUnlocked(state, galaxyId)) return null;
  const below = CREW_GALAXIES.find((g) => g.tier === info.tier - 1);
  return `View only: finish every step in ${nameOf(below?.galaxyId)} to open ${nameOf(galaxyId)}. You can look around, but landing, claiming, building and missions open later.`;
}

/** "You are here": the first open galaxy that is not finished yet, else the last open one. */
export function currentGalaxy(state) {
  const open = CREW_GALAXIES.filter((g) => isGalaxyUnlocked(state, g.galaxyId));
  return (open.find((g) => !galaxyProgress(state, g.galaxyId).complete) || open[open.length - 1] || CREW_GALAXIES[0]).galaxyId;
}

export function galaxiesWon(state) {
  return CREW_GALAXIES.filter((g) => galaxyProgress(state, g.galaxyId).complete).length;
}

/** Crew picked before landing: the learner's role and classmates on this device. */
export function journeyCrew(state, galaxyId) {
  const c = journeyOf(state).crews?.[galaxyId];
  return c && typeof c === 'object' ? { roleId: c.roleId || null, classmates: Array.isArray(c.classmates) ? c.classmates : [] } : null;
}

export function setJourneyCrew(state, galaxyId, roleId, classmates = []) {
  const j = journeyOf(state);
  const clean = classmates.filter((m) => m && m.name && m.roleId).map((m) => ({ name: String(m.name).slice(0, 20), roleId: m.roleId })).slice(0, 6); // 1 learner + 6 classmates = 7 roles
  return { ...state, crewRole: roleId || state.crewRole, journey: { ...j, crews: { ...(j.crews || {}), [galaxyId]: { roleId, classmates: clean } } } };
}

/** Marks the galaxy the learner is now playing (the one the on-planet task card follows). */
export function setActiveGalaxy(state, galaxyId) {
  if (!galaxyInfo(galaxyId)) return state;
  const j = journeyOf(state);
  return { ...state, journey: { ...j, active: galaxyId, landed: { ...(j.landed || {}), [galaxyId]: true } } };
}

export const activeGalaxy = (state) => (galaxyInfo(journeyOf(state).active) ? journeyOf(state).active : null);
export const hasLanded = (state, galaxyId) => Boolean(journeyOf(state).landed?.[galaxyId]);

/**
 * Records the lab as set up once its checklist is done (so later edits to the base keep the step done),
 * and sends the galaxy's mission kit (for Lyra Spiral: shelter pods, storm frames, alarm, rain tank)
 * so the learner can build for the storm. The kit used to arrive only after a crew win.
 */
export function markLabDone(state, galaxyId, now = Date.now()) {
  const planetId = journeyPlanet(galaxyId);
  const missionId = galaxyInfo(galaxyId)?.missionId;
  if (!planetId || !missionId) return state;
  const j = journeyOf(state);
  if (j.labs?.[planetId] && j.kits?.[missionId]) return state;
  return { ...state, journey: { ...j, labs: { ...(j.labs || {}), [planetId]: j.labs?.[planetId] || now }, kits: { ...(j.kits || {}), [missionId]: true } } };
}

/** Keeps the best storm score per planet. Gives no credits. */
export function recordStormResult(state, planetId, result, now = Date.now()) {
  const score = Number(result?.score);
  if (!planetId || !Number.isFinite(score)) return state;
  const j = journeyOf(state);
  const prev = j.storms?.[planetId] || {};
  const best = Math.max(Number.isFinite(prev.best) ? prev.best : -1, score);
  // hazardMode (Step C): which hazard this planet's best score is for ('storm', 'frost', 'blizzard' or 'supercell').
  const hazardMode = ['storm', 'frost', 'blizzard', 'supercell'].includes(result?.hazardMode) ? result.hazardMode : (prev.hazardMode || 'storm');
  return { ...state, journey: { ...j, storms: { ...(j.storms || {}), [planetId]: { ...prev, best, runs: (prev.runs || 0) + 1, lastAt: now, hazardMode } } } };
}

/** True once the galaxy-complete bonus has been paid for this galaxy (on this device or the server). */
export const galaxyRewarded = (state, galaxyId) => Boolean(journeyOf(state).galaxiesRewarded?.[galaxyId]);

/**
 * Pays GALAXY_COMPLETE_CREDITS once for every galaxy whose journey is complete and not yet paid,
 * and records journey.galaxiesRewarded[galaxyId] = now so it never pays twice.
 * Returns { state, awarded: [galaxyId…], credits }.
 */
export function awardGalaxyBonuses(state, now = Date.now()) {
  const awarded = CREW_GALAXIES.map((g) => g.galaxyId).filter((gid) => !galaxyRewarded(state, gid) && galaxyProgress(state, gid).complete);
  if (!awarded.length) return { state, awarded, credits: 0 };
  const j = journeyOf(state);
  const credits = awarded.length * GALAXY_COMPLETE_CREDITS;
  const galaxiesRewarded = { ...(j.galaxiesRewarded || {}), ...Object.fromEntries(awarded.map((gid) => [gid, now])) };
  return { state: { ...state, credits: (state.credits || 0) + credits, journey: { ...j, galaxiesRewarded } }, awarded, credits };
}

/** The rewards a galaxy card lists: crew first win, mission build and galaxy-complete bonus, each with earned state. */
export function galaxyRewards(state, galaxyId, crewCredits = 0, buildCredits = 0) {
  const info = galaxyInfo(galaxyId);
  const rec = state?.crewMissions?.[info?.missionId];
  return [
    { id: 'crew', label: 'Crew mission first win', credits: crewCredits, earned: rec?.status === 'success' },
    { id: 'build', label: 'Mission build', credits: buildCredits, earned: Boolean(rec?.built) },
    { id: 'galaxy', label: 'Galaxy complete', credits: GALAXY_COMPLETE_CREDITS, earned: galaxyRewarded(state, galaxyId) }
  ];
}

/** Text for a galaxy card. */
export function galaxySummary(state, galaxyId) {
  const info = galaxyInfo(galaxyId);
  const mission = missionById(info?.missionId);
  return { info, mission, planetId: journeyPlanet(galaxyId), unlocked: isGalaxyUnlocked(state, galaxyId), progress: galaxyProgress(state, galaxyId) };
}

/** The learner's role for a galaxy: the crew they picked there, else their last crew role. */
export const roleForGalaxy = (state, galaxyId) => journeyCrew(state, galaxyId)?.roleId || state?.crewRole || null;

/**
 * Elective tracks for a galaxy with progress, recommended-for-your-role first. They are always
 * playable and never count towards galaxyProgress, so nobody's finished galaxy can re-lock.
 */
export function electiveProgress(state, galaxyId, roleId = roleForGalaxy(state, galaxyId)) {
  return electiveMissionsFor(galaxyId, roleId).map((m) => {
    const solved = missionStepsSolved(state, m.id);
    return { id: m.id, title: m.title, domain: m.domain, grade: m.grade, recommended: Boolean(roleId && m.recommendedRoles.includes(roleId)), solvedSteps: solved, totalSteps: m.steps.length, done: solved === m.steps.length };
  });
}
