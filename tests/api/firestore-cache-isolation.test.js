import { beforeAll, afterAll, beforeEach, afterEach, describe, it, expect } from 'vitest';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import { initializeApp as initAdmin, getApps as getAdminApps } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminDb } from 'firebase-admin/firestore';
import {
  resetFirestoreSdkCache,
  registerSnapshotUnsubscribe,
  __resetSessionGuardForTests
} from '../../src/services/sessionGuard.js';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-hearisland-api-test';

function parseHostPort(raw, fallbackHost, fallbackPort) {
  const val = String(raw || '').trim();
  const idx = val.lastIndexOf(':');
  if (idx > 0) {
    const host = val.slice(0, idx).replace(/^\[|\]$/g, '');
    const port = Number(val.slice(idx + 1));
    if (host && Number.isInteger(port) && port > 0) return [host, port];
  }
  return [fallbackHost, fallbackPort];
}

describe('Firestore compat SDK memory cache isolation (account switch, logout, revocation)', () => {
  let adminAuth;
  let adminDb;
  let clientApp;
  let coachToken;
  let peerToken;

  const cacheExists = async (paths) => {
    const db = firebase.firestore();
    return Promise.all(
      paths.map((p) => db.doc(p).get({ source: 'cache' }).then((s) => s.exists, () => false))
    );
  };

  beforeAll(async () => {
    const existing = getAdminApps().find((a) => a.name === 'cache-iso-admin');
    const adminApp = existing || initAdmin({ projectId: PROJECT_ID }, 'cache-iso-admin');
    adminAuth = getAdminAuth(adminApp);
    adminDb = getAdminDb(adminApp);

    const coachClaims = { role: 'teacher', orgId: 'org-cache', schoolIds: ['sch-cache'], classIds: ['garden'] };
    const peerClaims = { role: 'student', orgId: 'org-cache', schoolIds: ['sch-cache'], classIds: ['other'] };
    await adminDb.collection('users').doc('demo-coach').set({
      uid: 'demo-coach', ...coachClaims, status: 'active', displayName: 'Coach Garden'
    });
    await adminDb.collection('users').doc('demo-student').set({
      uid: 'demo-student', role: 'student', orgId: 'org-cache', schoolIds: ['sch-cache'], classIds: ['garden'],
      status: 'active', displayName: 'Alex Garden'
    });
    await adminDb.collection('users').doc('demo-peer').set({
      uid: 'demo-peer', ...peerClaims, status: 'active', displayName: 'Bee Peer'
    });
    await adminDb.collection('classes').doc('garden').set({
      orgId: 'org-cache', schoolId: 'sch-cache', name: 'Garden Class', status: 'active'
    });

    coachToken = await adminAuth.createCustomToken('demo-coach', coachClaims);
    peerToken = await adminAuth.createCustomToken('demo-peer', peerClaims);
  });

  beforeEach(async () => {
    __resetSessionGuardForTests();
    await adminDb.collection('users').doc('demo-coach').update({
      classIds: ['garden'],
      schoolIds: ['sch-cache'],
      status: 'active'
    });
    clientApp = firebase.apps.length
      ? firebase.app()
      : firebase.initializeApp({ projectId: PROJECT_ID, apiKey: 'fake-api-key' });
    const [authHost, authPort] = parseHostPort(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1', 9599);
    const [fsHost, fsPort] = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8488);
    try {
      firebase.auth().useEmulator(`http://${authHost}:${authPort}`, { disableWarnings: true });
    } catch {
      /* already wired */
    }
    const db = firebase.firestore();
    try {
      db.useEmulator(fsHost, fsPort);
    } catch {
      /* already wired */
    }
  });

  afterEach(async () => {
    __resetSessionGuardForTests();
    await firebase.auth().signOut().catch(() => {});
    await resetFirestoreSdkCache(firebase).catch(() => {});
  });

  afterAll(async () => {
    try {
      await firebase.firestore().terminate();
    } catch { /* ignore */ }
    if (clientApp) {
      await clientApp.delete().catch(() => {});
    }
  });

  it('evicts prior coach profile and class from SDK memory cache on switch to peer', async () => {
    await firebase.auth().signInWithCustomToken(coachToken);
    const coachDb = firebase.firestore();
    await coachDb.doc('users/demo-coach').get();
    await coachDb.doc('classes/garden').get();
    expect(await cacheExists(['users/demo-coach', 'classes/garden'])).toEqual([true, true]);

    // Switch account in-place (mirrors Codex cache.mjs)
    await firebase.auth().signInWithCustomToken(peerToken);
    expect(firebase.auth().currentUser?.uid).toBe('demo-peer');
    expect(await resetFirestoreSdkCache(firebase)).toBe(true);

    // Prior coach profile & class are gone from SDK memory cache
    expect(await cacheExists(['users/demo-coach', 'classes/garden'])).toEqual([false, false]);

    // Fresh peer reads still work on the recreated Firestore instance
    const peerDb = firebase.firestore();
    const peerSnap = await peerDb.doc('users/demo-peer').get();
    expect(peerSnap.exists).toBe(true);
    expect(peerSnap.data()?.displayName).toBe('Bee Peer');

    // Server refuses peer reading prior coach profile
    await expect(peerDb.doc('users/demo-coach').get({ source: 'server' })).rejects.toMatchObject({
      code: 'permission-denied'
    });
  });

  it('evicts cached profile and class documents on logout', async () => {
    await firebase.auth().signInWithCustomToken(coachToken);
    const db = firebase.firestore();
    await db.doc('users/demo-coach').get();
    await db.doc('classes/garden').get();
    expect(await cacheExists(['users/demo-coach', 'classes/garden'])).toEqual([true, true]);

    await firebase.auth().signOut();
    expect(await resetFirestoreSdkCache(firebase)).toBe(true);
    expect(await cacheExists(['users/demo-coach', 'classes/garden'])).toEqual([false, false]);
  });

  it('tears down listeners and evicts SDK memory cache after class revocation', async () => {
    await firebase.auth().signInWithCustomToken(coachToken);
    const db = firebase.firestore();
    const studentRef = db.doc('users/demo-student');
    let snapshotCount = 0;
    await new Promise((resolve, reject) => {
      const unsub = studentRef.onSnapshot(
        (snap) => {
          snapshotCount += 1;
          if (!snap.metadata.fromCache) resolve();
        },
        reject
      );
      registerSnapshotUnsubscribe(unsub);
    });
    await db.doc('classes/garden').get();
    expect(snapshotCount).toBe(1);
    expect(await cacheExists(['users/demo-student', 'classes/garden'])).toEqual([true, true]);

    // Revoke coach class assignment server-side
    await adminDb.collection('users').doc('demo-coach').update({ classIds: [] });

    // Trigger SDK cache reset + listener teardown
    expect(await resetFirestoreSdkCache(firebase)).toBe(true);
    expect(await cacheExists(['users/demo-student', 'classes/garden'])).toEqual([false, false]);

    // Update student record; revoked coach must receive no further snapshots
    await adminDb.collection('users').doc('demo-student').update({ displayName: 'Alex Updated' });
    await new Promise((r) => setTimeout(r, 300));
    expect(snapshotCount).toBe(1);

    // Server denies fresh read of the revoked student
    await expect(firebase.firestore().doc('users/demo-student').get({ source: 'server' })).rejects.toMatchObject({
      code: 'permission-denied'
    });
  });
});
