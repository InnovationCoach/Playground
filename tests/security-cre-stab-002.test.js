/**
 * CRE-STAB-002 Firestore Rules Regression Suite (SEC-01 through SEC-04)
 * Run strictly against the local Firestore emulator (demo-* project).
 */

import fs from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8388';
const [rulesHostname, rulesPort] = emulatorHost.split(':');
const rulesProject = process.env.GCLOUD_PROJECT || 'demo-hearisland-rules';

let testEnv;

const ORG_1 = 'org-alpha';
const ORG_2 = 'org-beta';
const SCH_1 = 'sch-alpha-1';
const SCH_2 = 'sch-alpha-2';
const SCH_B = 'sch-beta-1';
const CLS_A = 'class-a';
const CLS_SHARED_NAME = 'class-shared';
const COHORT_A = 'cohort-alpha';
const PROG_1 = 'prog-solar';

const ctx = (uid, claims = {}) => testEnv.authenticatedContext(uid, claims).firestore();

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

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
    const db = adminCtx.firestore();

    await setDoc(doc(db, 'classes', CLS_A), {
      orgId: ORG_1, schoolId: SCH_1, name: 'Alpha Class A', coachIds: ['coach_a']
    });
    await setDoc(doc(db, 'classes', CLS_SHARED_NAME), {
      orgId: ORG_2, schoolId: SCH_B, name: 'Beta Class', coachIds: ['coach_b']
    });
    await setDoc(doc(db, 'classCodes', 'ALPHA-OK'), {
      classId: CLS_A, className: 'Alpha Class A', active: true, revoked: false
    });
    await setDoc(doc(db, 'classCodes', 'ALPHA-REVOKED'), {
      classId: CLS_A, className: 'Alpha Class A', active: false, revoked: true
    });
    await setDoc(doc(db, 'classCodes', 'BETA-OK'), {
      classId: CLS_SHARED_NAME, className: 'Beta Class', active: true, revoked: false
    });
    await setDoc(doc(db, 'cohorts', COHORT_A), {
      orgId: ORG_1, joinCode: 'COH-ALPHA', active: true, status: 'active'
    });

    await setDoc(doc(db, 'users', 'student_a'), {
      uid: 'student_a', role: 'student', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [CLS_A], cohortId: COHORT_A, status: 'active'
    });
    await setDoc(doc(db, 'users', 'student_a_new'), {
      uid: 'student_a_new', role: 'student', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'student_sch2'), {
      uid: 'student_sch2', role: 'student', orgId: ORG_1, schoolIds: [SCH_2],
      classIds: [CLS_A], status: 'active'
    });
    await setDoc(doc(db, 'users', 'student_b'), {
      uid: 'student_b', role: 'student', orgId: ORG_2, schoolIds: [SCH_B],
      classIds: [CLS_SHARED_NAME], status: 'active'
    });

    await setDoc(doc(db, 'users', 'coach_a'), {
      uid: 'coach_a', role: 'coach', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [CLS_A], cohortIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_unassigned'), {
      uid: 'coach_unassigned', role: 'coach', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: ['other-class'], cohortIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_suspended'), {
      uid: 'coach_suspended', role: 'coach', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [CLS_A], status: 'suspended'
    });
    await setDoc(doc(db, 'users', 'coach_no_classes'), {
      uid: 'coach_no_classes', role: 'coach', orgId: ORG_1, schoolIds: [SCH_1],
      status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_empty_schools'), {
      uid: 'coach_empty_schools', role: 'coach', orgId: ORG_1, schoolIds: [],
      classIds: [CLS_A], status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_no_org'), {
      uid: 'coach_no_org', role: 'coach', schoolIds: [SCH_1],
      classIds: [CLS_A], status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_demoted'), {
      uid: 'coach_demoted', role: 'student', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [CLS_A], status: 'active'
    });
    await setDoc(doc(db, 'users', 'coach_beta_same_class'), {
      uid: 'coach_beta_same_class', role: 'coach', orgId: ORG_2, schoolIds: [SCH_B],
      classIds: [CLS_A], status: 'active'
    });
    await setDoc(doc(db, 'users', 'admin_a'), {
      uid: 'admin_a', role: 'admin', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'admin_empty_schools'), {
      uid: 'admin_empty_schools', role: 'admin', orgId: ORG_1, schoolIds: [],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'admin_beta'), {
      uid: 'admin_beta', role: 'admin', orgId: ORG_2, schoolIds: [SCH_B],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'supervisor_a'), {
      uid: 'supervisor_a', role: 'supervisor', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'supervisor_beta'), {
      uid: 'supervisor_beta', role: 'supervisor', orgId: ORG_2, schoolIds: [SCH_B],
      classIds: [], status: 'active'
    });
    await setDoc(doc(db, 'users', 'sub_coach'), {
      uid: 'sub_coach', role: 'teacher', orgId: ORG_1, schoolIds: [SCH_1],
      classIds: [CLS_A], status: 'active'
    });
  });
});

