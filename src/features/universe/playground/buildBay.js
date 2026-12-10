/**
 * Build Bay: after a learner unlocks something (a Feature Forge build, a server-verified
 * facility, a completed STEM mission, a solved maths challenge or a cultivated species),
 * they place it on a grid on their planet and see it standing in the 3D environment.
 *
 * Pure model, no React. The layout is learner-owned design work, not a reward source:
 * placing parts earns no credits and unlocks nothing.
 */
import { FEATURE_CATALOG, SPECIES_CATALOG, getPlanetRecord } from './playgroundModel.js';
import { MATHS_CHALLENGES } from './mathsChallenges.js';

export const GRID_SIZE = 9; // 9 × 9 plots
export const CELL = 4.5; // metres per plot in the planet scene
export const PAD_CELL = { x: 4, z: 4 }; // the landing pad sits in the middle and is always there
/** A click on a plot counts if the pointer moved less than this many pixels (more is a camera drag). */
export const CLICK_JITTER = 10;

/**
 * Every buildable part. `power` is kW produced (+) or used (−); `crew` is bunks;
 * `look` picks the 3D model in buildParts3d.jsx. `max` caps copies per planet.
 */
export const BUILD_PARTS = [
  // Always available: the pieces that join a base together.
  { id: 'corridor', name: 'Corridor', look: 'corridor', power: 0, crew: 0, max: 30, source: { type: 'starter' }, summary: 'Pressurised walkway. Joins modules to the landing pad.' },
  { id: 'crew-pod', name: 'Crew Pod', look: 'pod', power: -2, crew: 2, max: 6, source: { type: 'starter' }, summary: 'Sleeps two crew. Uses 2 kW.' },
  { id: 'battery-bank', name: 'Battery Bank', look: 'battery', power: 0, crew: 0, max: 4, storage: 20, source: { type: 'starter' }, summary: 'Stores 20 kWh for the night.' },

  // Field lab kit: every learner sets up a small weather lab first when they land (mission journey, task 1).
  { id: 'field-lab', name: 'Field Lab', look: 'lab', power: -2, crew: 1, max: 1, source: { type: 'journey' }, summary: 'Small lab for your first readings. Uses 2 kW.' },
  { id: 'wind-sensor', name: 'Wind Sensor', look: 'anemometer', power: 0, crew: 0, max: 2, source: { type: 'journey' }, summary: 'Spinning cups measure the wind speed.' },
  { id: 'rain-gauge', name: 'Rain Gauge', look: 'gauge', power: 0, crew: 0, max: 1, source: { type: 'journey' }, summary: 'Measures how much rain falls.' },
  { id: 'seismic-anchor', name: 'Seismic Beacon Anchor', look: 'rescue', power: 0, crew: 0, max: 2, source: { type: 'journey' }, summary: 'Listens for ice quakes and marks the safe route.' },

  // Feature Forge builds (credits): one part each.
  { id: 'geodesic-biodome', name: 'Geodesic Biodome', look: 'dome', power: -4, crew: 4, max: 2, source: { type: 'feature', id: 'geodesic-biodome' }, summary: 'Glass dome for four crew. Uses 4 kW.' },
  { id: 'solar-float-array', name: 'Solar Array', look: 'solar', power: 6, crew: 0, max: 6, source: { type: 'feature', id: 'solar-float-array' }, summary: 'Makes 6 kW in daylight.' },
  { id: 'hydroponics-bay', name: 'Hydroponics Bay', look: 'greenhouse', power: -3, crew: 0, food: 4, max: 3, source: { type: 'feature', id: 'hydroponics-bay' }, summary: 'Grows food for 4 crew. Uses 3 kW.' },
  { id: 'oxygenator-spire', name: 'Oxygenator Spire', look: 'spire', power: -5, crew: 0, max: 2, source: { type: 'feature', id: 'oxygenator-spire' }, summary: 'Makes breathable air. Uses 5 kW.' },
  { id: 'reef-nursery', name: 'Reef Nursery', look: 'pool', power: -2, crew: 0, max: 2, source: { type: 'feature', id: 'reef-nursery' }, summary: 'Protected pool for native life. Uses 2 kW.' },
  { id: 'spore-seeder', name: 'Terra-Seeder', look: 'seeder', power: -3, crew: 0, max: 2, source: { type: 'feature', id: 'spore-seeder' }, summary: 'Seeds the soil with microbes. Uses 3 kW.' },
  { id: 'bioscanner-array', name: 'Bioscanner', look: 'scanner', power: -2, crew: 0, max: 2, source: { type: 'feature', id: 'bioscanner-array' }, summary: 'Sonar rig that finds life. Uses 2 kW.' },
  { id: 'xeno-ecology-lab', name: 'Xeno-Ecology Lab', look: 'lab', power: -4, crew: 1, max: 2, source: { type: 'feature', id: 'xeno-ecology-lab' }, summary: 'Wet lab with one bunk. Uses 4 kW.' },
  { id: 'ion-storm-deflector', name: 'Storm Deflector', look: 'deflector', power: -3, crew: 0, max: 2, source: { type: 'feature', id: 'ion-storm-deflector' }, summary: 'Magnetic shield ring. Uses 3 kW.' },
  { id: 'radiation-shield-grid', name: 'Radiation Shield', look: 'shield', power: -3, crew: 0, max: 2, source: { type: 'feature', id: 'radiation-shield-grid' }, summary: 'Canopy against solar flares. Uses 3 kW.' },
  { id: 'fire-suppression-bots', name: 'Fire Bot Garage', look: 'garage', power: -1, crew: 0, max: 2, source: { type: 'feature', id: 'fire-suppression-bots' }, summary: 'Drone garage. Uses 1 kW.' },

  // Server-verified facilities (unlocked by completing STEM missions).
  { id: 'construction-workshop', name: 'Construction Workshop', look: 'workshop', power: -3, crew: 0, max: 1, source: { type: 'facility', id: 'construction-workshop' }, summary: 'Fabricates modules. Uses 3 kW.' },
  { id: 'research-laboratory', name: 'Research Laboratory', look: 'lab', power: -4, crew: 2, max: 1, source: { type: 'facility', id: 'research-laboratory' }, summary: 'Mission-verified science lab. Uses 4 kW.' },
  { id: 'engineering-center', name: 'Engineering Center', look: 'workshop', power: -5, crew: 2, max: 1, source: { type: 'facility', id: 'engineering-center' }, summary: 'Heavy engineering hall. Uses 5 kW.' },
  { id: 'environmental-center', name: 'Environmental Center', look: 'greenhouse', power: -3, crew: 1, max: 1, source: { type: 'facility', id: 'environmental-center' }, summary: 'Water and air recovery. Uses 3 kW.' },
  { id: 'space-exploration-station', name: 'Launch Tower', look: 'tower', power: -6, crew: 0, max: 1, source: { type: 'facility', id: 'space-exploration-station' }, summary: 'Docking and telemetry tower. Uses 6 kW.' },
  { id: 'innovation-center', name: 'Innovation Center', look: 'innovation', power: -5, crew: 2, max: 1, source: { type: 'facility', id: 'innovation-center' }, summary: 'Hub for your own inventions. Uses 5 kW.' },

  // Any completed STEM mission adds the Mission Monument so the work shows on the planet.
  { id: 'mission-monument', name: 'Mission Marker', look: 'monument', power: 0, crew: 0, max: 12, source: { type: 'mission' }, summary: 'One marker for each completed STEM mission.' },

  // Each crew mission your crew wins adds a Crew Beacon.
  { id: 'crew-beacon', name: 'Crew Beacon', look: 'mast', power: -1, crew: 0, max: 4, source: { type: 'crew' }, summary: 'One beacon for each crew mission your crew wins. Uses 1 kW.' },

  // Crew mission kits: winning a crew mission unlocks the parts to build that mission in 3D.
  { id: 'shelter-pod', name: 'Storm Shelter Pod', look: 'shelter', power: -1, crew: 6, max: 4, source: { type: 'crewkit', id: 'crew-storm-shelter' }, summary: 'Shelters 6 settlers in a storm. Uses 1 kW.' },
  { id: 'storm-frame', name: 'Braced Storm Frame', look: 'truss', power: 0, crew: 0, max: 4, source: { type: 'crewkit', id: 'crew-storm-shelter' }, summary: 'Triangle-braced wind wall. Cuts the wind 1–2 plots behind it and braces the parts right next to it.' },
  { id: 'storm-alarm', name: 'Storm Alarm', look: 'alarm', power: -1, crew: 0, max: 1, source: { type: 'crewkit', id: 'crew-storm-shelter' }, summary: 'Rings when the wind passes 60 km/h. Uses 1 kW.' },
  { id: 'rain-tank', name: 'Sealed Rain Tank', look: 'tank', power: 0, crew: 0, water: 10, max: 1, source: { type: 'crewkit', id: 'crew-storm-shelter' }, summary: 'Keeps drinking water clean.' },
  { id: 'greenhouse-module', name: 'Greenhouse Module', look: 'greenhouse', power: -1, crew: 0, food: 12, max: 4, source: { type: 'crewkit', id: 'crew-greenhouse-colony' }, summary: '30 m² of growing floor. Grows 30,000 kcal a day: food for 12 settlers. Uses 1 kW.' },
  { id: 'irrigation-tank', name: 'Irrigation Tank', look: 'tank', power: 0, crew: 0, water: 10, litres: 600, max: 2, source: { type: 'crewkit', id: 'crew-greenhouse-colony' }, summary: 'Stores 600 L (delivers 90 L/day).' },
  { id: 'soil-probe', name: 'Soil Probe', look: 'probe', power: 0, crew: 0, max: 2, source: { type: 'crewkit', id: 'crew-greenhouse-colony' }, summary: 'Turns the water on when soil < 30%.' },
  { id: 'rescue-ramp', name: 'Ice Ramp', look: 'ramp', power: 0, crew: 0, max: 8, source: { type: 'crewkit', id: 'crew-ice-rescue' }, summary: 'Rescue route piece across the ice.' },
  { id: 'sled-depot', name: 'Sled Depot', look: 'garage', power: -2, crew: 0, max: 1, source: { type: 'crewkit', id: 'crew-ice-rescue' }, summary: 'Charges the rescue sled. Uses 2 kW.' },
  { id: 'rescue-beacon', name: 'Rescue Beacon', look: 'rescue', power: 0, crew: 0, max: 1, source: { type: 'crewkit', id: 'crew-ice-rescue' }, summary: 'Marks the trapped team. Sends code 101101.' },
  { id: 'grid-turbine', name: 'Storm Turbine', look: 'turbine', power: 5, crew: 0, max: 4, source: { type: 'crewkit', id: 'crew-storm-grid' }, summary: 'Makes 5 kW in Tempestra winds.' },
  { id: 'lightning-rod', name: 'Lightning Rod', look: 'rod', power: 0, crew: 0, max: 2, source: { type: 'crewkit', id: 'crew-storm-grid' }, summary: 'Earth rod gives lightning a safe path to ground.' },
  { id: 'grid-battery', name: 'Night Battery', look: 'battery', power: 0, crew: 0, storage: 20, max: 3, source: { type: 'crewkit', id: 'crew-storm-grid' }, summary: 'Stores 20 kWh for the night.' },
  { id: 'clinic', name: 'Clinic', look: 'clinic', power: -4, crew: 0, max: 1, source: { type: 'crewkit', id: 'crew-storm-grid' }, summary: 'Must never lose power. Uses 4 kW.' },
  { id: 'water-pump', name: 'Water Pump', look: 'pump', power: -3, crew: 0, max: 1, source: { type: 'crewkit', id: 'crew-storm-grid' }, summary: 'Keeps water flowing. Uses 3 kW.' },

  // Any cultivated species can be planted in a garden plot.
  { id: 'garden-plot', name: 'Life Garden', look: 'garden', power: -1, crew: 0, food: 1, max: 6, source: { type: 'species' }, summary: 'Grows a species you cultivated. Uses 1 kW.' },

  // Maths Lab rewards.
  { id: 'wind-turbine', name: 'Wind Turbine', look: 'turbine', power: 5, crew: 0, max: 4, source: { type: 'maths', id: 'wind-turbine' }, summary: 'Makes 5 kW, day and night.' },
  { id: 'water-tank', name: 'Water Tank', look: 'tank', power: 0, crew: 0, water: 10, max: 4, source: { type: 'maths', id: 'water-tank' }, summary: 'Holds water for 10 crew-days.' },
  { id: 'comms-mast', name: 'Comms Mast', look: 'mast', power: -1, crew: 0, max: 2, source: { type: 'maths', id: 'comms-mast' }, summary: 'Talks to orbit. Uses 1 kW.' },
  { id: 'rover-garage', name: 'Rover Garage', look: 'garage', power: -2, crew: 0, max: 2, source: { type: 'maths', id: 'rover-garage' }, summary: 'Charges two rovers. Uses 2 kW.' },
  { id: 'cargo-store', name: 'Cargo Store', look: 'crates', power: 0, crew: 0, max: 4, source: { type: 'maths', id: 'cargo-store' }, summary: 'Stacked supply crates.' },
  { id: 'observatory', name: 'Observatory', look: 'observatory', power: -2, crew: 0, max: 1, source: { type: 'maths', id: 'observatory' }, summary: 'Telescope dome. Uses 2 kW.' },
  { id: 'geo-plant', name: 'Geothermal Plant', look: 'geo', power: 9, crew: 0, max: 2, source: { type: 'maths', id: 'geo-plant' }, summary: 'Makes 9 kW from ground heat.' },
  { id: 'landing-pad-2', name: 'Second Landing Pad', look: 'pad', power: 0, crew: 0, max: 1, source: { type: 'maths', id: 'landing-pad-2' }, summary: 'Room for a visiting ship.' }
];

