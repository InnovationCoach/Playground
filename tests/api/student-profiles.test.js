import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';

describe('API: Student Profiles & Notifications (Real Firestore Backend)', () => {
  let env;

  beforeAll(async () => {
    env = await setupApiTestEnv();

    await env.db.collection('users').doc('sp_coach1').set({
      uid: 'sp_coach1', email: 'sp_coach1@welearn.test', role: 'coach',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco'], status: 'active', displayName: 'Coach Somchai'
    });
    await env.db.collection('users').doc('sp_learner1').set({
      uid: 'sp_learner1', publicId: 'WL-BKK-001', email: 'sp_learner1@welearn.test', role: 'student',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco'], cohortId: 'cohort-wls',
      status: 'active', displayName: 'Nong Mali'
    });
    await env.db.collection('users').doc('sp_parent_linked').set({
      uid: 'sp_parent_linked', email: 'sp_parent_linked@welearn.test', role: 'parent',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active', displayName: 'Parent Linked'
    });
    await env.db.collection('users').doc('sp_parent_unlinked').set({
      uid: 'sp_parent_unlinked', email: 'sp_parent_unlinked@welearn.test', role: 'parent',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active', displayName: 'Parent Unlinked'
    });

    await env.db.collection('parentLinks').doc('link_sp_1').set({
      parentUid: 'sp_parent_linked',
      studentUid: 'sp_learner1',
      status: 'active',
      createdAt: new Date().toISOString()
    });
  });

  afterAll(async () => {
    await env.teardown();
  });

  it('allows coach to update real profile and notifies linked parent without leaking sensitive text', async () => {
    const coachToken = await env.getIdToken('sp_coach1', {
      role: 'coach', orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco']
    });
    const patchRes = await env.request('PATCH', '/api/student-profiles/sp_learner1', {
      token: coachToken,
      body: {
        academicProgress: { percent: 78, note: 'Strong EcoCool sensor calibration' },
        schoolSummary: 'Independent builder showing steady progress in Bangkok EcoCool project.'
      }
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.academicProgress.percent).toBe(78);

    const linkedParentToken = await env.getIdToken('sp_parent_linked', { role: 'parent', orgId: 'org-welearn' });
    const viewRes = await env.request('GET', '/api/student-profiles/sp_learner1', { token: linkedParentToken });
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.schoolStudentId).toBe('WL-BKK-001');
    expect(viewRes.body.academicProgress.percent).toBe(78);
    expect(viewRes.body).not.toHaveProperty('dateOfBirth');

    const notifRes = await env.request('GET', '/api/notifications', { token: linkedParentToken });
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);
    expect(notifRes.body.items[0].body).toContain('academic progress');
    expect(notifRes.body.items[0].body).not.toContain('Strong EcoCool');
  });

  it('returns 404 to unlinked parent and 403 when parent tries to edit profile', async () => {
    const unlinkedToken = await env.getIdToken('sp_parent_unlinked', { role: 'parent', orgId: 'org-welearn' });
    const readRes = await env.request('GET', '/api/student-profiles/sp_learner1', { token: unlinkedToken });
    expect(readRes.status).toBe(404);

    const linkedToken = await env.getIdToken('sp_parent_linked', { role: 'parent', orgId: 'org-welearn' });
    const writeRes = await env.request('PATCH', '/api/student-profiles/sp_learner1', {
      token: linkedToken,
      body: { schoolSummary: 'Parent attempt' }
    });
    expect(writeRes.status).toBe(403);
  });

  it('provisions a new learner via POST /api/coach/learners with canonical role:student and schoolIds', async () => {
    await env.db.collection('classes').doc('cls-eco').set({
      id: 'cls-eco',
      name: 'Bangkok EcoCool Class',
      orgId: 'org-welearn',
      schoolId: 'sch-bkk',
      coachIds: ['sp_coach1'],
      learnerIds: ['sp_learner1']
    });
    const coachToken = await env.getIdToken('sp_coach1', {
      role: 'coach', orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco']
    });
    const createRes = await env.request('POST', '/api/coach/learners', {
      token: coachToken,
      body: {
        email: `new-bkk-learner-${Date.now()}@welearn.test`,
        displayName: 'Nong Arun',
        classId: 'cls-eco',
        gradeLevel: 7
      }
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.role).toBe('student');
    expect(createRes.body.orgId).toBe('org-welearn');
    expect(createRes.body.schoolIds).toEqual(['sch-bkk']);
    expect(createRes.body.cohortId).toBe('cohort-wls');
  });
});
