/**
 * CRE-STAB-001 Regression Suite: Coach Approval with Empty Competencies,
 * Atomic Transaction Consistency, Request-Bound Idempotency, and Live Authority.
 *
 * Synthetic data and local loopback emulators (demo-*) only.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getFirestore } from 'firebase-admin/firestore';
import { setupApiTestEnv } from './api-test-helper.js';

let env;
let coachToken;
let secondCoachToken;
let supervisorToken;
let suspendedCoachToken;
let removedClassCoachToken;
let emptySchoolCoachToken;
let deletedCoachToken;

const scope = { orgId: 'org-welearn', classIds: ['exp-class'], schoolIds: ['exp-school'] };

beforeAll(async () => {
  env = await setupApiTestEnv();
  await env.db.doc('schools/exp-school').set({ orgId: 'org-welearn', status: 'active' });
  await env.db.doc('classes/exp-class').set({ orgId: 'org-welearn', schoolId: 'exp-school', coachIds: ['exp-coach', 'exp-coach-2'] });

  await env.db.doc('users/exp-learner').set({ ...scope, uid: 'exp-learner', role: 'student', status: 'active' });
  await env.db.doc('users/exp-coach').set({ ...scope, uid: 'exp-coach', role: 'teacher', status: 'active', displayName: 'Coach One' });
  await env.db.doc('users/exp-coach-2').set({ ...scope, uid: 'exp-coach-2', role: 'coach', status: 'active', displayName: 'Coach Two' });
  await env.db.doc('users/exp-supervisor').set({ orgId: 'org-welearn', schoolIds: ['exp-school'], classIds: [], uid: 'exp-supervisor', role: 'supervisor', status: 'active' });
  await env.db.doc('users/exp-coach-susp').set({ ...scope, uid: 'exp-coach-susp', role: 'coach', status: 'suspended' });
  await env.db.doc('users/exp-coach-removed').set({ orgId: 'org-welearn', schoolIds: ['exp-school'], classIds: [], uid: 'exp-coach-removed', role: 'coach', status: 'active' });
  await env.db.doc('users/exp-coach-empty-sch').set({ orgId: 'org-welearn', schoolIds: [], classIds: ['exp-class'], uid: 'exp-coach-empty-sch', role: 'coach', status: 'active' });
  await env.db.doc('users/exp-coach-deleted').set({ ...scope, uid: 'exp-coach-deleted', role: 'coach', status: 'active' });
  await env.db.doc('users/exp-parent-active').set({ orgId: 'org-welearn', schoolIds: ['exp-school'], uid: 'exp-parent-active', role: 'parent', status: 'active' });
  await env.db.doc('users/exp-parent-revoked').set({ orgId: 'org-welearn', schoolIds: ['exp-school'], uid: 'exp-parent-revoked', role: 'parent', status: 'active' });

  await env.db.doc('parentLinks/link-active').set({ parentUid: 'exp-parent-active', studentUid: 'exp-learner', status: 'active' });
  await env.db.doc('parentLinks/link-revoked').set({ parentUid: 'exp-parent-revoked', studentUid: 'exp-learner', status: 'revoked' });

  await env.getIdToken('exp-learner', { ...scope, role: 'student' });
  coachToken = await env.getIdToken('exp-coach', { ...scope, role: 'teacher' });
  secondCoachToken = await env.getIdToken('exp-coach-2', { ...scope, role: 'coach' });
  supervisorToken = await env.getIdToken('exp-supervisor', { orgId: 'org-welearn', schoolIds: ['exp-school'], role: 'supervisor' });
  suspendedCoachToken = await env.getIdToken('exp-coach-susp', { ...scope, role: 'coach' });
  removedClassCoachToken = await env.getIdToken('exp-coach-removed', { ...scope, role: 'coach' });
  emptySchoolCoachToken = await env.getIdToken('exp-coach-empty-sch', { ...scope, role: 'coach' });
  deletedCoachToken = await env.getIdToken('exp-coach-deleted', { ...scope, role: 'coach' });
  await env.db.doc('users/exp-coach-deleted').delete();
});

afterAll(async () => {
  vi.restoreAllMocks();
  await env?.teardown();
});

async function seedSubmission(id, overrides = {}) {
  const data = {
    studentId: 'exp-learner',
    classId: 'exp-class',
    schoolId: 'exp-school',
    orgId: 'org-welearn',
    projectTitle: 'Synthetic project',
    milestoneTitle: 'Synthetic stage',
    milestoneStage: 'discover',
    status: 'pending',
    updatedAt: 5,
    ...overrides
  };
  await env.db.doc(`submissions/${id}`).set(data);
  return data;
}

describe('CRE-STAB-001: Coach approval empty competencies, atomicity, idempotency, and live authority', () => {
  it('control: approves work that lists a competency without inferring formal Mastery credit', async () => {
    await seedSubmission('exp-with-competency', { competencies: ['critical-thinking'] });
    const response = await env.request('POST', '/api/submissions/exp-with-competency/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Clear evidence.', expectedUpdatedAt: 5 }
    });
    const saved = (await env.db.doc('submissions/exp-with-competency').get()).data();
    expect(response.status).toBe(200);
    expect(saved.status).toBe('approved');
    expect(saved.verifiedCompetencies).toEqual([]);
    expect(saved.mastery).toBeUndefined();
  });

  it('approves work with empty competencies [] and updates lastVerifiedMilestone + notifies active parent only', async () => {
    await seedSubmission('exp-no-competency', { competencies: [] });
    const response = await env.request('POST', '/api/submissions/exp-no-competency/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Clear evidence.', expectedUpdatedAt: 5 }
    });
    const saved = (await env.db.doc('submissions/exp-no-competency').get()).data();
    expect(response.status).toBe(200);
    expect(saved.status).toBe('approved');
    expect(saved.verifiedCompetencies).toEqual([]);

    const profile = (await env.db.doc('studentProfiles/exp-learner').get()).data();
    expect(profile?.lastVerifiedMilestone?.submissionId).toBe('exp-no-competency');

    const studentNotif = await env.db.doc('users/exp-learner/notifications/sub_exp-no-competency_rev1_approved').get();
    expect(studentNotif.exists).toBe(true);

    const activeParentNotif = await env.db.doc('users/exp-parent-active/notifications/parent_exp-no-competency_rev1_approved').get();
    expect(activeParentNotif.exists).toBe(true);
    expect(activeParentNotif.data().body).not.toContain('Clear evidence.');

    const revokedParentNotif = await env.db.doc('users/exp-parent-revoked/notifications/parent_exp-no-competency_rev1_approved').get();
    expect(revokedParentNotif.exists).toBe(false);
  });

  it('approves work when competencies field is omitted entirely and records explicit verifiedCompetencies only when supplied', async () => {
    await seedSubmission('exp-omitted-comp');
    const omittedRes = await env.request('POST', '/api/submissions/exp-omitted-comp/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Solid stage work.', expectedUpdatedAt: 5 }
    });
    expect(omittedRes.status).toBe(200);
    expect(omittedRes.body.verifiedCompetencies).toEqual([]);

    await seedSubmission('exp-explicit-comp', { competencies: ['ctps-01'] });
    const explicitRes = await env.request('POST', '/api/submissions/exp-explicit-comp/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Verified rubric.', expectedUpdatedAt: 5, verifiedCompetencies: ['ctps-01'] }
    });
    expect(explicitRes.status).toBe(200);
    expect(explicitRes.body.verifiedCompetencies).toEqual(['ctps-01']);

    const profile = (await env.db.doc('studentProfiles/exp-learner').get()).data();
    expect(profile.verifiedCompetencies).toContain('ctps-01');
  });

  it('supports revision_requested with student notification and zero parent milestone notifications', async () => {
    await seedSubmission('exp-revision', { competencies: [] });
    const res = await env.request('POST', '/api/submissions/exp-revision/evaluate', {
      token: coachToken,
      body: { decision: 'revision_requested', guidance: 'Add a labelled diagram.', expectedUpdatedAt: 5 }
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('revision_requested');
    expect((await env.db.doc('users/exp-learner/notifications/sub_exp-revision_rev1_revision_requested').get()).exists).toBe(true);
    expect((await env.db.doc('users/exp-parent-active/notifications/parent_exp-revision_rev1_approved').get()).exists).toBe(false);
  });

  it('handles concurrent coach approvals safely: exactly one 200 and one 409 with deterministic single notifications', async () => {
    await seedSubmission('exp-concurrent', { competencies: [] });
    const [r1, r2] = await Promise.all([
      env.request('POST', '/api/submissions/exp-concurrent/evaluate', {
        token: coachToken,
        headers: { 'Idempotency-Key': 'race-key-1' },
        body: { decision: 'approved', feedback: 'Coach 1 approve', expectedUpdatedAt: 5 }
      }),
      env.request('POST', '/api/submissions/exp-concurrent/evaluate', {
        token: secondCoachToken,
        headers: { 'Idempotency-Key': 'race-key-2' },
        body: { decision: 'approved', feedback: 'Coach 2 approve', expectedUpdatedAt: 5 }
      })
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const studentNotifs = await env.db.collection('users/exp-learner/notifications')
      .where('submissionId', '==', 'exp-concurrent').get();
    expect(studentNotifs.size).toBe(1);

    const parentNotifs = await env.db.doc('users/exp-parent-active/notifications/parent_exp-concurrent_rev1_approved').get();
    expect(parentNotifs.exists).toBe(true);
  });

  it('replays identical Idempotency-Key requests (200) and rejects conflicting payload reuse (409)', async () => {
    await seedSubmission('exp-idem', { competencies: [] });
    const first = await env.request('POST', '/api/submissions/exp-idem/evaluate', {
      token: coachToken,
      headers: { 'Idempotency-Key': 'idem-key-abc' },
      body: { decision: 'approved', feedback: 'Well done.', expectedUpdatedAt: 5 }
    });
    expect(first.status).toBe(200);

    const replay = await env.request('POST', '/api/submissions/exp-idem/evaluate', {
      token: coachToken,
      headers: { 'Idempotency-Key': 'idem-key-abc' },
      body: { decision: 'approved', feedback: 'Well done.', expectedUpdatedAt: 5 }
    });
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);

    const conflict = await env.request('POST', '/api/submissions/exp-idem/evaluate', {
      token: coachToken,
      headers: { 'Idempotency-Key': 'idem-key-abc' },
      body: { decision: 'approved', feedback: 'Changed feedback!', expectedUpdatedAt: 5 }
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error?.code).toBe('IDEMPOTENCY_KEY_CONFLICT');
  });

  it('rejects stale expectedUpdatedAt (409 WORK_CHANGED) and rolls back atomically on transaction failure', async () => {
    await seedSubmission('exp-stale', { competencies: [], updatedAt: 10 });
    const staleRes = await env.request('POST', '/api/submissions/exp-stale/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Outdated read', expectedUpdatedAt: 5 }
    });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error?.code).toBe('WORK_CHANGED');

    await seedSubmission('exp-rollback', { competencies: [] });
    const db = getFirestore();
    const origRunTx = db.runTransaction.bind(db);
    const spy = vi.spyOn(db, 'runTransaction').mockImplementationOnce(async (fn) => {
      return origRunTx(async (tx) => {
        await fn(tx);
        throw new Error('Injected transactional failure');
      });
    });

    const failRes = await env.request('POST', '/api/submissions/exp-rollback/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Should roll back', expectedUpdatedAt: 5 }
    });
    spy.mockRestore();

    expect(failRes.status).toBe(500);
    const subAfter = (await env.db.doc('submissions/exp-rollback').get()).data();
    expect(subAfter.status).toBe('pending');
    expect((await env.db.doc('users/exp-learner/notifications/sub_exp-rollback_rev1_approved').get()).exists).toBe(false);
    expect((await env.db.doc('users/exp-parent-active/notifications/parent_exp-rollback_rev1_approved').get()).exists).toBe(false);
  });

  it('denies supervisor, suspended, removed-class, empty-school, and deleted coach profiles even on idempotent replay', async () => {
    await seedSubmission('exp-authz', { competencies: [] });

    expect((await env.request('POST', '/api/submissions/exp-authz/evaluate', {
      token: supervisorToken,
      body: { decision: 'approved', feedback: 'No', expectedUpdatedAt: 5 }
    })).status).toBe(403);

    expect((await env.request('POST', '/api/submissions/exp-authz/evaluate', {
      token: suspendedCoachToken,
      body: { decision: 'approved', feedback: 'No', expectedUpdatedAt: 5 }
    })).status).toBe(401);

    expect((await env.request('POST', '/api/submissions/exp-authz/evaluate', {
      token: removedClassCoachToken,
      body: { decision: 'approved', feedback: 'No', expectedUpdatedAt: 5 }
    })).status).toBe(403);

    expect((await env.request('POST', '/api/submissions/exp-authz/evaluate', {
      token: emptySchoolCoachToken,
      body: { decision: 'approved', feedback: 'No', expectedUpdatedAt: 5 }
    })).status).toBe(403);

    expect((await env.request('POST', '/api/submissions/exp-authz/evaluate', {
      token: deletedCoachToken,
      body: { decision: 'approved', feedback: 'No', expectedUpdatedAt: 5 }
    })).status).toBe(403);

    // Ensure submission remained pending
    expect((await env.db.doc('submissions/exp-authz').get()).data().status).toBe('pending');
  });

  it('scopes GET /api/submissions queue to live orgId and schoolIds (same org, same class label, different school excluded)', async () => {
    await env.db.doc('users/exp-learner-other-school').set({
      uid: 'exp-learner-other-school',
      role: 'student',
      orgId: 'org-welearn',
      schoolIds: ['exp-school-2'],
      classIds: ['exp-class'],
      status: 'active'
    });
    await env.db.doc('users/exp-learner-other-org').set({
      uid: 'exp-learner-other-org',
      role: 'student',
      orgId: 'org-other',
      schoolIds: ['exp-school'],
      classIds: ['exp-class'],
      status: 'active'
    });

    await seedSubmission('exp-queue-in-scope', {
      studentId: 'exp-learner', classId: 'exp-class', schoolId: 'exp-school', orgId: 'org-welearn', competencies: []
    });
    await seedSubmission('exp-queue-other-school', {
      studentId: 'exp-learner-other-school', classId: 'exp-class', schoolId: 'exp-school-2', orgId: 'org-welearn', competencies: []
    });
    await seedSubmission('exp-queue-other-org', {
      studentId: 'exp-learner-other-org', classId: 'exp-class', schoolId: 'exp-school', orgId: 'org-other', competencies: []
    });
    await seedSubmission('exp-queue-spoofed-school', {
      studentId: 'exp-learner-other-school', classId: 'exp-class', schoolId: 'exp-school', orgId: 'org-welearn', competencies: []
    });

    // Positive + negative queue check without classId filter
    const queueRes = await env.request('GET', '/api/submissions', { token: coachToken });
    expect(queueRes.status).toBe(200);
    const ids = queueRes.body.items.map((it) => it.id);
    expect(ids).toContain('exp-queue-in-scope');
    expect(ids).not.toContain('exp-queue-other-school');
    expect(ids).not.toContain('exp-queue-other-org');
    expect(ids).not.toContain('exp-queue-spoofed-school');

    // Positive + negative queue check with classId filter
    const classQueueRes = await env.request('GET', '/api/submissions', { token: coachToken, query: { classId: 'exp-class' } });
    expect(classQueueRes.status).toBe(200);
    const classIds = classQueueRes.body.items.map((it) => it.id);
    expect(classIds).toContain('exp-queue-in-scope');
    expect(classIds).not.toContain('exp-queue-other-school');
    expect(classIds).not.toContain('exp-queue-other-org');
    expect(classIds).not.toContain('exp-queue-spoofed-school');

    // Direct cross-school student queue and evaluate denied
    expect((await env.request('GET', '/api/submissions', { token: coachToken, query: { studentId: 'exp-learner-other-school' } })).status).toBe(403);
    expect((await env.request('POST', '/api/submissions/exp-queue-other-school/evaluate', {
      token: coachToken,
      body: { decision: 'approved', feedback: 'Nope', expectedUpdatedAt: 5 }
    })).status).toBe(403);

    // Deleted / empty-school coach denied (403); removed-class coach gets empty queue and 403 on classId filter
    expect((await env.request('GET', '/api/submissions', { token: deletedCoachToken })).status).toBe(403);
    expect((await env.request('GET', '/api/submissions', { token: emptySchoolCoachToken })).status).toBe(403);
    const removedRes = await env.request('GET', '/api/submissions', { token: removedClassCoachToken });
    expect(removedRes.status).toBe(200);
    expect(removedRes.body.items).toEqual([]);
    expect((await env.request('GET', '/api/submissions', { token: removedClassCoachToken, query: { classId: 'exp-class' } })).status).toBe(403);
  });
});
