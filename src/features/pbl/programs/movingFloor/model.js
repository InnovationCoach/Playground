/** Energy rules for the moving floor. Pure functions, tested in tests/moving-floor.test.js. */
import { CAPACITOR_F, CLAMP_V, GRAVITY, LED_MIN_V, LED_POWER_W, LIMITS, SAFE_MAX_V, captureShare } from './assumptions.js';

export const METHODS = ['induction', 'piezo', 'thermal'];
export const LAB_RUNS = [10, 20, 50];

const number = (v) => (v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const within = (v, { min, max, start }) => { const n = number(v); return n === null ? start : Math.min(max, Math.max(min, n)); };

/** Most energy a footstep can give: mass x 9.81 x travel in metres. */
export const stepEnergyJ = (massKg, travelMm) => massKg * GRAVITY * (travelMm / 1000);
export const capacitorJ = (volts, farads = CAPACITOR_F) => 0.5 * farads * volts * volts;
export const capacitorVolts = (joules, farads = CAPACITOR_F) => Math.sqrt((2 * Math.max(0, joules)) / farads);

export const cleanSetup = (d) => ({
  method: METHODS.includes(d?.method) ? d.method : 'induction',
  massKg: Math.round(within(d?.massKg, LIMITS.massKg)),
  travelMm: Math.round(within(d?.travelMm, LIMITS.travelMm) * 2) / 2,
  steps: Math.round(within(d?.steps, LIMITS.steps))
});

/** What the simulated floor does. Stored energy can never pass the energy put in, or the clamp. */
export function simulate(setup, shares = captureShare) {
  const s = cleanSetup(setup);
  const inJ = stepEnergyJ(s.massKg, s.travelMm) * s.steps;
  const share = Math.min(1, Math.max(0, number(shares[s.method]) ?? 0));
  const caughtJ = inJ * share;
  const storedJ = Math.min(caughtJ, inJ, capacitorJ(CLAMP_V));
  const volts = capacitorVolts(storedJ);
  return { ...s, inJ, storedJ, volts, efficiencyPct: inJ > 0 ? (storedJ / inJ) * 100 : 0, clamped: caughtJ > storedJ, ledSeconds: ledSeconds(volts) };
}

/** Energy above the LED's lowest working voltage, used at a dim glow. */
export const ledSeconds = (volts) => (volts <= LED_MIN_V ? 0 : (capacitorJ(volts) - capacitorJ(LED_MIN_V)) / LED_POWER_W);

/** A reading the student typed from the real build. Impossible or unsafe readings are refused with a reason. */
export function checkReading(value, { steps, massKg, travelMm }) {
  const volts = number(value);
  if (volts === null) return { ok: false, state: 'empty', message: 'Type the number on your multimeter.' };
  if (volts < 0) return { ok: false, state: 'wrong', message: 'A minus sign means the meter leads are swapped. Ask your coach before you change them.' };
  if (volts >= SAFE_MAX_V) return { ok: false, state: 'stop', message: `Stop. ${SAFE_MAX_V} V or more is not safe for this build. Do not touch it. Call your coach.` };
  if (volts > CLAMP_V + 0.5) return { ok: false, state: 'stop', message: `Stop. The clamp should hold about ${CLAMP_V} V. Ask your coach to check it.` };
  const storedJ = capacitorJ(volts), inJ = stepEnergyJ(massKg, travelMm) * steps;
  if (storedJ > inJ) return { ok: false, state: 'wrong', message: 'This stores more energy than the steps gave. That is impossible. Check the meter and try again.' };
  return { ok: true, state: 'ok', volts, storedJ, efficiencyPct: inJ > 0 ? (storedJ / inJ) * 100 : 0 };
}

/** Does a typed table value match one of the student's own tests? Rounding is fine. */
export function matchesTest(tests, method, field, typed) {
  const n = number(typed);
  if (n === null) return 'empty';
  const own = tests.filter((t) => t.method === method).map((t) => simulate(t));
  if (!own.length) return 'no-test';
  return own.some((t) => { const v = field === 'in' ? t.inJ : t.storedJ * 1000; return Math.abs(v - n) <= Math.max(0.006, v * 0.05); }) ? 'ok' : 'wrong';
}

/** A comparison is fair when only the method changed. */
export function fairTests(tests) {
  const key = (t) => `${t.massKg}/${t.travelMm}/${t.steps}`;
  return tests.some((a) => METHODS.every((m) => tests.some((t) => t.method === m && key(t) === key(a))));
}

/** Short numbers a 14-year-old can read: 2.45, 0.245, 0.01. */
export const show = (n) => (n === 0 ? '0' : Math.abs(n) >= 100 ? String(Math.round(n)) : String(Number(n.toPrecision(3))));
