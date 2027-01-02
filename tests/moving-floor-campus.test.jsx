// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CAMPUS_HINTS, CAMPUS_IDS, CAMPUS_STAGES, CODE_LINES, IDEAS, PANEL_QUESTIONS, PARTS_LIST, PART_QUESTIONS, ROLES, DEMO, STORY, tileSteps } from '../src/features/pbl/programs/movingFloor/campusContent.js';
import { campusDone, campusSummary, carriedIn, cleanCampus, improvement, storyFacts, jobSteps, placeTotals, ruleResults, simReadings, specCheck, stagesDone, workingPrototype } from '../src/features/pbl/programs/movingFloor/campusWork.js';
import { programProgress, hydrateProgress, setTool, newProgress } from '../src/features/pbl/programs/progress.js';
import { getAllPrograms } from '../src/features/pbl/programs/catalog.js';
import { COACH_SESSIONS } from '../src/features/pbl/programs/movingFloor/coachGuide.js';
import { STAGE_WORDS } from '../src/features/pbl/programs/movingFloor/frontWords.js';
import { BADGE_WORDS } from '../src/features/pbl/programs/movingFloor/badges.js';
import { BADGES, earnedBadges } from '../src/features/pbl/programs/tools/kineticEnergy.js';
import { KINETIC_GAMIFICATION_BADGES } from '../prototypes/DonPBL/kineticEnergyProgram.ts';
import { programView } from '../src/features/pbl/programs/movingFloor/programView.js';
import { resolveInteractiveStagePack, stageVideos } from '../src/features/pbl/programs/ecocoolInteractive.js';

vi.mock('../src/services/api/apiClient.js', () => ({ apiRequest: vi.fn().mockRejectedValue(new Error('off')) }));
const { CampusStage } = await import('../src/features/pbl/programs/movingFloor/CampusStage.jsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, box, saved;
function Page({ stageId, start, ...rest }) { const [d, setD] = useState(start); saved = d; return <CampusStage stageId={stageId} tools={{ data: (id) => (id === 'campus-floor' ? d : undefined), save: (_, v) => setD(v) }} {...rest} />; }
const render = (el) => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box); act(() => root.render(el)); };
const button = (re) => [...box.querySelectorAll('button')].find((b) => re.test((b.getAttribute('aria-label') || b.textContent).trim()));
const click = (el) => act(() => { el.click(); });
const type = (el, v) => act(() => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); });
const box1 = (re) => [...box.querySelectorAll('label')].find((l) => re.test(l.textContent)).querySelector('input');
afterEach(() => { if (root) act(() => root.unmount()); box?.remove(); root = null; });

const rightOf = (qs) => Object.fromEntries(Object.entries(qs).map(([k, q]) => [k, q.options.findIndex((o) => o.right)]));
const full = (patch = {}) => cleanCampus({
  people: [{ who: 'Student', need: 'less waiting' }, { who: 'Cleaner', need: 'easy to clean' }, { who: 'Wheelchair user', need: 'space to pass' }],
  places: [{ name: 'Canteen door', counts: { morning: '50', lunch: '150' } }, { name: 'Main stairs', counts: { morning: '200', lunch: '100' } }, { name: 'Library door', counts: { lunch: '20', home: '30' } }],
  campus: { now: '500', next: '1000', busy: '60' }, place: 'p1', safe: { p1: { flat: true, dry: true, round: true } }, placeWhy: 'We chose this place because it is busy and flat',
  job: 'flash', parts: rightOf(PART_QUESTIONS), spec: { problem: 'People at the canteen door need to see energy', travel: '5', kg: '100', steps: '30' },
  tried: Object.keys(IDEAS), sketches: [{ idea: 'gear', how: 'the bar turns the gear', drawn: true, score: { move: 3, safe: 3, easy: 2, cheap: 2 } }, { idea: 'lever', how: 'the long side moves', drawn: true, score: { move: 3, safe: 2, easy: 1, cheap: 3 } }], pick: 0,
  have: Object.fromEntries(PARTS_LIST.map((p) => [p.id, 'have'])), roles: ROLES.map((r) => r.id),
  tile: { realDone: tileSteps('gear', 5).map((s) => s.id) }, code: CODE_LINES.map((c) => c.id), count: { real: '19' },
  first: { real: ['2', '2.1', '2.2'] }, change: 'rail', guess: 'up', again: { real: ['2.3', '2.4', '2.5'] }, check: { travel: '4.5', led: '25', kg: '100', around: true },
  story: Object.fromEntries(STORY.map((s) => [s.id, `${s.start}our own words`])), demo: DEMO.map((d) => d.id), panel: rightOf(PANEL_QUESTIONS), talkSecs: 170, ...patch
});