describe('SEC-01: orphaned and non-canonical phaseProgress protection', () => {
  it('blocks coach create, read, and update on orphaned phaseProgress with missing parent enrolment', async () => {
    const coachDb = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    await assertFails(setDoc(doc(coachDb, 'enrolments', 'orphan_prog', 'phaseProgress', 'discover'), {
      status: 'reviewed', coachFeedback: { text: 'Forged' }
    }));

    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      await setDoc(doc(adminCtx.firestore(), 'enrolments', 'orphan_prog', 'phaseProgress', 'discover'), {
        status: 'submitted'
      });
    });

    await assertFails(getDoc(doc(coachDb, 'enrolments', 'orphan_prog', 'phaseProgress', 'discover')));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', 'orphan_prog', 'phaseProgress', 'discover'), {
      status: 'reviewed', coachFeedback: { text: 'Orphan edit' }
    }));
  });

  it('blocks phaseProgress access when parent enrolment is deleted or non-canonical or dropped', async () => {
    const coachDb = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    const studentDb = ctx('student_a', { role: 'student', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });

    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      const db = adminCtx.firestore();
      await setDoc(doc(db, 'enrolments', 'noncanonical-id'), {
        learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1, classId: CLS_A, status: 'active'
      });
      await setDoc(doc(db, 'enrolments', 'noncanonical-id', 'phaseProgress', 'discover'), { status: 'submitted' });
      await setDoc(doc(db, 'enrolments', 'student_a_dropped', 'phaseProgress', 'discover'), { status: 'submitted' });
      await setDoc(doc(db, 'enrolments', 'student_a_dropped'), {
        learnerId: 'student_a', programId: 'dropped', orgId: ORG_1, schoolId: SCH_1, classId: CLS_A, status: 'dropped'
      });
    });

    await assertFails(getDoc(doc(coachDb, 'enrolments', 'noncanonical-id', 'phaseProgress', 'discover')));
    await assertFails(setDoc(doc(coachDb, 'enrolments', 'noncanonical-id', 'phaseProgress', 'define'), { status: 'reviewed' }));
    await assertFails(setDoc(doc(studentDb, 'enrolments', 'student_a_dropped', 'phaseProgress', 'define'), { status: 'in_progress' }));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', 'student_a_dropped', 'phaseProgress', 'discover'), { status: 'reviewed' }));

    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      await deleteDoc(doc(adminCtx.firestore(), 'enrolments', 'student_a_dropped'));
    });
    await assertFails(getDoc(doc(coachDb, 'enrolments', 'student_a_dropped', 'phaseProgress', 'discover')));
  });

  it('allows legitimate atomic writeBatch enrolment + phaseProgress creation for learner and coach', async () => {
    const studentDb = ctx('student_a', { role: 'student', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    const studentBatch = writeBatch(studentDb);
    studentBatch.set(doc(studentDb, 'enrolments', `student_a_${PROG_1}`), {
      learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1,
      classId: CLS_A, source: 'self-added', status: 'active'
    });
    studentBatch.set(doc(studentDb, 'enrolments', `student_a_${PROG_1}`, 'phaseProgress', 'discover'), {
      status: 'in_progress', evidence: []
    });
    await assertSucceeds(studentBatch.commit());

    const coachDb = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    const coachBatch = writeBatch(coachDb);
    coachBatch.set(doc(coachDb, 'enrolments', 'student_a_prog-coach'), {
      learnerId: 'student_a', programId: 'prog-coach', orgId: ORG_1, schoolId: SCH_1,
      classId: CLS_A, source: 'coach-published', status: 'active'
    });
    coachBatch.set(doc(coachDb, 'enrolments', 'student_a_prog-coach', 'phaseProgress', 'discover'), {
      status: 'not_started'
    });
    await assertSucceeds(coachBatch.commit());

    // Learner cannot forge coachFeedback or reviewed status on update
    await assertFails(updateDoc(doc(studentDb, 'enrolments', `student_a_${PROG_1}`, 'phaseProgress', 'discover'), {
      status: 'reviewed', coachFeedback: { text: 'Self approved' }
    }));
  });
});

