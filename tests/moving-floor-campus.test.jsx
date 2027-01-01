// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CAMPUS_HINTS, CAMPUS_IDS, CAMPUS_STAGES, CODE_LINES, IDEAS, PANEL_QUESTIONS, PARTS_LIST, PART_QUESTIONS, ROLES, DEMO, STORY, tileSteps } from '../src/features/pbl/programs/movingFloor/campusContent.js';
import { campusDone, campusSummary, carriedIn, cleanCampus, improvement, jobSteps, placeTotals, ruleResults, simReadings, specCheck, stagesDone, workingPrototype } from '../src/features/pbl/programs/movingFloor/campusWork.js';
import { programProgress, hydrateProgress, setTool, newProgress } from '../src/features/pbl/programs/progress.js';
import { getAllPrograms } from '../src/features/pbl/programs/catalog.js';
import { programView } from '../src/features/pbl/programs/movingFloor/programView.js';
import { resolveInteractiveStagePack } from '../src/features/pbl/programs/ecocoolInteractive.js';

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
  first: { real: ['2', '2.1', '2.2'] }, change: 'rail', guess: 'up', again: { real: ['2.3', '2.4', '2.5'] }, check: { travel: '4.5', led: '25' },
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
    expect(programView(program, true).phases).toBe(program.phases);
    const other = getAllPrograms().find((p) => p.id !== program.id);
    expect(programView(other)).toBe(other);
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
  it('puts the code in order', () => {
    render(<Page stageId="prototype" start={{ screens: { prototype: 'code' } }} />);
    expect(box.textContent).toMatch(/Not in order yet/);
    for (const [line, times] of [['Start with', 2], ['If the foil', 2]]) for (let i = 0; i < times; i += 1) click(button(new RegExp(`^Move up: ${line}`)));
    expect(box.textContent).toMatch(/Right order/);
  });
});
