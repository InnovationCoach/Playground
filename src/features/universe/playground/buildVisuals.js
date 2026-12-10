/**
 * Build Bay visuals: the pure rules behind the self-explanatory 3D view (no React, no three.js),
 * so every one is unit-tested. Corridor arms, power and joined status, the three engineering
 * lenses, the starter blueprint and which animations run under Calm visuals.
 *
 * Grid: x grows to the east, z grows to the south (row 1 of the plot map is north).
 */
import { GRID_SIZE, PAD_CELL, partById } from './buildBay.js';
import { SENSOR_SPACING, isTall, windShadow } from './buildGuide.js';
import { LAB_BUILD_ID, buildForMission } from './missionBuilds.js';
import { WIND_DIRS, frameAcross } from './stormModel.js';

const key = (x, z) => `${x},${z}`;
const isPad = (x, z) => x === PAD_CELL.x && z === PAD_CELL.z;
/** Sides in anticlockwise order seen from above, the way a part turns (rot 1 = a quarter turn anticlockwise). */
const SIDES = ['n', 'w', 's', 'e'];
const STEP = { n: [0, -1], w: [-1, 0], s: [0, 1], e: [1, 0] };

/* ---------- joined to the pad ---------- */

/** Keys ("x,z") of every plot joined to the landing pad through side-sharing parts, pad included. */
export function connectedSet(items) {
  const occupied = new Set(items.map((it) => key(it.x, it.z)));
  const seen = new Set([key(PAD_CELL.x, PAD_CELL.z)]);
  const queue = [[PAD_CELL.x, PAD_CELL.z]];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const s of SIDES) {
      const k = key(x + STEP[s][0], z + STEP[s][1]);
      if (!seen.has(k) && occupied.has(k)) { seen.add(k); queue.push([x + STEP[s][0], z + STEP[s][1]]); }
    }
  }
  return seen;
}

/** Plot steps from the pad through joined parts: Map "x,z" → distance. The power-up ripple uses it. */
export function padDistances(items) {
  const occupied = new Set(items.map((it) => key(it.x, it.z)));
  const dist = new Map([[key(PAD_CELL.x, PAD_CELL.z), 0]]);
  const queue = [[PAD_CELL.x, PAD_CELL.z]];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const s of SIDES) {
      const nx = x + STEP[s][0], nz = z + STEP[s][1];
      const k = key(nx, nz);
      if (!dist.has(k) && occupied.has(k)) { dist.set(k, dist.get(key(x, z)) + 1); queue.push([nx, nz]); }
    }
  }
  return dist;
}

/* ---------- auto-connecting corridors ---------- */

/**
 * Which sides of plot (x, z) have a neighbour (a part or the landing pad), in world directions,
 * and whether the plot is joined to the pad. { n, e, s, w, connected }.
 */
export function neighbourMask(items, x, z, joined = connectedSet(items)) {
  const occupied = new Set(items.map((it) => key(it.x, it.z)));
  const has = (s) => { const nx = x + STEP[s][0], nz = z + STEP[s][1]; return isPad(nx, nz) || occupied.has(key(nx, nz)); };
  return { n: has('n'), e: has('e'), s: has('s'), w: has('w'), connected: joined.has(key(x, z)) };
}

/**
 * The same mask in the part's own frame. A part turned `rot` quarter turns anticlockwise has its
 * own north arm pointing to world side SIDES[rot], so local side i reads world side i + rot.
 */
export function localMask(mask, rot = 0) {
  const r = ((rot % 4) + 4) % 4;
  const out = { connected: Boolean(mask.connected) };
  SIDES.forEach((s, i) => { out[s] = Boolean(mask[SIDES[(i + r) % 4]]); });
  return out;
}

/** The corridor piece for a mask: none (a sealed pod), end (one arm), straight, elbow, tee or cross. */
export function corridorShape(mask) {
  const arms = SIDES.filter((s) => mask[s]);
  if (arms.length === 0) return 'none';
  if (arms.length === 1) return 'end';
  if (arms.length === 2) return (mask.n && mask.s) || (mask.e && mask.w) ? 'straight' : 'elbow';
  return arms.length === 3 ? 'tee' : 'cross';
}

/**
 * Everything a placed part needs to look right: its corridor arms, whether it is joined and powered.
 * `powered` is the base's power balance check (made ≥ used).
 */
export function layoutStatus(items, { powered = true } = {}) {
  const joined = connectedSet(items);
  return {
    joined,
    powered,
    statusAt: (it) => {
      const mask = localMask(neighbourMask(items, it.x, it.z, joined), it.rot || 0);
      return { mask, connected: mask.connected, powered, live: mask.connected && powered };
    }
  };
}

