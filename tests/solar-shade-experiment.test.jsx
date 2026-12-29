// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';

const cloud = vi.hoisted(() => ({ getDoc: null, setDoc: null }));
vi.mock('../src/firebase.js', () => ({ db: {}, auth: {}, storage: {}, doc: (_db, ...path) => path.join('/'), getDoc: (...a) => cloud.getDoc(...a), setDoc: (...a) => cloud.setDoc(...a) }));

import { SOLAR_MOTION_PROGRAM } from '../src/features/pbl/programs/solarMotionProgram.js';
import { programById } from '../src/features/pbl/programs/catalog.js';
import { toolkitFor } from '../src/features/pbl/programs/tools/index.js';
import { MAX_SOLAR_TRIALS, MODEL_PANEL, cleanSolarLab, modelPanel, readShadeTest, summariseNotebook, summariseSolarLab } from '../src/features/pbl/programs/tools/solarMotion.js';
import { ToolFor } from '../src/features/pbl/programs/tools/SolarMotionTools.jsx';
import { useProgramProgress } from '../src/features/pbl/programs/useProgramProgress.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { localStorage.clear(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); });
const button = (text) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const press = (text) => act(async () => button(text).click());
const slide = (i, value) => act(async () => {
  const el = host.querySelectorAll('.sx-side input[type="range"]')[i];
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

describe('each stage opens its own tools', () => {
  const kit = toolkitFor(SOLAR_MOTION_PROGRAM.id);
  it('matches the sessions, so Stage 1 no longer opens the Stage 2 lab', () => {
    for (const phase of SOLAR_MOTION_PROGRAM.phases) {
      const ids = kit.phaseTools[phase.id];
      expect(ids?.length, phase.id).toBeGreaterThan(0);
      const inSessions = kit.tools.filter((t) => phase.sessions.some((s) => t.sessions.includes(s.sessionNumber))).map((t) => t.id);
      for (const id of ids) expect(inSessions, `${phase.id} ${id}`).toContain(id);
      for (const id of inSessions) expect(ids, `${phase.id} ${id}`).toContain(id);
    }
    expect(kit.phaseTools['stage-1-discover-define']).not.toContain('solar-circuit-lab');
  });
});

describe('the shade model', () => {
  it('peaks at the best tilt and loses far more than the shaded area', () => {
    expect(modelPanel({ tiltDeg: 15 }).powerW).toBe(MODEL_PANEL.powerW);
    expect(modelPanel({ tiltDeg: 60 }).powerW).toBeLessThan(MODEL_PANEL.powerW);
    expect(modelPanel({ tiltDeg: 15, shadingPct: 25 }).powerW).toBeCloseTo(MODEL_PANEL.powerW * 0.15, 2);
    let last = Infinity;
    for (let shade = 0; shade <= 100; shade += 5) { const { powerW } = modelPanel({ tiltDeg: 15, shadingPct: shade }); expect(powerW).toBeLessThanOrEqual(last); expect(powerW).toBeGreaterThan(0); last = powerW; }
  });
  it('only compares trials with the same tilt', () => {
    const row = (tiltDeg, shadingPct, effectiveW) => ({ tiltDeg, shadingPct, effectiveW });
    expect(readShadeTest([row(15, 0, 1.32), row(30, 25, 0.2)])).toBeNull();
    expect(readShadeTest([row(15, 0, 1.32), row(15, 25, 0.198)])).toEqual({ shadePct: 25, tiltDeg: 15, lostPct: 85 });
  });
});

describe('run trials', () => {
  it('show no power unless it was measured, including older runs saved with made-up numbers', () => {
    const run = { source: 'measured', phase: 'baseline', distanceM: 5, timeS: 4 };
    const { measured } = summariseNotebook({ trials: [run, { ...run, voltageV: 5.4, currentMa: 240 }, { ...run, voltageV: 5, currentMa: 200 }] });
    expect(measured.map((r) => r.powerW)).toEqual([null, null, 1]);
  });
});

describe('the experiment', () => {
  function Lab({ start = null, seen }) {
    const [data, setData] = useState(start);
    seen.current = data;
    return <ToolFor id="solar-circuit-lab" data={data} save={setData} peek={() => null} />;
  }
  it('predicts, tests, compares, explains, then opens the real readings', async () => {
    const seen = {};
    await act(async () => root.render(<Lab seen={seen} />));
    expect(host.querySelector('.sx output')).toBeNull();
    await press('About three quarters');
    expect(host.querySelector('.sx output').textContent).toBe('1.32 W');
    await press('Save this trial');
    await slide(0, 25);
    expect(host.querySelector('.sx output').textContent).toBe('0.20 W');
    await press('Save this trial');
    expect(host.querySelector('.sx-big').textContent).toBe('25% shade removed 85% of the power.');
    expect(host.textContent).toContain('You predicted that about three quarters would be left');
    const saved = summariseSolarLab(cleanSolarLab(seen.current));
    expect(saved.simulated).toHaveLength(2);
    expect(saved.measured).toHaveLength(0); // model trials can never count as meter readings
    expect(seen.current.shadePrediction).toBe('most');
    await press('Record a real reading');
    expect(host.querySelector('.sx-deep').open).toBe(true);
    // The real form starts empty, so it cannot save a reading nobody took.
    const field = (id) => host.querySelector(`.sx-deep input[id$="-${id}"]`), before = seen.current.trials.length;
    expect([field('v').value, field('ma').value]).toEqual(['', '']);
    await press('Add reading');
    expect(seen.current.trials).toHaveLength(before);
    expect(field('v').getAttribute('aria-invalid')).toBe('true');
    const type = (id, value) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field(id), value); field(id).dispatchEvent(new Event('input', { bubbles: true })); });
    await type('v', '4.9'); await type('ma', '180');
    await press('Add reading');
    expect(seen.current.trials.at(-1)).toMatchObject({ source: 'measured', voltageV: 4.9, currentMa: 180 });
    expect([field('v').value, field('ma').value]).toEqual(['', '']); // and empties again for the next one
  });
  it('says so when the lab is full instead of dropping a trial', async () => {
    const trials = Array.from({ length: MAX_SOLAR_TRIALS }, (_, i) => ({ id: `r${i}`, source: 'measured', readingType: 'loaded', tiltDeg: 10, shadingPct: 0, voltageV: 5, currentMa: 200, condition: 'full_sun' }));
    await act(async () => root.render(<Lab start={{ trials, shadePrediction: 'half' }} seen={{}} />));
    expect(button('Save this trial').disabled).toBe(true);
    expect(host.textContent).toContain(`You have ${MAX_SOLAR_TRIALS} readings`);
  });
});

