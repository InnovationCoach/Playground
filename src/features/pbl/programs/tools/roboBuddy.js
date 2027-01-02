/**
 * Hands-on tools for "Robo-Buddy Companion": pure functions, unit-tested in
 * tests/program-tools-robo-buddy.test.js. The UI is RoboBuddyTools.jsx.
 *
 * Content comes from Don's program file (badges, the two pinout versions, the
 * week 7-10 numbers: trim within +/-5 degrees, Hunger >= 65, Energy <= 35,
 * pet +15, feed -20, 3 head touches or a wave within 15 cm, 20 + 10 + 10 trials
 * with 32 of 40 to pass). It is imported as-is and never edited from here.
 *
 * The gait balance view and the pet's timer speeds are a teaching model, not
 * readings from a robot. Where a number is ours and not Don's it says so.
 */
import { ROBO_BUDDY_GAMIFICATION_BADGES, ROBO_BUDDY_PINOUT_GUIDE } from '../../../../../prototypes/DonPBL/roboBuddyProgram.ts';
import { SESSION_XP, int, bool, pick, idList, normalizeBadges, makeEarnedBadges, weekSessions, sessionToolMap } from './kit.js';

export const PROGRAM_ID = 'robo-buddy-companion-2026';
export { SESSION_XP };
export const BADGES = normalizeBadges(ROBO_BUDDY_GAMIFICATION_BADGES, {
  'badge-rb-90deg-whisperer': '🎚️', 'badge-rb-bipedal-walker': '👣', 'badge-rb-tamagotchi-architect': '💗',
  'badge-rb-cad-shellsmith': '📦', 'badge-rb-alarm-guardian': '🔔', 'badge-rb-40test-survivor': '✅', 'badge-rb-adoption-champion': '🏆'
});

/**
 * Two corrections to the micro:bit wiring, from INEX's PROJECT:BIT sheet. The
 * servo ports are printed 8, 12, 13 and 14, not S1-S4, and P8 is already the
 * left hip servo, so the distance sensor's Echo moves to P16, which is free.
 */
const SERVO_PORT = { 'Port S1': 'port 8', 'Port S2': 'port 12', 'Port S3': 'port 13', 'Port S4': 'port 14' };
const fixPin = (pin) => {
  if (/Echo -> P8/.test(pin.pinAssignment)) {
    return { ...pin, pinAssignment: 'Trig -> P2, Echo -> P16', wireColorOrNote: `${pin.wireColorOrNote}. Use a 3.3 V sensor: a 5 V Echo can damage the micro:bit.` };
  }
  return { ...pin, pinAssignment: pin.pinAssignment.replace(/Port S[1-4]/, (m) => SERVO_PORT[m]) };
};
export const PINOUTS = ROBO_BUDDY_PINOUT_GUIDE.map((v) => (v.versionId === 'microbit'
  ? { ...v, powerRuleWarning: `${v.powerRuleWarning} Use one power source at a time: unplug USB from the robot before you switch the battery on.`, pins: v.pins.map(fixPin) }
  : v));

/* ------------------------------------------------------------- Gait lab */

export const SERVOS = [
  { id: 'lh', label: 'Left hip', short: 'LH' },
  { id: 'rh', label: 'Right hip', short: 'RH' },
  { id: 'lf', label: 'Left foot', short: 'LF' },
  { id: 'rf', label: 'Right foot', short: 'RF' }
];
const SERVO_IDS = SERVOS.map((s) => s.id);
export const TRIM_RANGE = 15;
/** Week 7: software trim stays within +/-5 degrees of 90. */
export const TRIM_TARGET = 5;

/**
 * Each move as a loop of phases. `com` is where the body's weight sits, from
 * -1 (over the left foot) to +1 (over the right foot); `lift` is the foot in
 * the air. Forward is Don's 4-phase cycle from week 7; the others reuse the
 * same weight shifts, the way the Otto DIY library does.
 */
