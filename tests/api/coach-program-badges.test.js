/**
 * Coach-awarded program badges API tests.
 *
 * Uses local demo-* Firestore and Auth emulators and synthetic accounts only.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';

const PROGRAM_ID = 'kinetic-smart-energy-2026';
const KINETIC_BADGES = [
  'badge-human-watt',
  'badge-heatmap-ethnographer',
  'badge-lossless-rectifier',
  'badge-cardboard-kinematics',
  'badge-smart-tile-fabricator',
  'badge-smart-city-expo'
];

let env;
let coachToken;
let secondCoachToken;
let otherClassCoachToken;
let otherSchoolCoachToken;
let otherOrgCoachToken;
let suspendedCoachToken;
let removedClassCoachToken;
let supervisorToken;
let learnerToken;
let parentToken;

const baseScope = { orgId: 'pb-org-1', schoolIds: ['pb-sch-1'], classIds: ['pb-cls-1'] };

const badgePath = (uid, programId, badgeId) =>
  `/api/coach/learners/${uid}/programs/${programId}/badges/${badgeId}`;

async function getBadgeAudits(subjectUid = 'pb-learner') {
  const snap = await env.db.collection('auditLogs')
    .where('subjectUid', '==', subjectUid)
    .get();
  return snap.docs
    .map((d) => d.data())
    .filter((entry) => entry.action === 'PROGRAM_BADGE_AWARDED' || entry.action === 'PROGRAM_BADGE_REMOVED');
}

async function clearTestState() {
  await env.db.doc('users/pb-learner/programBadges/kinetic-smart-energy-2026').delete().catch(() => {});
  await env.db.doc('users/pb-learner/programProgress/kinetic-smart-energy-2026').delete().catch(() => {});
  const audits = await env.db.collection('auditLogs')
    .where('subjectUid', '==', 'pb-learner')
    .get();
  await Promise.all(audits.docs.map((d) => d.ref.delete()));
}

beforeAll(async () => {
  env = await setupApiTestEnv();

  await env.db.doc('users/pb-learner').set({
    uid: 'pb-learner',
    role: 'student',
    status: 'active',
    displayName: 'Synthetic Learner Name',
    email: 'pb-learner@welearn.test',
    ...baseScope
  });
  await env.db.doc('users/pb-coach').set({
    uid: 'pb-coach',
    role: 'coach',
    status: 'active',
    displayName: 'Synthetic Coach One',
    email: 'pb-coach@welearn.test',
    ...baseScope
  });
  await env.db.doc('users/pb-coach-2').set({
    uid: 'pb-coach-2',
    role: 'teacher',
    status: 'active',
    displayName: 'Synthetic Coach Two',
    email: 'pb-coach-2@welearn.test',
    ...baseScope
  });
  await env.db.doc('users/pb-coach-other-class').set({
    uid: 'pb-coach-other-class',
    role: 'coach',
    status: 'active',
    orgId: 'pb-org-1',
    schoolIds: ['pb-sch-1'],
    classIds: ['pb-cls-2']
  });
  await env.db.doc('users/pb-coach-other-school').set({
    uid: 'pb-coach-other-school',
    role: 'coach',
    status: 'active',
    orgId: 'pb-org-1',
    schoolIds: ['pb-sch-2'],
    classIds: ['pb-cls-1']
  });
  await env.db.doc('users/pb-coach-other-org').set({
    uid: 'pb-coach-other-org',
    role: 'coach',
    status: 'active',
    orgId: 'pb-org-2',
    schoolIds: ['pb-sch-1'],
    classIds: ['pb-cls-1']
  });
  await env.db.doc('users/pb-coach-suspended').set({
    uid: 'pb-coach-suspended',
    role: 'coach',
    status: 'suspended',
    ...baseScope
  });
  await env.db.doc('users/pb-coach-removed-class').set({
    uid: 'pb-coach-removed-class',
    role: 'coach',
    status: 'active',
    orgId: 'pb-org-1',
    schoolIds: ['pb-sch-1'],
    classIds: []
  });
  await env.db.doc('users/pb-supervisor').set({
    uid: 'pb-supervisor',
    role: 'supervisor',
    status: 'active',
    orgId: 'pb-org-1',
    schoolIds: ['pb-sch-1'],
    classIds: []
  });
  await env.db.doc('users/pb-parent').set({
    uid: 'pb-parent',
    role: 'parent',
    status: 'active',
    orgId: 'pb-org-1',
    schoolIds: ['pb-sch-1']
  });

  coachToken = await env.getIdToken('pb-coach', { role: 'coach', ...baseScope });
  secondCoachToken = await env.getIdToken('pb-coach-2', { role: 'teacher', ...baseScope });
  otherClassCoachToken = await env.getIdToken('pb-coach-other-class', { role: 'coach', orgId: 'pb-org-1', schoolIds: ['pb-sch-1'], classIds: ['pb-cls-2'] });
  otherSchoolCoachToken = await env.getIdToken('pb-coach-other-school', { role: 'coach', orgId: 'pb-org-1', schoolIds: ['pb-sch-2'], classIds: ['pb-cls-1'] });
  otherOrgCoachToken = await env.getIdToken('pb-coach-other-org', { role: 'coach', orgId: 'pb-org-2', schoolIds: ['pb-sch-1'], classIds: ['pb-cls-1'] });
  suspendedCoachToken = await env.getIdToken('pb-coach-suspended', { role: 'coach', ...baseScope });
  // Token still lists pb-cls-1 even though Firestore users/pb-coach-removed-class.classIds is []
  removedClassCoachToken = await env.getIdToken('pb-coach-removed-class', { role: 'coach', ...baseScope });
  supervisorToken = await env.getIdToken('pb-supervisor', { role: 'supervisor', orgId: 'pb-org-1', schoolIds: ['pb-sch-1'] });
  learnerToken = await env.getIdToken('pb-learner', { role: 'student', ...baseScope });
  parentToken = await env.getIdToken('pb-parent', { role: 'parent', orgId: 'pb-org-1', schoolIds: ['pb-sch-1'] });
});

beforeEach(async () => {
  await clearTestState();
});

afterAll(async () => {
  await env?.teardown();
});

describe('POST /api/coach/learners/:uid/programs/:programId/badges/:badgeId', () => {
  it('1. allows a coach in the same class to award and remove all valid Kinetic Energy badges with no PII stored', async () => {
    for (const badgeId of KINETIC_BADGES) {
      const res = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, badgeId), {
        token: coachToken,
        body: { action: 'award' }
      });
      expect(res.status).toBe(200);
      expect(res.body.programId).toBe(PROGRAM_ID);
      expect(res.body.awards[badgeId]).toMatchObject({ awardedBy: 'pb-coach' });
      expect(typeof res.body.awards[badgeId].awardedAt).toBe('string');
      expect(Object.keys(res.body.awards[badgeId]).sort()).toEqual(['awardedAt', 'awardedBy']);
    }

    const storedSnap = await env.db.doc(`users/pb-learner/programBadges/${PROGRAM_ID}`).get();
    const stored = storedSnap.data();
    expect(Object.keys(stored).sort()).toEqual(['awards', 'programId', 'updatedAt']);
    expect(stored.programId).toBe(PROGRAM_ID);
    expect(typeof stored.updatedAt).toBe('string');
    expect(Object.keys(stored.awards).sort()).toEqual([...KINETIC_BADGES].sort());

    // Remove one badge and verify key is genuinely deleted from Firestore
    const removeRes = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'remove' }
    });
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.awards['badge-human-watt']).toBeUndefined();
    expect(Object.keys(removeRes.body.awards)).toHaveLength(KINETIC_BADGES.length - 1);

    const afterRemove = (await env.db.doc(`users/pb-learner/programBadges/${PROGRAM_ID}`).get()).data();
    expect(afterRemove.awards['badge-human-watt']).toBeUndefined();
    expect(Object.keys(afterRemove.awards)).toHaveLength(KINETIC_BADGES.length - 1);

    // Removing a badge that is not present still succeeds without creating an extra audit entry
    const auditsBeforeNoop = await getBadgeAudits();
    expect(auditsBeforeNoop).toHaveLength(KINETIC_BADGES.length + 1);
    const noopRemove = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'remove' }
    });
    expect(noopRemove.status).toBe(200);
    expect(noopRemove.body.awards['badge-human-watt']).toBeUndefined();
    const auditsAfterNoop = await getBadgeAudits();
    expect(auditsAfterNoop).toHaveLength(auditsBeforeNoop.length);
  });

  it('2. refuses unauthorized callers and does not reveal learner existence', async () => {
    const path = badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt');

    expect((await env.request('POST', path, { token: otherClassCoachToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { token: otherSchoolCoachToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { token: otherOrgCoachToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { token: suspendedCoachToken, body: { action: 'award' } })).status).toBe(401);
    expect((await env.request('POST', path, { token: supervisorToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { token: learnerToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { token: parentToken, body: { action: 'award' } })).status).toBe(403);
    expect((await env.request('POST', path, { body: { action: 'award' } })).status).toBe(401);

    // Non-existent learner returns exact same 403 shape as out-of-scope learner
    const outOfScopeRes = await env.request('POST', path, { token: otherClassCoachToken, body: { action: 'award' } });
    const missingLearnerRes = await env.request(
      'POST',
      badgePath('pb-does-not-exist', PROGRAM_ID, 'badge-human-watt'),
      { token: coachToken, body: { action: 'award' } }
    );
    expect(missingLearnerRes.status).toBe(403);
    expect(missingLearnerRes.body).toEqual(outOfScopeRes.body);
  });

  it('3. refuses a coach whose class was removed even when their token still lists it', async () => {
    const res = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: removedClassCoachToken,
      body: { action: 'award' }
    });
    expect(res.status).toBe(403);
    expect(res.body?.error?.code).toBe('FORBIDDEN');
    expect(await getBadgeAudits()).toHaveLength(0);
  });

  it('4. awarding twice keeps the first awardedBy/awardedAt and writes only one audit record', async () => {
    const path = badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt');

    const first = await env.request('POST', path, {
      token: coachToken,
      body: { action: 'award' }
    });
    expect(first.status).toBe(200);
    const firstAward = first.body.awards['badge-human-watt'];

    await new Promise((r) => setTimeout(r, 25));

    const second = await env.request('POST', path, {
      token: secondCoachToken,
      body: { action: 'award' }
    });
    expect(second.status).toBe(200);
    expect(second.body.awards['badge-human-watt']).toEqual(firstAward);

    const audits = await getBadgeAudits();
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      source: 'server',
      action: 'PROGRAM_BADGE_AWARDED',
      actorUid: 'pb-coach',
      subjectUid: 'pb-learner',
      schoolId: 'pb-sch-1',
      details: {
        programId: PROGRAM_ID,
        badgeId: 'badge-human-watt',
        action: 'award'
      }
    });
  });

  it('5. keeps both badges when two different badges are awarded concurrently', async () => {
    const [resA, resB] = await Promise.all([
      env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
        token: coachToken,
        body: { action: 'award' }
      }),
      env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-heatmap-ethnographer'), {
        token: secondCoachToken,
        body: { action: 'award' }
      })
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    const stored = (await env.db.doc(`users/pb-learner/programBadges/${PROGRAM_ID}`).get()).data();
    expect(Object.keys(stored.awards).sort()).toEqual([
      'badge-heatmap-ethnographer',
      'badge-human-watt'
    ]);

    const audits = await getBadgeAudits();
    expect(audits).toHaveLength(2);
  });

  it('6. refuses unknown badge, unknown program, bad action, and badge-honest-roi-analyst', async () => {
    const unknownBadge = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-not-real'), {
      token: coachToken,
      body: { action: 'award' }
    });
    expect(unknownBadge.status).toBe(404);
    expect(unknownBadge.body?.error?.code).toBe('NOT_FOUND');

    const unknownProgram = await env.request('POST', badgePath('pb-learner', 'unknown-program-2026', 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'award' }
    });
    expect(unknownProgram.status).toBe(404);
    expect(unknownProgram.body?.error?.code).toBe('NOT_FOUND');

    const badAction = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'grant' }
    });
    expect(badAction.status).toBe(400);
    expect(badAction.body?.error?.code).toBe('VALIDATION');

    const missingAction = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: {}
    });
    expect(missingAction.status).toBe(400);
    expect(missingAction.body?.error?.code).toBe('VALIDATION');

    const numericAction = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 123 }
    });
    expect(numericAction.status).toBe(400);
    expect(numericAction.body?.error?.code).toBe('VALIDATION');

    const selfUnlocked = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-honest-roi-analyst'), {
      token: coachToken,
      body: { action: 'award' }
    });
    expect(selfUnlocked.status).toBe(404);
    expect(selfUnlocked.body?.error?.code).toBe('NOT_FOUND');

    expect(await getBadgeAudits()).toHaveLength(0);
  });

  it('7. leaves programProgress, submissions, and studentProfiles untouched', async () => {
    const progressRef = env.db.doc(`users/pb-learner/programProgress/${PROGRAM_ID}`);
    const initialProgress = {
      programId: PROGRAM_ID,
      version: 1,
      sessionKeys: 'course',
      startedAt: 1000,
      updatedAt: 2000,
      sessions: { 1: { done: true } },
      tools: { stressTest: { completed: true } },
      badges: ['badge-honest-roi-analyst']
    };
    await progressRef.set(initialProgress);

    const awardRes = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'award' }
    });
    expect(awardRes.status).toBe(200);

    const removeRes = await env.request('POST', badgePath('pb-learner', PROGRAM_ID, 'badge-human-watt'), {
      token: coachToken,
      body: { action: 'remove' }
    });
    expect(removeRes.status).toBe(200);

    const afterProgress = (await progressRef.get()).data();
    expect(afterProgress).toEqual(initialProgress);

    const profileSnap = await env.db.doc('studentProfiles/pb-learner').get();
    expect(profileSnap.exists).toBe(false);

    const subsSnap = await env.db.collection('submissions').where('studentId', '==', 'pb-learner').get();
    expect(subsSnap.empty).toBe(true);
  });
});
