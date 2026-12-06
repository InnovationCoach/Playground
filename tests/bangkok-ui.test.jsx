// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const addDoc = vi.fn(async () => ({ id: 'row-1' }));
vi.mock('../src/firebase.js', () => ({
  auth: { currentUser: null },
  db: {},
  doc: vi.fn(() => ({})),
  getDoc: vi.fn(async () => ({ exists: () => false })),
  setDoc: vi.fn(async () => {}),
  collection: vi.fn(() => ({})),
  getDocs: vi.fn(async () => ({ forEach: () => {} })),
  addDoc,
  serverTimestamp: () => 'ts'
}));

const { BangkokCoastal, hydrateBangkok } = await import('../src/features/activities/bangkok/BangkokCoastal.jsx');

let host; let root;
const byText = (t) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(t));
const click = async (el) => act(async () => { el.click(); });
const type = async (el, v) => act(async () => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const say = async (text) => {
  await type(host.querySelector('input[aria-label="Message to Somchai"]'), text);
  await act(async () => { host.querySelector('.bkk-send').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
};

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<BangkokCoastal uid="learner-1" />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

it('plays all four stages and records a legacy-compatible leaderboard row', async () => {
  // 1 Decode: the workbench adds lit place values.
  const bits = [...host.querySelectorAll('.bkk-bit')];
  for (const k of [1, 3, 6, 7]) await click(bits[k]);
  expect(host.querySelector('.bkk-sum strong').textContent).toBe('83');
  for (const [i, ch] of [...'STORM'].entries()) {
    await type(host.querySelector(`input[aria-label="Letter for byte ${i + 1}"]`), ch);
  }
  expect(host.textContent).toContain('Decoded: STORM');
  await click(byText('Go to Somchai'));

  // 2 Somchai: rudeness costs trust; addressing his worries wins him over.
  await say('Just go now, old man!!!');
  expect(host.textContent).toContain('Ordering or insulting him lowers his trust');
  await say('Somchai, I understand. You built your boat over 40 years and survived 2011.');
  await say('The satellite shows Storm Nai is 280 km away at 35 km/h, the water will rise 3.7 m.');
  await say('Your stilt house floor is 1.8 m, so the water will flood your house.');
  expect(host.textContent).not.toContain('Somchai agreed');
  await say('Bangkhunthian shelter is on high ground and stays dry. We can tie your boat and bring your wife.');
  expect(host.textContent).toContain('Somchai agreed to evacuate');
  expect(host.textContent).not.toMatch(/Somchai: Somchai:/);
  await click(byText('Open the flood map'));

  // 3 Shelter: the river hall floods at the peak.
  const water = host.querySelector('#bkk-water');
  await type(water, '3.7');
  expect(host.querySelector('[aria-label^="Bang Pakong River Hall: flooded"]')).not.toBeNull();
  expect(host.querySelector('[aria-label^="Bangkhunthian Shelter: dry"]')).not.toBeNull();
  await click(byText('Bangkhunthian Shelter'));
  await click(byText('Confirm Bangkhunthian'));
  expect(host.textContent).toContain('stays dry with 1.5 m to spare');
  await click(byText('Time the surge'));

  // 4 Surge: each step is checked on its own.
  const step = async (id, v) => {
    await type(host.querySelector(`#bkk-step-${id}`), v);
    await click(host.querySelector(`#bkk-step-${id}`).closest('li').querySelector('button'));
  };
  await step('total', '9800');
  expect(host.textContent).toContain('You multiplied');
  await step('total', '8');
  await step('peak', '6');
  await step('left', '4');
  await step('minutes', '240');
  expect(host.textContent).toContain('Peak surge in 240 minutes');
  await click(byText('See your debrief'));

  // 5 Debrief
  expect(host.textContent).toContain('Mission debrief');
  await type(host.querySelector('input[aria-label="Activist name"]'), 'Ploy');
  await click(byText('Publish score'));
  expect(addDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    userId: 'learner-1', studentName: 'Ploy', bunkerChoice: 'A', somchaiTrust: expect.any(Number), totalScore: expect.any(Number), difficulty: 'standard'
  }));
});

it('later stages stay locked until the earlier ones are done', () => {
  expect(byText('Convince Somchai').disabled).toBe(true);
  expect(byText('Debrief').disabled).toBe(true);
});

it('hydrates a damaged saved record without crashing', () => {
  const s = hydrateBangkok({ stage: 'hack', chat: { memory: { trust: 999, concerns: ['respect', 'x'] }, messages: [{ from: 'evil', text: 1 }] }, shelter: { choice: 'Z' } });
  expect(s.stage).toBe('decode');
  expect(s.chat.memory.trust).toBe(100);
  expect(s.chat.memory.concerns).toEqual(['respect']);
  expect(s.chat.messages.length).toBe(1);
  expect(s.shelter.choice).toBeNull();
});
