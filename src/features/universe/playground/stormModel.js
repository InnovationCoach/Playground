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
  ridge: { id: 'ridge', name: 'Windy ridge', gust: 120, flood: false, blurb: 'High and open. Gusts of 120 km/h, little rain.' },
  quarry: { id: 'quarry', name: 'Old quarry', gust: 60, flood: true, blurb: 'Low and sheltered. Gusts of 60 km/h, heavy rain that pools in the south-east corner.' }
};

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
function frameAcross(rot, windFrom) {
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

const neighbours = (x, z) => [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]];

/**
 * Runs the storm over a layout.
 * @param {Array<{partId:string,x:number,z:number,rot?:number}>} items
 * @param {{site?:'ridge'|'quarry', windFrom?:'N'|'E'|'S'|'W'}} options
 */
export function runStorm(items, { site = 'ridge', windFrom = 'N' } = {}) {
  const place = STORM_SITES[site] || STORM_SITES.ridge;
  const wind = WIND_DIRS[windFrom] || WIND_DIRS.N;
  const list = (items || []).filter((it) => partById(it.partId));
  const byCell = new Map(list.map((it) => [`${it.x},${it.z}`, it]));
  const analysis = analyseLayout(list);
  const off = new Set(analysis.disconnected.map((d) => `${d.x},${d.z}`));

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
    if (place.flood && look !== 'truss') {
      const far = Math.max(Math.abs(it.x - LOW_CORNER.x), Math.abs(it.z - LOW_CORNER.z));
      if (far <= 1) { flood01 = 0.5; reasons.push('Low corner of the quarry: rainwater pools here'); }
      else if (far <= 3) { flood01 = 0.3; reasons.push('Near the low corner: water runs in'); }
    }
    const damage = round(100 * (1 - (1 - wind01) * (1 - flood01)));
    if (!reasons.length) reasons.push('Partly sheltered by other parts');
    return { partId: it.partId, name: part.name, x: it.x, z: it.z, damage, exposure: Math.round(exposure * 100) / 100, reasons };
  });
  parts.sort((a, b) => b.damage - a.damage || a.z - b.z || a.x - b.x);

  const pods = parts.filter((p) => p.partId === 'shelter-pod');
  const scored = pods.length ? pods : parts;
  const avg = scored.length ? scored.reduce((s, p) => s + p.damage, 0) / scored.length : 0;
  const seats = pods.filter((p) => p.damage < 60).length * SEATS_PER_POD;
  const warned = list.some((it) => partById(it.partId)?.look === 'alarm');
  const clean = list.some((it) => it.partId === 'rain-tank' || it.partId === 'water-tank' || it.partId === 'irrigation-tank');

  return {
    site: place.id, siteName: place.name, windFrom: wind.id, windWord: wind.word, gust: place.gust,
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