export const partById = (id) => BUILD_PARTS.find((p) => p.id === id) || null;

/** Why a part is available, in the learner's words. */
export function unlockReason(part) {
  const s = part.source;
  if (s.type === 'starter') return 'Starter part';
  if (s.type === 'journey') return 'Field lab kit';
  if (s.type === 'feature') return 'Built in the Feature Forge';
  if (s.type === 'facility') return 'Unlocked by a completed STEM mission';
  if (s.type === 'mission') return 'Earned by completing a STEM mission';
  if (s.type === 'species') return 'You cultivated life here';
  if (s.type === 'crew') return 'Win a crew mission with your crew';
  if (s.type === 'crewkit') return 'Mission kit: set up the field lab or win the crew mission';
  if (s.type === 'maths') {
    const ch = MATHS_CHALLENGES.find((c) => c.reward === s.id);
    return ch ? `Solved "${ch.title}" in the Maths Lab` : 'Maths Lab reward';
  }
  return '';
}

/** How many copies of each part this learner may place on this planet. 0 = locked. */
/**
 * How many of each part the learner may place. `grantKit` (a Step 1 lab kit) opens that kit's
 * parts for the lab, and a planet whose lab is done keeps them, so a saved lab never turns invalid.
 */
/** Parts each planet's Step 1 lab gives (mirrors the kits in missionBuilds.js; a test keeps them equal). */
export const LAB_KITS_BY_PLANET = {
  thalassa: ['field-lab', 'wind-sensor', 'rain-gauge', 'corridor'],
  aurelia: ['field-lab', 'soil-probe', 'irrigation-tank', 'corridor'],
  nyxara: ['field-lab', 'seismic-anchor', 'sled-depot', 'corridor'],
  tempestra: ['field-lab', 'lightning-rod', 'grid-battery', 'clinic', 'water-pump', 'corridor']
};
const labKitForPlanet = (planetId) => LAB_KITS_BY_PLANET[planetId] || [];