export const MOVES = [
  { id: 'forward', label: 'Forward', phases: [
    { label: 'Tilt right foot: weight shifts right', com: 0.7, lift: null, hip: 0 },
    { label: 'Swing left hip forward', com: 0.7, lift: 'L', hip: 1 },
    { label: 'Level, then tilt left foot: weight shifts left', com: -0.7, lift: null, hip: 1 },
    { label: 'Swing right hip forward', com: -0.7, lift: 'R', hip: -1 }
  ] },
  { id: 'backward', label: 'Backward', phases: [
    { label: 'Tilt right foot: weight shifts right', com: 0.7, lift: null, hip: 0 },
    { label: 'Swing left hip back', com: 0.7, lift: 'L', hip: -1 },
    { label: 'Level, then tilt left foot: weight shifts left', com: -0.7, lift: null, hip: -1 },
    { label: 'Swing right hip back', com: -0.7, lift: 'R', hip: 1 }
  ] },
  { id: 'turn-left', label: 'Turn left', phases: [
    { label: 'Tilt right foot: weight shifts right', com: 0.7, lift: null, hip: 0 },
    { label: 'Swing left hip back (short step)', com: 0.7, lift: 'L', hip: -1 },
    { label: 'Tilt left foot: weight shifts left', com: -0.7, lift: null, hip: -1 },
    { label: 'Swing right hip forward (long step)', com: -0.7, lift: 'R', hip: 1 }
  ] },
  { id: 'moonwalk', label: 'Moonwalk', phases: [
    { label: 'Roll onto the right foot edge', com: 0.4, lift: null, hip: 0 },
    { label: 'Slide the left foot across', com: 0.1, lift: null, hip: 0 },
    { label: 'Roll onto the left foot edge', com: -0.4, lift: null, hip: 0 },
    { label: 'Slide the right foot across', com: -0.1, lift: null, hip: 0 }
  ] },
  { id: 'wave', label: 'Wave', phases: [
    { label: 'Tilt right foot: weight shifts right', com: 0.7, lift: null, hip: 0 },
    { label: 'Lift the left foot and wave it up', com: 0.7, lift: 'L', hip: 0 },
    { label: 'Wave it down', com: 0.6, lift: 'L', hip: 0 },
    { label: 'Put the foot down and stand level', com: 0, lift: null, hip: 0 }
  ] }
];
const MOVE_IDS = MOVES.map((m) => m.id);

export function cleanGait(d) {
  const trims = Object.fromEntries(SERVO_IDS.map((id) => [id, int(d?.trims?.[id], -TRIM_RANGE, TRIM_RANGE) ?? 0]));
  return {
    centered: idList(d?.centered, SERVO_IDS),
    trims,
    fromRobot: bool(d?.fromRobot),
    move: pick(d?.move, MOVE_IDS, 'forward')
  };
}

export const trimsInTarget = (trims) => SERVO_IDS.every((id) => Math.abs(trims[id]) <= TRIM_TARGET);

/**
 * Balance model. Foot trims that are off level lean the whole body (1 degree on
 * both feet moves the weight about 1/30 of the way across); hip trims twist the
 * stance and narrow the safe zone. With one foot lifted the weight has to sit
 * past 0.3 on the standing foot's side, or the robot tips. With both feet down
 * it only falls if the weight goes beyond the outer edge of a sole.
 */
export function balanceAt(trims, phase) {
  const lean = (trims.lf + trims.rf) / 30;
  const raw = phase.com + lean;
  const com = Math.max(-1, Math.min(1, raw));
  const twist = Math.abs(trims.lh - trims.rh) / 60;
  const need = 0.3 + twist;
  // With both feet down the soles reach a little past each ankle, so the weight can sit out to 1.3.
  const margin = phase.lift === 'L' ? com - need : phase.lift === 'R' ? -com - need : 1.3 - Math.abs(raw) - twist;
  return { com, margin: Math.round(margin * 100) / 100, stable: margin > 0 };
}

