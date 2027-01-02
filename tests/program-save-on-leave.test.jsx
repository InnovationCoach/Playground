// @vitest-environment jsdom
/** Project progress reaches the account when the learner leaves, without waiting for the save timer. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fb = vi.hoisted(() => ({ getDoc: vi.fn(), setDoc: vi.fn() }));
vi.mock('../src/firebase.js', () => ({ db: {}, doc: (_db, ...parts) => ({ path: parts.join('/') }), getDoc: fb.getDoc, setDoc: fb.setDoc }));
import { startProgram } from '../src/features/pbl/programs/progress.js';
import { useProgramProgress } from '../src/features/pbl/programs/useProgramProgress.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const A = { id: 'solar', phases: [], sessions: [] }, B = { id: 'robot', phases: [], sessions: [] };
const none = { exists: () => false, data: () => null };
const path = (id) => `users/amy/programProgress/${id}`;
const sent = () => fb.setDoc.mock.calls.map(([ref, data]) => [ref.path, data.startedAt]);
let root, host, hook;
const Page = ({ program }) => { hook = useProgramProgress('amy', program); return <p>{hook.syncState}</p>; };
const show = (node) => act(async () => { root.render(node); });
const start = (at) => act(async () => { hook.apply((p) => startProgram(p, at)); });
const hide = (state) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state }); document.dispatchEvent(new Event('visibilitychange')); };

beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear(); fb.getDoc.mockReset().mockResolvedValue(none); fb.setDoc.mockReset().mockResolvedValue();
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); delete document.visibilityState; vi.useRealTimers(); });

describe('Saving project progress on the way out', () => {
  it('saves at once when the learner goes to another page, and only once', async () => {
    await show(<Page program={A} />); await start(1000); expect(sent()).toEqual([]);
    await show(null); expect(sent()).toEqual([[path('solar'), 1000]]);
    await act(async () => { vi.advanceTimersByTime(10000); }); expect(sent()).toHaveLength(1);
  });
  it('saves to the project just left, not the one opened next', async () => {
    await show(<Page program={A} />); await start(1000);
    await show(<Page program={B} />); await act(async () => { vi.advanceTimersByTime(10000); });
    expect(sent()).toEqual([[path('solar'), 1000]]); expect(hook.progress.startedAt).toBeNull(); expect(hook.syncState).toBe('idle');
  });
  it.each([['the tab is hidden', () => hide('hidden')], ['the page closes', () => window.dispatchEvent(new Event('pagehide'))]])('saves when %s', async (_name, leave) => {
    await show(<Page program={A} />); await start(1000);
    await act(async () => { leave(); }); expect(sent()).toEqual([[path('solar'), 1000]]);
    await act(async () => { vi.advanceTimersByTime(10000); }); expect(sent()).toHaveLength(1);
  });
  it('still waits for the timer while the learner stays', async () => {
    await show(<Page program={A} />); await start(1000);
    await act(async () => { vi.advanceTimersByTime(2400); }); expect(sent()).toHaveLength(0);
    await act(async () => { vi.advanceTimersByTime(200); }); expect(sent()).toHaveLength(1);
  });
  it('sends nothing when the learner only looked', async () => {
    fb.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ version: 1, programId: 'solar', startedAt: 500, sessions: {}, updatedAt: 600 }) });
    await show(<Page program={A} />); expect(hook.progress.startedAt).toBe(500);
    await show(null); expect(sent()).toEqual([]);
  });
  it('never sends before the saved copy has loaded', async () => {
    fb.getDoc.mockReturnValue(new Promise(() => {}));
    await show(<Page program={A} />); await start(1000); await show(null);
    expect(sent()).toEqual([]); expect(JSON.parse(localStorage.getItem('hearisland.pblProgram.v1:amy:solar')).startedAt).toBe(1000);
  });
});
