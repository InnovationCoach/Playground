// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, box;
const render = (el) => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box); act(() => root.render(el)); };
const cleanup = () => { if (root) act(() => root.unmount()); box?.remove(); root = null; };
const button = (words) => [...box.querySelectorAll('button')].find((b) => words.test((b.getAttribute('aria-label') || b.textContent).trim()));
const click = (el) => act(() => { el.click(); });
const field = (words) => { const l = [...box.querySelectorAll('label')].find((x) => words.test(x.textContent)); return l.querySelector('input,textarea'); };
const type = (el, value) => act(() => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value); el.dispatchEvent(new Event('input', { bubbles: true })); });
const shows = (words) => words.test(box.textContent);

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../src/services/api/apiClient.js', () => ({ apiRequest: api }));
const { MovingFloorLesson } = await import('../src/features/pbl/programs/movingFloor/MovingFloorLesson.jsx');
const { LAB_STEPS, QUESTIONS, HINTS } = await import('../src/features/pbl/programs/movingFloor/content.js');
const { checkExplanation, getHint, needsAdult, readFeedback, rubric, withoutPersonalData } = await import('../src/features/pbl/programs/movingFloor/coach.js');
const { cleanWork, doneMap, summary } = await import('../src/features/pbl/programs/movingFloor/work.js');
const { STARTERS } = await import('../src/features/pbl/programs/movingFloor/content.js');

const tests = ['induction', 'piezo', 'thermal'].map((method) => ({ method, massKg: 50, travelMm: 5, steps: 10 }));
const answer = { claim: 'The best method for our floor is the magnet and coil.', evidence: 'In our tests, it stored 2.45 mJ.', reason: 'This works because the motor spins and the magnet moves near the coil.' };
const saved = {};
function Page({ start, ...props }) {
  const [work, setWork] = useState(start);
  saved.now = work;
  return <MovingFloorLesson tools={{ data: () => work, save: (id, d) => { saved.id = id; setWork(d); } }} {...props} />;
}
afterEach(() => { cleanup(); api.mockReset(); });

describe('the lesson content', () => {
  it('keeps every build instruction to 15 words, with something to see and a fix', () => {
    for (const s of LAB_STEPS) {
      expect(s.do.split(/\s+/).length, s.id).toBeLessThanOrEqual(15);
      expect(s.see && s.fix).toBeTruthy();
    }
  });
  it('gives each wrong answer its own feedback and moves the right answer around', () => {
    const at = Object.values(QUESTIONS).map((q) => { expect(new Set(q.options.map((o) => o.why)).size).toBe(3); expect(q.options.filter((o) => o.right)).toHaveLength(1); return q.options.findIndex((o) => o.right); });
    expect(new Set(at).size).toBe(3);
  });
  it('has three prepared hints for every screen', () => { for (const h of Object.values(HINTS)) expect(h).toHaveLength(3); });
});

