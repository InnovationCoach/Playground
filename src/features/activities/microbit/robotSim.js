/**
 * Micro:bit robot simulator: the micro:bit API, four continuous-rotation
 * servos, and a 4-wheel robot that drives around an arena.
 *
 * Servo model (DATA: standard hobby-servo timing): a 20 ms PWM period, where
 * a 1.5 ms pulse means stop, 2.0 ms full speed forward and 1.0 ms full speed
 * backward. On the micro:bit, write_analog takes 0-1023 as a fraction of the
 * period, so 1.5 ms of 20 ms is 1023 x 1.5 / 20 = 77, 2.0 ms is 102 and
 * 1.0 ms is 51.
 *
 * Wheels: FL = pin0, FR = pin1, RL = pin2, RR = pin16. The left wheels push
 * the left side, the right wheels the right side (differential drive).
 */
import { PyError, builtin, parse, pyRepr, run, pyTypeName } from './pyInterpreter.js';
import { glyphFor, IMAGES, imageFromString } from './microbitFont.js';

export const SERVO_PINS = { 0: 'FL', 1: 'FR', 2: 'RL', 16: 'RR' };
export const ALL_PINS = [0, 1, 2, 3, 4, 8, 12, 13, 14, 15, 16];
export const SERVO_PERIOD_MS = 20;
export const STOP_VALUE = 77;
export const FORWARD_VALUE = 102;
export const BACKWARD_VALUE = 51;
export const MAX_SPEED_CM_S = 20;   // ESTIMATE: a small servo car at full speed
export const TRACK_CM = 12;          // ESTIMATE: distance between left and right wheels
export const ROBOT_RADIUS_CM = 8;
export const STATEMENT_COST_MS = 0.02; // ASSUMPTION: ~50,000 simple statements a second
const PHYSICS_STEP_MS = 10;

/** Wheel speed from -1 to 1 for a servo value, or 0 if the signal is unusable. */
export function servoSpeed(pin) {
  if (!pin || pin.value == null) return 0;
  const period = pin.period ?? SERVO_PERIOD_MS;
  if (Math.abs(period - SERVO_PERIOD_MS) > 0.5) return 0; // a servo ignores a wrong-period signal
  const pulseMs = (pin.value / 1023) * period;
  // ASSUMPTION: the servo reaches full speed 0.45 ms either side of 1.5 ms,
  // so 102 (1.99 ms) and 51 (1.00 ms) are both full speed.
  const s = (pulseMs - 1.5) / 0.45;
  if (Math.abs(s) < 0.04) return 0; // deadband around stop
  return Math.max(-1, Math.min(1, s));
}

function rangeBuiltin() {
  return builtin('range', (args, _kw, line) => {
    if (args.some((a) => typeof a !== 'number' || !Number.isInteger(a))) throw new PyError('TypeError', 'range() needs whole numbers', line);
    const [s, e, st] = args.length === 1 ? [0, args[0], 1] : [args[0], args[1], args[2] ?? 1];
    if (st === 0) throw new PyError('ValueError', 'range() step must not be zero', line);
    const out = [];
    for (let k = s; st > 0 ? k < e : k > e; k += st) { out.push(k); if (out.length > 10000) break; }
    return out;
  });
}

/**
 * Create a simulation. `inputs(tMs)` returns { a, b } button states.
 * Call advance(dtMs) repeatedly; read state for drawing.
 */
