/**
 * Smart hints for the Robot Lab. Hints come from what actually happened:
 * the parser or runtime error, the simulator log and the mission checks.
 * Each hint has three levels: 1 a nudge, 2 points at the line and the maths,
 * 3 shows example code.
 */
import { MAX_SPEED_CM_S, TRACK_CM, STOP_VALUE, FORWARD_VALUE, BACKWARD_VALUE, US_PER_CM, distanceAhead } from './robotSim.js';
import { missionHelpers } from './missions.js';

const SPIN_RAD_S = (2 * MAX_SPEED_CM_S) / TRACK_CM;
const QUARTER_MS = Math.round((Math.PI / 2 / SPIN_RAD_S) * 1000);
const servoPins = [0, 1, 2, 16];
const deg = (r) => Math.round((r * 180) / Math.PI);

function lineOf(code, n) { return (code.split('\n')[n - 1] || '').trim(); }

/** Hints for a Python error. */
export function errorHint(err, code) {
  const n = err.line;
  const src = n ? lineOf(code, n) : '';
  const at = n ? `line ${n}` : 'your code';
  const h = { kind: 'error', line: n, tone: 'fix' };
  switch (err.hint) {
    case 'colon':
      return { ...h, title: 'Missing colon', levels: [
        `Python needs a special symbol at the end of lines that start a block (if, else, while, for, def).`,
        `Look at the end of ${at}: \`${src}\`. It needs a colon (:).`,
        `${src.replace(/\s*$/, '')}:`
      ] };
    case 'indent':
      return { ...h, title: 'Indentation', levels: [
        'Python uses spaces at the start of a line to know which lines belong inside a loop, if or def.',
        `Check the spaces at the start of ${at}. Lines inside a block need 4 more spaces than the line with the colon. Lines after the block go back out.`,
        'Example:\nwhile True:\n    display.show(1)   # 4 spaces: inside the loop\n    sleep(500)\ndisplay.clear()       # back out: after the loop'
      ] };
    case 'typo-keyword':
      return { ...h, title: 'Spelling', levels: [
        `A Python keyword on ${at} looks misspelt.`,
        `\`${err.found}\` is not a Python word. Did you mean \`${err.suggestion}\`?`,
        src.replace(err.found, err.suggestion)
      ] };
    case 'single-equals':
      return { ...h, title: '= or ==?', levels: [
        'In Python one = stores a value and two == compares values.',
        `On ${at}, you are asking a question, so use == (is equal to).`,
        src.replace(/([^=!<>])=([^=])/, '$1==$2')
      ] };
    case 'orphan-else':
      return { ...h, title: 'else without if', levels: [
        'An else (or elif) must line up exactly under its if.',
        `The else on ${at} has no if at the same indentation above it. Check the spaces at the start of both lines.`,
        'if button_a.is_pressed():\n    display.show(Image.YES)\nelse:\n    display.show(Image.NO)'
      ] };
    case 'paren':
      return { ...h, title: 'Brackets', levels: [
        'Every ( needs a matching ).',
        `Count the brackets on ${at}: \`${src}\`.`,
        'Each function call looks like name(arguments), for example pin0.write_analog(77)'
      ] };
    case 'string':
      return { ...h, title: 'Unfinished text', levels: [
        'Text (a string) must start and end with the same quote mark.',
        `On ${at} a string is missing its closing quote.`,
        'display.scroll("HELLO")'
      ] };
    case 'str-plus-int':
      return { ...h, title: 'Text plus number', levels: [
        'Python cannot add text and a number directly.',
        `On ${at}, turn the number into text first with str().`,
        'display.scroll("Speed " + str(20))'
      ] };
    case 'not-callable':
      return { ...h, title: 'Missing brackets or extra brackets', levels: [
        `Something on ${at} is being used like a function, but it is not one.`,
        `Check \`${src}\`. Only functions get brackets after their name.`,
        'display.show(Image.HAPPY)   # Image.HAPPY has no brackets'
      ] };
    case 'analog-range':
      return { ...h, title: 'Value out of range', levels: [
        'write_analog() only accepts 0 to 1023.',
        `You wrote ${err.value} on ${at}. For servos: ${STOP_VALUE} = stop, ${FORWARD_VALUE} = full forward, ${BACKWARD_VALUE} = full backward.`,
        `pin0.write_analog(${FORWARD_VALUE})`
      ] };
    case 'image-string':
      return { ...h, title: 'Image pattern', levels: [
        'A custom Image needs 5 rows of 5 brightness digits.',
        'Use digits 0-9 and separate the rows with colons.',
        'display.show(Image("09090:99999:99999:09990:00900"))'
      ] };
    default:
      break;
  }
  if (err.kind === 'NameError') {
    const name = err.name || '';
    const needsImport = /^(display|Image|button_[ab]|accelerometer|pin\d+|sleep|running_time)$/.test(name);
    if (needsImport) {
      return { ...h, title: 'Library not imported', levels: [
        `Python does not know \`${name}\` yet. It comes from the micro:bit library.`,
        'Your first line should import everything from the microbit library.',
        'from microbit import *'
      ] };
    }
    if (name === 'time_pulse_us' || name === 'machine') {
      return { ...h, title: 'Library not imported', levels: [
        `Python does not know \`${name}\` yet. It is not in the microbit library.`,
        'time_pulse_us comes from a library called machine. Import it near the top.',
        'from machine import time_pulse_us'
      ] };
    }
    return { ...h, title: 'Unknown name', levels: [
      `Python does not know the name \`${name}\` on ${at}.`,
      err.suggestion ? `Did you mean \`${err.suggestion}\`? Names must match exactly, including capitals.` : 'Check the spelling and capitals, and make sure you create a variable before you use it.',
      err.suggestion ? src.replace(name, err.suggestion) : `${name} = 0   # create it first`
    ] };
  }
  if (err.kind === 'AttributeError') {
    return { ...h, title: 'Unknown command', levels: [
      `Something after a dot on ${at} does not exist.`,
      err.suggestion ? `Did you mean \`.${err.suggestion}\`?` : 'Check the spelling of the part after the dot.',
      err.suggestion ? src.replace(err.name || '', err.suggestion) : 'display.show(...)  display.scroll(...)  pin0.write_analog(...)'
    ] };
  }
  return { ...h, title: err.kind || 'Error', levels: [
    `Python stopped on ${at}: ${err.message}`,
    `Read ${at} carefully: \`${src}\`.`,
    'Compare it with the example code for this mission, one character at a time.'
  ] };
}

