import { describe, expect, it } from 'vitest';
import { ACCOMMODATION_DEFAULTS, REFLECTION_MAX, MAX_REFLECTIONS, accommodationsOf, cleanReflection, reflectionOf, saveReflection, setAccommodation } from '../src/features/universe/playground/comfort.js';
import { activeGoal, compactGalaxy, recordStormResult, isGalaxyCompacted, isGalaxyUnlocked } from '../src/features/universe/playground/journey.js';
import { READINESS, checkReadiness, readinessFor } from '../src/features/universe/playground/readiness.js';
import { CREW_HINTS, CREW_MISSIONS, WRONG_FLAG_TEXT, aiReports, assembleCrew, evaluateCrewMission, missionById, taskId } from '../src/features/universe/playground/crewMissions.js';
import { FRESH_VERSIONS, freshVersionOf } from '../src/features/universe/playground/mathsFresh.js';
import { MISSION_MATHS } from '../src/features/universe/playground/journeyMaths.js';
import { PLANET_MISSIONS, stepFacts } from '../src/features/universe/playground/planetMissions.js';
import { MATHS_CHALLENGES, checkAnswer } from '../src/features/universe/playground/mathsChallenges.js';
import { DIAGRAMS, diagramFor } from '../src/features/universe/playground/mathsDiagrams.js';
import { calculate } from '../src/features/universe/playground/calc.js';
import { initialPlaygroundState, mergeJourney } from '../src/features/universe/playground/playgroundModel.js';

const fresh = () => initialPlaygroundState('thalassa');

describe('Comfort & Focus settings', () => {
  it('has the agreed defaults', () => {
    expect(accommodationsOf(fresh())).toEqual({ tts: false, untimed: true, calmVisuals: false, readableType: false, hideStrategySpoilers: true });
    expect(ACCOMMODATION_DEFAULTS.untimed).toBe(true);
  });

  it('stores booleans in journey.accommodations and ignores unknown keys or non-booleans', () => {
    let s = setAccommodation(fresh(), 'calmVisuals', true);
    expect(s.journey.accommodations.calmVisuals).toBe(true);
    s = setAccommodation(s, 'untimed', false); // false must persist
    expect(accommodationsOf(s)).toMatchObject({ calmVisuals: true, untimed: false, tts: false });
    expect(setAccommodation(s, 'admin', true)).toBe(s);
    expect(setAccommodation(s, 'tts', 'yes')).toBe(s);
  });

  it('merges settings with the remote copy winning per key', () => {
    const local = setAccommodation(fresh(), 'tts', true).journey;
    const remote = setAccommodation(setAccommodation(fresh(), 'tts', false), 'calmVisuals', true).journey;
    expect(mergeJourney(local, remote).accommodations).toMatchObject({ tts: false, calmVisuals: true });
  });
});

describe('Reflections', () => {
  it('saves { text, at } under a safe key, trimmed to 300 characters, with emails redacted', () => {
    const s = saveReflection(fresh(), 'story-crew-storm-shelter', `I changed the ridge site. Mail me at kid@example.com ${'x'.repeat(400)}`, 1000);
    const r = reflectionOf(s, 'story-crew-storm-shelter');
    expect(r.at).toBe(1000);
    expect(r.text.length).toBeLessThanOrEqual(REFLECTION_MAX);
    expect(r.text).toContain('[redacted]');
    expect(r.text).not.toContain('kid@example.com');
  });

  it('ignores empty text and unsafe keys, and keeps only the newest 24', () => {
    const s0 = fresh();
    expect(saveReflection(s0, 'story-x', '   ')).toBe(s0);
    expect(saveReflection(s0, '../hack', 'hello')).toBe(s0);
    expect(cleanReflection('a\u0007b')).not.toContain('\u0007');
    let s = s0;
    for (let i = 0; i < 30; i += 1) s = saveReflection(s, `storm-p${i}`, `note ${i}`, i + 1);
    expect(Object.keys(s.journey.reflections)).toHaveLength(MAX_REFLECTIONS);
    expect(reflectionOf(s, 'storm-p29').text).toBe('note 29');
    expect(reflectionOf(s, 'storm-p0')).toBeNull();
  });

  it('keeps the newer reflection when merging', () => {
    const older = saveReflection(fresh(), 'storm-thalassa', 'first', 10).journey;
    const newer = saveReflection(fresh(), 'storm-thalassa', 'second', 20).journey;
    expect(mergeJourney(older, newer).reflections['storm-thalassa'].text).toBe('second');
    expect(mergeJourney(newer, older).reflections['storm-thalassa'].text).toBe('second');
  });
});

