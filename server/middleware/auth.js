import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initAdmin } from '../auth.js';
import { sendError } from '../lib/errors.js';
import { microsoftSessionAllowed } from '../lib/microsoft-sso-auth.js';
import { maybeActivateCoachProvisionedLearner } from '../lib/learnerActivation.js';

/**
 * Express middleware for Admin, Parent, and Session endpoints.
 * Enforces checkRevoked = true on verifyIdToken and attaches custom claims to req.caller.
 */
export async function requireClaims(req, res, next) {
  const adminReady = initAdmin();
  if (!adminReady) {
    return sendError(res, 500, 'INTERNAL', 'Server authentication is not configured.');
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (req.query?.token || null);

  if (!token) {
    return sendError(res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
  }

  try {
    // verifyIdToken(token, checkRevoked = true)
    const decoded = await getAuth().verifyIdToken(token, true);

    // Fetch user profile document for mirror check & full details if needed
    const db = getFirestore();
    const userDocSnap = await db.collection('users').doc(decoded.uid).get();
    let userData = userDocSnap.exists ? userDocSnap.data() : {};

    req.callerUserData = userData;

    // Immediate refusal for suspended accounts
    if (userData.status === 'suspended' || decoded.disabled) {
      return sendError(res, 401, 'UNAUTHENTICATED', 'Your account has been suspended.');
    }

    // Activate coach-provisioned learners on first password sign-in only when
    // backed by server-only onboardingApproval and active school/class.
    if (
      userDocSnap.exists
      && userData.status === 'pending'
      && userData.role === 'student'
      && decoded.firebase?.sign_in_provider === 'password'
    ) {
      const activation = await maybeActivateCoachProvisionedLearner(db, getAuth(), {
        uid: decoded.uid,
        decoded,
        userData
      });
      if (activation.activated) {
        userData = activation.userData;
        req.callerUserData = userData;
      }
    }

    // Block pending or rejected accounts from all endpoints except access-request and session status
    const allowedPendingPaths = ['/auth/access-request', '/auth/access-request/me', '/me'];
    const currentPath = req.path || '';
    if (userData.status === 'pending' && !allowedPendingPaths.includes(currentPath)) {
      return sendError(res, 403, 'ACCESS_PENDING', 'Your account access request is pending administrator approval.');
    }
    if (userData.status === 'rejected' && !['/auth/access-request/me', '/me'].includes(currentPath)) {
      return sendError(res, 403, 'ACCESS_REJECTED', 'Your access request was rejected by platform administration.');
    }

    // A Microsoft-signed session counts only once the profile is approved and carries a
    // server-verified Microsoft identity. A first-time sign-in, or a provider link that was never
    // finalized, reaches the access-request endpoints and nothing else.
    if (decoded.firebase?.sign_in_provider === 'microsoft.com' && !microsoftSessionAllowed(userData)
        && !allowedPendingPaths.includes(currentPath)) {
      return sendError(res, 403, 'ACCESS_PENDING', 'Your Microsoft account is not approved for Spark yet.');
    }

    // Fail closed on missing profile or incomplete account status outside status/onboarding routes.
    if (!allowedPendingPaths.includes(currentPath)) {
      if (!userDocSnap.exists) {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'Your school account profile is missing. Ask your coach or school administrator to complete account setup.',
          null,
          { reason: 'PROFILE_MISSING' }
        );
      }
      if (userData.status !== 'active') {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'Your account status is incomplete. Ask your school administrator to activate your profile.',
          null,
          { reason: 'PROFILE_INCOMPLETE' }
        );
      }
    }

    const STAFF_ROLES = new Set(['coach', 'teacher', 'admin', 'supervisor']);
    const normalizeRoleFamily = (r) => {
      if (r === 'learner') return 'student';
      if (r === 'teacher' || r === 'coach') return 'coach';
      return r;
    };
    const resolveLiveScopeArray = (claimArr, docArr) => {
      if (!userDocSnap.exists || !Array.isArray(docArr)) return [];
      const live = docArr.filter((id) => typeof id === 'string' && id.trim() !== '');
      if (Array.isArray(claimArr)) {
        return live.filter((id) => claimArr.includes(id));
      }
      return live;
    };

    const hasLiveProfile = userDocSnap.exists;
    const isStaffClaim = STAFF_ROLES.has(decoded.role);
    const isStaffDoc = hasLiveProfile && STAFF_ROLES.has(userData.role);

    if (!hasLiveProfile && isStaffClaim) {
      return sendError(res, 403, 'FORBIDDEN', 'Your staff profile is missing or revoked.');
    }

    if (hasLiveProfile && (isStaffClaim || isStaffDoc)) {
      if (userData.status !== 'active') {
        return sendError(res, 403, 'FORBIDDEN', 'Your staff account is not active.');
      }
      if (!decoded.role || !userData.role
          || typeof decoded.role !== 'string' || typeof userData.role !== 'string'
          || normalizeRoleFamily(decoded.role) !== normalizeRoleFamily(userData.role)) {
        return sendError(res, 403, 'FORBIDDEN', 'Your account permissions changed. Please sign in again.');
      }
    }

    const liveOrgId = hasLiveProfile && typeof userData.orgId === 'string' && userData.orgId.trim()
      ? userData.orgId.trim()
      : null;

    if (hasLiveProfile && decoded.orgId && liveOrgId && decoded.orgId !== liveOrgId) {
      return sendError(res, 403, 'FORBIDDEN', 'Organization scope mismatch.');
    }

    const role = hasLiveProfile
      ? (decoded.role || userData.role || 'student')
      : (decoded.role || 'student');
    const orgId = liveOrgId;
    const schoolIds = resolveLiveScopeArray(decoded.schoolIds, userData.schoolIds);
    const classIds = resolveLiveScopeArray(decoded.classIds, userData.classIds);
    const cohortIds = resolveLiveScopeArray(decoded.cohortIds, userData.cohortIds);
    const displayName = userData.displayName || decoded.name || decoded.email || decoded.uid;
    const publicId = userData.publicId || null;

    req.caller = {
      signedClaims: decoded,
      uid: decoded.uid,
      email: decoded.email,
      role,
      orgId,
      schoolIds,
      classIds,
      cohortIds,
      hasLiveProfile,
      liveStatus: hasLiveProfile ? (userData.status || null) : null,
      displayName,
      name: displayName,
      publicId
    };

    next();
  } catch (err) {
    console.error('[requireClaims Auth Error]:', err.message, err.code);
    if (err.code === 'auth/id-token-revoked' || err.code === 'auth/user-disabled') {
      return sendError(res, 401, 'UNAUTHENTICATED', 'Your session has been revoked.');
    }
    return sendError(res, 401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
  }
}