function lastServoValues(s) {
  return Object.fromEntries(servoPins.map((p) => [p, s.pins[p].value]));
}

/** Hints for a mission check that failed. */
export function missionHint(mission, s, code) {
  const r = mission.check(s, mission);
  if (r.passed) return null;
  const f = r.failed;
  const { travelled } = missionHelpers;
  const d = travelled(s);
  const h = { kind: 'mission', tone: 'think', check: f };
  const vals = lastServoValues(s);
  const wroteValues = [...new Set(s.log.writes.filter((w) => w.servo).map((w) => w.value))];

  if (f === 'import') return { ...h, title: 'Start with the library', levels: ['The micro:bit commands live in a library.', 'Line 1 should import it.', 'from microbit import *'] };
  if (f === 'display') return { ...h, title: 'Use the LED face', levels: ['Nothing appeared on the LEDs yet.', 'display.show() shows a picture or one character. display.scroll() scrolls text.', 'display.show(Image.HAPPY)\ndisplay.scroll("TEAM 7")'] };

  if (mission.id === 'wall') {
    const gap = Math.round(distanceAhead(mission.arena, s.robot));
    const loop = `wheels(${FORWARD_VALUE})\nwhile distance_cm() > 12:\n    sleep(20)\nwheels(${STOP_VALUE})`;
    if (f === 'sense') return { ...h, title: 'Keep measuring', levels: ['One measurement is only true for a moment. The wall gets closer while you drive.', 'Put distance_cm() in the question of a while loop, so the robot measures again and again. If it always gives a number below 0, no echo came back: send the click on pin13 first, then time pin14.', loop] };
    if (f === 'crash') return { ...h, title: 'Hit the wall', levels: ['The robot was still driving when it reached the wall.', `Leave the loop while there is still room, then write ${STOP_VALUE} to the wheels straight away. At ${MAX_SPEED_CM_S} cm/s, a sleep(500) in the loop means 10 cm without looking.`, loop] };
    if (f === 'gap') return { ...h, title: gap > 20 ? 'Too far away' : 'Too close', levels: [`Your robot stopped ${gap} cm from the wall. It should be 5 to 20 cm.`, 'Change the number you compare distance_cm() with. That number is your threshold.', loop] };
    if (f === 'variant') return { ...h, title: 'The wall moved', levels: ['Your code works here, but not when the wall is somewhere else.', 'Look for a fixed sleep() that decides how far you drive. Let the sensor decide instead.', loop] };
  }
  if (mission.id === 'ramp') {
    const loops = `while tilt() < 200:   # flat\n    sleep(20)\nwhile tilt() > 200:   # climbing\n    sleep(20)\nwheels(${STOP_VALUE})`;
    if (f === 'sense') return { ...h, title: 'Keep feeling the tilt', levels: ['One reading only tells you about that moment.', 'Read the tilt inside a while loop, so the robot notices when the ground changes.', loops] };
    if (f === 'crash') return { ...h, title: 'Drove past the top', levels: ['The robot climbed the ramp and kept going to the far wall.', `You need a second loop that runs while the robot is tilted. When it ends, the ground is flat again: write ${STOP_VALUE}.`, loops] };
    if (f === 'climb') return { ...h, title: 'Not at the top yet', levels: ['The robot stopped before the top of the ramp.', 'On the ramp the tilt is about 350. Keep driving while tilt() is above 200.', loops] };
    if (f === 'park') return { ...h, title: 'Too far from the edge', levels: ['The robot parked more than 25 cm past the edge.', `At ${MAX_SPEED_CM_S} cm/s, sleep(500) is 10 cm. Shorten any sleep() after the ramp.`, loops] };
    if (f === 'variant') return { ...h, title: 'The ramp moved', levels: ['Your code works here, but not when the ramp is somewhere else.', 'Look for a fixed sleep() that decides how far you drive. Let the tilt decide instead.', loops] };
  }

  if (f === 'periods') {
    const missing = servoPins.filter((p) => s.log.periods[p] !== 20);
    return { ...h, title: 'Servo timing', levels: [
      'A servo listens for a pulse every 20 ms. Each servo pin must be told its period.',
      `Pins still missing a 20 ms period: ${missing.map((p) => `pin${p}`).join(', ')}.`,
      missing.map((p) => `pin${p}.set_analog_period(20)`).join('\n')
    ] };
  }
  if (f === 'writes' || f === 'stop') {
    const legacy = wroteValues.some((v) => v === 90 || v === 180);
    return { ...h, title: 'The stop value', levels: [
      legacy ? 'Angles like 90 and 180 are for position servos. These wheels are continuous servos: they read pulse length, not angle.' : 'Every servo needs a pulse that means stop.',
      `Stop is a 1.5 ms pulse in a 20 ms period. 1.5 / 20 = 0.075 of the period, and 0.075 x 1023 = ${STOP_VALUE}. ${wroteValues.length ? `You wrote: ${wroteValues.join(', ')}.` : ''}`,
      servoPins.map((p) => `pin${p}.write_analog(${STOP_VALUE})`).join('\n')
    ] };
  }
  if (f === 'still') return { ...h, title: 'Too eager', levels: ['The robot moved, but this mission only arms the servos.', `A value other than ${STOP_VALUE} makes a wheel turn. Last values: ${servoPins.map((p) => `pin${p}=${vals[p]}`).join(', ')}.`, `Write ${STOP_VALUE} to all four pins.`] };

  if (f === 'moved') return { ...h, title: 'The robot did not move', levels: [
    'The wheels need a pulse longer than 1.5 ms to drive forward.',
    `Full forward is a 2 ms pulse: 2 / 20 x 1023 = ${FORWARD_VALUE}. Did you write it to all four wheels, and set the 20 ms period first?`,
    `for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(${FORWARD_VALUE})\nsleep(1000)`
  ] };
  if (f === 'turned') return { ...h, title: 'No turn yet', levels: [
    'To spin, the two sides must move in opposite directions.',
    `Left wheels (pin0, pin2) backward = ${BACKWARD_VALUE}, right wheels (pin1, pin16) forward = ${FORWARD_VALUE} spins the robot left.`,
    `drive(${BACKWARD_VALUE}, ${FORWARD_VALUE}, ${QUARTER_MS})   # quarter turn left`
  ] };

  if (f === 'stop' || f === 'stops') {
    return { ...h, title: 'The robot never stops', levels: [
      f === 'stops' ? 'When button A is released, the robot should get a stop command.' : 'A micro:bit keeps sending the last pulse it was given, so the wheels keep turning.',
      f === 'stops' ? `Put the stop values in the else part of your if, so the wheels get ${STOP_VALUE} whenever A is not held.` : `After your sleep(), write ${STOP_VALUE} to all four servo pins.`,
      f === 'stops' ? `    else:\n        for p in [pin0, pin1, pin2, pin16]:\n            p.write_analog(${STOP_VALUE})` : `for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(${STOP_VALUE})`
    ] };
  }

  if (mission.id === 'dock' && (f === 'zone' || f === 'crash')) {
    const target = mission.arena.zone.x + mission.arena.zone.w / 2 - mission.arena.start.x;
    const short = s.robot.x < mission.arena.zone.x;
    const ms = Math.round((target / MAX_SPEED_CM_S) * 1000);
    return { ...h, title: short ? 'Not far enough' : 'Overshot the dock', levels: [
      `Your robot travelled ${Math.round(d)} cm${s.log.collisions ? ' and hit the wall' : ''}. The dock centre is ${Math.round(target)} cm from the start.`,
      `Time = distance / speed. ${Math.round(target)} cm / ${MAX_SPEED_CM_S} cm per second = ${(target / MAX_SPEED_CM_S).toFixed(1)} s. sleep() counts milliseconds, so multiply by 1000.${s.log.collisions && !servoPins.every((p) => vals[p] === STOP_VALUE) ? ' Also, the robot never got a stop command.' : ''}`,
      `sleep(${ms})\nfor p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(${STOP_VALUE})`
    ] };
  }

  if (mission.id === 'corner' && (f === 'zone' || f === 'crash')) {
    const turnPts = s.trail.filter((p) => Math.abs(p.omega) > 0.5);
    const turnedDeg = turnPts.length ? deg(s.robot.heading - mission.arena.start.heading) : 0;
    return { ...h, title: 'Check the turn and the distances', levels: [
      `Your robot turned ${turnedDeg} degrees in total and travelled ${Math.round(d)} cm. The path is 60 cm east, a left quarter turn, then 50 cm north.`,
      `The robot spins at ${SPIN_RAD_S.toFixed(2)} rad/s. A quarter turn is 1.571 rad, so 1.571 / ${SPIN_RAD_S.toFixed(2)} = ${(QUARTER_MS / 1000).toFixed(3)} s. North 50 cm at ${MAX_SPEED_CM_S} cm/s is 2.5 s.`,
      `drive(102, 102, 3000)\ndrive(${BACKWARD_VALUE}, ${FORWARD_VALUE}, ${QUARTER_MS})\ndrive(102, 102, 2500)\ndrive(77, 77, 0)`
    ] };
  }

  if (mission.id === 'button') {
    if (f === 'reads') return { ...h, title: 'Check the button again and again', levels: ['The program has to keep looking at the button, forever.', 'Put the if inside a while True: loop, with a short sleep() at the end of the loop.', 'while True:\n    if button_a.is_pressed():\n        ...\n    sleep(20)'] };
    if (f === 'waits') return { ...h, title: 'Moving too early', levels: ['The robot started moving before anyone pressed A.', `Only write ${FORWARD_VALUE} inside the if button_a.is_pressed(): part, never before the loop.`, `if button_a.is_pressed():\n    for p in [pin0, pin1, pin2, pin16]:\n        p.write_analog(${FORWARD_VALUE})`] };
    if (f === 'drives') return { ...h, title: 'Button pressed, no drive', levels: ['When A is held, nothing moves yet.', `Inside the if, write ${FORWARD_VALUE} to the four servo pins.`, `    if button_a.is_pressed():\n        for p in [pin0, pin1, pin2, pin16]:\n            p.write_analog(${FORWARD_VALUE})`] };
  }

  if (mission.id === 'patrol') {
    if (f === 'loop') return { ...h, title: 'Use a loop', levels: ['A square is the same move four times.', 'for side in range(4): repeats its indented lines 4 times.', `for side in range(4):\n    drive(102, 102, 2500)\n    drive(${BACKWARD_VALUE}, ${FORWARD_VALUE}, ${QUARTER_MS})`] };
    const st = mission.arena.start;
    const off = Math.hypot(s.robot.x - st.x, s.robot.y - st.y);
    return { ...h, title: f === 'crash' ? 'Crashed into the crate' : 'Not back home yet', levels: [
      `Your robot travelled ${Math.round(d)} cm and finished ${Math.round(off)} cm from the start, facing ${deg(s.robot.heading) % 360} degrees.`,
      `Each side is 50 cm: 50 / ${MAX_SPEED_CM_S} = 2.5 s = 2500 ms. Each quarter turn takes ${QUARTER_MS} ms. If the turns are too short or long, the error adds up four times.`,
      `for side in range(4):\n    drive(102, 102, 2500)\n    drive(${BACKWARD_VALUE}, ${FORWARD_VALUE}, ${QUARTER_MS})\ndrive(77, 77, 0)`
    ] };
  }

  const failed = r.checks.find((c) => !c.ok);
  return { ...h, title: 'Almost there', levels: [`Not yet: ${failed.label.toLowerCase()}.`, 'Run it again and watch the robot path and the wheel meters.', 'Compare your code with the starter comments.'] };
}

