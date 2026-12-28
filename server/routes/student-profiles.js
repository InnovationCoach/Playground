/**
 * Real Firestore-backed Student Profiles & Parent/Learner Notifications API.
 * Replaces the in-memory mock in src/features/studentProfile/studentProfileService.js
 * and enforces docs/parent-engagement-contract.md (v2, §2 and §3).
 *
 * Endpoints:
 * - GET   /api/student-profiles/:learnerUid        (student self, active linked parent, coach, admin)
 * - GET   /api/student-profiles/:learnerUid/edit   (coach or admin)
 * - PATCH /api/student-profiles/:learnerUid        (coach or admin; notifies linked parents without leaking values)
 * - GET   /api/notifications                       (signed-in user's own notifications)
 * - POST  /api/notifications/:id/read              (mark single notification read)
 * - POST  /api/notifications/read-all              (mark all notifications read)
 */

import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { requireClaims } from '../middleware/auth.js';
import { sendError } from '../lib/errors.js';

const router = Router();

export const PROFILE_LIMITS = Object.freeze({
  schoolStudentId: 32,
  progressNote: 200,
  gradeSubject: 60,
  gradeText: 10,
  gradeComment: 240,
  schoolSummary: 500,
  gradesMax: 40
});

const COHORT_LABELS = Object.freeze({
  primary: 'Primary (ages 6–11)',
  'lower-secondary': 'Lower Secondary (ages 12–14)',
  'higher-secondary': 'Higher Secondary (ages 15–18)',
  'cohort-wls': 'Lower Secondary (WLS)',
  'cohort-whs': 'Higher Secondary (WHS)'
});

const isStaffRole = (role) => ['coach', 'teacher', 'admin', 'supervisor'].includes(role);
const str = (v) => String(v ?? '').trim();

function validationErr(message, field = null) {
  return { status: 400, code: 'VALIDATION', message, field };
}

function checkText(value, field, max, { required = false } = {}) {
  const s = str(value);
  if (required && !s) throw validationErr(`${field} is required.`, field);
  if (s.length > max) throw validationErr(`${field} is over ${max} characters.`, field);
  return s;
}

export function validateTeamsUrl(raw) {
  const s = str(raw);
  if (!s) return null;
  let url;
  try {
    url = new URL(s);
  } catch {
    throw validationErr('Teams link must be a full web address.', 'teamsUrl');
  }
  const onTeams = url.hostname === 'teams.microsoft.com' || url.hostname.endsWith('.teams.microsoft.com');
  if (url.protocol !== 'https:' || !onTeams) {
    throw validationErr('Teams link must be an https link to teams.microsoft.com.', 'teamsUrl');
  }
  return s;
}

function ageFromDob(dob, now = new Date()) {
  if (!dob || typeof dob !== 'string') return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

async function getActiveParentUids(db, learnerUid) {
  const snap = await db.collection('parentLinks')
    .where('studentUid', '==', learnerUid)
    .where('status', '==', 'active')
    .get();
  return snap.docs.map((d) => d.data()?.parentUid).filter(Boolean);
}

function nonEmptyString(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function nonEmptyIdList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim());
}

function sameOrgAndSchool(caller, learner) {
  const callerOrg = nonEmptyString(caller?.orgId);
  const learnerOrg = nonEmptyString(learner?.orgId);
  if (!callerOrg || !learnerOrg || callerOrg !== learnerOrg) return false;
  const callerSchools = nonEmptyIdList(caller?.schoolIds);
  const learnerSchools = nonEmptyIdList(learner?.schoolIds);
  if (callerSchools.length === 0 || learnerSchools.length === 0) return false;
  return learnerSchools.some((id) => callerSchools.includes(id));
}

