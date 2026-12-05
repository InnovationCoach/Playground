/**
 * Emulator-backed tests for My Universe Storm Gallery clean-up helpers
 * (`server/lib/universe/cleanup.js`).
 *
 * Runs strictly against the local Firestore emulator (FIRESTORE_EMULATOR_HOST)
 * with synthetic fixtures on a demo-* project. Never touches production.
 */

import { describe, it, beforeAll, afterAll, beforeEach, expect, vi } from 'vitest';
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  MAX_BATCH_DELETES,
  MAX_REMOVED_PER_EVENT,
  cleanupDeletedAccount,
  cleanupDeletedClass,
  cleanupRemovedLearnersFromClass,
  diffRemovedLearnerIds
} from '../server/lib/universe/cleanup.js';

// Safety guard: refuse to run without verified local Firestore emulator and demo-* project.
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || '';
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'demo-hearisland-rules';

if (!/^(127\.0\.0\.1|localhost):\d+$/.test(FIRESTORE_HOST)) {
  throw new Error(
    `Safety guard: FIRESTORE_EMULATOR_HOST must point to localhost/127.0.0.1, got '${FIRESTORE_HOST}'. Run via firebase emulators:exec.`
  );
}
if (!/^demo-[a-z0-9-]+$/.test(PROJECT_ID)) {
  throw new Error(`Safety guard: projectId must start with 'demo-', got '${PROJECT_ID}'.`);
}
if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error('Safety guard: GOOGLE_APPLICATION_CREDENTIALS must not be set during emulator tests.');
}

const ORG_1 = 'org-cleanup-test-1';
const ORG_2 = 'org-cleanup-test-2';
const CLASS_A = 'class_cleanup_a';
const CLASS_B = 'class_cleanup_b';
const CLASS_ORG2 = 'class_cleanup_org2';

function makeGalleryDoc(orgId, classId, site, uid, extra = {}) {
  return {
    id: `sg_${site}_${uid}`,
    authorId: uid,
    authorName: 'Test L.',
    planetId: site === 'sea' ? 'thalassa' : 'ignis',
    site,
    items: [{ partId: 'storm-frame', x: 3, z: 2, rot: 0 }],
    tags: ['sea-wall'],
    testedWind: 'N',
    testedScore: 80,
    sharedAt: 1760000000000,
    classId,
    orgId,
    ...extra
  };
}