export function partAllowance(state, planetId, grantKit = null) {
  const labKit = state?.journey?.labs?.[planetId] ? labKitForPlanet(planetId) : [];
  const granted = new Set([...(grantKit || []), ...labKit]);
  const record = getPlanetRecord(state, planetId);
  const solvedRewards = new Set((state.mathsSolved || []).map((id) => MATHS_CHALLENGES.find((c) => c.id === id)?.reward).filter(Boolean));
  const missions = (state.completedMissionIds || []).length;
  const crewWon = Object.values(state.crewMissions || {}).filter((r) => r?.status === 'success').length;
  const out = {};
  for (const part of BUILD_PARTS) {
    const s = part.source;
    let unlocked = false;
    let cap = part.max;
    if (s.type === 'starter' || s.type === 'journey') unlocked = true;
    else if (s.type === 'feature') unlocked = record.features.includes(s.id);
    else if (s.type === 'facility') unlocked = (state.unlockedFacilities || []).includes(s.id);
    else if (s.type === 'mission') { unlocked = missions > 0; cap = Math.min(part.max, missions); }
    else if (s.type === 'species') { unlocked = record.cultivatedSpecies.length > 0; cap = Math.min(part.max, record.cultivatedSpecies.length); }
    else if (s.type === 'maths') unlocked = solvedRewards.has(s.id);
    else if (s.type === 'crew') { unlocked = crewWon > 0; cap = Math.min(part.max, crewWon); }
    else if (s.type === 'crewkit') unlocked = state.crewMissions?.[s.id]?.status === 'success' || state.journey?.kits?.[s.id] === true;
    if (!unlocked && granted.has(part.id)) { unlocked = true; cap = part.max; }
    out[part.id] = unlocked ? cap : 0;
  }
  return out;
}