export function createSimulation(code, { arena, inputs = () => ({ a: false, b: false }), seed = 7 } = {}) {
  const state = {
    t: 0,
    done: false,
    error: null,
    output: [],
    pins: Object.fromEntries(ALL_PINS.map((p) => [p, { period: null, value: null, digital: null, written: false }])),
    display: { kind: 'image', pixels: blank(), start: 0 },
    robot: { x: arena?.start?.x ?? 0, y: arena?.start?.y ?? 0, heading: arena?.start?.heading ?? 0, v: 0, omega: 0, crashed: false },
    trail: [],
    wheel: { FL: 0, FR: 0, RL: 0, RR: 0 },
    log: { displayUsed: false, imported: false, writes: [], periods: {}, sleeps: 0, pressedChecks: 0, statements: 0, collisions: 0 },
    buttons: { a: false, b: false },
    presses: { a: 0, b: 0 },
    wakeAt: 0
  };
  const prevButtons = { a: false, b: false };

  let rng = seed;
  const random = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return rng / 2147483648; };

  const makePin = (n) => {
    const pin = state.pins[n];
    const servo = SERVO_PINS[n];
    return {
      __type: 'MicroBitPin', __name: `pin${n}`, __repr: () => `<MicroBitPin ${n}>`,
      __attrs: {
        set_analog_period: builtin('set_analog_period', ([ms], _k, line) => {
          if (typeof ms !== 'number') throw new PyError('TypeError', 'set_analog_period() needs a number of milliseconds', line);
          if (ms < 1) throw new PyError('ValueError', 'invalid period', line);
          pin.period = ms; state.log.periods[n] = ms;
          return null;
        }),
        set_analog_period_microseconds: builtin('set_analog_period_microseconds', ([us]) => { pin.period = us / 1000; state.log.periods[n] = us / 1000; return null; }),
        write_analog: builtin('write_analog', ([v], _k, line) => {
          if (typeof v !== 'number') throw new PyError('TypeError', `write_analog() needs a number, not '${pyTypeName(v)}'`, line);
          if (v < 0 || v > 1023) throw new PyError('ValueError', 'value must be between 0 and 1023', line, { hint: 'analog-range', value: v });
          pin.value = Math.round(v); pin.written = true;
          state.log.writes.push({ t: state.t, pin: n, value: Math.round(v), line, servo: Boolean(servo) });
          return null;
        }),
        write_digital: builtin('write_digital', ([v]) => { pin.digital = v ? 1 : 0; pin.value = null; return null; }),
        read_analog: builtin('read_analog', () => 512),
        read_digital: builtin('read_digital', () => 0),
        is_touched: builtin('is_touched', () => false)
      }
    };
  };

  const button = (key) => ({
    __type: 'Button', __name: `button_${key}`, __repr: () => `<Button ${key}>`,
    __attrs: {
      is_pressed: builtin('is_pressed', () => { state.log.pressedChecks += 1; return state.buttons[key]; }),
      was_pressed: builtin('was_pressed', () => { const p = state.presses[key] > 0; state.presses[key] = 0; return p; }),
      get_presses: builtin('get_presses', () => { const p = state.presses[key]; state.presses[key] = 0; return p; })
    }
  });

  function* sleepFor(ms) {
    if (ms > 0) {
      state.log.sleeps += 1;
      yield { sleep: ms };
    }
  }

  const display = {
    __type: 'MicroBitDisplay', __name: 'display', __repr: () => '<MicroBitDisplay>',
    __attrs: {
      show: builtin('show', function* show([what, delay = 400], kw) {
        state.log.displayUsed = true;
        const d = kw.delay ?? delay;
        if (what && what.__image) { state.display = { kind: 'image', pixels: what.pixels, start: state.t }; return null; }
        const text = pyRepr(what);
        if (text.length <= 1) { state.display = { kind: 'image', pixels: glyphFor(text || ' '), start: state.t }; return null; }
        state.display = { kind: 'seq', text, delay: d, start: state.t };
        if (kw.wait !== false) yield* sleepFor(text.length * d);
        return null;
      }),
      scroll: builtin('scroll', function* scroll([what, delay = 150], kw) {
        state.log.displayUsed = true;
        const text = pyRepr(what);
        const d = kw.delay ?? delay;
        state.display = { kind: 'scroll', text, delay: d, start: state.t };
        if (kw.wait !== false) yield* sleepFor((text.length * 6 + 5) * d);
        return null;
      }),
      clear: builtin('clear', () => { state.display = { kind: 'image', pixels: blank(), start: state.t }; return null; }),
      set_pixel: builtin('set_pixel', ([x, y, v], _k, line) => {
        if ([x, y].some((c) => !Number.isInteger(c) || c < 0 || c > 4)) throw new PyError('ValueError', 'index out of bounds: x and y go from 0 to 4', line);
        state.log.displayUsed = true;
        const pixels = currentPixels(state).map((r) => [...r]);
        pixels[y][x] = Math.max(0, Math.min(9, v));
        state.display = { kind: 'image', pixels, start: state.t };
        return null;
      }),
      get_pixel: builtin('get_pixel', ([x, y]) => currentPixels(state)[y]?.[x] ?? 0)
    }
  };

  const imageCtor = builtin('Image', ([s], _k, line) => {
    if (typeof s !== 'string') throw new PyError('TypeError', 'Image() needs a string like "09090:99999:99999:09990:00900"', line);
    return imageFromString(s, line);
  });
  imageCtor.__attrs = Object.fromEntries(Object.entries(IMAGES).map(([k, rows]) => [k, { __image: true, __type: 'Image', pixels: rows, __repr: () => `Image.${k}` }]));
  imageCtor.__name = 'Image';

  const globals = {
    print: builtin('print', (args) => { state.output.push(args.map((a) => pyRepr(a)).join(' ')); return null; }),
    range: rangeBuiltin(),
    len: builtin('len', ([x], _k, line) => { if (typeof x === 'string' || Array.isArray(x)) return x.length; throw new PyError('TypeError', `object of type '${pyTypeName(x)}' has no len()`, line); }),
    int: builtin('int', ([x], _k, line) => { const n = Number(x); if (Number.isNaN(n)) throw new PyError('ValueError', `invalid literal for int(): '${x}'`, line); return Math.trunc(n); }),
    float: builtin('float', ([x]) => Number(x)),
    str: builtin('str', ([x]) => pyRepr(x)),
    abs: builtin('abs', ([x]) => Math.abs(x)),
    min: builtin('min', (a) => Math.min(...(Array.isArray(a[0]) ? a[0] : a))),
    max: builtin('max', (a) => Math.max(...(Array.isArray(a[0]) ? a[0] : a))),
    round: builtin('round', ([x, n = 0]) => Number(x.toFixed(n))),
    sleep: builtin('sleep', function* ([ms], _k, line) {
      if (typeof ms !== 'number') throw new PyError('TypeError', 'sleep() needs a number of milliseconds', line);
      yield* sleepFor(ms);
      return null;
    }),
    running_time: builtin('running_time', () => Math.round(state.t)),
    display,
    Image: imageCtor,
    button_a: button('a'),
    button_b: button('b'),
    __importHook: (s) => {
      if (s.module === 'microbit') state.log.imported = true;
      if (s.module === 'random') {
        // imported names are added to the global scope by the caller below
      }
    }
  };
  ALL_PINS.forEach((n) => { globals[`pin${n}`] = makePin(n); });
  const randomModule = {
    __type: 'module', __name: 'random',
    __attrs: {
      randint: builtin('randint', ([a, b]) => a + Math.floor(random() * (b - a + 1))),
      random: builtin('random', () => random()),
      choice: builtin('choice', ([xs]) => xs[Math.floor(random() * xs.length)])
    }
  };
  globals.random = randomModule;

  // Names from `microbit` only exist once it is imported, as on a real board.
  const MICROBIT_NAMES = ['display', 'Image', 'button_a', 'button_b', 'sleep', 'running_time', ...ALL_PINS.map((n) => `pin${n}`)];
  const hidden = {};
  MICROBIT_NAMES.forEach((k) => { hidden[k] = globals[k]; delete globals[k]; });
  globals.__importHook = (s, vars) => {
    if (s.module === 'microbit') {
      state.log.imported = true;
      if (!s.names || s.names.includes('*')) Object.assign(vars, hidden);
      else s.names.forEach((n) => { if (hidden[n]) vars[n] = hidden[n]; });
      if (!s.names) vars.microbit = { __type: 'module', __name: 'microbit', __attrs: hidden };
    }
    if (s.module === 'random') vars.random = randomModule;
    if (s.module === 'utime' || s.module === 'time') {
      vars[s.module] = { __type: 'module', __name: s.module, __attrs: { sleep_ms: hidden.sleep, sleep: builtin('sleep', function* ([sec]) { yield* sleepFor(sec * 1000); return null; }) } };
    }
  };

  let program = null;
  try {
    const ast = parse(code);
    state.ast = ast;
    program = run(ast, globals, { sliceSize: 25 });
  } catch (err) {
    state.error = err instanceof PyError ? err : new PyError('SyntaxError', String(err.message || err), 1);
    state.done = true;
  }

  function physics(dtMs) {
    const p = state.pins;
    const fl = servoSpeed(p[0]); const fr = servoSpeed(p[1]); const rl = servoSpeed(p[2]); const rr = servoSpeed(p[16]);
    state.wheel = { FL: fl, FR: fr, RL: rl, RR: rr };
    const left = ((fl + rl) / 2) * MAX_SPEED_CM_S;
    const right = ((fr + rr) / 2) * MAX_SPEED_CM_S;
    const r = state.robot;
    r.v = (left + right) / 2;
    r.omega = (right - left) / TRACK_CM;
    const dt = dtMs / 1000;
    const nh = r.heading + r.omega * dt;
    const nx = r.x + Math.cos(nh) * r.v * dt;
    const ny = r.y + Math.sin(nh) * r.v * dt;
    if (arena && collides(arena, nx, ny)) {
      if (!r.crashed) state.log.collisions += 1;
      r.crashed = true;
      r.heading = nh;
    } else {
      r.crashed = false;
      r.x = nx; r.y = ny; r.heading = nh;
    }
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(last.x - r.x, last.y - r.y) > 1 || state.t - last.t > 250) {
      state.trail.push({ t: state.t, x: r.x, y: r.y, heading: r.heading, v: r.v, omega: r.omega });
    }
  }

  function readInputs() {
    const now = inputs(state.t) || {};
    ['a', 'b'].forEach((k) => {
      const v = Boolean(now[k]);
      if (v && !prevButtons[k]) state.presses[k] += 1;
      prevButtons[k] = v;
      state.buttons[k] = v;
    });
  }

  /** Advance the simulation by dtMs of simulated time. */
  function advance(dtMs) {
    const target = state.t + dtMs;
    while (state.t < target) {
      readInputs();
      // Run the program until it sleeps or uses up this physics step.
      let stepEnd = Math.min(target, state.t + PHYSICS_STEP_MS);
      let budget = stepEnd - state.t;
      while (!state.done && state.wakeAt <= state.t && budget > 0) {
        let r;
        try {
          r = program.next();
        } catch (err) {
          state.error = err instanceof PyError ? err : new PyError('RuntimeError', String(err.message || err), null);
          state.done = true;
          break;
        }
        if (r.done) { state.done = true; break; }
        const y = r.value;
        if (y.sleep != null) { state.wakeAt = state.t + y.sleep; break; }
        if (y.tick) {
          state.log.statements += y.tick;
          budget -= y.tick * STATEMENT_COST_MS;
        }
      }
      // End the physics step exactly when the program wakes, so timings are exact.
      if (!state.done && state.wakeAt > state.t && state.wakeAt < stepEnd) stepEnd = state.wakeAt;
      physics(stepEnd - state.t);
      state.t = stepEnd;
    }
    return state;
  }

  return { state, advance };
}