describe('one connected project', () => {
  const program = getAllPrograms().find((p) => p.id === 'kinetic-smart-energy-2026');
  it('names the seven stages once each, in order', () => {
    expect(program.phases.map((ph) => resolveInteractiveStagePack(program, ph).challenge.name)).toEqual(['Discover', 'Empathize', 'Define', 'Ideate', 'Prototype', 'Test', 'Pitch']);
    expect(program.phases.slice(1).map((ph) => ph.id)).toEqual(CAMPUS_IDS);
  });
  it('tells learners one story on every program page, and leaves the source and other programs alone', () => {
    const view = programView(program);
    expect(view.phases.filter((ph) => /empathi[sz]e/i.test(ph.title))).toHaveLength(1);
    expect(JSON.stringify([view.phases.map((ph) => [ph.title, ph.goal, ph.tasks]), view.materialsAndKit, view.description])).not.toMatch(/ESP32|Arduino|INA219|Peltier/);
    expect(view.phases.map((ph) => [ph.id, ph.sessions])).toEqual(program.phases.map((ph) => [ph.id, ph.sessions]));
    const other = getAllPrograms().find((p) => p.id !== program.id);
    expect(programView(other)).toBe(other);
  });
  it('gives coaches the same seven stages, 24 numbered sessions and no old hardware', () => {
    const coach = programView(program, true);
    expect(coach.phases.filter((ph) => /empathi[sz]e/i.test(ph.title))).toHaveLength(1);
    expect(coach.sessions.map((x) => x.sessionNumber)).toEqual(program.sessions.map((x) => x.sessionNumber));
    expect(coach.sessions.map((x) => [x.phaseId, x.sessionNumber])).toEqual(Object.entries(COACH_SESSIONS).map(([n, x]) => [x.stage, Number(n)]));
    for (const x of coach.sessions) {
      expect([45, 90]).toContain(x.durationMin);
      expect(x.evidenceToCollect.targetCompetencies).toEqual(program.sessions.find((y) => y.sessionNumber === x.sessionNumber).evidenceToCollect.targetCompetencies);
    }
    const shown = JSON.stringify([coach.subtitle, coach.drivingQuestion, coach.realProblem, coach.teacherGuidance, coach.materialsAndKit, coach.assumptions, coach.measurableImpactCriteria, coach.phases, coach.sessions, BADGES]);
    expect(shown).not.toMatch(/ESP32|Arduino|INA219|Peltier|OLED|KiCad|Activity \d|Phase \d/);
    for (const id of Object.keys(CAMPUS_STAGES)) expect(STAGE_WORDS[id]).toEqual({ name: CAMPUS_STAGES[id].name, title: CAMPUS_STAGES[id].title, goal: CAMPUS_STAGES[id].goal });
  });
  it('never replaces what a coach wrote', () => {
    const mine = JSON.parse(JSON.stringify(program));
    Object.assign(mine.phases[2], { title: 'My own stage', goal: 'My own goal', tasks: ['My task'] });
    Object.assign(mine.phases[2].sessions[0], { title: 'My own session', teacherTips: 'My tip' });
    const view = programView(mine, true);
    expect(view.phases[2]).toMatchObject({ title: 'My own stage', goal: 'My own goal', tasks: ['My task'] });
    expect(view.phases[2].sessions[0]).toMatchObject({ title: 'My own session', teacherTips: 'My tip', activities: mine.phases[2].sessions[0].activities });
    expect(view.phases[2].sessions[1].title).toBe(COACH_SESSIONS[6].title);
  });
  it('names the stage, not the old session, as the next thing to do', () => {
    const start = { sessions: {}, tools: {} };
    expect(programProgress(start, program).next).toMatchObject({ sessionNumber: 1, title: 'Discover: Can our floor power a small light?' });
  });
  it('shows each example video in its own stage, with a question or warning', () => {
    const stagesWith = (id) => program.phases.filter((ph) => stageVideos(program, ph).some((v) => v.url.includes(id))).map((ph) => ph.id);
    expect(stagesWith('ukAteH8uAL4')).toEqual(['ideate']);
    expect(stagesWith('YZ4OBxyyqOg')).toEqual(['prototype']);
    const words = (id) => stageVideos(program, program.phases.find((ph) => ph.id === id))[0].description;
    expect(words('ideate')).toMatch(/Where does the energy really come from/);
    expect(words('prototype')).toMatch(/Do not copy those parts/);
  });
  it('keeps every badge id and its points', () => {
    expect(BADGES.map((b) => [b.id, b.xpAward])).toEqual(KINETIC_GAMIFICATION_BADGES.map((b) => [b.id, b.xpAward]));
    expect(BADGES.every((b) => BADGE_WORDS[b.id])).toBe(true);
    expect(earnedBadges({ badges: ['badge-human-watt'] })).toEqual(['badge-human-watt']);
  });
  it('has hints for every screen, short build steps, and right answers in different places', () => {
    for (const s of Object.values(CAMPUS_STAGES)) for (const x of s.screens) if (x.id !== 'save') { expect(CAMPUS_HINTS[x.id], x.id).toHaveLength(3); expect(s.left[x.id], x.id).toBeTruthy(); }
    for (const idea of Object.keys(IDEAS)) for (const s of tileSteps(idea, 5)) { expect(s.do.split(/\s+/).length, s.do).toBeLessThanOrEqual(15); expect(s.see && s.fix).toBeTruthy(); }
    for (const qs of [PART_QUESTIONS, PANEL_QUESTIONS]) expect(new Set(Object.values(rightOf(qs))).size).toBe(3);
  });
  it('carries each stage into the next, and shows what is missing', () => {
    for (const id of CAMPUS_IDS) {
      expect(carriedIn(full(), id, 'magnet').filter((f) => !f.value), id).toEqual([]);
      const from = Math.max(...carriedIn(full(), id, 'magnet').map((f) => f.from));
      expect(from, id).toBe(CAMPUS_STAGES[id].no - 1);
    }
    expect(carriedIn(cleanCampus({}), 'define', null).every((f) => f.value === null)).toBe(true);
  });
  it('completes all stages only with the real floor', () => {
    expect(stagesDone(full())).toEqual(CAMPUS_IDS);
    expect(workingPrototype(full())).toBe(true);
    const practice = full({ tile: { simDone: tileSteps('gear', 5).map((s) => s.id) }, count: { sim: true }, first: { sim: true }, again: { sim: true }, check: {} });
    expect(stagesDone(practice)).toEqual(['empathise', 'define', 'ideate', 'share']);
    expect(workingPrototype(practice)).toBe(false);
    expect(campusSummary(practice, 'prototype')).toMatch(/simulated/);
    expect(campusSummary(practice, 'share')).toMatch(/Working prototype: not yet/);
  });
  it('counts finished stages in the learner\'s progress and keeps old work', () => {
    let p = { ...newProgress(program.id), sessions: { 24: { done: true, steps: [0], submissions: {} } } };
    const before = programProgress(p, program).done;
    p = setTool(p, 'campus-floor', { ...full(), stagesDone: ['empathise'] });
    const s = programProgress(hydrateProgress(p, program), program);
    expect(s.byPhase.empathise.complete).toBe(true);
    expect(s.byPhase.define.complete).toBe(false);
    expect(s.done).toBe(before + program.phases[1].sessions.length);
    expect(JSON.stringify(full()).length).toBeLessThan(12000);
  });
});

