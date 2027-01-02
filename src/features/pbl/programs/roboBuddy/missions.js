/** Walking Robot Lab missions. Each one is checked by running the code on the simulated robot. */
import { runWalk, forwardCm, turnedDeg, offLevel, liftedMs } from './walkSim.js';
import { SERVO_IDS } from './setup.js';

const HEAD = 'from microbit import *\nfrom robobuddy import *\n';
const runs = (s) => ({ id: 'error', ok: !s.error, label: 'Code runs without errors' });
const upright = (s) => ({ id: 'upright', ok: !s.body.fallen, label: 'The robot does not fall over' });
const level = (s) => ({ id: 'level', ok: !s.body.fallen && offLevel(s) <= 1.5, label: 'Finishes standing level' });
const faceAt = (s, t) => s.log.faces.filter((f) => f.t <= t).at(-1)?.key ?? null;
const beepsIn = (s, a, b) => s.log.beeps.filter((t) => t >= a && t < b).length;
const during = (t, a, b) => t >= a && t < b;

export const MISSIONS = [
  {
    id: 'centre', title: 'Centre at 90°', maxMs: 4000,
    story: 'A servo has to sit at exactly 90° before you screw on its horn. Then it can turn the same amount both ways.',
    goal: 'Send all four servos to 90°.',
    words: ['servo("lh", 90)', 'center()'],
    starter: `${HEAD}
# lh = left hip, rh = right hip, lf = left foot, rf = right foot
servo("lh", 90)
# Now centre the other three
`,
    solution: `${HEAD}
center()`,
    hints: ['You need one line for each servo: lh, rh, lf and rf.', 'Copy servo("lh", 90) and change the name inside the quotes.', 'center() does all four at once, with no trim.'],
    check: ([s]) => [runs(s), { id: 'all', ok: s.log.centred || SERVO_IDS.every((id) => s.log.told.some((w) => w.id === id) && s.told[id] === 90), label: 'All four servos are told 90°' }]
  },
  {
    id: 'trim', title: 'Trim it level', maxMs: 5000, hornError: { lh: 0, rh: 3, lf: -4, rf: 2 },
    story: 'Horns only fit in certain positions, so each joint ends up a few degrees out. Trim is a small correction that is added every time.',
    goal: 'Read each joint’s real angle beside the robot, then trim until all four read 90°.',
    words: ['trim(lh, rh, lf, rf)', 'stand()'],
    starter: `${HEAD}
# Order: left hip, right hip, left foot, right foot
trim(0, 0, 0, 0)
stand()
`,
    solution: `${HEAD}
trim(0, -3, 4, -2)
stand()`,
    hints: ['Run it once and read the four real angles.', 'If a joint reads 93°, it is 3° too far. Its trim is the opposite: -3.', 'The right hip reads 93 and the left foot reads 86. One needs -3 and the other needs 4.'],
    check: ([s]) => [runs(s), { id: 'used', ok: s.log.trimUsed, label: 'Uses trim()' }, { id: 'small', ok: Object.values(s.trim).every((v) => Math.abs(v) <= 5), label: 'Every trim is within ±5°' }, level(s)]
  },
  {
    id: 'shift', title: 'Shift weight', maxMs: 12000,
    story: 'Before a foot can lift, the body has to lean over the other one. Both feet tilt the same way to make the robot lean.',
    goal: 'Lean right for 1 second, lean left for 1 second, then stand level. Keep the hips at 90°.',
    words: ['move(lh, rh, lf, rf, ms)', 'pause(ms)'],
    starter: `${HEAD}
stand()
# Feet above 90 lean the robot to its right
move(90, 90, 95, 95, 500)
pause(1000)
# Now lean left, then stand level
`,
    solution: `${HEAD}
stand()
move(90, 90, 108, 108, 500)
pause(1000)
move(90, 90, 72, 72, 800)
pause(1000)
stand()`,
    hints: ['5° is not enough to lift a foot. Try a bigger lean, but stay under 30°.', 'To lean left, both feet go below 90 by the same amount.', 'Try 108 for right and 72 for left, with pause(1000) after each.'],
    check: ([s]) => [runs(s), { id: 'left-up', ok: liftedMs(s, 'L') >= 900, label: 'Left foot stays up for 1 second' }, { id: 'right-up', ok: liftedMs(s, 'R') >= 900, label: 'Right foot stays up for 1 second' },
      { id: 'hips', ok: s.log.poses.every((p) => p.pose[0] === 90 && p.pose[1] === 90), label: 'Hips stay at 90°' }, upright(s), level(s)]
  },
  {
    id: 'step', title: 'Take steps', maxMs: 30000,
    story: 'Walking is a loop: lean onto one foot, swing the hips, lean onto the other foot, swing back.',
    goal: 'Walk at least 5 cm forward, pointing nearly straight, and finish standing level.',
    words: ['for i in range(3):', 'move(...)', 'stand()'],
    starter: `${HEAD}
stand()
move(90, 90, 108, 108, 400)        # lean right: left foot lifts
move(110, 110, 108, 108, 400)      # swing hips: left foot goes forward
# Lean left, keeping the hips at 110
# Swing the hips to 70: the right foot goes forward
# Repeat the pattern, then stand()
`,
    solution: `${HEAD}
stand()
move(90, 90, 108, 108, 400)
for i in range(3):
    move(110, 110, 108, 108, 400)
    move(110, 110, 72, 72, 400)
    move(70, 70, 72, 72, 400)
    move(70, 70, 108, 108, 400)
move(90, 90, 108, 108, 400)
stand()`,
    hints: ['Only swing the hips while a foot is up. If both feet are down they scuff and go nowhere.', 'The loop has four moves: swing to 110, lean left, swing to 70, lean right.', 'After the loop, straighten the hips to 90 while one foot is still up, then stand().'],
    check: ([s]) => [runs(s), { id: 'own', ok: !s.log.helpers.size, label: 'Uses your own move() steps, not walk()' }, upright(s), { id: 'far', ok: forwardCm(s) >= 5, label: 'Walks at least 5 cm forward' },
      { id: 'straight', ok: Math.abs(turnedDeg(s)) <= 15, label: 'Still points nearly straight ahead' }, level(s)]
  },
  {
    id: 'turn', title: 'Turn left', maxMs: 30000,
    story: 'If one leg takes long steps and the other takes none, the robot turns instead of going straight.',
    goal: 'Turn left by about 90° (75° to 105°) and finish level.',
    words: ['def name():', 'move(...)'],
    starter: `${HEAD}
def turn_step():
    move(90, 90, 108, 108, 400)    # lean right
    move(110, 90, 108, 108, 400)   # only the left hip swings
    move(110, 90, 72, 72, 400)     # lean left, onto the left foot
    move(70, 90, 72, 72, 400)      # the body turns left

stand()
turn_step()
# How many turn steps make about 90 degrees?
stand()
`,
    solution: `${HEAD}
def turn_step():
    move(90, 90, 108, 108, 400)
    move(110, 90, 108, 108, 400)
    move(110, 90, 72, 72, 400)
    move(70, 90, 72, 72, 400)

stand()
turn_step()
turn_step()
move(70, 90, 108, 108, 400)
move(90, 90, 108, 108, 400)
stand()`,
    hints: ['Run it once and read how far the robot turned.', 'One turn step is about 40°. How many fit into 90°?', 'Call turn_step() twice. Lean right before you straighten the left hip, so it does not scuff.'],
    check: ([s]) => [runs(s), { id: 'own', ok: !s.log.helpers.size, label: 'Uses your own move() steps, not turn_left()' }, upright(s), { id: 'angle', ok: turnedDeg(s) >= 75 && turnedDeg(s) <= 105, label: 'Turns left between 75° and 105°' }, level(s)]
  },
  {
    id: 'wave', title: 'Wave a leg', maxMs: 15000,
    story: 'Robo-Buddy says hello by standing on its right foot and waving its left leg.',
    goal: 'Keep the left foot up, swing the left hip from side to side three times, then stand level.',
    words: ['for i in range(3):', 'move(...)'],
    starter: `${HEAD}
stand()
move(90, 90, 108, 108, 400)   # left foot is up
display.show(Image.HAPPY)
# Swing only the left hip, three times

stand()
`,
    solution: `${HEAD}
stand()
move(90, 90, 108, 108, 400)
display.show(Image.HAPPY)
for i in range(3):
    move(110, 90, 108, 108, 250)
    move(70, 90, 108, 108, 250)
move(90, 90, 108, 108, 250)
stand()`,
    hints: ['Keep both foot angles at 108 the whole time, so the left foot stays up.', 'Inside the loop, move the left hip to 110 and then to 70.', 'Straighten the left hip to 90 before stand().'],
    check([s]) {
      const up = s.log.lifts.filter((l) => l.up === 'L');
      const hips = s.log.poses.filter((p) => up.some((l) => p.t >= l.from && p.t <= (l.to ?? s.t))).map((p) => Math.sign(Math.trunc((p.pose[0] - 90) / 10))).filter(Boolean);
      const swings = hips.filter((h, i) => h !== hips[i - 1]).length;
      return [runs(s), { id: 'own', ok: !s.log.helpers.size, label: 'Uses your own move() steps, not wave()' }, { id: 'swings', ok: swings >= 6, label: 'Left leg swings out and back 3 times in the air' }, upright(s), level(s)];
    }
  },
  {
    id: 'moods', title: 'Pet moods', maxMs: 14000,
    runs: [(t) => ({ light: during(t, 8000, 11000) ? 220 : 60, touch: during(t, 12000, 12400) })],
    test: 'The checker waits 8 seconds, shines a light for 3 seconds, then touches the head at 12 seconds.',
    story: 'Your pet gets hungrier over time. Light feeds it, and a touch on the gold logo makes it happy.',
    goal: 'Start happy, show a different face when hunger reaches 65, recover after light, and show a third face when petted.',
    words: ['light()', 'petted()', 'if / else', 'pause(ms)'],
    starter: `${HEAD}
hunger = 20
while True:
    hunger = hunger + 5
    # If light() is over 150, take 20 off hunger (never below 0)

    if hunger >= 65:
        display.show(Image.SAD)
    else:
        display.show(Image.HAPPY)
    # If petted(), show a heart for a moment

    pause(500)
`,
    solution: `${HEAD}
hunger = 20
while True:
    hunger = hunger + 5
    if light() > 150:
        hunger = max(0, hunger - 20)
    if hunger >= 65:
        display.show(Image.SAD)
    else:
        display.show(Image.HAPPY)
    if petted():
        display.show(Image.HEART)
        pause(600)
    pause(300)`,
    hints: ['Put the light check before you choose the face.', 'max(0, hunger - 20) takes 20 away but stops at zero.', 'A long pause can miss a quick touch. Use a shorter pause, and show Image.HEART when petted() is True.'],
    check([s]) {
      const start = faceAt(s, 1500), hungry = faceAt(s, 7900), fed = faceAt(s, 11900);
      const pet = s.log.faces.filter((f) => f.t >= 12000 && f.t <= 13000).some((f) => f.key !== start && f.key !== hungry);
      return [runs(s), { id: 'start', ok: Boolean(start), label: 'Starts with a face' }, { id: 'hungry', ok: Boolean(hungry) && hungry !== start, label: 'Shows a different face when hungry' },
        { id: 'fed', ok: Boolean(start) && fed === start, label: 'Light feeds it and the first face comes back' }, { id: 'petted', ok: Boolean(start) && pet, label: 'Shows a third face when petted' }];
    }
  },
  {
    id: 'alarm', title: 'Smart alarm', maxMs: 12000,
    runs: [
      (t) => ({ touch: during(t, 5000, 5300) || during(t, 6000, 6300) || during(t, 7000, 7300) }),
      (t) => ({ distance: during(t, 6000, 7500) ? 10 : 80 })
    ],
    test: 'The checker runs it twice: once with 3 touches from 5 seconds, once with a hand at 10 cm after 6 seconds.',
    story: 'The alarm must be easy to stop on purpose and hard to stop by accident.',
    goal: 'Ring after 3 seconds. Stop only after 3 touches, or a hand within 15 cm.',
    words: ['running_time()', 'beep()', 'petted()', 'distance()'],
    starter: `${HEAD}
display.show(Image.ASLEEP)
while running_time() < 3000:
    pause(20)

touches = 0
ringing = True
while ringing:
    display.show(Image.SURPRISED)
    beep()
    # Count touches with petted()
    # Stop ringing after 3 touches, or when distance() is 15 or less
    pause(100)

display.show(Image.HAPPY)
`,
    solution: `${HEAD}
display.show(Image.ASLEEP)
while running_time() < 3000:
    pause(20)

touches = 0
ringing = True
while ringing:
    display.show(Image.SURPRISED)
    beep()
    if petted():
        touches = touches + 1
    if touches >= 3 or distance() <= 15:
        ringing = False
    pause(100)

display.show(Image.HAPPY)`,
    hints: ['petted() is True once for each new touch. Add 1 to touches when it is.', 'Set ringing = False to leave the loop.', 'Join the two rules with or: touches >= 3 or distance() <= 15.'],
    check([touch, hand]) {
      return [runs(touch.error ? touch : hand), { id: 'quiet', ok: !beepsIn(touch, 0, 2900), label: 'Quiet before 3 seconds' }, { id: 'rings', ok: beepsIn(touch, 2900, 4500) > 0, label: 'Rings after 3 seconds' },
        { id: 'two', ok: beepsIn(touch, 6400, 7000) > 0, label: 'Keeps ringing after only 2 touches' }, { id: 'three', ok: beepsIn(touch, 2900, 4500) > 0 && !beepsIn(touch, 7700, 13000), label: 'Stops after 3 touches' },
        { id: 'hand', ok: beepsIn(hand, 5000, 6000) > 0 && !beepsIn(hand, 6700, 13000), label: 'Stops for a hand within 15 cm' }];
    }
  }
];
export const MISSION_IDS = MISSIONS.map((m) => m.id);
export const CODE_LIMIT = 3000;

export function runMission(code, mission) {
  const states = (mission.runs || [undefined]).map((inputs) => runWalk(code, { maxMs: mission.maxMs, hornError: mission.hornError, inputs }));
  const checks = mission.check(states);
  return { state: states[0], error: states.find((s) => s.error)?.error || null, checks, passed: checks.every((c) => c.ok) };
}

export function cleanLab(d) {
  const code = {};
  for (const id of MISSION_IDS) if (typeof d?.code?.[id] === 'string') code[id] = d.code[id].slice(0, CODE_LIMIT);
  return {
    mission: MISSION_IDS.includes(d?.mission) ? d.mission : MISSION_IDS[0],
    code,
    done: MISSION_IDS.filter((id) => Array.isArray(d?.done) && d.done.includes(id)),
    onRobot: MISSION_IDS.filter((id) => Array.isArray(d?.onRobot) && d.onRobot.includes(id))
  };
}
