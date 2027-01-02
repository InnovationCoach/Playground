/** My Universe saves must reach the server one at a time and in order. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveRemotePlaygroundState } from '../src/features/universe/playground/playgroundClient.js';

const signedIn = (uid) => ({ currentUser: { uid, getIdToken: async () => `token-${uid}` } });
const save = (auth, n) => saveRemotePlaygroundState({ auth, state: { n } });
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
let calls;
const answer = (i, status) => calls[i].resolve({ ok: status === 200, status });
beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  vi.stubGlobal('fetch', vi.fn((url, init) => new Promise((resolve, reject) => {
    calls.push({ n: JSON.parse(init.body).state.n, token: init.headers.Authorization, resolve, reject });
  })));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('My Universe save queue', () => {
  it('sends the next save only when the one before has finished, and skips none', async () => {
    const auth = signedIn('a');
    const all = [save(auth, 1), save(auth, 2), save(auth, 3)];
    await settle();
    expect(calls.map((c) => c.n)).toEqual([1]);
    answer(0, 200); await settle();
    expect(calls.map((c) => c.n)).toEqual([1, 2]);
    answer(1, 200); await settle();
    answer(2, 200);
    expect(await Promise.all(all)).toEqual([true, true, true]);
    expect(calls.map((c) => c.n)).toEqual([1, 2, 3]);
  });
  it('tries a refused save once more, then says it was not saved', async () => {
    const auth = signedIn('b');
    const first = save(auth, 1);
    await settle(); answer(0, 409); await settle(300); answer(1, 200);
    expect(await first).toBe(true);
    const second = save(auth, 2);
    await settle(); answer(2, 409); await settle(300); answer(3, 409);
    expect(await second).toBe(false);
    expect(calls).toHaveLength(4);
  });
  it('goes straight to the newest save when the connection drops', async () => {
    const auth = signedIn('c');
    const all = [1, 2, 3, 4].map((n) => save(auth, n));
    await settle(); calls[0].reject(new Error('offline')); await settle();
    expect(calls.map((c) => c.n)).toEqual([1, 4]);
    answer(1, 200);
    expect(await Promise.all(all)).toEqual([false, true, true, true]);
  });
  it('never saves one learner’s work as another learner', async () => {
    const auth = signedIn('d');
    const mine = [save(auth, 1), save(auth, 2)];
    await settle();
    auth.currentUser = signedIn('e').currentUser;
    answer(0, 200);
    expect(await Promise.all(mine)).toEqual([true, false]);
    expect(calls.map((c) => c.token)).toEqual(['Bearer token-d']);
  });
  it('keeps working after a failure, and does nothing when signed out', async () => {
    const auth = signedIn('f');
    const first = save(auth, 1);
    await settle(); answer(0, 503);
    expect(await first).toBe(false);
    const second = save(auth, 2);
    await settle(); answer(1, 200);
    expect(await second).toBe(true);
    expect(await save({ currentUser: null }, 3)).toBe(false);
    expect(calls).toHaveLength(2);
  });
});