export function gaitReport(d) {
  const move = MOVES.find((m) => m.id === d.move) || MOVES[0];
  const phases = move.phases.map((p) => ({ ...p, ...balanceAt(d.trims, p) }));
  const standing = balanceAt(d.trims, { com: 0, lift: null });
  return {
    move, phases, standing,
    walks: phases.every((p) => p.stable),
    allCentered: d.centered.length === SERVO_IDS.length,
    inTarget: trimsInTarget(d.trims)
  };
}

/** The 90-degree badge: all four servos centred before the horns went on, and our real trims within +/-5. */
export const whispererDone = (d) => d.centered.length === SERVO_IDS.length && d.fromRobot && trimsInTarget(d.trims);

/* ------------------------------------------------------------ Pet brain */

export const MOODS = [
  { id: 'happy', label: 'Happy', face: '😊', rule: 'Nothing is wrong' },
  { id: 'hungry', label: 'Hungry', face: '😋', rule: 'Hunger ≥ 65' },
  { id: 'sleepy', label: 'Sleepy', face: '😴', rule: 'Energy ≤ 35' },
  { id: 'bored', label: 'Bored', face: '😑', rule: 'Happiness ≤ 35' },
  { id: 'alarm', label: 'Alarm Ringing', face: '⏰', rule: 'Timer reaches zero' }
];
const MOOD_IDS = MOODS.map((m) => m.id);
/** Week 8 thresholds are Don's. He gives no number for Bored; 35 mirrors his Sleepy rule and is our assumption. */
export const PET_RULES = { hungryAt: 65, sleepyAt: 35, boredAt: 35, petBoost: 15, feedDrop: 20, restBoost: 25 };
/** How fast the stats drift each second in this simulator. Ours, chosen so a demo takes about a minute. */
export const PET_DRIFT = { hunger: 2, happiness: -1.5, energy: -1 };
export const ALARM_RULES = { touches: 3, waveCm: 15 };

const pct = (v, fallback) => int(v, 0, 100) ?? fallback;

export function cleanPet(d) {
  return {
    hunger: pct(d?.hunger, 20),
    happiness: pct(d?.happiness, 80),
    energy: pct(d?.energy, 80),
    alarm: bool(d?.alarm),
    seen: idList(d?.seen, MOOD_IDS),
    dismissed: idList(d?.dismissed, ['touch', 'wave'])
  };
}

/** One state at a time. The alarm wins, then the most urgent need. */
export function petMood(s) {
  if (s.alarm) return 'alarm';
  if (s.hunger >= PET_RULES.hungryAt) return 'hungry';
  if (s.energy <= PET_RULES.sleepyAt) return 'sleepy';
  if (s.happiness <= PET_RULES.boredAt) return 'bored';
  return 'happy';
}

const clamp100 = (v) => Math.max(0, Math.min(100, Math.round(v)));
const withSeen = (s) => { const m = petMood(s); return s.seen.includes(m) ? s : { ...s, seen: [...s.seen, m] }; };

export function petTick(s, seconds = 1) {
  return withSeen({
    ...s,
    hunger: clamp100(s.hunger + PET_DRIFT.hunger * seconds),
    happiness: clamp100(s.happiness + PET_DRIFT.happiness * seconds),
    energy: clamp100(s.energy + PET_DRIFT.energy * seconds)
  });
}

/** pet = head touch, feed = flashlight on the light sensor, rest = lights off (ours, so Sleepy has a way out). */
export function petAct(s, action) {
  if (action === 'pet') return withSeen({ ...s, happiness: clamp100(s.happiness + PET_RULES.petBoost) });
  if (action === 'feed') return withSeen({ ...s, hunger: clamp100(s.hunger - PET_RULES.feedDrop) });
  if (action === 'rest') return withSeen({ ...s, energy: clamp100(s.energy + PET_RULES.restBoost) });
  if (action === 'ring') return withSeen({ ...s, alarm: true });
  return s;
}

