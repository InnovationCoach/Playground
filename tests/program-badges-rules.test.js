/**
 * Firestore rules tests for users/{uid}/programBadges/{programId}.
 * Runs against local demo-* Firestore emulator only.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env;

const BADGE_PATH = 'users/learner-a/programBadges/kinetic-smart-energy-2026';

const sampleDoc = (overrides = {}) => ({
  programId: 'kinetic-smart-energy-2026',
  awards: {
    'badge-human-watt': {
      awardedBy: 'coach-assigned',
      awardedAt: '2027-01-01T00:00:00.000Z'
    }
  },
  updatedAt: '2027-01-01T00:00:00.000Z',
  ...overrides
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-program-badges-rules',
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
    await setDoc(doc(db, 'users', 'coach-other-org'), {
      role: 'coach', status: 'active', orgId: 'org-2', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users', 'coach-suspended'), {
      role: 'coach', status: 'suspended', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, 'users', 'coach-removed-class'), {
      role: 'coach', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: []
    });
    await setDoc(doc(db, 'users', 'admin-same-school'), {
      role: 'admin', status: 'active', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    });
    await setDoc(doc(db, BADGE_PATH), sampleDoc());
  });
});

describe('users/{uid}/programBadges/{programId} rules', () => {
  it('allows owner learner and assigned active coach to read', async () => {
    const learnerDb = env.authenticatedContext('learner-a', {
      role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();
    const coachDb = env.authenticatedContext('coach-assigned', {
      role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();

    await assertSucceeds(getDoc(doc(learnerDb, BADGE_PATH)));
    await assertSucceeds(getDoc(doc(coachDb, BADGE_PATH)));
  });

  it('denies another learner, unrelated coaches, suspended/removed coaches, and signed-out users from reading', async () => {
    const otherLearnerDb = env.authenticatedContext('learner-b', {
      role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();
    const otherClassDb = env.authenticatedContext('coach-other-class', {
      role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-2']
    }).firestore();
    const otherSchoolDb = env.authenticatedContext('coach-other-school', {
      role: 'coach', orgId: 'org-1', schoolIds: ['sch-2'], classIds: ['cls-1']
    }).firestore();
    const otherOrgDb = env.authenticatedContext('coach-other-org', {
      role: 'coach', orgId: 'org-2', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();
    const suspendedDb = env.authenticatedContext('coach-suspended', {
      role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();
    const removedClassDb = env.authenticatedContext('coach-removed-class', {
      role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1']
    }).firestore();
    const anonDb = env.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(otherLearnerDb, BADGE_PATH)));
    await assertFails(getDoc(doc(otherClassDb, BADGE_PATH)));
    await assertFails(getDoc(doc(otherSchoolDb, BADGE_PATH)));
    await assertFails(getDoc(doc(otherOrgDb, BADGE_PATH)));
    await assertFails(getDoc(doc(suspendedDb, BADGE_PATH)));
    await assertFails(getDoc(doc(removedClassDb, BADGE_PATH)));
    await assertFails(getDoc(doc(anonDb, BADGE_PATH)));
  });

  it('denies create, update, and delete from every browser role including learner, coach, and admin', async () => {
    const actors = [
      env.authenticatedContext('learner-a', { role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore(),
      env.authenticatedContext('learner-b', { role: 'student', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore(),
      env.authenticatedContext('coach-assigned', { role: 'coach', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore(),
      env.authenticatedContext('admin-same-school', { role: 'admin', orgId: 'org-1', schoolIds: ['sch-1'], classIds: ['cls-1'] }).firestore()
    ];

    for (const db of actors) {
      const newRef = doc(db, 'users/learner-a/programBadges/new-program');
      const existingRef = doc(db, BADGE_PATH);
      await assertFails(setDoc(newRef, sampleDoc({ programId: 'new-program' })));
      await assertFails(updateDoc(existingRef, { updatedAt: '2027-01-02T00:00:00.000Z' }));
      await assertFails(deleteDoc(existingRef));
    }
  });
});