function blank() { return Array.from({ length: 5 }, () => Array(5).fill(0)); }

/** The 5x5 brightness matrix the display shows at the current time. */
export function currentPixels(state, t = state.t) {
  const d = state.display;
  if (d.kind === 'image') return d.pixels;
  const elapsed = Math.max(0, t - d.start);
  if (d.kind === 'seq') {
    const k = Math.min(d.text.length - 1, Math.floor(elapsed / d.delay));
    return glyphFor(d.text[k]);
  }
  // scroll: a strip of glyphs separated by one blank column, entering from the right
  const cols = [];
  for (let k = 0; k < 5; k += 1) cols.push([0, 0, 0, 0, 0]);
  [...d.text].forEach((ch) => {
    const g = glyphFor(ch);
    for (let c = 0; c < 5; c += 1) cols.push(g.map((row) => row[c]));
    cols.push([0, 0, 0, 0, 0]);
  });
  for (let k = 0; k < 5; k += 1) cols.push([0, 0, 0, 0, 0]);
  const offset = Math.min(cols.length - 5, Math.floor(elapsed / d.delay));
  return Array.from({ length: 5 }, (_, row) => Array.from({ length: 5 }, (_, c) => cols[offset + c][row]));
}

export function collides(arena, x, y) {
  const r = ROBOT_RADIUS_CM;
  if (x - r < 0 || y - r < 0 || x + r > arena.width || y + r > arena.height) return true;
  return (arena.obstacles || []).some((o) => x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h);
}

/** Run a whole program headless for a mission check. */
export function simulateFor(code, arena, { maxMs = 15000, inputs } = {}) {
  const sim = createSimulation(code, { arena, inputs });
  const step = 20;
  while (sim.state.t < maxMs && !(sim.state.done && sim.state.robot.v === 0 && sim.state.robot.omega === 0)) {
    sim.advance(step);
    if (sim.state.error) break;
  }
  // let any final motion settle into the trail
  if (!sim.state.error) sim.advance(100);
  return sim.state;
}
