// @vitest-environment jsdom
// Step C: frost (Aurelia), blizzard (Nyxara) and supercell (Tempestra) hazard tests on the surface.
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HAZARD_MODES, hazardModeFor, lineCells, runHazard } from '../src/features/universe/playground/hazardModel.js';
import { SURFACE_BASES, surfaceBaseFor, surfaceStorm } from '../src/features/universe/playground/surfaceStorm.js';
import { SurfaceStormHud, useSurfaceStormSession } from '../src/features/universe/playground/SurfaceStormHud.jsx';
import { StormResults } from '../src/features/universe/playground/StormResults.jsx';
import { compareLayouts, stormStory } from '../src/features/universe/playground/stormLessons.js';
import { STORM_PASS_SCORE, coreSteps, recordStormResult } from '../src/features/universe/playground/journey.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const at = (partId, x, z) => ({ partId, x, z, rot: 0 });

const LAYOUTS = {
  frost: {
    good: [at('greenhouse-module', 3, 3), at('greenhouse-module', 4, 3), at('greenhouse-module', 3, 2), at('greenhouse-module', 4, 2), at('irrigation-tank', 5, 3), at('soil-probe', 2, 3), at('storm-frame', 3, 1), at('storm-frame', 4, 1), at('corridor', 5, 4)],
    bad: [at('greenhouse-module', 1, 1), at('greenhouse-module', 7, 7), at('irrigation-tank', 1, 7)]
  },
  blizzard: {
    good: [at('sled-depot', 5, 4), at('rescue-ramp', 6, 4), at('corridor', 4, 5), at('corridor', 4, 6), at('rescue-beacon', 4, 7), at('shelter-pod', 3, 4), at('shelter-pod', 3, 3), at('shelter-pod', 4, 3), at('shelter-pod', 2, 3), at('shelter-pod', 2, 4), at('corridor', 5, 3)],
    bad: [at('sled-depot', 0, 0), at('rescue-beacon', 8, 8), at('field-lab', 6, 6), at('shelter-pod', 2, 7)]
  },
  supercell: {
    good: [at('grid-turbine', 2, 4), at('grid-turbine', 2, 3), at('lightning-rod', 3, 3), at('clinic', 5, 4), at('lightning-rod', 6, 4), at('grid-battery', 4, 5), at('grid-battery', 4, 3), at('solar-float-array', 5, 5)],
    bad: [at('grid-turbine', 0, 0), at('clinic', 8, 8), at('grid-battery', 4, 5), at('lightning-rod', 4, 7)]
  }
};

describe('hazard model', () => {
  it('gives Aurelia frost, Nyxara a blizzard and Tempestra a supercell; others keep the storm', () => {
    expect(hazardModeFor('aurelia')).toBe('frost');
    expect(hazardModeFor('nyxara')).toBe('blizzard');
    expect(hazardModeFor('tempestra')).toBe('supercell');
    expect(hazardModeFor('thalassa')).toBe('storm');
    expect(hazardModeFor('ignis')).toBe('storm');
  });

  it('passes a base that follows the physics rules and fails one that ignores them', () => {
    for (const mode of Object.keys(HAZARD_MODES)) {
      const good = runHazard(LAYOUTS[mode].good, mode, { windFrom: 'N' });
      const bad = runHazard(LAYOUTS[mode].bad, mode, { windFrom: 'N' });
      expect(good.score, mode).toBeGreaterThanOrEqual(STORM_PASS_SCORE);
      expect(bad.score, mode).toBeLessThan(STORM_PASS_SCORE);
      expect(good.checks.every((c) => c.ok), `${mode}: ${good.checks.filter((c) => !c.ok).map((c) => c.id)}`).toBe(true);
      expect(good).toMatchObject({ hazardMode: mode, scoreLabel: `${HAZARD_MODES[mode].short} score` });
      expect(good.parts.length).toBe(LAYOUTS[mode].good.length);
    }
  });

  it('scores the frost night on shared walls, a warm tank and probe coverage', () => {
    const apart = [at('greenhouse-module', 1, 1), at('greenhouse-module', 3, 1)];
    const joined = [at('greenhouse-module', 1, 1), at('greenhouse-module', 2, 1)];
    const c = (l) => runHazard(l, 'frost').checks.find((x) => x.id === 'compact');
    expect(c(apart).frac).toBe(0);
    expect(c(joined).ok).toBe(true);
    expect(c(joined).detail).toContain('6 outside walls instead of 8');
  });

  it('uses P = F ÷ A, line of sight and route length in the blizzard', () => {
    const r = runHazard(LAYOUTS.blizzard.bad, 'blizzard', { windFrom: 'E' });
    expect(r.checks.find((x) => x.id === 'ramp').detail).toContain('15,000 Pa');
    expect(r.checks.find((x) => x.id === 'sight').detail).toBe('1 tall part blocks the view from the pad.');
    expect(lineCells({ x: 4, z: 4 }, { x: 8, z: 8 })).toEqual([[5, 5], [6, 6], [7, 7]]);
  });

  it('checks the rod cones, 7 kW surplus, 36 kWh battery and scrubber uptime in the supercell', () => {
    const r = runHazard(LAYOUTS.supercell.bad, 'supercell');
    const byId = Object.fromEntries(r.checks.map((x) => [x.id, x]));
    expect(byId.cones.detail).toBe('0 of 2 protected.');
    expect(byId.surplus.detail).toBe('5 kW made − 4 kW used = 1 kW.');
    expect(byId.battery.frac).toBeCloseTo(20 / 36);
    expect(r.parts.find((p) => p.partId === 'grid-turbine').reasons[0]).toMatch(/lightning strikes it/);
  });
});

