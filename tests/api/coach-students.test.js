import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';

describe('Coach student provisioning', () => {
  let env, tokens = {}, createdUid;
  const schoolId = 'provision-school', classId = 'provision-class', other = 'provision-other';
  const payload = email => ({ displayName: 'Anna', email, classId, ageBand: '16-18' });
  const post = (role, body) => env.request('POST', '/api/coach/students', { token: tokens[role], body });
  beforeAll(async () => {
    env = await setupApiTestEnv();
    await env.db.collection('schools').doc(schoolId).set({ orgId: 'org-welearn', name: 'Pilot' });
    for (const id of [classId, other]) await env.db.collection('classes').doc(id).set({ schoolId, name: id });
    for (const [name, role, classIds] of [['coach','teacher',[classId]], ['admin','admin',[]], ['student','student',[classId]], ['parent','parent',[]], ['other','coach',[other]], ['supervisor','supervisor',[]]]) {
      const uid = `provision-${name}`, claims = { role, schoolIds: [schoolId], classIds, orgId: 'org-welearn' };
      await env.db.collection('users').doc(uid).set({ uid, ...claims, status: 'active' });
      tokens[name] = await env.getIdToken(uid, claims);
    }
    for (const email of ['anna@pilot.test','admin-student@pilot.test','rollback@pilot.test','reassigned@pilot.test']) {
      try {
        const user = await env.auth.getUserByEmail(email);
        await env.db.collection('users').doc(user.uid).delete();
        await env.auth.deleteUser(user.uid);
      } catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
    }
  });
  afterAll(async () => { vi.restoreAllMocks(); await env?.teardown(); });
  it('denies unsigned, student, parent, supervisor and unrelated coaches', async () => {
    expect((await env.request('POST', '/api/coach/students', { body: payload('blocked@pilot.test') })).status).toBe(401);
    for (const role of ['student','parent','supervisor','other']) expect((await post(role, payload('blocked@pilot.test'))).status).toBe(403);
    await expect(env.auth.getUserByEmail('blocked@pilot.test')).rejects.toMatchObject({ code: 'auth/user-not-found' });
  });
  it('lists only verified classes and refuses privilege fields', async () => {
    const result = await env.request('GET', '/api/coach/students/classes', { token: tokens.coach });
    expect(result.body.items.map(c => c.id)).toEqual([classId]);
    for (const extra of [{ role: 'admin' }, { password: 'SharedPassword' }, { schoolIds: ['foreign'] }]) expect((await post('coach', { ...payload('blocked@pilot.test'), ...extra })).status).toBe(400);
  });
  it('creates a persistent student with claims, class assignment and a real password setup link', async () => {
    const result = await post('coach', payload('anna@pilot.test'));
    expect(result.status).toBe(201);
    expect(result.body.delivery).toBe('manual');
    expect(result.body.setupLink).toContain('mode=resetPassword');
    createdUid = result.body.student.uid;
    const profile = (await env.db.collection('users').doc(createdUid).get()).data();
    expect(profile).toMatchObject({ role: 'student', classIds: [classId], schoolIds: [schoolId], ageBand: '16-18', status: 'pending' });
    expect((await env.auth.getUser(createdUid)).customClaims).toMatchObject({ role: 'student', classIds: [classId] });
    expect((await env.db.collection('users').doc(createdUid).collection('activityProgress').get()).empty).toBe(true);
    const roster = await env.db.collection('users').where('classIds', 'array-contains', classId).get();
    expect(roster.docs.some(d => d.id === createdUid)).toBe(true);
    const classDoc = (await env.db.collection('classes').doc(classId).get()).data();
    expect(classDoc.learnerIds).toContain(createdUid);
    expect((await post('coach', payload('anna@pilot.test'))).status).toBe(409);
  });
  it('can recover setup links only for an unused student in the assigned class', async () => {
    const path = `/api/coach/students/${createdUid}/setup-link`;
    expect((await env.request('POST', path, { token: tokens.other, body: {} })).status).toBe(403);
    const recovered = await env.request('POST', path, { token: tokens.coach, body: {} });
    expect(recovered.status, JSON.stringify(recovered.body)).toBe(200);
    expect(recovered.body.setupLink).toContain('mode=resetPassword');
    const link = await env.request('POST', path, { token: tokens.coach, body: {} });
    const code = new URL(link.body.setupLink).searchParams.get('oobCode');
    const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=fake-key`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ oobCode:code, newPassword:'Unique-pilot-password-7621' }) });
    expect(response.status).toBe(200);
    const signIn = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email:'anna@pilot.test', password:'Unique-pilot-password-7621', returnSecureToken:true }) });
    expect(signIn.status).toBe(200);
    expect((await env.request('POST', path, { token: tokens.coach, body: {} })).status).toBe(409);
  });
  it('allows an administrator to create a student in their school', async () => {
    expect((await post('admin', { ...payload('admin-student@pilot.test'), classId:other })).status).toBe(201);
  });
  it('removes the Auth account if the profile transaction fails', async () => {
    const spy = vi.spyOn(env.db, 'runTransaction').mockRejectedValueOnce(new Error('Simulated database outage'));
    const result = await post('coach', payload('rollback@pilot.test'));
    expect(result.status).toBe(500);
    await expect(env.auth.getUserByEmail('rollback@pilot.test')).rejects.toMatchObject({ code:'auth/user-not-found' });
    spy.mockRestore();
  });
  it('rolls back if the coach loses class access during provisioning', async () => {
    const original = env.auth.generatePasswordResetLink.bind(env.auth);
    const spy = vi.spyOn(env.auth, 'generatePasswordResetLink').mockImplementationOnce(async email => {
      const link = await original(email);
      await env.db.collection('users').doc('provision-coach').update({ classIds:[] });
      return link;
    });
    expect((await post('coach', payload('reassigned@pilot.test'))).status).toBe(403);
    await expect(env.auth.getUserByEmail('reassigned@pilot.test')).rejects.toMatchObject({ code:'auth/user-not-found' });
    spy.mockRestore();
    await env.db.collection('users').doc('provision-coach').update({ classIds:[classId] });
  });

  describe('GET /api/coach/students/roster', () => {
    const otherSchoolId = 'provision-school-2';
    let deletedCoachToken;
    let suspendedCoachToken;
    let emptySchoolCoachToken;
    let absentClassCoachToken;

    beforeAll(async () => {
      await env.db.collection('schools').doc(otherSchoolId).set({ orgId: 'org-welearn', name: 'Other School' });
      await env.db.collection('users').doc('roster-in-scope').set({
        uid: 'roster-in-scope', role: 'student', status: 'active', orgId: 'org-welearn',
        schoolIds: [schoolId], classIds: [classId], displayName: 'Scoped Learner',
        email: 'scoped@pilot.test', dateOfBirth: '2011-02-03', consent: { status: 'verified' },
        masteryLearnerId: 12345, masteryExternalId: 'SP-SECRET', mastery: { credit: 'secret' }
      });
      // Same org, same class label, DIFFERENT school
      await env.db.collection('users').doc('roster-other-school').set({
        uid: 'roster-other-school', role: 'student', status: 'active', orgId: 'org-welearn',
        schoolIds: [otherSchoolId], classIds: [classId], displayName: 'Out of School Same Class',
        email: 'outschool@pilot.test'
      });
      // Different org, same school/class labels
      await env.db.collection('users').doc('roster-other-org').set({
        uid: 'roster-other-org', role: 'student', status: 'active', orgId: 'org-other',
        schoolIds: [schoolId], classIds: [classId], displayName: 'Foreign Org Learner',
        email: 'foreign@pilot.test'
      });

      const staleCoach = { role: 'coach', orgId: 'org-welearn', schoolIds: [schoolId], classIds: [classId] };
      await env.db.collection('users').doc('roster-coach-deleted').set({ uid: 'roster-coach-deleted', ...staleCoach, status: 'active' });
      deletedCoachToken = await env.getIdToken('roster-coach-deleted', staleCoach);
      await env.db.collection('users').doc('roster-coach-deleted').delete();

      await env.db.collection('users').doc('roster-coach-susp').set({ uid: 'roster-coach-susp', ...staleCoach, status: 'suspended' });
      suspendedCoachToken = await env.getIdToken('roster-coach-susp', staleCoach);

      await env.db.collection('users').doc('roster-coach-empty-sch').set({
        uid: 'roster-coach-empty-sch', role: 'coach', orgId: 'org-welearn', schoolIds: [], classIds: [classId], status: 'active'
      });
      emptySchoolCoachToken = await env.getIdToken('roster-coach-empty-sch', staleCoach);

      await env.db.collection('users').doc('roster-coach-no-cls').set({
        uid: 'roster-coach-no-cls', role: 'coach', orgId: 'org-welearn', schoolIds: [schoolId], status: 'active'
      });
      absentClassCoachToken = await env.getIdToken('roster-coach-no-cls', staleCoach);
    });

    it('returns assigned learner with minimal fields and excludes cross-school and cross-org learners', async () => {
      const res = await env.request('GET', `/api/coach/students/roster?classIds=${encodeURIComponent(classId)}`, { token: tokens.coach });
      expect(res.status).toBe(200);
      const ids = res.body.items.map((u) => u.uid);
      expect(ids).toContain('roster-in-scope');
      expect(ids).not.toContain('roster-other-school');
      expect(ids).not.toContain('roster-other-org');

      const learner = res.body.items.find((u) => u.uid === 'roster-in-scope');
      expect(learner).not.toHaveProperty('dateOfBirth');
      expect(learner).not.toHaveProperty('consent');
      expect(learner).not.toHaveProperty('masteryLearnerId');
      expect(learner).not.toHaveProperty('masteryExternalId');
      expect(learner).not.toHaveProperty('mastery');

      // Same-org/same-school admin sees scoped learner only
      const adminRes = await env.request('GET', '/api/coach/students/roster', { token: tokens.admin });
      expect(adminRes.status).toBe(200);
      const adminIds = adminRes.body.items.map((u) => u.uid);
      expect(adminIds).toContain('roster-in-scope');
      expect(adminIds).not.toContain('roster-other-school');
      expect(adminIds).not.toContain('roster-other-org');
    });

    it('denies unassigned classes, student callers, deleted, suspended, empty-school, and absent-class staff', async () => {
      expect((await env.request('GET', `/api/coach/students/roster?classId=${other}`, { token: tokens.coach })).status).toBe(403);
      expect((await env.request('GET', '/api/coach/students/roster', { token: tokens.student })).status).toBe(403);
      expect((await env.request('GET', '/api/coach/students/roster', { token: deletedCoachToken })).status).toBe(403);
      expect((await env.request('GET', '/api/coach/students/roster', { token: suspendedCoachToken })).status).toBe(401);
      expect((await env.request('GET', '/api/coach/students/roster', { token: emptySchoolCoachToken })).status).toBe(403);
      const noClsRes = await env.request('GET', '/api/coach/students/roster', { token: absentClassCoachToken });
      expect(noClsRes.status).toBe(200);
      expect(noClsRes.body.items).toEqual([]);
      expect((await env.request('GET', `/api/coach/students/roster?classId=${classId}`, { token: absentClassCoachToken })).status).toBe(403);
    });
  });
});
