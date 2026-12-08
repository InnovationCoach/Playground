/**
 * Mission builds: after a crew mission, the learner builds the thing the crew planned,
 * in 3D, on their own base. Each goal uses a number or idea the crew worked out, so the
 * build checks the maths instead of decorating it.
 *
 * Pure model. Grid: x grows to the east, z grows to the south (row 1 of the plot map is north).
 */
import { PAD_CELL, analyseLayout, partById } from './buildBay.js';
import { missionById } from './crewMissions.js';

export const BUILD_CREDITS = 15;

const count = (items, id) => items.filter((it) => it.partId === id).length;
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) === 1;
const nextTo = (items, a, b) => items.some((i) => i.partId === a && items.some((j) => j.partId === b && near(i, j)));
const joined = (items, analysis) => items.length > 0 && analysis.disconnected.length === 0;
const kitBalance = (items, kit) => {
  let made = 0, used = 0;
  for (const it of items) {
    if (!kit.includes(it.partId)) continue;
    const p = partById(it.partId);
    if (p.power > 0) made += p.power; else used -= p.power;
  }
  return { made, used };
};

/** Fewest route plots between the pad and a cell, moving through built plots only. Infinity if not joined. */
export function routeLength(items, target) {
  const occupied = new Set(items.map((it) => `${it.x},${it.z}`));
  const seen = new Map([[`${PAD_CELL.x},${PAD_CELL.z}`, 0]]);
  const queue = [[PAD_CELL.x, PAD_CELL.z]];
  while (queue.length) {
    const [x, z] = queue.shift();
    const d = seen.get(`${x},${z}`);
    if (x === target.x && z === target.z) return d - 1; // plots between pad and target
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${z + dz}`;
      if (!seen.has(k) && occupied.has(k)) { seen.set(k, d + 1); queue.push([x + dx, z + dz]); }
    }
  }
  return Infinity;
}

export const MISSION_BUILDS = {
  'crew-storm-shelter': {
    thing: 'storm shelter',
    title: 'Build the storm shelter',
    intro: 'Your crew planned it. Now build it before the storm hits Thalassa.',
    kit: ['shelter-pod', 'storm-frame', 'storm-alarm', 'rain-tank'],
    goals: [
      { id: 'pods', label: 'Place 4 shelter pods (24 settlers ÷ 6 = 4)', check: (items) => count(items, 'shelter-pod') === 4 },
      { id: 'frame', label: 'Put a braced storm frame right next to a pod (sharing a side, not diagonal)', check: (items) => nextTo(items, 'storm-frame', 'shelter-pod') },
      { id: 'alarm', label: 'Add the storm alarm (rings above 60 km/h)', check: (items) => count(items, 'storm-alarm') >= 1 },
      { id: 'tank', label: 'Add the sealed rain tank for clean water', check: (items) => count(items, 'rain-tank') >= 1 },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a) }
    ]
  },
  'crew-greenhouse-colony': {
    thing: 'greenhouse colony',
    title: 'Build the greenhouse colony',
    intro: 'Each 30 m² module grows 30,000 kcal/day for 12 settlers — build 3 modules (90 m²) to feed all 36 settlers.',
    kit: ['greenhouse-module', 'irrigation-tank', 'soil-probe'],
    goals: [
      { id: 'modules', label: 'Place 3 greenhouse modules (3 × 30 m² = 90 m²)', check: (items) => count(items, 'greenhouse-module') >= 3 },
      { id: 'tank', label: 'Put an irrigation tank next to a greenhouse (sharing a side, not diagonal). It delivers 90 L a day', check: (items) => nextTo(items, 'irrigation-tank', 'greenhouse-module') },
      { id: 'probe', label: 'Put a soil probe next to a greenhouse (sharing a side, not diagonal)', check: (items) => nextTo(items, 'soil-probe', 'greenhouse-module') },
      { id: 'food', label: 'Grow food for all 36 settlers (3 modules × 12)', check: (items, a) => a.food >= 36 },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a) }
    ]
  },
  'crew-ice-rescue': {
    thing: 'rescue route',
    title: 'Build the rescue route',
    intro: 'The team is 3 plots north and 4 plots east of your pad. As the crow flies that is √(3² + 4²) = 5 plots, but sleds can only travel along the grid lines (north–south or east–west), never diagonally.',
    kit: ['rescue-ramp', 'sled-depot', 'rescue-beacon'],
    marker: { x: PAD_CELL.x + 4, z: PAD_CELL.z - 3, label: 'Trapped team' },
    goals: [
      { id: 'beacon', label: 'Put the rescue beacon on the trapped team’s plot', check: (items, a, m) => items.some((it) => it.partId === 'rescue-beacon' && it.x === m.x && it.z === m.z) },
      { id: 'route', label: 'Join the beacon to the pad with a route', check: (items, a, m) => routeLength(items, m) < Infinity },
      { id: 'short', label: 'Shortest route: 6 route plots (4 east + 3 north − 1)', check: (items, a, m) => routeLength(items, m) === 6 },
      { id: 'ramps', label: 'Use at least 3 ice ramps', check: (items) => count(items, 'rescue-ramp') >= 3 },
      { id: 'depot', label: 'Put the sled depot right next to the pad (sharing a side, not diagonal)', check: (items) => items.some((it) => it.partId === 'sled-depot' && near(it, PAD_CELL)) }
    ]
  },
  'crew-storm-grid': {
    thing: 'storm grid',
    title: 'Build the storm grid',
    intro: 'By day the clinic (4 kW) and the water pump (3 kW) need 7 kW. Each storm turbine makes about 5 kW (your engineer’s 4.8 kW, rounded). On calm nights only the clinic runs: 4 kW × 9 h = 36 kWh, so 2 night batteries of 20 kWh.',
    kit: ['grid-turbine', 'lightning-rod', 'grid-battery', 'clinic', 'water-pump'],
    goals: [
      { id: 'needs', label: 'Place the clinic and the water pump', check: (items) => count(items, 'clinic') >= 1 && count(items, 'water-pump') >= 1 },
      { id: 'power', label: 'By day, your turbines cover the clinic and pump (7 kW)', check: (items) => { const b = kitBalance(items, MISSION_BUILDS['crew-storm-grid'].kit); return b.used >= 7 && b.made >= b.used; } },
      { id: 'rod', label: 'Put a lightning rod next to a turbine (sharing a side, not diagonal)', check: (items) => nextTo(items, 'lightning-rod', 'grid-turbine') },
      { id: 'night', label: 'Add 2 night batteries (36 kWh for the clinic on a calm night)', check: (items) => count(items, 'grid-battery') >= 2 },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a) }
    ]
  }
};

/** Task 1 of every mission journey: set up a small weather lab before the storm. Not a crew mission build, so no credits. */
const TALL = new Set(['lab', 'dome', 'tower', 'workshop', 'innovation', 'observatory', 'spire']);
const cellsApart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
export const LAB_BUILD_ID = 'journey-lab';
MISSION_BUILDS[LAB_BUILD_ID] = {
  thing: 'field lab',
  title: 'Set up your field lab',
  intro: 'Before the storm comes, scientists measure it. Set up a lab, two wind sensors and a rain gauge, and join them to your landing pad.',
  kit: ['field-lab', 'wind-sensor', 'rain-gauge', 'corridor'],
  journey: true,
  goals: [
    { id: 'lab', label: 'Place the field lab', check: (items) => count(items, 'field-lab') >= 1 },
    { id: 'wind', label: 'Place 2 wind sensors at least 3 plots apart, so you can compare readings', check: (items) => {
      const s = items.filter((it) => it.partId === 'wind-sensor');
      return s.length >= 2 && cellsApart(s[0], s[1]) >= 3;
    } },
    { id: 'rain', label: 'Put the rain gauge in the open: no building right next to it', check: (items) => items.some((g) => g.partId === 'rain-gauge'
      && !items.some((o) => near(o, g) && TALL.has(partById(o.partId)?.look))) },
    { id: 'joined', label: 'Join every part to the landing pad with corridors', check: (items, a) => joined(items, a) }
  ]
};

export const buildForMission = (missionId) => MISSION_BUILDS[missionId] || null;

/** Parts a mission build wants right next to another part (sharing a side): armed part → what it must touch. */
const ADJACENT_TO = {
  'storm-frame': ['shelter-pod'],
  'irrigation-tank': ['greenhouse-module'],
  'soil-probe': ['greenhouse-module'],
  'lightning-rod': ['grid-turbine'],
  'sled-depot': ['landing-pad']
};

/**
 * Empty plots where the armed part would be right next to (sharing a side with, not diagonal to)
 * the part it must touch. Used to highlight good plots in the Build Bay. [] when none apply.
 */
export function adjacentCells(items, armedId, gridSize, pad) {
  const targets = ADJACENT_TO[armedId];
  if (!targets) return [];
  const taken = new Set(items.map((it) => `${it.x},${it.z}`));
  taken.add(`${pad.x},${pad.z}`);
  const anchors = items.filter((it) => targets.includes(it.partId)).map((it) => [it.x, it.z]);
  if (targets.includes('landing-pad')) anchors.push([pad.x, pad.z]);
  const out = new Map();
  for (const [x, z] of anchors) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= gridSize || nz >= gridSize || taken.has(`${nx},${nz}`)) continue;
      out.set(`${nx},${nz}`, [nx, nz]);
    }
  }
  return [...out.values()];
}

/** Live goal status for the Build Bay. */
export function checkMissionBuild(missionId, items, analysis = analyseLayout(items)) {
  const b = buildForMission(missionId);
  if (!b) return { goals: [], done: false, doneCount: 0 };
  const goals = b.goals.map((g) => ({ id: g.id, label: g.label, done: Boolean(g.check(items, analysis, b.marker)) }));
  const doneCount = goals.filter((g) => g.done).length;
  return { goals, doneCount, done: doneCount === goals.length };
}

/** Records a finished mission build once and adds a small bonus. */
export function markMissionBuilt(state, missionId, now = Date.now()) {
  const rec = state.crewMissions?.[missionId];
  if (!rec || rec.status !== 'success' || rec.built) return { state, first: false };
  return {
    state: { ...state, credits: (state.credits || 0) + BUILD_CREDITS, crewMissions: { ...state.crewMissions, [missionId]: { ...rec, built: true, builtAt: now } } },
    first: true
  };
}

/** The mission whose build the learner should do next (won but not built). */
export function pendingMissionBuild(state) {
  const entry = Object.entries(state?.crewMissions || {}).find(([id, r]) => r?.status === 'success' && !r.built && MISSION_BUILDS[id]);
  return entry ? { missionId: entry[0], mission: missionById(entry[0]), build: MISSION_BUILDS[entry[0]] } : null;
}
