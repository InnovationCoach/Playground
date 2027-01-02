// @vitest-environment jsdom
/** My Universe in the learner design: nothing of the older dashboard around it, nothing of My Universe lost. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({ explorer: null }));
vi.mock('../src/firebase.js', () => ({
  db: {}, auth: { currentUser: { uid: 'u1' } }, storage: {}, usingEmulators: false, serverTimestamp: () => 0, increment: (n) => n, getAuthClaims: async () => ({}),
  collection: (_db, path) => path, doc: (_db, ...p) => p.join('/'), query: (r) => r, where: () => null, orderBy: () => null, limit: () => null,
  getDoc: async (ref) => io.docs[ref] || { exists: false, data: () => ({}) }, getDocs: async () => ({ docs: [], forEach() {} }), setDoc: (...a) => io.setDoc(...a), updateDoc: async () => {}, addDoc: async () => ({ id: 'x' }), deleteDoc: async () => {}, onSnapshot: () => () => {}
}));
vi.mock('../src/features/universe/explore/MyUniverseExplorer.jsx', () => ({ MyUniverseExplorer: (props) => { io.explorer = props; return <div data-explorer />; } }));

const { LocaleProvider } = await import('../src/app/i18n/LocaleProvider.jsx');
const { UniversePage } = await import('../src/features/skyline/UniversePage.jsx');
const { showsUniverse, showsYoungUniverse, SKYLINE, CURRENT } = await import('../src/features/skyline/skylineSwitch.js');
const { startCreativeLaunch, getActiveCreativeLaunch } = await import('../src/features/pbl/creativeBridge.js');
const { MISSIONS } = await import('../src/features/dashboard/SparkUniverse.jsx');
const { hydratePlan } = await import('../src/features/goals/goalPlan.js');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const open = (props) => act(async () => root.render(<LocaleProvider><UniversePage uid="u1" orgId="org" onOpenActivity={io.openActivity} {...props} /></LocaleProvider>));
const button = (words) => [...host.querySelectorAll('button')].find((b) => words.test(b.getAttribute('aria-label') || b.textContent));
const press = (words) => act(async () => button(words).click());
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/dashboard/universe';
  Object.assign(io, { explorer: null, docs: {}, setDoc: vi.fn(async () => {}), openActivity: vi.fn() });
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
});
afterEach(async () => { vi.useRealTimers(); await act(async () => root.unmount()); host.remove(); });

describe('who gets this page', () => {
  const at = (extra) => ({ contract: SKYLINE, role: 'student', isPrimary: false, route: { screen: 'dashboard', section: 'universe' }, ...extra });
  it('is every learner in the new design, except a primary account, which has its own', () => {
    expect(showsUniverse(at())).toBe(true);
    expect(showsUniverse(at({ isPrimary: true }))).toBe(false);
    expect(showsYoungUniverse(at({ isPrimary: true }))).toBe(true);
    expect(showsUniverse(at({ contract: CURRENT }))).toBe(false); // a staff choice keeps the earlier dashboard
    expect(showsUniverse(at({ role: 'coach' }))).toBe(false);
    for (const section of [undefined, 'learning', 'creative']) expect(showsUniverse(at({ route: { screen: 'dashboard', section } }))).toBe(false);
  });
});

describe('the page', () => {
  it('has one title and none of the older dashboard', async () => {
    await open();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('.sd-root, .md-root')).toBeNull();
    expect(host.textContent).not.toMatch(/My Dashboard|My Quests|My Progress|Grid view|Personalise/);
  });
  it('opens the explorer with the learner\'s own account, and closes it again', async () => {
    await open();
    await press(/^Enter My Universe/);
    expect(io.explorer).toMatchObject({ preview: false, enablePlayground: true, uid: 'u1', viewer: { uid: 'u1', orgId: 'org' }, initialArrival: null, allowInReviewMissions: false });
    await act(async () => io.explorer.onClose());
    expect(host.querySelector('[data-explorer]')).toBeNull();
    await press(/^Enter My Universe/);
    await act(async () => io.explorer.onOpenActivity('coding', { a: 1 }));
    expect(io.openActivity).toHaveBeenCalledWith('coding', { a: 1 });
  });
  it('starts each mission at its own planet and route', async () => {
    await open();
    for (const m of MISSIONS) {
      await act(async () => host.querySelector(`button[aria-label="Start: ${m.title}"]`).click());
      expect(io.explorer.initialArrival).toEqual({ planetId: m.planetId, missionId: m.missionId, routeId: m.routeId });
      await act(async () => io.explorer.onClose());
    }
  });
  it('keeps Mission Builder, and lets the learner choose the interests it uses', async () => {
    vi.useFakeTimers();
    await open();
    expect(host.textContent).toContain('Make a mission fit you');
    await press(/^Space$|^Music$|^Sport/);
    const chosen = host.querySelector('.sky-chips [aria-pressed="true"]').textContent;
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    const saves = io.setDoc.mock.calls.filter(([, d]) => d.activityId === 'dashboard-prefs');
    expect(saves.at(-1)[1].interests).toEqual([chosen]);
    expect(host.textContent).toContain('Saved to your account');
  });
  it('shows goals the learner finished', async () => {
    io.docs['users/u1'] = { exists: true, data: () => ({ goalPlan: hydratePlan({ version: 3, updatedAt: 5, goals: [{ id: 'g1', category: 'academic', explore: 'Learn fractions', done: true, steps: [] }, { id: 'g2', category: 'academic', explore: 'Not yet', steps: [] }] }) }) };
    await open();
    expect(host.querySelector('.sky-uni-goals').textContent).toBe('Learn fractions');
  });
});

describe('the way back to a project', () => {
  const launch = () => startCreativeLaunch({ programId: 'robo', programTitle: 'Robo-Buddy', phaseId: 'prototype', toolKind: 'universe', returnHash: '#/pbl/programs/robo/plan' });
  it('is there only when a project sent the learner', async () => {
    await open();
    expect(host.querySelector('.pr-bar')).toBeNull();
  });
  it.each([[/^Bookmark/, 1], [/^Back to Project/, 0]])('%s returns to the project', async (words, kept) => {
    launch();
    await open();
    expect(host.querySelector('.pr-bar').textContent).toContain('Robo-Buddy · Stage: prototype');
    await press(words);
    expect(window.location.hash).toBe('#/pbl/programs/robo/plan');
    expect(getActiveCreativeLaunch()).toBeNull();
    expect(Object.keys(localStorage).filter((k) => k.includes('creativeArtifacts'))).toHaveLength(kept);
  });
});
