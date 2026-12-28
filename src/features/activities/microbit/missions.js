/**
 * Robot Lab missions. Arena units are centimetres, y points up (north),
 * heading 0 points east. Each check() gets the headless run's final state.
 */
import { MAX_SPEED_CM_S, TRACK_CM, US_PER_CM, distanceAhead, simulateFor } from './robotSim.js';

export const SERVO_SETUP = `pin0.set_analog_period(20)
pin1.set_analog_period(20)
pin2.set_analog_period(20)
pin16.set_analog_period(20)`;

/** Walk the AST and report whether any node matches. */
export function astHas(node, pred) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((n) => astHas(n, pred));
  if (node.type && pred(node)) return true;
  return Object.values(node).some((v) => v && typeof v === 'object' && astHas(v, pred));
}

const inZone = (r, z) => r.x >= z.x && r.x <= z.x + z.w && r.y >= z.y && r.y <= z.y + z.h;
const stopped = (s) => Math.abs(s.robot.v) < 0.01 && Math.abs(s.robot.omega) < 0.01;
const travelled = (s) => {
  const pts = [s.trail[0] || s.robot, ...s.trail.slice(1), s.robot];
  return pts.reduce((d, p, k) => (k ? d + Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y) : 0), 0);
};
const posAt = (s, t) => { let p = s.trail[0]; for (const q of s.trail) { if (q.t > t) break; p = q; } return p || s.robot; };
const servoPins = [0, 1, 2, 16];

function result(checks) {
  const failed = checks.find((c) => !c.ok);
  return { passed: !failed, checks, failed: failed?.id || null };
}

