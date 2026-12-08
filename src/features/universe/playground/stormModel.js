import { GRID_SIZE, analyseLayout, partById } from './buildBay.js';

/**
 * Storm test: a small, deterministic model of what a storm does to a Build Bay layout.
 * It is a teaching model, not an engineering one. The ideas it shows are real:
 *  - wind push grows with the square of wind speed (twice the speed, four times the push);
 *  - a wall across the wind makes a calm "wind shadow" behind it, a wall side-on does not;
 *  - parts tied together and braced are stronger than parts standing alone;
 *  - rainwater runs downhill and pools in the low corner.
 * Storm damage is to buildings only. People are safe when the alarm warns them in time
 * and there are enough shelter seats. No credits are given for storm scores.
 */

export const STORM_SITES = {
  ridge: { id: 'ridge', name: 'Windy ridge', gust: 120, flood: null, blurb: 'High and open. Gusts of 120 km/h, little rain.' },
  quarry: { id: 'quarry', name: 'Old quarry', gust: 60, flood: 'corner', blurb: 'Low and sheltered. Gusts of 60 km/h, heavy rain that pools in the south-east corner.' },
  // Planet surface sites: used when the storm hits the learner's base on their own planet.
  sea: { id: 'sea', name: 'Sea platform', gust: 110, flood: 'surge', planet: true, blurb: 'Out on the open sea. Gusts of 110 km/h, and storm waves wash over the edge that faces the wind.' },
  plain: { id: 'plain', name: 'Lava plain', gust: 100, flood: 'terrain', planet: true, blurb: 'Open plain. Gusts of 100 km/h and 6 cm of rain that runs downhill into puddles. Storm frames dam the water.' }
};

/** Sites learners can pick in the Build Bay (planet sites come from where the base stands). */
export const BAY_SITES = Object.values(STORM_SITES).filter((s) => !s.planet);

/** Wind directions. `step` points upwind (towards where the wind comes from) on the grid; row 0 is north. */
export const WIND_DIRS = {
  N: { id: 'N', word: 'north', step: [0, -1] },
  E: { id: 'E', word: 'east', step: [1, 0] },
  S: { id: 'S', word: 'south', step: [0, 1] },
  W: { id: 'W', word: 'west', step: [-1, 0] }
};

export const SETTLERS = 24;
export const SEATS_PER_POD = 6;
const LOW_CORNER = { x: GRID_SIZE - 1, z: GRID_SIZE - 1 };

const STRENGTH = { shelter: 45, truss: 90, alarm: 60, tank: 70, corridor: 50 };
const SHAPE = { shelter: 1, truss: 0.5, alarm: 0.7, mast: 0.7, rod: 0.6, tank: 0.8, corridor: 0.8, solar: 1.1, turbine: 0.9 };
const DEFAULT_STRENGTH = 55;
const DEFAULT_SHAPE = 0.9;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = (v) => Math.round(v);

/** Wind load for a gust and how exposed and how "sail-like" a part is. */
export function windLoad(gust, exposure, shape = 1) {
  return (gust / 100) ** 2 * 100 * exposure * shape;
}

/** Damage (0 to 100) once the load beats most of the part's strength. */
export function damageFrom(load, strength) {
  const over = Math.max(0, load - 0.8 * strength);
  return 100 * (1 - Math.exp(-over / strength));
}

/** A storm frame is a wall along its own x axis: turn 0 or 2 runs east-west. */
export function frameAcross(rot, windFrom) {
  const eastWest = (rot || 0) % 2 === 0;
  return windFrom === 'N' || windFrom === 'S' ? eastWest : !eastWest;
}