describe('the sums', () => {
  it('turns counts into steps for the new campus', () => {
    const [canteen] = placeTotals(full()); // (50 + 150) / 2 / 5 = 20 a minute, 60 minutes, twice as many students
    expect(canteen).toMatchObject({ perMin: 20, perDay: 2400 });
  });
  it('allows an LED but not a phone or a room, and never asks for an impossible rule', () => {
    expect(jobSteps('flash')).toMatchObject({ steps: 15, possible: true });
    expect(jobSteps('glow').possible).toBe(true);
    for (const j of ['phone', 'room']) expect(jobSteps(j)).toMatchObject({ possible: false });
    expect(jobSteps('phone').steps).toBeGreaterThan(1e8);
    expect(specCheck(full({ spec: { travel: '8', kg: '30', steps: '3' } }))).toMatchObject({ travel: false, kg: false, steps: false });
  });
  it('compares like with like, and refuses unsafe readings', () => {
    expect(improvement(full())).toMatchObject({ from: 'measured', word: 'higher' });
    expect(improvement(full({ again: { sim: true } }))).toBe(null);
    const unsafe = full({ again: { real: ['2', '14', '2'] } });
    expect(campusDone(unsafe).test.again).toBe(false);
    expect(ruleResults(unsafe).find((r) => r.id === 'volts').ok).toBe(false);
    for (const change of ['gear', 'rail', 'spring', 'wires']) for (const v of simReadings(full({ change }), true)) expect(v).toBeLessThanOrEqual(5.1);
  });
  it('shows a difference that matches the two voltages on the screen', () => {
    const b = improvement(full({ first: { real: ['3.13', '3.13', '3.131'] }, again: { real: ['3.57', '3.57', '3.569'] } }));
    expect(b.gap).toBe('0.44');
    for (const change of ['gear', 'rail', 'spring', 'wires']) {
      const x = improvement(full({ change, first: { sim: true }, again: { sim: true } }));
      expect(Number(x.gap)).toBeCloseTo(Number(x.after.toPrecision(3)) - Number(x.before.toPrecision(3)), 6);
    }
  });
  it('lists every rule from stage 3 when saving, carrying on and checking', () => {
    const w = full();
    expect(ruleResults(w).map((r) => r.id)).toEqual(['travel', 'kg', 'volts', 'led', 'count', 'around']);
    for (const text of [campusSummary(w, 'define'), campusSummary(w, 'test'), carriedIn(w, 'test', null).find((f) => f.id === 'rules').value]) for (const rule of [/5 mm or less/, /holds 100 kg/, /below 12 V/, /LED lights within 30 steps/, /people can go around/i]) expect(text).toMatch(rule);
    expect(storyFacts(w).honest).toBe('We met 6 of 6 rules');
  });
  it('asks for the coach\'s two checks, and for the weight again when the rule gets heavier', () => {
    const unchecked = full({ check: { travel: '4.5', led: '25', kg: '', around: false } });
    expect(campusDone(unchecked).test.rules).toBe(false);
    expect(storyFacts(unchecked).honest).toBe('We met 4 of 6 rules. Not checked yet: 2');
    expect(ruleResults(full({ spec: { ...full().spec, kg: '150' } })).find((r) => r.id === 'kg')).toMatchObject({ got: null, ok: false });
  });
  it('keeps stage 6 finished for a learner who finished it before those checks existed', () => {
    const { older: _o, kg: _k, around: _a, ...before } = full().check;
    const old = cleanCampus({ ...full(), check: before, stagesDone: ['test'] });
    expect(stagesDone(old)).toContain('test');
    expect(stagesDone(cleanCampus(JSON.parse(JSON.stringify({ ...old, stagesDone: stagesDone(old) }))))).toContain('test');
    expect(stagesDone(cleanCampus({ ...full(), check: before }))).not.toContain('test');
    expect(storyFacts(old).honest).toMatch(/Not checked yet: 2/);
  });
  it('never says the prototype proves something before it does', () => {
    expect(JSON.stringify(PANEL_QUESTIONS)).not.toMatch(/prototype proves/);
    expect(carriedIn(full({ first: { sim: true }, again: { sim: true } }), 'share', null).find((f) => f.id === 'result')).toMatchObject({ label: 'Our test results', value: expect.stringMatching(/simulated/) });
  });
  it('survives broken saved data', () => { for (const bad of [null, 'x', { people: 3, places: [null], sketches: 'a', code: ['add', 'add'], talkSecs: -4, pick: 9 }]) expect(stagesDone(cleanCampus(bad))).toEqual([]); });
});

