// @vitest-environment jsdom
/** Project Arachne, one step at a time: the balance sums, the lab by keyboard, and the guided stage. */
import { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()), query: () => ({}), where: () => ({}), collection: () => ({}), doc: () => ({}),
  getDoc: async () => ({ exists: () => false }), getDocs: async () => ({ forEach() {}, docs: [] })
}));

import { CHALLENGES, LEGS, moveTo, newStance, stability, trialRecord, verdict } from '../src/features/activities/balance/balanceModel.js';
import { BalanceLab } from '../src/features/activities/balance/BalanceLab.jsx';
import { programById } from '../src/features/pbl/programs/catalog.js';
import { ProgramDetail } from '../src/features/pbl/programs/ProgramDetail.jsx';
import { resolveInteractiveStagePack } from '../src/features/pbl/programs/ecocoolInteractive.js';
import { GUIDED_PICTURES } from '../src/features/pbl/programs/guidedPictures.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { localStorage.clear(); window.scrollTo = () => {}; host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const button = (text) => [...host.querySelectorAll('button')].filter((b) => !b.closest('[hidden]')).find((b) => (b.getAttribute('aria-label') || b.textContent).trim().startsWith(text));
const press = async (text) => { const b = button(text); expect(b, text).toBeTruthy(); await act(async () => b.click()); };

describe('balance sums', () => {
  it('agrees with the worked example in the lesson', () => {
    expect(verdict(stability(newStance(), 'fr').margin)).toBe('tipped');
    expect(stability(moveTo(newStance(), 'body', -6, 8), 'fr').margin).toBeCloseTo(10);
    expect(verdict(stability(moveTo(newStance(), 'body', -6, 8), 'fr').margin)).toBe('safe');
    expect(verdict(stability(moveTo(newStance(), 'body', -3, 4), 'fr').margin)).toBe('close');
  });

  it('moves the weight back on a slope, so rear feet need a bigger lean', () => {
    const lean = moveTo(newStance(), 'body', 6, 8);
    expect(stability(lean, 'rr').margin).toBeCloseTo(10);
    expect(stability(lean, 'rr', 15).margin).toBeCloseTo(10 - 60 * Math.tan(Math.PI / 12) * 0.6);
  });

  it('can be solved for every foot in every challenge, within reach', () => {
    for (const c of CHALLENGES) for (const id of c.legs) {
      const { x, y } = LEGS.find((l) => l.id === id);
      expect(verdict(stability(moveTo(newStance(), 'body', -Math.sign(x) * 24, -Math.sign(y) * 12), id, c.slope).margin), `${c.id} ${id}`).toBe('safe');
    }
    expect(moveTo(newStance(), 'body', 999, -999).body).toEqual({ x: 40, y: -40 });
    expect(moveTo(newStance(), 'fl', 0, 0).feet.fl).toEqual({ x: 40, y: 25 });
    expect(trialRecord({}, 3)).toBeNull();
  });
});

