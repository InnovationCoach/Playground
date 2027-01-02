/**
 * The one USB connection to a micro:bit, shared by every Robo-Buddy tool.
 *
 * Two boards, never both powers at once (INEX: power the board one way only):
 * 1. The robot's micro:bit goes on USB, battery OFF, to receive its program.
 * 2. The second micro:bit then stays on USB and passes commands by radio.
 *
 * Uses the Micro:bit Foundation's @microbit/microbit-connection (1.0.3). It is
 * loaded on demand, and so is the MicroPython system file.
 */
import { useSyncExternalStore } from 'react';
import helperPy from './firmware/robobuddy.py?raw';
import linkPy from './firmware/link.py?raw';
import { configFile, coachReady, cleanSetup, unsafeForRobot } from './setup.js';

const BEAT_MS = 300;
const ROBOT_QUIET_MS = 3500;
const STOP_RETRY_MS = 200;
const STOP_WAIT_MS = 2000;
const LOG_MAX = 200;

/** Null when this browser can connect, or a plain reason why not. */
export function usbProblem(nav = typeof navigator === 'undefined' ? {} : navigator, secure = typeof window === 'undefined' || window.isSecureContext !== false) {
  if (nav.usb && secure) return null;
  const ua = nav.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) {
    return 'iPads and iPhones can’t connect to a micro:bit by USB, in Safari or any other browser. You can still write code and run it in the simulator here. To use your real robot, open this page in Chrome or Edge on a laptop.';
  }
  if (!secure) return 'USB only works on a secure (https) page. Open SPARK from its normal web address.';
  return 'This browser can’t connect to a micro:bit. Open this page in Chrome or Edge on a laptop. The simulator still works here.';
}

const ERRORS = {
  'no-device-selected': null,
  unsupported: 'This browser can’t connect to a micro:bit. Use Chrome or Edge on a laptop.',
  'device-in-use': 'Another tab or app is using this micro:bit. Close it, then try again.',
  'device-disconnected': 'The micro:bit was unplugged. Check the cable and connect again.',
  'not-connected': 'The micro:bit is not connected. Press Connect first.',
  timeout: 'The micro:bit did not answer. Unplug it, plug it back in and try again.',
  'firmware-update-required': 'This micro:bit needs a firmware update. See microbit.org/firmware, or ask your coach.'
};
export const errorText = (err) => (err?.code in ERRORS ? ERRORS[err.code] : err?.plain ? err.message : 'Something went wrong with the USB connection. Unplug the micro:bit, plug it back in and try again.');
const plain = (message) => Object.assign(new Error(message), { plain: true });

const loadUsb = () => import('@microbit/microbit-connection/usb').then((m) => m.createUSBConnection());
/** Builds the file to send: MicroPython plus our Python files. */
async function buildHex(files) {
  const [{ MicropythonFsHex, microbitBoardId }, { default: url }] = await Promise.all([
    import('@microbit/microbit-fs'), import('./firmware/micropython-microbit-v2.1.1.hex?url')
  ]);
  const res = await fetch(url);
  if (!res.ok) throw plain('Could not load the micro:bit system file. Check your internet and try again.');
  const fs = new MicropythonFsHex([{ hex: await res.text(), boardId: microbitBoardId.V2 }]);
  for (const [name, body] of Object.entries(files)) fs.write(name, body);
  return fs.getIntelHex(microbitBoardId.V2);
}

/** The files for each kind of program. */
export function programFiles(kind, { setup, trims, code }) {
  const config = { 'rb_config.py': configFile(setup, trims) };
  if (kind === 'link') return { 'main.py': linkPy, ...config };
  const main = (fn) => `import robobuddy\nrobobuddy.${fn}()\n`;
  if (kind === 'live') return { 'main.py': main('live'), 'robobuddy.py': helperPy, ...config };
  return { 'main.py': main('run'), 'program.py': `${code.trimEnd()}\n`, 'robobuddy.py': helperPy, ...config };
}

export const SENT_AS = { link: 'link', live: 'robot', code: 'robot' };
const fresh = () => ({
  status: 'off',        // off | connecting | on | paused
  role: null,           // null | 'link' | 'robot' | 'unknown'
  number: null, busy: null, error: null, notice: null, log: [],
  robot: 'none',        // none | live | code : what the robot says it is running, by radio
  armed: false,
  stop: 'idle',         // idle | stopping | stopped | no-answer
  event: null           // last thing the robot reported: { kind, text, n }
});