describe('the screens', () => {
  it('opens every screen of every stage, empty and finished', () => {
    for (const id of CAMPUS_IDS) for (const s of CAMPUS_STAGES[id].screens) for (const d of [undefined, full()]) {
      render(<Page stageId={id} start={{ ...d, screens: { [id]: s.id } }} />);
      expect(box.querySelector('.gs-title').textContent).toBe(s.title);
      act(() => root.unmount()); root = null; box.remove();
    }
  });
  it('sends the learner back to the stage that is missing', () => {
    const onStage = vi.fn();
    render(<Page stageId="define" onStage={onStage} />);
    click(button(/Go to stage 2/));
    expect(onStage).toHaveBeenCalledWith(2);
  });
  it('refuses an unsafe place, and keeps each stage on its own screen', () => {
    render(<Page stageId="empathise" start={full({ place: null, safe: {}, screens: { empathise: 'place' } })} />);
    click(button(/Main stairs/)); click(button(/^No$/));
    expect(box.textContent).toMatch(/can make people fall/);
    expect(saved.screens).toMatchObject({ empathise: 'place', define: 'power' });
    expect(saved.stagesDone).not.toContain('empathise');
  });
  it('asks for the coach before any real reading, and stops a dangerous one', () => {
    render(<Page stageId="test" start={full({ first: {} })} />);
    expect(box.textContent).not.toMatch(/Test 1, after/);
    click(box.querySelector('.mf-check input'));
    type(box1(/Test 1, after/), '14');
    expect(box.querySelector('[role=alert]').textContent).toMatch(/Stop\./);
  });
  it('lets the coach\'s checks be ticked, and never asks the learner to test the weight', () => {
    render(<Page stageId="test" start={full({ check: { travel: '4.5', led: '25' }, screens: { test: 'rules' } })} />);
    click(box.querySelector('.mf-check input'));
    expect(box.textContent).toMatch(/Do not test the weight yourselves/);
    expect([...box.querySelectorAll('.mf-rules li')].filter((li) => /To check/.test(li.textContent))).toHaveLength(2);
    click(box1(/holds 100 kg/)); click(box1(/people can go around/));
    expect(saved.check).toMatchObject({ kg: '100', around: true });
    expect(saved.stagesDone).toContain('test');
  });
  it('puts the code in order', () => {
    render(<Page stageId="prototype" start={{ screens: { prototype: 'code' } }} />);
    expect(box.textContent).toMatch(/Not in order yet/);
    for (const [line, times] of [['Start with', 2], ['If the foil', 2]]) for (let i = 0; i < times; i += 1) click(button(new RegExp(`^Move up: ${line}`)));
    expect(box.textContent).toMatch(/Right order/);
  });
});