describe('SEC-02: forged enrolment class and immutable scope protection', () => {
  it('blocks unassigned teacher supplying own classId for unrelated learner', async () => {
    const coachDb = ctx('coach_unassigned', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: ['other-class'] });
    await assertFails(setDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), {
      learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1,
      classId: 'other-class', source: 'coach-published', status: 'active'
    }));
  });

  it('blocks coach supplying classId learner does not belong to, and locks identity/scope fields immutable', async () => {
    const coachDb = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    await assertFails(setDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), {
      learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1,
      classId: 'forged-class', source: 'coach-published', status: 'active'
    }));

    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      await setDoc(doc(adminCtx.firestore(), 'enrolments', `student_a_${PROG_1}`), {
        learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1,
        classId: CLS_A, source: 'coach-published', status: 'active'
      });
    });

    await assertFails(updateDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), { orgId: ORG_2 }));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), { schoolId: SCH_2 }));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), { source: 'self-added' }));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), { programId: 'other-prog' }));
    await assertFails(updateDoc(doc(coachDb, 'enrolments', `student_a_${PROG_1}`), { learnerId: 'student_a_new' }));
  });

  it('blocks learner self-enrolment forging foreign orgId or unjoined classId', async () => {
    const studentDb = ctx('student_a_new', { role: 'student', orgId: ORG_1, schoolIds: [SCH_1], classIds: [] });
    await assertFails(setDoc(doc(studentDb, 'enrolments', `student_a_new_${PROG_1}`), {
      learnerId: 'student_a_new', programId: PROG_1, orgId: ORG_2, source: 'self-added', status: 'active'
    }));
    await assertFails(setDoc(doc(studentDb, 'enrolments', `student_a_new_${PROG_1}`), {
      learnerId: 'student_a_new', programId: PROG_1, orgId: ORG_1, classId: CLS_A, source: 'self-added', status: 'active'
    }));
  });
});

