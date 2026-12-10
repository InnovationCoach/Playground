import { GRID_SIZE, PAD_CELL, cellToWorld, partAllowance, partById, placePart, removeAt, rotateAt, saveLayout } from './buildBay.js';
import { moveItem } from './buildGuide.js';
import { runStorm } from './stormModel.js';
import { HAZARD_MODES, hazardModeFor, runHazard } from './hazardModel.js';

/**
 * Storm test on the planet surface: the learner builds on the real ground around
 * their base, starts a storm warning, keeps building while it counts down, then
 * watches the storm hit. Pure helpers only; the 3D and the panel live elsewhere.
 * Nothing here gives credits or writes anything new to the server: placing parts
 * saves the layout exactly as the Build Bay does.
 */

/** Where the base stands in each surface scene, and which storm site that ground is. */
export const SURFACE_BASES = {
  'ocean-station': { anchor: [30, 0.8, -12], scale: 0.6, site: 'sea', floor: 0.8 },
  'basalt-fissures': { anchor: [30, 0, -30], scale: 0.6, site: 'plain', floor: null },
  'ice-shelf': { anchor: [30, 0.8, -12], scale: 0.6, site: 'sea', floor: 0.8 }
};

/**
 * The base for a surface scene. On Thalassa the comic story's site choice decides where the
 * shelter is tested: the ridge (dry, gusts of 120 km/h) or the quarry (sheltered, but rain pools).
 * With no choice the storm hits the sea platform (the pier by the station).
 */
export function surfaceBaseFor(sceneKind, storySite = null, planetId = null) {
  const base = SURFACE_BASES[sceneKind] || null;
  // Aurelia, Nyxara and Tempestra face their own hazard (Step C) instead of the sea storm.
  const hazard = hazardModeFor(planetId);
  if (base && hazard !== 'storm') return { ...base, hazard, note: HAZARD_MODES[hazard].intro };
  if (!base || sceneKind !== 'ocean-station' || !STORY_SITE_NOTES[storySite]) return base;
  return { ...base, site: storySite, note: STORY_SITE_NOTES[storySite] };
}
export const STORY_SITE_NOTES = {
  ridge: 'Your crew chose the ridge in the story, so this storm tests your shelter up on the dry, windy ridge: no floods, but the strongest gusts.',
  quarry: 'Your crew chose the quarry in the story, so this storm tests your shelter down in the quarry: rock walls cut the wind, but rainwater pools in the low corner.'
};
/** Note shown when the storm hits the sea platform (no story choice yet). */
export const PIER_NOTE = 'No site chosen in the story yet, so the storm hits the fixed coastal pier by the station: waves wash over the edge that faces the wind.';

export const WARNING_SECONDS = 60;
const FORECASTS = ['N', 'E', 'S', 'W'];

/** The forecast changes for each new storm so learners have to think about the wind again. */
export function forecastWind(stormsRun = 0) {
  return FORECASTS[((stormsRun % 4) + 4) % 4];
}

export function secondsLeft(endsAt, now) {
  if (!endsAt) return WARNING_SECONDS;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function countdownLabel(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** World position of a cell's centre for a surface base. */
export function cellWorld(base, x, z) {
  const [dx, dz] = cellToWorld(x, z);
  return [base.anchor[0] + dx * base.scale, base.anchor[2] + dz * base.scale];
}

/** Real ground height (metres) under every cell: heights[z][x]. */
export function cellHeights(base, groundAt) {
  return Array.from({ length: GRID_SIZE }, (_, z) => Array.from({ length: GRID_SIZE }, (_, x) => {
    const [wx, wz] = cellWorld(base, x, z);
    const h = groundAt(wx, wz);
    return base.floor == null ? h : Math.max(h, base.floor);
  }));
}

/** Camera framing that looks down on the base from the south-east. */
export function stormShot(base) {
  const [ax, ay, az] = base.anchor;
  return { position: [ax + 16, ay + 20, az + 24], target: [ax, ay, az], min: 10, max: 70, minPolar: 0.04, maxPolar: 1.4 };
}

/** Runs the storm for the surface: the site and ground come from where the base stands. */
export function surfaceStorm(items, base, windFrom, heights) {
  if (base.hazard) return runHazard(items, base.hazard, { windFrom });
  return runStorm(items, { site: base.site, windFrom, heights });
}

/**
 * What a click on a plot does while building on the surface (select, then act):
 *  - a placed part is selected (the panel then offers Turn, Move and Remove), never changed by the click;
 *  - while moving a part, an empty plot is where it goes;
 *  - an empty plot places the chosen part.
 * Returns { items, message, changed, armedLeft, select }.
 */
export function surfacePick(state, planetId, items, { armed, rot = 0, moving = null }, x, z) {
  const existing = items.find((it) => it.x === x && it.z === z);
  if (moving) {
    if (existing && existing.x === moving[0] && existing.z === moving[1]) return { items, message: 'Pick an empty plot to move it to.', changed: false, select: moving };
    const res = moveItem(items, moving, [x, z]);
    const moved = items.find((it) => it.x === moving[0] && it.z === moving[1]);
    if (!res.ok) return { items, message: res.reason === 'pad' ? 'The landing pad stays in the middle.' : 'That plot is taken. Pick an empty plot.', changed: false, select: moving };
    return { items: res.items, message: `Moved the ${partById(moved?.partId)?.name || 'part'}.`, changed: true, select: [x, z], moved: true };
  }
  if (existing) {
    const name = partById(existing.partId)?.name || 'Part';
    return { items, message: `${name} selected. Turn it, move it or remove it.`, changed: false, select: [x, z] };
  }
  if (x === PAD_CELL.x && z === PAD_CELL.z) return { items, message: 'The landing pad stays in the middle.', changed: false };
  if (!armed) return { items, message: 'Choose a part first.', changed: false };
  const allowance = partAllowance(state, planetId);
  const res = placePart(items, allowance, armed, x, z, rot);
  if (!res.ok) return { items, message: res.reason === 'limit' ? 'You have placed all of that part.' : 'That part cannot go there.', changed: false };
  const left = allowance[armed] - res.items.filter((it) => it.partId === armed).length;
  return { items: res.items, message: `Placed the ${partById(armed)?.name}.${left > 0 ? ` ${left} more to place.` : ''}`, changed: true, armedLeft: left };
}

/** Turns or removes the selected part. Returns { items, message }. */
export function surfaceEdit(items, cell, action) {
  const it = cell && items.find((i) => i.x === cell[0] && i.z === cell[1]);
  if (!it) return { items, message: 'Select a part first.' };
  const name = partById(it.partId)?.name || 'part';
  if (action === 'turn') return { items: rotateAt(items, cell[0], cell[1]), message: `Turned the ${name} to ${(((it.rot || 0) + 1) % 4) * 90}°.` };
  if (action === 'remove') return { items: removeAt(items, cell[0], cell[1]), message: `Removed the ${name}. Undo brings it back.` };
  return { items, message: '' };
}

/** Saves a surface change the same way the Build Bay saves. */
export function saveSurfaceLayout(state, planetId, items) {
  return saveLayout(state, planetId, items);
}
