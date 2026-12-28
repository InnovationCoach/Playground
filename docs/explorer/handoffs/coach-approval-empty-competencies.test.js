/**
 * Reproducible case for Gemini: approving work that lists no competencies fails.
 * Synthetic data and emulators only. It lives in docs/ so that it does not turn
 * the shared API suite red before the fix. To run it, follow
 * GEMINI-COACH-APPROVAL-DEFECT.md in this folder.
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';

let env, coach;
const scope = { orgId: 'org-welearn', classIds: ['exp-class'], schoolIds: ['exp-school'] };

beforeAll(async () => {
  env = await setupApiTestEnv();
  await env.db.doc('schools/exp-school').set({ status: 'active' });
  await env.db.doc('classes/exp-class').set({ schoolId: 'exp-school', coachIds: ['exp-coach'] });
  await env.db.doc('users/exp-learner').set({ ...scope, uid: 'exp-learner', role: 'student', status: 'active' });
  await env.db.doc('users/exp-coach').set({ ...scope, uid: 'exp-coach', role: 'teacher', status: 'active' });
  await env.getIdToken('exp-learner', { ...scope, role: 'student' });
  coach = await env.getIdToken('exp-coach', { ...scope, role: 'teacher' });
});
afterAll(() => env.teardown());

async function approve(id, competencies) {
  await env.db.doc(`submissions/${id}`).set({
    studentId: 'exp-learner', classId: 'exp-class', schoolId: 'exp-school', orgId: 'org-welearn',
    projectTitle: 'Synthetic project', milestoneTitle: 'Synthetic stage', status: 'pending', updatedAt: 5, competencies
  });
  const response = await env.request('POST', `/api/submissions/${id}/evaluate`, {
    token: coach, body: { decision: 'approved', feedback: 'Clear evidence.', expectedUpdatedAt: 5 }
  });
  return { response, saved: (await env.db.doc(`submissions/${id}`).get()).data() };
}

it('control: approves work that lists a competency', async () => {
  const { response, saved } = await approve('exp-with-competency', ['critical-thinking']);
  expect(response.status).toBe(200);
  expect(saved.status).toBe('approved');
});

it('approves work that lists no competencies', async () => {
  const { response, saved } = await approve('exp-no-competency', []);
  expect(saved.status).toBe('approved');
  expect(response.status).toBe(200);
  const profile = await env.db.doc('studentProfiles/exp-learner').get();
  expect(profile.data()?.lastVerifiedMilestone?.submissionId).toBe('exp-no-competency');
});
