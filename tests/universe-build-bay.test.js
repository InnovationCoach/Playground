import { describe, expect, it } from 'vitest';
import {
  BUILD_PARTS, PAD_CELL, analyseLayout, buildChecklist, dismissNewParts, getLayout, newlyUnlockedParts,
  partAllowance, placePart, removeAt, rotateAt, saveLayout
} from '../src/features/universe/playground/buildBay.js';
import { MATHS_BANDS, MATHS_CHALLENGES, bandForGrade, checkAnswer, parseAnswer, solveChallenge } from '../src/features/universe/playground/mathsChallenges.js';
import {
  buildFeature, cultivateLife, getMissionChecklist, initialPlaygroundState, investigatePlanet, mergeRemotePlaygroundState
} from '../src/features/universe/playground/playgroundModel.js';
import { PART_LOOKS } from '../src/features/universe/playground/buildParts3d.jsx';

const thalassa = { id: 'thalassa', name: 'Thalassa', kind: 'ocean' };

describe('Build Bay: build in 3D with what you unlocked', () => {
  it('every part has a 3D model and a known unlock source', () => {
    for (const p of BUILD_PARTS) {
      expect(PART_LOOKS, p.id).toContain(p.look);
      expect(['starter', 'journey', 'feature', 'facility', 'mission', 'species', 'maths', 'crew', 'crewkit']).toContain(p.source.type);
    }
  });

  it('a Feature Forge build, a maths solve, a verified facility and a completed mission each unlock a part', () => {
    let s = initialPlaygroundState('thalassa');
    expect(newlyUnlockedParts(s, 'thalassa')).toHaveLength(0);
    s = buildFeature(s, 'thalassa', 'solar-float-array').state;
    s = solveChallenge(s, 'g45-cargo-crates').state;
    s = { ...s, unlockedFacilities: ['research-laboratory'], completedMissionIds: ['thalassa-wind-survey'] };
    const ids = newlyUnlockedParts(s, 'thalassa').map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['solar-float-array', 'cargo-store', 'research-laboratory', 'mission-monument']));
    const allow = partAllowance(s, 'thalassa');
    expect(allow['mission-monument']).toBe(1);
    expect(allow['wind-turbine']).toBe(0);
  });

  it('places, limits, rotates and removes parts; the pad cell stays free', () => {
    let s = buildFeature(initialPlaygroundState('thalassa'), 'thalassa', 'solar-float-array').state;
    const allow = partAllowance(s, 'thalassa');
    let items = [];
    expect(placePart(items, allow, 'corridor', PAD_CELL.x, PAD_CELL.z).reason).toBe('pad');
    items = placePart(items, allow, 'solar-float-array', 5, 4).items;
    expect(placePart(items, allow, 'corridor', 5, 4).reason).toBe('occupied');
    expect(placePart(items, allow, 'wind-turbine', 6, 4).reason).toBe('locked');
    expect(placePart(items, allow, 'corridor', 9, 0).reason).toBe('outside');
    items = rotateAt(items, 5, 4);
    expect(items[0].rot).toBe(1);
    expect(removeAt(items, 5, 4)).toHaveLength(0);
  });

  it('computes power balance and finds parts not joined to the pad', () => {
    const items = [
      { partId: 'solar-float-array', x: 5, z: 4, rot: 0 },
      { partId: 'crew-pod', x: 3, z: 4, rot: 0 },
      { partId: 'crew-pod', x: 0, z: 0, rot: 0 }
    ];
    const a = analyseLayout(items, { solarFactor: 1 });
    expect(a).toMatchObject({ produced: 6, used: 4, balance: 2, crew: 4 });
    expect(a.disconnected).toEqual([{ partId: 'crew-pod', x: 0, z: 0, rot: 0 }]);
    expect(analyseLayout(items, { solarFactor: 1.5 }).produced).toBe(9);
    const list = buildChecklist(items, a, ['solar-float-array']);
    expect(list.find((c) => c.id === 'connect').done).toBe(false);
    expect(list.find((c) => c.id === 'new').done).toBe(true);
    expect(list.find((c) => c.id === 'beds').done).toBe(false);
  });

  it('saving marks parts as built with, and the layout survives a server load that drops it', () => {
    let s = buildFeature(initialPlaygroundState('thalassa'), 'thalassa', 'solar-float-array').state;
    s = saveLayout(s, 'thalassa', [{ partId: 'solar-float-array', x: 5, z: 4, rot: 0 }, { partId: 'nope', x: 1, z: 1 }]);
    expect(getLayout(s, 'thalassa')).toHaveLength(1);
    expect(newlyUnlockedParts(s, 'thalassa')).toHaveLength(0);
    const remote = { ...s, credits: 999 };
    delete remote.buildLayouts; delete remote.buildSeenParts; delete remote.mathsSolved;
    const merged = mergeRemotePlaygroundState({ ...s, mathsSolved: ['g45-cargo-crates'] }, remote);
    expect(merged.credits).toBe(999);
    expect(getLayout(merged, 'thalassa')).toHaveLength(1);
    expect(merged.mathsSolved).toEqual(['g45-cargo-crates']);
    // The local maths solve survives too, so its part is now waiting to be built.
    expect(newlyUnlockedParts(merged, 'thalassa').map((p) => p.id)).toEqual(['cargo-store']);
  });

  it('"Later" dismisses the build prompt without placing anything', () => {
    const s = buildFeature(initialPlaygroundState('thalassa'), 'thalassa', 'geodesic-biodome').state;
    const ids = newlyUnlockedParts(s, 'thalassa').map((p) => p.id);
    expect(newlyUnlockedParts(dismissNewParts(s, ids), 'thalassa')).toHaveLength(0);
  });
});

