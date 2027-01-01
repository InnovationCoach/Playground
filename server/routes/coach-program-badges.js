/**
 * Server-authoritative coach program badge awards API.
 *
 * Route (mounted under /api/coach/learners behind requireClaims):
 *   POST /:uid/programs/:programId/badges/:badgeId
 *
 * Body: { "action": "award" | "remove" }
 *
 * Stores awards in users/{uid}/programBadges/{programId} with no PII
 * (no learner name, coach name, email, or free-text note).
 * Never writes to programProgress, submissions, studentProfiles, or Mastery.
 */

import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { sendError } from '../lib/errors.js';
import { buildAuditLogEntry } from '../lib/audit.js';
import { canStaffAccessLearnerLive, nonEmptyIdList } from '../lib/staffAccess.js';
import { isKnownBadgeProgram, isCoachAwardableBadge } from '../lib/programBadgesCatalog.js';

const router = Router();

router.post('/:uid/programs/:programId/badges/:badgeId', async (req, res) => {
  if (!req.caller?.uid) {
    return sendError(res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
  }

  const { uid, programId, badgeId } = req.params;
  const action = (req.body && typeof req.body === 'object' && !Array.isArray(req.body))
    ? req.body.action
    : undefined;

  const db = getFirestore();
  const callerRef = db.collection('users').doc(req.caller.uid);
  const learnerRef = db.collection('users').doc(uid);
  const knownProgram = isKnownBadgeProgram(programId);
  const badgeRef = knownProgram
    ? db.collection('users').doc(uid).collection('programBadges').doc(programId)
    : null;

  try {
    const txResult = await db.runTransaction(async (tx) => {
      const snaps = await Promise.all(
        badgeRef
          ? [tx.get(callerRef), tx.get(learnerRef), tx.get(badgeRef)]
          : [tx.get(callerRef), tx.get(learnerRef)]
      );
      const [callerSnap, learnerSnap, badgeSnap] = snaps;

      const callerDoc = callerSnap.exists ? (callerSnap.data() || {}) : null;
      const learnerDoc = learnerSnap.exists ? (learnerSnap.data() || {}) : null;
      const allowed = canStaffAccessLearnerLive(
        callerDoc,
        req.caller.signedClaims || req.caller,
        learnerDoc,
        '',
        { requireEvaluator: true }
      );
      if (!allowed) {
        throw Object.assign(
          new Error('This learner is outside your assigned school/class scope.'),
          { status: 403, code: 'FORBIDDEN' }
        );
      }

      if (action !== 'award' && action !== 'remove') {
        throw Object.assign(
          new Error('Action must be "award" or "remove".'),
          { status: 400, code: 'VALIDATION', field: 'action' }
        );
      }

      if (!knownProgram) {
        throw Object.assign(
          new Error('Program not found for coach badges.'),
          { status: 404, code: 'NOT_FOUND', field: 'programId' }
        );
      }

      if (!isCoachAwardableBadge(programId, badgeId)) {
        throw Object.assign(
          new Error('Badge not found or not coach-awardable for this program.'),
          { status: 404, code: 'NOT_FOUND', field: 'badgeId' }
        );
      }

      const existingData = badgeSnap?.exists ? (badgeSnap.data() || {}) : null;
      const rawAwards = existingData?.awards;
      const existingAwards = (rawAwards && typeof rawAwards === 'object' && !Array.isArray(rawAwards))
        ? { ...rawAwards }
        : {};
      const hasBadge = Object.prototype.hasOwnProperty.call(existingAwards, badgeId);

      if (action === 'award' && hasBadge) {
        return { programId, awards: existingAwards };
      }

      if (action === 'remove' && !hasBadge) {
        return { programId, awards: existingAwards };
      }

      const nowIso = new Date().toISOString();
      const nextAwards = { ...existingAwards };
      if (action === 'award') {
        nextAwards[badgeId] = {
          awardedBy: req.caller.uid,
          awardedAt: nowIso
        };
      } else {
        delete nextAwards[badgeId];
      }

      // Write full document without merge so removed keys are genuinely deleted
      // and no unexpected fields can persist.
      tx.set(badgeRef, {
        programId,
        awards: nextAwards,
        updatedAt: nowIso
      });

      const callerSchools = nonEmptyIdList(callerDoc.schoolIds);
      const learnerSchoolSet = new Set(nonEmptyIdList(learnerDoc.schoolIds));
      const sharedSchoolId = callerSchools.find((id) => learnerSchoolSet.has(id)) || null;

      const auditAction = action === 'award' ? 'PROGRAM_BADGE_AWARDED' : 'PROGRAM_BADGE_REMOVED';
      const summary = action === 'award'
        ? `Awarded badge ${badgeId} for program ${programId}`
        : `Removed badge ${badgeId} for program ${programId}`;

      const { logRef, entry } = buildAuditLogEntry(db, {
        caller: {
          uid: req.caller.uid,
          orgId: callerDoc.orgId,
          displayName: callerDoc.displayName || req.caller.displayName || null,
          email: req.caller.email || null,
          publicId: callerDoc.publicId || req.caller.publicId || null
        },
        subjectUid: uid,
        action: auditAction,
        summary,
        details: { programId, badgeId, action },
        schoolId: sharedSchoolId
      });
      tx.set(logRef, entry);

      return { programId, awards: nextAwards };
    });

    return res.set('Cache-Control', 'no-store').json(txResult);
  } catch (err) {
    return sendError(
      res,
      err.status || 500,
      err.code || 'INTERNAL',
      err.message || 'Could not update program badge.',
      err.field || null
    );
  }
});

export default router;
