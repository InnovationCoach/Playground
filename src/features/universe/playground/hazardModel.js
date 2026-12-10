import { GRID_SIZE, PAD_CELL, analyseLayout, partById } from './buildBay.js';
import { TALL_LOOKS } from './buildGuide.js';
import { WIND_DIRS } from './stormModel.js';

/**
 * Step C hazard tests: three planet-specific hazards that reuse the surface storm test
 * (same HUD, results card and 3D replay). Each returns a result in the runStorm shape plus
 * `hazardMode` and `checks` (the physics rules the base is scored on).
 *
 *  - frost (Aurelia): a clear night freezes the greenhouses, then hail falls. Compact
 *    greenhouses lose less heat (fewer outside walls: surface area to volume), a tank next to
 *    a heated module does not freeze, probes must cover the beds.
 *  - blizzard (Nyxara, −67 °C, NASA's 206 K for Kepler-16 b): snow drifts on the windward side.
 *    The sled route must be short, the ramp spreads the sled's weight (P = F ÷ A), the beacon
 *    needs a clear line of sight from the pad, and the shelter must be compact to stay warm.
 *  - supercell (Tempestra): lightning. Rods protect what stands inside their cone (2 plots),
 *    the grid needs a 7 kW day surplus and 36 kWh of night storage so the clinic's air
 *    scrubbers never stop.
 *
 * Teaching models, deterministic, no credits. The score is out of 100 like the storm test
 * (pass mark 60) and is saved with hazardMode in journey.storms[planetId]. Hazards are optional:
 * they never gate the journey.
 */

export const HAZARD_MODES = {
  frost: {
    id: 'frost', word: 'frost night', planetId: 'aurelia', name: 'Frost & hail night', short: 'Frost test', gust: 50,
    intro: 'A clear, still night: the greenhouses lose heat through every outside wall, and the tank pipes can freeze. Before dawn, hail falls from the forecast side.',
    rules: ['Join greenhouse modules so they share walls: less outside wall, less heat lost (surface area to volume).', 'Put an irrigation tank next to a greenhouse so it stays above freezing.', 'Every greenhouse needs a soil probe within 2 plots.', 'Hail falls from the forecast side: a part on that side shields the one behind it.']
  },
  blizzard: {
    id: 'blizzard', word: 'blizzard', planetId: 'nyxara', name: 'Blizzard at −67 °C', short: 'Blizzard test', gust: 90,
    intro: 'A blizzard blows across the ice at −67 °C. Snow drifts against the windward side, rescuers need a short sled route, and the beacon must be seen from the pad.',
    rules: ['Keep the sled route short: the sled depot reaches the beacon by corridors no more than 2 plots longer than a straight walk.', 'Place a rescue ramp next to the sled depot: it spreads the sled’s 3,000 N over 0.3 m², 10,000 Pa, safe for the shelf ice.', 'Nothing tall between the pad and the beacon, so the beacon stays in sight.', 'Shelter pods sharing at least 2 sides keep warm: fewer cold outside walls.']
  },
  supercell: {
    id: 'supercell', word: 'supercell', planetId: 'tempestra', name: 'Supercell lightning storm', short: 'Supercell test', gust: 100,
    intro: 'A supercell storm brings lightning every few seconds. Rods protect parts inside their cone; the grid must keep the clinic’s air scrubbers running all night.',
    rules: ['Every turbine and the clinic stand within 2 plots of a lightning rod (its protection cone).', 'Day surplus at least 7 kW: power made minus power used.', 'At least 36 kWh of battery storage: the clinic’s 4 kW for 9 calm hours.', 'The clinic’s air scrubbers run all night only if it is protected and the batteries cover it.']
  }
};

export const HAZARD_PLANETS = Object.fromEntries(Object.values(HAZARD_MODES).map((h) => [h.planetId, h.id]));
/** The hazard on a planet, or 'storm' for the classic storm test. */
/** The word for the hazard in panel text ('storm' for the classic storm test). */
export const hazardWord = (base) => (base?.hazard ? HAZARD_MODES[base.hazard].word : 'storm');
export const hazardModeFor = (planetId) => HAZARD_PLANETS[planetId] || 'storm';

