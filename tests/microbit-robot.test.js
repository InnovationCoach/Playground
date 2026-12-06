import { describe, expect, it } from 'vitest';
import { parse, run, PyError } from '../src/features/activities/microbit/pyInterpreter.js';
import { servoSpeed, simulateFor, createSimulation, currentPixels } from '../src/features/activities/microbit/robotSim.js';
import { MISSIONS } from '../src/features/activities/microbit/missions.js';
import { smartHint, answerQuestion, errorHint } from '../src/features/activities/microbit/hints.js';
import { IMAGES, glyphFor } from '../src/features/activities/microbit/microbitFont.js';

const ARENA = { width: 200, height: 120, start: { x: 20, y: 60, heading: 0 }, obstacles: [] };
const SETUP = 'from microbit import *\nfor p in [pin0, pin1, pin2, pin16]:\n    p.set_analog_period(20)\n';
const parseError = (src) => { try { parse(src); return null; } catch (e) { return e; } };

describe('MicroPython interpreter', () => {
  it('runs loops, functions, lists and arithmetic', () => {
    const st = simulateFor(`from microbit import *
def double(n):
    return n * 2
total = 0
for i in range(5):
    total += double(i)
xs = [1, 2, 3]
xs[0] = 9
k = 0
while k < 3:
    k = k + 1
print(total, xs, k, 7 // 2, 2 ** 3, "a" + "b")
`, ARENA);
    expect(st.error).toBeNull();
    expect(st.output).toEqual(['20 [9, 2, 3] 3 3 8 ab']);
  });

  it('gives friendly, located syntax errors with a hint kind', () => {
    expect(parseError('while True\n    pass')).toMatchObject({ kind: 'SyntaxError', line: 1, hint: 'colon' });
    expect(parseError('whle True:\n    pass')).toMatchObject({ hint: 'typo-keyword', suggestion: 'while' });
    expect(parseError('if x = 3:\n    pass')).toMatchObject({ hint: 'single-equals' });
    expect(parseError('if True:\nprint(1)')).toMatchObject({ kind: 'IndentationError' });
  });

  it('suggests the name you meant at runtime', () => {
    const st = simulateFor('from microbit import *\ndisplay.shwo(1)', ARENA);
    expect(st.error).toMatchObject({ kind: 'AttributeError', suggestion: 'show', line: 2 });
    const st2 = simulateFor('pirnt(1)', ARENA);
    expect(st2.error).toMatchObject({ kind: 'NameError', suggestion: 'print' });
  });

  it('hides the micro:bit API until it is imported, like a real board', () => {
    const st = simulateFor('display.show(1)', ARENA);
    expect(st.error).toMatchObject({ kind: 'NameError', name: 'display' });
    expect(errorHint(st.error, 'display.show(1)').levels[2]).toBe('from microbit import *');
  });

  it('never hangs on an infinite loop without sleep', () => {
    const st = simulateFor('while True:\n    pass', ARENA, { maxMs: 500 });
    expect(st.error).toBeNull();
    expect(st.t).toBeGreaterThanOrEqual(500);
  });

  it('is a generator that yields sleeps', () => {
    const steps = [...run(parse('x = 1'), {})];
    expect(steps.every((s) => s.tick || s.sleep != null)).toBe(true);
    expect(() => run(parse('1 +'), {})).toThrow(PyError);
  });
});