describe('SEC-03: staff self-enrolment and profile creation boundaries', () => {
  it('blocks staff from using classCodes or cohort joinCode self-enrolment', async () => {
    const coachDb = ctx('coach_unassigned', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: ['other-class'] });
    await assertFails(updateDoc(doc(coachDb, 'users', 'coach_unassigned'), {
      classIds: ['other-class', CLS_A], enrolledVia: 'ALPHA-OK', updatedAt: Date.now()
    }));
    await assertFails(updateDoc(doc(coachDb, 'users', 'coach_unassigned'), {
      cohortId: COHORT_A, enrolledVia: 'COH-ALPHA', updatedAt: Date.now()
    }));
  });

  it('blocks self-assigning cohortId/cohortIds on user create and rejects revoked/cross-org join codes', async () => {
    const newUserDb = ctx('brand_new_learner');
    await assertFails(setDoc(doc(newUserDb, 'users', 'brand_new_learner'), {
      uid: 'brand_new_learner', role: 'student', cohortId: COHORT_A, classIds: [], schoolIds: []
    }));
    await assertFails(setDoc(doc(newUserDb, 'users', 'brand_new_learner'), {
      uid: 'brand_new_learner', role: 'student', cohortIds: [COHORT_A], classIds: [], schoolIds: []
    }));

    const studentDb = ctx('student_a_new', { role: 'student', orgId: ORG_1, schoolIds: [SCH_1], classIds: [] });
    await assertFails(updateDoc(doc(studentDb, 'users', 'student_a_new'), {
      classIds: [CLS_A], enrolledVia: 'ALPHA-REVOKED', updatedAt: Date.now()
    }));
    await assertFails(updateDoc(doc(studentDb, 'users', 'student_a_new'), {
      classIds: [CLS_SHARED_NAME], enrolledVia: 'BETA-OK', updatedAt: Date.now()
    }));
    await assertSucceeds(updateDoc(doc(studentDb, 'users', 'student_a_new'), {
      classIds: [CLS_A], enrolledVia: 'ALPHA-OK', updatedAt: Date.now()
    }));
  });
});

