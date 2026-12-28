/**
 * Request authentication and the safeguarding transcript.
 *
 * Every AI endpoint previously trusted a `userId` string in the request body.
 * That meant anyone could call the tutor as any child, and the audit trail
 * recorded whatever uid the caller chose. Requests now carry a Firebase ID
 * token, which is verified server-side.
 */

// firebase-admin v14's ESM default export carries only the app-level helpers -
// `admin.auth()` and `admin.firestore()` are undefined on it. The subpath
// entry points are the supported ESM surface.
import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { maybeActivateCoachProvisionedLearner } from './lib/learnerActivation.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let adminReady = false;

export function initAdmin() {
  if (adminReady) return true;

  if (getApps().length > 0) {
    adminReady = true;
    return true;
  }

  const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'demo-hearisland-local';
  const usingEmulators =
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST) ||
    process.env.FUNCTIONS_EMULATOR === 'true' ||
    projectId.startsWith('demo-');

  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    || path.join(__dirname, '..', 'scripts', 'firebase-admin-key.json');

  // Signed media URLs (learner, program and lesson media) need the bucket.
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET
    || (projectId.startsWith('demo-') ? `${projectId}.appspot.com` : `${projectId}.firebasestorage.app`);

  try {
    if (usingEmulators) {
      initializeApp({ projectId, storageBucket });
    } else if (fs.existsSync(keyPath)) {
      initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))), projectId, storageBucket });
    } else {
      // Works on Cloud Run / App Hosting, where credentials come from the
      // runtime service account rather than a key file.
      initializeApp({ credential: applicationDefault(), projectId, storageBucket });
    }

    // initializeApp succeeds even with unusable credentials, so prove the auth
    // service is actually reachable before claiming verification is enabled.
    getAuth();
    adminReady = true;
  } catch (err) {
    console.error('[Auth] Firebase Admin failed to initialise:', err.message);
    adminReady = false;
  }
  return adminReady;
}