describe('working through the screens', () => {
  it('saves a prediction, can undo it, and nudges before leaving unfinished work', () => {
    render(<Page />);
    expect(shows(/How can a floor that moves when we step on it make electricity\?/)).toBe(true);
    click(button(/^Next/));
    expect(shows(/choose one method and one reason/)).toBe(true);
    click(button(/^Crystal disc/));
    expect(saved).toMatchObject({ id: 'moving-floor', now: { predict: { method: 'piezo' } } });
    click(button(/Undo/));
    expect(saved.now.predict.method).toBe(null);
    click(button(/^Magnet and coil/));
    click(button(/movement can spin something/));
    click(button(/^Next/));
    expect(saved.now.screen).toBe('see');
    expect(shows(/Why do you think so/)).toBe(false); // the old screen must go away
  });

  it('runs a test, then accepts only the learner\'s own numbers in the table', async () => {
    render(<Page start={{ screen: 'test', tests: tests.slice(1) }} />);
    click(button(/^Run test/));
    await act(() => new Promise((r) => setTimeout(r, 1000)));
    expect(saved.now.tests).toHaveLength(3);
    expect(shows(/Fair test done/)).toBe(true);
    click(button(/Compare$/));
    const cell = () => field(/^Magnet and coil, energy stored/);
    type(cell(), '9');
    expect(shows(/Look at your test again/)).toBe(true);
    type(cell(), '2.45');
    expect(shows(/Look at your test again/)).toBe(false);
    expect(doneMap(cleanWork(saved.now)).compare).toBe(false);
  });

  it('tests each method on its own picture', () => {
    render(<Page start={{ screen: 'test' }} />);
    const picture = () => box.querySelector('.mf-work [role=img]').getAttribute('aria-label');
    expect(picture()).toMatch(/gear and a small motor/);
    click(button(/^Crystal disc/)); expect(picture()).toMatch(/crystal disc/);
    click(button(/^Hot and cold sides/)); expect(picture()).toMatch(/one side at 30 degrees and the other at 30/);
  });

  it('draws the LED unplugged while the steps are counted, and keeps the other wires', () => {
    for (const mode of ['sim', 'real']) {
      const done = LAB_STEPS.slice(0, 6).map((s) => s.id);
      render(<Page start={{ screen: 'build', lab: { mode, simRuns: mode === 'real' ? [10, 20, 50] : [], simDone: done, realDone: done } }} />);
      if (mode === 'real') click(field(/My coach is with me/));
      expect(shows(/Unplug the LED/)).toBe(true);
      const ghosts = [...box.querySelectorAll('.mf-scene .is-ghost')];
      expect(ghosts.some((g) => g.querySelector('.mf-led'))).toBe(true);
      expect(box.querySelectorAll('.mf-scene .mf-part:not(.is-ghost) .mf-wire')).toHaveLength(2);
      cleanup();
    }
  });

  it('opens the real build only after the practice, and refuses an unsafe voltage', () => {
    render(<Page start={{ screen: 'build' }} />);
    expect(button(/^2\. Build it for real/).disabled).toBe(true);
    cleanup();
    render(<Page start={{ screen: 'build', lab: { mode: 'real', simRuns: [10, 20, 50], realDone: LAB_STEPS.slice(0, 7).map((s) => s.id) } }} />);
    expect(shows(/Write the voltage after/)).toBe(false);
    click(field(/My coach is with me/));
    type(field(/^Measured volts after 10 steps/), '14');
    expect(box.querySelector('[role=alert]').textContent).toMatch(/Stop\. 12 V or more/);
    expect(button(/My results are ready/).disabled).toBe(true);
  });

  it('opens the introduction video first, and folds it away on later screens', () => {
    const videos = [{ id: 'v', title: 'Footsteps', url: 'https://youtu.be/vnAwsEUOUxw' }];
    render(<Page videos={videos} />);
    expect(box.querySelector('#mc-stage-videos').open).toBe(true);
    expect(box.querySelector('iframe').src).toMatch(/youtube-nocookie\.com\/embed\/vnAwsEUOUxw/);
    click(button(/Explain$/));
    expect(box.querySelector('#mc-stage-videos').open).toBe(false);
  });

  it('marks stage 1 as finished only when every part is done', () => {
    const table = { induction: { in: '24.5', out: '2.45' }, piezo: { in: '24.5', out: '0.245' }, thermal: { in: '24.5', out: '0' } };
    const start = { screen: 'explain', predict: { method: 'induction', reason: 'moves' }, seen: ['induction', 'piezo', 'thermal'], tests, table, explain: answer };
    render(<Page start={start} />);
    click(button(/Save$/));
    expect(saved.now.stagesDone).toEqual([]);
    cleanup();
    render(<Page start={{ ...start, lab: { simRuns: [10, 20, 50] } }} />);
    click(button(/Save$/));
    expect(saved.now.stagesDone).toEqual(['explore']);
  });

  it('survives broken saved data', () => {
    render(<Page start={{ screen: 'moon', tests: 'x', table: 4, lab: null, explain: { claim: 7 } }} />);
    expect(shows(/Which method will work best\?/)).toBe(true);
  });
});