export const MISSIONS = [
  {
    id: 'hello',
    title: 'Wake the robot',
    xp: 50,
    story: 'Your rescue rover has a 5x5 LED face. Before it moves, prove the brain works: make the micro:bit show a picture or scroll your crew name.',
    goal: 'Use display.show() or display.scroll().',
    concepts: ['import', 'display'],
    arena: { width: 160, height: 100, start: { x: 80, y: 50, heading: Math.PI / 2 }, obstacles: [] },
    maxTime: 6000,
    starter: `from microbit import *

# Show a picture on the LED face, for example Image.HAPPY
`,
    solution: `from microbit import *

display.show(Image.HAPPY)
display.scroll("READY")`,
    check(s) {
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'import', ok: s.log.imported, label: 'Imports the microbit library' },
        { id: 'display', ok: s.log.displayUsed, label: 'Shows something on the LED face' }
      ]);
    }
  },
  {
    id: 'servos',
    title: 'Power up the servos',
    xp: 75,
    story: 'Each wheel has a continuous servo on pins 0, 1, 2 and 16. A servo reads a pulse every 20 ms: a 1.5 ms pulse means STOP. write_analog() takes 0-1023 as a share of the period, so stop is 1023 x 1.5 / 20, about 77.',
    goal: 'Set all four pins to a 20 ms period and write the stop value, so the robot is armed but stays still.',
    concepts: ['set_analog_period', 'write_analog', 'fractions'],
    arena: { width: 160, height: 100, start: { x: 80, y: 50, heading: Math.PI / 2 }, obstacles: [] },
    maxTime: 3000,
    starter: `from microbit import *

pin0.set_analog_period(20)
# Set the other three servo pins (1, 2 and 16) to 20 ms

# Now write the STOP value to all four pins
`,
    solution: `from microbit import *

${SERVO_SETUP}
pin0.write_analog(77)
pin1.write_analog(77)
pin2.write_analog(77)
pin16.write_analog(77)
display.show(Image.YES)`,
    check(s) {
      const periodsOk = servoPins.every((p) => s.log.periods[p] === 20);
      const wrote = servoPins.every((p) => s.log.writes.some((w) => w.pin === p));
      const allStop = servoPins.every((p) => s.pins[p].value === 77);
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'periods', ok: periodsOk, label: 'All four servo pins use a 20 ms period' },
        { id: 'writes', ok: wrote, label: 'Writes a value to all four servo pins' },
        { id: 'stop', ok: allStop, label: 'Every servo gets the stop value (77)' },
        { id: 'still', ok: travelled(s) < 1, label: 'The robot stays still' }
      ]);
    }
  },
  {
    id: 'dock',
    title: 'Drive to the dock',
    xp: 100,
    story: `The charging dock is 60 cm ahead. At full speed (write 102) the rover moves ${MAX_SPEED_CM_S} cm every second. Work out how long to drive, then stop inside the green dock.`,
    goal: 'Drive forward and stop with the robot centre inside the dock, without crashing.',
    concepts: ['speed = distance / time', 'sleep()'],
    arena: {
      width: 200, height: 100, start: { x: 20, y: 50, heading: 0 },
      zone: { x: 70, y: 35, w: 20, h: 30, label: 'DOCK' },
      obstacles: [{ x: 150, y: 0, w: 12, h: 100 }]
    },
    maxTime: 9000,
    starter: `from microbit import *

${SERVO_SETUP}

# Full speed forward on all four wheels
pin0.write_analog(102)
pin1.write_analog(102)
pin2.write_analog(102)
pin16.write_analog(102)

sleep(1000)   # how many milliseconds for 60 cm?

# Stop all four wheels here
`,
    solution: `from microbit import *

${SERVO_SETUP}
for p in [pin0, pin1, pin2, pin16]:
    p.write_analog(102)
sleep(3000)
for p in [pin0, pin1, pin2, pin16]:
    p.write_analog(77)`,
    check(s, m) {
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'moved', ok: travelled(s) > 10, label: 'The robot drives forward' },
        { id: 'crash', ok: s.log.collisions === 0, label: 'No crashes' },
        { id: 'stop', ok: stopped(s), label: 'The robot stops at the end' },
        { id: 'zone', ok: inZone(s.robot, m.arena.zone), label: 'Stops inside the dock' }
      ]);
    }
  },
  {
    id: 'corner',
    title: 'Turn the corner',
    xp: 125,
    story: `The corridor turns left. Spin on the spot by running the left wheels backward (51) and the right wheels forward (102). The wheels are ${TRACK_CM} cm apart, so the robot spins at ${(2 * MAX_SPEED_CM_S / TRACK_CM).toFixed(2)} radians a second. A quarter turn is pi/2 = 1.571 radians.`,
    goal: 'Drive 60 cm east, turn left 90 degrees, then drive 50 cm north into the beacon.',
    concepts: ['angles in radians', 'differential drive'],
    arena: {
      width: 160, height: 120, start: { x: 30, y: 30, heading: 0 },
      zone: { x: 78, y: 68, w: 24, h: 24, label: 'BEACON' },
      obstacles: [{ x: 0, y: 52, w: 66, h: 68 }, { x: 116, y: 0, w: 44, h: 120 }]
    },
    maxTime: 12000,
    starter: `from microbit import *

${SERVO_SETUP}

def drive(left, right, ms):
    pin0.write_analog(left)
    pin2.write_analog(left)
    pin1.write_analog(right)
    pin16.write_analog(right)
    sleep(ms)

drive(102, 102, 3000)   # 60 cm east
# turn left 90 degrees: how many ms?
# drive 50 cm north
drive(77, 77, 0)        # stop
`,
    solution: `from microbit import *

${SERVO_SETUP}

def drive(left, right, ms):
    pin0.write_analog(left)
    pin2.write_analog(left)
    pin1.write_analog(right)
    pin16.write_analog(right)
    sleep(ms)

drive(102, 102, 3000)
drive(51, 102, 471)
drive(102, 102, 2500)
drive(77, 77, 0)`,
    check(s, m) {
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'turned', ok: s.trail.some((p) => Math.abs(p.omega) > 0.5), label: 'The robot turns' },
        { id: 'crash', ok: s.log.collisions === 0, label: 'No crashes into the walls' },
        { id: 'stop', ok: stopped(s), label: 'The robot stops at the end' },
        { id: 'zone', ok: inZone(s.robot, m.arena.zone), label: 'Stops on the beacon' }
      ]);
    }
  },
  {
    id: 'button',
    title: 'Remote control',
    xp: 150,
    story: 'Rescue teams drive the rover by hand. Write a forever loop: while button A is held the rover drives forward, and when it is released the rover stops. Test it live with the A button under the arena.',
    goal: 'Drive only while button A is pressed. The checker holds A from 1.0 s to 2.5 s.',
    concepts: ['while True loops', 'if / else', 'inputs'],
    arena: { width: 200, height: 100, start: { x: 20, y: 50, heading: 0 }, obstacles: [] },
    maxTime: 4000,
    scriptedInputs: (t) => ({ a: t >= 1000 && t < 2500, b: false }),
    starter: `from microbit import *

${SERVO_SETUP}

while True:
    if button_a.is_pressed():
        display.show(Image.ARROW_E)
        # drive forward
    else:
        display.show(Image.NO)
        # stop
    sleep(20)
`,
    solution: `from microbit import *

${SERVO_SETUP}

def wheels(v):
    for p in [pin0, pin1, pin2, pin16]:
        p.write_analog(v)

while True:
    if button_a.is_pressed():
        wheels(102)
    else:
        wheels(77)
    sleep(20)`,
    check(s, m) {
      const start = m.arena.start;
      const before = posAt(s, 950);
      const during = posAt(s, 2400);
      const end = s.robot;
      const drove = Math.hypot(during.x - before.x, during.y - before.y);
      const after = Math.hypot(end.x - posAt(s, 2700).x, end.y - posAt(s, 2700).y);
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'reads', ok: s.log.pressedChecks > 5, label: 'Keeps checking button A in a loop' },
        { id: 'waits', ok: Math.hypot(before.x - start.x, before.y - start.y) < 2, label: 'Stays still before A is pressed' },
        { id: 'drives', ok: drove > 20, label: 'Drives while A is held' },
        { id: 'stops', ok: after < 2, label: 'Stops when A is released' }
      ]);
    }
  },
  {
    id: 'patrol',
    title: 'Square patrol',
    xp: 200,
    story: 'Guard the supply crate: drive a 50 cm square around it and finish where you started. Four sides, four turns: a for loop saves you writing it all four times.',
    goal: 'Use a for loop to drive a square around the crate and end within 10 cm of the start.',
    concepts: ['for loops', 'functions', 'repeating patterns'],
    arena: {
      width: 170, height: 130, start: { x: 60, y: 40, heading: 0 },
      zone: { x: 50, y: 30, w: 20, h: 20, label: 'START' },
      obstacles: [{ x: 76, y: 56, w: 18, h: 18, kind: 'crate' }]
    },
    maxTime: 16000,
    starter: `from microbit import *

${SERVO_SETUP}

def drive(left, right, ms):
    pin0.write_analog(left)
    pin2.write_analog(left)
    pin1.write_analog(right)
    pin16.write_analog(right)
    sleep(ms)

for side in range(4):
    # drive one 50 cm side, then turn left 90 degrees
    pass

drive(77, 77, 0)
`,
    solution: `from microbit import *

${SERVO_SETUP}

def drive(left, right, ms):
    pin0.write_analog(left)
    pin2.write_analog(left)
    pin1.write_analog(right)
    pin16.write_analog(right)
    sleep(ms)

for side in range(4):
    drive(102, 102, 2500)
    drive(51, 102, 471)
drive(77, 77, 0)`,
    check(s, m) {
      const st = m.arena.start;
      const usesFor = astHas(s.ast, (n) => n.type === 'For');
      const back = Math.hypot(s.robot.x - st.x, s.robot.y - st.y);
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'loop', ok: usesFor, label: 'Uses a for loop' },
        { id: 'crash', ok: s.log.collisions === 0, label: 'No crashes into the crate' },
        { id: 'distance', ok: travelled(s) > 150, label: 'Drives all four sides (at least 150 cm)' },
        { id: 'stop', ok: stopped(s), label: 'The robot stops at the end' },
        { id: 'home', ok: back < 10, label: 'Finishes within 10 cm of the start' }
      ]);
    }
  },
  // Sensor missions. They open after "Remote control", which teaches the loop they
  // need, and don't count toward finishing the lab (coreMissions below).
  {
    id: 'wall',
    title: 'Stop before the wall',
    xp: 200,
    sensor: 'distance',
    after: 'button',
    story: `Your rover now has an ultrasonic distance sensor on its front bumper, like a bat's ears. It sends a click and times the echo: every ${US_PER_CM} microseconds is 1 cm. In a collapsed building nobody can tell you where the wall is, so a timed sleep() will not work.`,
    goal: 'Drive forward and stop between 5 and 20 cm from the wall. The checker then moves the wall and tries your code again.',
    concepts: ['ultrasonic sensor', 'while loops', 'thresholds'],
    arena: { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, obstacles: [{ x: 150, y: 0, w: 12, h: 100 }] },
    variants: [
      { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, obstacles: [{ x: 100, y: 0, w: 12, h: 100 }] },
      { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, obstacles: [{ x: 190, y: 0, w: 12, h: 100 }] }
    ],
    maxTime: 12000,
    starter: `from microbit import *
from machine import time_pulse_us

${SERVO_SETUP}

def wheels(v):
    for p in [pin0, pin1, pin2, pin16]:
        p.write_analog(v)

def distance_cm():
    pin13.write_digital(1)          # send a click...
    pin13.write_digital(0)
    echo = time_pulse_us(pin14, 1)  # ...and time the echo
    return echo / ${US_PER_CM}

print(distance_cm())   # look at the console: how far is the wall?

# Drive forward (102)
# Keep measuring while the wall is far away
# Stop (77) when it is close
`,
    solution: `from microbit import *
from machine import time_pulse_us

${SERVO_SETUP}

def wheels(v):
    for p in [pin0, pin1, pin2, pin16]:
        p.write_analog(v)

def distance_cm():
    pin13.write_digital(1)
    pin13.write_digital(0)
    echo = time_pulse_us(pin14, 1)
    return echo / ${US_PER_CM}

wheels(102)
while distance_cm() > 12:
    sleep(20)
wheels(77)`,
    check(s, m) {
      const gap = distanceAhead(m.arena, s.robot);
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'sense', ok: s.log.echoes > 5, label: 'Keeps measuring the distance while it drives' },
        { id: 'moved', ok: travelled(s) > 10, label: 'The robot drives forward' },
        { id: 'crash', ok: s.log.collisions === 0, label: 'No crashes' },
        { id: 'stop', ok: stopped(s), label: 'The robot stops at the end' },
        { id: 'gap', ok: gap >= 5 && gap <= 20, label: 'Stops 5 to 20 cm from the wall' },
        { id: 'variant', ok: s.variantsOk !== false, label: 'Still works when the wall is moved' }
      ]);
    }
  },
  {
    id: 'ramp',
    title: 'Climb and park',
    xp: 200,
    sensor: 'tilt',
    after: 'button',
    story: 'The micro:bit can feel which way is down. Its accelerometer is built in, so there is nothing to wire. On flat ground accelerometer.get_y() is close to 0. On a slope it grows: about 350 on this 20 degree ramp. The sign depends on which way the board is mounted, so use abs().',
    goal: 'Drive up the ramp and stop on the flat top, within 25 cm of the edge. The checker then moves the ramp and tries your code again.',
    concepts: ['accelerometer', 'abs()', 'two-step logic'],
    arena: { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, ramp: { x: 70, w: 60, deg: 20 }, obstacles: [] },
    variants: [
      { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, ramp: { x: 45, w: 50, deg: 20 }, obstacles: [] },
      { width: 220, height: 100, start: { x: 20, y: 50, heading: 0 }, ramp: { x: 95, w: 70, deg: 20 }, obstacles: [] }
    ],
    maxTime: 14000,
    starter: `from microbit import *

${SERVO_SETUP}

def wheels(v):
    for p in [pin0, pin1, pin2, pin16]:
        p.write_analog(v)

def tilt():
    return abs(accelerometer.get_y())

print(tilt())   # look at the console: what is it on flat ground?

wheels(102)
while tilt() < 200:    # flat: keep driving until the ramp starts
    sleep(20)
display.show(Image.ARROW_N)

# Keep driving while the robot is tilted
# Stop when it is flat again
`,
    solution: `from microbit import *

${SERVO_SETUP}

def wheels(v):
    for p in [pin0, pin1, pin2, pin16]:
        p.write_analog(v)

def tilt():
    return abs(accelerometer.get_y())

wheels(102)
while tilt() < 200:
    sleep(20)
display.show(Image.ARROW_N)
while tilt() > 200:
    sleep(20)
sleep(500)
wheels(77)
display.show(Image.HAPPY)`,
    check(s, m) {
      const past = s.robot.x - (m.arena.ramp.x + m.arena.ramp.w);
      return result([
        { id: 'error', ok: !s.error, label: 'Code runs without errors' },
        { id: 'sense', ok: s.log.tiltReads > 5, label: 'Keeps reading the tilt while it drives' },
        { id: 'crash', ok: s.log.collisions === 0, label: 'No crashes' },
        { id: 'climb', ok: past >= 0, label: 'Reaches the top of the ramp' },
        { id: 'stop', ok: stopped(s), label: 'The robot stops at the end' },
        { id: 'park', ok: past >= 0 && past <= 25, label: 'Parks within 25 cm of the top edge' },
        { id: 'variant', ok: s.variantsOk !== false, label: 'Still works when the ramp is moved' }
      ]);
    }
  }
];

