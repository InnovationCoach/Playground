/**
 * Firestore Security Rules tests for SOLAR MOTION:
 * - Student can write valid `users/{uid}/programProgress/solar-motion-solar-car-2026`.
 * - Student cannot read draft `pbl_programs/solar-motion-solar-car-2026`; coach can.
 * - Student can read once `status: 'published'`.
 * - Student cannot write `coachFeedback` or set `status: 'reviewed'` on Stage 4 / Stage 6 `phaseProgress`.
 * - Coach of that learner can write verified Stage 4 / Stage 6 `buildCoachGatePhaseDoc(...)`.
 */
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import fs from 'fs';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { SOLAR_MOTION_PROGRAM_ID } from '../src/features/pbl/programs/solarMotionProgram.js';
import { GATE_TO_PHASE_ID, buildCoachGatePhaseDoc } from '../src/features/pbl/programs/tools/solarMotion.js';
import { newProgress, setTool } from '../src/features/pbl/programs/progress.js';

const rulesHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8088';
const rulesProject = process.env.GCLOUD_PROJECT || 'demo-hearisland-rules';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(rulesHost) || !/^demo-[a-z0-9-]+$/.test(rulesProject)) {
  throw new Error('Rules tests require a local emulator and a demo project.');
}
const [rulesHostname, rulesPort] = rulesHost.split(':');

let testEnv;

const CLASS_A = 'class_a';
const STUDENT_UID = 'student_a';
const COACH_UID = 'coach_a';
const ENROL_ID = `${STUDENT_UID}_${SOLAR_MOTION_PROGRAM_ID}`;
const STAGE4 = GATE_TO_PHASE_ID.stage4_design_approval;
const STAGE6 = GATE_TO_PHASE_ID.stage6_safety_approval;

const coachA = () => testEnv.authenticatedContext(COACH_UID, { role: 'teacher', classIds: [CLASS_A] });
const studentA = () => testEnv.authenticatedContext(STUDENT_UID);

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
    await setDoc(doc(db, 'classes', CLASS_A), { name: 'Class A', coachIds: [COACH_UID], orgId: 'org1' });
    await setDoc(doc(db, 'users', STUDENT_UID), {
      uid: STUDENT_UID, email: 'a@school.edu', displayName: 'Ann', role: 'student', classIds: [CLASS_A]
    });
    await setDoc(doc(db, 'pbl_programs', SOLAR_MOTION_PROGRAM_ID), {
      id: SOLAR_MOTION_PROGRAM_ID,
      title: 'SOLAR MOTION: Design, Build and Race a Solar Car',
      status: 'draft',
      visibility: 'centre',
      authorId: COACH_UID
    });
    await setDoc(doc(db, 'enrolments', ENROL_ID), {
      learnerId: STUDENT_UID,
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
      setDoc(doc(sdb, 'users', STUDENT_UID, 'programProgress', SOLAR_MOTION_PROGRAM_ID), prog)
    );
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
      coachUid: STUDENT_UID,
      coachName: 'Ann Forged'
    });
    const forged6 = buildCoachGatePhaseDoc({
      gateId: 'stage6_safety_approval',
      approved: true,
      coachUid: STUDENT_UID,
      coachName: 'Ann Forged'
    });

    await assertFails(setDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), forged4));
    await assertFails(setDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE6), forged6));

    // Learner can create an unreviewed submission, but cannot later escalate it to reviewed or write coachFeedback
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

  it('allows the learner’s coach to persist verified Stage 4 and Stage 6 gate approvals', async () => {
    const cdb = coachA().firestore();
    const sdb = studentA().firestore();
    const gate4 = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: COACH_UID,
      coachName: 'Coach A',
      notes: 'Clearances and THB BOM verified.'
    });
    const gate6 = buildCoachGatePhaseDoc({
      gateId: 'stage6_safety_approval',
      approved: true,
      coachUid: COACH_UID,
      coachName: 'Coach A',
      notes: 'Wiring, switch, and edges passed mini-scrutineering.'
    });

    await assertSucceeds(setDoc(doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4), gate4));
    await assertSucceeds(setDoc(doc(cdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE6), gate6));

    // Learner can read their verified coach approvals
    await assertSucceeds(getDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE4)));
    await assertSucceeds(getDoc(doc(sdb, 'enrolments', ENROL_ID, 'phaseProgress', STAGE6)));
  });
});
