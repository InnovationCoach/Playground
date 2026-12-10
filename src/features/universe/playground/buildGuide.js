/**
 * Build guides: the "what to do and how to do it" helpers for the Build Bay and the
 * surface storm test. Pure model, no React or three.js, so every rule is testable.
 *
 * Grid: x grows to the east, z grows to the south (row 1 of the plot map is north).
 */
import { GRID_SIZE, PAD_CELL, partById } from './buildBay.js';
import { WIND_DIRS, frameAcross } from './stormModel.js';

/** Looks that stand tall enough to block wind and rain (a rain gauge must not stand next to them). */
export const TALL_LOOKS = new Set(['lab', 'dome', 'tower', 'workshop', 'innovation', 'observatory', 'spire']);
export const isTall = (partId) => TALL_LOOKS.has(partById(partId)?.look);

/** Wind sensors must stand at least this many plots apart (counting diagonal steps as one). */
export const SENSOR_SPACING = 3;
export const cellsApart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

/* ---------- plot map badges ---------- */

/** Short readable codes for the plot map (2–3 letters), grouped by what the part does. */
const BADGES = {
  'shelter-pod': ['SHL', 'shelter'], 'storm-frame': ['FRM', 'shelter'], 'storm-alarm': ['ALM', 'shelter'], 'rain-tank': ['TNK', 'water'],
  'solar-float-array': ['SOL', 'power'], 'wind-turbine': ['TRB', 'power'], 'grid-turbine': ['TRB', 'power'], 'geo-plant': ['GEO', 'power'],
  'battery-bank': ['BAT', 'power'], 'grid-battery': ['BAT', 'power'], 'lightning-rod': ['ROD', 'power'],
  'field-lab': ['LAB', 'science'], 'wind-sensor': ['WND', 'science'], 'rain-gauge': ['RNG', 'science'], 'research-laboratory': ['LAB', 'science'],
  'xeno-ecology-lab': ['XLB', 'science'], 'bioscanner-array': ['SCN', 'science'], 'observatory': ['OBS', 'science'],
  corridor: ['COR', 'link'], 'crew-pod': ['POD', 'crew'], 'geodesic-biodome': ['DOM', 'crew'], clinic: ['CLN', 'crew'],
  'greenhouse-module': ['GRN', 'food'], 'hydroponics-bay': ['HYD', 'food'], 'garden-plot': ['GDN', 'food'],
  'irrigation-tank': ['IRR', 'water'], 'soil-probe': ['PRB', 'water'], 'water-tank': ['WTR', 'water'], 'water-pump': ['PMP', 'water'],
  'rescue-ramp': ['RMP', 'link'], 'sled-depot': ['SLD', 'link'], 'rescue-beacon': ['BCN', 'link'], 'seismic-anchor': ['ANC', 'link'],
  'crew-beacon': ['CBN', 'link'], 'mission-monument': ['MKR', 'link'], 'comms-mast': ['MST', 'link']
};

/** { code, group } for a part. Unknown parts get the first three letters of their name. */
export function partBadge(partId) {
  if (BADGES[partId]) return { code: BADGES[partId][0], group: BADGES[partId][1] };
  const name = partById(partId)?.name || partId || '?';
  return { code: name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '?', group: 'other' };
}

export const BADGE_GROUPS = [
  { id: 'shelter', label: 'Shelter' }, { id: 'power', label: 'Power' }, { id: 'science', label: 'Science' },
  { id: 'crew', label: 'Crew' }, { id: 'food', label: 'Food' }, { id: 'water', label: 'Water' },
  { id: 'link', label: 'Route and links' }, { id: 'other', label: 'Other' }
];

/**
 * Which way a part faces: the side its door, windows or working face is on in 3D (the model's +z).
 * Turn 0 faces south, towards the default camera; each turn is 90° anticlockwise seen from above.
 */
export const FACING = [{ arrow: '↓', word: 'south' }, { arrow: '→', word: 'east' }, { arrow: '↑', word: 'north' }, { arrow: '←', word: 'west' }];
export const facing = (rot) => FACING[((rot || 0) % 4 + 4) % 4];
export const turnDegrees = (rot) => (((rot || 0) % 4 + 4) % 4) * 90;