describe('hazards on the surface and in the journey', () => {
  it('turns the surface storm into the planet’s hazard', () => {
    const b = surfaceBaseFor('ocean-station', null, 'aurelia');
    expect(b.hazard).toBe('frost');
    expect(surfaceStorm(LAYOUTS.frost.good, b, 'N', null).hazardMode).toBe('frost');
    expect(surfaceBaseFor('ocean-station', 'ridge', 'thalassa').hazard).toBeUndefined();
    expect(surfaceBaseFor('ice-shelf', null, 'nyxara').hazard).toBe('blizzard');
  });

  it('saves hazardMode with the best score, and never adds a gating step', () => {
    let s = initialPlaygroundState();
    s = recordStormResult(s, 'tempestra', runHazard(LAYOUTS.supercell.bad, 'supercell'), 1);
    s = recordStormResult(s, 'tempestra', runHazard(LAYOUTS.supercell.good, 'supercell'), 2);
    expect(s.journey.storms.tempestra).toMatchObject({ runs: 2, lastAt: 2, hazardMode: 'supercell' });
    expect(s.journey.storms.tempestra.best).toBeGreaterThanOrEqual(STORM_PASS_SCORE);
    s = recordStormResult(s, 'thalassa', { score: 70 }, 3);
    expect(s.journey.storms.thalassa.hazardMode).toBe('storm');
    expect(coreSteps('aurora-elliptical')).toEqual(['lab', 'crew']);
    expect(coreSteps('cygnus-nebula')).toEqual(['lab', 'crew']);
    expect(coreSteps('helix-rift')).toEqual(['lab', 'crew']);
  });

  it('tells the hazard as a story and compares two layouts in the same hazard', () => {
    const r = runHazard(LAYOUTS.blizzard.good, 'blizzard', { windFrom: 'W' });
    const story = stormStory(r);
    expect(story.find((p) => p.id === 'hit').text).toMatch(/blizzard roars in from the west/);
    const cmp = compareLayouts(LAYOUTS.blizzard.bad, LAYOUTS.blizzard.good, { site: 'sea', windFrom: 'W', hazard: 'blizzard' });
    expect(cmp.delta).toBeGreaterThan(0);
  });
});

describe('hazard panel', () => {
  let host; let root; let run;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

  function Harness({ initial, calm = false }) {
    const [s, setS] = useState(initial);
    const base = surfaceBaseFor('ocean-station', null, 'aurelia');
    run = useSurfaceStormSession({ active: true, state: s, planetId: 'aurelia', base, onChange: setS, untimed: true, calm });
    return <SurfaceStormHud planetName="Aurelia" base={base} run={run} gallery={{ list: async () => ({ status: 'ok', entries: [] }) }} onClose={() => {}} />;
  }

  it('shows the frost rules, runs the hazard and lists the checks (calm visuals reach the replay)', async () => {
    const initial = { ...initialPlaygroundState('aurelia'), buildLayouts: { aurelia: { items: LAYOUTS.frost.bad } } };
    await act(async () => root.render(<Harness initial={initial} calm />));
    expect(host.querySelector('#su-title').textContent).toContain('Frost test on Aurelia');
    expect(host.querySelector('.su-rules').textContent).toMatch(/surface area to volume/);
    expect([...host.querySelectorAll('button')].some((b) => /gallery/i.test(b.textContent))).toBe(false);
    await act(async () => run.actions.predict({ band: 'some' }));
    await act(async () => run.actions.startWarning());
    await act(async () => run.actions.stormNow());
    expect(run.sceneStorm).toMatchObject({ calm: true });
    expect(run.session.result.hazardMode).toBe('frost');
    await act(async () => run.actions.replayDone());
    expect(host.textContent).toContain('Frost test score');
    expect(host.textContent).toContain('Irrigation tank next to a greenhouse');
  });

  it('renders the rule checks in the shared results card', async () => {
    await act(async () => root.render(<StormResults storm={runHazard(LAYOUTS.supercell.good, 'supercell')} />));
    expect(host.querySelectorAll('.bb-storm-sum li.is-ok')).toHaveLength(4);
    expect(host.textContent).toContain('out of 75');
  });
});

// Keep the surface base table referenced so an accidental rename fails loudly here too.
it('keeps the ocean, basalt and ice bases', () => { expect(Object.keys(SURFACE_BASES)).toEqual(['ocean-station', 'basalt-fissures', 'ice-shelf']); });