async function canReadLearnerProfile(db, caller, learnerUid) {
  if (caller.uid === learnerUid) return true;
  if (caller.role === 'admin' || caller.role === 'supervisor') {
    if (caller.hasLiveProfile !== true || caller.liveStatus !== 'active') return false;
    const userSnap = await db.collection('users').doc(learnerUid).get();
    if (!userSnap.exists) return false;
    const learner = userSnap.data() || {};
    if (!['student', 'learner'].includes(learner.role) || learner.status === 'suspended') return false;
    return sameOrgAndSchool(caller, learner);
  }
  if (caller.role === 'coach' || caller.role === 'teacher') {
    if (caller.hasLiveProfile !== true || caller.liveStatus !== 'active') return false;
    const userSnap = await db.collection('users').doc(learnerUid).get();
    if (!userSnap.exists) return false;
    const learner = userSnap.data() || {};
    if (!['student', 'learner'].includes(learner.role) || learner.status === 'suspended') return false;
    if (!sameOrgAndSchool(caller, learner)) return false;
    const callerClasses = nonEmptyIdList(caller.classIds);
    const learnerClasses = nonEmptyIdList(learner.classIds);
    const sharesClass = callerClasses.length > 0 && learnerClasses.length > 0
      && learnerClasses.some((id) => callerClasses.includes(id));
    const callerCohorts = nonEmptyIdList(caller.cohortIds);
    const learnerCohorts = nonEmptyIdList(learner.cohortIds);
    const learnerCohortId = nonEmptyString(learner.cohortId);
    const sharesCohort = callerCohorts.length > 0 && Boolean(
      (learnerCohortId && callerCohorts.includes(learnerCohortId))
      || (learnerCohorts.length > 0 && learnerCohorts.some((id) => callerCohorts.includes(id)))
    );
    return sharesClass || sharesCohort;
  }
  if (caller.role === 'parent') {
    const links = await db.collection('parentLinks')
      .where('parentUid', '==', caller.uid)
      .where('studentUid', '==', learnerUid)
      .where('status', '==', 'active')
      .limit(1)
      .get();
    return !links.empty;
  }
  return false;
}

function canEditLearnerProfileRole(role) {
  return role === 'coach' || role === 'teacher' || role === 'admin';
}

function buildProfileRecord(learnerUid, userData = {}, profileData = {}) {
  const cohortKey = profileData.cohort || userData.cohortId || userData.ageBand || 'lower-secondary';
  const mentorName = profileData.mentor?.name || userData.mentorName || 'WeLearn Academic Coach';
  const mentorUid = profileData.mentor?.uid || userData.mentorUid || null;
  const teamsUrl = profileData.mentor?.teamsUrl || null;

  return {
    learnerUid,
    givenName: userData.displayName || profileData.givenName || 'Learner',
    schoolStudentId: profileData.schoolStudentId || userData.publicId || `WL-${String(learnerUid).slice(-6).toUpperCase()}`,
    dateOfBirth: profileData.dateOfBirth || userData.dateOfBirth || null,
    cohort: cohortKey,
    mentor: { uid: mentorUid, name: mentorName, teamsUrl },
    academicProgress: profileData.academicProgress || null,
    grades: Array.isArray(profileData.grades) ? profileData.grades : [],
    gpa: profileData.gpa || null,
    schoolSummary: profileData.schoolSummary || null,
    badges: Array.isArray(profileData.badges) ? profileData.badges : (Array.isArray(userData.badges) ? userData.badges : []),
    updatedAt: profileData.updatedAt || userData.updatedAt || Date.now()
  };
}

function toParentSafeView(rec) {
  return {
    schoolStudentId: rec.schoolStudentId,
    age: ageFromDob(rec.dateOfBirth),
    cohort: COHORT_LABELS[rec.cohort] || rec.cohort,
    mentor: {
      name: rec.mentor?.name || 'WeLearn Academic Coach',
      teamsUrl: rec.mentor?.teamsUrl || null
    },
    academicProgress: rec.academicProgress
      ? {
          percent: rec.academicProgress.percent,
          note: rec.academicProgress.note ?? null,
          setAt: rec.academicProgress.setAt ?? null
        }
      : null,
    grades: (rec.grades || []).map(({ subject, term, grade, comment }) => ({
      subject,
      term,
      grade,
      comment: comment || null
    })),
    gpa: rec.gpa ? { value: rec.gpa.value, scale: rec.gpa.scale, term: rec.gpa.term } : null,
    badges: rec.badges || [],
    schoolSummary: rec.schoolSummary ? { text: rec.schoolSummary.text, updatedAt: rec.schoolSummary.updatedAt } : null
  };
}

