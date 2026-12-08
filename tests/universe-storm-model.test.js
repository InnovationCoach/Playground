import { describe, expect, it } from 'vitest';
import { BAY_SITES, damageBand, damageFrom, rowsFromWindward, runStorm, windLoad } from '../src/features/universe/playground/stormModel.js';

// Landing pad is at (4,4). Row 0 is north.
const pod = (x, z) => ({ partId: 'shelter-pod', x, z, rot: 0 });
const frame = (x, z, rot = 0) => ({ partId: 'storm-frame', x, z, rot });
const find = (res, x, z) => res.parts.find((p) => p.x === x && p.z === z);

describe('storm model', () => {
  it('wind push grows with the square of speed', () => {
    expect(windLoad(120, 1) / windLoad(60, 1)).toBeCloseTo(4);
    expect(damageFrom(10, 50)).toBe(0);
  });

  it('an exposed ridge pod is badly damaged', () => {
    const res = runStorm([pod(4, 3)], { site: 'ridge', windFrom: 'N' });
    expect(find(res, 4, 3).damage).toBeGreaterThan(80);
    // Feedback leads with the main cause of the damage, then the details.
    expect(find(res, 4, 3).cause).toBe('wind');
    expect(find(res, 4, 3).reasons[0]).toMatch(/^\d+% wind damage: storm frames only cut wind 1–2 plots behind them/);
    expect(find(res, 4, 3).reasons[1]).toMatch(/Open to the wind from the north/);
  });

  it('never shows a wave-blocking line alone next to heavy wind damage', () => {
    // A pod on the sea platform behind a frame: the waves are held back, but the gale still hits it.
    const res = runStorm([pod(4, 2), frame(4, 1, 0), { partId: 'corridor', x: 4, z: 3, rot: 0 }], { site: 'sea', windFrom: 'N' });
    for (const p of res.parts) {
      if (p.windDamage >= 20) {
        expect(p.reasons[0]).toMatch(/wind damage/);
        expect(p.reasons).not.toContain('The storm frame holds back the waves');
      }
    }
  });

  it('a frame across the wind shelters the pod behind it', () => {
    const res = runStorm([pod(4, 3), frame(4, 2, 0)], { site: 'ridge', windFrom: 'N' });
    const p = find(res, 4, 3);
    expect(p.damage).toBeLessThan(20);
    expect(p.reasons.join(' ')).toMatch(/Sheltered by the storm frame to the north/);
    expect(p.reasons.join(' ')).toMatch(/Braced/);
  });

  it('a frame side-on to the wind gives much less shelter', () => {
    const across = find(runStorm([pod(4, 3), frame(4, 2, 0)], { windFrom: 'N' }), 4, 3).damage;
    const sideOn = find(runStorm([pod(4, 3), frame(4, 2, 1)], { windFrom: 'N' }), 4, 3);
    expect(sideOn.damage).toBeGreaterThan(across + 30);
    expect(sideOn.reasons.join(' ')).toMatch(/side-on/);
  });

  it('the same frame works for an east wind only when turned', () => {
    const turned = find(runStorm([pod(4, 3), frame(5, 3, 1)], { windFrom: 'E' }), 4, 3).damage;
    const notTurned = find(runStorm([pod(4, 3), frame(5, 3, 0)], { windFrom: 'E' }), 4, 3).damage;
    expect(turned).toBeLessThan(notTurned);
  });

  it('parts not joined to the pad are weaker', () => {
    const joined = find(runStorm([pod(4, 3)]), 4, 3).damage;
    const loose = find(runStorm([pod(1, 1)]), 1, 1);
    expect(loose.damage).toBeGreaterThan(joined);
    expect(loose.reasons.join(' ')).toMatch(/Not joined/);
  });

  it('the quarry has little wind damage but floods the low corner', () => {
    const res = runStorm([pod(4, 3), pod(4, 5), pod(5, 5), pod(5, 6), pod(6, 6), pod(7, 6), pod(7, 7), pod(8, 7)], { site: 'quarry', windFrom: 'N' });
    expect(find(res, 4, 3).damage).toBe(0);
    expect(find(res, 8, 7).damage).toBe(50);
    expect(find(res, 6, 6).damage).toBe(30);
    expect(find(res, 8, 7).reasons.join(' ')).toMatch(/Low corner/);
  });

  it('reports people, water and a shelter score', () => {
    const items = [pod(4, 3), pod(3, 4), pod(5, 4), pod(4, 5), frame(4, 2), { partId: 'storm-alarm', x: 2, z: 4, rot: 0 }, { partId: 'rain-tank', x: 6, z: 4, rot: 0 }];
    const res = runStorm(items, { site: 'ridge', windFrom: 'N' });
    expect(res.scoreLabel).toBe('Shelter score');
    expect(res.people.warned).toBe(true);
    expect(res.water.clean).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
    const none = runStorm([pod(4, 3)]);
    expect(none.people.warned).toBe(false);
    expect(none.water.clean).toBe(false);
    expect(none.people.allFit).toBe(false);
  });

  it('a sheltered layout beats an exposed one', () => {
    const exposed = runStorm([pod(4, 3), pod(4, 2), pod(4, 1), pod(4, 0)]);
    const sheltered = runStorm([pod(4, 3), pod(3, 4), pod(5, 4), pod(4, 5), frame(4, 2), frame(3, 3), frame(5, 3)]);
    expect(sheltered.score).toBeGreaterThan(exposed.score);
  });

  it('is deterministic and ignores unknown parts', () => {
    const items = [pod(4, 3), frame(4, 2), { partId: 'nope', x: 0, z: 0 }];
    expect(runStorm(items, { windFrom: 'W' })).toEqual(runStorm(items, { windFrom: 'W' }));
    expect(runStorm(items).parts).toHaveLength(2);
    expect(runStorm([]).score).toBeNull();
  });

  it('bands damage into colours', () => {
    expect(damageBand(10)).toBe('low');
    expect(damageBand(40)).toBe('mid');
    expect(damageBand(80)).toBe('high');
  });

  it('the Build Bay offers only the practice sites', () => {
    expect(BAY_SITES.map((s) => s.id)).toEqual(['ridge', 'quarry']);
  });

  it('sea waves come over the windward edge and fade downwind', () => {
    expect(rowsFromWindward(3, 0, 'N')).toBe(0);
    expect(rowsFromWindward(8, 3, 'E')).toBe(0);
    const res = runStorm([pod(4, 0), pod(2, 7)], { site: 'sea', windFrom: 'N' });
    expect(res.surge[0][4]).toBe(1);
    expect(res.surge[7][2]).toBeLessThan(res.surge[1][2]);
    expect(find(res, 4, 0).reasons.join(' ')).toMatch(/Big waves/);
    expect(find(res, 2, 7).damage).toBeLessThan(find(res, 4, 0).damage);
    const east = runStorm([pod(8, 4)], { site: 'sea', windFrom: 'E' });
    expect(east.surge[4][8]).toBe(1);
    expect(east.surge[4][0]).toBeLessThan(0.3);
  });

  it('a storm frame across the wind works as a sea wall', () => {
    const open = runStorm([pod(4, 1)], { site: 'sea', windFrom: 'N' });
    const walled = runStorm([pod(4, 1), frame(4, 0, 0), frame(3, 0, 0), frame(5, 0, 0)], { site: 'sea', windFrom: 'N' });
    expect(walled.surge[1][4]).toBeLessThan(0.3);
    expect(find(walled, 4, 1).reasons.join(' ')).toMatch(/holds back the waves/);
    expect(find(walled, 4, 1).damage).toBeLessThan(find(open, 4, 1).damage);
    // Side-on frames are a poor wall.
    const sideOn = runStorm([pod(4, 1), frame(4, 0, 1), frame(3, 0, 1), frame(5, 0, 1)], { site: 'sea', windFrom: 'N' });
    expect(sideOn.surge[1][4]).toBeGreaterThan(walled.surge[1][4] + 0.3);
    // A single frame still lets water round its sides.
    const gap = runStorm([frame(4, 0, 0)], { site: 'sea', windFrom: 'N' });
    expect(gap.surge[2][4]).toBeGreaterThan(walled.surge[2][4]);
  });

  it('other parts break some of the waves', () => {
    const behindPod = runStorm([pod(4, 0), pod(4, 2)], { site: 'sea', windFrom: 'N' });
    const alone = runStorm([pod(4, 2)], { site: 'sea', windFrom: 'N' });
    expect(behindPod.surge[2][4]).toBeLessThan(alone.surge[2][4]);
  });

  it('on a plain rain runs downhill into puddles', () => {
    // Ground slopes down towards the south-east; tiny drops still steer the water.
    const heights = Array.from({ length: 9 }, (_, z) => Array.from({ length: 9 }, (_, x) => -0.02 * (x + z)));
    const res = runStorm([pod(8, 8), pod(0, 0)], { site: 'plain', windFrom: 'N', heights });
    expect(res.runoff.depth[8][8]).toBeGreaterThan(res.runoff.depth[0][0]);
    expect(find(res, 8, 8).reasons.join(' ')).toMatch(/puddle|collects/);
    expect(find(res, 0, 0).reasons.join(' ')).not.toMatch(/puddle|collects|streams/);
    expect(find(res, 8, 8).damage).toBeGreaterThan(find(res, 0, 0).damage);
    // Water moves downhill (towards +x and +z) on the slope.
    const moving = res.runoff.flow.flat().filter(([fx, fz]) => fx || fz);
    expect(moving.length).toBeGreaterThan(0);
    expect(moving.every(([fx, fz]) => fx + fz > 0)).toBe(true);
    expect(res.floodCells.some((c) => c.x === 8 && c.z === 8)).toBe(true);
    // Without heights a plain storm has no flood.
    expect(runStorm([pod(8, 8)], { site: 'plain' }).floodCells).toEqual([]);
  });

  it('storm frames dam the runoff on the uphill side', () => {
    const heights = Array.from({ length: 9 }, (_, z) => Array.from({ length: 9 }, () => -0.03 * z)); // downhill to the south
    const wall = [0, 1, 2, 3, 5, 6, 7, 8].map((x) => frame(x, 5, 0)).concat([frame(4, 5, 0)]);
    const open = runStorm([pod(2, 4), pod(2, 7)], { site: 'plain', heights });
    const dammed = runStorm([pod(2, 4), pod(2, 7), ...wall], { site: 'plain', heights });
    expect(dammed.runoff.depth[4][2]).toBeGreaterThan(open.runoff.depth[4][2]);
    expect(dammed.runoff.depth[7][2]).toBeLessThan(open.runoff.depth[7][2]);
    expect(find(dammed, 2, 4).reasons.join(' ')).toMatch(/dammed up behind the storm frame/);
    expect(dammed.runoff.depth[5][3]).toBe(0); // no water stands inside a frame
  });

  it('storm frames never take flood damage', () => {
    const res = runStorm([frame(4, 0)], { site: 'sea', windFrom: 'N' });
    expect(find(res, 4, 0).reasons.join(' ')).not.toMatch(/waves/);
  });
});
