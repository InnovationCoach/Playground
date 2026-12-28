// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  observer: null,
  profileDocs: new Map(),
  profileWatchers: new Map(),
  otherListenerUnsubs: [],
  logout: null,
  schoolRequest: null,
  signUpSpy: null,
  setDocSpy: null,
  resetCacheSpy: null,
  events: [],
  mockCurrentUser: null
}));

vi.mock('../src/firebase.js', () => ({
  auth: {
    get currentUser() { return h.mockCurrentUser; },
    signOut: vi.fn(async () => {})
  },
  db: {
    collection: (name) => ({
      doc: (id) => ({ path: `${name}/${id}` })
    })
  },
  doc: (_db, ...parts) => ({ path: parts.join('/') }),
  getDoc: async (ref) => {
    h.events.push(['getDoc', ref.path]);
    const data = h.profileDocs.get(ref.path);
    return { exists: () => data !== undefined, data: () => data };
  },
  setDoc: (...args) => h.setDocSpy(...args),
  createUserWithEmailAndPassword: (...args) => h.signUpSpy(...args),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(async () => {}),
  onAuthStateChanged: vi.fn(() => () => {}),
  onIdTokenChanged: vi.fn(() => () => {}),
  collection: () => ({}),
  addDoc: vi.fn(),
  getDocs: vi.fn(),
  deleteDoc: vi.fn(),
  serverTimestamp: () => 'ts',
  getMicrosoftOAuthProvider: () => null,
  getDevStoredUser: () => null,
  usingEmulators: false,
  getAuthClaims: async () => ({}),
  resetFirestoreCache: async () => {
    h.events.push(['resetFirestoreCache']);
    h.resetCacheSpy?.();
    return true;
  },
  onSnapshot: (ref, onNext, onErr) => {
    const entry = { onNext, onErr, active: true };
    h.profileWatchers.set(ref.path, entry);
    return () => {
      entry.active = false;
      if (h.profileWatchers.get(ref.path) === entry) h.profileWatchers.delete(ref.path);
    };
  }
}));

vi.mock('../src/services/api/apiClient.js', () => ({
  schoolRequest: (...args) => h.schoolRequest(...args),
  ApiError: class ApiError extends Error {
    constructor(opts = {}) {
      super(opts.message || opts.code || 'Error');
      Object.assign(this, opts);
    }
  }
}));

vi.mock('../src/utils/timeTracker.js', () => ({
  startTimeTracking: () => {},
  stopTimeTracking: () => {}
}));

vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({
  useLocale: () => ({ t: (k) => k, locale: 'en', setLocale: () => {} })
}));

const {
  __resetSessionGuardForTests,
  activeListenerCount,
  broadcastSessionEvent,
  bumpSessionEpoch,
  clearSensitiveRouteHistory,
  emitRevocationSignal,
  getSessionEpoch,
  isScopeReduced,
  registerSnapshotUnsubscribe
} = await import('../src/services/sessionGuard.js');
const { signUpUser, getUserProfile } = await import('../src/auth.js');
const { purgeUserDataFor, purgeUnscopedUserData } = await import('../src/utils/deviceData.js');
const { AuthProvider, useAuth } = await import('../src/app/AuthProvider.jsx');
const { LoginPage } = await import('../src/features/auth/LoginPage.jsx');

// Capture subscribeToAuth observer from AuthProvider via a lightweight spy
vi.spyOn(await import('../src/auth.js'), 'subscribeToAuth').mockImplementation((cb) => {
  h.observer = cb;
  return () => { h.observer = null; };
});
vi.spyOn(await import('../src/auth.js'), 'logoutUser').mockImplementation(async () => {
  h.logout?.();
  return { success: true };
});

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
};

const makeUser = (uid, claims) => ({
  uid,
  email: `${uid}@example.test`,
  providerData: [{ providerId: 'password' }],
  getIdToken: async () => `tok-${uid}`,
  getIdTokenResult: async () => ({ claims: { ...claims } })
});