/* ---------- facing cues ---------- */

/**
 * Which local face of a part turned `rot` the wind hits first: 'front' (+z), 'back' (−z), or 'side'.
 * A storm frame shows its deflector lip on that face; side-on it shows none.
 */
export function windwardFace(rot, windFrom) {
  const wind = WIND_DIRS[windFrom];
  if (!wind) return 'front';
  if (!frameAcross(rot, windFrom)) return 'side';
  // Upwind world side as a SIDES index, then into the part's frame.
  const upwind = { N: 'n', W: 'w', S: 's', E: 'e' }[windFrom];
  const local = SIDES[(SIDES.indexOf(upwind) - (((rot % 4) + 4) % 4) + 4) % 4];
  return local === 's' ? 'front' : local === 'n' ? 'back' : 'side';
}

/* ---------- engineering lenses ---------- */

export const LENS_MODES = [
  { id: 'normal', label: 'Normal', icon: '' },
  { id: 'power', label: 'Power flow', icon: '⚡' },
  { id: 'wind', label: 'Wind & hazard', icon: '💨' },
  { id: 'coverage', label: 'Coverage & clearance', icon: '🛡️' }
];
const LENS_IDS = new Set(LENS_MODES.map((l) => l.id));
export const normaliseLens = (id) => (LENS_IDS.has(id) ? id : 'normal');
/** Next lens for a keyboard shortcut (L). */
export const nextLens = (id) => LENS_MODES[(LENS_MODES.findIndex((l) => l.id === normaliseLens(id)) + 1) % LENS_MODES.length].id;

/** What a part does for power: 'source' (makes it), 'store' (batteries), 'consumer' (uses it) or 'none'. */
export function powerRole(partId) {
  const p = partById(partId);
  if (!p) return 'none';
  if (p.power > 0) return 'source';
  if (p.storage) return 'store';
  if (p.power < 0) return 'consumer';
  return 'none';
}
export const POWER_COLORS = { source: '#facc15', store: '#22d3ee', consumer: '#60a5fa', none: '#64748b', off: '#f59e0b' };

/** Power lens: a colour for each part (amber when not joined or the base is short of power). */
export function powerLens(items, { powered = true } = {}) {
  const joined = connectedSet(items);
  return items.map((it) => {
    const role = powerRole(it.partId);
    const linked = joined.has(key(it.x, it.z));
    const off = role !== 'none' && (!linked || (role === 'consumer' && !powered));
    return { x: it.x, z: it.z, role, linked, off, color: off ? POWER_COLORS.off : POWER_COLORS[role] };
  });
}

/** Parts that do not take wind: route pieces and the frames themselves. */
const WIND_PROOF = new Set(['corridor', 'rescue-ramp', 'storm-frame', 'garden-plot', 'soil-probe']);

/**
 * Wind lens: plots calmed by storm frames standing across the wind, and the parts left exposed.
 * `exposed` lists parts with no frame shadow; tall ones are flagged as most at risk.
 */
export function windLens(items, windFrom = 'N') {
  const shadow = new Map();
  for (const it of items) {
    if (it.partId !== 'storm-frame') continue;
    for (const c of windShadow([it.x, it.z], it.rot || 0, windFrom).cells) {
      const k = key(c.x, c.z);
      if (!shadow.has(k) || shadow.get(k).strength < c.strength) shadow.set(k, c);
    }
  }
  const exposed = items
    .filter((it) => !WIND_PROOF.has(it.partId) && !shadow.has(key(it.x, it.z)))
    .map((it) => ({ x: it.x, z: it.z, tall: isTall(it.partId) }));
  const frames = items.filter((it) => it.partId === 'storm-frame').map((it) => ({ x: it.x, z: it.z, across: frameAcross(it.rot || 0, windFrom) }));
  return { shadow: [...shadow.values()], exposed, frames, wind: WIND_DIRS[windFrom] || WIND_DIRS.N };
}

/** Coverage radius in plots for parts that watch or protect an area. */
export const COVERAGE_RADIUS = { 'storm-alarm': 3, 'lightning-rod': 2, 'wind-sensor': SENSOR_SPACING };

/**
 * Coverage lens: the rain gauge's clear-sky cone (blocked by a tall neighbour), the wind sensor's
 * spacing ring (amber when another sensor is inside it), and the alarm / lightning rod rings.
 */
