/** The Solar Motion car must be drawn to match the numbers the learner typed. */
import { describe, expect, it } from 'vitest';
import {
  VIEW_DIRECTIONS, driverAngle, fitCamera, frameBox, layoutCar, sunlightOnPanel
} from '../src/features/pbl/programs/tools/solarMotionCar.js';
import { cleanDrawing, cosineAngleFactor } from '../src/features/pbl/programs/tools/solarMotion.js';

const between = (car) => (Math.acos(Math.min(1, car.panel.normal[0] * car.sun[0] + car.panel.normal[1] * car.sun[1])) * 180) / Math.PI;

describe('solar panel', () => {
  it('faces the sun at the best tilt and matches the calculated angle factor', () => {
    for (const sunAltitudeDeg of [30, 45, 60, 75, 90]) {
      expect(between(layoutCar({ mode: 'solar', tiltDeg: 90 - sunAltitudeDeg, sunAltitudeDeg }))).toBeCloseTo(0, 4);
      for (const tiltDeg of [0, 15, 30, 45, 60]) {
        const car = layoutCar({ mode: 'solar', tiltDeg, sunAltitudeDeg });
        expect(sunlightOnPanel(car)).toBeCloseTo(cosineAngleFactor(tiltDeg, sunAltitudeDeg), 3);
      }
    }
  });
  it('never passes through the deck', () => {
    for (const mode of ['solar', 'assembly']) for (const tiltDeg of [0, 15, 45, 60]) for (const panelLengthMm of [20, 110, 300]) for (const overallHeightMm of [15, 58, 250]) {
      const car = layoutCar({ mode, tiltDeg, panelLengthMm, overallHeightMm });
      expect(car.panel.bottom).toBeGreaterThan(car.deckTop);
    }
  });
  it('gives no light when fully shaded', () => {
    expect(sunlightOnPanel({ ...layoutCar({ tiltDeg: 15 }), shadingPct: 100 })).toBe(0);
  });
});

describe('overall height', () => {
  it('draws the height the learner set, or says it was raised to fit', () => {
    expect(layoutCar({ overallHeightMm: 100 })).toMatchObject({ heightMm: 100, raisedToFit: false });
    expect(layoutCar({ overallHeightMm: 145 })).toMatchObject({ heightMm: 145, raisedToFit: false });
    const low = layoutCar({ overallHeightMm: 20 });
    expect(low.raisedToFit).toBe(true);
    expect(low.heightMm).toBeLessThanOrEqual(low.lowestHeightMm);
  });
  it('draws the starting drawing at its own height', () => {
    const start = cleanDrawing(null);
    expect(layoutCar({ ...start, tiltDeg: start.panelTiltDeg })).toMatchObject({ heightMm: start.overallHeightMm, raisedToFit: false });
  });
});

describe('gears', () => {
  const pairs = [[12, 36], [10, 50], [12, 60], [20, 20], [8, 24], [40, 10], [6, 120]];
  it('keep the typed ratio, touch without overlapping, and clear the floor', () => {
    for (const [driverTeeth, drivenTeeth] of pairs) for (const wheelDiameterMm of [22, 42, 100]) {
      const { drive, wheelR } = layoutCar({ mode: 'drivetrain', driverTeeth, drivenTeeth, wheelDiameterMm });
      expect(drive.drivenR / drive.driverR).toBeCloseTo(drivenTeeth / driverTeeth, 6);
      expect(drive.centreDistance).toBeCloseTo(drive.drivenR + drive.driverR, 6);
      expect(Math.max(drive.drivenR, drive.driverR) + drive.module * 0.9).toBeLessThan(wheelR);
    }
  });
  it('put a gap opposite a tooth at every moment, and turn the opposite way at the right speed', () => {
    for (const [driver, driven] of pairs) for (const wheel of [0, -0.3, -2.7]) {
      // Teeth turned past the meeting point on each gear. A tooth faces a gap when they add up to a half.
      const axleTeeth = (-wheel * driven) / (2 * Math.PI);
      const motorTeeth = ((Math.PI - driverAngle({ kind: 'gears', driver, driven }, wheel)) * driver) / (2 * Math.PI);
      expect(Math.abs(Math.cos(Math.PI * (axleTeeth + motorTeeth)))).toBeCloseTo(0, 6);
    }
  });
  it('sit inside the opening cut in the deck', () => {
    const { bay, drive, axleX, motorX, L, W } = layoutCar({ mode: 'drivetrain', driverTeeth: 12, drivenTeeth: 36 });
    expect(bay.x0).toBeLessThan(-axleX - drive.outerR);
    expect(bay.x1).toBeGreaterThan(motorX + drive.motorR);
    expect(bay.x0).toBeGreaterThan(-L / 2);
    expect(bay.z1).toBeLessThan(W / 2);
  });
  it('give each drive type its own layout, and turn belts the same way as the wheel', () => {
    const kinds = ['spur_gears', 'belt_pulley', 'worm_gear', 'direct'].map((driveType) => layoutCar({ driveType }).drive);
    expect(kinds.map((d) => d.kind)).toEqual(['gears', 'belt', 'worm', 'direct']);
    expect(kinds[1].centreDistance).toBeGreaterThan(kinds[1].drivenR + kinds[1].driverR);
    expect(driverAngle(kinds[1], -1)).toBeCloseTo(-3, 6);
    expect(kinds[3].centreDistance).toBe(0);
  });
});

describe('camera', () => {
  it('shows the whole car at every size, view and screen shape', () => {
    for (const chassisLengthMm of [40, 210, 500]) for (const mode of ['solar', 'assembly', 'drivetrain']) for (const view of Object.keys(VIEW_DIRECTIONS)) for (const aspect of [0.9, 3]) {
      const box = frameBox(layoutCar({ mode, chassisLengthMm }), { mode, view });
      const { position, target } = fitCamera(box, VIEW_DIRECTIONS[view], 32, aspect);
      expect([...position, ...target].every(Number.isFinite)).toBe(true);
      const f = target.map((v, i) => v - position[i]);
      const len = Math.hypot(...f);
      for (const x of [box.min[0], box.max[0]]) for (const y of [box.min[1], box.max[1]]) for (const z of [box.min[2], box.max[2]]) {
        const depth = ((x - position[0]) * f[0] + (y - position[1]) * f[1] + (z - position[2]) * f[2]) / len;
        expect(depth).toBeGreaterThan(0);
      }
    }
  });
  it('copes with empty and invalid numbers', () => {
    for (const bad of ['', null, NaN, 'abc', -5, 1e9]) {
      const car = layoutCar({ tiltDeg: bad, driverTeeth: bad, drivenTeeth: bad, wheelDiameterMm: bad, chassisLengthMm: bad, overallHeightMm: bad });
      expect(JSON.stringify(car)).not.toMatch(/null|NaN/);
    }
  });
});