/** How exposed one part is (0.25 to 1.2) and why. */
function exposureFor(item, byCell, wind) {
  const [sx, sz] = wind.step;
  const px = sz !== 0 ? 1 : 0; // sideways step across the wind lane
  const pz = sx !== 0 ? 1 : 0;
  let frameCut = 0;
  let frameReason = null;
  let sideOn = null;
  for (let d = 1; d <= 2; d += 1) {
    for (const lat of [0, -1, 1]) {
      const other = byCell.get(`${item.x + sx * d + px * lat},${item.z + sz * d + pz * lat}`);
      if (!other || other.partId !== 'storm-frame') continue;
      if (frameAcross(other.rot, wind.id)) {
        const cut = (d === 1 ? 0.55 : 0.4) * (lat === 0 ? 1 : 0.5);
        if (cut > frameCut) { frameCut = cut; frameReason = `Sheltered by the storm frame to the ${wind.word}`; }
      } else if (0.15 > frameCut) {
        frameCut = 0.15;
        sideOn = `The frame to the ${wind.word} is side-on to the wind, so little shelter`;
      }
    }
  }
  const reasons = [];
  let exposure = 1 - frameCut;
  if (frameReason) reasons.push(frameReason); else if (sideOn) reasons.push(sideOn);

  const front = byCell.get(`${item.x + sx},${item.z + sz}`);
  if (front && front.partId !== 'storm-frame') {
    exposure -= 0.2;
    reasons.push(`Behind the ${partById(front.partId)?.name || 'part'} to the ${wind.word}`);
  }

  let open = true;
  for (let d = 1; d < GRID_SIZE; d += 1) {
    if (byCell.has(`${item.x + sx * d},${item.z + sz * d}`)) { open = false; break; }
  }
  if (open && !frameReason) {
    exposure += 0.15;
    reasons.unshift(`Open to the wind from the ${wind.word}`);
  }
  return { exposure: clamp(exposure, 0.25, 1.2), reasons };
}

/** Distance in cells from the edge the wind comes from (0 = first row hit). */
export function rowsFromWindward(x, z, windFrom) {
  if (windFrom === 'N') return z;
  if (windFrom === 'S') return GRID_SIZE - 1 - z;
  if (windFrom === 'E') return GRID_SIZE - 1 - x;
  return x;
}

/**
 * Rain runoff over real ground (heights[z][x] in metres). Each cell gets 6 cm of rain;
 * water then flows to neighbours whose water surface is lower, again and again, so it
 * runs downhill, fills dips into flat puddles and drains slowly off the edges. Storm
 * frames stand on the ground like low walls: water cannot cross them, so it dams up on
 * the uphill side. Returns depth[z][x] (metres) and flow[z][x] (direction water is moving).
 */
export const RAIN_DEPTH = 0.06;
export function rainRunoff(heights, byCell) {
  if (!heights) return null;
  const ITER = 120, RATE = 0.22, DRAIN = 0.03;
  const wall = (x, z) => byCell.get(`${x},${z}`)?.partId === 'storm-frame';
  const ok = (x, z) => x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE && Number.isFinite(heights[z]?.[x]);
  const grid = (v) => Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(v));
  const w = Array.from({ length: GRID_SIZE }, (_, z) => Array.from({ length: GRID_SIZE }, (_, x) => (ok(x, z) && !wall(x, z) ? RAIN_DEPTH : 0)));
  const flow = Array.from({ length: GRID_SIZE }, () => Array.from({ length: GRID_SIZE }, () => [0, 0]));
  for (let it = 0; it < ITER; it += 1) {
    const d = grid(0);
    const last = it === ITER - 1;
    for (let z = 0; z < GRID_SIZE; z += 1) for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!ok(x, z) || wall(x, z) || w[z][x] <= 0) continue;
      const surface = heights[z][x] + w[z][x];
      const outs = [];
      let total = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        let m = 0;
        if (!ok(nx, nz)) m = w[z][x] * DRAIN; // off the edge of the base
        else if (!wall(nx, nz)) m = Math.max(0, surface - heights[nz][nx] - w[nz][nx]) * RATE;
        if (m > 0) { outs.push([nx, nz, dx, dz, m]); total += m; }
      }
      const k = total > w[z][x] ? w[z][x] / total : 1;
      for (const [nx, nz, dx, dz, m] of outs) {
        d[z][x] -= m * k;
        if (ok(nx, nz)) d[nz][nx] += m * k;
        if (last) { flow[z][x][0] += dx * m * k; flow[z][x][1] += dz * m * k; }
      }
    }
    for (let z = 0; z < GRID_SIZE; z += 1) for (let x = 0; x < GRID_SIZE; x += 1) w[z][x] = Math.max(0, w[z][x] + d[z][x]);
  }
  const depth = w.map((row) => row.map((v) => Math.round(v * 1000) / 1000));
  const unit = flow.map((row) => row.map(([fx, fz]) => { const n = Math.hypot(fx, fz); return n > 1e-5 ? [Math.round((fx / n) * 100) / 100, Math.round((fz / n) * 100) / 100] : [0, 0]; }));
  return { depth, flow: unit };
}

const neighbours = (x, z) => [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]];

/** Grid cell for row r (0 = windward edge) and lane l across the wind. */
function laneCell(r, l, windFrom) {
  const last = GRID_SIZE - 1;
  if (windFrom === 'N') return [l, r];
  if (windFrom === 'S') return [l, last - r];
  if (windFrom === 'E') return [last - r, l];
  return [r, l];
}

