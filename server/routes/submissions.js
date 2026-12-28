/**
 * Server-Authoritative Student Milestone & Creative Space Submissions API
 *
 * Connects:
 *   PBL Studio / Creative Space -> Mastery Portfolio -> Coach Evaluation Desk
 *   -> Revision & Resubmission -> Verified Competency Mastery -> Authorized Parent Progress
 *
 * Enforces:
 * - Deterministic deduplication by `dedupeKey` (zero duplicate submissions for the same artifact/task)
 * - Strict school/class isolation for coaches
 * - Human-only mastery validation (coaches/admins only)
 * - Privacy-safe notifications to learners and active linked parents
 */

import { createHash } from 'node:crypto';
import { Router } from 'express';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { requireClaims } from '../middleware/auth.js';
import { sendError } from '../lib/errors.js';

const router = Router();
const STAFF_ROLES = new Set(['coach', 'teacher', 'admin', 'supervisor']);
const EVALUATOR_ROLES = new Set(['coach', 'teacher', 'admin']);
const LEARNER_ROLES = new Set(['student', 'learner']);

const cleanStr = (v, max = 500) => String(v ?? '').trim().slice(0, max);

function normalizeRoleFamily(r) {
  if (r === 'learner') return 'student';
  if (r === 'teacher' || r === 'coach') return 'coach';
  return r;
}

function nonEmptyString(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function nonEmptyIdList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim());
}

function resolveScopeList(claimArr, docArr) {
  const live = nonEmptyIdList(docArr);
  if (live.length === 0) return [];
  if (Array.isArray(claimArr)) {
    const claimSet = new Set(nonEmptyIdList(claimArr));
    return live.filter((id) => claimSet.has(id));
  }
  return live;
}

function hasLiveOrgAndSchoolOverlap(staffDoc, learnerDoc) {
  const staffOrg = nonEmptyString(staffDoc?.orgId);
  const learnerOrg = nonEmptyString(learnerDoc?.orgId);
  if (!staffOrg || !learnerOrg || staffOrg !== learnerOrg) return false;
  const staffSchools = nonEmptyIdList(staffDoc?.schoolIds);
  const learnerSchools = nonEmptyIdList(learnerDoc?.schoolIds);
  if (staffSchools.length === 0 || learnerSchools.length === 0) return false;
  return learnerSchools.some((id) => staffSchools.includes(id));
}

function canStaffAccessLearnerLive(staffDoc, callerClaims, learnerDoc, submissionClassId = '', { requireEvaluator = false } = {}) {
  if (!staffDoc || !learnerDoc) return false;
  if (staffDoc.status !== 'active') return false;
  const liveRole = nonEmptyString(staffDoc.role);
  const allowedRoles = requireEvaluator ? EVALUATOR_ROLES : STAFF_ROLES;
  if (!liveRole || !allowedRoles.has(liveRole)) return false;

  const claimRole = nonEmptyString(callerClaims?.role);
  if (claimRole && normalizeRoleFamily(claimRole) !== normalizeRoleFamily(liveRole)) return false;

  const claimOrg = nonEmptyString(callerClaims?.orgId);
  const liveOrg = nonEmptyString(staffDoc.orgId);
  if (!liveOrg || (claimOrg && claimOrg !== liveOrg)) return false;

  if (!LEARNER_ROLES.has(learnerDoc.role) || learnerDoc.status === 'suspended') return false;
  if (!hasLiveOrgAndSchoolOverlap(staffDoc, learnerDoc)) return false;

  const effSchools = resolveScopeList(callerClaims?.schoolIds, staffDoc.schoolIds);
  const learnerSchools = nonEmptyIdList(learnerDoc.schoolIds);
  if (effSchools.length === 0 || !learnerSchools.some((id) => effSchools.includes(id))) return false;

  if (liveRole === 'admin' || liveRole === 'supervisor') return true;

  const effClasses = resolveScopeList(callerClaims?.classIds, staffDoc.classIds);
  const learnerClasses = nonEmptyIdList(learnerDoc.classIds);
  const sharesClass = effClasses.length > 0 && learnerClasses.some((id) =>
    (!submissionClassId || submissionClassId === id) && effClasses.includes(id)
  );
  if (sharesClass) return true;

  const effCohorts = resolveScopeList(callerClaims?.cohortIds, staffDoc.cohortIds);
  const learnerCohorts = nonEmptyIdList(learnerDoc.cohortIds);
  const learnerCohortId = nonEmptyString(learnerDoc.cohortId);
  return effCohorts.length > 0 && Boolean(
    (learnerCohortId && effCohorts.includes(learnerCohortId))
    || learnerCohorts.some((id) => effCohorts.includes(id))
  );
}

