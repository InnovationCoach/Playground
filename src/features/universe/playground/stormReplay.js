import { GRID_SIZE } from './buildBay.js';
import { WIND_DIRS } from './stormModel.js';

/**
 * Storm replay timeline: pure maths that turns a storm result (from runStorm) into
 * what the 3D replay shows at each moment. The replay never changes the result;
 * it only acts out the damage the model already worked out.
 *
 * Timeline (seconds): 0 to 2 the storm builds, 2 to 6.5 it peaks, 6.5 to 9 it eases.
 * The gust front sweeps across the base from the upwind edge, so parts nearer the
 * wind are hit first.
 */
export const REPLAY_SECONDS = 9;
const BUILD_END = 2;
const PEAK_END = 6.5;
const FRONT_START = 1.2;
const FRONT_SWEEP = 2.6;
const MAX_SWAY = 0.22;
const QUIET_SWAY = 0.025;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

/** Storm strength from 0 (calm) to 1 (peak) at time t. Settles at 0.15 after the storm. */
export function stormIntensity(t) {
  if (t <= 0) return 0;
  if (t < BUILD_END) return smooth(t / BUILD_END);
  if (t < PEAK_END) return 1;
  return 1 - 0.85 * smooth((t - PEAK_END) / (REPLAY_SECONDS - PEAK_END));
}

/** Quarry flood water level from 0 to 1: rises during the peak, stays after. */
export function floodLevel(t) {
  return smooth((t - 2.5) / 4);
}

/** Unit vector the wind blows towards (downwind) on the grid. */
export function downwind(windFrom) {
  const [sx, sz] = (WIND_DIRS[windFrom] || WIND_DIRS.N).step;
  return [-sx, -sz];
}

/** How far a cell is from the upwind edge, 0 (first hit) to 1 (last hit). */
function depth(x, z, windFrom) {
  const [dx, dz] = downwind(windFrom);
  const along = dx !== 0 ? (dx > 0 ? x : GRID_SIZE - 1 - x) : (dz > 0 ? z : GRID_SIZE - 1 - z);
  return along / (GRID_SIZE - 1);
}

/** Final lean of a part once the storm has passed, from its damage. */
export function settleTilt(damage) {
  if (damage >= 60) return 0.2;
  if (damage >= 25) return 0.07;
  return 0;
}

/** Per-part plan for the replay: when the gust front reaches it, how hard it sways, how far it leans after. */
export function replayPlan(storm) {
  if (!storm) return [];
  return storm.parts.map((p) => ({
    key: `${p.x},${p.z}`,
    x: p.x,
    z: p.z,
    damage: p.damage,
    hitAt: FRONT_START + FRONT_SWEEP * depth(p.x, p.z, storm.windFrom),
    sway: QUIET_SWAY + MAX_SWAY * clamp01(p.damage / 100),
    lean: settleTilt(p.damage),
    // Small fixed phase offset so neighbours do not move in step (deterministic, no randomness).
    phase: ((p.x * 7 + p.z * 13) % 10) / 10 * Math.PI * 2
  }));
}

/**
 * Tilt (radians, leaning downwind) of one part at time t.
 * Before the gust front arrives the part is still. After, it sways with the storm
 * and slowly takes on its final lean; when the storm eases only the lean remains.
 */
export function partTilt(entry, t) {
  if (t < entry.hitAt) return 0;
  const since = t - entry.hitAt;
  const lean = entry.lean * smooth(since / 2.5);
  const sway = entry.sway * stormIntensity(t) * (0.6 + 0.4 * Math.sin(since * 7.5 + entry.phase));
  return lean + Math.max(0, sway);
}

/** True once the part's damage ring should show (shortly after the front hits it). */
export function ringShown(entry, t) {
  return t >= entry.hitAt + 0.7;
}

/** Rotation (x, z) that leans a part's top downwind by `tilt` radians. */
export function leanRotation(tilt, windFrom) {
  const [dx, dz] = downwind(windFrom);
  return [tilt * dz, -tilt * dx];
}

/** Moments of a lightning flash (not in the sheltered quarry), for a short bright light. */
export const LIGHTNING_AT = [2.8, 4.3, 5.1];
export function lightning(t, site) {
  if (site === 'quarry') return 0;
  for (const at of LIGHTNING_AT) {
    const d = t - at;
    if (d >= 0 && d < 0.25) return 1 - d / 0.25;
  }
  return 0;
}

/**
 * Sea surge timing (planet sea platform). Waves arrive in pulses: each pulse starts just
 * outside the windward edge and rolls downwind. Under the pulses the water level slowly
 * builds. Heights are in the replay's grid units and are scaled by the model's depth, so
 * walls and parts the learner built decide where the water reaches.
 */
export const SURGE = { start: 1.4, period: 2.3, pulses: 4, speed: 12, width: 4.5, level: 1.4, crest: 1.6 };

/** How far the standing flood has built, 0 to 1. */
export function surgeRise(t) {
  return smooth((t - 1.6) / 4.5);
}

/** Crest strength (0 to 1) at `along` grid units from the windward edge at time t. */
export function crestAt(along, t) {
  let c = 0;
  for (let i = 0; i < SURGE.pulses; i += 1) {
    const p = t - SURGE.start - i * SURGE.period;
    if (p < 0) continue;
    const front = -3 + p * SURGE.speed;
    const k = Math.exp(-(((along - front) / SURGE.width) ** 2)) * Math.exp(-Math.max(0, front) / 45);
    c = Math.max(c, k);
  }
  return c * stormIntensity(t);
}

/** Water height above the deck for a point with model depth (0 to 1). */
export function waterHeight(depth, along, t) {
  if (!(depth > 0)) return 0;
  return depth * SURGE.level * surgeRise(t) + crestAt(along, t) * SURGE.crest * (0.25 + depth);
}

/** Time the latest wave reached `along` (for spray), or null before the first arrives. */
export function pulseArrival(along, t) {
  for (let i = SURGE.pulses - 1; i >= 0; i -= 1) {
    const at = SURGE.start + i * SURGE.period + (along + 3) / SURGE.speed;
    if (t >= at) return at;
  }
  return null;
}

/** How full the lava-plain puddles are (0 to 1): rain keeps running in through the storm. */
export function puddleFill(t) {
  return smooth((t - 1.2) / 6);
}