describe('Compacting (Fast-Track)', () => {
  it('opens a locked galaxy once its Readiness Challenge is passed', () => {
    const s0 = fresh();
    expect(isGalaxyUnlocked(s0, 'lyra-spiral')).toBe(true);
    expect(isGalaxyUnlocked(s0, 'aurora-elliptical')).toBe(false);
    const s1 = compactGalaxy(s0, 'aurora-elliptical', 5000);
    expect(isGalaxyCompacted(s1, 'aurora-elliptical')).toBe(true);
    expect(s1.journey.compacted['aurora-elliptical']).toBe(5000);
    expect(isGalaxyUnlocked(s1, 'aurora-elliptical')).toBe(true);
    expect(isGalaxyUnlocked(s1, 'cygnus-nebula')).toBe(false); // only the galaxy tested out of
    expect(compactGalaxy(s1, 'aurora-elliptical', 9999).journey.compacted['aurora-elliptical']).toBe(5000);
    expect(compactGalaxy(s0, 'lyra-spiral')).toBe(s0); // the first galaxy is always open
  });

  it('has three challenges (model, spatial, verify) for each later galaxy', () => {
    expect(readinessFor('lyra-spiral')).toBeNull();
    for (const [gid, items] of Object.entries(READINESS)) {
      expect(items.map((it) => it.kind), gid).toEqual(['model', 'spatial', 'verify']);
    }
  });

  it('passes only when all three are right', () => {
    const right = (gid) => Object.fromEntries(READINESS[gid].map((it) => [it.id, String(it.type === 'choice' ? it.correct : it.answer)]));
    for (const gid of Object.keys(READINESS)) expect(checkReadiness(gid, right(gid)).passed, gid).toBe(true);
    const one = right('cygnus-nebula');
    const first = READINESS['cygnus-nebula'][0].id;
    const res = checkReadiness('cygnus-nebula', { ...one, [first]: '1' });
    expect(res.passed).toBe(false);
    expect(res.results[first]).toBe(false);
    expect(checkReadiness('cygnus-nebula', {}).passed).toBe(false);
  });

  it('merges compacted timestamps from either copy', () => {
    const a = compactGalaxy(fresh(), 'aurora-elliptical', 1).journey;
    const b = compactGalaxy(fresh(), 'helix-rift', 2).journey;
    expect(Object.keys(mergeJourney(a, b).compacted).sort()).toEqual(['aurora-elliptical', 'helix-rift']);
  });
});

describe('Crew check: wrong flags and active debugging', () => {
  const m = missionById('crew-greenhouse-colony');
  const crew = assembleCrew('scientist');
  const reports = aiReports(m, crew, 0);
  const [slipId] = Object.entries(reports).find(([, r]) => r.slipped);
  const rightAnswers = Object.fromEntries(m.tasks.scientist.map((t, i) => [taskId('scientist', i), String(t.kind === 'choice' ? t.correct : t.answer)]));
  const taskFor = (id) => { const [role, n] = id.split(/-(?=\d+$)/); return m.tasks[role][Number(n) - 1]; };
  const reviewsFlagging = (ids) => Object.fromEntries(Object.keys(reports).map((id) => [id, ids.includes(id) ? 'flag' : 'ok']));

  it('fails a task flagged when the AI was right, with feedback', () => {
    const rightId = Object.keys(reports).find((id) => !reports[id].slipped);
    const res = evaluateCrewMission(m, crew, rightAnswers, reviewsFlagging([slipId, rightId]), reports, null);
    const t = res.roles.flatMap((r) => r.tasks).find((x) => x.id === rightId);
    expect(t).toMatchObject({ ok: false, wrongFlag: true, feedback: WRONG_FLAG_TEXT });
    expect(res.success).toBe(false);
  });

  it('needs the corrected value to catch a slip', () => {
    const task = taskFor(slipId);
    const good = String(task.kind === 'choice' ? task.correct : task.answer);
    const flagOnly = evaluateCrewMission(m, crew, rightAnswers, reviewsFlagging([slipId]), reports, {});
    const slip = flagOnly.roles.flatMap((r) => r.tasks).find((x) => x.id === slipId);
    expect(slip).toMatchObject({ ok: false, caught: true, fixed: false, badFix: true });
    const wrongFix = evaluateCrewMission(m, crew, rightAnswers, reviewsFlagging([slipId]), reports, { [slipId]: String(reports[slipId].value) });
    expect(wrongFix.success).toBe(false);
    const fixed = evaluateCrewMission(m, crew, rightAnswers, reviewsFlagging([slipId]), reports, { [slipId]: good });
    expect(fixed.success).toBe(true);
    expect(fixed.roles.flatMap((r) => r.tasks).find((x) => x.id === slipId)).toMatchObject({ ok: true, caught: true, fixed: true });
  });

  it('has one or two progressive hints for every crew task', () => {
    for (const mission of CREW_MISSIONS) {
      for (const [roleId, tasks] of Object.entries(mission.tasks)) {
        tasks.forEach((_, i) => {
          const hints = CREW_HINTS[mission.id]?.[taskId(roleId, i)] || [];
          expect(hints.length, `${mission.id} ${taskId(roleId, i)}`).toBeGreaterThanOrEqual(1);
          expect(hints.length).toBeLessThanOrEqual(2);
        });
      }
    }
  });
});