describe('Maths Lab (Singapore-maths heuristics, grades 4–12)', () => {
  it('covers every band with four challenges that each unlock a real part', () => {
    for (const band of MATHS_BANDS) {
      const list = MATHS_CHALLENGES.filter((c) => c.band === band.id);
      expect(list, band.id).toHaveLength(4);
      for (const c of list) {
        expect(BUILD_PARTS.find((p) => p.id === c.reward && p.source.type === 'maths'), c.id).toBeTruthy();
        expect(c.hints.length, c.id).toBeGreaterThanOrEqual(3);
        expect(c.heuristic.length, c.id).toBeGreaterThan(3);
      }
    }
    expect(new Set(MATHS_CHALLENGES.map((c) => c.id)).size).toBe(MATHS_CHALLENGES.length);
    expect(bandForGrade(4)).toBe('g4-5');
    expect(bandForGrade(12)).toBe('g10-12');
  });

  it('answers are mathematically right', () => {
    const by = (id) => MATHS_CHALLENGES.find((c) => c.id === id).answer;
    expect(by('g45-cargo-crates')).toBe((86 + 14) / 2);
    const routes = (w, h) => { const f = (n) => (n <= 1 ? 1 : n * f(n - 1)); return f(w + h) / (f(w) * f(h)); };
    expect(by('g45-rover-routes')).toBe(routes(3, 2));
    expect(by('g45-water-backwards')).toBe((50 + 30) * 2);
    expect(by('g67-kelp-ratio')).toBe(5 * (8 / 2));
    expect(by('g89-module-supposition')).toBe((54 - 14 * 3) / 2);
    expect(Math.abs(by('g89-tank-volume') - 3.14 * 4 * 3)).toBeLessThan(0.05);
    const weeks = Math.ceil(Math.log(0.5) / Math.log(0.92));
    expect(by('g1012-shield-decay')).toBe(weeks);
    expect(by('g1012-ramp-angle')).toBeCloseTo((Math.atan(3 / 20) * 180) / Math.PI, 0);
    expect(by('g1012-fence-max')).toBe(15 * 30);
  });

  it('reads answers with units and pays credits only once', () => {
    expect(parseAnswer('50 kg')).toBe(50);
    expect(parseAnswer('8,5°')).toBe(8.5);
    expect(parseAnswer('1/2')).toBe(0.5);
    const ramp = MATHS_CHALLENGES.find((c) => c.id === 'g1012-ramp-angle');
    expect(checkAnswer(ramp, '8.53').correct).toBe(true);
    expect(checkAnswer(ramp, '9').correct).toBe(false);
    expect(checkAnswer(ramp, 'eight').reason).toBe('not-a-number');
    const s = initialPlaygroundState('thalassa');
    const first = solveChallenge(s, 'g45-cargo-crates');
    expect(first.state.credits).toBe(s.credits + 20);
    expect(solveChallenge(first.state, 'g45-cargo-crates').ok).toBe(false);
  });
});

describe('Mission checklist (clear, short list)', () => {
  it('lists short steps with exactly one current step, and moves on as work is done', () => {
    let s = initialPlaygroundState('thalassa');
    let c = getMissionChecklist(s, thalassa);
    expect(c.steps.filter((x) => x.current)).toHaveLength(1);
    expect(c.current.id).toBe('scan');
    expect(c.steps.every((x) => x.label.length <= 36)).toBe(true);
    s = investigatePlanet(s, thalassa).state;
    const sp = s.planets.thalassa.discoveredSpecies[0];
    s = cultivateLife(s, 'thalassa', sp).state;
    c = getMissionChecklist(s, thalassa);
    expect(c.doneCount).toBeGreaterThanOrEqual(1);
    expect(c.current.id).not.toBe('scan');
  });
});
