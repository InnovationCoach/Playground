/**
 * Simulated Robo-Buddy: runs a learner's MicroPython against the same
 * commands as firmware/robobuddy.py, on a two-legged robot with four servos.
 *
 * Angle directions (the robot's own left and right):
 * - hip above 90: the toes turn to the robot's left
 * - foot above 90: the robot leans to its right, so its left foot lifts
 *
 * Walking is real geometry: the standing foot stays put and the body turns
 * around it. Sizes and the tipping angle are ESTIMATES, because the robot body
 * has not been designed yet.
 */
import { PyError, builtin, parse, pyRepr, run, pyTypeName } from '../../../activities/microbit/pyInterpreter.js';
import { glyphFor, IMAGES, imageFromString } from '../../../activities/microbit/microbitFont.js';
import { currentPixels } from '../../../activities/microbit/robotSim.js';
import { SERVO_IDS, HARD_LIMIT } from './setup.js';

export const HALF_WIDTH_CM = 3;   // ESTIMATE: hip to the middle of the body
export const LIFT_DEG = 10;       // ESTIMATE: a lean this big lifts the other foot
export const TIP_DEG = 30;        // ESTIMATE: a lean past this tips it over
const SLEW_DEG_MS = 0.6;          // DATA: SG90, about 0.1 s for 60 degrees
const STEP_MS = 10;
const STATEMENT_COST_MS = 0.02;
const TRIM_MAX = 15;
const SIM_LIMIT = [60, 120];