/** Week 9: the alarm stops after 3 head touches OR a hand within 15 cm of the eyes. */
export function alarmDismissedBy({ touches = 0, distanceCm = 200 }) {
  if (touches >= ALARM_RULES.touches) return 'touch';
  if (distanceCm <= ALARM_RULES.waveCm) return 'wave';
  return null;
}

export function petDismiss(s, how) {
  if (!s.alarm || !['touch', 'wave'].includes(how)) return s;
  return withSeen({ ...s, alarm: false, dismissed: s.dismissed.includes(how) ? s.dismissed : [...s.dismissed, how] });
}

/* ------------------------------------------------------ Pinout inspector */

const VERSION_IDS = PINOUTS.map((v) => v.versionId);

export function cleanPinout(d) {
  const version = pick(d?.version, VERSION_IDS, VERSION_IDS[0]);
  const wired = {};
  for (const v of PINOUTS) {
    wired[v.versionId] = [...new Set((Array.isArray(d?.wired?.[v.versionId]) ? d.wired[v.versionId] : [])
      .filter((i) => Number.isInteger(i) && i >= 0 && i < v.pins.length))].sort((a, b) => a - b);
  }
  return { version, wired, battery: bool(d?.battery) };
}

export function pinoutReport(d) {
  const v = PINOUTS.find((x) => x.versionId === d.version);
  const servoPins = v.pins.map((p, i) => ({ p, i })).filter((x) => /servo/i.test(x.p.component)).map((x) => x.i);
  const wired = d.wired[d.version];
  const servosWired = servoPins.some((i) => wired.includes(i));
  return {
    version: v, wiredCount: wired.length, total: v.pins.length,
    /** Servos plugged in while the 4xAA rail is unconfirmed: the one wiring mistake that browns out the board. */
    powerRisk: servosWired && !d.battery,
    ready: wired.length === v.pins.length && d.battery
  };
}

/* ------------------------------------------------------ 40-point scorecard */

/** Week 10: 20 walking, 10 alarm, 10 sensor-care trials; 32 of 40 is the target. */
export const BENCH_PARTS = [
  { id: 'walk', label: 'Part A · Walking', trials: 20, hint: 'Walk across the desk. Log drift, foot slips and stumbles as a fail.' },
  { id: 'alarm', label: 'Part B · Smart alarm', trials: 10, hint: 'Alarm rings, then stops after 3 head touches or a wave within 15 cm.' },
  { id: 'care', label: 'Part C · Sensor care', trials: 10, hint: 'Head touch or flashlight feeding gets the right reaction.' }
];
export const BENCH_TOTAL = BENCH_PARTS.reduce((s, p) => s + p.trials, 0);
export const BENCH_TARGET = 32;

/** Bench Tests 1 and 2, from Don's week 7 and week 8 milestones. */
export const BENCH_CHECKS = [
  { id: 'bt1', short: 'Bench Test 1', label: 'Bench Test 1 · Stand and walk', hint: 'Week 7. Use “Walk 5 steps” and “Turn” above.', items: [
    'All four servos were centred at 90° before the horns went on', 'It stands level, with every trim inside ±5°', 'It walks 5 steps forward without tipping', 'It turns without tipping'
  ] },
  { id: 'bt2', short: 'Bench Test 2', label: 'Bench Test 2 · Pet moods', hint: 'Week 8. Run your own Pet moods program on the robot for this test.', items: [
    'A touch makes it happy', 'A bright light feeds it', 'It shows a hungry face when hunger reaches 65', 'It shows a sleepy face when energy drops to 35'
  ] }
];

/**
 * Each part is a string of one character per trial: '-' not run, 'p' pass, 'f' fail.
 * `<part>By` says who checked each one: 's' student, 'c' coach. Older saved results have
 * no checker, so they count as the student's. It is a note made on the student's screen, not a signed record.
 */