export function coverageLens(items) {
  const at = new Map(items.map((it) => [key(it.x, it.z), it]));
  const zones = [];
  for (const it of items) {
    if (it.partId === 'rain-gauge') {
      const blockers = Object.values(STEP).map(([dx, dz]) => at.get(key(it.x + dx, it.z + dz))).filter((o) => o && isTall(o.partId));
      zones.push({ kind: 'cone', partId: it.partId, x: it.x, z: it.z, ok: blockers.length === 0, blockers: blockers.map((b) => [b.x, b.z]) });
    } else if (it.partId === 'wind-sensor') {
      const crowd = items.some((o) => o !== it && o.partId === 'wind-sensor' && Math.max(Math.abs(o.x - it.x), Math.abs(o.z - it.z)) < SENSOR_SPACING);
      zones.push({ kind: 'square', partId: it.partId, x: it.x, z: it.z, radius: SENSOR_SPACING - 1, ok: !crowd });
    } else if (COVERAGE_RADIUS[it.partId]) {
      zones.push({ kind: 'ring', partId: it.partId, x: it.x, z: it.z, radius: COVERAGE_RADIUS[it.partId], ok: true });
    }
  }
  return zones;
}

/* ---------- starter blueprint (Step 1 labs only) ---------- */

/** One valid starter arrangement per Step 1 lab build. Never for crew missions or stretch challenges. */
export const STARTER_BLUEPRINTS = {
  'lab-lyra-weather': [
    { partId: 'rain-gauge', x: 1, z: 4, rot: 0 },
    { partId: 'corridor', x: 2, z: 4, rot: 0 },
    { partId: 'wind-sensor', x: 3, z: 4, rot: 0 },
    { partId: 'field-lab', x: 5, z: 4, rot: 0 },
    { partId: 'wind-sensor', x: 6, z: 4, rot: 0 }
  ],
  'lab-aurora-bio': [
    { partId: 'field-lab', x: 5, z: 4, rot: 0 },
    { partId: 'irrigation-tank', x: 6, z: 4, rot: 0 },
    { partId: 'soil-probe', x: 4, z: 3, rot: 0 },
    { partId: 'soil-probe', x: 4, z: 5, rot: 0 }
  ],
  'lab-cygnus-cryo': [
    { partId: 'sled-depot', x: 5, z: 4, rot: 0 },
    { partId: 'field-lab', x: 3, z: 4, rot: 0 },
    { partId: 'seismic-anchor', x: 2, z: 4, rot: 0 },
    { partId: 'corridor', x: 6, z: 4, rot: 0 },
    { partId: 'seismic-anchor', x: 7, z: 4, rot: 0 }
  ],
  'lab-helix-volt': [
    { partId: 'field-lab', x: 3, z: 4, rot: 0 },
    { partId: 'clinic', x: 5, z: 4, rot: 0 },
    { partId: 'lightning-rod', x: 6, z: 4, rot: 0 },
    { partId: 'lightning-rod', x: 4, z: 3, rot: 0 },
    { partId: 'grid-battery', x: 4, z: 5, rot: 0 }
  ]
};
STARTER_BLUEPRINTS[LAB_BUILD_ID] = STARTER_BLUEPRINTS['lab-lyra-weather'];

/** True when a build may offer the blueprint toggle at all. */
export function blueprintOffered(challengeId) {
  const b = challengeId ? buildForMission(challengeId) : null;
  return Boolean(b?.journey && !b.stretch && STARTER_BLUEPRINTS[challengeId]);
}

/** Blueprint parts the learner placed (in its kit). The outline hides from 2. */
export const BLUEPRINT_HIDE_AT = 2;
export function blueprintState(challengeId, items, toggledOn) {
  const offered = blueprintOffered(challengeId);
  if (!offered) return { offered: false, visible: false, cells: [] };
  const kit = new Set(buildForMission(challengeId).kit);
  const placed = items.filter((it) => kit.has(it.partId)).length;
  const taken = new Set(items.map((it) => key(it.x, it.z)));
  const cells = STARTER_BLUEPRINTS[challengeId].filter((b) => !taken.has(key(b.x, b.z)));
  return { offered, visible: Boolean(toggledOn) && placed < BLUEPRINT_HIDE_AT, placed, cells };
}

/* ---------- Calm visuals ---------- */

/**
 * Which animations run. Calm visuals (or reduced motion, or a paused scene) turn every one off;
 * static clarity (textures, corridors, thumbnails, shadows, backdrops, rings, lenses) always stays.
 */
export function motionPlan({ motion = true, calm = false } = {}) {
  const on = Boolean(motion && !calm);
  return { dropIn: on, windRibbons: on, corridorPulse: on, spin: on, motes: on, ripple: on, flow: on };
}

/** True when mission build goals just became all done (false → true). */
export const justCompleted = (prevDone, done) => !prevDone && Boolean(done);

export const inBay = (x, z) => x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE;
