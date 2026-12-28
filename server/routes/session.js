import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { requireClaims } from '../middleware/auth.js';
import { resolveUserLayoutSelection } from '../lib/layoutSelection.js';

const router = Router();

router.get('/me', requireClaims, async (req, res) => {
  const db = getFirestore();
  // Use profile data already retrieved in requireClaims to prevent redundant roundtrips
  let userData = req.callerUserData;
  if (!userData || Object.keys(userData).length === 0) {
    try {
      const userDocSnap = await db.collection('users').doc(req.caller.uid).get();
      userData = userDocSnap.exists ? userDocSnap.data() : {};
    } catch {
      userData = {};
    }
  }

  const layoutSelection = await resolveUserLayoutSelection(db, {
    uid: req.caller.uid,
    role: req.caller.role,
    signedClaims: req.caller.signedClaims,
    userData
  });

  const hasProfile = Boolean(req.caller.hasLiveProfile);
  const status = hasProfile && typeof userData.status === 'string' && userData.status.trim()
    ? userData.status.trim()
    : 'missing';
  const schoolIds = Array.isArray(req.caller.schoolIds) ? req.caller.schoolIds : [];
  const classIds = Array.isArray(req.caller.classIds) ? req.caller.classIds : [];
  const cohortIds = Array.isArray(req.caller.cohortIds) ? req.caller.cohortIds : [];
  const missingScope = [];
  if (!hasProfile) {
    missingScope.push('profile');
  } else {
    if (status !== 'active') missingScope.push('status');
    if (!req.caller.orgId) missingScope.push('orgId');
    if (['coach', 'teacher', 'admin', 'supervisor', 'student', 'learner'].includes(req.caller.role) && schoolIds.length === 0) {
      missingScope.push('schoolIds');
    }
    if (['coach', 'teacher'].includes(req.caller.role) && classIds.length === 0 && cohortIds.length === 0) {
      missingScope.push('classIds');
    }
  }

  return res.set('Cache-Control', 'no-store').json({
    uid: req.caller.uid,
    publicId: userData.publicId || req.caller.publicId || null,
    role: req.caller.role,
    orgId: req.caller.orgId || null,
    schoolIds,
    classIds,
    hasProfile,
    status,
    missingScope,
    displayName: userData.displayName || req.caller.displayName,
    email: userData.email || req.caller.email || null,
    locale: userData.locale || 'en',
    layoutSelection
  });
});

export default router;