const key = (x, z) => `${x},${z}`;
const round = (v) => Math.round(v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const isPad = (x, z) => x === PAD_CELL.x && z === PAD_CELL.z;
const HEATED = new Set(['greenhouse', 'lab', 'dome', 'pod', 'shelter', 'clinic', 'workshop']);

function grid(items) {
  const by = new Map(items.map((it) => [key(it.x, it.z), it]));
  const at = (x, z) => by.get(key(x, z)) || null;
  const filled = (x, z) => isPad(x, z) || Boolean(at(x, z));
  const sharedSides = (it, pred = () => true) => SIDES.filter(([dx, dz]) => { const o = at(it.x + dx, it.z + dz); return o && pred(o); }).length;
  return { by, at, filled, sharedSides };
}

/** The neighbour on the windward side (towards where the hazard comes from). */
const upwind = (it, windFrom) => { const [sx, sz] = WIND_DIRS[windFrom].step; return [it.x + sx, it.z + sz]; };
const onEdge = (it, windFrom) => { const [ux, uz] = upwind(it, windFrom); return ux < 0 || uz < 0 || ux >= GRID_SIZE || uz >= GRID_SIZE; };

function check(id, label, frac, detail, weight) {
  return { id, label, ok: frac >= 0.999, frac: clamp01(frac), detail, weight };
}

function frostChecks(items, g) {
  const houses = items.filter((it) => it.partId === 'greenhouse-module');
  const tanks = items.filter((it) => it.partId === 'irrigation-tank');
  const probes = items.filter((it) => it.partId === 'soil-probe');
  const walls = houses.reduce((s, h) => s + (4 - g.sharedSides(h, (o) => o.partId === 'greenhouse-module')), 0);
  const separate = houses.length * 4;
  const saved = separate ? 1 - walls / separate : 0;
  const best = houses.length <= 1 ? 0 : (houses.length >= 4 ? 0.5 : (houses.length - 1) / (2 * houses.length));
  const warmTank = tanks.some((t) => g.sharedSides(t, (o) => o.partId === 'greenhouse-module') > 0);
  const covered = houses.filter((h) => probes.some((p) => Math.max(Math.abs(p.x - h.x), Math.abs(p.z - h.z)) <= 2)).length;
  return [
    check('compact', 'Greenhouses share walls (surface area to volume)', !houses.length ? 0 : best ? Math.min(1, saved / best) : 0.5,
      houses.length ? `${houses.length} module${houses.length === 1 ? '' : 's'}: ${walls} outside wall${walls === 1 ? '' : 's'} instead of ${separate} if built apart.` : 'No greenhouse modules yet.', 35),
    check('tank', 'Irrigation tank next to a greenhouse', warmTank ? 1 : 0, warmTank ? 'The tank shares a wall with a heated greenhouse, so its water stays liquid.' : 'No tank touches a greenhouse: its pipes freeze overnight.', 20),
    check('probes', 'Soil probe within 2 plots of every greenhouse', houses.length ? covered / houses.length : 0, houses.length ? `${covered} of ${houses.length} greenhouses covered.` : 'No greenhouses to cover.', 20)
  ];
}

function blizzardChecks(items, g) {
  const depot = items.find((it) => it.partId === 'sled-depot');
  const beacon = items.find((it) => it.partId === 'rescue-beacon' || it.partId === 'seismic-anchor');
  let routeFrac = 0, routeDetail = 'Place a sled depot and a rescue beacon, joined by corridors.';
  if (depot && beacon) {
    const straight = Math.abs(depot.x - beacon.x) + Math.abs(depot.z - beacon.z) - 1;
    const route = sledRoute(items, depot, beacon);
    if (Number.isFinite(route)) {
      routeFrac = route <= straight + 2 ? 1 : clamp01(1 - (route - straight - 2) / 6);
      routeDetail = `Sled route: ${route} plot${route === 1 ? '' : 's'} between depot and beacon (straight line: ${Math.max(0, straight)}).`;
    } else routeDetail = 'The depot and the beacon are not joined by corridors.';
  }
  const ramp = depot && items.some((it) => it.partId === 'rescue-ramp' && Math.abs(it.x - depot.x) + Math.abs(it.z - depot.z) === 1);
  const blockers = beacon ? lineCells(PAD_CELL, beacon).filter(([x, z]) => TALL_LOOKS.has(partById(g.at(x, z)?.partId)?.look)) : [];
  const pods = items.filter((it) => it.partId === 'shelter-pod' || it.partId === 'crew-pod');
  const warmPods = pods.filter((p) => g.sharedSides(p) >= 2).length;
  return [
    check('route', 'Short sled route from depot to beacon', routeFrac, routeDetail, 25),
    check('ramp', 'Rescue ramp next to the sled depot (P = F ÷ A)', ramp ? 1 : 0, ramp ? 'The ramp spreads 3,000 N over 0.3 m²: 10,000 Pa, safe on shelf ice.' : 'Without a ramp the runners press 15,000 Pa into thin ice.', 15),
    check('sight', 'Beacon in sight of the pad', beacon ? (blockers.length ? 0 : 1) : 0, !beacon ? 'No beacon yet.' : blockers.length ? `${blockers.length} tall part${blockers.length === 1 ? ' blocks' : 's block'} the view from the pad.` : 'Nothing tall stands between the pad and the beacon.', 15),
    check('shelter', 'Compact shelter at −67 °C', pods.length ? warmPods / pods.length : 0, pods.length ? `${warmPods} of ${pods.length} pods share 2 or more walls.` : 'No shelter pods yet.', 20)
  ];
}

function supercellChecks(items) {
  const rods = items.filter((it) => it.partId === 'lightning-rod');
  const guarded = (it) => rods.some((r) => Math.max(Math.abs(r.x - it.x), Math.abs(r.z - it.z)) <= 2);
  const targets = items.filter((it) => it.partId === 'grid-turbine' || it.partId === 'wind-turbine' || it.partId === 'clinic');
  const safe = targets.filter(guarded).length;
  let made = 0, used = 0, storage = 0;
  for (const it of items) { const p = partById(it.partId); if (!p) continue; if (p.power > 0) made += p.power; else used -= p.power; storage += p.storage || 0; }
  const surplus = made - used;
  const clinic = items.find((it) => it.partId === 'clinic');
  const uptime = clinic ? (guarded(clinic) ? 1 : 0.5) * clamp01(storage / 36) : 0;
  return {
    checks: [
      check('cones', 'Turbines and clinic inside a rod’s cone (2 plots)', targets.length ? safe / targets.length : 0, targets.length ? `${safe} of ${targets.length} protected.` : 'No turbines or clinic yet.', 25),
      check('surplus', 'Day surplus at least 7 kW', clamp01(surplus / 7), `${made} kW made − ${used} kW used = ${surplus} kW.`, 15),
      check('battery', 'At least 36 kWh of night storage', clamp01(storage / 36), `${storage} kWh stored (the clinic needs 4 kW × 9 h = 36 kWh).`, 15),
      check('scrubbers', 'Clinic air scrubbers run all night', uptime, clinic ? `Scrubber uptime: ${round(uptime * 100)}%.` : 'No clinic yet.', 20)
    ],
    guarded, surplus, storage
  };
}

/** Fewest corridor plots between two parts, through built plots or the pad (Infinity if not joined). */
function sledRoute(items, a, b) {
  const g = grid(items);
  const seen = new Map([[key(a.x, a.z), 0]]);
  const queue = [[a.x, a.z]];
  while (queue.length) {
    const [x, z] = queue.shift();
    const d = seen.get(key(x, z));
    for (const [dx, dz] of SIDES) {
      const nx = x + dx, nz = z + dz;
      if (nx === b.x && nz === b.z) return d;
      if (seen.has(key(nx, nz)) || !g.filled(nx, nz)) continue;
      seen.set(key(nx, nz), d + 1);
      queue.push([nx, nz]);
    }
  }
  return Infinity;
}

/** Cells strictly between two cells on a straight line (Bresenham). */
export function lineCells(a, b) {
  const out = [];
  let x = a.x, z = a.z;
  const dx = Math.abs(b.x - a.x), dz = -Math.abs(b.z - a.z), sx = a.x < b.x ? 1 : -1, sz = a.z < b.z ? 1 : -1;
  let err = dx + dz;
  for (;;) {
    if (x === b.x && z === b.z) break;
    const e2 = 2 * err;
    if (e2 >= dz) { err += dz; x += sx; }
    if (e2 <= dx) { err += dx; z += sz; }
    if (!(x === b.x && z === b.z)) out.push([x, z]);
  }
  return out;
}

/**
 * Runs a hazard on a layout. windFrom is the forecast side (hail, drifting snow, storm cell).
 * Returns the runStorm shape plus { hazardMode, hazardName, checks, scoreParts }.
 */
export function runHazard(items, mode, { windFrom = 'N' } = {}) {
  const hz = HAZARD_MODES[mode];
  if (!hz) throw new Error(`Unknown hazard ${mode}`);
  const list = items.filter((it) => partById(it.partId));
  const g = grid(list);
  const analysis = analyseLayout(list);
  const off = new Set(analysis.disconnected.map((d) => key(d.x, d.z)));
  const wind = WIND_DIRS[windFrom] || WIND_DIRS.N;
  const sc = mode === 'supercell' ? supercellChecks(list) : null;
  const checks = mode === 'frost' ? frostChecks(list, g) : mode === 'blizzard' ? blizzardChecks(list, g) : sc.checks;

  const parts = list.map((it) => {
    const part = partById(it.partId);
    const reasons = [];
    let dmg = 0;
    const [ux, uz] = upwind(it, wind.id);
    const shielded = g.filled(ux, uz);
    const exposedWalls = 4 - g.sharedSides(it);
    if (mode === 'frost') {
      if (it.partId === 'greenhouse-module' || HEATED.has(part.look)) {
        dmg += 12 * exposedWalls;
        reasons.push(exposedWalls >= 3 ? `${exposedWalls} cold outside walls lose heat all night` : `Shares ${4 - exposedWalls} wall${4 - exposedWalls === 1 ? '' : 's'}, so it keeps its heat`);
      }
      if (part.look === 'tank') {
        const warm = g.sharedSides(it, (o) => HEATED.has(partById(o.partId)?.look)) > 0;
        dmg += warm ? 5 : 55;
        reasons.push(warm ? 'Next to a heated module: the water stays liquid' : 'Alone in the frost: the pipes freeze');
      }
      if (!shielded && part.look !== 'probe' && part.look !== 'corridor') { dmg += part.look === 'greenhouse' ? 30 : 15; reasons.push(`Hail from the ${wind.word} hits it: nothing stands on that side`); }
      else if (shielded && part.look === 'greenhouse') reasons.push(`Shielded from the ${wind.word} hail by the part beside it`);
    } else if (mode === 'blizzard') {
      if (!shielded) { dmg += onEdge(it, wind.id) ? 30 : 20; reasons.push(`Snow drifts against its ${wind.word} side`); }
      else reasons.push(`Sheltered from drifting snow on the ${wind.word} side`);
      if (part.look === 'shelter' || part.look === 'pod') {
        dmg += 10 * exposedWalls;
        reasons.push(exposedWalls >= 3 ? 'Too many outside walls at −67 °C: heat escapes' : 'Shares walls, so it stays warm at −67 °C');
      }
      if (it.partId === 'rescue-beacon' && checks.find((c) => c.id === 'sight')?.frac === 0) { dmg += 30; reasons.push('A tall part blocks it from the pad'); }
    } else {
      const target = it.partId === 'grid-turbine' || it.partId === 'wind-turbine' || it.partId === 'clinic' || part.look === 'tower' || part.look === 'mast' || part.look === 'spire';
      if (part.look === 'rod') reasons.push('Takes the strikes and leads them safely to ground');
      else if (target && sc.guarded(it)) { dmg += 8; reasons.push('Inside a lightning rod’s cone: strikes go to the rod'); }
      else if (target) { dmg += 75; reasons.push('Tall and unprotected: lightning strikes it'); }
      else if (!shielded) { dmg += 15; reasons.push(`Gusts from the ${wind.word} batter it`); }
      if (it.partId === 'clinic') {
        const up = checks.find((c) => c.id === 'scrubbers').frac;
        if (up < 1) { dmg += round((1 - up) * 20); reasons.push(`Air scrubbers stop for part of the night (${round(up * 100)}% uptime)`); }
        else reasons.push('Batteries keep the air scrubbers running all night');
      }
    }
    if (off.has(key(it.x, it.z))) { dmg += 15; reasons.push('Not joined to the landing pad, so no heat, power or help reaches it'); }
    const damage = round(100 * clamp01(dmg / 100));
    return { partId: it.partId, name: part.name, x: it.x, z: it.z, damage, windDamage: damage, floodDamage: 0, cause: damage >= 20 ? 'wind' : null, exposure: shielded ? 0.5 : 1, reasons: reasons.length ? reasons : ['Not affected much by this hazard'] };
  });
  parts.sort((a, b) => b.damage - a.damage || a.z - b.z || a.x - b.x);

  // Score: the physics checks (75 points) plus how well the parts came through (25 points).
  const checkPts = checks.reduce((s, c) => s + c.weight * c.frac, 0);
  const avgDamage = parts.length ? parts.reduce((s, p) => s + p.damage, 0) / parts.length : 100;
  const partPts = 25 * (1 - avgDamage / 100);
  const score = parts.length ? round(checkPts + partPts) : null;

  return {
    hazardMode: mode, hazardName: hz.name, site: mode, siteName: hz.name, windFrom: wind.id, windWord: wind.word, gust: hz.gust,
    floodCells: [], surge: null, runoff: null,
    parts, checks, scoreParts: { checks: round(checkPts), parts: round(partPts) },
    score, scoreLabel: `${hz.short} score`,
    people: { warned: true, seats: 0, settlers: 0, allFit: true },
    water: { clean: true },
    worst: parts[0] || null
  };
}