let host, root, seen;
function Probe() {
  seen = useAuth();
  return <div data-status={seen.status} data-uid={seen.user?.uid || ''} />;
}

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  sessionStorage.clear();
  __resetSessionGuardForTests();
  h.profileDocs.clear();
  h.profileWatchers.clear();
  h.otherListenerUnsubs = [];
  h.logout = vi.fn();
  h.signUpSpy = vi.fn();
  h.setDocSpy = vi.fn();
  h.resetCacheSpy = vi.fn();
  h.events = [];
  h.schoolRequest = vi.fn(async () => ({ status: 'pending' }));
  h.mockCurrentUser = null;
  window.history.replaceState(null, '', '/#/');
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('Self-registration disabled & missing profiles fail closed', () => {
  it('refuses signUpUser without creating an Auth user or writing Firestore', async () => {
    const res = await signUpUser('new@example.test', 'Secret123!', 'New');
    expect(res).toMatchObject({ success: false, code: 'SELF_SIGNUP_DISABLED' });
    expect(h.signUpSpy).not.toHaveBeenCalled();
    expect(h.setDocSpy).not.toHaveBeenCalled();
  });

  it('LoginPage shows no self-signup toggle or registration form', async () => {
    await act(async () => root.render(<LoginPage />));
    expect(host.textContent).toContain('Self-registration is disabled');
    expect(host.querySelector('#su-name')).toBeNull();
    expect(host.querySelector('#su-code')).toBeNull();
    expect(host.querySelector('#su-age')).toBeNull();
  });

  it('getUserProfile never fabricates or writes a fallback profile when missing', async () => {
    const profile = await getUserProfile('missing-uid', 'missing@example.test');
    expect(profile).toMatchObject({ _missingProfile: true, status: 'missing', role: null, orgId: null, schoolIds: [] });
    expect(h.setDocSpy).not.toHaveBeenCalled();
  });

  it('AuthProvider fails closed with actionable recovery on missing profile or incomplete scope', async () => {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    const u = makeUser('missing-u1', { role: 'student', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['c1'] });
    h.mockCurrentUser = u;
    await act(async () => h.observer(u));
    await settle();
    expect(seen.status).toBe('access-blocked');
    expect(seen.recovery?.code).toBe('PROFILE_MISSING');
    expect(seen.recovery?.missingScope).toEqual(['profile']);

    // Incomplete scope (missing orgId & status)
    h.profileDocs.set('users/incomplete-u2', { uid: 'incomplete-u2', role: 'student', classIds: ['c1'], schoolIds: [] });
    const u2 = makeUser('incomplete-u2', { role: 'student', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['c1'] });
    h.mockCurrentUser = u2;
    await act(async () => h.observer(u2));
    await settle();
    expect(seen.status).toBe('access-blocked');
    expect(seen.recovery?.code).toBe('SCOPE_INCOMPLETE');
    expect(seen.recovery?.missingScope).toEqual(expect.arrayContaining(['status', 'schoolIds']));
  });
});