router.get('/student-profiles/:learnerUid', requireClaims, async (req, res) => {
  try {
    const db = getFirestore();
    const { learnerUid } = req.params;
    const allowed = await canReadLearnerProfile(db, req.caller, learnerUid);
    if (!allowed) {
      return sendError(res, 404, 'NOT_FOUND', 'No profile found.');
    }

    const [userSnap, profileSnap] = await Promise.all([
      db.collection('users').doc(learnerUid).get(),
      db.collection('studentProfiles').doc(learnerUid).get()
    ]);
    if (!userSnap.exists && !profileSnap.exists) {
      return sendError(res, 404, 'NOT_FOUND', 'No profile found.');
    }

    const rec = buildProfileRecord(learnerUid, userSnap.data() || {}, profileSnap.data() || {});
    return res.json(toParentSafeView(rec));
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not load student profile.');
  }
});

router.get('/student-profiles/:learnerUid/edit', requireClaims, async (req, res) => {
  try {
    if (!canEditLearnerProfileRole(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only coaches and administrators can edit profiles.');
    }
    const db = getFirestore();
    const { learnerUid } = req.params;
    const allowed = await canReadLearnerProfile(db, req.caller, learnerUid);
    if (!allowed) {
      return sendError(res, 404, 'NOT_FOUND', 'No profile found.');
    }

    const [userSnap, profileSnap, parentUids] = await Promise.all([
      db.collection('users').doc(learnerUid).get(),
      db.collection('studentProfiles').doc(learnerUid).get(),
      getActiveParentUids(db, learnerUid)
    ]);
    if (!userSnap.exists && !profileSnap.exists) {
      return sendError(res, 404, 'NOT_FOUND', 'No profile found.');
    }

    const rec = buildProfileRecord(learnerUid, userSnap.data() || {}, profileSnap.data() || {});
    return res.json({ ...rec, parentUids });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not load profile editor.');
  }
});

router.patch('/student-profiles/:learnerUid', requireClaims, async (req, res) => {
  try {
    if (!canEditLearnerProfileRole(req.caller.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Only coaches and administrators can edit profiles.');
    }
    const db = getFirestore();
    const { learnerUid } = req.params;
    const allowed = await canReadLearnerProfile(db, req.caller, learnerUid);
    if (!allowed) {
      return sendError(res, 404, 'NOT_FOUND', 'No profile found.');
    }

    const patch = req.body || {};
    const now = Date.now();
    const actorUid = req.caller.uid;
    const [userSnap, profileSnap] = await Promise.all([
      db.collection('users').doc(learnerUid).get(),
      db.collection('studentProfiles').doc(learnerUid).get()
    ]);
    const current = buildProfileRecord(learnerUid, userSnap.data() || {}, profileSnap.data() || {});
    const next = { ...current };
    const changed = [];

    if (patch.academicProgress) {
      const pct = patch.academicProgress.percent;
      if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
        throw validationErr('Progress must be a whole number from 0 to 100.', 'percent');
      }
      const note = checkText(patch.academicProgress.note, 'Progress note', PROFILE_LIMITS.progressNote) || null;
      next.academicProgress = { percent: pct, ...(note ? { note } : {}), setBy: actorUid, setAt: now };
      changed.push('academic progress');
    }

    if (patch.grades) {
      if (!Array.isArray(patch.grades) || patch.grades.length > PROFILE_LIMITS.gradesMax) {
        throw validationErr(`Up to ${PROFILE_LIMITS.gradesMax} grades.`, 'grades');
      }
      next.grades = patch.grades.map((g) => ({
        id: str(g.id) || `g-${now}-${Math.random().toString(36).slice(2, 7)}`,
        subject: checkText(g.subject, 'Subject', PROFILE_LIMITS.gradeSubject, { required: true }),
        term: checkText(g.term, 'Term', 40, { required: true }),
        grade: checkText(g.grade, 'Grade', PROFILE_LIMITS.gradeText, { required: true }),
        ...(checkText(g.comment, 'Comment', PROFILE_LIMITS.gradeComment)
          ? { comment: checkText(g.comment, 'Comment', PROFILE_LIMITS.gradeComment) }
          : {}),
        enteredBy: actorUid,
        enteredAt: now
      }));
      changed.push('grades');
    }

    if (patch.gpa !== undefined) {
      if (patch.gpa === null) {
        next.gpa = null;
      } else {
        const value = Number(patch.gpa.value);
        if (!Number.isFinite(value) || value < 0 || value > 4.0) {
          throw validationErr('GPA must be between 0.0 and 4.0.', 'gpa');
        }
        next.gpa = {
          value: Math.round(value * 100) / 100,
          scale: 4.0,
          term: checkText(patch.gpa.term, 'GPA term', 40, { required: true }),
          enteredBy: actorUid,
          enteredAt: now
        };
      }
      changed.push('GPA');
    }

    if (patch.schoolSummary !== undefined) {
      const text = checkText(patch.schoolSummary, 'School summary', PROFILE_LIMITS.schoolSummary);
      next.schoolSummary = text ? { text, updatedBy: actorUid, updatedAt: now } : null;
      changed.push('school summary');
    }

    if (patch.teamsUrl !== undefined) {
      next.mentor = {
        ...next.mentor,
        uid: next.mentor?.uid || actorUid,
        name: next.mentor?.name || req.caller.displayName || 'WeLearn Academic Coach',
        teamsUrl: validateTeamsUrl(patch.teamsUrl)
      };
      changed.push('Teams link');
    }

    next.updatedAt = now;

    await db.collection('studentProfiles').doc(learnerUid).set(next, { merge: true });

    // Notify active linked parents without exposing sensitive grade/summary values in notification text
    if (changed.length > 0) {
      const parentUids = await getActiveParentUids(db, learnerUid);
      const batch = db.batch();
      for (const parentUid of parentUids) {
        const notifRef = db.collection('users').doc(parentUid).collection('notifications').doc();
        batch.set(notifRef, {
          id: notifRef.id,
          type: 'profile_updated',
          title: 'Your child’s profile was updated',
          body: `${changed.join(', ')} updated`,
          link: `#/parent/${encodeURIComponent(learnerUid)}`,
          childUid: learnerUid,
          createdAt: now,
          readAt: null
        });
      }
      if (parentUids.length > 0) {
        await batch.commit();
      }
    }

    return res.json(next);
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not update student profile.', err.field || null);
  }
});

router.get('/notifications', requireClaims, async (req, res) => {
  try {
    const db = getFirestore();
    const limit = Math.max(1, Math.min(50, Number(req.query?.limit) || 20));
    const snap = await db.collection('users').doc(req.caller.uid).collection('notifications')
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const unreadCount = items.filter((n) => !n.readAt).length;
    return res.json({ items, unreadCount });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not load notifications.');
  }
});

router.post('/notifications/:id/read', requireClaims, async (req, res) => {
  try {
    const db = getFirestore();
    const ref = db.collection('users').doc(req.caller.uid).collection('notifications').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return sendError(res, 404, 'NOT_FOUND', 'Notification not found.');
    }
    const readAt = Date.now();
    await ref.update({ readAt });
    return res.json({ ok: true, id: req.params.id, readAt });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not mark notification read.');
  }
});

router.post('/notifications/read-all', requireClaims, async (req, res) => {
  try {
    const db = getFirestore();
    const colRef = db.collection('users').doc(req.caller.uid).collection('notifications');
    const snap = await colRef.where('readAt', '==', null).limit(100).get();
    const now = Date.now();
    if (!snap.empty) {
      const batch = db.batch();
      snap.docs.forEach((d) => batch.update(d.ref, { readAt: now }));
      await batch.commit();
    }
    return res.json({ ok: true, markedCount: snap.size, readAt: now });
  } catch (err) {
    return sendError(res, err.status || 500, err.code || 'INTERNAL', err.message || 'Could not mark notifications read.');
  }
});

export default router;
