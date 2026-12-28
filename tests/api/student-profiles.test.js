import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { FieldValue } from 'firebase-admin/firestore';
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

  describe('SEC-05 & SEC-06: fail-closed live authority and tenant isolation', () => {
    beforeAll(async () => {
      await env.db.collection('users').doc('sp_coach_unassigned').set({
        uid: 'sp_coach_unassigned', email: 'unassigned@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-other'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_removed_cls').set({
        uid: 'sp_coach_removed_cls', email: 'removed@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_absent_cls').set({
        uid: 'sp_coach_absent_cls', email: 'absentcls@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_empty_sch').set({
        uid: 'sp_coach_empty_sch', email: 'emptysch@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: [], classIds: ['cls-eco'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_absent_sch').set({
        uid: 'sp_coach_absent_sch', email: 'absentsch@welearn.test', role: 'coach',
        orgId: 'org-welearn', classIds: ['cls-eco'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_no_org').set({
        uid: 'sp_coach_no_org', email: 'noorg@welearn.test', role: 'coach',
        schoolIds: ['sch-bkk'], classIds: ['cls-eco'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_suspended').set({
        uid: 'sp_coach_suspended', email: 'susp@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco'], status: 'suspended'
      });
      await env.db.collection('users').doc('sp_coach_demoted').set({
        uid: 'sp_coach_demoted', email: 'demoted@welearn.test', role: 'student',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco'], status: 'active'
      });
      await env.db.collection('users').doc('sp_coach_deleted').set({
        uid: 'sp_coach_deleted', email: 'deleted@welearn.test', role: 'coach',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco'], status: 'active'
      });
      await env.db.collection('users').doc('sp_admin_same').set({
        uid: 'sp_admin_same', email: 'adminsame@welearn.test', role: 'admin',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_admin_empty_sch').set({
        uid: 'sp_admin_empty_sch', email: 'adminempty@welearn.test', role: 'admin',
        orgId: 'org-welearn', schoolIds: [], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_admin_cross_org').set({
        uid: 'sp_admin_cross_org', email: 'adminother@other.test', role: 'admin',
        orgId: 'org-other', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_sup_same').set({
        uid: 'sp_sup_same', email: 'supsame@welearn.test', role: 'supervisor',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_sup_cross_org').set({
        uid: 'sp_sup_cross_org', email: 'supother@other.test', role: 'supervisor',
        orgId: 'org-other', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('users').doc('sp_parent_revoked').set({
        uid: 'sp_parent_revoked', email: 'parentrev@welearn.test', role: 'parent',
        orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: [], status: 'active'
      });
      await env.db.collection('parentLinks').doc('link_sp_revoked').set({
        parentUid: 'sp_parent_revoked',
        studentUid: 'sp_learner1',
        status: 'revoked',
        createdAt: new Date().toISOString()
      });
    });

    const staleCoachClaims = {
      role: 'coach', orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-eco']
    };

    it('denies deleted staff profile with stale coach JWT (403) on profiles and another requireClaims route', async () => {
      const token = await env.getIdToken('sp_coach_deleted', staleCoachClaims);
      await env.db.collection('users').doc('sp_coach_deleted').delete();

      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token })).status).toBe(403);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1/edit', { token })).status).toBe(403);
      expect((await env.request('PATCH', '/api/student-profiles/sp_learner1', { token, body: { schoolSummary: 'x' } })).status).toBe(403);
      expect((await env.request('GET', '/api/notifications', { token })).status).toBe(403);
    });

    it('denies absent classIds, empty/absent schoolIds, removed class, and missing orgId even with stale JWT claims', async () => {
      for (const uid of [
        'sp_coach_unassigned',
        'sp_coach_removed_cls',
        'sp_coach_absent_cls',
        'sp_coach_empty_sch',
        'sp_coach_absent_sch',
        'sp_coach_no_org'
      ]) {
        const token = await env.getIdToken(uid, staleCoachClaims);
        expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token })).status).toBe(404);
        expect((await env.request('PATCH', '/api/student-profiles/sp_learner1', { token, body: { schoolSummary: 'nope' } })).status).toBe(404);
      }

      // Explicitly verify FieldValue.delete() on classIds fails closed
      await env.db.collection('users').doc('sp_coach_absent_cls').update({ classIds: FieldValue.delete() });
      const deletedClsToken = await env.getIdToken('sp_coach_absent_cls', staleCoachClaims);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: deletedClsToken })).status).toBe(404);
    });

    it('denies suspended coach (401) and demoted coach (403)', async () => {
      const suspToken = await env.getIdToken('sp_coach_suspended', staleCoachClaims);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: suspToken })).status).toBe(401);

      const demotedToken = await env.getIdToken('sp_coach_demoted', staleCoachClaims);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: demotedToken })).status).toBe(403);
    });

    it('enforces tenant-scoped admin read/write, empty-school admin denial, and supervisor read-only', async () => {
      const adminSame = await env.getIdToken('sp_admin_same', { role: 'admin', orgId: 'org-welearn', schoolIds: ['sch-bkk'] });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: adminSame })).status).toBe(200);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1/edit', { token: adminSame })).status).toBe(200);

      const adminEmpty = await env.getIdToken('sp_admin_empty_sch', { role: 'admin', orgId: 'org-welearn', schoolIds: ['sch-bkk'] });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: adminEmpty })).status).toBe(404);

      const adminOther = await env.getIdToken('sp_admin_cross_org', { role: 'admin', orgId: 'org-other', schoolIds: ['sch-bkk'] });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: adminOther })).status).toBe(404);

      const supSame = await env.getIdToken('sp_sup_same', { role: 'supervisor', orgId: 'org-welearn', schoolIds: ['sch-bkk'] });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: supSame })).status).toBe(200);
      expect((await env.request('GET', '/api/student-profiles/sp_learner1/edit', { token: supSame })).status).toBe(403);
      expect((await env.request('PATCH', '/api/student-profiles/sp_learner1', { token: supSame, body: { schoolSummary: 'no' } })).status).toBe(403);

      const supOther = await env.getIdToken('sp_sup_cross_org', { role: 'supervisor', orgId: 'org-other', schoolIds: ['sch-bkk'] });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: supOther })).status).toBe(404);
    });

    it('returns minimal parent-safe fields without setBy/dateOfBirth and denies revoked parent (404)', async () => {
      const activeParent = await env.getIdToken('sp_parent_linked', { role: 'parent', orgId: 'org-welearn' });
      const res = await env.request('GET', '/api/student-profiles/sp_learner1', { token: activeParent });
      expect(res.status).toBe(200);
      expect(res.body).not.toHaveProperty('dateOfBirth');
      expect(res.body).not.toHaveProperty('email');
      expect(res.body).not.toHaveProperty('parentUids');
      if (res.body.academicProgress) {
        expect(res.body.academicProgress).not.toHaveProperty('setBy');
      }

      const revokedParent = await env.getIdToken('sp_parent_revoked', { role: 'parent', orgId: 'org-welearn' });
      expect((await env.request('GET', '/api/student-profiles/sp_learner1', { token: revokedParent })).status).toBe(404);
    });
  });
});