describe('SEC-04 & Codex QA: live authority, absent fields, revocation, and tenant isolation', () => {
  const enrolId = `student_a_${PROG_1}`;

  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      const db = adminCtx.firestore();
      await setDoc(doc(db, 'enrolments', enrolId), {
        learnerId: 'student_a', programId: PROG_1, orgId: ORG_1, schoolId: SCH_1,
        classId: CLS_A, source: 'coach-published', status: 'active'
      });
      await setDoc(doc(db, 'submissions', 'sub-1'), {
        studentId: 'student_a', classId: CLS_A, orgId: ORG_1, schoolId: SCH_1,
        activityId: 'act-1', status: 'pending', xpAwarded: 0, coachFeedback: '', createdAt: 100
      });
    });
  });

  it('allows assigned active coach and same-org/school admin; keeps supervisor read-only', async () => {
    const coachDb = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    await assertSucceeds(getDoc(doc(coachDb, 'users', 'student_a')));
    await assertSucceeds(getDoc(doc(coachDb, 'enrolments', enrolId)));
    await assertSucceeds(updateDoc(doc(coachDb, 'submissions', 'sub-1'), {
      status: 'approved', coachFeedback: 'Good', xpAwarded: 50, evaluatedBy: 'coach_a', evaluatedAt: 200
    }));

    const adminDb = ctx('admin_a', { role: 'admin', orgId: ORG_1, schoolIds: [SCH_1] });
    await assertSucceeds(getDoc(doc(adminDb, 'users', 'student_a')));
    await assertSucceeds(getDoc(doc(adminDb, 'enrolments', enrolId)));

    const supDb = ctx('supervisor_a', { role: 'supervisor', orgId: ORG_1, schoolIds: [SCH_1] });
    await assertSucceeds(getDoc(doc(supDb, 'users', 'student_a')));
    await assertSucceeds(getDoc(doc(supDb, 'submissions', 'sub-1')));
    await assertFails(updateDoc(doc(supDb, 'submissions', 'sub-1'), {
      status: 'approved', coachFeedback: 'Nope', xpAwarded: 50, evaluatedBy: 'supervisor_a', evaluatedAt: 201
    }));
  });

  it('fails closed on deleted staff profile, absent classIds, empty schoolIds, absent orgId, suspended, and demoted staff', async () => {
    const staleClaims = { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] };

    for (const uid of [
      'coach_deleted',
      'coach_suspended',
      'coach_no_classes',
      'coach_empty_schools',
      'coach_no_org',
      'coach_demoted'
    ]) {
      const db = ctx(uid, staleClaims);
      await assertFails(getDoc(doc(db, 'users', 'student_a')));
      await assertFails(getDoc(doc(db, 'enrolments', enrolId)));
      await assertFails(getDoc(doc(db, 'submissions', 'sub-1')));
    }

    const emptyAdminDb = ctx('admin_empty_schools', { role: 'admin', orgId: ORG_1, schoolIds: [SCH_1] });
    await assertFails(getDoc(doc(emptyAdminDb, 'users', 'student_a')));
    await assertFails(getDoc(doc(emptyAdminDb, 'enrolments', enrolId)));
  });

  it('blocks cross-org and cross-school access even with identical classId', async () => {
    const crossOrgCoach = ctx('coach_beta_same_class', { role: 'coach', orgId: ORG_2, schoolIds: [SCH_B], classIds: [CLS_A] });
    await assertFails(getDoc(doc(crossOrgCoach, 'users', 'student_a')));
    await assertFails(getDoc(doc(crossOrgCoach, 'enrolments', enrolId)));

    const crossSchoolCoach = ctx('coach_a', { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    await assertFails(getDoc(doc(crossSchoolCoach, 'users', 'student_sch2')));

    const crossOrgAdmin = ctx('admin_beta', { role: 'admin', orgId: ORG_2, schoolIds: [SCH_B] });
    await assertFails(getDoc(doc(crossOrgAdmin, 'users', 'student_a')));

    const crossOrgSup = ctx('supervisor_beta', { role: 'supervisor', orgId: ORG_2, schoolIds: [SCH_B] });
    await assertFails(getDoc(doc(crossOrgSup, 'users', 'student_a')));
  });

  it('supports temporary substitute teacher coverage and revokes immediately upon removal', async () => {
    const subDb = ctx('sub_coach', { role: 'teacher', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] });
    await assertSucceeds(getDoc(doc(subDb, 'users', 'student_a')));
    await assertSucceeds(getDoc(doc(subDb, 'enrolments', enrolId)));

    await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
      await updateDoc(doc(adminCtx.firestore(), 'users', 'sub_coach'), { classIds: [] });
    });

    await assertFails(getDoc(doc(subDb, 'users', 'student_a')));
    await assertFails(getDoc(doc(subDb, 'enrolments', enrolId)));
  });

  it('enforces orgId + schoolIds on users list queries (same org, same class label, different school denied)', async () => {
    const staleClaims = { role: 'coach', orgId: ORG_1, schoolIds: [SCH_1], classIds: [CLS_A] };
    const activeDb = ctx('coach_a', staleClaims);

    // Positive control: scoped org + school + class query succeeds and excludes student_sch2 & student_b
    const scopedSnap = await assertSucceeds(getDocs(query(
      collection(activeDb, 'users'),
      where('orgId', '==', ORG_1),
      where('schoolIds', '==', [SCH_1]),
      where('classIds', 'array-contains-any', [CLS_A])
    )));
    const ids = scopedSnap.docs.map((d) => d.id);
    expect(ids).toContain('student_a');
    expect(ids).not.toContain('student_sch2');
    expect(ids).not.toContain('student_b');

    // Unscoped class-only query fails closed
    await assertFails(getDocs(query(collection(activeDb, 'users'), where('classIds', 'array-contains-any', [CLS_A]))));

    // Same org, same class label, mismatched school fails closed
    await assertFails(getDocs(query(
      collection(activeDb, 'users'),
      where('orgId', '==', ORG_1),
      where('schoolIds', '==', [SCH_2]),
      where('classIds', 'array-contains-any', [CLS_A])
    )));

    // Mismatched org fails closed
    await assertFails(getDocs(query(
      collection(activeDb, 'users'),
      where('orgId', '==', ORG_2),
      where('schoolIds', '==', [SCH_1]),
      where('classIds', 'array-contains-any', [CLS_A])
    )));

    // Deleted, absent classIds, empty schoolIds, and suspended staff fail even on scoped query
    for (const uid of ['coach_deleted', 'coach_no_classes', 'coach_empty_schools', 'coach_suspended']) {
      const db = ctx(uid, staleClaims);
      await assertFails(getDocs(query(
        collection(db, 'users'),
        where('orgId', '==', ORG_1),
        where('schoolIds', '==', [SCH_1]),
        where('classIds', 'array-contains-any', [CLS_A])
      )));
    }
  });
});
