import { describe, expect, it } from 'vitest';
import { runStorm } from '../src/features/universe/playground/stormModel.js';
import {
  REPLAY_SECONDS, SURGE, puddleFill, crestAt, pulseArrival, surgeRise, waterHeight, downwind, floodLevel, leanRotation, lightning, partTilt, replayPlan, ringShown, settleTilt, stormIntensity
} from '../src/features/universe/playground/stormReplay.js';

const pod = (x, z) => ({ partId: 'shelter-pod', x, z, rot: 0 });
const frame = (x, z, rot = 0) => ({ partId: 'storm-frame', x, z, rot });

describe('storm replay timeline', () => {
  it('builds, peaks and eases', () => {
    expect(stormIntensity(0)).toBe(0);
    expect(stormIntensity(1)).toBeGreaterThan(0);
    expect(stormIntensity(1)).toBeLessThan(1);
    expect(stormIntensity(4)).toBe(1);
    expect(stormIntensity(REPLAY_SECONDS)).toBeCloseTo(0.15);
  });

  it('the gust front reaches upwind parts first', () => {
    const storm = runStorm([pod(4, 1), pod(4, 7)], { windFrom: 'N' });
    const plan = replayPlan(storm);
    const north = plan.find((p) => p.z === 1), south = plan.find((p) => p.z === 7);
    expect(north.hitAt).toBeLessThan(south.hitAt);
    const fromSouth = replayPlan(runStorm([pod(4, 1), pod(4, 7)], { windFrom: 'S' }));
    expect(fromSouth.find((p) => p.z === 7).hitAt).toBeLessThan(fromSouth.find((p) => p.z === 1).hitAt);
  });

  it('parts are still before the front and lean after a damaging storm', () => {
    const plan = replayPlan(runStorm([pod(4, 3)], { windFrom: 'N' }));
    const p = plan[0];
    expect(partTilt(p, p.hitAt - 0.1)).toBe(0);
    expect(partTilt(p, REPLAY_SECONDS)).toBeGreaterThanOrEqual(p.lean);
    expect(p.lean).toBe(settleTilt(p.damage));
  });

  it('a sheltered pod sways less than an exposed one', () => {
    const exposed = replayPlan(runStorm([pod(4, 3)]))[0];
    const sheltered = replayPlan(runStorm([pod(4, 3), frame(4, 2)])).find((p) => p.x === 4 && p.z === 3);
    expect(sheltered.sway).toBeLessThan(exposed.sway);
    expect(sheltered.lean).toBeLessThan(exposed.lean);
    const peak = (e) => Math.max(...Array.from({ length: 90 }, (_, i) => partTilt(e, i / 10)));
    expect(peak(sheltered)).toBeLessThan(peak(exposed));
  });

  it('rings appear after the front passes', () => {
    const p = replayPlan(runStorm([pod(4, 3)]))[0];
    expect(ringShown(p, p.hitAt)).toBe(false);
    expect(ringShown(p, REPLAY_SECONDS)).toBe(true);
  });

  it('leans downwind', () => {
    expect(downwind('N')).toEqual([-0, 1]);
    const [rx, rz] = leanRotation(0.2, 'N');
    expect(rx).toBeCloseTo(0.2);
    expect(rz).toBeCloseTo(0);
    const [ex, ez] = leanRotation(0.2, 'E');
    expect(ex).toBeCloseTo(0);
    expect(ez).toBeCloseTo(0.2);
  });

  it('floods only rise and lightning only flashes on the ridge', () => {
    expect(floodLevel(0)).toBe(0);
    expect(floodLevel(REPLAY_SECONDS)).toBe(1);
    expect(lightning(2.9, 'ridge')).toBeGreaterThan(0);
    expect(lightning(2.9, 'quarry')).toBe(0);
    expect(lightning(1, 'ridge')).toBe(0);
  });

  it('handles no storm', () => {
    expect(replayPlan(null)).toEqual([]);
  });

  it('sea waves arrive in pulses and roll downwind', () => {
    expect(pulseArrival(0, 0)).toBeNull();
    const first = pulseArrival(0, 3);
    expect(first).toBeGreaterThan(SURGE.start);
    expect(pulseArrival(20, REPLAY_SECONDS)).toBeGreaterThan(pulseArrival(0, REPLAY_SECONDS) - SURGE.period);
    // A crest is at the edge first, further downwind a little later.
    const tEdge = SURGE.start + 3 / SURGE.speed;
    expect(crestAt(0, tEdge)).toBeGreaterThan(crestAt(20, tEdge));
    expect(crestAt(20, tEdge + 20 / SURGE.speed)).toBeGreaterThan(crestAt(0, tEdge + 20 / SURGE.speed));
  });

  it('water is as deep as the model says and none where it is dry', () => {
    expect(surgeRise(0)).toBe(0);
    expect(surgeRise(REPLAY_SECONDS)).toBeGreaterThan(0.9);
    expect(waterHeight(0, 5, 6)).toBe(0);
    expect(waterHeight(1, 30, REPLAY_SECONDS)).toBeGreaterThan(waterHeight(0.2, 30, REPLAY_SECONDS));
  });

  it('lava plain puddles fill up through the storm', () => {
    expect(puddleFill(0)).toBe(0);
    expect(puddleFill(4)).toBeGreaterThan(0);
    expect(puddleFill(4)).toBeLessThan(1);
    expect(puddleFill(REPLAY_SECONDS)).toBeGreaterThan(0.95);
  });
});
