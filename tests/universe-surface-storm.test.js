import { describe, expect, it } from 'vitest';
import {
  SURFACE_BASES, WARNING_SECONDS, cellHeights, cellWorld, countdownLabel, forecastWind, secondsLeft, stormShot, surfaceBaseFor, surfaceEdit, surfacePick, surfaceStorm
} from '../src/features/universe/playground/surfaceStorm.js';
import { getLayout } from '../src/features/universe/playground/buildBay.js';

const state = { buildLayouts: {}, buildSeenParts: [] }; // starter parts only
const sea = SURFACE_BASES['ocean-station'];
const plain = SURFACE_BASES['basalt-fissures'];

describe('surface storm', () => {
  it('knows where each surface base stands and what storm site it is', () => {
    expect(surfaceBaseFor('ocean-station').site).toBe('sea');
    expect(surfaceBaseFor('basalt-fissures').site).toBe('plain');
    expect(surfaceBaseFor('nowhere')).toBeNull();
    expect(cellWorld(sea, 4, 4)).toEqual([30, -12]);
  });

  it('reads real ground under every cell and keeps the sea platform level', () => {
    const slope = (x, z) => -0.01 * (x + z);
    const h = cellHeights(plain, slope);
    expect(h).toHaveLength(9);
    expect(h[8][8]).toBeLessThan(h[0][0]);
    expect(cellHeights(sea, () => -5).flat().every((v) => v === 0.8)).toBe(true);
  });

  it('forecasts a new wind for each storm and counts down', () => {
    expect([0, 1, 2, 3, 4].map(forecastWind)).toEqual(['N', 'E', 'S', 'W', 'N']);
    expect(secondsLeft(null, 0)).toBe(WARNING_SECONDS);
    expect(secondsLeft(10_000, 0)).toBe(10);
    expect(secondsLeft(10_000, 20_000)).toBe(0);
    expect(countdownLabel(65)).toBe('1:05');
  });

  it('places parts, selects a placed part instead of turning it, then turns, moves and removes it', () => {
    let res = surfacePick(state, 'thalassa', [], { armed: 'crew-pod', rot: 1 }, 4, 3);
    expect(res.changed).toBe(true);
    expect(res.items).toEqual([{ partId: 'crew-pod', x: 4, z: 3, rot: 1 }]);
    // A tap on a placed part only selects it: nothing turns by accident.
    res = surfacePick(state, 'thalassa', res.items, { armed: 'crew-pod' }, 4, 3);
    expect(res.changed).toBe(false);
    expect(res.select).toEqual([4, 3]);
    expect(res.items[0].rot).toBe(1);
    let edit = surfaceEdit(res.items, [4, 3], 'turn');
    expect(edit.items[0].rot).toBe(2);
    expect(edit.message).toMatch(/Turned/);
    res = surfacePick(state, 'thalassa', edit.items, { moving: [4, 3] }, 2, 3);
    expect(res.changed).toBe(true);
    expect(res.items).toEqual([{ partId: 'crew-pod', x: 2, z: 3, rot: 2 }]);
    expect(surfacePick(state, 'thalassa', res.items, { moving: [2, 3] }, 4, 4).changed).toBe(false); // not onto the pad
    edit = surfaceEdit(res.items, [2, 3], 'remove');
    expect(edit.items).toEqual([]);
    expect(surfacePick(state, 'thalassa', [], { armed: 'crew-pod' }, 4, 4).changed).toBe(false);
    expect(surfacePick(state, 'thalassa', [], { armed: null }, 2, 2).message).toMatch(/Choose a part/);
    expect(surfacePick(state, 'thalassa', [], { armed: 'shelter-pod' }, 2, 2).changed).toBe(false); // still locked
    expect(getLayout(state, 'thalassa')).toEqual([]); // pure: nothing saved by picking
  });

  it('runs the storm for the ground the base stands on', () => {
    const items = [{ partId: 'crew-pod', x: 4, z: 0, rot: 0 }];
    const r = surfaceStorm(items, sea, 'N', null);
    expect(r.site).toBe('sea');
    expect(r.parts[0].reasons.join(' ')).toMatch(/Big waves/);
    const shot = stormShot(plain);
    expect(shot.target).toEqual(plain.anchor);
  });
});