/**
 * Storm surge over a sea platform. Waves come over the windward edge at full height and
 * run downwind row by row. Each cell passes on part of the water: open deck lets most
 * through, a part breaks some of it, and a storm frame across the wind works like a sea
 * wall. Water also spreads a little sideways, so a gap in a wall still lets some through.
 * Returns depth[z][x] (0 to 1) and held[z][x] (a frame upwind is holding the water back).
 */
export function surgeDepth(byCell, windFrom) {
  const depth = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  const held = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
  let water = Array(GRID_SIZE).fill(1);
  let wall = Array(GRID_SIZE).fill(false);
  for (let r = 0; r < GRID_SIZE; r += 1) {
    const out = [];
    const nextWall = [...wall];
    for (let l = 0; l < GRID_SIZE; l += 1) {
      const [x, z] = laneCell(r, l, windFrom);
      depth[z][x] = Math.round(water[l] * 100) / 100;
      held[z][x] = wall[l];
      const it = byCell.get(`${x},${z}`);
      let pass = 0.8;
      if (x === 4 && z === 4) pass = 0.8;
      else if (it?.partId === 'storm-frame') {
        if (frameAcross(it.rot, windFrom)) { pass = 0.12; nextWall[l] = true; } else pass = 0.7;
      } else if (it) pass = 0.6;
      out.push(water[l] * pass);
    }
    water = out.map((w, l) => 0.7 * w + 0.15 * (out[l - 1] ?? w) + 0.15 * (out[l + 1] ?? w));
    wall = nextWall;
  }
  return { depth, held };
}

const WAVES_HELD = 'The storm frame holds back the waves';

/** What a storm frame does, in one line (Build Bay part tooltip and storm feedback). */
export const STORM_FRAME_TIP = 'A storm frame cuts the wind for the 1–2 plots behind it (when it stands across the wind) and braces only the parts right next to it.';

/** The first feedback line for a damaged part: the main cause and what would fix it. */
function causeLine(cause, pct, item, byCell, wind) {
  if (cause === 'water') {
    return `${pct}% water damage: this plot floods. Move it to higher or drier ground, or put a storm frame across the water's path.`;
  }
  const front = byCell.get(`${item.x + wind.step[0]},${item.z + wind.step[1]}`);
  const corridor = front?.partId === 'corridor' ? ' A corridor gives light shelter, not bracing.' : '';
  return `${pct}% wind damage: storm frames only cut wind 1–2 plots behind them and only brace parts right next to them.${corridor}`;
}

/** Flood level (0 to 1) and reason for one cell. */
function floodAt(x, z, place, windFrom, ground, heights, surge) {
  if (place.flood === 'corner') {
    const far = Math.max(Math.abs(x - LOW_CORNER.x), Math.abs(z - LOW_CORNER.z));
    if (far <= 1) return { level: 0.5, reason: 'Low corner of the quarry: rainwater pools here' };
    if (far <= 3) return { level: 0.3, reason: 'Near the low corner: water runs in' };
  } else if (place.flood === 'surge' && surge) {
    const d = surge.depth[z][x];
    const level = d >= 0.12 ? Math.min(0.5, 0.55 * d) : 0;
    if (surge.held[z][x] && d < 0.3) return { level, reason: WAVES_HELD };
    if (d >= 0.6) return { level, reason: 'Big waves wash over here' };
    if (d >= 0.3) return { level, reason: 'Waves wash in here' };
    if (level) return { level, reason: 'Shallow water reaches here' };
  } else if (place.flood === 'terrain' && ground) {
    const d = ground.depth[z][x];
    const level = d >= 0.008 ? Math.min(0.5, (d / 0.08) * 0.5) : 0;
    const dammed = d >= 0.02 && neighbours(x, z).some(([nx, nz]) => ground.byCell.get(`${nx},${nz}`)?.partId === 'storm-frame');
    if (dammed) return { level, reason: 'Rainwater is dammed up behind the storm frame' };
    if (d >= 0.05) return { level, reason: 'Low ground: a deep puddle forms here' };
    if (d >= 0.02) return { level, reason: 'Rainwater collects here' };
    if (level) return { level, reason: 'Runoff streams through here' };
  }
  return { level: 0, reason: null };
}


/**
 * Runs the storm over a layout.
 * @param {Array<{partId:string,x:number,z:number,rot?:number}>} items
 * @param {{site?:'ridge'|'quarry', windFrom?:'N'|'E'|'S'|'W'}} options
 */
