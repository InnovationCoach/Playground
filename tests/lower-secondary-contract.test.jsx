// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/services/api/apiClient.js', () => ({ schoolRequest: vi.fn() }));
import { schoolRequest } from '../src/services/api/apiClient.js';
import { evaluateLayoutSelection } from '../server/lib/layoutSelection.js';
import { useLayoutContract, WAIT_MS } from '../src/features/lowerSecondary/useLayoutContract.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, seen, replies;
const session = (uid, staffOverride = null) => ({ uid, layoutSelection: evaluateLayoutSelection({ role: 'student', trustedAge: 13, trustedAgeStatus: 'valid', staffOverride }) });
const kept = (uid) => session(uid, 'existing'); // staff kept this learner on the current dashboard
const ON = { pending: false, contract: { design: 'skyline' } };
const KEPT = { pending: false, contract: { design: 'current' } };
const OFF = { pending: false, contract: null }; // not a learner
const WAITING = { pending: true, contract: null };
function Probe(props) { seen.push({ uid: props.uid, ...useLayoutContract(props) }); return null; }
const show = (props) => act(async () => { root.render(<Probe isStudent onDashboard {...props} />); });
const now = () => { const { uid, ...rest } = seen.at(-1); return rest; };
const settle = (i, value) => act(async () => { if (value instanceof Error) replies[i].reject(value); else replies[i].resolve(value); });
const pass = (ms) => act(async () => { vi.advanceTimersByTime(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  seen = []; replies = [];
  schoolRequest.mockReset().mockImplementation(() => new Promise((resolve, reject) => { replies.push({ resolve, reject }); }));
  root = createRoot(document.createElement('div'));
});
afterEach(() => { act(() => root.unmount()); vi.useRealTimers(); });

describe('asking the server which layout to show', () => {
  it('asks the real school service once, waits, then uses a verified answer', async () => {
    await show({ uid: 'a' });
    expect(schoolRequest.mock.calls).toEqual([['GET', '/api/me']]);
    expect(now()).toEqual(WAITING);
    await settle(0, session('a'));
    expect(now()).toEqual(ON);
    await show({ uid: 'a', onDashboard: false });
    await show({ uid: 'a' });
    expect(schoolRequest).toHaveBeenCalledTimes(1);
  });
  it('keeps the current dashboard for a learner staff chose it for', async () => {
    await show({ uid: 'a' });
    await settle(0, kept('a'));
    expect(now()).toEqual(KEPT);
  });
  it('never asks for staff, parents or a signed-out visitor', async () => {
    await show({ uid: 'a', isStudent: false });
    await show({ uid: undefined });
    expect(schoolRequest).not.toHaveBeenCalled();
    expect(now()).toEqual(OFF);
  });
  it('gives Skyline when the request fails', async () => {
    await show({ uid: 'a' });
    await settle(0, new Error('offline'));
    expect(now()).toEqual(ON);
  });
  it('gives Skyline when the request cannot even be made', async () => {
    schoolRequest.mockImplementation(() => { throw new Error('no client'); });
    await show({ uid: 'a' });
    expect(now()).toEqual(ON);
  });
  it.each([['empty', null], ['without a layout', { uid: 'a' }], ['for another account', kept('b')]])('gives Skyline when the answer is %s', async (_, answer) => {
    await show({ uid: 'a' });
    await settle(0, answer);
    expect(now()).toEqual(ON);
  });
  it('stops waiting for a slow server, and never swaps a dashboard in use', async () => {
    await show({ uid: 'a' });
    await pass(WAIT_MS - 1);
    expect(now()).toEqual(WAITING);
    await pass(1);
    expect(now()).toEqual(ON);
    await settle(0, kept('a'));
    expect(now()).toEqual(ON);
    await show({ uid: 'a', onDashboard: false });
    await show({ uid: 'a' });
    expect(now()).toEqual(KEPT);
  });
  it('drops the first learner\'s answer when another signs in', async () => {
    await show({ uid: 'a' });
    await settle(0, session('a'));
    await show({ uid: 'b' });
    expect(seen.filter((s) => s.uid === 'b').every((s) => s.contract === null)).toBe(true);
    await settle(1, new Error('offline'));
    expect(now()).toEqual(ON);
  });
  it('ignores a reply that arrives after the account has changed', async () => {
    await show({ uid: 'a' });
    await show({ uid: 'b' });
    await settle(0, kept('a'));
    expect(now()).toEqual(WAITING);
  });
  it('asks again after signing out and in, and forgets the old answer', async () => {
    await show({ uid: 'a' });
    await settle(0, session('a'));
    await show({ uid: null });
    expect(now()).toEqual(OFF);
    await show({ uid: 'a' });
    expect(schoolRequest).toHaveBeenCalledTimes(2);
    expect(now()).toEqual(WAITING);
  });
});