export function createRobotLink({ load = loadUsb, build = buildHex, now = () => Date.now() } = {}) {
  let state = fresh();
  const subs = new Set();
  let usb = null, loading = null, buffer = '', queue = Promise.resolve(), epoch = 0;
  let beat = null, holders = 0, robotAt = 0, stopTimer = null, events = 0;
  const set = (patch) => { state = { ...state, ...patch }; subs.forEach((f) => f()); };
  const log = (from, line) => set({ log: [...state.log, { n: (state.log.at(-1)?.n || 0) + 1, from, line: line.slice(0, 200) }].slice(-LOG_MAX) });

  const endStop = (stop) => { clearInterval(stopTimer); stopTimer = null; set({ stop, ...(stop === 'stopped' ? { armed: false } : {}) }); };

  function onLine(raw) {
    const line = raw.trim();
    if (!line) return;
    if (!line.startsWith('RB2,')) { log(state.role === 'link' ? 'link' : 'robot', line); return; }
    const [, kind, ...rest] = line.split(',');
    const said = rest.join(',');
    if (kind === 'LINK') { set({ role: 'link', number: Number(rest[0]) || null }); return; }
    if (kind === 'ROBOT') { set({ role: 'robot' }); return; }
    robotAt = now();
    if (kind === 'PONG') { set({ robot: rest[0] === 'live' ? 'live' : 'code', armed: rest[1] === '1' }); return; }
    if (state.robot === 'none') set({ robot: 'live' });
    if (kind === 'ARMED') set({ armed: true, stop: 'idle' });
    else if (kind === 'STOPPED') {
      endStop('stopped');
      if (said !== 'app') log('robot', said === 'link lost' ? 'Stopped: the radio link went quiet.' : `Stopped: ${said}.`);
    } else if (kind === 'SAY') log('robot', said);
    if (['DONE', 'ALARM', 'CARE', 'STOPPED'].includes(kind)) set({ event: { kind, text: said, n: events += 1 } });
  }

  async function prepare() {
    loading ||= Promise.resolve(load()).then(async (c) => {
      c.addEventListener('serialdata', ({ data }) => {
        buffer += data;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop().slice(-500);
        lines.forEach(onLine);
      });
      c.addEventListener('status', ({ status }) => {
        if (status === 'Connected') set({ status: 'on' });
        else if (status === 'Connecting') set({ status: 'connecting' });
        else if (status === 'Paused') set({ status: 'paused', robot: 'none', armed: false });
        else { if (stopTimer) endStop('no-answer'); set({ status: 'off', role: null, number: null, robot: 'none', armed: false }); }
      });
      await c.initialize();
      usb = c;
      return c;
    }).catch((err) => { loading = null; throw err; });
    return loading;
  }

  const write = (line) => {
    const mine = epoch;
    queue = queue.then(() => (usb && mine === epoch && state.status === 'on' ? usb.serialWrite(`${line}\n`) : undefined)).catch(() => {});
    return queue;
  };

  async function guard(work) {
    set({ error: null, notice: null });
    try { await work(); return true; } catch (err) {
      console.warn('[Robo-Buddy] USB:', err?.code || err?.message);
      set({ error: errorText(err) });
      return false;
    } finally { set({ busy: null }); }
  }

  const api = {
    get: () => state,
    subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
    preload: () => prepare().catch(() => {}),
    connect: () => guard(async () => {
      const c = await prepare();
      set({ busy: { label: 'Connecting…' }, log: [], stop: 'idle' });
      await c.connect();
      if (c.getBoardVersion() !== 'V2') { await c.disconnect(); throw plain('This is a micro:bit V1. Robo-Buddy needs a micro:bit V2 (it has a gold logo on the front).'); }
      set({ status: 'on', role: 'unknown' });
      write('RB1,WHO');
    }),
    disconnect: () => guard(async () => {
      if (state.role === 'link') await api.stop();
      await usb?.disconnect();
      set({ ...fresh(), log: state.log });
    }),
    /** Send one of our programs: 'link', 'live' or 'code'. */
    send: (kind, { setup, trims, code = '' }) => guard(async () => {
      if (state.status !== 'on' || !usb) throw plain('Connect a micro:bit first.');
      const s = cleanSetup(setup);
      if (!s.number) throw plain('Choose your team’s radio number first.');
      if (kind !== 'link' && !coachReady(s)) throw plain('Your coach needs to finish the power-on check first.');
      const unsafe = kind === 'code' ? unsafeForRobot(code) : null;
      if (unsafe) throw plain(unsafe);
      set({ busy: { label: 'Getting the program ready…' } });
      const hex = await build(programFiles(kind, { setup: s, trims, code }));
      await usb.flash(async (board) => {
        if (board !== 'V2') throw plain('Robo-Buddy needs a micro:bit V2.');
        return hex;
      }, { partial: true, progress: (_stage, p) => set({ busy: { label: 'Sending to the micro:bit…', pct: p == null ? null : Math.round(p * 100) } }) });
      set({
        role: SENT_AS[kind], number: s.number, robot: 'none', armed: false,
        notice: kind === 'link' ? 'Link ready. Leave this micro:bit plugged in.'
          : 'Sent. Unplug the USB cable, put the micro:bit back in the robot, then switch the battery on.'
      });
    }),
    command: (text) => { if (state.role === 'link' && state.stop !== 'stopping') write(`RB1,${text}`); },
    /** Clears anything waiting, then repeats STOP until the robot confirms it. */
    stop: () => {
      epoch += 1;
      queue = Promise.resolve();
      if (state.status !== 'on' || state.role !== 'link') { set({ stop: 'no-answer', armed: false }); return Promise.resolve(); }
      clearInterval(stopTimer);
      const began = now();
      set({ stop: 'stopping', armed: false });
      stopTimer = setInterval(() => { if (now() - began > STOP_WAIT_MS) endStop('no-answer'); else write('RB1,STOP'); }, STOP_RETRY_MS);
      return write('RB1,STOP');
    },
    clearStop: () => { if (state.stop !== 'stopping') set({ stop: 'idle' }); },
    /** While a control screen is open it holds the line: no screen means no heartbeat, so the robot stops itself. */
    hold: () => {
      holders += 1;
      if (!beat) {
        beat = setInterval(() => {
          if (state.status === 'on' && state.role === 'link') write('RB1,H');
          if (state.robot !== 'none' && now() - robotAt > ROBOT_QUIET_MS) set({ robot: 'none', armed: false });
        }, BEAT_MS);
      }
      return () => {
        holders -= 1;
        if (holders) return;
        clearInterval(beat); beat = null;
        if (state.armed) api.stop();
      };
    }
  };
  return api;
}

export const robotLink = createRobotLink();
export function useRobotLink(link = robotLink) {
  return useSyncExternalStore(link.subscribe, link.get, link.get);
}
