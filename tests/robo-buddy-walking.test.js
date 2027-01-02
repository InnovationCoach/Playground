/** Robo-Buddy walking robot: missions, simulator, and the real robot program run with stand-in hardware. */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MISSIONS, runMission, cleanLab, CODE_LIMIT } from '../src/features/pbl/programs/roboBuddy/missions.js';
import { gaitPoses, runWalk, forwardCm, turnedDeg } from '../src/features/pbl/programs/roboBuddy/walkSim.js';
import { cleanSetup, coachReady, COACH_ITEMS, configFile, movesLocked, SERVO_IDS, SERVO_PORTS, unsafeForRobot } from '../src/features/pbl/programs/roboBuddy/setup.js';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const HEAD = 'from microbit import *\nfrom robobuddy import *\n';
const measured = { measured: SERVO_IDS, limits: Object.fromEntries(SERVO_IDS.map((id) => [id, [60, 120]])), number: 23 };

describe('walking missions', () => {
  it.each(MISSIONS.map((m) => [m.id, m]))('%s: the solution passes, the starter does not, and it may run on the robot', (_id, m) => {
    const good = runMission(m.solution, m);
    expect(good.error, good.error?.message).toBeNull();
    expect(good.checks.filter((c) => !c.ok)).toEqual([]);
    expect(runMission(m.starter, m).passed).toBe(false);
    expect(unsafeForRobot(m.solution)).toBeNull();
    expect(m.solution.length).toBeLessThan(CODE_LIMIT);
    expect(m.hints).toHaveLength(3);
  });

  it('covers the eight walking skills and never mentions wheels', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['centre', 'trim', 'shift', 'step', 'turn', 'wave', 'moods', 'alarm']);
    expect(JSON.stringify(MISSIONS)).not.toMatch(/wheel|rover|drive/i);
  });

  it('keeps saved work small enough to store and drops unknown missions', () => {
    const d = cleanLab({ mission: 'dock', code: Object.fromEntries([...MISSIONS.map((m) => [m.id, 'x'.repeat(9999)]), ['dock', 'x']]), done: ['step', 'dock'] });
    expect(d.mission).toBe('centre');
    expect(d.done).toEqual(['step']);
    expect(JSON.stringify(d).length).toBeLessThan(32000);
  });
});

describe('walking simulator', () => {
  const go = (line) => runWalk(`${HEAD}stand()\n${line}`, { maxMs: 60000 });
  it('moves the right way for each built-in move', () => {
    expect(forwardCm(go('walk(6)'))).toBeGreaterThan(5);
    expect(forwardCm(go('back(6)'))).toBeLessThan(-5);
    expect(Math.abs(turnedDeg(go('walk(6)')))).toBeLessThan(5);
    expect(turnedDeg(go('turn_left(4)'))).toBeGreaterThan(50);
    expect(turnedDeg(go('turn_right(4)'))).toBeLessThan(-50);
    expect(go('wave(3)').body.fallen).toBe(false);
  });
  it('goes nowhere if the hips swing with both feet down, and falls if it leans too far', () => {
    const shuffle = go('for i in range(4):\n    move(110, 110, 90, 90, 300)\n    move(70, 70, 90, 90, 300)');
    expect(Math.abs(forwardCm(shuffle))).toBeLessThan(0.1);
    expect(runWalk(`${HEAD}move(90, 90, 125, 125, 400)`, { limits: { lf: [45, 135], rf: [45, 135] } }).body.fallen).toBe(true);
  });
});

describe('robot setup', () => {
  it('uses the chosen ports and starts each servo with a small range', () => {
    expect(SERVO_PORTS.map((s) => [s.id, s.port])).toEqual([['lh', 8], ['rh', 12], ['lf', 13], ['rf', 14]]);
    const d = cleanSetup(null);
    expect(d.limits.lh).toEqual([80, 100]);
    expect(movesLocked(d)).toMatch(/Measure the safe range/);
    expect(movesLocked(cleanSetup(measured))).toBeNull();
    expect(cleanSetup({ limits: { lh: [0, 180] } }).limits.lh).toEqual([45, 135]);
  });
  it('needs every coach item, a name and a time', () => {
    const items = COACH_ITEMS.map((c) => c.id);
    expect(coachReady(cleanSetup({ coach: { items, name: 'Khun Nok', at: 5 } }))).toBe(true);
    expect(coachReady(cleanSetup({ coach: { items: items.slice(1), name: 'Khun Nok', at: 5 } }))).toBe(false);
    expect(coachReady(cleanSetup({ coach: { items, name: '', at: 5 } }))).toBe(false);
  });
  it('blocks code that would skip the safety limits', () => {
    expect(unsafeForRobot(`${HEAD}pin8.write_analog(20)`)).toMatch(/pin8/);
    expect(unsafeForRobot(`${HEAD}import machine`)).toMatch(/module/);
    expect(unsafeForRobot('from microbit import *\nservo("lh", 90)')).toMatch(/robobuddy/);
    expect(unsafeForRobot(`${HEAD}# pin8 is the left hip\nprint("pin8")`)).toBeNull();
  });
});