/**
 * Express middleware. Rejects any request without a valid Firebase ID token and
 * puts the verified identity on req.user.
 *
 * In production an unverifiable request is always rejected. In development,
 * running without credentials is allowed but every request is loudly marked
 * unverified, so this cannot be mistaken for a working auth setup.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!adminReady) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(500).json({ error: 'Server authentication is not configured.' });
    }
    console.warn('[Auth] UNVERIFIED request - Firebase Admin is not configured (dev only).');
    req.user = { uid: 'dev-unverified', unverified: true };
    return next();
  }

  if (!token) {
    return res.status(401).json({ error: 'Sign-in required.' });
  }

  getAuth().verifyIdToken(token, true)
    .then(async (decoded) => {
      try {
        const db = getFirestore();
        const userSnap = await db.collection('users').doc(decoded.uid).get();
        let userData = userSnap.exists ? (userSnap.data() || {}) : {};
        if (userData.status === 'suspended' || decoded.disabled) {
          return res.status(401).json({ error: 'Your account has been suspended.', code: 'UNAUTHENTICATED' });
        }
        if (
          userSnap.exists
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
          }
        }
        if (userData.status === 'pending') {
          return res.status(403).json({ error: 'Your account access request is pending administrator approval.', code: 'ACCESS_PENDING' });
        }
        if (userData.status === 'rejected') {
          return res.status(403).json({ error: 'Your access request was rejected by platform administration.', code: 'ACCESS_REJECTED' });
        }
        if (!userSnap.exists) {
          return res.status(403).json({
            error: 'Your school account profile is missing. Ask your coach or school administrator to complete account setup.',
            code: 'FORBIDDEN',
            details: { reason: 'PROFILE_MISSING' }
          });
        }
        if (userData.status !== 'active') {
          return res.status(403).json({
            error: 'Your account status is incomplete. Ask your school administrator to activate your profile.',
            code: 'FORBIDDEN',
            details: { reason: 'PROFILE_INCOMPLETE' }
          });
        }
        const STAFF_ROLES = new Set(['coach', 'teacher', 'admin', 'supervisor']);
        const normalizeRoleFamily = (r) => {
          if (r === 'learner') return 'student';
          if (r === 'teacher' || r === 'coach') return 'coach';
          return r;
        };
        const resolveLiveScopeArray = (claimArr, docArr) => {
          if (!userSnap.exists || !Array.isArray(docArr)) return [];
          const live = docArr.filter((id) => typeof id === 'string' && id.trim() !== '');
          if (Array.isArray(claimArr)) {
            return live.filter((id) => claimArr.includes(id));
          }
          return live;
        };

        const hasLiveProfile = userSnap.exists;
        const isStaffClaim = STAFF_ROLES.has(decoded.role);
        const isStaffDoc = hasLiveProfile && STAFF_ROLES.has(userData.role);

        if (!hasLiveProfile && isStaffClaim) {
          return res.status(403).json({ error: 'Your staff profile is missing or revoked.', code: 'FORBIDDEN' });
        }
        if (hasLiveProfile && (isStaffClaim || isStaffDoc)) {
          if (userData.status !== 'active') {
            return res.status(403).json({ error: 'Your staff account is not active.', code: 'FORBIDDEN' });
          }
          if (!decoded.role || !userData.role
              || typeof decoded.role !== 'string' || typeof userData.role !== 'string'
              || normalizeRoleFamily(decoded.role) !== normalizeRoleFamily(userData.role)) {
            return res.status(403).json({ error: 'Your account permissions changed. Please sign in again.', code: 'FORBIDDEN' });
          }
        }

        const liveOrgId = hasLiveProfile && typeof userData.orgId === 'string' && userData.orgId.trim()
          ? userData.orgId.trim()
          : null;
        if (hasLiveProfile && decoded.orgId && liveOrgId && decoded.orgId !== liveOrgId) {
          return res.status(403).json({ error: 'Organization scope mismatch.', code: 'FORBIDDEN' });
        }

        req.user = {
          uid: decoded.uid,
          email: decoded.email,
          role: hasLiveProfile ? (decoded.role || userData.role || 'student') : (decoded.role || 'student'),
          orgId: liveOrgId,
          schoolIds: resolveLiveScopeArray(decoded.schoolIds, userData.schoolIds),
          classIds: resolveLiveScopeArray(decoded.classIds, userData.classIds),
          cohortIds: resolveLiveScopeArray(decoded.cohortIds, userData.cohortIds),
          hasLiveProfile,
          liveStatus: hasLiveProfile ? (userData.status || null) : null
        };
        return next();
      } catch {
        return res.status(503).json({ error: 'Authentication service unavailable. Please try again.', code: 'UNAVAILABLE' });
      }
    })
    .catch((err) => {
      if (err?.code === 'auth/id-token-revoked' || err?.code === 'auth/user-disabled') {
        return res.status(401).json({ error: 'Your session has been revoked. Please sign in again.', code: 'UNAUTHENTICATED' });
      }
      return res.status(401).json({ error: 'Your session has expired. Please sign in again.', code: 'UNAUTHENTICATED' });
    });
}

/**
 * Persist a child's exchange with the tutor so a coach can review it.
 *
 * Written with the Admin SDK: the matching rule makes this collection
 * client-unwritable, so a child cannot edit or delete their own transcript, and
 * only a coach who shares a class can read it.
 *
 * Never throws - a logging failure must not cost the student their answer.
 */
export async function logConversation({ uid, prompt, reply, blocked, blockReason, endpoint, ageBand }) {
  if (!adminReady || !uid || uid === 'dev-unverified') return;
  try {
    await getFirestore()
      .collection('users').doc(uid)
      .collection('aiConversations')
      .add({
        endpoint,
        ageBand,
        prompt: String(prompt ?? '').slice(0, 2000),
        reply: String(reply ?? '').slice(0, 4000),
        blocked: !!blocked,
        blockReason: blockReason || null,
        createdAt: FieldValue.serverTimestamp()
      });
  } catch (err) {
    console.warn('[Safeguarding] Could not record conversation:', err.message);
  }
}

/** Flag a blocked exchange for review, separately from the transcript. */
export async function flagForReview({ uid, reason, prompt, endpoint }) {
  if (!adminReady || !uid || uid === 'dev-unverified') return;
  try {
    await getFirestore().collection('auditLogs').add({
      eventType: 'AI_RESPONSE_BLOCKED',
      actorId: uid,
      details: { reason, endpoint, prompt: String(prompt ?? '').slice(0, 500) },
      timestamp: FieldValue.serverTimestamp()
    });
  } catch (err) {
    console.warn('[Safeguarding] Could not flag for review:', err.message);
  }
}
