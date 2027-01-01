import { describe, expect, it } from 'vitest';
import { CLAMP_V, LIMITS, SAFE_MAX_V, captureShare } from '../src/features/pbl/programs/movingFloor/assumptions.js';
import {
  METHODS, capacitorJ, capacitorVolts, checkReading, cleanSetup, fairTests, ledSeconds, matchesTest, simulate, stepEnergyJ
} from '../src/features/pbl/programs/movingFloor/model.js';

const lab = { steps: 10, massKg: 50, travelMm: 5 };

describe('moving floor energy rules', () => {
  it('uses mass x 9.81 x travel in metres, and half C V squared', () => {
    expect(stepEnergyJ(50, 5)).toBeCloseTo(2.4525, 4);
    expect(stepEnergyJ(30, 1)).toBeCloseTo(0.2943, 4);
    expect(capacitorJ(5)).toBeCloseTo(0.0125, 6);
    expect(capacitorVolts(capacitorJ(3.3))).toBeCloseTo(3.3, 6);
  });

  it('never stores more than the steps gave, passes the clamp or reaches 12 V, at any setting', () => {
    for (const method of METHODS) for (const massKg of [30, 50, 100]) for (const travelMm of [1, 2.5, 5]) for (const steps of [1, 10, 50]) {
      for (const shares of [captureShare, { induction: 5, piezo: 5, thermal: 5 }]) {
        const r = simulate({ method, massKg, travelMm, steps }, shares);
        expect(r.storedJ).toBeLessThanOrEqual(r.inJ);
        expect(r.efficiencyPct).toBeLessThanOrEqual(100);
        expect(r.volts).toBeLessThanOrEqual(CLAMP_V + 1e-9);
        expect(r.volts).toBeLessThan(SAFE_MAX_V);
      }
    }
  });

  it('gives nothing from heat under a footstep, and most from induction', () => {
    const at = (method) => simulate({ ...lab, method }).storedJ;
    expect(at('thermal')).toBe(0);
    expect(at('induction')).toBeGreaterThan(at('piezo'));
  });

  it('shows 10, 20 and 50 steps as three different voltages below the clamp', () => {
    const volts = [10, 20, 50].map((steps) => simulate({ ...lab, method: 'induction', steps }).volts);
    expect(volts[0]).toBeLessThan(volts[1]);
    expect(volts[1]).toBeLessThan(volts[2]);
    expect(volts[2]).toBeLessThan(CLAMP_V);
    expect(ledSeconds(1.5)).toBe(0);
    expect(ledSeconds(volts[2])).toBeGreaterThan(1);
  });

  it('keeps settings in range and survives broken saved data', () => {
    expect(cleanSetup({ massKg: 900, travelMm: 40, steps: -3, method: 'magic' })).toEqual({ method: 'induction', massKg: 100, travelMm: 5, steps: 1 });
    expect(cleanSetup(null)).toMatchObject({ massKg: LIMITS.massKg.start, travelMm: 5, steps: 10 });
  });
});

describe('readings from the real build', () => {
  it('refuses empty, negative, unsafe and impossible readings', () => {
    expect(checkReading('', lab).state).toBe('empty');
    expect(checkReading('abc', lab).state).toBe('empty');
    expect(checkReading(-1, lab).state).toBe('wrong');
    expect(checkReading(12, lab).state).toBe('stop');
    expect(checkReading(8, lab).state).toBe('stop');
    expect(checkReading(5, { steps: 0, massKg: 50, travelMm: 5 }).message).toMatch(/impossible/);
    expect(checkReading('2.2', lab)).toMatchObject({ ok: true, volts: 2.2 });
  });
});

describe('the comparison table', () => {
  const tests = METHODS.map((method) => ({ ...lab, method }));
  it('accepts the student\'s own numbers, rounded, and nothing else', () => {
    expect(matchesTest(tests, 'induction', 'in', '24.5')).toBe('ok');
    expect(matchesTest(tests, 'induction', 'out', '2.45')).toBe('ok');
    expect(matchesTest(tests, 'induction', 'out', '24.5')).toBe('wrong');
    expect(matchesTest(tests, 'thermal', 'out', '0')).toBe('ok');
    expect(matchesTest(tests, 'piezo', 'in', '')).toBe('empty');
    expect(matchesTest([], 'piezo', 'in', '3')).toBe('no-test');
  });
  it('calls a comparison fair only when just the method changed', () => {
    expect(fairTests(tests)).toBe(true);
    expect(fairTests([tests[0], tests[1], { ...tests[2], massKg: 90 }])).toBe(false);
  });
});
