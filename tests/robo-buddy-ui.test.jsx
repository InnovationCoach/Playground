// @vitest-environment jsdom
/** Robo-Buddy screens: lab, connection panel, movement test, build guide and bench tests. */
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ToolFor } from '../src/features/pbl/programs/tools/RoboBuddyTools.jsx';
import { PHASE_TOOLS, PINOUTS, TOOLS, benchPortfolioItem, cleanBench, setCheck, setTrial, benchTestPassed } from '../src/features/pbl/programs/tools/roboBuddy.js';
import { resolveInteractiveStagePack } from '../src/features/pbl/programs/ecocoolInteractive.js';
import { programById } from '../src/features/pbl/programs/catalog.js';
import { MISSIONS } from '../src/features/pbl/programs/roboBuddy/missions.js';
import { STEPS } from '../src/features/pbl/programs/roboBuddy/guide.js';
import { COACH_ITEMS } from '../src/features/pbl/programs/roboBuddy/setup.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root; let store;
beforeEach(() => {
  window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host); store = {};
});
afterEach(() => { act(() => root.unmount()); host.remove(); delete navigator.usb; vi.restoreAllMocks(); });

function Harness({ id, initial = {}, ...props }) {
  const [tools, setTools] = useState(initial);
  store = tools;
  const saveOther = (k, d) => setTools((t) => ({ ...t, [k]: d }));
  return <ToolFor id={id} data={tools[id]} save={(d) => saveOther(id, d)} peek={(k) => tools[k]} saveOther={saveOther} {...props} />;
}
const show = (id, props) => act(async () => root.render(<Harness id={id} {...props} />));
const button = (text) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const press = (b) => act(async () => b.click());

describe('walking lab', () => {
  it('says “Run in simulator”, passes a good solution and saves it', async () => {
    const m = MISSIONS[0];
    await show('walking-lab', { initial: { 'walking-lab': { mission: m.id, code: { [m.id]: m.solution } } } });
    expect(button('Run on robot')).toBeUndefined();
    await press(button('Run in simulator'));
    expect(host.textContent).toContain('Mission passed in the simulator.');
    expect(store['walking-lab'].done).toEqual([m.id]);
  });

  it('explains an unsupported browser and keeps the simulator', async () => {
    await show('walking-lab');
    expect(host.textContent).toMatch(/Chrome or Edge on a laptop/);
    expect(button('Run in simulator')).toBeTruthy();
    expect(button('Connect')).toBeUndefined();
  });

  it('shows Connect and the coach check when USB is available', async () => {
    Object.defineProperty(navigator, 'usb', { value: {}, configurable: true });
    await show('walking-lab');
    expect(button('Connect')).toBeTruthy();
    expect(host.textContent).toContain('Coach check before first power-on');
    expect(button('Coach: safe to power on').disabled).toBe(true);
    expect(button('Start robot').disabled).toBe(true);
  });
});

describe('movement test', () => {
  it('keeps every robot control locked until the robot has started', async () => {
    Object.defineProperty(navigator, 'usb', { value: {}, configurable: true });
    await show('movement-test');
    for (const name of ['Forward', 'Backward', 'Turn left', 'Turn right', 'Wave']) expect(button(name).disabled).toBe(true);
    for (const input of host.querySelectorAll('.rb-servo input[type="range"]')) {
      expect(input.closest('fieldset').disabled).toBe(true);
      expect([input.min, input.max]).toEqual(['80', '100']);
    }
  });
});

describe('build guide', () => {
  it('has a drawing and a check for every step, and is honest about the missing print files', async () => {
    await show('build-guide');
    const steps = host.querySelectorAll('.rb-build > li');
    expect(steps).toHaveLength(STEPS.length);
    steps.forEach((li) => { expect(li.querySelector('svg[role="img"]').children.length).toBeGreaterThan(0); expect(li.querySelector('input[type="checkbox"], .pt-warn')).toBeTruthy(); });
    expect(host.textContent).toContain('The robot body has not been designed.');
    expect(host.querySelector('.rb-table').textContent).toMatch(/Left hip servo8.*Right hip servo12.*Left foot servo13.*Right foot servo14/);
  });
  it('ticks the coach step only from the coach check', async () => {
    await show('build-guide', { initial: { 'movement-test': { coach: { items: COACH_ITEMS.map((c) => c.id), name: 'Khun Nok', at: 1 } } } });
    expect(host.textContent).toContain(`1 of ${STEPS.length} steps checked`);
  });
});

describe('bench tests', () => {
  it('records who checked a result and saves the test to the portfolio', async () => {
    const attach = vi.fn().mockResolvedValue();
    await show('benchmark', { onAttachPortfolio: attach });
    await press(button('Coach'));
    await press(button('Pass'));
    await press([...host.querySelectorAll('button')].filter((b) => b.textContent.includes('Save to my portfolio'))[0]);
    expect(store.benchmark).toMatchObject({ bt1: 'p---', bt1By: 'c---' });
    expect(attach.mock.calls[0][0]).toMatchObject({ kind: 'data', title: 'Robo-Buddy Bench Test 1: in progress' });
    expect(attach.mock.calls[0][0].body).toMatch(/pass, checked by coach/);
  });
  it('keeps results and says so when saving fails', async () => {
    await show('benchmark', { initial: { benchmark: { bt1: 'pppp' } }, onAttachPortfolio: vi.fn().mockRejectedValue(new Error('x')) });
    await press(button('Save to my portfolio'));
    expect(host.textContent).toContain('Your results are still here');
  });
  it('reads results saved before this change as checked by the student', () => {
    const d = cleanBench({ walk: 'pf', grips: true });
    expect(d.walk.slice(0, 3)).toBe('pf-');
    expect(d.walkBy.slice(0, 3)).toBe('ss-');
    expect(benchTestPassed(['p', 'p', 'p', 'p'].reduce((x, v, i) => setCheck(x, 'bt2', i, v, 'c'), d), 'bt2')).toBe(true);
    expect(setTrial(d, 'walk', 0, '-', 'c').walkBy[0]).toBe('-');
    expect(benchPortfolioItem(d, 'trials').title).toContain('1 of 40');
  });
});

describe('program wiring', () => {
  it('no Robo-Buddy stage opens the wheeled rover lab any more', () => {
    const program = programById('robo-buddy-companion-2026');
    const packs = program.phases.map((ph) => resolveInteractiveStagePack(program, ph));
    expect(packs.every((x) => x?.introHook)).toBe(true);
    const text = JSON.stringify(packs);
    expect(text).not.toMatch(/"(id|phaseTarget)":"coding"|toolKind":"microbit|Wake the robot|rover|wheel/i);
    expect(PHASE_TOOLS.explore[0]).toBe('walking-lab');
    for (const ids of Object.values(PHASE_TOOLS)) for (const id of ids) expect(TOOLS.some((t) => t.id === id)).toBe(true);
  });
  it('lists the real servo ports and keeps the distance sensor off a servo port', () => {
    const pins = PINOUTS.find((v) => v.versionId === 'microbit').pins.map((p) => p.pinAssignment).join(' | ');
    for (const p of ['port 8', 'port 12', 'port 13', 'port 14', 'Echo -> P16']) expect(pins).toContain(p);
    expect(pins).not.toMatch(/Port S\d|Echo -> P8/);
  });
});