const BENCH_ROWS = [...BENCH_PARTS.map((p) => [p.id, p.trials]), ...BENCH_CHECKS.map((t) => [t.id, t.items.length])];
export function cleanBench(d) {
  const out = { grips: bool(d?.grips) };
  for (const [id, n] of BENCH_ROWS) {
    const raw = typeof d?.[id] === 'string' ? d[id] : '';
    const by = typeof d?.[`${id}By`] === 'string' ? d[`${id}By`] : '';
    const row = Array.from({ length: n }, (_, i) => (raw[i] === 'p' || raw[i] === 'f' ? raw[i] : '-'));
    out[id] = row.join('');
    out[`${id}By`] = row.map((c, i) => (c === '-' ? '-' : by[i] === 'c' ? 'c' : 's')).join('');
  }
  return out;
}

function setMark(d, id, index, result, by) {
  const n = BENCH_ROWS.find((r) => r[0] === id)?.[1];
  if (!n || !Number.isInteger(index) || index < 0 || index >= n || !['-', 'p', 'f'].includes(result)) return d;
  const put = (row, c) => row.slice(0, index) + c + row.slice(index + 1);
  return { ...d, [id]: put(d[id], result), [`${id}By`]: put(d[`${id}By`], result === '-' ? '-' : by === 'c' ? 'c' : 's') };
}
export const setTrial = (d, partId, index, result, by = 's') => (BENCH_PARTS.some((p) => p.id === partId) ? setMark(d, partId, index, result, by) : d);
export const setCheck = (d, testId, index, result, by = 's') => (BENCH_CHECKS.some((t) => t.id === testId) ? setMark(d, testId, index, result, by) : d);
export const benchTestPassed = (d, testId) => /^p+$/.test(d[testId] || '');

/** What goes into the portfolio for one bench test, or for the 40 trials. */
export function benchPortfolioItem(d, id, { trims = null, setup = null } = {}) {
  const word = { '-': 'not run', p: 'pass', f: 'not yet' };
  const by = (row, i) => (row[i] === 'c' ? ', checked by coach' : row[i] === 's' ? ', checked by student' : '');
  const test = BENCH_CHECKS.find((t) => t.id === id);
  let title; let lines;
  if (test) {
    title = `Robo-Buddy ${test.short}: ${benchTestPassed(d, id) ? 'passed' : 'in progress'}`;
    lines = test.items.map((it, i) => `${it}: ${word[d[id][i]]}${by(d[`${id}By`], i)}.`);
  } else {
    const r = benchScore(d);
    title = `Robo-Buddy 40 trials: ${r.pass} of ${r.total} passed`;
    const coach = BENCH_PARTS.reduce((n, p) => n + d[`${p.id}By`].split('c').length - 1, 0);
    lines = [...r.parts.map((p) => `${p.label}: ${p.pass} pass, ${p.fail} fail, ${p.trials - p.pass - p.fail} not run.`), `Target: ${BENCH_TARGET}. Checked by coach: ${coach} of ${r.run} results.`, `Rubber foot grips added: ${d.grips ? 'yes' : 'not yet'}.`];
  }
  if (trims && id !== 'bt2') lines.push(`Trims: ${SERVOS.map((s) => `${s.label.toLowerCase()} ${trims[s.id]}°`).join(', ')}.`);
  if (setup?.coach?.at) lines.push(`Power-on check by ${setup.coach.name}.`);
  return { title, kind: 'data', body: lines.join('\n'), sourceKey: `${PROGRAM_ID}:bench:${id}` };
}

export function benchScore(d) {
  const parts = BENCH_PARTS.map((p) => {
    const s = d[p.id];
    return { ...p, pass: (s.match(/p/g) || []).length, fail: (s.match(/f/g) || []).length };
  });
  const pass = parts.reduce((s, p) => s + p.pass, 0);
  const run = pass + parts.reduce((s, p) => s + p.fail, 0);
  return {
    parts, pass, run, total: BENCH_TOTAL,
    ratePct: run ? Math.round((pass / run) * 100) : 0,
    complete: run === BENCH_TOTAL,
    onTarget: pass >= BENCH_TARGET
  };
}