export function getLayout(state, planetId) {
  const items = state?.buildLayouts?.[planetId]?.items;
  return Array.isArray(items) ? items : [];
}

const key = (x, z) => `${x},${z}`;
const inGrid = (x, z) => Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE;

/** Places, rotates or removes one item. Returns { items, ok, reason }. */
export function placePart(items, allowance, partId, x, z, rot = 0) {
  if (!inGrid(x, z)) return { items, ok: false, reason: 'outside' };
  if (x === PAD_CELL.x && z === PAD_CELL.z) return { items, ok: false, reason: 'pad' };
  if (items.some((it) => it.x === x && it.z === z)) return { items, ok: false, reason: 'occupied' };
  const part = partById(partId);
  if (!part || !(allowance[partId] > 0)) return { items, ok: false, reason: 'locked' };
  const used = items.filter((it) => it.partId === partId).length;
  if (used >= allowance[partId]) return { items, ok: false, reason: 'limit' };
  return { items: [...items, { partId, x, z, rot: ((rot % 4) + 4) % 4 }], ok: true };
}

export function removeAt(items, x, z) {
  return items.filter((it) => !(it.x === x && it.z === z));
}

/** Turns the part on (x, z) by `step` quarter turns (1 = anticlockwise seen from above, 3 = clockwise). */
export function rotateAt(items, x, z, step = 1) {
  return items.map((it) => (it.x === x && it.z === z ? { ...it, rot: ((((it.rot || 0) + step) % 4) + 4) % 4 } : it));
}