/** The facts a learner needs on the part card itself (not hidden in a hover tooltip). */
export function partPills(part) {
  if (!part) return [];
  const pills = [];
  if (part.power > 0) pills.push({ id: 'power', text: `+${part.power} kW`, tone: 'good' });
  else if (part.power < 0) pills.push({ id: 'power', text: `${part.power} kW`, tone: 'use' });
  if (part.crew) pills.push({ id: 'crew', text: `${part.crew} bed${part.crew === 1 ? '' : 's'}` });
  if (part.food) pills.push({ id: 'food', text: `feeds ${part.food}` });
  if (part.storage) pills.push({ id: 'storage', text: `${part.storage} kWh` });
  if (part.litres) pills.push({ id: 'water', text: `${part.litres} L` });
  if (TALL_LOOKS.has(part.look)) pills.push({ id: 'tall', text: 'Tall' });
  return pills;
}

/* ---------- where the armed part should (or should not) go ---------- */

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const inGrid = (x, z) => x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE;
const isPad = (x, z) => x === PAD_CELL.x && z === PAD_CELL.z;

/** Parts that must sit right next to (sharing a side with) another part, for the mission goals. */
export const ADJACENT_TO = {
  'storm-frame': ['shelter-pod'],
  'irrigation-tank': ['greenhouse-module'],
  'soil-probe': ['greenhouse-module'],
  'lightning-rod': ['grid-turbine'],
  'sled-depot': ['landing-pad']
};

/**
 * Guide for the part in hand: `good` empty plots (green), `avoid` empty plots (amber) with a reason.
 * Rain gauge: avoid plots next to tall buildings. Wind sensor: avoid plots too close to the other sensor.
 */
export function armedGuide(items, armedId) {
  const taken = new Set(items.map((it) => `${it.x},${it.z}`));
  const free = (x, z) => inGrid(x, z) && !isPad(x, z) && !taken.has(`${x},${z}`);
  const good = new Map();
  const avoid = new Map();
  const targets = ADJACENT_TO[armedId];
  if (targets) {
    const anchors = items.filter((it) => targets.includes(it.partId)).map((it) => [it.x, it.z]);
    if (targets.includes('landing-pad')) anchors.push([PAD_CELL.x, PAD_CELL.z]);
    for (const [x, z] of anchors) for (const [dx, dz] of N4) if (free(x + dx, z + dz)) good.set(`${x + dx},${z + dz}`, [x + dx, z + dz]);
  }
  let note = null;
  if (armedId === 'rain-gauge') {
    for (const it of items) {
      if (!isTall(it.partId)) continue;
      for (const [dx, dz] of N4) if (free(it.x + dx, it.z + dz)) avoid.set(`${it.x + dx},${it.z + dz}`, [it.x + dx, it.z + dz]);
    }
    if (avoid.size) note = 'Amber plots are next to a tall building. Rain would be blocked there.';
  }
  if (armedId === 'wind-sensor') {
    const sensors = items.filter((it) => it.partId === 'wind-sensor');
    if (sensors.length === 1) {
      const s = sensors[0];
      for (let x = s.x - (SENSOR_SPACING - 1); x <= s.x + (SENSOR_SPACING - 1); x += 1) {
        for (let z = s.z - (SENSOR_SPACING - 1); z <= s.z + (SENSOR_SPACING - 1); z += 1) if (free(x, z)) avoid.set(`${x},${z}`, [x, z]);
      }
      note = `Amber plots are closer than ${SENSOR_SPACING} plots to your first wind sensor.`;
    }
  }
  if (targets && good.size) note = `Green plots touch a ${targets.includes('landing-pad') ? 'side of the landing pad' : partById(targets[0])?.name}.`;
  return { good: [...good.values()], avoid: [...avoid.values()], note };
}

/**
 * The calm "wind shadow" a storm frame at `cell` makes for a wind from `windFrom`:
 * the 1–2 plots behind it (strong straight behind, weaker beside), only when it stands across the wind.
 * Matches exposureFor in stormModel.js.
 */
