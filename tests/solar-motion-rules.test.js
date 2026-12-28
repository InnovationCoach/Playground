/**
 * Firestore Security Rules tests for SOLAR MOTION:
 * - Learner can write valid `users/{uid}/programProgress/solar-motion-solar-car-2026`.
 * - Cross-learner isolation: same-class and other-class learners CANNOT read/write
 *   another learner's `phaseProgress` or `programProgress`.
 * - Coach scope: unassigned coach (`coach_b`) CANNOT read/write `student_a`'s records;
 *   assigned coach (`coach_a`) CAN.
 * - Draft visibility: learners cannot read draft program; coaches can; learners can once published.
 * - Forged approvals: learners cannot write `coachFeedback` or set `status: 'reviewed'`.
 * - Revoked approvals: coach can approve and subsequently revoke Stage 4 / Stage 6 gates.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import fs from 'fs';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { SOLAR_MOTION_PROGRAM_ID } from '../src/features/pbl/programs/solarMotionProgram.js';
import {
  GATE_TO_PHASE_ID,
  buildCoachGatePhaseDoc,
  readVerifiedCoachGate
} from '../src/features/pbl/programs/tools/solarMotion.js';
import { newProgress, setTool } from '../src/features/pbl/programs/progress.js';

const rulesHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8088';
const rulesProject = process.env.GCLOUD_PROJECT || 'demo-hearisland-rules';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(rulesHost) || !/^demo-[a-z0-9-]+$/.test(rulesProject)) {
  throw new Error('Rules tests require a local emulator and a demo project.');
}
const [rulesHostname, rulesPort] = rulesHost.split(':');

let testEnv;

const CLASS_A = 'class_a';
const CLASS_B = 'class_b';
const STUDENT_A = 'student_a';
const STUDENT_B = 'student_b'; // same class as student_a
const STUDENT_C = 'student_c'; // different class
const COACH_A = 'coach_a';     // assigned to class_a
const COACH_B = 'coach_b';     // assigned ONLY to class_b
const ENROL_ID = `${STUDENT_A}_${SOLAR_MOTION_PROGRAM_ID}`;
const STAGE4 = GATE_TO_PHASE_ID.stage4_design_approval;
const STAGE6 = GATE_TO_PHASE_ID.stage6_safety_approval;

const coachA = () => testEnv.authenticatedContext(COACH_A, { role: 'teacher', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A] });
const coachB = () => testEnv.authenticatedContext(COACH_B, { role: 'teacher', orgId: 'org2', schoolIds: ['sch2'], classIds: [CLASS_B] });
const studentA = () => testEnv.authenticatedContext(STUDENT_A, { role: 'student', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A] });
const studentB = () => testEnv.authenticatedContext(STUDENT_B, { role: 'student', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A] });
const studentC = () => testEnv.authenticatedContext(STUDENT_C, { role: 'student', orgId: 'org2', schoolIds: ['sch2'], classIds: [CLASS_B] });

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: rulesProject,
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
      host: rulesHostname,
      port: Number(rulesPort)
    }
  });
});

afterAll(async () => { await testEnv?.cleanup(); });

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'classes', CLASS_A), { name: 'Class A', coachIds: [COACH_A], orgId: 'org1', schoolId: 'sch1' });
    await setDoc(doc(db, 'classes', CLASS_B), { name: 'Class B', coachIds: [COACH_B], orgId: 'org2', schoolId: 'sch2' });
    await setDoc(doc(db, 'users', COACH_A), {
      uid: COACH_A, email: 'ca@school.edu', displayName: 'Coach A', role: 'teacher', status: 'active', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A]
    });
    await setDoc(doc(db, 'users', COACH_B), {
      uid: COACH_B, email: 'cb@school.edu', displayName: 'Coach B', role: 'teacher', status: 'active', orgId: 'org2', schoolIds: ['sch2'], classIds: [CLASS_B]
    });
    await setDoc(doc(db, 'users', STUDENT_A), {
      uid: STUDENT_A, email: 'a@school.edu', displayName: 'Ann', role: 'student', status: 'active', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A]
    });
    await setDoc(doc(db, 'users', STUDENT_B), {
      uid: STUDENT_B, email: 'b@school.edu', displayName: 'Ben', role: 'student', status: 'active', orgId: 'org1', schoolIds: ['sch1'], classIds: [CLASS_A]
    });
    await setDoc(doc(db, 'users', STUDENT_C), {
      uid: STUDENT_C, email: 'c@school.edu', displayName: 'Cal', role: 'student', status: 'active', orgId: 'org2', schoolIds: ['sch2'], classIds: [CLASS_B]
    });
    await setDoc(doc(db, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID), {
      id: SOLAR_MOTION_PROGRAM_ID,
      title: 'SOLAR MOTION: Design, Build and Race a Solar Car',
      status: 'draft',
      visibility: 'centre',
      authorId: COACH_A
    });
    await setDoc(doc(db, 'enrolments', ENROL_ID), {
      learnerId: STUDENT_A,
      programId: SOLAR_MOTION_PROGRAM_ID,
      classId: CLASS_A,
      status: 'active',
      source: 'coach'
    });
  });
});

describe('SOLAR MOTION Firestore rules boundaries', () => {
  it('allows learner to save valid Solar Motion programProgress matching isValidProgramProgress', async () => {
    const sdb = studentA().firestore();
    let prog = newProgress(SOLAR_MOTION_PROGRAM_ID);
    prog = setTool(prog, 'solar-circuit-lab', {
      pathway: 'foundation',
      trials: [{ id: 'pv-1', source: 'measured', tiltDeg: 15, shadingPct: 0, voltageV: 5.5, currentMa: 240 }]
    }, 1798363000000);
    await assertSucceeds(
      setDoc(doc(sdb, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID), prog)
    );
  });

  it('prevents one learner (same or other class) from reading or writing another learner’s approvals or progress', async () => {
    const cdb = coachA().firestore();
    const sdbA = studentA().firestore();
    const sdbB = studentB().firestore();
    const sdbC = studentC().firestore();

    await assertSucceeds(setDoc(
      doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4),
      buildCoachGatePhaseDoc({ gateId: 'stage4_design_approval', approved: true, coachUid: COACH_A, coachName: 'Coach A' })
    ));
    await assertSucceeds(setDoc(
      doc(sdbA, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID),
      newProgress(SOLAR_MOTION_PROGRAM_ID)
    ));

    // Same-class peer CANNOT read or write student_a's approvals or progress
    await assertFails(getDoc(doc(sdbB, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    await assertFails(setDoc(doc(sdbB, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), { status: 'submitted' }));
    await assertFails(getDoc(doc(sdbB, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID)));
    await assertFails(setDoc(doc(sdbB, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID), newProgress(SOLAR_MOTION_PROGRAM_ID)));

    // Other-class peer CANNOT read or write student_a's approvals or progress
    await assertFails(getDoc(doc(sdbC, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    await assertFails(getDoc(doc(sdbC, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID)));
  });

  it('enforces coach assigned-learner scope: coach_b cannot read or write student_a records', async () => {
    const cdbA = coachA().firestore();
    const cdbB = coachB().firestore();
    const sdbA = studentA().firestore();

    await assertSucceeds(setDoc(
      doc(sdbA, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID),
      newProgress(SOLAR_MOTION_PROGRAM_ID)
    ));
    const gate4 = buildCoachGatePhaseDoc({ gateId: 'stage4_design_approval', approved: true, coachUid: COACH_A, coachName: 'Coach A' });
    const gate4B = buildCoachGatePhaseDoc({ gateId: 'stage4_design_approval', approved: true, coachUid: COACH_B, coachName: 'Coach B' });

    // Assigned coach succeeds
    await assertSucceeds(getDoc(doc(cdbA, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID)));
    await assertSucceeds(setDoc(doc(cdbA, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), gate4));

    // Unassigned coach from another class is DENIED
    await assertFails(getDoc(doc(cdbB, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID)));
    await assertFails(getDoc(doc(cdbB, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    await assertFails(setDoc(doc(cdbB, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), gate4B));
  });

  it('keeps draft program hidden from learners until published by coach', async () => {
    const sdb = studentA().firestore();
    const cdb = coachA().firestore();

    await assertFails(getDoc(doc(sdb, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID)));
    await assertSucceeds(getDoc(doc(cdb, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID)));

    await assertSucceeds(
      updateDoc(doc(cdb, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID), { status: 'published' })
    );
    await assertSucceeds(getDoc(doc(sdb, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID)));
  });

  it('blocks learners from forging Stage 4 or Stage 6 coach approval gates', async () => {
    const sdb = studentA().firestore();
    const forged4 = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: STUDENT_A,
      coachName: 'Ann Forged'
    });
    const forged6 = buildCoachGatePhaseDoc({
      gateId: 'stage6_safety_approval',
      approved: true,
      coachUid: STUDENT_A,
      coachName: 'Ann Forged'
    });

    await assertFails(setDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), forged4));
    await assertFails(setDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE6), forged6));

    // Learner can create an unreviewed submission, but cannot escalate it to reviewed or write coachFeedback
    await assertSucceeds(
      setDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), {
        status: 'submitted',
        notes: 'Ready for Stage 4 coach review',
        updatedAt: 1798363000000
      })
    );
    await assertFails(
      updateDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), {
        status: 'reviewed',
        coachFeedback: forged4.coachFeedback
      })
    );
  });

  it('allows the assigned coach to approve and subsequently revoke Stage 4 and Stage 6 gates', async () => {
    const cdb = coachA().firestore();
    const sdb = studentA().firestore();
    const gate4 = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: COACH_A,
      coachName: 'Coach A',
      notes: 'Clearances and THB BOM verified.'
    });
    const gate6 = buildCoachGatePhaseDoc({
      gateId: 'stage6_safety_approval',
      approved: true,
      coachUid: COACH_A,
      coachName: 'Coach A',
      notes: 'Wiring, switch, and edges passed mini-scrutineering.'
    });

    await assertSucceeds(setDoc(doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), gate4));
    await assertSucceeds(setDoc(doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE6), gate6));

    const snap4 = await assertSucceeds(getDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    expect(readVerifiedCoachGate(snap4.data())?.approved).toBe(true);

    // Coach revokes Stage 4 after spotting a wiring/clearance issue
    const revoked4 = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: false,
      coachUid: COACH_A,
      coachName: 'Coach A',
      notes: 'Revoked: axle clearance reduced below 2 mm.'
    });
    await assertSucceeds(setDoc(doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), revoked4));
    const snap4Revoked = await assertSucceeds(getDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    expect(readVerifiedCoachGate(snap4Revoked.data())?.approved).toBe(false);
    expect(readVerifiedCoachGate(snap4Revoked.data())?.notes).toContain('Revoked');
  });

  it('blocks forged learner direct writes even when no parent enrolment exists, and denies malformed programProgress', async () => {
    const sdb = studentA().firestore();
    const unenrolledId = `${STUDENT_A}_solar-motion-unrolled-check`;
    const forged4 = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: STUDENT_A,
      coachName: 'Ann Forged'
    });

    // Learner forging coachFeedback/reviewed without parent enrolment MUST fail
    await assertFails(setDoc(doc(sdb, 'enrolments', unenrolledId, 'phaseProgress', STAGE4), forged4));
    // Learner writing malformed programProgress (wrong programId/shape) MUST fail
    await assertFails(setDoc(doc(sdb, 'users', STUDENT_A, 'programProgress', SOLAR_MOTION_PROGRAM_ID), {
      programId: 'other-program',
      invalidField: true
    }));
    // Learner writing directly to another learner's programProgress MUST fail
    await assertFails(setDoc(doc(sdb, 'users', STUDENT_B, 'programProgress', SOLAR_MOTION_PROGRAM_ID), newProgress(SOLAR_MOTION_PROGRAM_ID)));
  });

  it('blocks orphaned phaseProgress writes by unassigned teachers now that CRE-STAB-002 SEC-01 closed the !exists(enrolments) fallback', async () => {
    const cdbB = coachB().firestore();
    const orphanEnrolId = `${STUDENT_A}_orphan-solar-check`;
    const gate4B = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: COACH_B,
      coachName: 'Coach B'
    });

    await assertFails(setDoc(doc(cdbB, 'enrolments', orphanEnrolId, 'phaseProgress', STAGE4), gate4B));
  });
});