describe('Revocation, listener cleanup, stale reply rejection, and cross-tab/back protection', () => {
  it('unsubscribes active listeners, blanks views, and replaces sensitive hash on class removal, role change, suspension, and deletion', async () => {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    const coachClaims = { role: 'teacher', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['c1'] };
    h.profileDocs.set('users/coach-1', { uid: 'coach-1', ...coachClaims, status: 'active' });
    const coach = makeUser('coach-1', coachClaims);
    h.mockCurrentUser = coach;
    window.history.replaceState(null, '', '/#/coach/dashboard');

    await act(async () => h.observer(coach));
    await settle();
    expect(seen.status).toBe('ready');

    const extraUnsub = vi.fn();
    registerSnapshotUnsubscribe(extraUnsub);
    expect(h.profileWatchers.has('users/coach-1')).toBe(true);
    expect(activeListenerCount()).toBe(1);
    const epochBefore = getSessionEpoch();

    // Remove class assignment live
    await act(async () => {
      h.profileWatchers.get('users/coach-1').onNext({
        exists: () => true,
        data: () => ({ uid: 'coach-1', ...coachClaims, classIds: [], status: 'active' })
      });
    });
    await settle();
    expect(extraUnsub).toHaveBeenCalledTimes(1);
    expect(getSessionEpoch()).toBeGreaterThan(epochBefore);
    expect(window.location.hash).toBe('#/');

    // Delete profile live -> immediately blocked
    h.profileDocs.set('users/coach-1', { uid: 'coach-1', ...coachClaims, status: 'active' });
    await act(async () => h.observer(coach));
    await settle();
    const delUnsub = vi.fn();
    registerSnapshotUnsubscribe(delUnsub);
    await act(async () => {
      h.profileWatchers.get('users/coach-1').onNext({ exists: () => false, data: () => undefined });
    });
    await settle();
    expect(delUnsub).toHaveBeenCalledTimes(1);
    expect(seen.status).toBe('access-blocked');
    expect(seen.recovery?.code).toBe('PROFILE_MISSING');

    // API revocation signal blanks session promptly
    const u2Claims = { role: 'teacher', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['c1'] };
    h.profileDocs.set('users/coach-2', { uid: 'coach-2', ...u2Claims, status: 'active' });
    const coach2 = makeUser('coach-2', u2Claims);
    h.mockCurrentUser = coach2;
    await act(async () => h.observer(coach2));
    await settle();
    expect(seen.status).toBe('ready');

    const revUnsub = vi.fn();
    registerSnapshotUnsubscribe(revUnsub);
    await act(async () => {
      emitRevocationSignal({ status: 403, code: 'FORBIDDEN', reason: 'PROFILE_MISSING', uid: 'coach-2' });
    });
    await settle();
    expect(revUnsub).toHaveBeenCalledTimes(1);
    expect(seen.status).toBe('access-blocked');
  });

  it('handles cross-tab sign-out, BFCache pageshow mismatch, and offline->online re-verification', async () => {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    const claims = { role: 'teacher', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['c1'] };
    h.profileDocs.set('users/tab-coach', { uid: 'tab-coach', ...claims, status: 'active' });
    const u = makeUser('tab-coach', claims);
    h.mockCurrentUser = u;
    await act(async () => h.observer(u));
    await settle();
    expect(seen.status).toBe('ready');

    // Offline pauses sensitive staff views
    await act(async () => { window.dispatchEvent(new Event('offline')); });
    await settle();
    expect(seen.isOffline).toBe(true);

    // Suspended while offline -> online re-verification signs out immediately
    h.profileDocs.set('users/tab-coach', { uid: 'tab-coach', ...claims, status: 'suspended' });
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await settle();
    expect(seen.status).toBe('signed-out');
    expect(h.logout).toHaveBeenCalled();

    // Cross-tab SIGN_OUT unsubscribes and resets (simulate browser delivering StorageEvent from another tab)
    h.profileDocs.set('users/tab-coach', { uid: 'tab-coach', ...claims, status: 'active' });
    await act(async () => h.observer(u));
    await settle();
    const unsub = vi.fn();
    registerSnapshotUnsubscribe(unsub);
    await act(async () => {
      const payload = broadcastSessionEvent({ type: 'SIGN_OUT', uid: 'tab-coach' });
      window.dispatchEvent(new StorageEvent('storage', { key: 'hearisland:sessionEvent', newValue: JSON.stringify(payload) }));
    });
    await settle();
    expect(unsub).toHaveBeenCalledTimes(1);
    expect(seen.status).toBe('signed-out');

    // BFCache restore with no currentUser clears immediately
    h.profileDocs.set('users/tab-coach', { uid: 'tab-coach', ...claims, status: 'active' });
    await act(async () => h.observer(u));
    await settle();
    h.mockCurrentUser = null;
    await act(async () => {
      const evt = new Event('pageshow');
      Object.defineProperty(evt, 'persisted', { value: true });
      window.dispatchEvent(evt);
    });
    await settle();
    expect(seen.status).toBe('signed-out');
  });

  it('purges unscoped/view caches across account switch while preserving legitimate UID-scoped drafts', () => {
    // Legacy unscoped leaky keys
    localStorage.setItem('hearisland.coachStudio.draftUnit.v1', '{"unitTitle":"Leak"}');
    localStorage.setItem('hearisland.activeProgram.lastTransferred', '{"id":"p1"}');
    sessionStorage.setItem('hearisland.creativeLaunch.v1', '{"programId":"p1"}');
    // User A cached views (must be purged)
    localStorage.setItem('goalPlan_userA', '{"goals":[]}');
    localStorage.setItem('hearisland.activeProgram.userA', 'prog1');
    sessionStorage.setItem('hearisland.searchDiscovery.v1:userA', '{"tab":"all"}');
    // User A legitimate UID-scoped drafts (must be PRESERVED)
    localStorage.setItem('hearisland.coachStudio.draftUnit.v1:userA', '{"unitTitle":"Saved Coach Draft"}');
    localStorage.setItem('hearisland.pbl.v1:userA:term', '{"notes":"Keep me"}');
    localStorage.setItem('hearisland.pblProgram.v1:userA:solar', '{"step":2}');
    sessionStorage.setItem('spark.stageDraft.v1:["userA","prog","p1"]', '{"notes":"Draft A"}');

    purgeUnscopedUserData();
    purgeUserDataFor('userA');

    // Unscoped + view caches gone
    expect(localStorage.getItem('hearisland.coachStudio.draftUnit.v1')).toBeNull();
    expect(localStorage.getItem('hearisland.activeProgram.lastTransferred')).toBeNull();
    expect(sessionStorage.getItem('hearisland.creativeLaunch.v1')).toBeNull();
    expect(localStorage.getItem('goalPlan_userA')).toBeNull();
    expect(localStorage.getItem('hearisland.activeProgram.userA')).toBeNull();
    expect(sessionStorage.getItem('hearisland.searchDiscovery.v1:userA')).toBeNull();

    // Legitimate UID-scoped drafts preserved under userA only
    expect(localStorage.getItem('hearisland.coachStudio.draftUnit.v1:userA')).toBe('{"unitTitle":"Saved Coach Draft"}');
    expect(localStorage.getItem('hearisland.pbl.v1:userA:term')).toBe('{"notes":"Keep me"}');
    expect(localStorage.getItem('hearisland.pblProgram.v1:userA:solar')).toBe('{"step":2}');
    expect(sessionStorage.getItem('spark.stageDraft.v1:["userA","prog","p1"]')).toBe('{"notes":"Draft A"}');
  });

  it('isScopeReduced flags status, role, org, school, and class reductions accurately', () => {
    const base = { role: 'teacher', status: 'active', orgId: 'org-a', schoolIds: ['s1'], classIds: ['c1', 'c2'] };
    expect(isScopeReduced(base, { ...base })).toEqual({ changed: false, revoked: false, reason: null });
    expect(isScopeReduced(base, { ...base, classIds: ['c1'] })).toMatchObject({ revoked: true, reason: 'CLASS_REMOVED' });
    expect(isScopeReduced(base, { ...base, schoolIds: [] })).toMatchObject({ revoked: true, reason: 'SCHOOL_REMOVED' });
    expect(isScopeReduced(base, { ...base, orgId: 'org-b' })).toMatchObject({ revoked: true, reason: 'ORG_CHANGED' });
    expect(isScopeReduced(base, { ...base, role: 'student' })).toMatchObject({ revoked: true, reason: 'ROLE_CHANGED' });
    expect(isScopeReduced(base, { ...base, status: 'suspended' })).toMatchObject({ revoked: true, reason: 'SUSPENDED' });
    expect(isScopeReduced(base, { ...base, classIds: ['c1', 'c2', 'c3'] })).toMatchObject({ changed: true, revoked: false, reason: 'SCOPE_EXPANDED' });
  });

  it('resets Firestore SDK memory cache BEFORE reading the next user profile on account switch while preserving drafts', async () => {
    const prevFirebase = globalThis.firebase;
    globalThis.firebase = { apps: [{}], firestore: () => ({}) };
    try {
      await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
      const coachClaims = { role: 'teacher', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['garden'] };
      const peerClaims = { role: 'student', orgId: 'org-a', schoolIds: ['sch-a'], classIds: ['other'] };
      h.profileDocs.set('users/demo-coach', { uid: 'demo-coach', ...coachClaims, status: 'active' });
      h.profileDocs.set('users/demo-peer', { uid: 'demo-peer', ...peerClaims, status: 'active' });
      localStorage.setItem('hearisland.pbl.v1:demo-coach:term', '{"notes":"Coach draft"}');
      localStorage.setItem('hearisland.activeProgram.demo-coach', 'garden');

      const coach = makeUser('demo-coach', coachClaims);
      h.mockCurrentUser = coach;
      await act(async () => h.observer(coach));
      await settle();
      expect(seen.status).toBe('ready');

      h.events = [];
      const peer = makeUser('demo-peer', peerClaims);
      h.mockCurrentUser = peer;
      await act(async () => h.observer(peer));
      await settle();

      expect(seen.status).toBe('ready');
      expect(seen.user?.uid).toBe('demo-peer');
      expect(h.resetCacheSpy).toHaveBeenCalledTimes(1);
      const resetIdx = h.events.findIndex(([k]) => k === 'resetFirestoreCache');
      const peerReadIdx = h.events.findIndex(([k, p]) => k === 'getDoc' && p === 'users/demo-peer');
      expect(resetIdx).toBeGreaterThanOrEqual(0);
      expect(peerReadIdx).toBeGreaterThan(resetIdx);
      expect(localStorage.getItem('hearisland.activeProgram.demo-coach')).toBeNull();
      expect(localStorage.getItem('hearisland.pbl.v1:demo-coach:term')).toBe('{"notes":"Coach draft"}');
    } finally {
      globalThis.firebase = prevFirebase;
    }
  });

  it('clearSensitiveRouteHistory replaces sensitive routes and bumpSessionEpoch invalidates stale epochs', () => {
    window.history.replaceState(null, '', '/#/messages/conv-secret');
    expect(clearSensitiveRouteHistory()).toBe(true);
    expect(window.location.hash).toBe('#/');
    const e1 = getSessionEpoch();
    const e2 = bumpSessionEpoch('test');
    expect(e2).toBe(e1 + 1);
  });
});