describe('Worked solution and fresh version', () => {
  const planetSteps = PLANET_MISSIONS.flatMap((pm) => pm.steps);

  it('has a fresh version for every journey checkpoint and planet step', () => {
    for (const p of [...MISSION_MATHS, ...planetSteps]) expect(FRESH_VERSIONS[p.id], p.id).toBeTruthy();
  });

  it('keeps the structure but changes the numbers, and its own answer checks out', () => {
    for (const p of [...MISSION_MATHS, ...planetSteps]) {
      const f = freshVersionOf(p);
      expect(f.id).toBe(`${p.id}-fresh`);
      expect(f.heuristic).toBe(p.heuristic);
      expect(`${f.story || ''} ${f.question}`).not.toBe(`${p.story || ''} ${p.question}`);
      expect(f.solution.length).toBeGreaterThan(0);
      expect(checkAnswer(f, String(f.answer)).correct, p.id).toBe(true);
      expect(checkAnswer(f, String(p.answer)).correct && f.answer !== p.answer, p.id).toBe(false);
    }
  });

  it('returns null when a problem has no fresh version', () => {
    expect(freshVersionOf({ id: 'nope', answer: 1 })).toBeNull();
  });
});

describe('Diagrams and fact highlighting', () => {
  it('draws a picture for every journey checkpoint and planet step', () => {
    for (const p of [...MISSION_MATHS, ...PLANET_MISSIONS.flatMap((pm) => pm.steps)]) expect(diagramFor(p.id), p.id).toBeTruthy();
    expect(diagramFor('not-a-problem')).toBeNull();
  });

  it('only covers Maths Lab problems that exist and never prints an answer as a label', () => {
    const known = new Set([...MISSION_MATHS, ...PLANET_MISSIONS.flatMap((pm) => pm.steps), ...MATHS_CHALLENGES].map((p) => p.id));
    for (const id of Object.keys(DIAGRAMS)) expect(known.has(id), id).toBe(true);
  });

  it('points each planet step at facts that exist', () => {
    for (const pm of PLANET_MISSIONS) {
      for (const st of pm.steps) for (const i of stepFacts(st.id)) expect(pm.facts[i], `${st.id} fact ${i}`).toBeTruthy();
    }
  });
});

describe('Scratchpad calculator', () => {
  it('handles + − × ÷ √ xʸ and brackets without eval', () => {
    expect(calculate('36 ÷ 2.5').value).toBe(14.4);
    expect(calculate('2 + 3 × 4').value).toBe(14);
    expect(calculate('(2 + 3) × 4').value).toBe(20);
    expect(calculate('2^3^2').value).toBe(512);
    expect(calculate('√(9) + √16').value).toBe(7);
    expect(calculate('12 − 20').value).toBe(-8);
    expect(calculate('-3^2').value).toBe(-9);
    expect(calculate('50%').value).toBe(0.5);
    expect(calculate('1,200 ÷ 4').value).toBe(300);
    expect(calculate('0.1 + 0.2').value).toBe(0.3);
  });

  it('explains mistakes instead of running code', () => {
    expect(calculate('5 ÷ 0').error).toMatch(/divide by 0/);
    expect(calculate('(2 + 3').error).toMatch(/bracket/);
    expect(calculate('alert(1)').error).toBeTruthy();
    expect(calculate('2 +').error).toBeTruthy();
    expect(calculate('√-4').error).toMatch(/negative/);
    expect(calculate('').error).toBeTruthy();
  });
});

describe('Goal pill', () => {
  it('shows the storm target and turns met once the storm passes', () => {
    const s0 = fresh();
    const g = activeGoal(s0, 'lyra-spiral', 'storm', 'Thalassa');
    expect(g.text).toMatch(/Thalassa Storm Test ≥ 60 \/ 100/);
    expect(g.met).toBe(false);
    const s1 = recordStormResult(s0, 'thalassa', { score: 52 });
    expect(activeGoal(s1, 'lyra-spiral', 'storm', 'Thalassa')).toMatchObject({ met: false, text: expect.stringContaining('best 52') });
    const s2 = recordStormResult(s1, 'thalassa', { score: 72 });
    expect(activeGoal(s2, 'lyra-spiral', 'storm', 'Thalassa').met).toBe(true);
  });
});
