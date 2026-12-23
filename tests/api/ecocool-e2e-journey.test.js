import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { setupApiTestEnv } from './api-test-helper.js';
import { TERM } from '../../src/features/pbl/content/pblModel.js';

describe('E2E 3-Role EcoCool Journey: Student -> Creative Space -> Coach Evaluation -> Revision -> Parent Verified Progress', () => {
  let env;
  const studentUid = 'e2e_eco_student';
  const coachUid = 'e2e_eco_coach';
  const otherCoachUid = 'e2e_other_coach';
  const linkedParentUid = 'e2e_eco_parent';
  const unlinkedParentUid = 'e2e_stranger_parent';

  beforeAll(async () => {
    env = await setupApiTestEnv();

    await env.db.collection('schools').doc('sch-bkk').set({
      orgId: 'org-welearn', name: 'WeLearn Academy Bangkok', status: 'active'
    });
    await env.db.collection('cohorts').doc('cohort-wls').set({
      orgId: 'org-welearn', code: 'WLS', status: 'active'
    });

    await env.db.collection('users').doc(studentUid).set({
      uid: studentUid, publicId: 'WL-BKK-E2E1', email: 'eco.student@welearn.test', role: 'student',
      givenNames: 'Nong', surname: 'Khao', displayName: 'Nong Khao', status: 'active',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-bkk-eco'], cohortId: 'cohort-wls'
    });

    await env.db.collection('users').doc(coachUid).set({
      uid: coachUid, email: 'eco.coach@welearn.test', role: 'coach',
      displayName: 'Coach Ploy', status: 'active',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-bkk-eco']
    });

    await env.db.collection('users').doc(otherCoachUid).set({
      uid: otherCoachUid, email: 'other.coach@welearn.test', role: 'coach',
      displayName: 'Coach Outside', status: 'active',
      orgId: 'org-other', schoolIds: ['sch-other'], classIds: ['cls-other']
    });

    await env.db.collection('users').doc(linkedParentUid).set({
      uid: linkedParentUid, email: 'eco.parent@welearn.test', role: 'parent',
      displayName: 'Khun Pim', status: 'active',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: []
    });

    await env.db.collection('users').doc(unlinkedParentUid).set({
      uid: unlinkedParentUid, email: 'stranger.parent@welearn.test', role: 'parent',
      displayName: 'Stranger Parent', status: 'active',
      orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: []
    });

    await env.db.collection('parentLinks').doc('link_e2e_eco').set({
      parentUid: linkedParentUid,
      studentUid,
      status: 'active',
      createdAt: new Date().toISOString()
    });

    // Seed learner's Mastery Portfolio project showing the EcoCool competencies
    await env.db.collection('users').doc(studentUid).collection('activityProgress').doc(`pbl-${TERM.id}`).set({
      version: 1,
      termId: TERM.id,
      currentPhase: 'prototype',
      evidence: [
        {
          id: 'ev-eco-1',
          sourceKey: 'ecocool-smart-garden-2026:prototype:tinker:ip54',
          phase: 'prototype',
          kind: 'media',
          title: '3D Prototype: EcoCool Sensor Enclosure',
          body: 'Private student reflection: I felt nervous wiring the pump at first.',
          link: 'https://welearn.org/tinker/eco',
          competencies: ['ctps-01', 'sdl-01'],
          createdAt: Date.now()
        }
      ],
      tasksDone: { explore: [0, 1] },
      updatedAt: Date.now()
    });
  });

  afterAll(async () => {
    await env.teardown();
  });

  it('completes full Student -> Dedupe -> Coach Revision -> Resubmit -> Coach Approval -> Authorized Parent Verification cycle', async () => {
    const studentToken = await env.getIdToken(studentUid, {
      role: 'student', orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-bkk-eco']
    });
    const coachToken = await env.getIdToken(coachUid, {
      role: 'coach', orgId: 'org-welearn', schoolIds: ['sch-bkk'], classIds: ['cls-bkk-eco']
    });
    const otherCoachToken = await env.getIdToken(otherCoachUid, {
      role: 'coach', orgId: 'org-other', schoolIds: ['sch-other'], classIds: ['cls-other']
    });
    const linkedParentToken = await env.getIdToken(linkedParentUid, { role: 'parent', orgId: 'org-welearn' });
    const unlinkedParentToken = await env.getIdToken(unlinkedParentUid, { role: 'parent', orgId: 'org-welearn' });

    // 1. Student submits EcoCool 3D TinkerStudio artifact
    const subPayload = {
      programId: 'ecocool-smart-garden-2026',
      projectTitle: 'EcoCool: Smart Urban Heat & Community Garden Monitor',
      milestoneStage: 'prototype',
      milestoneTitle: '3D Prototype: EcoCool Sensor Enclosure',
      sourceKey: 'ecocool-smart-garden-2026:prototype:tinker:ip54',
      competencies: ['ctps-01', 'sdl-01'],
      reflection: 'Private reflection: my first lid had a small gap.',
      evidence: {
        prototype: { station: '3D TinkerStudio', assetTag: 'EcoCool IP54 Box', verifiedSafety: true }
      }
    };
    const wrongClass = await env.request('POST', '/api/submissions', {token: studentToken, body: {...subPayload, classId:'cls-other'}});
    expect(wrongClass.status).toBe(403);
    const attempts = await Promise.all([1,2].map(() =>
      env.request('POST', '/api/submissions', { token: studentToken, body: subPayload })));
    expect(attempts.map(a => a.status).sort()).toEqual([200,201]);
    expect(attempts[0].body.id).toBe(attempts[1].body.id);
    const firstSubmit = attempts.find(a => a.status === 201);
    expect(firstSubmit.status).toBe(201);
    expect(firstSubmit.body.deduplicated).toBe(false);
    const subId = firstSubmit.body.id;

    // 2. Duplicate submit with same sourceKey deduplicates cleanly (zero duplicate docs!)
    const dupSubmit = await env.request('POST', '/api/submissions', { token: studentToken, body: subPayload });
    expect(dupSubmit.status).toBe(200);
    expect(dupSubmit.body.deduplicated).toBe(true);
    expect(dupSubmit.body.id).toBe(subId);

    // 3. School/class isolation: coach from another school cannot evaluate this student
    const crossSchoolEval = await env.request('POST', `/api/submissions/${subId}/evaluate`, {
      token: otherCoachToken,
      body: { decision: 'approved', feedback: 'Unauthorized' }
    });
    expect(crossSchoolEval.status).toBe(403);

    // 4. Assigned coach sees submission in Evaluation Desk and requests a revision
    const queueRes = await env.request('GET', '/api/submissions', { token: coachToken });
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.items.some((s) => s.id === subId)).toBe(true);

    const revRes = await env.request('POST', `/api/submissions/${subId}/evaluate`, {
      token: coachToken,
      body: {
        decision: 'revision_requested',
        guidance: 'Add a 2.6 mm overhanging drip lip and confirm water stays below the micro:bit.'
      }
    });
    expect(revRes.status).toBe(200);
    expect(revRes.body.status).toBe('revision_requested');

    // 5. Student sees coach revision feedback & resubmits updated evidence
    const mineBefore = await env.request('GET', '/api/submissions/mine', {
      token: studentToken,
      query: { programId: 'ecocool-smart-garden-2026' }
    });
    expect(mineBefore.status).toBe(200);
    expect(mineBefore.body.items[0].status).toBe('revision_requested');
    expect(mineBefore.body.items[0].coachFeedback).toContain('drip lip');

    const resubmit = await env.request('POST', '/api/submissions', {
      token: studentToken,
      body: {
        ...subPayload,
        reflection: 'Added 2.6 mm drip lip and verified lower water tray isolation (Mesh score 96/100).'
      }
    });
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.resubmitted).toBe(true);
    expect(resubmit.body.revisionCount).toBe(1);
    expect(resubmit.body.status).toBe('pending');

    // 6. Assigned coach approves & verifies competencies
    const approveRes = await env.request('POST', `/api/submissions/${subId}/evaluate`, {
      token: coachToken,
      body: {
        decision: 'approved',
        feedback: 'Waterproof IP54 enclosure meets all Bambu print and low-voltage safety checks.',
        xpAwarded: 120,
        verifiedCompetencies: ['ctps-01', 'sdl-01']
      }
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe('approved');
    expect(approveRes.body.verifiedCompetencies).toEqual(['ctps-01', 'sdl-01']);

    const overwrite = await env.request('POST','/api/submissions', {token:studentToken,body:{...subPayload,reflection:'Changed after review'}});
    expect(overwrite.status).toBe(409);
    // 7. Authorized linked parent views verified progress & confirmed competencies (no private reflection leaked!)
    const parentProg = await env.request('GET', `/api/parent/children/${studentUid}/progress`, { token: linkedParentToken });
    expect(parentProg.status).toBe(200);
    expect(parentProg.body.competencies.confirmed).toBeGreaterThanOrEqual(2);
    expect(parentProg.body.verifiedMilestones.length).toBeGreaterThanOrEqual(1);
    expect(parentProg.body.verifiedMilestones[0].milestoneTitle).toBe('3D Prototype: EcoCool Sensor Enclosure');
    expect(JSON.stringify(parentProg.body)).not.toContain('felt nervous');

    // Parent also received privacy-safe verification notification
    const parentNotifs = await env.request('GET', '/api/notifications', { token: linkedParentToken });
    expect(parentNotifs.status).toBe(200);
    expect(parentNotifs.body.items.some((n) => n.type === 'milestone_verified')).toBe(true);

    // 8. Unauthorized parent is denied (404 so child uid is not disclosed)
    const strangerProg = await env.request('GET', `/api/parent/children/${studentUid}/progress`, { token: unlinkedParentToken });
    expect(strangerProg.status).toBe(404);
  });
});