describe('robot simulator', () => {
  it('reads continuous-servo pulses on a 20 ms period', () => {
    expect(servoSpeed({ period: 20, value: 77 })).toBe(0);
    expect(servoSpeed({ period: 20, value: 102 })).toBe(1);
    expect(servoSpeed({ period: 20, value: 51 })).toBe(-1);
    expect(servoSpeed({ period: 10, value: 102 })).toBe(0); // wrong period: servo ignores it
    expect(servoSpeed({ period: 20, value: null })).toBe(0);
  });

  it('drives 20 cm per second and stops exactly', () => {
    const st = simulateFor(`${SETUP}for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(102)\nsleep(3000)\nfor p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(77)\n`, ARENA);
    expect(st.robot.x - 20).toBeCloseTo(60, 1);
    expect(st.robot.v).toBe(0);
  });

  it('spins a quarter turn in 471 ms', () => {
    const st = simulateFor(`${SETUP}pin0.write_analog(51)\npin2.write_analog(51)\npin1.write_analog(102)\npin16.write_analog(102)\nsleep(471)\nfor p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(77)\n`, ARENA);
    expect((st.robot.heading * 180) / Math.PI).toBeCloseTo(90, 0);
    expect(Math.hypot(st.robot.x - 20, st.robot.y - 60)).toBeLessThan(0.01);
  });

  it('stops at walls and counts the crash', () => {
    const st = simulateFor(`${SETUP}for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(102)\nsleep(20000)\n`, ARENA, { maxMs: 12000 });
    expect(st.log.collisions).toBe(1);
    expect(st.robot.x).toBeLessThanOrEqual(200 - 8);
  });

  it('shows images and scrolls text on the 5x5 display', () => {
    const sim = createSimulation('from microbit import *\ndisplay.show(Image.HEART)\nsleep(100)\ndisplay.scroll("HI")', { arena: ARENA });
    sim.advance(50);
    expect(currentPixels(sim.state)).toEqual(IMAGES.HEART);
    sim.advance(1000);
    expect(sim.state.display.kind).toBe('scroll');
    expect(glyphFor('h')).toEqual(glyphFor('H'));
  });

  it('feeds live button presses to the program', () => {
    let held = false;
    const sim = createSimulation('from microbit import *\nwhile True:\n    if button_a.is_pressed():\n        display.show(Image.YES)\n    else:\n        display.show(Image.NO)\n    sleep(20)', { arena: ARENA, inputs: () => ({ a: held }) });
    sim.advance(200);
    expect(currentPixels(sim.state)).toEqual(IMAGES.NO);
    held = true;
    sim.advance(200);
    expect(currentPixels(sim.state)).toEqual(IMAGES.YES);
  });
});

describe('missions', () => {
  it.each(MISSIONS.map((m) => [m.id, m]))('%s: the example solution passes and the starter does not', (_id, m) => {
    const good = simulateFor(m.solution, m.arena, { maxMs: m.maxTime, inputs: m.scriptedInputs });
    expect(m.check(good, m).passed).toBe(true);
    const starter = simulateFor(m.starter, m.arena, { maxMs: m.maxTime, inputs: m.scriptedInputs });
    expect(m.check(starter, m).passed).toBe(false);
  });
});

describe('smart hints', () => {
  const dock = MISSIONS.find((m) => m.id === 'dock');

  it('works out the timing from what the robot actually did', () => {
    const code = `${SETUP}for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(102)\nsleep(4000)\nfor p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(77)\n`;
    const h = smartHint({ code, mission: dock, run: simulateFor(code, dock.arena) });
    expect(h.title).toBe('Overshot the dock');
    expect(h.levels[0]).toContain('travelled 80 cm');
    expect(h.levels[1]).toContain('60 cm / 20 cm per second = 3.0 s');
    expect(h.levels[2]).toContain('sleep(3000)');
  });

  it('explains continuous servos when learners use angle values', () => {
    const servos = MISSIONS.find((m) => m.id === 'servos');
    const code = `${SETUP}for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(90)\n`;
    const h = smartHint({ code, mission: servos, run: simulateFor(code, servos.arena) });
    expect(h.levels[0]).toMatch(/continuous servos/);
    expect(h.levels[1]).toContain('= 77');
  });

  it('points at the error line first', () => {
    const code = 'from microbit import *\nfor i in range(3)\n    pass';
    const h = smartHint({ code, mission: MISSIONS[0], run: { error: parseError(code) } });
    expect(h).toMatchObject({ kind: 'error', line: 2, title: 'Missing colon' });
    expect(h.levels[2]).toBe('for i in range(3):');
  });

  it('answers questions by topic and adds a diagnosis when the learner is stuck', () => {
    const plain = answerQuestion('how do I turn left?', { code: '', mission: dock, run: null });
    expect(plain.text).toMatch(/471 ms/);
    expect(plain.hint).toBeNull();
    const stuck = answerQuestion('why does my robot not stop?', { code: dock.starter, mission: dock, run: simulateFor(dock.starter, dock.arena) });
    expect(stuck.text).toMatch(/write 77/);
    expect(stuck.hint).not.toBeNull();
  });
});