describe('the AI coach', () => {
  const ask = (request, extra) => checkExplanation({ answer: { ...answer, ...extra }, readings: 'induction 2.45 mJ', starters: STARTERS, displayName: 'Tom Lee', request });

  it('sends no name, email or account', async () => {
    const request = vi.fn(async () => ({ reply: '{"strength":"Clear number.","next":"What moves?","ready":true}' }));
    const r = await ask(request, { claim: 'Tom Lee (tom@school.edu, 081 234 5678) says the motor is best' });
    const sent = JSON.stringify(request.mock.calls);
    expect(sent).not.toMatch(/Tom|Lee|school\.edu|234/);
    expect(request.mock.calls[0][1]).toBe('/api/tutor');
    const notes = request.mock.calls[0][2].body.activityContext;
    expect(notes.length).toBeLessThanOrEqual(800);
    expect(notes).toMatch(/"ready":true or false/);
    expect(r).toEqual({ strength: 'Clear number.', next: 'What moves?', ready: true, source: 'ai' });
  });
  it('cannot mark unfinished work as ready', async () => {
    const yes = async () => ({ reply: '{"strength":"a","next":"b","ready":true}' });
    expect((await ask(yes, { evidence: 'In our tests, it was good' })).ready).toBe(false);
  });
  it('falls back to SPARK\'s own check when the service fails or talks nonsense', async () => {
    for (const request of [async () => { throw new Error('down'); }, async () => ({ reply: 'hello' }), async () => ({})]) {
      expect(await ask(request)).toMatchObject({ source: 'spark', ready: true });
    }
  });
  it('shows a safeguarding reply word for word', async () => {
    const request = async () => ({ reply: 'Please tell a trusted adult now.', blocked: true, intent: 'safeguarding' });
    expect(await ask(request)).toMatchObject({ message: 'Please tell a trusted adult now.', source: 'safety' });
    expect(await getHint({ screen: 'test', level: 0, answer: 'x', request })).toEqual({ text: 'Please tell a trusted adult now.', source: 'safety' });
  });
  it('gives a question, a clue, then our own worked example without the service', async () => {
    const down = vi.fn(async () => { throw new Error('down'); });
    for (const level of [0, 1, 2]) expect((await getHint({ screen: 'test', level, request: down })).text).toBe(HINTS.test[level]);
    expect(down).toHaveBeenCalledTimes(2);
  });
  it('stops wiring and heat questions before they reach the AI', () => {
    expect(needsAdult('the diode is very hot', 'build')).toBe(true);
    expect(needsAdult('which side is hot?', 'see')).toBe(false);
    expect(needsAdult('there is smoke', 'see')).toBe(true);
  });
  it('reads labelled lines too, and never rates an empty answer as ready', () => {
    expect(readFeedback('Strength: good\nNext step: add a unit\nReady: no')).toEqual({ strength: 'good', next: 'add a unit', ready: false });
    expect(rubric({}, STARTERS).ready).toBe(false);
    expect(rubric({ claim: STARTERS.claim.start, evidence: '5', reason: 'yes' }, STARTERS).ready).toBe(false);
  });
  it('tells the learner to write something before checking', () => {
    render(<Page start={{ screen: 'explain' }} />);
    click(button(/Check my explanation/));
    expect(shows(/Write something first/)).toBe(true);
    expect(api).not.toHaveBeenCalled();
  });
});

it('labels every number in the saved work as simulated or measured', () => {
  const text = summary(cleanWork({ predict: { method: 'piezo', reason: 'press' }, tests, table: { induction: { in: '24.5', out: '2.45' } }, explain: answer, lab: { simRuns: [10], real: { 10: '2.1' } } }));
  expect(text).toMatch(/results \(simulated\)/); expect(text).toMatch(/Real floor \(measured\): 10 steps = 2\.1 V/); expect(text).toMatch(/Practice floor \(simulated\)/);
  expect(text.length).toBeLessThan(1800);
});
