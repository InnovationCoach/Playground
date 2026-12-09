/**
 * Mission builds: after a crew mission, the learner builds the thing the crew planned,
 * in 3D, on their own base. Each goal uses a number or idea the crew worked out, so the
 * build checks the maths instead of decorating it.
 *
 * Pure model. Grid: x grows to the east, z grows to the south (row 1 of the plot map is north).
 */
import { PAD_CELL, analyseLayout, partById } from './buildBay.js';
import { SENSOR_SPACING, TALL_LOOKS, armedGuide, cellsApart, isTall } from './buildGuide.js';
import { missionById } from './crewMissions.js';

export const BUILD_CREDITS = 15;

const count = (items, id) => items.filter((it) => it.partId === id).length;
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) === 1;
const nextTo = (items, a, b) => items.some((i) => i.partId === a && items.some((j) => j.partId === b && near(i, j)));
const joined = (items, analysis) => items.length > 0 && analysis.disconnected.length === 0;
const cellsOf = (items, id) => items.filter((it) => it.partId === id).map((it) => [it.x, it.z]);
const offCells = (a) => a.disconnected.map((d) => [d.x, d.z]);
/** Power made and used by the mission kit's own parts only (the storm grid goal counts these). */
export const kitBalance = (items, kit) => {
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
      { id: 'pods', label: 'Place 4 shelter pods (24 settlers ÷ 6 = 4)', check: (items) => count(items, 'shelter-pod') === 4,
        progress: (items) => `${count(items, 'shelter-pod')} / 4 shelter pods`, focus: (items) => ({ cells: cellsOf(items, 'shelter-pod'), why: count(items, 'shelter-pod') > 4 ? 'Exactly 4 pods: you have too many. Remove one.' : 'Each pod shelters 6 settlers. 24 settlers need 4 pods.' }) },
      { id: 'frame', label: 'Put a braced storm frame right next to a pod (sharing a side, not diagonal)', check: (items) => nextTo(items, 'storm-frame', 'shelter-pod'),
        focus: (items) => ({ cells: cellsOf(items, 'shelter-pod'), part: 'storm-frame', why: count(items, 'shelter-pod') ? 'Pick the storm frame: the green plots touch a pod.' : 'Place a shelter pod first, then put the frame on a plot that shares a side with it.' }) },
      { id: 'alarm', label: 'Add the storm alarm (rings above 60 km/h)', check: (items) => count(items, 'storm-alarm') >= 1, focus: () => ({ cells: [], part: 'storm-alarm', why: 'Pick the Storm Alarm and place it on any empty plot joined to the base.' }) },
      { id: 'tank', label: 'Add the sealed rain tank for clean water', check: (items) => count(items, 'rain-tank') >= 1, focus: () => ({ cells: [], part: 'rain-tank', why: 'Pick the Sealed Rain Tank and place it on any empty plot joined to the base.' }) },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a), progress: (items, a) => (a.disconnected.length ? `${a.disconnected.length} not joined` : null),
        focus: (items, a) => ({ cells: offCells(a), why: 'Highlighted parts are not joined. Fill the gap to the pad with corridors or other parts, sharing a side.' }) }
    ]
  },
  'crew-greenhouse-colony': {
    thing: 'greenhouse colony',
    title: 'Build the greenhouse colony',
    intro: 'Each 30 m² module grows 30,000 kcal/day for 12 settlers — build 3 modules (90 m²) to feed all 36 settlers.',
    kit: ['greenhouse-module', 'irrigation-tank', 'soil-probe'],
    goals: [
      { id: 'modules', label: 'Place 3 greenhouse modules (3 × 30 m² = 90 m²)', check: (items) => count(items, 'greenhouse-module') >= 3,
        progress: (items) => `${count(items, 'greenhouse-module')} / 3 modules`, focus: (items) => ({ cells: cellsOf(items, 'greenhouse-module'), part: 'greenhouse-module', why: 'Each module is 30 m². 90 m² needs 3 modules.' }) },
      { id: 'tank', label: 'Put an irrigation tank next to a greenhouse (sharing a side, not diagonal). It delivers 90 L a day', check: (items) => nextTo(items, 'irrigation-tank', 'greenhouse-module'),
        focus: (items) => ({ cells: cellsOf(items, 'greenhouse-module'), part: 'irrigation-tank', why: 'Pick the irrigation tank: the green plots touch a greenhouse.' }) },
      { id: 'probe', label: 'Put a soil probe next to a greenhouse (sharing a side, not diagonal)', check: (items) => nextTo(items, 'soil-probe', 'greenhouse-module'),
        focus: (items) => ({ cells: cellsOf(items, 'greenhouse-module'), part: 'soil-probe', why: 'Pick the soil probe: the green plots touch a greenhouse.' }) },
      { id: 'food', label: 'Grow food for all 36 settlers (3 modules × 12)', check: (items, a) => a.food >= 36, progress: (items, a) => `Food for ${a.food} / 36 settlers`,
        focus: (items) => ({ cells: cellsOf(items, 'greenhouse-module'), why: 'Each greenhouse module feeds 12 settlers.' }) },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a), progress: (items, a) => (a.disconnected.length ? `${a.disconnected.length} not joined` : null),
        focus: (items, a) => ({ cells: offCells(a), why: 'Highlighted parts are not joined. Fill the gap to the pad, sharing a side.' }) }
    ]
  },
  'crew-ice-rescue': {
    thing: 'rescue route',
    title: 'Build the rescue route',
    intro: 'The team is 3 plots north and 4 plots east of your pad. As the crow flies that is √(3² + 4²) = 5 plots, but sleds can only travel along the grid lines (north–south or east–west), never diagonally.',
    kit: ['rescue-ramp', 'sled-depot', 'rescue-beacon'],
    marker: { x: PAD_CELL.x + 4, z: PAD_CELL.z - 3, label: 'Trapped team' },
    goals: [
      { id: 'beacon', label: 'Put the rescue beacon on the trapped team’s plot', check: (items, a, m) => items.some((it) => it.partId === 'rescue-beacon' && it.x === m.x && it.z === m.z),
        focus: (items, a, m) => ({ cells: [[m.x, m.z]], part: 'rescue-beacon', why: 'The flag plot: 4 east and 3 north of the pad.' }) },
      { id: 'route', label: 'Join the beacon to the pad with a route', check: (items, a, m) => routeLength(items, m) < Infinity,
        focus: (items, a, m) => ({ cells: [[m.x, m.z], ...offCells(a)], why: 'Build a line of plots from the pad to the flag, each sharing a side with the next.' }) },
      { id: 'short', label: 'Shortest route: 6 route plots (4 east + 3 north − 1)', check: (items, a, m) => routeLength(items, m) === 6,
        progress: (items, a, m) => { const r = routeLength(items, m); return r === Infinity ? 'No route yet' : `Route: ${r} plots (shortest is 6)`; },
        focus: (items, a, m) => ({ cells: [[m.x, m.z]], why: 'Go only east and north: no detours, no diagonals.' }) },
      { id: 'ramps', label: 'Use at least 3 ice ramps', check: (items) => count(items, 'rescue-ramp') >= 3, progress: (items) => `${count(items, 'rescue-ramp')} / 3 ice ramps`,
        focus: (items) => ({ cells: cellsOf(items, 'rescue-ramp'), part: 'rescue-ramp', why: 'Ice ramps are route plots across the ice.' }) },
      { id: 'depot', label: 'Put the sled depot right next to the pad (sharing a side, not diagonal)', check: (items) => items.some((it) => it.partId === 'sled-depot' && near(it, PAD_CELL)),
        focus: () => ({ cells: [[PAD_CELL.x, PAD_CELL.z]], part: 'sled-depot', why: 'Pick the sled depot: the green plots touch a side of the landing pad.' }) }
    ]
  },
  'crew-storm-grid': {
    thing: 'storm grid',
    title: 'Build the storm grid',
    intro: 'By day the clinic (4 kW) and the water pump (3 kW) need 7 kW. Each storm turbine makes about 5 kW (your engineer’s 4.8 kW, rounded). On calm nights only the clinic runs: 4 kW × 9 h = 36 kWh, so 2 night batteries of 20 kWh.',
    kit: ['grid-turbine', 'lightning-rod', 'grid-battery', 'clinic', 'water-pump'],
    goals: [
      { id: 'needs', label: 'Place the clinic and the water pump', check: (items) => count(items, 'clinic') >= 1 && count(items, 'water-pump') >= 1,
        progress: (items) => `${Math.min(1, count(items, 'clinic')) + Math.min(1, count(items, 'water-pump'))} / 2 placed`, focus: (items) => ({ cells: [...cellsOf(items, 'clinic'), ...cellsOf(items, 'water-pump')], part: count(items, 'clinic') ? 'water-pump' : 'clinic', why: 'The clinic uses 4 kW and the pump 3 kW.' }) },
      { id: 'power', label: 'By day, your storm turbines alone cover the clinic and pump (7 kW). Other power on your base does not count here', check: (items) => { const b = kitBalance(items, MISSION_BUILDS['crew-storm-grid'].kit); return b.used >= 7 && b.made >= b.used; },
        progress: (items) => { const b = kitBalance(items, MISSION_BUILDS['crew-storm-grid'].kit); return `Turbines ${b.made} / ${Math.max(7, b.used)} kW`; },
        focus: (items) => ({ cells: cellsOf(items, 'grid-turbine'), part: 'grid-turbine', why: 'Only the mission kit counts: storm turbines make 5 kW each, so 2 turbines cover 7 kW.' }) },
      { id: 'rod', label: 'Put a lightning rod next to a turbine (sharing a side, not diagonal)', check: (items) => nextTo(items, 'lightning-rod', 'grid-turbine'),
        focus: (items) => ({ cells: cellsOf(items, 'grid-turbine'), part: 'lightning-rod', why: 'Pick the lightning rod: the green plots touch a turbine.' }) },
      { id: 'night', label: 'Add 2 night batteries (36 kWh for the clinic on a calm night)', check: (items) => count(items, 'grid-battery') >= 2,
        progress: (items) => `Storage: ${count(items, 'grid-battery') * 20} / 36 kWh`, focus: (items) => ({ cells: cellsOf(items, 'grid-battery'), part: 'grid-battery', why: 'Each night battery stores 20 kWh. 36 kWh needs 2.' }) },
      { id: 'joined', label: 'Join every part to the landing pad', check: (items, a) => joined(items, a), progress: (items, a) => (a.disconnected.length ? `${a.disconnected.length} not joined` : null),
        focus: (items, a) => ({ cells: offCells(a), why: 'Highlighted parts are not joined. Fill the gap to the pad, sharing a side.' }) }
    ]
  }
};