describe('progress while the saved copy loads', () => {
  function Count({ api }) {
    Object.assign(api, useProgramProgress('u1', programById(SOLAR_MOTION_PROGRAM.id)));
    return null;
  }
  it('reports loading, shows the saved work, and never saves over it first', async () => {
    vi.useFakeTimers();
    let answer; cloud.getDoc = vi.fn(() => new Promise((r) => { answer = r; })); cloud.setDoc = vi.fn(async () => {});
    const api = {};
    await act(async () => root.render(<Count api={api} />));
    expect(api.loading).toBe(true);
    await act(async () => api.apply((p) => ({ ...p, startedAt: 5, updatedAt: 9e15 })));
    await act(async () => { vi.advanceTimersByTime(10000); });
    expect(cloud.setDoc).not.toHaveBeenCalled();
    await act(async () => answer({ exists: () => true, data: () => ({ programId: SOLAR_MOTION_PROGRAM.id, updatedAt: 50, startedAt: 1, sessions: { 1: { done: true, reflection: 'Kept', steps: [0] } } }) }));
    expect(api.loading).toBe(false);
    expect(api.progress.sessions[1].reflection).toBe('Kept');
  });
  it('stops loading when the saved copy cannot be read', async () => {
    cloud.getDoc = vi.fn(async () => { throw new Error('offline'); });
    const api = {};
    await act(async () => root.render(<Count api={api} />));
    expect(api.loading).toBe(false);
    expect(api.syncState).toBe('local-only');
  });
});