const rad = (d) => (d * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const blank = () => Array.from({ length: 5 }, () => Array(5).fill(0));

/** The servo poses for a walking move, as [lh, rh, lf, rf, ms]. Same order as _gait() in robobuddy.py. */
export function gaitPoses(kind, steps, ms = 400, hip = 20, foot = 18) {
  const half = Math.floor(ms / 2);
  if (kind === 'wave') {
    const out = [[90, 90, 90 + foot, 90 + foot, ms]];
    for (let n = 0; n < steps; n += 1) out.push([90 + hip, 90, 90 + foot, 90 + foot, half], [90 - hip, 90, 90 + foot, 90 + foot, half]);
    return [...out, [90, 90, 90 + foot, 90 + foot, half], [90, 90, 90, 90, ms]];
  }
  const l = kind === 'right' ? 0 : hip;
  const r = kind === 'left' ? 0 : hip;
  const way = kind === 'back' ? -1 : 1;
  const out = [];
  let at = 0;
  for (let n = 0; n < steps; n += 1) {
    const lean = n % 2 === 0 ? foot : -foot;
    out.push([90 + at * l, 90 + at * r, 90 + lean, 90 + lean, ms]);
    at = n % 2 === 0 ? way : -way;
    out.push([90 + at * l, 90 + at * r, 90 + lean, 90 + lean, ms]);
  }
  const lean = steps % 2 === 0 ? foot : -foot;
  out.push([90 + at * l, 90 + at * r, 90 + lean, 90 + lean, ms], [90, 90, 90 + lean, 90 + lean, ms], [90, 90, 90, 90, ms]);
  return out;
}

const idleInputs = () => ({});

/**
 * `inputs(t)` gives { a, b, touch, light, distance }. `hornError` is how far each
 * horn was fitted from true 90, which is what trim has to cancel.
 */
export function createWalkSim(code, { inputs = idleInputs, hornError = {}, limits = {} } = {}) {
  const four = (v) => Object.fromEntries(SERVO_IDS.map((id) => [id, v]));
  const state = {
    t: 0, done: false, error: null, output: [],
    told: four(90), goal: { ...four(90) }, trim: four(0), signal: false,
    angle: Object.fromEntries(SERVO_IDS.map((id) => [id, 90 + (hornError[id] || 0)])),
    display: { kind: 'image', pixels: blank(), start: 0 },
    body: { x: 0, y: 0, heading: Math.PI / 2, lean: 0, stance: 'both', fallen: false },
    trail: [{ x: 0, y: 0 }],
    log: { told: [], centred: false, helpers: new Set(), lifts: [], poses: [], faces: [], beeps: [], scuffDeg: 0, trimUsed: false },
    inputs: { a: false, b: false, touch: false, light: 60, distance: 999 },
    wakeAt: 0
  };
  const presses = { a: 0, b: 0 };
  let touchSeen = false;
  let foot = null;
  const range = (id) => limits[id] || SIM_LIMIT;

  const need = (v, what, line) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new PyError('TypeError', `${what} needs a number, not '${pyTypeName(v)}'`, line); return v; };
  const aim = (id, angle, raw = false) => {
    state.told[id] = angle;
    const [lo, hi] = raw ? HARD_LIMIT : range(id);
    state.goal[id] = clamp(angle + (raw ? 0 : state.trim[id]), lo, hi) + (hornError[id] || 0);
    state.signal = true;
  };
  const wait = function* wait(ms) { if (ms > 0) yield { sleep: ms }; };
  const glide = function* glide(target, ms) {
    const from = { ...state.told };
    const t0 = state.t;
    state.log.poses.push({ t: t0, pose: target });
    for (;;) {
      const k = Math.min(1, (state.t - t0) / Math.max(ms, 1));
      SERVO_IDS.forEach((id, i) => aim(id, from[id] + (target[i] - from[id]) * k));
      if (k >= 1) return null;
      yield* wait(20);
    }
  };
  const show = (pixels) => { state.display = { kind: 'image', pixels, start: state.t }; state.log.faces.push({ t: state.t, key: JSON.stringify(pixels) }); };
  const say = (args) => { state.output.push(args.map((a) => pyRepr(a)).join(' ')); return null; };

  const display = {
    __type: 'MicroBitDisplay', __name: 'display', __repr: () => '<MicroBitDisplay>',
    __attrs: {
      show: builtin('show', function* showIt([what, delay = 400]) {
        if (what?.__image) { show(what.pixels); return null; }
        const word = pyRepr(what);
        if (word.length <= 1) { show(glyphFor(word || ' ')); return null; }
        state.display = { kind: 'seq', text: word, delay, start: state.t };
        yield* wait(word.length * delay);
        return null;
      }),
      scroll: builtin('scroll', function* scroll([what, delay = 150]) {
        const word = pyRepr(what);
        state.display = { kind: 'scroll', text: word, delay, start: state.t };
        yield* wait((word.length * 6 + 5) * delay);
        return null;
      }),
      clear: builtin('clear', () => { show(blank()); return null; }),
      read_light_level: builtin('read_light_level', () => state.inputs.light)
    }
  };
  const image = builtin('Image', ([s], _k, line) => {
    if (typeof s !== 'string') throw new PyError('TypeError', 'Image() needs a string like "09090:99999:99999:09990:00900"', line);
    return imageFromString(s, line);
  });
  image.__name = 'Image';
  image.__attrs = Object.fromEntries(Object.entries(IMAGES).map(([k, rows]) => [k, { __image: true, __type: 'Image', pixels: rows, __repr: () => `Image.${k}` }]));
  const button = (key) => ({
    __type: 'Button', __name: `button_${key}`, __repr: () => `<Button ${key}>`,
    __attrs: {
      is_pressed: builtin('is_pressed', () => state.inputs[key]),
      was_pressed: builtin('was_pressed', () => { const p = presses[key] > 0; presses[key] = 0; return p; })
    }
  });
  const pauseFn = builtin('pause', function* pause([ms], _k, line) { yield* wait(need(ms, 'pause()', line)); return null; });
  const microbit = {
    display, Image: image, button_a: button('a'), button_b: button('b'),
    sleep: builtin('sleep', function* sleep([ms], _k, line) { yield* wait(need(ms, 'sleep()', line)); return null; }),
    running_time: builtin('running_time', () => Math.round(state.t))
  };

  const gait = (name, kind, first) => builtin(name, function* go([steps = first, ms = 400], kw, line) {
    state.log.helpers.add(name);
    const n = need(kw.steps ?? kw.times ?? steps, `${name}()`, line);
    for (const p of gaitPoses(kind, Math.min(20, Math.max(0, Math.round(n))), need(kw.ms ?? ms, `${name}()`, line))) yield* glide(p.slice(0, 4), p[4]);
    return null;
  });
  const center = builtin('center', function* centre() {
    SERVO_IDS.forEach((id) => aim(id, 90, true));
    state.log.centred = true;
    yield* wait(600);
    return null;
  });
  const robot = {
    ...microbit,
    print: builtin('print', say),
    center, centre: center,
    trim: builtin('trim', (args, _k, line) => {
      if (args.length !== 4) throw new PyError('TypeError', `trim() needs 4 numbers: left hip, right hip, left foot, right foot. You gave ${args.length}.`, line);
      SERVO_IDS.forEach((id, i) => { state.trim[id] = clamp(need(args[i], 'trim()', line), -TRIM_MAX, TRIM_MAX); });
      state.log.trimUsed = true;
      return null;
    }),
    servo: builtin('servo', function* servo([name, angle], _k, line) {
      if (!SERVO_IDS.includes(name)) throw new PyError('ValueError', 'servo() needs one of the names "lh", "rh", "lf" or "rf"', line);
      aim(name, need(angle, 'servo()', line));
      state.log.told.push({ id: name, angle });
      yield* wait(20);
      return null;
    }),
    move: builtin('move', function* move(args, kw, line) {
      if (args.length < 4) throw new PyError('TypeError', `move() needs 4 angles: left hip, right hip, left foot, right foot. You gave ${args.length}.`, line);
      args.slice(0, 4).forEach((a) => need(a, 'move()', line));
      yield* glide(args.slice(0, 4), need(kw.ms ?? args[4] ?? 400, 'move()', line));
      return null;
    }),
    stand: builtin('stand', function* stand([ms = 400]) { yield* glide([90, 90, 90, 90], ms); return null; }),
    walk: gait('walk', 'forward', 4), back: gait('back', 'back', 4),
    turn_left: gait('turn_left', 'left', 4), turn_right: gait('turn_right', 'right', 4), wave: gait('wave', 'wave', 3),
    pause: pauseFn,
    petted: builtin('petted', () => { const on = state.inputs.touch; const fresh = on && !touchSeen; touchSeen = on; return fresh; }),
    light: builtin('light', () => state.inputs.light),
    distance: builtin('distance', () => state.inputs.distance),
    beep: builtin('beep', function* beep([, ms = 120], kw) { state.log.beeps.push(state.t); yield* wait(kw.ms ?? ms); return null; }),
    release: builtin('release', () => { state.signal = false; return null; })
  };

  const globals = {
    print: builtin('print', say),
    range: builtin('range', (args, _k, line) => {
      if (args.some((a) => !Number.isInteger(a))) throw new PyError('TypeError', 'range() needs whole numbers', line);
      const [s, e, st] = args.length === 1 ? [0, args[0], 1] : [args[0], args[1], args[2] ?? 1];
      if (st === 0) throw new PyError('ValueError', 'range() step must not be zero', line);
      const out = [];
      for (let k = s; (st > 0 ? k < e : k > e) && out.length < 10000; k += st) out.push(k);
      return out;
    }),
    len: builtin('len', ([x], _k, line) => { if (typeof x === 'string' || Array.isArray(x)) return x.length; throw new PyError('TypeError', `object of type '${pyTypeName(x)}' has no len()`, line); }),
    int: builtin('int', ([x], _k, line) => { const n = Number(x); if (Number.isNaN(n)) throw new PyError('ValueError', `invalid literal for int(): '${x}'`, line); return Math.trunc(n); }),
    str: builtin('str', ([x]) => pyRepr(x)),
    abs: builtin('abs', ([x]) => Math.abs(x)),
    min: builtin('min', (a) => Math.min(...(Array.isArray(a[0]) ? a[0] : a))),
    max: builtin('max', (a) => Math.max(...(Array.isArray(a[0]) ? a[0] : a))),
    round: builtin('round', ([x, n = 0]) => Number(x.toFixed(n)))
  };
  const modules = { microbit, robobuddy: robot };
  globals.__importHook = (s, vars) => {
    const mod = modules[s.module];
    if (!mod) return;
    if (!s.names) vars[s.module] = { __type: 'module', __name: s.module, __attrs: mod };
    else if (s.names.includes('*')) Object.assign(vars, mod);
    else s.names.forEach((n) => { if (mod[n]) vars[n] = mod[n]; });
  };

  let program = null;
  try { program = run(parse(code), globals, { sliceSize: 25 }); } catch (err) {
    state.error = err instanceof PyError ? err : new PyError('SyntaxError', String(err.message || err), 1);
    state.done = true;
  }

  function physics(ms) {
    const a = state.angle;
    const was = { ...a };
    if (state.signal) SERVO_IDS.forEach((id) => { a[id] += clamp(state.goal[id] - a[id], -SLEW_DEG_MS * ms, SLEW_DEG_MS * ms); });
    const b = state.body;
    if (b.fallen) return;
    b.lean = (a.lf + a.rf) / 2 - 90;
    if (Math.abs(b.lean) > TIP_DEG || Math.abs(a.lf - a.rf) > 24) { b.fallen = true; return; }
    const stance = b.lean > LIFT_DEG ? 'R' : b.lean < -LIFT_DEG ? 'L' : 'both';
    if (stance !== b.stance) {
      const last = state.log.lifts.at(-1);
      if (last && last.to == null) last.to = state.t;
      if (stance !== 'both') {
        state.log.lifts.push({ up: stance === 'R' ? 'L' : 'R', from: state.t, to: null });
        const side = stance === 'L' ? 1 : -1;
        const hip = stance === 'L' ? a.lh : a.rh;
        foot = {
          x: b.x - Math.sin(b.heading) * HALF_WIDTH_CM * side, y: b.y + Math.cos(b.heading) * HALF_WIDTH_CM * side,
          toes: b.heading + rad(hip - 90), side
        };
      }
      b.stance = stance;
    }
    if (stance === 'both') {
      state.log.scuffDeg += Math.max(Math.abs(a.lh - was.lh), Math.abs(a.rh - was.rh));
      return;
    }
    // The standing foot is planted, so turning its hip turns the body the other way.
    b.heading = foot.toes - rad((stance === 'L' ? a.lh : a.rh) - 90);
    b.x = foot.x + Math.sin(b.heading) * HALF_WIDTH_CM * foot.side;
    b.y = foot.y - Math.cos(b.heading) * HALF_WIDTH_CM * foot.side;
    const p = state.trail.at(-1);
    if (Math.hypot(p.x - b.x, p.y - b.y) > 0.3) state.trail.push({ x: b.x, y: b.y });
  }

  function advance(dt) {
    const target = state.t + dt;
    while (state.t < target) {
      const now = { a: false, b: false, touch: false, light: 60, distance: 999, ...inputs(state.t) };
      for (const k of ['a', 'b']) if (now[k] && !state.inputs[k]) presses[k] += 1;
      state.inputs = now;
      let end = Math.min(target, state.t + STEP_MS);
      let budget = end - state.t;
      while (!state.done && state.wakeAt <= state.t && budget > 0) {
        let r;
        try { r = program.next(); } catch (err) {
          state.error = err instanceof PyError ? err : new PyError('RuntimeError', String(err.message || err), null);
          state.done = true;
          break;
        }
        if (r.done) { state.done = true; break; }
        if (r.value.sleep != null) { state.wakeAt = state.t + r.value.sleep; break; }
        if (r.value.tick) budget -= r.value.tick * STATEMENT_COST_MS;
      }
      if (!state.done && state.wakeAt > state.t && state.wakeAt < end) end = state.wakeAt;
      physics(end - state.t);
      state.t = end;
    }
    return state;
  }
  return { state, advance };
}

export const pixelsNow = (state) => currentPixels(state);

/** Straight-line distance in the direction the robot first faced, and its turn to the left in degrees. */
export const forwardCm = (s) => s.body.y;
export const turnedDeg = (s) => ((s.body.heading - Math.PI / 2) * 180) / Math.PI;
export const offLevel = (s) => Math.max(...SERVO_IDS.map((id) => Math.abs(s.angle[id] - 90)));
export const liftedMs = (s, side) => s.log.lifts.filter((l) => l.up === side).reduce((m, l) => Math.max(m, (l.to ?? s.t) - l.from), 0);

export function runWalk(code, { maxMs = 15000, ...opts } = {}) {
  const sim = createWalkSim(code, opts);
  while (sim.state.t < maxMs && !sim.state.done) sim.advance(20);
  if (!sim.state.error) sim.advance(300);
  return sim.state;
}
