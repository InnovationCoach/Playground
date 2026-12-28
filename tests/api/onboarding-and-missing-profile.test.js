import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';

describe('API: Coach-provisioned onboarding, pending safety, and missing profiles', () => {
  let env;
  const tokens = {};
  const orgId = 'org-onboard';
  const schoolId = 'onboard-school';
  const classId = 'onboard-class';
  const archivedClassId = 'onboard-class-archived';
  const suspendedSchoolId = 'onboard-school-susp';
  const suspClassId = 'onboard-class-in-susp-school';

  const authHost = () => process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9599';
  const authCall = async (method, data) => {
    const res = await fetch(`http://${authHost()}/identitytoolkit.googleapis.com/v1/accounts:${method}?key=fake-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`Auth ${method} failed: ${res.status} ${JSON.stringify(body)}`);
    return body;
  };

  beforeAll(async () => {
    env = await setupApiTestEnv();
    await env.db.collection('schools').doc(schoolId).set({ orgId, name: 'Onboard School', status: 'active' });
    await env.db.collection('schools').doc(suspendedSchoolId).set({ orgId, name: 'Suspended School', status: 'suspended' });
    await env.db.collection('classes').doc(classId).set({ orgId, schoolId, name: 'Active Class', status: 'active' });
    await env.db.collection('classes').doc(archivedClassId).set({ orgId, schoolId, name: 'Archived Class', status: 'active' });
    await env.db.collection('classes').doc(suspClassId).set({ orgId, schoolId: suspendedSchoolId, name: 'Susp School Class', status: 'active' });

    const coachClaims = { role: 'teacher', orgId, schoolIds: [schoolId], classIds: [classId, archivedClassId] };
    await env.db.collection('users').doc('onb-coach').set({ uid: 'onb-coach', ...coachClaims, status: 'active' });
    tokens.coach = await env.getIdToken('onb-coach', coachClaims);

    const adminClaims = { role: 'admin', orgId, schoolIds: [schoolId], classIds: [] };
    await env.db.collection('users').doc('onb-admin').set({ uid: 'onb-admin', ...adminClaims, status: 'active' });
    tokens.admin = await env.getIdToken('onb-admin', adminClaims);
  });

  afterAll(async () => {
    await env?.teardown();
  });

  it('activates a coach-created learner on first password sign-in after setup-link redemption without admin reset', async () => {
    const email = `coach-onb-${Date.now()}@pilot.test`;
    const created = await env.request('POST', '/api/coach/students', {
      token: tokens.coach,
      body: { displayName: 'Maya', email, classId, ageBand: '13-15' }
    });
    expect(created.status).toBe(201);
    const uid = created.body.student.uid;

    // Before redeeming setup link, profile stays pending
    const beforeDoc = (await env.db.collection('users').doc(uid).get()).data();
    expect(beforeDoc.status).toBe('pending');
    expect(beforeDoc.onboarding?.mode).toBe('coach-provisioned');
    const beforeAuth = (await env.db.collection('userLayoutAuthority').doc(uid).get()).data();
    expect(beforeAuth.onboardingApproval).toMatchObject({ mode: 'coach-provisioned', consumed: false, schoolId, classId, orgId });

    // Redeem Firebase setup link and sign in with password
    const password = `Setup-${Date.now()}-Aa1!`;
    const oobCode = new URL(created.body.setupLink).searchParams.get('oobCode');
    await authCall('resetPassword', { oobCode, newPassword: password });
    const signedIn = await authCall('signInWithPassword', { email, password, returnSecureToken: true });

    // First GET /api/me activates via verified onboardingApproval
    const me = await env.request('GET', '/api/me', { token: signedIn.idToken });
    expect(me.status).toBe(200);
    expect(me.body.status).toBe('active');
    expect(me.body.hasProfile).toBe(true);
    expect(me.body.missingScope).toEqual([]);

    // First submission succeeds (201) without any admin password reset
    const sub = await env.request('POST', '/api/submissions', {
      token: signedIn.idToken,
      body: { classId, schoolId, programId: 'test-onb', reflection: 'Synthetic setup check' }
    });
    expect(sub.status).toBe(201);

    // Server-only approval is marked consumed
    const afterAuth = (await env.db.collection('userLayoutAuthority').doc(uid).get()).data();
    expect(afterAuth.onboardingApproval.consumed).toBe(true);

    // Setup-link recovery refuses already-activated/used accounts
    const recovery = await env.request('POST', `/api/coach/students/${uid}/setup-link`, {
      token: tokens.coach,
      body: {}
    });
    expect([403, 409]).toContain(recovery.status);
  });

  it('does NOT auto-activate a pending account based on password alone (no coach onboardingApproval)', async () => {
    const email = `plain-pending-${Date.now()}@pilot.test`;
    const password = `Pending-${Date.now()}-Aa1!`;
    const user = await env.auth.createUser({ email, password, displayName: 'Plain Pending' });
    await env.auth.setCustomUserClaims(user.uid, { role: 'student', orgId, schoolIds: [schoolId], classIds: [classId] });
    await env.db.collection('users').doc(user.uid).set({
      uid: user.uid,
      role: 'student',
      status: 'pending',
      orgId,
      schoolIds: [schoolId],
      classIds: [classId],
      email
    });

    const signedIn = await authCall('signInWithPassword', { email, password, returnSecureToken: true });
    const me = await env.request('GET', '/api/me', { token: signedIn.idToken });
    expect(me.status).toBe(200);
    expect(me.body.status).toBe('pending');
    expect(me.body.missingScope).toContain('status');

    const sub = await env.request('POST', '/api/submissions', {
      token: signedIn.idToken,
      body: { classId, schoolId, programId: 'test-onb', reflection: 'Should stay blocked' }
    });
    expect(sub.status).toBe(403);
    expect(sub.body.error.code).toBe('ACCESS_PENDING');
  });

  it('refuses activation if the class was archived before setup redemption', async () => {
    const email = `archived-cls-${Date.now()}@pilot.test`;
    const created = await env.request('POST', '/api/coach/students', {
      token: tokens.coach,
      body: { displayName: 'Archived', email, classId: archivedClassId, ageBand: '13-15' }
    });
    expect(created.status).toBe(201);

    // Archive class before student redeems setup link
    await env.db.collection('classes').doc(archivedClassId).update({ status: 'archived' });

    const password = `Arch-${Date.now()}-Aa1!`;
    const oobCode = new URL(created.body.setupLink).searchParams.get('oobCode');
    await authCall('resetPassword', { oobCode, newPassword: password });
    const signedIn = await authCall('signInWithPassword', { email, password, returnSecureToken: true });

    const me = await env.request('GET', '/api/me', { token: signedIn.idToken });
    expect(me.status).toBe(200);
    expect(me.body.status).toBe('pending');

    const sub = await env.request('POST', '/api/submissions', {
      token: signedIn.idToken,
      body: { classId: archivedClassId, schoolId, programId: 'test-onb', reflection: 'Blocked archived' }
    });
    expect(sub.status).toBe(403);
    expect(sub.body.error.code).toBe('ACCESS_PENDING');
  });

  it('fails closed on missing profile and absent status (never defaults to active)', async () => {
    const noProfileToken = await env.getIdToken('onb-no-profile', { role: 'student', orgId, schoolIds: [schoolId], classIds: [classId] });
    const meMissing = await env.request('GET', '/api/me', { token: noProfileToken });
    expect(meMissing.status).toBe(200);
    expect(meMissing.body.hasProfile).toBe(false);
    expect(meMissing.body.status).toBe('missing');
    expect(meMissing.body.missingScope).toEqual(['profile']);

    const subMissing = await env.request('POST', '/api/submissions', {
      token: noProfileToken,
      body: { classId, schoolId, programId: 'test-onb', reflection: 'No profile' }
    });
    expect(subMissing.status).toBe(403);
    expect(subMissing.body.error.code).toBe('FORBIDDEN');
    expect(subMissing.body.error.details?.reason).toBe('PROFILE_MISSING');

    await env.db.collection('users').doc('onb-no-status').set({
      uid: 'onb-no-status',
      role: 'student',
      orgId,
      schoolIds: [schoolId],
      classIds: [classId]
    });
    const noStatusToken = await env.getIdToken('onb-no-status', { role: 'student', orgId, schoolIds: [schoolId], classIds: [classId] });
    const meNoStatus = await env.request('GET', '/api/me', { token: noStatusToken });
    expect(meNoStatus.status).toBe(200);
    expect(meNoStatus.body.hasProfile).toBe(true);
    expect(meNoStatus.body.status).toBe('missing');
    expect(meNoStatus.body.missingScope).toContain('status');

    const subNoStatus = await env.request('POST', '/api/submissions', {
      token: noStatusToken,
      body: { classId, schoolId, programId: 'test-onb', reflection: 'No status' }
    });
    expect(subNoStatus.status).toBe(403);
    expect(subNoStatus.body.error.code).toBe('FORBIDDEN');
    expect(subNoStatus.body.error.details?.reason).toBe('PROFILE_INCOMPLETE');
  });
});