export function runStorm(items, { site = 'ridge', windFrom = 'N', heights = null } = {}) {
  const place = STORM_SITES[site] || STORM_SITES.ridge;
  const wind = WIND_DIRS[windFrom] || WIND_DIRS.N;
  const list = (items || []).filter((it) => partById(it.partId));
  const byCell = new Map(list.map((it) => [`${it.x},${it.z}`, it]));
  const analysis = analyseLayout(list);
  const off = new Set(analysis.disconnected.map((d) => `${d.x},${d.z}`));
  const runoff = place.flood === 'terrain' ? rainRunoff(heights, byCell) : null;
  const ground = runoff ? { ...runoff, byCell } : null;
  const surge = place.flood === 'surge' ? surgeDepth(byCell, wind.id) : null;

  const parts = list.map((it) => {
    const part = partById(it.partId);
    const look = part.look;
    const { exposure, reasons } = exposureFor(it, byCell, wind);
    let strength = STRENGTH[look] ?? DEFAULT_STRENGTH;
    if (off.has(`${it.x},${it.z}`)) reasons.push('Not joined to the landing pad, so nothing holds it');
    else strength += 10;
    if (it.partId !== 'storm-frame' && neighbours(it.x, it.z).some(([nx, nz]) => byCell.get(`${nx},${nz}`)?.partId === 'storm-frame')) {
      strength += 15;
      reasons.push('Braced by the storm frame next to it');
    }
    const load = windLoad(place.gust, exposure, SHAPE[look] ?? DEFAULT_SHAPE);
    const wind01 = damageFrom(load, strength) / 100;

    let flood01 = 0;
    if (look !== 'truss') {
      const f = floodAt(it.x, it.z, place, wind.id, ground, heights, surge);
      flood01 = f.level;
      if (f.reason) reasons.push(f.reason);
    }
    const damage = round(100 * (1 - (1 - wind01) * (1 - flood01)));
    const windDamage = round(wind01 * 100);
    const floodDamage = round(flood01 * 100);
    const cause = damage >= 20 ? (windDamage >= floodDamage ? 'wind' : 'water') : null;
    // A wave line that only praises the frame must not stand alone next to heavy wind damage.
    const shown = reasons.map((r) => (r === WAVES_HELD && windDamage >= 20 ? `${WAVES_HELD}, but it does not stop the wind here` : r));
    // Lead with what actually did the damage, so the feedback matches the score.
    if (cause) shown.unshift(causeLine(cause, cause === 'wind' ? windDamage : floodDamage, it, byCell, wind));
    if (!shown.length) shown.push('Partly sheltered by other parts');
    return { partId: it.partId, name: part.name, x: it.x, z: it.z, damage, windDamage, floodDamage, cause, exposure: Math.round(exposure * 100) / 100, reasons: shown };
  });
  parts.sort((a, b) => b.damage - a.damage || a.z - b.z || a.x - b.x);

  const pods = parts.filter((p) => p.partId === 'shelter-pod');
  const scored = pods.length ? pods : parts;
  const avg = scored.length ? scored.reduce((s, p) => s + p.damage, 0) / scored.length : 0;
  const seats = pods.filter((p) => p.damage < 60).length * SEATS_PER_POD;
  const warned = list.some((it) => partById(it.partId)?.look === 'alarm');
  const clean = list.some((it) => it.partId === 'rain-tank' || it.partId === 'water-tank' || it.partId === 'irrigation-tank');

  // Every flooded cell, not only those with parts, so the 3D view can show the water.
  const floodCells = [];
  if (place.flood) {
    for (let z = 0; z < GRID_SIZE; z += 1) for (let x = 0; x < GRID_SIZE; x += 1) {
      if (x === 4 && z === 4) continue;
      const f = floodAt(x, z, place, wind.id, ground, heights, surge);
      if (f.level) floodCells.push({ x, z, level: f.level });
    }
  }

  return {
    site: place.id, floodCells, surge: surge ? surge.depth : null, runoff, siteName: place.name, windFrom: wind.id, windWord: wind.word, gust: place.gust,
    parts,
    score: scored.length ? round(100 - avg) : null,
    scoreLabel: pods.length ? 'Shelter score' : 'Base score',
    people: { warned, seats, settlers: SETTLERS, allFit: seats >= SETTLERS },
    water: { clean },
    worst: parts[0] || null
  };
}

/** Colour band for a damage value. */
export function damageBand(damage) {
  if (damage < 25) return 'low';
  if (damage < 60) return 'mid';
  return 'high';
}
