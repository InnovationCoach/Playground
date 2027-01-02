/** The robotics programs are built on the BBC micro:bit and practised in the Micro:bit & Coding Lab. */
import { toolkitFor } from '../src/features/pbl/programs/tools/index.js';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', () => ({ db: {}, auth: {}, app: {}, storage: {} }));

const { programById } = await import('../src/features/pbl/programs/catalog.js');
const { resolveInteractiveStagePack } = await import('../src/features/pbl/programs/ecocoolInteractive.js');
const { simulateFor } = await import('../src/features/activities/microbit/robotSim.js');

const BIO = 'biomechanics-robotics-2026', BUDDY = 'robo-buddy-companion-2026';
const OTHER_BOARD = /arduino|atmega|esp32|\bnano\b|C\+\+|C\/C|\bmillis\b|attachInterrupt|MPU-?6050|\bdelay\(/i;
// Ids stay as they are: learners' saved choices and badges point at them.
const strings = (value, key = '', out = []) => {
  if (typeof value === 'string') { if (!/^(id|badgeId)$/.test(key)) out.push(value); }
  else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => strings(v, k, out));
  return out;
};
const packs = (id) => Object.fromEntries(programById(id).phases.map((phase) => [phase.id || phase.phaseId, resolveInteractiveStagePack(programById(id), phase)]));

describe('robotics programs use the micro:bit', () => {
  it('names no other board, language or sensor in the bio-inspired robotics program', () => {
    expect(strings([programById(BIO), packs(BIO)]).filter((s) => OTHER_BOARD.test(s))).toEqual([]);
  });
  it('makes the micro:bit the main board in Robo-Buddy and calls any other board an extension', () => {
    const mentions = strings(programById(BUDDY)).filter((s) => /arduino|nano/i.test(s));
    expect(mentions.filter((s) => !/extension|optional/i.test(s))).toEqual([]);
    expect(programById(BUDDY).targetAgeRange).toContain('micro:bit');
  });
  it.each([[BIO, ['define', 'prototype', 'test']]])('opens the simulator inside the coding stages of %s', (id, stages) => {
    const all = packs(id);
    for (const stage of stages) {
      expect(all[stage].embeddedSteamLab?.id, stage).toBe('coding');
      expect(all[stage].creativeTools.some((t) => t.toolKind === 'microbit' && t.phaseTarget === 'coding'), stage).toBe(true);
    }
  });
  it('gives the walking robot its own lab instead of the wheeled rover', () => {
    const all = packs(BUDDY);
    for (const stage of ['explore', 'prototype']) {
      expect(all[stage].embeddedSteamLab, stage).toBeUndefined();
      expect(all[stage].creativeTools.some((t) => t.toolKind === 'microbit'), stage).toBe(false);
      expect(toolkitFor(BUDDY).phaseTools[stage][0], stage).toBe('walking-lab');
    }
  });
  it('teaches running_time() code that really runs in the simulator', () => {
    const code = `from microbit import *

for p in [pin0, pin1, pin2, pin16]:
    p.set_analog_period(20)

def wheels(left, right):
    pin0.write_analog(left)
    pin2.write_analog(left)
    pin1.write_analog(right)
    pin16.write_analog(right)

started = running_time()
while running_time() - started < 2000:
    wheels(102, 102)
    if button_a.is_pressed():
        break
    sleep(20)
wheels(51, 51)
sleep(500)
wheels(51, 102)
sleep(471)
wheels(77, 77)`;
    const arena = { width: 400, height: 200, start: { x: 60, y: 60, heading: 0 }, obstacles: [] };
    const run = (inputs) => simulateFor(code, arena, { maxMs: 6000, inputs });
    const full = run(() => ({ a: false, b: false })), bumped = run((t) => ({ a: t >= 500, b: false }));
    expect(full.error).toBeNull();
    expect(full.robot.x).toBeGreaterThan(80);
    // The loop notices the button at once, so the robot stops far sooner.
    expect(bumped.robot.x).toBeLessThan(full.robot.x - 20);
    expect(full.robot.v).toBeCloseTo(0, 1);
  });
});
