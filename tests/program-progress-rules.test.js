/**
 * Firestore rules tests for users/{uid}/programProgress/{programId}.
 * Runs against local demo-* Firestore emulator only.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

let env;

const validProgress = (programId = 'solar-motion', overrides = {}) => ({
  programId,
  version: 1,
  sessionKeys: 'course',
  startedAt: 1000,
  updatedAt: 2000,
  sessions: { 1: { done: true } },
  tools: {},
  badges: ['starter'],
  ...overrides
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-program-progress-rules',
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':').pop() || 8088),
      rules: readFileSync('firestore.rules', 'utf8')
    }
  });
});

afterAll(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'learner-a'), {
      role: 'student', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users', 'learner-b'), {
      role: 'student', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users', 'coach-assigned'), {
      role: 'coach', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users', 'coach-other-class'), {
      role: 'coach', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-2']
    });
    await setDoc(doc(db, 'users', 'coach-other-school'), {
      role: 'coach', status: 'active', orgId: 'org-1', schoolIds: ['sch-2'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users/learner-a/programProgress/solar-motion'), validProgress('solar-motion'));
  });
});

describe('users/{uid}/programProgress/{programId} rules', () => {
  it('allows owner to read and write valid progress', async () => {
    const db = env.authenticatedContext('learner-a', { role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore();
    await assertSucceeds(getDoc(doc(db, 'users/learner-a/programProgress/solar-motion')));
    await assertSucceeds(setDoc(doc(db, 'users/learner-a/programProgress/solar-motion'), validProgress('solar-motion', { updatedAt: 3000 })));
  });

  it('allows assigned active coach to read, but denies coach write', async () => {
    const db = env.authenticatedContext('coach-assigned', { role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore();
    await assertSucceeds(getDoc(doc(db, 'users/learner-a/programProgress/solar-motion')));
    await assertFails(setDoc(doc(db, 'users/learner-a/programProgress/solar-motion'), validProgress('solar-motion', { updatedAt: 9999 })));
  });

  it('denies unassigned coach and other-school coach from reading', async () => {
    const otherClass = env.authenticatedContext('coach-other-class', { role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-2'] }).firestore();
    const otherSchool = env.authenticatedContext('coach-other-school', { role: 'coach', orgId: 'org-1', schoolIds: ['sch-2'], classIds: ['cls-1'] }).firestore();
    await assertFails(getDoc(doc(otherClass, 'users/learner-a/programProgress/solar-motion')));
    await assertFails(getDoc(doc(otherSchool, 'users/learner-a/programProgress/solar-motion')));
  });

  it('denies another learner from reading or writing', async () => {
    const other = env.authenticatedContext('learner-b', { role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore();
    await assertFails(getDoc(doc(other, 'users/learner-a/programProgress/solar-motion')));
    await assertFails(setDoc(doc(other, 'users/learner-a/programProgress/solar-motion'), validProgress('solar-motion')));
  });

  it('rejects invalid programProgress payloads written by the owner', async () => {
    const db = env.authenticatedContext('learner-a', { role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore();
    const ref = doc(db, 'users/learner-a/programProgress/solar-motion');
    await assertFails(setDoc(ref, validProgress('different-id')));
    await assertFails(setDoc(ref, validProgress('solar-motion', { extraEvilField: true })));
    await assertFails(setDoc(ref, validProgress('solar-motion', { version: 99 })));
    await assertFails(setDoc(ref, validProgress('solar-motion', { sessionKeys: 'bogus' })));
    await assertFails(setDoc(ref, validProgress('solar-motion', { updatedAt: 'not-an-int' })));
    await assertFails(setDoc(ref, validProgress('solar-motion', { badges: Array.from({ length: 51 }, (_, i) => `b${i}`) })));
  });
});
