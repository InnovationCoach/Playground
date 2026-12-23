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
const LEARNER_ROLES = new Set(['student', 'learner']);

const cleanStr = (v, max = 500) => String(v ?? '').trim().slice(0, max);

function sanitizeDedupeKey(raw) {
  return cleanStr(raw, 180).replace(/[^a-zA-Z0-9:_-]/g, '_');
}

async function coachCanAccessLearner(db, caller, studentId, submissionClassId = '') {
  if (!STAFF_ROLES.has(caller.role)) return false;
  const learner = (await db.collection('users').doc(studentId).get()).data();
  if (!learner || !caller.orgId || caller.orgId !== learner.orgId || learner.status === 'suspended') return false;
  if (caller.role === 'admin' || caller.role === 'supervisor') return true;
  return (learner.classIds || []).some(id => (!submissionClassId || submissionClassId === id) && caller.classIds?.includes(id));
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
    const isAdmin = req.caller.role === 'admin' || req.caller.role === 'supervisor';
    const requestedClassId = cleanStr(req.query?.classId || '', 120);
    const requestedStudentId = cleanStr(req.query?.studentId || '', 120);

    let snap;
    if (requestedStudentId) {
      const allowed = await coachCanAccessLearner(db, req.caller, requestedStudentId, requestedClassId);
      if (!allowed) return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this learner.');
      snap = await db.collection('submissions').where('studentId', '==', requestedStudentId).limit(100).get();
    } else if (requestedClassId) {
      if (!isAdmin && !req.caller.classIds?.includes(requestedClassId)) {
        return sendError(res, 403, 'FORBIDDEN', 'You are not assigned to this class.');
      }
      snap = await db.collection('submissions').where('classId', '==', requestedClassId).limit(100).get();
    } else if (isAdmin) {
      snap = await db.collection('submissions').limit(150).get();
    } else {
      const coachClassIds = Array.isArray(req.caller.classIds) ? req.caller.classIds.filter(Boolean).slice(0, 10) : [];
      if (coachClassIds.length === 0) {
        return res.json({ items: [], total: 0 });
      }
      snap = await db.collection('submissions').where('classId', 'in', coachClassIds).limit(150).get();
    }

    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter(item => item.orgId === req.caller.orgId && (!requestedClassId || item.classId === requestedClassId)
        && (isAdmin || req.caller.classIds?.includes(item.classId)))
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    return res.json({ items, total: items.length });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not fetch submissions.');
  }
});

/**
 * POST /api/submissions/:id/evaluate
 * Coach/Admin approves a deliverable (confirming competencies & notifying authorized parents)
 * or requests revisions with formative guidance.
 */
router.post('/:id/evaluate', requireClaims, async (req, res) => {
  try {
    if (!STAFF_ROLES.has(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only coaches and administrators can evaluate submissions.');
    }

    const db = getFirestore();
    const subRef = db.collection('submissions').doc(req.params.id);
    const subSnap = await subRef.get();
    if (!subSnap.exists) {
      return sendError(res, 404, 'NOT_FOUND', 'Submission not found.');
    }

    const sub = subSnap.data() || {};
    const allowed = await coachCanAccessLearner(db, req.caller, sub.studentId, sub.classId);
    if (!allowed) {
      return sendError(res, 403, 'FORBIDDEN', 'This learner is outside your assigned school/class scope.');
    }

    if (!['approved', 'revision_requested'].includes(req.body?.decision)) {
      return sendError(res, 400, 'DECISION_REQUIRED', 'Choose approval or revision.');
    }
    if (req.body.expectedUpdatedAt != null && req.body.expectedUpdatedAt !== sub.updatedAt) {
      return sendError(res,409,'WORK_CHANGED','Refresh and read the latest student work before deciding.');
    }
    if (sub.status !== 'pending') return sendError(res, 409, 'REVIEWED', 'Refresh the evaluation desk.');
    const decision = req.body?.decision === 'revision_requested' ? 'revision_requested' : 'approved';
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
    const verifiedCompetencies = decision === 'approved'
      ? [...new Set((Array.isArray(req.body?.verifiedCompetencies) ? req.body.verifiedCompetencies : (sub.competencies || []))
          .map((c) => cleanStr(c, 80)).filter(Boolean))]
      : [];

    const now = Date.now();
    const patch = {
      status: decision,
      coachFeedback: feedback,
      xpAwarded,
      verifiedCompetencies,
      evaluatedBy: req.caller.uid,
      evaluatedByName: req.caller.displayName || 'Coach',
      evaluatedAt: now,
      updatedAt: now
    };

    try {
      await subRef.update(patch, { lastUpdateTime: subSnap.updateTime });
    } catch (err) {
      if (err.code === 9) return sendError(res, 409, 'WORK_CHANGED', 'The work changed. Review the latest submission.');
      throw err;
    }

    // Notify student so feedback & revision requests appear immediately
    const studentNotifRef = db.collection('users').doc(sub.studentId).collection('notifications').doc();
    await studentNotifRef.set({
      id: studentNotifRef.id,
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

    // When approved, update studentProfile verified competencies and notify active linked parents (privacy-safe)
    if (decision === 'approved') {
      const profileRef = db.collection('studentProfiles').doc(sub.studentId);
      await profileRef.set({
        learnerUid: sub.studentId,
        verifiedCompetencies: verifiedCompetencies.length > 0 ? FieldValue.arrayUnion(...verifiedCompetencies) : FieldValue.arrayUnion(),
        lastVerifiedMilestone: {
          submissionId: subSnap.id,
          projectTitle: sub.projectTitle || 'PBL Project',
          milestoneTitle: sub.milestoneTitle || 'Deliverable',
          stage: sub.milestoneStage || 'prototype',
          approvedAt: now
        },
        updatedAt: now
      }, { merge: true });

      const linksSnap = await db.collection('parentLinks')
        .where('studentUid', '==', sub.studentId)
        .where('status', '==', 'active')
        .get();
      if (!linksSnap.empty) {
        const batch = db.batch();
        for (const linkDoc of linksSnap.docs) {
          const parentUid = linkDoc.data()?.parentUid;
          if (!parentUid) continue;
          const pNotifRef = db.collection('users').doc(parentUid).collection('notifications').doc();
          batch.set(pNotifRef, {
            id: pNotifRef.id,
            type: 'milestone_verified',
            title: 'New project milestone verified by coach',
            body: `${sub.projectTitle || 'PBL Project'} — ${sub.milestoneTitle || 'Deliverable'} approved.`,
            link: `#/parent/${encodeURIComponent(sub.studentId)}`,
            childUid: sub.studentId,
            createdAt: now,
            readAt: null
          });
        }
        await batch.commit();
      }
    }

    return res.json({ id: subSnap.id, ...sub, ...patch });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not evaluate submission.');
  }
});

export default router;