function sanitizeDedupeKey(raw) {
  return cleanStr(raw, 180).replace(/[^a-zA-Z0-9:_-]/g, '_');
}

function parseIdempotencyKey(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string') {
    throw Object.assign(new Error('Invalid Idempotency-Key header.'), { status: 400, code: 'VALIDATION' });
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128 || !/^[A-Za-z0-9:_-]+$/.test(trimmed)) {
    throw Object.assign(new Error('Invalid Idempotency-Key header.'), { status: 400, code: 'VALIDATION' });
  }
  return trimmed;
}

async function coachCanAccessLearner(db, caller, studentId, submissionClassId = '') {
  if (!STAFF_ROLES.has(caller.role)) return false;
  const [staffSnap, learnerSnap] = await Promise.all([
    db.collection('users').doc(caller.uid).get(),
    db.collection('users').doc(studentId).get()
  ]);
  if (!staffSnap.exists || !learnerSnap.exists) return false;
  return canStaffAccessLearnerLive(staffSnap.data(), caller.signedClaims || caller, learnerSnap.data(), submissionClassId);
}

/**
 * POST /api/submissions
 * Student creates or updates (deduplicates / resubmits) a PBL or Creative Space deliverable.
 */
router.post('/', requireClaims, async (req, res) => {
  try {
    if (!LEARNER_ROLES.has(req.caller.role) && !STAFF_ROLES.has(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only learners or staff may submit deliverables.');
    }

    const db = getFirestore();
    const body = req.body || {};
    const isStaffSeeding = STAFF_ROLES.has(req.caller.role) && body.studentId;
    const studentId = isStaffSeeding ? cleanStr(body.studentId, 128) : req.caller.uid;

    const studentSnap = await db.collection('users').doc(studentId).get();
    const studentData = studentSnap.exists ? (studentSnap.data() || {}) : {};
    if (!body.classId && studentData.classIds?.length > 1) {
      return sendError(res, 400, 'CLASS_REQUIRED', 'Choose a class for this work.');
    }
    const classId = cleanStr(body.classId || studentData.classIds?.[0] || req.caller.classIds?.[0] || 'class-general', 120);
    const schoolId = cleanStr(body.schoolId || studentData.schoolIds?.[0] || req.caller.schoolIds?.[0] || 'sch-bkk', 120);
    const orgId = cleanStr(studentData.orgId || req.caller.orgId || 'org-welearn', 120);

    if (!studentData.classIds?.includes(classId) || !studentData.schoolIds?.includes(schoolId) ||
        !req.caller.orgId || studentData.orgId !== req.caller.orgId ||
        (isStaffSeeding && !await coachCanAccessLearner(db, req.caller, studentId, classId))) {
      return sendError(res, 403, 'FORBIDDEN', 'The learner is not assigned to this class or school.');
    }
    const programId = cleanStr(body.programId || body.activityId || 'pbl-project', 120);
    const milestoneStage = cleanStr(body.milestoneStage || body.phaseId || 'prototype', 80);
    const milestoneTitle = cleanStr(body.milestoneTitle || body.title || 'Project Deliverable', 160);
    const projectTitle = cleanStr(body.projectTitle || programId, 160);
    const sessionNumber = Number.isInteger(Number(body.sessionNumber)) ? Number(body.sessionNumber) : 1;
    const reflection = cleanStr(body.reflection || '', 2500);
    const competencies = Array.isArray(body.competencies)
      ? [...new Set(body.competencies.map((c) => cleanStr(c, 80)).filter(Boolean))].slice(0, 12)
      : [];

    const evidence = body.evidence && typeof body.evidence === 'object' && !Array.isArray(body.evidence)
      ? body.evidence
      : {};

    const sourceKey = cleanStr(body.sourceKey || `${programId}:${milestoneStage}:${milestoneTitle.toLowerCase()}`, 140);
    const dedupeKey = sanitizeDedupeKey(`${studentId}::${sourceKey}`);
    const now = Date.now();

    // Preserve existing receipt IDs. Concurrent first deliveries share one document.
    const submissions = db.collection('submissions');
    const prior = await submissions.where('studentId', '==', studentId)
      .where('dedupeKey', '==', dedupeKey).limit(1).get();
    const subRef = prior.docs[0]?.ref || submissions.doc(createHash('sha256')
      .update(JSON.stringify([studentId, dedupeKey])).digest('hex'));
    const receipt = await db.runTransaction(async tx => {
      const existingDoc = await tx.get(subRef);
      if (existingDoc.exists) {
        const existing = existingDoc.data() || {};
        if (existing.classId !== classId || existing.programId !== programId || existing.sourceKey !== sourceKey) {
          throw Object.assign(new Error('The original work belongs to a different assignment.'), {status:409, code:'SUBMISSION_CONFLICT'});
        }
        if (existing.status === 'approved') throw Object.assign(new Error('Create a new version for further work.'), {status:409, code:'ALREADY_APPROVED'});
        const wasRevision = existing.status === 'revision_requested';
        const revisionCount = Number(existing.revisionCount || 0) + (wasRevision ? 1 : 0);

        const updated = {
          ...existing,
          projectTitle,
          programId,
          activityId: programId,
          milestoneStage,
          milestoneTitle,
          sessionNumber,
          evidence,
          reflection: reflection || existing.reflection || '',
          competencies: competencies.length > 0 ? competencies : (existing.competencies || []),
          status: 'pending',
          revisionCount,
          updatedAt: now
        };

        tx.set(subRef, updated);
        return {
          id: existingDoc.id,
          deduplicated: true,
          resubmitted: wasRevision,
          ...updated
        };
      }

      const payload = {
        id: subRef.id,
        dedupeKey,
        sourceKey,
        studentId,
        studentName: studentData.displayName || req.caller.displayName || 'Learner',
        classId,
        schoolId,
        orgId,
        programId,
        activityId: programId,
        projectTitle,
        milestoneStage,
        milestoneTitle,
        sessionNumber,
        evidence,
        reflection,
        competencies,
        verifiedCompetencies: [],
        status: 'pending',
        revisionCount: 0,
        coachFeedback: '',
        xpAwarded: 0,
        evaluatedBy: null,
        evaluatedAt: null,
        createdAt: now,
        updatedAt: now
      };

      tx.create(subRef, payload);
      return { deduplicated: false, resubmitted: false, ...payload };
    });
    return res.status(receipt.deduplicated ? 200 : 201).json(receipt);
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not submit deliverable.');
  }
});

/**
 * GET /api/submissions/mine
 * Learner retrieves their own submissions, coach feedback, and revision status.
 */
router.get('/mine', requireClaims, async (req, res) => {
  try {
    const db = getFirestore();
    const programId = cleanStr(req.query?.programId || '', 120);
    const snap = await db.collection('submissions')
      .where('studentId', '==', req.caller.uid)
      .limit(100)
      .get();

    let items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (programId) {
      items = items.filter((it) => it.programId === programId || it.activityId === programId);
    }
    items.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    return res.json({ items, total: items.length });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not load your submissions.');
  }
});

/**
 * GET /api/submissions
 * Coach/Admin retrieves scoped student submissions for the Evaluation Desk.
 */
router.get('/', requireClaims, async (req, res) => {
  try {
    if (!STAFF_ROLES.has(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only coaches and administrators can review student submissions.');
    }

    const db = getFirestore();
    const staffSnap = await db.collection('users').doc(req.caller.uid).get();
    if (!staffSnap.exists) {
      return sendError(res, 403, 'FORBIDDEN', 'Your staff profile is missing or revoked.');
    }
    const staffDoc = staffSnap.data() || {};
    const callerClaims = req.caller.signedClaims || req.caller;
    const liveRole = nonEmptyString(staffDoc.role);
    const liveOrgId = nonEmptyString(staffDoc.orgId);
    const claimOrgId = nonEmptyString(callerClaims?.orgId);
    const effSchoolIds = resolveScopeList(callerClaims?.schoolIds, staffDoc.schoolIds);
    if (
      staffDoc.status !== 'active'
      || !liveRole
      || !STAFF_ROLES.has(liveRole)
      || (nonEmptyString(callerClaims?.role) && normalizeRoleFamily(callerClaims.role) !== normalizeRoleFamily(liveRole))
      || !liveOrgId
      || (claimOrgId && claimOrgId !== liveOrgId)
      || effSchoolIds.length === 0
    ) {
      return sendError(res, 403, 'FORBIDDEN', 'Your staff scope is incomplete or revoked.');
    }

    const isAdmin = liveRole === 'admin' || liveRole === 'supervisor';
    const effClassIds = resolveScopeList(callerClaims?.classIds, staffDoc.classIds);
    const requestedClassId = cleanStr(req.query?.classId || '', 120);
    const requestedStudentId = cleanStr(req.query?.studentId || '', 120);

    let snap;
    if (requestedStudentId) {
      const allowed = await coachCanAccessLearner(db, req.caller, requestedStudentId, requestedClassId);
      if (!allowed) return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this learner.');
      snap = await db.collection('submissions').where('studentId', '==', requestedStudentId).limit(100).get();
    } else if (requestedClassId) {
      if (!isAdmin && !effClassIds.includes(requestedClassId)) {
        return sendError(res, 403, 'FORBIDDEN', 'You are not assigned to this class.');
      }
      snap = await db.collection('submissions').where('classId', '==', requestedClassId).limit(100).get();
    } else if (isAdmin) {
      snap = await db.collection('submissions').where('orgId', '==', liveOrgId).limit(150).get();
    } else {
      const coachClassIds = effClassIds.slice(0, 10);
      if (coachClassIds.length === 0) {
        return res.json({ items: [], total: 0 });
      }
      snap = await db.collection('submissions').where('classId', 'in', coachClassIds).limit(150).get();
    }

    const candidates = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((item) => {
        const itemSchool = nonEmptyString(item.schoolId);
        return item.orgId === liveOrgId
          && Boolean(itemSchool && effSchoolIds.includes(itemSchool))
          && (!requestedClassId || item.classId === requestedClassId)
          && (isAdmin || effClassIds.includes(item.classId));
      });

    // Revalidate each candidate learner's live org/school/class assignment before returning queue items
    const uniqueStudentIds = [...new Set(candidates.map((it) => nonEmptyString(it.studentId)).filter(Boolean))];
    const learnerMap = new Map();
    if (uniqueStudentIds.length > 0) {
      const learnerSnaps = await db.getAll(...uniqueStudentIds.map((uid) => db.collection('users').doc(uid)));
      for (const ls of learnerSnaps) {
        if (ls.exists) learnerMap.set(ls.id, ls.data() || {});
      }
    }

    const items = candidates
      .filter((item) => {
        const learnerDoc = learnerMap.get(nonEmptyString(item.studentId));
        return canStaffAccessLearnerLive(staffDoc, callerClaims, learnerDoc, item.classId || '');
      })
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    return res.json({ items, total: items.length });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not fetch submissions.');
  }
});

/**
 * POST /api/submissions/:id/evaluate
 * Coach/Admin approves a deliverable (optionally recording explicitly supplied
 * competencies & notifying active linked parents) or requests revisions with
 * formative guidance — all inside one atomic, idempotent transaction with live
 * staff, learner, and parent-link revalidation.
 *
 * Plain stage approvals NEVER infer formal competencies from `sub.competencies`
 * and never modify `sub.mastery`.
 */
router.post('/:id/evaluate', requireClaims, async (req, res) => {
  try {
    if (!EVALUATOR_ROLES.has(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only coaches and administrators can evaluate submissions.');
    }

    const idempotencyKey = parseIdempotencyKey(req.headers['idempotency-key']);

    if (!['approved', 'revision_requested'].includes(req.body?.decision)) {
      return sendError(res, 400, 'DECISION_REQUIRED', 'Choose approval or revision.');
    }
    const decision = req.body.decision;
    const feedback = cleanStr(
      req.body?.feedback || req.body?.guidance || (
        decision === 'approved'
          ? 'Milestone verified and approved! Great work.'
          : 'Please review the feedback and resubmit your updated evidence.'
      ),
      2000
    );
    const xpAwarded = decision === 'approved'
      ? Math.max(0, Math.min(500, Number(req.body?.xpAwarded ?? req.body?.xp ?? 100) || 100))
      : 0;
    // Never infer formal competencies from sub.competencies on plain stage approval.
    // Only record verifiedCompetencies when explicitly supplied in the request body.
    const verifiedCompetencies = decision === 'approved' && Array.isArray(req.body?.verifiedCompetencies)
      ? [...new Set(req.body.verifiedCompetencies.map((c) => cleanStr(c, 80)).filter(Boolean))]
      : [];
    const expectedUpdatedAt = req.body?.expectedUpdatedAt ?? null;

    const requestDigest = createHash('sha256')
      .update(JSON.stringify({
        decision,
        feedback,
        xpAwarded,
        verifiedCompetencies: [...verifiedCompetencies].sort(),
        expectedUpdatedAt
      }))
      .digest('hex');

    const db = getFirestore();
    const subRef = db.collection('submissions').doc(req.params.id);
    const preSubSnap = await subRef.get();
    if (!preSubSnap.exists) {
      return sendError(res, 404, 'NOT_FOUND', 'Submission not found.');
    }
    const initialStudentId = preSubSnap.data()?.studentId;
    if (!initialStudentId || typeof initialStudentId !== 'string') {
      return sendError(res, 404, 'NOT_FOUND', 'Submission learner record not found.');
    }

    // Pre-query candidate active parent links so every doc can be re-read & revalidated inside tx
    const candidateLinksSnap = decision === 'approved'
      ? await db.collection('parentLinks')
          .where('studentUid', '==', initialStudentId)
          .where('status', '==', 'active')
          .get()
      : null;
    const candidateLinkRefs = candidateLinksSnap ? candidateLinksSnap.docs.map((d) => d.ref) : [];

    const callerRef = db.collection('users').doc(req.caller.uid);
    const learnerRef = db.collection('users').doc(initialStudentId);

    const txResult = await db.runTransaction(async (tx) => {
      const [subSnap, callerSnap, learnerSnap] = await Promise.all([
        tx.get(subRef),
        tx.get(callerRef),
        tx.get(learnerRef)
      ]);
      const linkSnaps = candidateLinkRefs.length > 0
        ? await Promise.all(candidateLinkRefs.map((ref) => tx.get(ref)))
        : [];

      if (!subSnap.exists) {
        throw Object.assign(new Error('Submission not found.'), { status: 404, code: 'NOT_FOUND' });
      }
      const sub = subSnap.data() || {};
      if (sub.studentId !== initialStudentId) {
        throw Object.assign(new Error('The submission changed. Refresh and try again.'), { status: 409, code: 'WORK_CHANGED' });
      }

      const callerDoc = callerSnap.exists ? (callerSnap.data() || {}) : null;
      const learnerDoc = learnerSnap.exists ? (learnerSnap.data() || {}) : null;
      const allowed = canStaffAccessLearnerLive(
        callerDoc,
        req.caller.signedClaims || req.caller,
        learnerDoc,
        sub.classId || '',
        { requireEvaluator: true }
      );
      if (!allowed) {
        throw Object.assign(new Error('This learner is outside your assigned school/class scope.'), { status: 403, code: 'FORBIDDEN' });
      }

      // Check idempotency AFTER live authorization succeeds
      if (idempotencyKey && sub.lastEvaluationIdempotencyKey === idempotencyKey) {
        if (sub.lastEvaluationRequestDigest === requestDigest) {
          return { id: subSnap.id, ...sub, idempotentReplay: true };
        }
        throw Object.assign(
          new Error('This Idempotency-Key was already used with a different evaluation request.'),
          { status: 409, code: 'IDEMPOTENCY_KEY_CONFLICT' }
        );
      }

      if (expectedUpdatedAt != null && expectedUpdatedAt !== sub.updatedAt) {
        throw Object.assign(
          new Error('Refresh and read the latest student work before deciding.'),
          { status: 409, code: 'WORK_CHANGED' }
        );
      }
      if (sub.status !== 'pending') {
        throw Object.assign(new Error('Refresh the evaluation desk.'), { status: 409, code: 'REVIEWED' });
      }

      const now = Date.now();
      const nextRev = Math.max(0, Number(sub.evaluationRevision || 0)) + 1;
      const patch = {
        status: decision,
        coachFeedback: feedback,
        xpAwarded,
        verifiedCompetencies,
        evaluatedBy: req.caller.uid,
        evaluatedByName: callerDoc?.displayName || req.caller.displayName || 'Coach',
        evaluatedAt: now,
        updatedAt: now,
        evaluationRevision: nextRev,
        ...(idempotencyKey ? {
          lastEvaluationIdempotencyKey: idempotencyKey,
          lastEvaluationRequestDigest: requestDigest
        } : {})
      };

      tx.update(subRef, patch);

      // Deterministic student notification ID prevents duplicate notices on retry
      const studentNotifId = `sub_${subSnap.id}_rev${nextRev}_${decision}`;
      const studentNotifRef = db.collection('users').doc(sub.studentId).collection('notifications').doc(studentNotifId);
      tx.set(studentNotifRef, {
        id: studentNotifId,
        type: decision === 'approved' ? 'submission_approved' : 'submission_revision',
        title: decision === 'approved'
          ? `Coach approved: ${sub.milestoneTitle || 'Project deliverable'}`
          : `Revision requested: ${sub.milestoneTitle || 'Project deliverable'}`,
        body: feedback.slice(0, 220),
        link: sub.programId ? `#/pbl/programs/${encodeURIComponent(sub.programId)}/plan` : '#/pbl/portfolio',
        submissionId: subSnap.id,
        createdAt: now,
        readAt: null
      });

      if (decision === 'approved') {
        const profileRef = db.collection('studentProfiles').doc(sub.studentId);
        const profilePatch = {
          learnerUid: sub.studentId,
          lastVerifiedMilestone: {
            submissionId: subSnap.id,
            projectTitle: sub.projectTitle || 'PBL Project',
            milestoneTitle: sub.milestoneTitle || 'Deliverable',
            stage: sub.milestoneStage || 'prototype',
            approvedAt: now
          },
          updatedAt: now
        };
        if (verifiedCompetencies.length > 0) {
          profilePatch.verifiedCompetencies = FieldValue.arrayUnion(...verifiedCompetencies);
        }
        tx.set(profileRef, profilePatch, { merge: true });

        // Revalidate every candidate parentLink snapshot inside the transaction
        const notifiedParents = new Set();
        for (const linkSnap of linkSnaps) {
          if (!linkSnap.exists) continue;
          const linkData = linkSnap.data() || {};
          if (linkData.status !== 'active' || linkData.studentUid !== sub.studentId || !linkData.parentUid) continue;
          if (notifiedParents.has(linkData.parentUid)) continue;
          notifiedParents.add(linkData.parentUid);

          const parentNotifId = `parent_${subSnap.id}_rev${nextRev}_approved`;
          const parentNotifRef = db.collection('users').doc(linkData.parentUid).collection('notifications').doc(parentNotifId);
          tx.set(parentNotifRef, {
            id: parentNotifId,
            type: 'milestone_verified',
            title: 'New project milestone verified by coach',
            body: `${sub.projectTitle || 'PBL Project'} — ${sub.milestoneTitle || 'Deliverable'} approved.`,
            link: `#/parent/${encodeURIComponent(sub.studentId)}`,
            childUid: sub.studentId,
            createdAt: now,
            readAt: null
          });
        }
      }

      return { id: subSnap.id, ...sub, ...patch };
    });

    return res.json(txResult);
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not evaluate submission.');
  }
});

export default router;