const hasPython = spawnSync('python3', ['--version']).status === 0;
describe.skipIf(!hasPython)('robot program (firmware/robobuddy.py)', () => {
  const PORT = { 8: 'lh', 12: 'rh', 13: 'lf', 14: 'rf' };
  const robot = (scenario, setup = measured, trims = {}) => {
    const r = spawnSync('python3', [at('./fixtures/robo-buddy/run_firmware.py'), at('../src/features/pbl/programs/roboBuddy/firmware')],
      { input: JSON.stringify({ config: configFile(setup, trims), ...scenario }), encoding: 'utf8' });
    expect(r.stderr).toBe('');
    return JSON.parse(r.stdout);
  };
  const beat = (from, to) => Array.from({ length: Math.floor((to - from) / 300) + 1 }, (_, i) => [from + i * 300, 'RB1,H']);
  const replies = (o) => o.sent.map((s) => s[1]);

  it('does not move until button A is pressed', () => {
    const o = robot({ program: `${HEAD}center()`, a: [3000], end: 6000 });
    expect(o.writes[0][0]).toBeGreaterThanOrEqual(3000);
    expect(robot({ program: `${HEAD}center()`, end: 6000 }).writes).toEqual([]);
  });

  it('holds every angle inside the measured limits, whatever the code asks for', () => {
    const o = robot({ program: `${HEAD}trim(15, -15, 15, -15)\nmove(180, 0, 180, 0, 300)`, a: [10], end: 5000 });
    for (const [, , angle] of o.writes) { expect(angle).toBeGreaterThanOrEqual(59); expect(angle).toBeLessThanOrEqual(121); }
  });

  it('stops for button B and for Stop from SPARK, then sends nothing more to the servos', () => {
    for (const how of [{ b: [2000] }, { radio: [[2000, 'RB1,STOP']] }]) {
      const o = robot({ program: `${HEAD}while True:\n    walk(4)`, a: [10], end: 8000, ...how });
      expect(Math.max(...o.writes.map((w) => w[0]))).toBeLessThan(2060);
      expect(o.releases.filter((r) => r[0] >= 2000).map((r) => r[1])).toEqual(expect.arrayContaining([8, 12, 13, 14]));
      expect(replies(o).some((m) => m.startsWith('RB2,STOPPED'))).toBe(true);
    }
  });

  it('lets the servos go when the program crashes', () => {
    const o = robot({ program: `${HEAD}stand()\nbroken`, a: [10], end: 4000 });
    expect(o.releases.length).toBeGreaterThanOrEqual(4);
    expect(replies(o).join(' ')).toMatch(/NameError/);
  });

  it('live control: ignores moves until armed, and stops within about a second if SPARK goes quiet', () => {
    expect(robot({ live: true, radio: [[100, 'RB1,S,0,95']], end: 2000 }).writes).toEqual([]);
    const o = robot({ live: true, radio: [[100, 'RB1,ARM'], ...beat(200, 2000), [300, 'RB1,G,forward,20,400,20,18']].sort((a, b) => a[0] - b[0]), end: 9000 });
    const last = Math.max(...o.writes.map((w) => w[0]));
    expect(last).toBeGreaterThan(1900);
    expect(last).toBeLessThan(3100);
    expect(replies(o)).toContain('RB2,STOPPED,link lost');
  });

  it('live control: sets one servo, applies trim and a reversed servo', () => {
    const o = robot({ live: true, radio: [[100, 'RB1,ARM'], [200, 'RB1,S,0,100'], ...beat(150, 1500)].sort((a, b) => a[0] - b[0]), end: 1600 }, { ...measured, reversed: ['lh'] }, { lh: 4 });
    const lh = o.writes.filter((w) => w[1] === 8).at(-1)[2];
    expect(Math.abs(lh - 76)).toBeLessThan(1.1); // 180 - (100 + 4)
  });

  it.each(['forward', 'back', 'left', 'right', 'wave'])('%s: the robot and the simulator use the same poses', (kind) => {
    const name = { forward: 'walk', back: 'back', left: 'turn_left', right: 'turn_right', wave: 'wave' }[kind];
    const o = robot({ program: `${HEAD}${name}(3, 400)`, a: [10], end: 30000 });
    const now = { lh: 90, rh: 90, lf: 90, rf: 90 };
    const seen = [];
    for (const [, pin, angle] of o.writes) { now[PORT[pin]] = angle; seen.push(SERVO_IDS.map((id) => now[id])); }
    let from = 0;
    for (const pose of gaitPoses(kind, 3, 400)) {
      const hit = seen.findIndex((s, i) => i >= from && s.every((v, k) => Math.abs(v - pose[k]) < 1.1));
      expect(hit, `${kind} pose ${pose}`).toBeGreaterThanOrEqual(0);
      from = hit;
    }
  });
});

it('the link program only passes messages on and never sends its own heartbeat', () => {
  const link = readFileSync(at('../src/features/pbl/programs/roboBuddy/firmware/link.py'), 'utf8');
  expect(link).not.toMatch(/RB1,H/);
  expect(link).toMatch(/startswith\('RB1,'\)/);
});