/** The six missions that finish the lab. Sensor missions are extra, so nobody who finished loses it. */
export const CORE_MISSIONS = MISSIONS.filter((m) => !m.sensor);

/** A mission opens after the one before it, or after the one it names. */
export function missionUnlocked(mission, done) {
  const needs = mission.after || MISSIONS[MISSIONS.indexOf(mission) - 1]?.id;
  return !needs || Boolean(done[needs]);
}

/** The next mission to offer: the first open one after this that isn't done, else any open one. */
export function nextMission(currentId, done) {
  const at = MISSIONS.findIndex((m) => m.id === currentId);
  const order = [...MISSIONS.slice(at + 1), ...MISSIONS.slice(0, at)];
  return order.find((m) => !done[m.id] && missionUnlocked(m, done)) || null;
}

/**
 * Run a learner's code for the mission check. Sensor missions also run it with the
 * wall or ramp somewhere else, so only code that uses the sensor can pass.
 */
export function runMission(code, mission) {
  const run = (arena) => simulateFor(code, arena, { maxMs: mission.maxTime, inputs: mission.scriptedInputs });
  const state = run(mission.arena);
  if (mission.variants && !state.error && mission.check(state, mission).passed) {
    state.variantsOk = mission.variants.every((arena) => { const s = run(arena); return !s.error && mission.check(s, { ...mission, arena }).passed; });
  }
  return { state, result: state.error ? null : mission.check(state, mission) };
}

export const missionHelpers = { travelled, posAt, inZone, stopped };