/** Task 1 of every mission journey: set up a small weather lab before the storm. Not a crew mission build, so no credits. */
const TALL = TALL_LOOKS;
export const LAB_BUILD_ID = 'journey-lab';
MISSION_BUILDS[LAB_BUILD_ID] = {
  thing: 'field lab',
  title: 'Set up your field lab',
  intro: 'Before the storm comes, scientists measure it. Set up a lab, two wind sensors and a rain gauge, and join them to your landing pad.',
  kit: ['field-lab', 'wind-sensor', 'rain-gauge', 'corridor'],
  journey: true,
  goals: [
    { id: 'lab', label: 'Place the field lab', check: (items) => count(items, 'field-lab') >= 1, focus: () => ({ cells: [], part: 'field-lab', why: 'Pick the Field Lab and place it on any empty plot.' }) },
    { id: 'wind', label: `Place 2 wind sensors at least ${SENSOR_SPACING} plots apart, so you can compare readings`, check: (items) => {
      const s = items.filter((it) => it.partId === 'wind-sensor');
      return s.length >= 2 && cellsApart(s[0], s[1]) >= SENSOR_SPACING;
    }, progress: (items) => {
      const s = items.filter((it) => it.partId === 'wind-sensor');
      return s.length < 2 ? `${s.length} / 2 wind sensors` : `Spacing: ${cellsApart(s[0], s[1])} / ${SENSOR_SPACING} plots`;
    }, focus: (items) => ({ cells: cellsOf(items, 'wind-sensor'), part: 'wind-sensor', why: `Count the plots between them, diagonal steps too: they need ${SENSOR_SPACING} or more.` }) },
    { id: 'rain', label: 'Keep the rain gauge clear of tall buildings (Field Lab, domes, towers): none on a plot sharing a side with it', check: (items) => items.some((g) => g.partId === 'rain-gauge'
      && !items.some((o) => near(o, g) && TALL.has(partById(o.partId)?.look))),
    focus: (items) => {
      const gauges = items.filter((it) => it.partId === 'rain-gauge');
      const blockers = items.filter((o) => isTall(o.partId) && gauges.some((g) => near(o, g)));
      return { cells: blockers.length ? blockers.map((b) => [b.x, b.z]) : cellsOf(items, 'rain-gauge'), part: 'rain-gauge', why: blockers.length ? 'The highlighted tall building blocks the rain. Move the gauge or the building.' : 'Pick the rain gauge: amber plots are next to a tall building.' };
    } },
    { id: 'joined', label: 'Join every part to the landing pad with corridors', check: (items, a) => joined(items, a), progress: (items, a) => (a.disconnected.length ? `${a.disconnected.length} not joined` : null),
      focus: (items, a) => ({ cells: offCells(a), part: 'corridor', why: 'Highlighted parts are not joined. Lay corridors from the pad to them, each sharing a side.' }) }
  ]
};

export const buildForMission = (missionId) => MISSION_BUILDS[missionId] || null;

/**
 * Empty plots where the armed part would be right next to (sharing a side with, not diagonal to)
 * the part it must touch. Used to highlight good plots in the Build Bay. [] when none apply.
 */
export function adjacentCells(items, armedId) {
  return armedGuide(items, armedId).good;
}

/** Live goal status for the Build Bay. */
export function checkMissionBuild(missionId, items, analysis = analyseLayout(items)) {
  const b = buildForMission(missionId);
  if (!b) return { goals: [], done: false, doneCount: 0 };
  const goals = b.goals.map((g) => ({
    id: g.id, label: g.label, done: Boolean(g.check(items, analysis, b.marker)),
    progress: g.progress ? g.progress(items, analysis, b.marker) : null,
    focus: g.focus ? g.focus(items, analysis, b.marker) : null
  }));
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
