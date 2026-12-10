// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SurfaceStormHud, useSurfaceStormSession } from '../src/features/universe/playground/SurfaceStormHud.jsx';
import { SURFACE_BASES, WARNING_SECONDS } from '../src/features/universe/playground/surfaceStorm.js';
import { getLayout } from '../src/features/universe/playground/buildBay.js';
import { STORM_PASS_SCORE } from '../src/features/universe/playground/journey.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const base = SURFACE_BASES['ocean-station'];
let host; let root; let run; let state;
function Harness({ initial, untimed = true, calm = false }) {
  const [s, setS] = useState(initial);
  state = s;
  run = useSurfaceStormSession({ active: true, state: s, planetId: 'thalassa', base, onChange: setS, untimed, calm });
  return <SurfaceStormHud planetName="Thalassa" base={base} run={run} onClose={() => {}} />;
}
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); });
const btn = (re) => [...host.querySelectorAll('button')].find((b) => re.test(b.textContent));
const start = async (props = {}) => { await act(async () => root.render(<Harness {...props} initial={{ ...initialPlaygroundState('thalassa'), buildLayouts: { thalassa: { items: [{ partId: 'corridor', x: 5, z: 4, rot: 0 }] } } }} />)); };

describe('surface storm: select, then act', () => {
  it('selects a part on tap, turns, moves and removes it from the panel, and undoes', async () => {
    await start();
    await act(async () => run.sceneBuild.onPick(5, 4));
    expect(getLayout(state, 'thalassa')[0].rot).toBe(0); // a tap never turns it by accident
    expect(host.querySelector('.su-selected').textContent).toContain('Corridor');
    await act(async () => btn(/Turn 90°/).click());
    expect(getLayout(state, 'thalassa')[0].rot).toBe(1);
    await act(async () => btn(/^ ?Move$/).click());
    await act(async () => run.sceneBuild.onPick(6, 4));
    expect(getLayout(state, 'thalassa')[0]).toMatchObject({ x: 6, z: 4, rot: 1 });
    await act(async () => btn(/^ ?Remove$/).click());
    expect(getLayout(state, 'thalassa')).toEqual([]);
    await act(async () => btn(/Undo/).click());
    expect(getLayout(state, 'thalassa')).toEqual([{ partId: 'corridor', x: 6, z: 4, rot: 1 }]);
    await act(async () => btn(/Undo/).click());
    expect(getLayout(state, 'thalassa')[0]).toMatchObject({ x: 5, z: 4 });
  });

  it('shows the pass mark', async () => {
    await start();
    expect(host.textContent).toContain(`Pass mark: ${STORM_PASS_SCORE} / 100`);
  });
});

describe('surface storm: timer', () => {
  it('pauses and resumes the countdown of the opt-in Timed Challenge', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    await start();
    const timed = btn(/Timed Challenge/);
    expect(timed.getAttribute('aria-pressed')).toBe('false'); // untimed by default
    await act(async () => timed.click());
    expect(run.session.timed).toBe(true);
    await act(async () => run.actions.predict({ band: 'some' }));
    await act(async () => run.actions.startWarning());
    expect(run.session.phase).toBe('warning');
    await act(async () => { vi.advanceTimersByTime(10_000); });
    await act(async () => btn(/Pause/).click());
    expect(host.textContent).toMatch(/Paused at 0:5\d/);
    await act(async () => { vi.advanceTimersByTime(120_000); });
    expect(run.session.phase).toBe('warning'); // paused: the storm does not come
    await act(async () => btn(/Resume/).click());
    expect(run.secondsLeft).toBeLessThanOrEqual(WARNING_SECONDS - 9);
    expect(run.session.endsAt).toBeTruthy();
  });

  it('starts untimed by default, so the learner brings the storm', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    await start();
    expect(run.session.timed).toBe(false);
    await act(async () => run.actions.predict({ band: 'strong' }));
    await act(async () => btn(/Start the storm warning \(no timer\)/).click());
    expect(host.textContent).toContain('no timer');
    await act(async () => { vi.advanceTimersByTime(5 * 60_000); });
    expect(run.session.phase).toBe('warning');
    expect(btn(/Bring the storm/)).toBeTruthy();
  });
});

describe('surface storm: Comfort & Focus', () => {
  it('starts timed when the learner turned the untimed default off', async () => {
    await start({ untimed: false });
    expect(run.session.timed).toBe(true);
    expect(btn(/Timed Challenge/).getAttribute('aria-pressed')).toBe('true');
  });

  it('passes Calm visuals to the storm replay', async () => {
    await start({ calm: true });
    await act(async () => run.actions.predict({ band: 'some' }));
    await act(async () => run.actions.startWarning());
    await act(async () => run.actions.stormNow());
    expect(run.sceneStorm.calm).toBe(true);
  });
});
