// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const addDoc = vi.fn(async () => ({ id: 'run-1' }));
vi.mock('../src/firebase.js', () => ({
  db: {},
  doc: vi.fn(() => ({})),
  getDoc: vi.fn(async () => ({ exists: () => false })),
  setDoc: vi.fn(async () => {}),
  collection: vi.fn(() => ({})),
  getDocs: vi.fn(async () => ({ forEach: () => {} })),
  addDoc,
  serverTimestamp: () => 'ts'
}));

const { BunkerSurvival } = await import('../src/features/activities/bunker/BunkerSurvival.jsx');

let host; let root;
const buttons = () => [...host.querySelectorAll('button')];
const byText = (t) => buttons().find((b) => b.textContent.includes(t));
const cell = (n) => host.querySelector(`[aria-label^="Cell ${n}:"], [aria-label^="Cell ${n},"]`);
const click = async (el) => act(async () => { el.click(); });

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  window.scrollTo = () => {};
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<BunkerSurvival uid="learner-1" />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  vi.useRealTimers();
});

async function placeAll(tool, cells) {
  await click(buttons().find((b) => b.classList.contains('bk-tool') && b.textContent.includes(tool)));
  for (const n of cells) await click(cell(n));
}

it('builds a bunker from the palette, runs 90 days and reaches the debrief', async () => {
  expect(host.textContent).toContain('Choose your disaster');
  expect(byText('Step 2').disabled).toBe(true);

  await click(byText('Mega Flash Flood'));
  await click(byText('Reinforced Concrete Vault'));
  await click(byText('Start building'));

  // No WebGL in jsdom: the 2D plan is the fallback and the 3D toggle is off.
  expect(host.querySelector('[aria-label="Bunker floor plan"]')).not.toBeNull();
  expect(byText('3D').disabled).toBe(true);
  expect(byText('Seal the door').disabled).toBe(true);
  expect(host.textContent).toContain('needs 4 beds');

  // Doors only fit in the top row.
  await placeAll('Blast Door', [8]);
  expect(host.textContent).toContain('must go in the top row');
  await placeAll('Blast Door', [3]);

  await placeAll('Bunk Room', [7, 8]);
  await placeAll('Water Tank', [9, 10, 11]);
  await placeAll('Food Store', [12, 13]);
  await placeAll('Solar', [14]);
  await placeAll('Diesel', [15]);
  await placeAll('NBC', [16]);
  await placeAll('Sump Pump', [17]);

  expect(host.textContent).not.toContain('needs 4 beds');
  const seal = byText('Seal the door');
  expect(seal.disabled).toBe(false);
  await click(seal);

  expect(host.textContent).toContain('Life support');
  vi.useFakeTimers();
  await click(byText('Start the clock'));
  await click(byText('8×'));
  for (let i = 0; i < 100; i += 1) await act(async () => { vi.advanceTimersByTime(200); });
  expect(host.textContent).toContain('survived all 90 days');

  await click(byText('See the debrief'));
  expect(host.textContent).toContain('Mission complete');
  expect(host.textContent).toContain('Engineer');

  const name = host.querySelector('input[aria-label="Commander name"]');
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(name, 'Cmdr Lee');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click(byText('Record this run'));
  expect(addDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    userId: 'learner-1', hazard: 'flood', hull: 'concrete', survivalDays: 90
  }));
});

it('an under-built bunker fails and the debrief says why', async () => {
  await click(byText('Toxic Wildfire'));
  await click(byText('Corrugated Steel'));
  await click(byText('Start building'));
  await placeAll('Marine Pressure Door', [1]);
  await placeAll('Bunk Room', [7, 8]);
  await placeAll('Water Tank', [9]);
  await placeAll('Food Store', [10]);
  await click(byText('Seal the door'));

  const slider = host.querySelector('input[aria-label="Day"]');
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(slider, slider.max);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(host.textContent).toContain('Evacuate!');
  await click(byText('See the debrief'));
  expect(host.textContent).toContain('Mission failed');
  expect(host.textContent).toMatch(/NBC Filter/);
});
