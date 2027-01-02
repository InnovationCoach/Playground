/**
 * One robot's setup: radio number, measured angle limits, servo directions,
 * fitted sensors and the coach check. Trims stay in the Gait Lab's own data,
 * so there is one saved set of trims.
 *
 * Board facts are from INEX's PROJECT:BIT sheet (ProjectBit_Info190609.pdf):
 * servo ports P8, P12, P13 and P14; servo power from the screw terminal
 * (5-7.4 V) or the adapter jack; one power source at a time. Which servo goes
 * in which port is this program's standard, chosen by the Platform Lead.
 */
import { int, bool, idList, text } from '../tools/kit.js';

export const BOARD_PDF = 'https://inex.co.th/store/manual/ProjectBit_Info190609.pdf';
export const SERVO_PORTS = [
  { id: 'lh', label: 'Left hip', port: 8, kind: 'hip' },
  { id: 'rh', label: 'Right hip', port: 12, kind: 'hip' },
  { id: 'lf', label: 'Left foot', port: 13, kind: 'foot' },
  { id: 'rf', label: 'Right foot', port: 14, kind: 'foot' }
];
export const SERVO_IDS = SERVO_PORTS.map((s) => s.id);
/** No sketch or slider can go past these. They match the clamp in firmware/robobuddy.py. */
export const HARD_LIMIT = [45, 135];
/** Until a servo's own range is measured it may only move this far from 90. */
export const START_LIMIT = [80, 100];
/** A foot has to tip at least this far to lift the other one. ESTIMATE until a real robot is built. */
export const MIN_ROOM = 15;

export const COACH_ITEMS = [
  { id: 'battery', label: '4×AA pack is on the blue screw terminal: red to +, black to −. The board switch is OFF.' },
  { id: 'usb', label: 'No USB cable is plugged into the robot while the pack is connected.' },
  { id: 'servos', label: 'Four 180° servos are in ports 8, 12, 13 and 14: brown to ⊖, red to +V, orange to SV.' },
  { id: 'bare', label: 'No bare wires are touching, and nothing else is in the servo ports.' },
  { id: 'clear', label: 'The robot is on a flat surface away from the edge, and fingers are clear.' }
];
const COACH_IDS = COACH_ITEMS.map((c) => c.id);
export const SENSORS = [
  { id: 'touch', label: 'Head touch sensor on P0', without: 'Use the gold logo on the micro:bit instead.' },
  { id: 'distance', label: 'Distance sensor: Trig P2, Echo P16 (3.3 V type)', without: 'The alarm stops with 3 touches only.' }
];

export function cleanSetup(d) {
  const limits = {};
  for (const id of SERVO_IDS) {
    const raw = Array.isArray(d?.limits?.[id]) ? d.limits[id] : START_LIMIT;
    limits[id] = [int(raw[0], HARD_LIMIT[0], 90) ?? START_LIMIT[0], int(raw[1], 90, HARD_LIMIT[1]) ?? START_LIMIT[1]];
  }
  const items = idList(d?.coach?.items, COACH_IDS);
  return {
    number: int(d?.number, 1, 200),
    limits,
    measured: idList(d?.measured, SERVO_IDS),
    reversed: idList(d?.reversed, SERVO_IDS),
    sensors: idList(d?.sensors, SENSORS.map((s) => s.id)),
    hip: int(d?.hip, 10, 30) ?? 20,
    foot: int(d?.foot, 10, 25) ?? 18,
    speed: int(d?.speed, 200, 1000) ?? 500,
    tested: idList(d?.tested, ['forward', 'back', 'left', 'right', 'wave']),
    coach: { items, name: text(d?.coach?.name, 40), at: int(d?.coach?.at, 0, Number.MAX_SAFE_INTEGER) }
  };
}

export const coachReady = (s) => s.coach.items.length === COACH_IDS.length && s.coach.name.trim().length > 1 && Boolean(s.coach.at);

/** Changing what was checked undoes the coach check. */
export const clearCoach = (s) => ({ ...s, coach: { items: [], name: '', at: null } });

/** How far a pair of servos can swing the same amount both ways. */
export const roomFor = (s, a, b) => Math.min(...[a, b].flatMap((id) => [s.limits[id][1] - 90, 90 - s.limits[id][0]]));

/** Why the walking moves are still locked, or null when they can run. */
export function movesLocked(s) {
  const left = SERVO_PORTS.filter((p) => !s.measured.includes(p.id));
  if (left.length) return `Measure the safe range first: ${left.map((p) => p.label.toLowerCase()).join(', ')}.`;
  if (roomFor(s, 'lf', 'rf') < MIN_ROOM) return `Each foot needs at least ${MIN_ROOM}° of safe movement both ways to lift the other foot.`;
  if (roomFor(s, 'lh', 'rh') < 10) return 'Each hip needs at least 10° of safe movement both ways to take a step.';
  return null;
}

/** rb_config.py for both micro:bits. Numbers only, so nothing typed by a learner reaches the code. */
export function configFile(setup, trims) {
  const s = cleanSetup(setup);
  const row = (f) => `(${SERVO_IDS.map(f).join(', ')})`;
  return [
    '# Made by SPARK from this robot\'s saved setup. Order: left hip, right hip, left foot, right foot.',
    `NUMBER = ${s.number || 1}`,
    `TRIM = ${row((id) => int(trims?.[id], -15, 15) ?? 0)}`,
    `REVERSED = ${row((id) => (s.reversed.includes(id) ? 1 : 0))}`,
    `LOW = ${row((id) => s.limits[id][0])}`,
    `HIGH = ${row((id) => s.limits[id][1])}`,
    `TOUCH_FITTED = ${s.sensors.includes('touch') ? 'True' : 'False'}`,
    `DISTANCE_FITTED = ${s.sensors.includes('distance') ? 'True' : 'False'}`,
    ''
  ].join('\n');
}

/** Code that would drive the servo pins directly skips the angle limits and Stop, so it never goes to a robot. */
export function unsafeForRobot(code) {
  const bare = code.replace(/#.*$/gm, '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""');
  const pin = bare.match(/\bpin(8|12|13|14)\b/);
  if (pin) return `Your code uses pin${pin[1]} directly. Use servo(), move() or stand() so the angle limits and Stop still work.`;
  if (/\bimport\s+(machine|rb_config|radio)\b|\bfrom\s+(machine|rb_config|radio)\b/.test(bare)) return 'Your code imports a module that can skip the safety limits. Remove that import first.';
  if (/\brobobuddy\s*\.\s*_|\b_(pulse|write|PINS|low|high|s)\b/.test(bare)) return 'Your code reaches inside the Robo-Buddy helper. Use its normal commands instead.';
  if (!/from\s+robobuddy\s+import/.test(bare)) return 'Add "from robobuddy import *" at the top so the robot has its safety limits and Stop.';
  return null;
}