/** The best hint for the current situation. */
export function smartHint({ code, mission, run }) {
  if (!run) return { kind: 'idle', tone: 'think', title: 'Press Run first', levels: ['Press Run to test your code on the robot. I will look at what happens and help from there.', mission.goal, mission.starter.trim()] };
  if (run.error) return errorHint(run.error, code);
  const m = missionHint(mission, run, code);
  if (m) return m;
  return { kind: 'done', tone: 'win', title: 'Mission complete', levels: ['Your code passes every check.', 'Stretch: can you make it shorter with a loop or a function?', 'Try changing the speed: what happens to your timing at write_analog(90)?'] };
}

const TOPICS = [
  { keys: ['sensor', 'ultrasonic', 'echo', 'sonar', 'time_pulse', 'wall'], answer: `The distance sensor needs two steps: a short click on pin13 (write_digital(1), then 0), then time_pulse_us(pin14, 1) to time the echo. Divide by ${US_PER_CM} to get cm. Measure inside a while loop, because the distance changes as you drive.` },
  { keys: ['tilt', 'accelerometer', 'ramp', 'slope', 'get_y', 'abs('], answer: 'accelerometer.get_y() is close to 0 on flat ground and grows on a slope. abs() makes it positive either way. Compare it with a number in between, like 200, to tell flat from tilted.' },
  { keys: ['sleep', 'wait', 'pause', 'millisecond', ' ms', 'time', 'how long'], answer: 'sleep(ms) pauses the program while the wheels keep doing what you last told them. 1000 ms = 1 second. To drive a distance: time (s) = distance (cm) / speed (cm/s), then x 1000 for ms.' },
  { keys: ['speed', 'distance', 'how far', 'cm', 'fast'], answer: `At full speed (${FORWARD_VALUE}) the rover moves ${MAX_SPEED_CM_S} cm per second. distance = speed x time, so 1 second = ${MAX_SPEED_CM_S} cm, 2.5 seconds = ${MAX_SPEED_CM_S * 2.5} cm.` },
  { keys: ['turn', 'angle', 'degree', 'radian', 'spin', 'rotate', 'left', 'right'], answer: `Turn by running the two sides in opposite directions. Left side backward (${BACKWARD_VALUE}) and right side forward (${FORWARD_VALUE}) spins left at ${SPIN_RAD_S.toFixed(2)} rad/s, so 90 degrees takes about ${QUARTER_MS} ms. Swap the sides to turn right.` },
  { keys: ['servo', 'analog', 'pulse', 'period', '77', '102', '51', 'pwm', 'value'], answer: `Servos read a pulse every 20 ms. write_analog(0-1023) sets the pulse as a share of the period: ${BACKWARD_VALUE} = 1 ms full backward, ${STOP_VALUE} = 1.5 ms stop, ${FORWARD_VALUE} = 2 ms full forward. Always set_analog_period(20) first.` },
  { keys: ['backward', 'reverse', 'back up'], answer: `Write ${BACKWARD_VALUE} to all four servo pins to reverse at full speed. Values between ${BACKWARD_VALUE} and ${STOP_VALUE} reverse more slowly.` },
  { keys: ['stop', 'brake', 'keeps going', 'never stops'], answer: `The micro:bit keeps sending the last value. To stop, write ${STOP_VALUE} to all four servo pins after your sleep().` },
  { keys: ['while', 'forever', 'loop forever', 'repeat forever'], answer: 'while True: repeats its indented lines forever. Put a short sleep() inside so the micro:bit has time to breathe, and so you can read buttons again and again.' },
  { keys: ['for', 'range', 'repeat', 'loop'], answer: 'for i in range(4): runs its indented lines 4 times, with i = 0, 1, 2, 3. Great for shapes like a square.' },
  { keys: ['button', 'press', 'input'], answer: 'button_a.is_pressed() is True while A is held. button_a.was_pressed() is True once after a click. Check them inside a while True loop. Use the A and B buttons under the arena while your code runs.' },
  { keys: ['display', 'show', 'scroll', 'image', 'led', 'picture', 'face'], answer: 'display.show(Image.HAPPY) shows a picture, display.scroll("HI") scrolls text, display.clear() turns the LEDs off. Make your own: Image("09090:99999:99999:09990:00900").' },
  { keys: ['def', 'function'], answer: 'def name(inputs): creates your own command. Indent the lines inside it, then call it like name(102, 102, 1000). Functions stop you repeating the same four write_analog lines.' },
  { keys: ['if', 'else', 'condition', 'elif'], answer: 'if question: runs its indented lines only when the question is True. else: runs when it is False. Use == to compare, and finish each line with a colon.' },
  { keys: ['indent', 'space', 'tab'], answer: 'Lines inside a loop, if or def start with 4 more spaces than the line with the colon. The Tab key in the editor inserts 4 spaces for you.' },
  { keys: ['import', 'library'], answer: 'from microbit import * gives you display, Image, buttons, pins and sleep. It goes on line 1.' },
  { keys: ['wheel', 'pin', 'which'], answer: 'Wheels: pin0 = front left, pin1 = front right, pin2 = rear left, pin16 = rear right. The left pair is 0 and 2, the right pair is 1 and 16.' }
];

/** Answer a learner's typed question, mixing topic help with what went wrong. */
export function answerQuestion(question, { code, mission, run }) {
  const q = ` ${String(question || '').toLowerCase()} `;
  const topic = TOPICS.find((t) => t.keys.some((k) => q.includes(k)));
  const stuck = /(why|wrong|not work|doesn|isn|stuck|help|error|broken|fix|what do i do|next)/.test(q);
  const hint = smartHint({ code, mission, run });
  if (topic && !stuck) return { text: topic.answer, hint: null };
  if (topic && stuck) return { text: topic.answer, hint };
  if (stuck || !q.trim()) return { text: null, hint };
  return { text: "I'm your robot coach, so I can help with this mission's code: try asking about turning, speed, servos, loops, buttons or errors.", hint };
}
