// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const setDoc = vi.fn(async () => {});
vi.mock('../src/firebase.js', () => ({
  db: {},
  doc: vi.fn(() => ({})),
  getDoc: vi.fn(async () => ({ exists: () => false })),
  setDoc
}));

const { MicrobitRobotLab, hydrateProgress, missionXp } = await import('../src/features/activities/microbit/MicrobitRobotLab.jsx');
const { MISSIONS } = await import('../src/features/activities/microbit/missions.js');

let host; let root; let now = 0;
const byText = (t) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(t));
const click = async (el) => act(async () => { el.click(); });
const type = async (el, v) => act(async () => {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
  setter.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  now = 0;
  // Drive requestAnimationFrame by hand so a run finishes inside the test.
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  let queue = [];
  globalThis.requestAnimationFrame = (fn) => { queue.push(fn); return queue.length; };
  globalThis.cancelAnimationFrame = () => { queue = []; };
  globalThis.__flushFrames = async (n, step = 100) => {
    for (let i = 0; i < n; i += 1) {
      const q = queue; queue = [];
      now += step;
      await act(async () => { q.forEach((f) => f(now)); });
    }
  };
  window.confirm = () => true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<MicrobitRobotLab uid="learner-1" />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

it('runs code on the 2D robot, passes mission 1 and unlocks mission 2', async () => {
  expect(host.querySelector('[aria-label="Robot arena seen from above"]')).not.toBeNull(); // no WebGL in jsdom
  expect(byText('Mission 2').disabled).toBe(true);
  const editor = host.querySelector('textarea[aria-label="MicroPython code"]');
  await type(editor, 'from microbit import *\ndisplay.show(Image.HAPPY)\n');
  await click(byText('Run on robot'));
  await globalThis.__flushFrames(10);
  expect(host.textContent).toContain('Mission complete');
  expect(host.textContent).toContain('+50 XP');
  expect(host.textContent).toContain('✓ Shows something on the LED face');
  expect(byText('Mission 2').disabled).toBe(false);
});

it('marks the error line before running and the coach explains it in three levels', async () => {
  const editor = host.querySelector('textarea[aria-label="MicroPython code"]');
  await type(editor, 'from microbit import *\nwhile True\n    display.show(1)\n');
  expect(host.querySelector('.mb-gutter .is-error').textContent).toBe('2');
  expect(host.textContent).toContain('SyntaxError on line 2');

  await click(byText('Give me a hint'));
  expect(host.textContent).toContain('Missing colon');
  expect(host.textContent).toContain('level 1/3');
  await click(byText('More help'));
  expect(host.textContent).toContain('Look at the end of line 2');
  await click(byText('More help'));
  expect(host.querySelector('.mb-snippet').textContent).toBe('while True:');
  expect(byText('More help').disabled).toBe(true);
});

it('answers a typed question', async () => {
  const ask = host.querySelector('input[aria-label="Ask the robot coach a question"]');
  await type(ask, 'what value stops a servo?');
  await act(async () => { ask.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(host.textContent).toMatch(/77 = 1\.5 ms stop/);
});

it('hydrates saved progress safely and charges XP for hints', () => {
  const p = hydrateProgress({ missionId: 'nope', done: { hello: { xp: 50 }, bogus: { xp: 999 } }, code: { hello: 'x', dock: 5 } });
  expect(p.missionId).toBe('hello');
  expect(p.xp).toBe(50);
  expect(Object.keys(p.code)).toEqual(['hello']);
  expect(missionXp(MISSIONS[5], 0)).toBe(200);
  expect(missionXp(MISSIONS[5], 3)).toBe(170);
  expect(missionXp(MISSIONS[0], 10)).toBe(25);
  const six = Object.fromEntries(MISSIONS.filter((m) => !m.sensor).map((m) => [m.id, { xp: m.xp }]));
  expect(hydrateProgress({ done: six }).completed).toBe(true); // sensor missions are extra
});
