import { describe, expect, it } from 'vitest';
import { parse, run, PyError } from '../src/features/activities/microbit/pyInterpreter.js';
import { servoSpeed, simulateFor, createSimulation, currentPixels, distanceAhead, pitchAt } from '../src/features/activities/microbit/robotSim.js';
import { MISSIONS, CORE_MISSIONS, missionUnlocked, nextMission, runMission } from '../src/features/activities/microbit/missions.js';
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

describe('sensors', () => {
  const PING = 'from microbit import *\nfrom machine import time_pulse_us\ndef cm():\n    pin13.write_digital(1)\n    pin13.write_digital(0)\n    return time_pulse_us(pin14, 1) / 58\n';
  const wall = MISSIONS.find((m) => m.id === 'wall'), ramp = MISSIONS.find((m) => m.id === 'ramp');

  it('measures from the bumper to whatever is straight ahead', () => {
    const arena = { ...ARENA, obstacles: [{ x: 100, y: 50, w: 10, h: 20 }] };
    expect(distanceAhead(arena, { x: 20, y: 60, heading: 0 })).toBeCloseTo(72, 5);
    expect(distanceAhead(arena, { x: 20, y: 20, heading: 0 })).toBeCloseTo(172, 5); // misses the crate, sees the far wall
    expect(distanceAhead(arena, { x: 150, y: 60, heading: Math.PI })).toBeCloseTo(32, 5);
    expect(distanceAhead(arena, { x: 20, y: 60, heading: Math.PI / 2 })).toBeCloseTo(52, 5);
    expect(distanceAhead(arena, { x: 60, y: 20, heading: Math.PI / 4 })).toBeCloseTo(Math.hypot(40, 40) - 8, 5);
  });
  it('needs a click before every echo, and waits a full second without one, like a real board', () => {
    const good = simulateFor(`${PING}print(round(cm()))\nprint(round(cm()))`, ARENA);
    expect(good.output.map(Number).every((v) => Math.abs(v - 172) <= 1)).toBe(true);
    const none = simulateFor('from machine import time_pulse_us\nfrom microbit import *\nprint(time_pulse_us(pin14, 1))', ARENA, { maxMs: 3000 });
    expect(none.output).toEqual(['-2']);
    expect(none.t).toBeGreaterThanOrEqual(1000);
    expect(simulateFor(`${PING.replace('from machine import time_pulse_us', 'import machine').replace('time_pulse_us(', 'machine.time_pulse_us(')}print(cm() > 100)`, ARENA).output).toEqual(['True']);
  });
  it('feels gravity: flat, uphill, downhill and across the slope', () => {
    const read = (x, heading) => simulateFor('from microbit import *\nprint(accelerometer.get_x())\nprint(accelerometer.get_y())\nprint(accelerometer.get_z())', { ...ramp.arena, start: { x, y: 50, heading } }).output.map(Number);
    const near = (got, want) => got.forEach((v, k) => expect(Math.abs(v - want[k])).toBeLessThanOrEqual(21));
    near(read(20, 0), [0, 0, -1024]);
    near(read(100, 0), [0, 350, -962]);
    near(read(100, Math.PI), [0, -350, -962]);
    near(read(100, Math.PI / 2), [-350, 0, -962]);
    expect((pitchAt(ramp.arena, { x: 100, heading: 0 }) * 180) / Math.PI).toBeCloseTo(20, 5);
  });
  it('leaves random numbers as they were', () => {
    const roll = (extra) => simulateFor(`from microbit import *\nimport random\n${extra}print(random.randint(1, 1000))`, ARENA).output.at(-1);
    expect(roll('accelerometer.get_y()\n')).toBe(roll(''));
  });
  it.each([['wall', wall], ['ramp', ramp]])('%s: the example passes wherever the obstacle is, and timed driving does not', (_id, m) => {
    expect(runMission(m.solution, m).result.passed).toBe(true);
    // Correct for the first arena only: drives for a fixed time while pretending to use the sensor.
    const read = m.id === 'wall' ? 'distance_cm()' : 'tilt()', ms = m.id === 'wall' ? 5500 : 6000;
    const timed = `${m.starter.split('print(')[0]}wheels(102)\nfor i in range(10):\n    ${read}\nsleep(${ms})\nwheels(77)\n`;
    const { state, result } = runMission(timed, m);
    expect(result.checks.filter((c) => !c.ok).map((c) => c.id)).toEqual(['variant']);
    expect(smartHint({ code: timed, mission: m, run: state }).title).toMatch(/moved/);
  });
  it('gives a hint for each way a sensor mission can go wrong', () => {
    const hint = (m, body) => { const code = m.starter.split('print(')[0] + body; return smartHint({ code, mission: m, run: runMission(code, m).state }).title; };
    expect(hint(wall, 'wheels(102)\nsleep(1000)\nwheels(77)')).toBe('Keep measuring');
    expect(hint(wall, 'wheels(102)\nwhile True:\n    distance_cm()\n    sleep(20)')).toBe('Hit the wall');
    expect(hint(wall, 'wheels(102)\nwhile distance_cm() > 40:\n    sleep(20)\nwheels(77)')).toBe('Too far away');
    expect(hint(ramp, 'wheels(102)\nwhile tilt() < 200:\n    sleep(20)\nwheels(77)')).toBe('Not at the top yet');
    expect(hint(ramp, 'wheels(102)\nwhile True:\n    tilt()\n    sleep(20)')).toBe('Drove past the top');
    const code = wall.solution.replace('from machine import time_pulse_us\n', '');
    expect(smartHint({ code, mission: wall, run: simulateFor(code, wall.arena) }).levels[2]).toBe('from machine import time_pulse_us');
  });
  it('keeps the lab finished for learners who had finished it, and opens sensors after the loop mission', () => {
    expect(CORE_MISSIONS.map((m) => m.id)).toEqual(['hello', 'servos', 'dock', 'corner', 'button', 'patrol']);
    expect([wall, ramp].map((m) => missionUnlocked(m, { button: {} }))).toEqual([true, true]);
    expect([wall, ramp].map((m) => missionUnlocked(m, { hello: {} }))).toEqual([false, false]);
    const all = Object.fromEntries(MISSIONS.map((m) => [m.id, {}])), { patrol: _p, ...noPatrol } = all;
    expect(nextMission('ramp', noPatrol).id).toBe('patrol'); // not "every mission done" yet
    expect(nextMission('hello', { hello: {} }).id).toBe('servos');
    expect(nextMission('ramp', all)).toBe(null);
    expect(missionUnlocked(MISSIONS[0], {})).toBe(true);
    expect(missionUnlocked(MISSIONS[1], {})).toBe(false);
  });
});
