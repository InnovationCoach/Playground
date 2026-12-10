// @vitest-environment jsdom
import React, { act, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MathsProblem, STUCK_TRIES, FRESH_TRIES } from '../src/features/universe/playground/JourneyMaths.jsx';
import { MathsLab } from '../src/features/universe/playground/MathsLab.jsx';
import { ComfortProvider, ComfortToggles, ReflectionBox, useCalmVisuals } from '../src/features/universe/playground/ComfortKit.jsx';
import { accommodationsOf, reflectionOf, saveReflection, setAccommodation } from '../src/features/universe/playground/comfort.js';
import { missionMathsById } from '../src/features/universe/playground/journeyMaths.js';
import { freshVersionOf } from '../src/features/universe/playground/mathsFresh.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { setMathsBand } from '../src/features/universe/playground/mathsChallenges.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root; let state;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const btn = (re) => [...host.querySelectorAll('button')].find((b) => re.test(b.textContent));
const typeInto = async (input, value) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  await act(async () => { set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
};
const submit = async (form) => act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

/** Real Comfort & Focus wiring over a local playground state, as the explorer does it. */
function Comfort({ initial, children }) {
  const [s, setS] = useState(initial);
  state = s;
  const value = useMemo(() => ({
    acc: accommodationsOf(s),
    setAcc: (k, v) => setS((cur) => setAccommodation(cur, k, v)),
    reflections: s.journey?.reflections || {},
    saveReflection: (k, t) => setS((cur) => saveReflection(cur, k, t, 1234))
  }), [s]);
  return <ComfortProvider value={value}>{typeof children === 'function' ? children(s, setS) : children}</ComfortProvider>;
}

describe('MathsProblem: strategy clue and zero dead ends', () => {
  const problem = missionMathsById('mm-lyra-lab');
  const fresh = freshVersionOf(problem);

  it('hides the strategy behind a clue button by default', async () => {
    await act(async () => root.render(<Comfort initial={initialPlaygroundState('thalassa')}><MathsProblem problem={problem} /></Comfort>));
    expect(host.textContent).not.toContain(`Strategy: ${problem.heuristic}`);
    await act(async () => btn(/Show strategy clue/).click());
    expect(host.textContent).toContain(`Strategy: ${problem.heuristic}`);
  });

  it('shows the strategy at once when the learner turns spoilers off', async () => {
    const s = setAccommodation(initialPlaygroundState('thalassa'), 'hideStrategySpoilers', false);
    await act(async () => root.render(<Comfort initial={s}><MathsProblem problem={problem} /></Comfort>));
    expect(host.textContent).toContain(`Strategy: ${problem.heuristic}`);
  });

  it('offers the worked solution after 3 wrong tries and every hint, then clears the step with a fresh version', async () => {
    const onSolve = vi.fn();
    await act(async () => root.render(<MathsProblem problem={problem} onSolve={onSolve} />));
    const input = host.querySelector('#jm-input');
    for (let i = 0; i < STUCK_TRIES; i += 1) { await typeInto(input, '1'); await submit(input.form); }
    expect(btn(/See worked solution/)).toBeFalsy(); // hints first
    for (let i = 0; i < problem.hints.length; i += 1) await act(async () => btn(/hint/i).click());
    await act(async () => btn(/See worked solution & try a fresh version/).click());
    expect(host.querySelector('.jm-solution').textContent).toContain(problem.solution[0]);
    expect(host.querySelector('#jm-input').disabled).toBe(true);
    await act(async () => btn(/Try a fresh version/).click());
    expect(host.textContent).toContain(fresh.question);
    const fin = host.querySelector('#jm-fresh-input');
    await typeInto(fin, String(fresh.answer));
    await submit(fin.form);
    expect(onSolve).toHaveBeenCalledWith(problem.id);
    expect(host.textContent).toMatch(/You used the method on new numbers/);
  });

  it('never dead-ends: a hard fresh version shows its solution and reopens the original', async () => {
    const onSolve = vi.fn();
    await act(async () => root.render(<MathsProblem problem={problem} onSolve={onSolve} />));
    const input = host.querySelector('#jm-input');
    for (let i = 0; i < problem.hints.length; i += 1) await act(async () => btn(/hint/i).click());
    for (let i = 0; i < STUCK_TRIES; i += 1) { await typeInto(input, '1'); await submit(input.form); }
    await act(async () => btn(/See worked solution/).click());
    await act(async () => btn(/Try a fresh version/).click());
    const fin = host.querySelector('#jm-fresh-input');
    for (let i = 0; i < FRESH_TRIES; i += 1) { await typeInto(fin, '1'); await submit(fin.form); }
    expect(host.textContent).toContain('Worked solution for the fresh version');
    await act(async () => btn(/Try the original again/).click());
    const again = host.querySelector('#jm-input');
    expect(again.disabled).toBe(false);
    await typeInto(again, String(problem.answer));
    await submit(again.form);
    expect(onSolve).toHaveBeenCalledWith(problem.id);
  });
});

describe('Maths Lab', () => {
  function Lab({ initial }) {
    const [s, setS] = useState(initial);
    state = s;
    return <MathsLab state={s} onChange={setS} notify={() => {}} />;
  }

  it('resets the answer, hints and feedback when the level changes', async () => {
    await act(async () => root.render(<Lab initial={setMathsBand(initialPlaygroundState('thalassa'), 'g4-5')} />));
    await act(async () => btn(/Show (a|the first) hint|hint/i).click());
    expect(host.querySelectorAll('.ml-hints .jm-hint, .ml-hints p').length).toBeGreaterThan(0);
    const input = host.querySelector('.ml-answer input, form input');
    await typeInto(input, '7');
    await submit(input.form);
    expect(host.textContent).toMatch(/Not yet/);
    const select = host.querySelector('.ml-band-select');
    await act(async () => { select.value = 'g6-7'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(state.mathsBand).toBe('g6-7');
    expect(host.querySelector('.ml-answer input, form input').value).toBe('');
    expect(host.textContent).not.toMatch(/Not yet/);
    expect(host.querySelectorAll('.ml-hints .jm-hint').length).toBe(0);
  });

  it('lets a learner practise a solved problem again', async () => {
    const s0 = { ...setMathsBand(initialPlaygroundState('thalassa'), 'g4-5'), mathsSolved: ['g45-cargo-crates'] };
    await act(async () => root.render(<Lab initial={s0} />));
    await act(async () => [...host.querySelectorAll('.ml-item')].find((b) => /Two cargo crates/.test(b.textContent)).click());
    const input = () => host.querySelector('.ml-answer input, form input');
    expect(input().disabled).toBe(true);
    await act(async () => btn(/Try again \/ Practice/).click());
    expect(input().disabled).toBe(false);
    expect(input().value).toBe('');
  });
});

describe('Comfort & Focus wiring', () => {
  function CalmProbe() { return <p data-testid="calm">{useCalmVisuals() ? 'calm' : 'full'}</p>; }

  it('turns on Calm visuals from the toggles and saves it in journey.accommodations', async () => {
    await act(async () => root.render(<Comfort initial={initialPlaygroundState('thalassa')}><ComfortToggles /><CalmProbe /></Comfort>));
    expect(host.querySelector('[data-testid="calm"]').textContent).toBe('full');
    const calm = [...host.querySelectorAll('label')].find((l) => /Calm visuals/i.test(l.textContent)).querySelector('input');
    await act(async () => calm.click());
    expect(state.journey.accommodations.calmVisuals).toBe(true);
    expect(host.querySelector('[data-testid="calm"]').textContent).toBe('calm');
  });

  it('saves a reflection with a starter chip', async () => {
    await act(async () => root.render(<Comfort initial={initialPlaygroundState('thalassa')}><ReflectionBox reflectKey="storm-thalassa" /></Comfort>));
    await act(async () => btn(/I was surprised that/).click());
    const area = host.querySelector('textarea');
    expect(area.value).toMatch(/^I was surprised that/);
    const setArea = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    await act(async () => { setArea.call(area, 'I was surprised that the ridge site held up.'); area.dispatchEvent(new Event('input', { bubbles: true })); });
    await submit(area.form);
    expect(reflectionOf(state, 'storm-thalassa')).toEqual({ text: 'I was surprised that the ridge site held up.', at: 1234 });
    expect(host.textContent).toContain('Saved to your journey.');
  });

  it('renders no reflection box without a place to save it', async () => {
    await act(async () => root.render(<ReflectionBox reflectKey="storm-thalassa" />));
    expect(host.querySelector('textarea')).toBeNull();
  });
});
