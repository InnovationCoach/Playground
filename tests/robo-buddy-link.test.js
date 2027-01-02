/** The USB and radio link for Robo-Buddy, with a stand-in for the official connection library. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { MicropythonFsHex, microbitBoardId } from '@microbit/microbit-fs';
import { createUSBConnection } from '@microbit/microbit-connection/usb';
import { createRobotLink, programFiles, usbProblem } from '../src/features/pbl/programs/roboBuddy/robotLink.js';
import { COACH_ITEMS } from '../src/features/pbl/programs/roboBuddy/setup.js';

const setup = { number: 23, coach: { items: COACH_ITEMS.map((c) => c.id), name: 'Khun Nok', at: 1 } };
const code = 'from microbit import *\nfrom robobuddy import *\nstand()\n';

function fakeUsb({ board = 'V2', fail = null } = {}) {
  const on = {};
  const usb = {
    lines: [], flashed: [],
    addEventListener: (k, f) => { on[k] = f; },
    initialize: async () => {},
    connect: async () => { if (fail) throw fail; on.status({ status: 'Connected' }); },
    disconnect: async () => on.status({ status: 'Disconnected' }),
    getBoardVersion: () => board,
    serialWrite: async (d) => { usb.lines.push(d.trim()); },
    flash: async (src, opts) => { opts.progress('PartialFlashing', 0.5); usb.flashed.push(await src(board)); },
    say: (d) => on.serialdata({ data: d }),
    status: (s) => on.status({ status: s })
  };
  return usb;
}
const connected = async (o) => {
  const usb = fakeUsb(o);
  const link = createRobotLink({ load: async () => usb, build: async (files) => files });
  await link.connect();
  return { usb, link };
};

beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('browser support', () => {
  it('explains iPad Safari, other browsers and insecure pages in plain words', () => {
    expect(usbProblem({ usb: {} }, true)).toBeNull();
    expect(usbProblem({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari', maxTouchPoints: 5 }, true)).toMatch(/iPads/);
    expect(usbProblem({ userAgent: 'Firefox', maxTouchPoints: 0 }, true)).toMatch(/Chrome or Edge/);
    expect(usbProblem({ usb: {} }, false)).toMatch(/secure/);
  });
});

describe('connecting and sending', () => {
  it('matches the calls of the real library', () => {
    const real = createUSBConnection();
    for (const k of ['initialize', 'connect', 'disconnect', 'getBoardVersion', 'serialWrite', 'flash', 'addEventListener']) expect(typeof real[k]).toBe('function');
  });

  it('asks who is there, and recognises the link', async () => {
    const { usb, link } = await connected();
    await vi.advanceTimersByTimeAsync(10);
    expect(usb.lines).toContain('RB1,WHO');
    usb.say('RB2,LI'); usb.say('NK,23\r\n');
    expect(link.get()).toMatchObject({ status: 'on', role: 'link', number: 23 });
  });

  it('refuses a V1 board and stays quiet when the chooser is closed', async () => {
    const v1 = await connected({ board: 'V1' });
    expect(v1.link.get().error).toMatch(/micro:bit V1/);
    const closed = await connected({ fail: Object.assign(new Error('x'), { code: 'no-device-selected' }) });
    expect(closed.link.get().error).toBeNull();
  });

  it('sends to the robot only after the coach check, and never unsafe code', async () => {
    const { usb, link } = await connected();
    expect(await link.send('code', { setup: { number: 23 }, code })).toBe(false);
    expect(link.get().error).toMatch(/coach/);
    expect(await link.send('code', { setup, code: `${code}pin8.write_analog(5)` })).toBe(false);
    expect(usb.flashed).toEqual([]);
    expect(await link.send('code', { setup, trims: { lf: -4 }, code })).toBe(true);
    expect(usb.flashed[0]['program.py']).toBe(code);
    expect(usb.flashed[0]['rb_config.py']).toMatch(/TRIM = \(0, 0, -4, 0\)/);
    expect(link.get().notice).toMatch(/Unplug the USB cable/);
  });

  it('the files fit on a micro:bit V2 with the real MicroPython file', () => {
    const hex = readFileSync(new URL('../src/features/pbl/programs/roboBuddy/firmware/micropython-microbit-v2.1.1.hex', import.meta.url), 'utf8');
    for (const kind of ['link', 'live', 'code']) {
      const fs = new MicropythonFsHex([{ hex, boardId: microbitBoardId.V2 }]);
      const files = programFiles(kind, { setup, trims: {}, code: code + '#'.repeat(3000) });
      for (const [n, b] of Object.entries(files)) { expect(b).toMatch(/^[\x00-\x7F]*$/); fs.write(n, b); }
      expect(fs.getStorageRemaining()).toBeGreaterThan(0);
      expect(fs.getIntelHex(microbitBoardId.V2).length).toBeGreaterThan(1e6);
    }
  });
});

describe('Stop and the heartbeat', () => {
  const live = async () => {
    const c = await connected();
    c.usb.say('RB2,LINK,23\n'); c.usb.say('RB2,PONG,live,1\n');
    await vi.advanceTimersByTimeAsync(1);
    c.usb.lines.length = 0;
    return c;
  };

  it('repeats Stop until the robot confirms', async () => {
    const { usb, link } = await live();
    expect(link.get().armed).toBe(true);
    link.stop();
    await vi.advanceTimersByTimeAsync(450);
    expect(usb.lines.filter((l) => l === 'RB1,STOP').length).toBeGreaterThanOrEqual(3);
    link.command('G,forward,4');
    usb.say('RB2,STOPPED,app\n');
    expect(link.get()).toMatchObject({ stop: 'stopped', armed: false });
    await vi.advanceTimersByTimeAsync(1000);
    expect(usb.lines.some((l) => l.includes('forward'))).toBe(false);
  });

  it('never claims the robot stopped when it did not answer', async () => {
    const { link } = await live();
    link.stop();
    await vi.advanceTimersByTimeAsync(2500);
    expect(link.get().stop).toBe('no-answer');
  });

  it('drops waiting moves when Stop is pressed', async () => {
    const { usb, link } = await live();
    link.command('S,0,95'); link.command('S,0,99'); link.stop();
    await vi.advanceTimersByTimeAsync(20);
    expect(usb.lines.at(-1)).toBe('RB1,STOP');
    expect(usb.lines).not.toContain('RB1,S,0,99');
  });

  it('beats only while a control screen is open, and stops the robot when it closes', async () => {
    const { usb, link } = await live();
    await vi.advanceTimersByTimeAsync(900);
    expect(usb.lines).toEqual([]);
    const letGo = link.hold();
    await vi.advanceTimersByTimeAsync(1000);
    expect(usb.lines.filter((l) => l === 'RB1,H').length).toBe(3);
    letGo();
    await vi.advanceTimersByTimeAsync(10);
    expect(usb.lines).toContain('RB1,STOP');
  });

  it('shows the robot as gone after a few quiet seconds, and after a pause', async () => {
    const { usb, link } = await live();
    const letGo = link.hold();
    await vi.advanceTimersByTimeAsync(4500);
    expect(link.get()).toMatchObject({ robot: 'none', armed: false });
    usb.say('RB2,PONG,live,1\n'); usb.status('Paused');
    expect(link.get()).toMatchObject({ status: 'paused', armed: false });
    letGo();
  });
});