export const survivorDone = (d) => { const r = benchScore(d); return r.complete && r.onTarget && d.grips; };

/* ----------------------------------------------------------------- Badges */

const AUTO = {
  'badge-rb-90deg-whisperer': (t) => !!t['gait-lab'] && whispererDone(cleanGait(t['gait-lab'])),
  'badge-rb-40test-survivor': (t) => !!t.benchmark && survivorDone(cleanBench(t.benchmark))
};
export const autoBadge = (id) => id in AUTO;
export const earnedBadges = makeEarnedBadges(BADGES, AUTO);

export const TOOLS = [
  { id: 'pinout-inspector', emoji: '🔌', title: 'Hardware & Pinout Inspector', blurb: 'Pick your board, check every wire, and prove the 4xAA battery rail is on.', sessions: [1, 3, 4] },
  { id: 'walking-lab', emoji: '🤖', title: 'Walking Robot Lab', blurb: '8 coding missions for your 4-servo robot. Run them in the simulator, then send your code to the real one.', sessions: [2, ...weekSessions(8)] },
  { id: 'build-guide', emoji: '🧰', title: 'Build Guide', blurb: 'Parts list, wiring diagram and assembly steps, with a check at each step.', sessions: weekSessions(6) },
  { id: 'gait-lab', emoji: '🦿', title: 'Servo Centering & Gait Lab', blurb: 'Centre 4 servos at 90°, tune the trims and watch where the weight goes as it walks.', sessions: [13] },
  { id: 'movement-test', emoji: '🎚️', title: 'Movement Test', blurb: 'Control the real robot: safe range for each servo, trim, then Forward, Backward, Turn and Wave.', sessions: [14] },
  { id: 'pet-brain', emoji: '💗', title: 'Virtual Pet Brain', blurb: 'Hunger, Happiness and Energy drive 5 moods. Then test the alarm dismiss rule.', sessions: weekSessions(9) },
  { id: 'benchmark', emoji: '✅', title: 'Bench Tests & 40 Trials', blurb: 'Record Bench Test 1, Bench Test 2 and the 40 trials beside your robot. 32 passes is the target.', sessions: weekSessions(10) }
];
export const PHASE_TOOLS = {
  explore: ['walking-lab', 'pinout-inspector'],
  empathise: ['pinout-inspector'],
  define: ['pet-brain', 'pinout-inspector'],
  ideate: ['build-guide', 'pinout-inspector', 'gait-lab'],
  prototype: ['walking-lab', 'build-guide', 'movement-test', 'gait-lab', 'pet-brain', 'benchmark'],
  test: ['benchmark', 'movement-test', 'walking-lab', 'gait-lab'],
  share: ['benchmark', 'pet-brain'],
  showcase: ['benchmark', 'pet-brain']
};
/** These tools also save each other's data and portfolio items when opened inside a stage. */
export const STAGE_SAVES = true;
export const SESSION_TOOLS = sessionToolMap(TOOLS);

export const VOCAB = [
  { en: 'servo', th: 'เซอร์โวมอเตอร์', note: 'a motor that turns to an exact angle' },
  { en: 'centre (90°)', th: 'ตั้งให้อยู่ตรงกลาง', note: 'do this before you screw on the horn' },
  { en: 'trim', th: 'ปรับแต่งมุมเล็กน้อย', note: 'a small fix, a few degrees' },
  { en: 'balance', th: 'การทรงตัว' },
  { en: 'sensor', th: 'เซนเซอร์' },
  { en: 'battery pack', th: 'รางแบตเตอรี่' },
  { en: 'hungry', th: 'หิว' },
  { en: 'sleepy', th: 'ง่วง' },
  { en: 'bored', th: 'เบื่อ' },
  { en: 'alarm', th: 'นาฬิกาปลุก' },
  { en: 'pass / fail', th: 'ผ่าน / ไม่ผ่าน' }
];