describe('Balance Lab', () => {
  it('works with buttons alone and records what the learner did', async () => {
    const evidence = createRef(), done = vi.fn();
    await act(async () => root.render(<BalanceLab evidenceRef={evidence} onDone={done} />));
    expect(evidence.current()).toBeNull();
    await press('Lift the front right foot');
    expect(host.querySelector('[role=status]').textContent).toContain('tipped over');
    for (let i = 0; i < 4; i += 1) await press('Left');
    for (let i = 0; i < 3; i += 1) await press('Back');
    await press('Lift the front right foot');
    expect(host.querySelector('[role=status]').textContent).toContain('Steady. 10 mm');
    expect(evidence.current().summary).toContain('2 lifts tried · Lift one foot, front right: body moved 6 mm back, 8 mm left, margin 10 mm');
    expect(evidence.current().rows[0]).toMatchObject({ lifted: 'front right', forwardMm: -6, leftMm: 8, marginMm: 10 });
    expect(done).not.toHaveBeenCalled();
    await press('Next: Every foot in turn');
    expect(host.querySelector('.bl-read').textContent).toContain('Lift to find out');
    for (const [name, x, y] of [['front left', -1, -1], ['front right', -1, 1], ['rear left', 1, -1], ['rear right', 1, 1]]) {
      await press(name[0].toUpperCase() + name.slice(1));
      await press('Start again');
      for (let i = 0; i < 4; i += 1) await press(y > 0 ? 'Left' : 'Right');
      for (let i = 0; i < 3; i += 1) await press(x > 0 ? 'Forward' : 'Back');
      await press(`Lift the ${name} foot`);
    }
    expect(done).toHaveBeenCalled();
    expect(evidence.current().rows).toHaveLength(5);
  });

  it('moves with the arrow keys', async () => {
    await act(async () => root.render(<BalanceLab />));
    await act(async () => button('Body').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    expect(host.querySelector('.bl-read').textContent).toContain('2 mm forward');
  });
});

describe('the guided stage', () => {
  // Still a draft in the app. Published here only, so the learner's view can be tested.
  const program = programById('project-arachne');
  beforeEach(() => { program.status = 'published'; });
  afterEach(() => { program.status = 'draft'; });
  const show = async (props) => { await act(async () => root.render(<ProgramDetail section="plan" uid="u1" isCoach={false} {...props} />)); await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
  const open = () => show({ programId: program.id });

  it('gives every stage a picture, an idea and a try step', () => {
    for (const phase of program.phases) {
      const { guided } = resolveInteractiveStagePack(program, phase);
      expect(GUIDED_PICTURES[guided.picture], phase.id).toBeTruthy();
      expect(guided.idea && guided.tryTitle && guided.tryNote).toBeTruthy();
    }
  });

  it('shows one step at a time, keeps the place, and hides nothing', async () => {
    await open();
    const title = () => host.querySelector('.gs-title').textContent;
    expect(title()).toBe('Three feet down, one foot moving');
    expect(host.querySelector('[aria-current=step] .gs-dot')).toBeTruthy();
    expect(host.textContent).toContain('Easy mistakes');
    await press('Next: Try'); expect(title()).toBe('Can you keep it standing?');
    await press('Next: Check');
    expect(host.querySelectorAll('.gs-question')).toHaveLength(1);
    await press('Next: Make');
    expect(host.querySelectorAll('.gs-missions button')).toHaveLength(4);
    expect(host.textContent).toContain('Get ready for Checkpoint 1');
    expect(host.textContent).toContain('It is not approval');
    await press('Next: Send');
    expect(host.querySelector('form button[type=submit]')).toBeTruthy();
    // Skipping ahead never counts as finishing.
    expect(host.querySelectorAll('.gs-path [data-done]')).toHaveLength(1);
    await act(async () => root.unmount()); root = createRoot(host);
    await open(); expect(title()).toBe('Send it to your coach');
  });

  it('ticks Check only when every answer is right', async () => {
    await open(); await press('Check');
    const quiz = resolveInteractiveStagePack(program, program.phases[0]).conceptCheck;
    for (const [i, q] of quiz.entries()) {
      await press(`${String.fromCharCode(65 + q.correctIndex)}. `);
      if (i < quiz.length - 1) await press('Next question');
    }
    expect(host.textContent).toContain('All correct');
    expect(button('Check').dataset.done).toBe('true');
  });

  it('leaves the other programs and the coach list as they were', async () => {
    await show({ programId: 'biomechanics-robotics-2026' });
    expect(host.querySelector('.gs')).toBeNull();
    expect(host.querySelectorAll('.mc-step-tab')).toHaveLength(4);
    await act(async () => root.unmount()); root = createRoot(host);
    await show({ programId: program.id, isCoach: true, uid: 'c1' });
    expect(host.querySelector('.gs')).toBeTruthy();
    expect(host.querySelector('#pg-session-1, .pb-col')).toBeTruthy();
    expect(host.textContent).toContain('Checkpoint 1');
  });
});