export function windShadow(cell, rot, windFrom) {
  const wind = WIND_DIRS[windFrom];
  if (!wind || !cell) return { across: false, cells: [] };
  const across = frameAcross(rot, windFrom);
  if (!across) return { across, cells: [] };
  const [sx, sz] = wind.step;
  const px = sz !== 0 ? 1 : 0;
  const pz = sx !== 0 ? 1 : 0;
  const cells = [];
  for (let d = 1; d <= 2; d += 1) {
    for (const lat of [0, -1, 1]) {
      const x = cell[0] - sx * d + px * lat;
      const z = cell[1] - sz * d + pz * lat;
      if (inGrid(x, z)) cells.push({ x, z, strength: (d === 1 ? 0.55 : 0.4) * (lat === 0 ? 1 : 0.5) });
    }
  }
  return { across, cells };
}

/* ---------- editing: move and undo ---------- */

/** Moves the part on `from` to the empty plot `to`, keeping its turn. Returns { items, ok, reason }. */
export function moveItem(items, from, to) {
  const it = items.find((i) => i.x === from[0] && i.z === from[1]);
  if (!it) return { items, ok: false, reason: 'empty' };
  if (!inGrid(to[0], to[1])) return { items, ok: false, reason: 'outside' };
  if (isPad(to[0], to[1])) return { items, ok: false, reason: 'pad' };
  if (from[0] === to[0] && from[1] === to[1]) return { items, ok: false, reason: 'same' };
  if (items.some((i) => i.x === to[0] && i.z === to[1])) return { items, ok: false, reason: 'occupied' };
  return { items: items.map((i) => (i === it ? { ...i, x: to[0], z: to[1] } : i)), ok: true };
}

export const HISTORY_LIMIT = 20;

/** Undo/redo stacks: { past: items[][], future: items[][] }. */
export const emptyHistory = () => ({ past: [], future: [] });
export function pushHistory(h, prevItems) {
  return { past: [...h.past, prevItems].slice(-HISTORY_LIMIT), future: [] };
}
export function undoHistory(h, current) {
  if (!h.past.length) return null;
  return { items: h.past[h.past.length - 1], history: { past: h.past.slice(0, -1), future: [current, ...h.future].slice(0, HISTORY_LIMIT) } };
}
export function redoHistory(h, current) {
  if (!h.future.length) return null;
  return { items: h.future[0], history: { past: [...h.past, current].slice(-HISTORY_LIMIT), future: h.future.slice(1) } };
}

/* ---------- links between joined parts ---------- */

/** Side-sharing pairs of plots that are joined to the landing pad, for drawing links in 3D. */
export function joinedLinks(items) {
  const occupied = new Set(items.map((it) => `${it.x},${it.z}`));
  occupied.add(`${PAD_CELL.x},${PAD_CELL.z}`);
  const seen = new Set([`${PAD_CELL.x},${PAD_CELL.z}`]);
  const queue = [[PAD_CELL.x, PAD_CELL.z]];
  const links = [];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const [dx, dz] of N4) {
      const k = `${x + dx},${z + dz}`;
      if (!occupied.has(k) || seen.has(k)) continue;
      seen.add(k); queue.push([x + dx, z + dz]);
      links.push([[x, z], [x + dx, z + dz]]);
    }
  }
  return links;
}

/* ---------- first-time coach ---------- */

export const COACH_STEPS = [
  { id: 'pick', text: 'Pick a part card (mission parts come first).' },
  { id: 'place', text: 'Click or tap a green plot. Drag to look around, scroll or pinch to zoom.' },
  { id: 'edit', text: 'Click a placed part to turn it (R), move it (M) or remove it. Undo with ⌘Z / Ctrl+Z.' }
];

/** Which coach step to show: 0 until a part is picked, 1 until one is placed, 2 after. */
export function coachStep({ armed, placedSinceOpen }) {
  if (placedSinceOpen) return 2;
  return armed ? 1 : 0;
}