/**
 * The numbers a learner reasons about while building: power balance, crew beds,
 * food, water, and whether every module is joined to the landing pad by corridors
 * or neighbouring modules (4-way adjacency, breadth-first from the pad).
 */
export function analyseLayout(items, { solarFactor = 1 } = {}) {
  let produced = 0, used = 0, crew = 0, food = 0, water = 0, storage = 0, litres = 0, tanks = 0;
  for (const it of items) {
    const p = partById(it.partId);
    if (!p) continue;
    const pw = p.id === 'solar-float-array' ? p.power * solarFactor : p.power;
    if (pw > 0) produced += pw; else used += -pw;
    crew += p.crew || 0; food += p.food || 0; water += p.water || 0; storage += p.storage || 0;
    if (p.water) { tanks += 1; litres += p.litres || 0; }
  }
  const occupied = new Map(items.map((it) => [key(it.x, it.z), it]));
  const seen = new Set([key(PAD_CELL.x, PAD_CELL.z)]);
  const queue = [[PAD_CELL.x, PAD_CELL.z]];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(x + dx, z + dz);
      if (!seen.has(k) && occupied.has(k)) { seen.add(k); queue.push([x + dx, z + dz]); }
    }
  }
  const disconnected = items.filter((it) => !seen.has(key(it.x, it.z)));
  produced = Math.round(produced * 10) / 10;
  return {
    produced, used, balance: Math.round((produced - used) * 10) / 10,
    crew, food, water, storage,
    tanks, litres, // water tanks, and the litres of those whose size is known
    disconnected,
    parts: items.length
  };
}