describe('My Universe Storm Gallery Clean-up (Firestore Emulator)', () => {
  let adminApp;
  let db;

  async function deleteAllInCollection(colRef) {
    for (;;) {
      const snap = await colRef.limit(400).get();
      if (snap.empty) break;
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 400) break;
    }
  }

  async function clearTestData() {
    for (const orgId of [ORG_1, ORG_2]) {
      for (const colName of ['universeStormGallery', 'universePlayground', 'universeCrewEvents']) {
        await deleteAllInCollection(db.collection('orgs').doc(orgId).collection(colName));
      }
    }
    await deleteAllInCollection(db.collection('universeMemberships'));
  }

  async function seedGalleryDoc(orgId, classId, site, uid) {
    const docId = `${classId}_${site}_${uid}`;
    await db
      .collection('orgs')
      .doc(orgId)
      .collection('universeStormGallery')
      .doc(docId)
      .set(makeGalleryDoc(orgId, classId, site, uid));
    return docId;
  }

  async function seedProtectedUniverseDocs(uid) {
    await Promise.all([
      db.collection('orgs').doc(ORG_1).collection('universePlayground').doc(uid).set({
        credits: 120,
        claimedPlanetId: 'thalassa'
      }),
      db.collection('orgs').doc(ORG_1).collection('universeCrewEvents').doc(`evt_${uid}`).set({
        type: 'presence',
        from: { id: uid, name: 'Test L.' },
        toUids: ['learner_other'],
        classIds: [CLASS_A]
      }),
      db.collection('universeMemberships').doc(uid).set({
        orgId: ORG_1,
        role: 'student',
        classIds: [CLASS_A],
        status: 'active'
      })
    ]);
  }

  async function expectProtectedUniverseDocsIntact(uid) {
    const [pgSnap, crewSnap, memSnap] = await Promise.all([
      db.collection('orgs').doc(ORG_1).collection('universePlayground').doc(uid).get(),
      db.collection('orgs').doc(ORG_1).collection('universeCrewEvents').doc(`evt_${uid}`).get(),
      db.collection('universeMemberships').doc(uid).get()
    ]);
    expect(pgSnap.exists).toBe(true);
    expect(crewSnap.exists).toBe(true);
    expect(memSnap.exists).toBe(true);
  }

  beforeAll(() => {
    const appName = 'universe-cleanup-test';
    const existing = getApps().find((a) => a.name === appName);
    adminApp = existing || initializeApp({ projectId: PROJECT_ID }, appName);
    db = getFirestore(adminApp);
  });

  afterAll(async () => {
    await clearTestData();
    if (adminApp) {
      await deleteApp(adminApp);
    }
  });

  beforeEach(async () => {
    await clearTestData();
  });

  it('removes sea and plain gallery docs only for the learner removed from that class, leaving other classes, learners, and collections untouched', async () => {
    await seedGalleryDoc(ORG_1, CLASS_A, 'sea', 'learner_1');
    await seedGalleryDoc(ORG_1, CLASS_A, 'plain', 'learner_1');
    await seedGalleryDoc(ORG_1, CLASS_B, 'sea', 'learner_1');
    await seedGalleryDoc(ORG_1, CLASS_A, 'sea', 'learner_2');
    await seedProtectedUniverseDocs('learner_1');

    const logger = { info: vi.fn() };
    const res = await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1, learnerIds: ['learner_1', 'learner_2'] },
      afterData: { orgId: ORG_1, learnerIds: ['learner_2'] },
      logger
    });

    expect(res).toMatchObject({ skipped: false, removedLearners: 1, deletedDocs: 2, capped: false });

    // Logger logs counts only (no names/emails)
    expect(logger.info).toHaveBeenCalledTimes(1);
    const loggedMeta = JSON.stringify(logger.info.mock.calls[0]);
    expect(loggedMeta).not.toContain('learner_1');

    // Removed learner's sea & plain docs in CLASS_A are gone
    const col = db.collection('orgs').doc(ORG_1).collection('universeStormGallery');
    expect((await col.doc(`${CLASS_A}_sea_learner_1`).get()).exists).toBe(false);
    expect((await col.doc(`${CLASS_A}_plain_learner_1`).get()).exists).toBe(false);

    // Same learner's doc in CLASS_B and other learner's doc in CLASS_A stay
    expect((await col.doc(`${CLASS_B}_sea_learner_1`).get()).exists).toBe(true);
    expect((await col.doc(`${CLASS_A}_sea_learner_2`).get()).exists).toBe(true);

    // Other Universe collections untouched
    await expectProtectedUniverseDocsIntact('learner_1');

    // Idempotent second run succeeds cleanly
    const second = await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1, learnerIds: ['learner_1', 'learner_2'] },
      afterData: { orgId: ORG_1, learnerIds: ['learner_2'] },
      logger
    });
    expect(second.skipped).toBe(false);
  });

  it('does nothing when a learner is added, unrelated class fields change, or orgId is missing', async () => {
    await seedGalleryDoc(ORG_1, CLASS_A, 'sea', 'learner_1');

    // Adding learner_2
    const added = await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1, learnerIds: ['learner_1'] },
      afterData: { orgId: ORG_1, learnerIds: ['learner_1', 'learner_2'] }
    });
    expect(added).toMatchObject({ skipped: false, removedLearners: 0, deletedDocs: 0 });

    // Unrelated field change (class name)
    const renamed = await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1, name: 'Old', learnerIds: ['learner_1'] },
      afterData: { orgId: ORG_1, name: 'New', learnerIds: ['learner_1'] }
    });
    expect(renamed).toMatchObject({ skipped: false, removedLearners: 0, deletedDocs: 0 });

    // Missing orgId skips quietly
    const noOrg = await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_A,
      beforeData: { learnerIds: ['learner_1'] },
      afterData: { learnerIds: [] }
    });
    expect(noOrg).toMatchObject({ skipped: true, reason: 'missing-org-id', deletedDocs: 0 });

    // Original doc is still present
    const snap = await db.collection('orgs').doc(ORG_1).collection('universeStormGallery').doc(`${CLASS_A}_sea_learner_1`).get();
    expect(snap.exists).toBe(true);
  });

  it('caps removed learners per update event at MAX_REMOVED_PER_EVENT', () => {
    const many = Array.from({ length: MAX_REMOVED_PER_EVENT + 15 }, (_, i) => `learner_${i}`);
    expect(diffRemovedLearnerIds({ learnerIds: many }, { learnerIds: [] })).toHaveLength(MAX_REMOVED_PER_EVENT + 15);
  });

  it('deletes all gallery docs for a deleted class across multiple batches (>400 docs) without touching other classes, orgs, or collections', async () => {
    // Seed 450 docs in CLASS_A (> 400 batch limit)
    const col1 = db.collection('orgs').doc(ORG_1).collection('universeStormGallery');
    const totalClassADocs = MAX_BATCH_DELETES + 50; // 450
    for (let start = 0; start < totalClassADocs; start += 400) {
      const batch = db.batch();
      const end = Math.min(totalClassADocs, start + 400);
      for (let i = start; i < end; i += 1) {
        const site = i % 2 === 0 ? 'sea' : 'plain';
        const uid = `bulk_u_${i}`;
        batch.set(col1.doc(`${CLASS_A}_${site}_${uid}`), makeGalleryDoc(ORG_1, CLASS_A, site, uid));
      }
      await batch.commit();
    }

    // Seed sibling class in ORG_1, class in ORG_2, and protected collections
    await seedGalleryDoc(ORG_1, CLASS_B, 'sea', 'learner_keep');
    await seedGalleryDoc(ORG_2, CLASS_A, 'sea', 'learner_org2');
    await seedProtectedUniverseDocs('bulk_u_0');

    const res = await cleanupDeletedClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1 }
    });
    expect(res).toEqual({ skipped: false, deletedDocs: totalClassADocs });

    // All 450 docs in ORG_1 CLASS_A are gone
    const remainingA = await col1.where('classId', '==', CLASS_A).get();
    expect(remainingA.empty).toBe(true);

    // Other class in ORG_1 and same classId in ORG_2 stay intact
    expect((await col1.doc(`${CLASS_B}_sea_learner_keep`).get()).exists).toBe(true);
    expect(
      (await db.collection('orgs').doc(ORG_2).collection('universeStormGallery').doc(`${CLASS_A}_sea_learner_org2`).get()).exists
    ).toBe(true);

    // Other Universe collections untouched
    await expectProtectedUniverseDocsIntact('bulk_u_0');

    // Second run is idempotent
    const second = await cleanupDeletedClass(db, {
      classId: CLASS_A,
      beforeData: { orgId: ORG_1 }
    });
    expect(second).toEqual({ skipped: false, deletedDocs: 0 });
  });

  it('deletes a deleted account gallery docs across every class and org without touching other learners or other collections', async () => {
    await seedGalleryDoc(ORG_1, CLASS_A, 'sea', 'learner_del');
    await seedGalleryDoc(ORG_1, CLASS_A, 'plain', 'learner_del');
    await seedGalleryDoc(ORG_1, CLASS_B, 'sea', 'learner_del');
    await seedGalleryDoc(ORG_2, CLASS_ORG2, 'plain', 'learner_del');

    // Other learners' docs across both orgs
    await seedGalleryDoc(ORG_1, CLASS_A, 'sea', 'learner_stay');
    await seedGalleryDoc(ORG_2, CLASS_ORG2, 'plain', 'learner_stay');

    // Other Universe collections for the deleted account must remain untouched (Section 3.3 & 7.1)
    await seedProtectedUniverseDocs('learner_del');

    const res = await cleanupDeletedAccount(db, { uid: 'learner_del' });
    expect(res).toEqual({ skipped: false, deletedDocs: 4 });

    // All 4 docs for learner_del across both orgs are deleted
    const remainingDel = await db
      .collectionGroup('universeStormGallery')
      .where('authorId', '==', 'learner_del')
      .get();
    expect(remainingDel.empty).toBe(true);

    // Other learners' docs stay intact
    expect(
      (await db.collection('orgs').doc(ORG_1).collection('universeStormGallery').doc(`${CLASS_A}_sea_learner_stay`).get()).exists
    ).toBe(true);
    expect(
      (await db.collection('orgs').doc(ORG_2).collection('universeStormGallery').doc(`${CLASS_ORG2}_plain_learner_stay`).get()).exists
    ).toBe(true);

    // Other Universe collections untouched
    await expectProtectedUniverseDocsIntact('learner_del');

    // Idempotent second run
    const second = await cleanupDeletedAccount(db, { uid: 'learner_del' });
    expect(second).toEqual({ skipped: false, deletedDocs: 0 });
  });
});
