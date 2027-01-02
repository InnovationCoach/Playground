/** @vitest-environment jsdom */
/** Starting a project from its page: it must be marked started and enrolled, or Today never lists it. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fb = vi.hoisted(() => ({ getDoc: vi.fn(), set: vi.fn(), commit: vi.fn() }));
vi.mock('../src/firebase.js', () => ({
  db: {}, auth: { currentUser: null }, usingEmulators: true,
  doc: vi.fn((_db, ...parts) => ({ path: parts.join('/') })),
  getDoc: fb.getDoc, setDoc: vi.fn(async () => {}),
  collection: vi.fn(() => ({})), getDocs: vi.fn(async () => ({ forEach: () => {} })),
  query: vi.fn(() => ({})), where: vi.fn(() => ({})),
  writeBatch: vi.fn(() => ({ set: fb.set, commit: fb.commit })),
  arrayUnion: vi.fn((v) => v), serverTimestamp: vi.fn(() => 0)
}));
import { SOLAR_MOTION_PROGRAM_ID as ID } from '../src/features/pbl/programs/solarMotionProgram.js';
import { ProgramDetail } from '../src/features/pbl/programs/ProgramDetail.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};
const KEY = `hearisland.pblProgram.v1:amy:${ID}`, ENROLMENT = `enrolments/amy_${ID}`;
const none = { exists: () => false, data: () => null };
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const saved = () => JSON.parse(localStorage.getItem(KEY) || 'null');
const enrolled = () => fb.set.mock.calls.filter(([ref]) => ref.path === ENROLMENT).map(([, data]) => data);
let root, host;
const open = async (extra = {}) => {
  await act(async () => { root.render(<ProgramDetail programId={ID} uid="amy" isCoach={false} {...extra} />); });
  await flush(); await flush();
};
const press = async (name) => {
  const button = [...host.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(name));
  expect(button, name).toBeTruthy();
  await act(async () => { button.click(); }); await flush(); await flush();
};

beforeEach(() => {
  localStorage.clear(); fb.set.mockClear(); fb.getDoc.mockReset().mockResolvedValue(none); fb.commit.mockReset().mockResolvedValue();
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('Starting a project', () => {
  it.each(['Start challenge', 'Track progress'])('%s starts the project and enrols the learner', async (name) => {
    await open(); expect(saved()?.startedAt).toBeFalsy();
    await press(name);
    expect(saved().startedAt).toBeGreaterThan(0);
    expect(enrolled()).toEqual([expect.objectContaining({ learnerId: 'amy', programId: ID, status: 'active', source: 'self-added' })]);
    expect(host.querySelector('.pg-chal-cta').textContent).toContain('Continue challenge');
  });
  it('keeps the first start date and does not enrol twice', async () => {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, programId: ID, sessionKeys: 'course', startedAt: 1000, sessions: {}, badges: [], updatedAt: 2000 }));
    fb.getDoc.mockImplementation(async (ref) => (ref.path === ENROLMENT ? { exists: () => true, data: () => ({ status: 'active' }) } : none));
    await open(); await press('Continue challenge');
    expect(saved().startedAt).toBe(1000); expect(enrolled()).toHaveLength(0);
  });
  it('waits for saved work from another device instead of starting over it', async () => {
    let answer; const cloud = new Promise((resolve) => { answer = resolve; });
    fb.getDoc.mockImplementation((ref) => (ref.path.includes('/programProgress/') ? cloud : Promise.resolve(none)));
    await open(); await press('Start challenge');
    expect(saved()).toBeNull(); expect(enrolled()).toHaveLength(0);
    answer({ exists: () => true, data: () => ({ version: 1, programId: ID, sessionKeys: 'course', startedAt: 1000, sessions: {}, badges: [], updatedAt: 2000 }) });
    await flush(); await flush();
    expect(saved().startedAt).toBe(1000); expect(enrolled()).toHaveLength(1);
  });
  it('says so when the learner could not be enrolled, and keeps the start', async () => {
    fb.commit.mockRejectedValue(new Error('offline'));
    await open(); await press('Start challenge');
    expect(saved().startedAt).toBeGreaterThan(0); expect(document.body.textContent).toContain('could not add it to Today');
  });
  it('never starts or enrols for a coach', async () => {
    await open({ uid: 'coach', isCoach: true });
    expect(host.textContent).not.toContain('Start challenge'); expect(fb.set).not.toHaveBeenCalled();
  });
});