/** Checklist shown beside the grid. Each line is short so it reads as a to-do list. */
export function buildChecklist(items, analysis, newPartIds = [], { skipPower = false } = {}) {
  const list = [
    { id: 'place', label: 'Place at least 3 parts', done: items.length >= 3 },
    { id: 'new', label: newPartIds.length ? 'Use a part you just unlocked' : 'Use an unlocked (non-starter) part', done: items.some((it) => (newPartIds.length ? newPartIds.includes(it.partId) : partById(it.partId)?.source.type !== 'starter')) },
    { id: 'connect', label: 'Join every part to the landing pad', done: items.length > 0 && analysis.disconnected.length === 0 },
    { id: 'power', label: 'Make at least as much power as you use', done: items.length > 0 && analysis.balance >= 0 },
    { id: 'beds', label: 'Grow enough food for your crew', done: analysis.crew === 0 || analysis.food >= analysis.crew }
  ];
  // A mission kit with no generator cannot balance its own power, so that check is left out.
  return skipPower ? list.filter((c) => c.id !== 'power') : list;
}

/** True when a part list holds nothing that makes power. */
export const kitHasNoGenerator = (partIds = []) => partIds.length > 0 && !partIds.some((id) => (partById(id)?.power || 0) > 0);

/** Saves the layout for one planet and records which parts the learner has now built with. */
export function saveLayout(state, planetId, items) {
  const clean = items
    .filter((it) => partById(it.partId) && inGrid(it.x, it.z))
    .slice(0, GRID_SIZE * GRID_SIZE)
    .map(({ partId, x, z, rot }) => ({ partId, x, z, rot: rot || 0 }));
  const seen = new Set([...(state.buildSeenParts || []), ...clean.map((it) => it.partId)]);
  return {
    ...state,
    buildLayouts: { ...(state.buildLayouts || {}), [planetId]: { items: clean, savedAt: new Date().toISOString() } },
    buildSeenParts: [...seen]
  };
}

/**
 * Parts unlocked on this planet that the learner has not yet built with.
 * Drives the "New parts ready: build it in 3D" prompt after every unlock.
 */
export function newlyUnlockedParts(state, planetId) {
  const allowance = partAllowance(state, planetId);
  const seen = new Set(state.buildSeenParts || []);
  // Starter parts and the field lab kit are always there, so they are never "new".
  return BUILD_PARTS.filter((p) => p.source.type !== 'starter' && p.source.type !== 'journey' && allowance[p.id] > 0 && !seen.has(p.id));
}

/** Marks parts as acknowledged without building (the learner chose "Later"). */
export function dismissNewParts(state, partIds) {
  return { ...state, buildSeenParts: [...new Set([...(state.buildSeenParts || []), ...partIds])] };
}

/** World position (planet scene units) of a grid cell, relative to the base anchor. */
export function cellToWorld(x, z) {
  return [(x - PAD_CELL.x) * CELL, (z - PAD_CELL.z) * CELL];
}

// Ensure the species/feature catalogues stay in step with this file in tests.
export const SOURCE_CATALOGS = { FEATURE_CATALOG, SPECIES_CATALOG };
