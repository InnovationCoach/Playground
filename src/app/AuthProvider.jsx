import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { subscribeToAuth, getUserProfile, logoutUser, isMicrosoftOnlyUser } from '../auth.js';
import { auth, db, doc, onSnapshot, getDevStoredUser, resetFirestoreCache } from '../firebase.js';
import { startTimeTracking, stopTimeTracking } from '../utils/timeTracker.js';
import { purgeUnscopedUserData, purgeUserDataFor } from '../utils/deviceData.js';
import { schoolRequest } from '../services/api/apiClient.js';
import {
  getSessionEpoch,
  bumpSessionEpoch,
  unsubscribeAllListeners,
  onSessionEvent,
  broadcastSessionEvent,
  onRevocationSignal,
  isScopeReduced,
  clearSensitiveRouteHistory,
  canResetFirestoreSdkCache
} from '../services/sessionGuard.js';
import { resolveRole } from './roles.js';
import { useLocale } from './i18n/LocaleProvider.jsx';

const AuthContext = createContext(null);

function clearImperativeOverlays() {
  document.getElementById('goal-setting-modal')?.remove();
}

function buildMissingScope(profile, role, orgId, schoolIds, classIds) {
  const missing = [];
  if (!profile || profile._missingProfile) {
    missing.push('profile');
    return missing;
  }
  if (profile.status !== 'active') missing.push('status');
  if (!orgId) missing.push('orgId');
  if (['student', 'learner', 'coach', 'teacher', 'admin', 'supervisor'].includes(role) && (!Array.isArray(schoolIds) || schoolIds.length === 0)) {
    missing.push('schoolIds');
  }
  if (['coach', 'teacher'].includes(role) && (!Array.isArray(classIds) || classIds.length === 0) && (!Array.isArray(profile.cohortIds) || profile.cohortIds.length === 0)) {
    // Coaches without assigned classes are still allowed into unassigned state in CoachWorkspace,
    // so we do not block them here from reaching their empty state recovery card.
  }
  return missing;
}

function recoveryFor(code, missingScope = [], detail = '') {
  switch (code) {
    case 'PROFILE_MISSING':
      return {
        code,
        title: 'Account setup is incomplete',
        message: 'Your school profile record is missing. Ask your coach or school administrator to complete account setup, then try again.',
        missingScope: missingScope.length ? missingScope : ['profile']
      };
    case 'ACCESS_PENDING':
      return {
        code,
        title: 'Account awaiting activation',
        message: detail || 'Your account is pending activation or administrator approval. If you were invited by a coach, finish setting your password using your setup link, then try again.',
        missingScope: ['status']
      };
    case 'ACCESS_REJECTED':
      return {
        code,
        title: 'Account access unavailable',
        message: 'Your access request was declined by school administration. Contact your school administrator if you believe this is a mistake.',
        missingScope: ['status']
      };
    case 'SCOPE_INCOMPLETE':
      return {
        code,
        title: 'School assignment incomplete',
        message: 'Your account is missing required school details. Ask your coach or school administrator to finish assigning your account, then try again.',
        missingScope
      };
    case 'ROLE_CHANGED':
      return {
        code,
        title: 'Permissions changed',
        message: 'Your account permissions changed. Please sign in again to refresh your access.',
        missingScope: []
      };
    case 'ACCESS_REVOKED':
    default:
      return {
        code: code || 'ACCESS_REVOKED',
        title: 'Access could not be verified',
        message: detail || 'Your access changed or could not be verified. Sign in again or contact your school administrator.',
        missingScope
      };
  }
}

export function AuthProvider({ children, onThemeLoaded }) {
  const { setLocale } = useLocale();
  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'signed-out' | 'ready' | 'access-pending' | 'access-blocked'
    user: null,
    profile: null,
    role: null,
    classIds: [],
    orgId: null,
    error: null,
    recovery: null,
    isOffline: typeof navigator !== 'undefined' && navigator.onLine === false,
    sessionEpoch: getSessionEpoch(),
    themePreference: 'light'
  });

  // Every observer event starts a new generation; an async step continues only while its
  // generation is current, so a slow callback for one account can never touch the next.
  const generation = useRef(0);
  // Identity (uid) changes only on sign-in, sign-out or switching account; profile refreshes check it.
  const identity = useRef({ uid: null, ready: false, profile: null, seq: 0 });
  const profileWatchUnsub = useRef(null);
  const watchSeq = useRef(0);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    let unmounted = false;
    purgeUnscopedUserData();
    const live = (gen) => !unmounted && gen === generation.current;

    const detachProfileWatch = () => {
      try { profileWatchUnsub.current?.(); } catch { /* ignore */ }
      profileWatchUnsub.current = null;
    };

    const revokeSessionViews = (prevUid, reason, { clearHistory = true } = {}) => {
      detachProfileWatch();
      if (identity.current.ready || ['signed-out', 'sign-out', 'suspended'].includes(reason)) {
        stopTimeTracking();
      }
      clearImperativeOverlays();
      unsubscribeAllListeners();
      const nextEpoch = bumpSessionEpoch(reason);
      if (typeof window !== 'undefined') window.currentUserRole = null;
      purgeUserDataFor(prevUid || null);
      if (clearHistory) clearSensitiveRouteHistory();
      return nextEpoch;
    };

    const claimsOf = async (user, forceRefresh = false) => {
      try { return (await user.getIdTokenResult(forceRefresh))?.claims || {}; } catch { return {}; }
    };
    const scopeOf = (claims, profile) => ({
      role: resolveRole(claims, profile),
      classIds: (Array.isArray(claims.classIds) && claims.classIds.length > 0) ? claims.classIds : (Array.isArray(profile?.classIds) ? profile.classIds : []),
      schoolIds: (Array.isArray(claims.schoolIds) && claims.schoolIds.length > 0) ? claims.schoolIds : (Array.isArray(profile?.schoolIds) ? profile.schoolIds : []),
      orgId: typeof claims.orgId === 'string' && claims.orgId ? claims.orgId : null
    });

    const attachProfileWatch = (user, baselineScope) => {
      detachProfileWatch();
      if (!db || typeof db.collection !== 'function' || !user?.uid) return;
      const myWatch = ++watchSeq.current;
      const isCurrentWatch = () => !unmounted && watchSeq.current === myWatch && identity.current.uid === user.uid;
      try {
        const ref = doc(db, 'users', user.uid);
        profileWatchUnsub.current = onSnapshot(
          ref,
          async (snap) => {
            if (!isCurrentWatch()) return;
            const exists = typeof snap?.exists === 'function' ? snap.exists() : Boolean(snap?.exists);
            if (!exists) {
              const epoch = revokeSessionViews(user.uid, 'profile-deleted');
              identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
              broadcastSessionEvent({ type: 'REVOKED', uid: user.uid, reason: 'PROFILE_MISSING' });
              if (canResetFirestoreSdkCache()) await resetFirestoreCache();
              if (unmounted) return;
              setState((s) => ({
                ...s,
                status: 'access-blocked',
                user,
                profile: null,
                role: null,
                classIds: [],
                orgId: null,
                error: null,
                recovery: recoveryFor('PROFILE_MISSING'),
                sessionEpoch: epoch
              }));
              return;
            }
            const nextDoc = snap.data() || {};
            const diff = isScopeReduced(baselineScope, nextDoc);
            if (!diff.changed) return;

            if (diff.reason === 'SUSPENDED') {
              const epoch = revokeSessionViews(user.uid, 'suspended');
              identity.current = { uid: null, ready: false, profile: null, seq: identity.current.seq + 1 };
              broadcastSessionEvent({ type: 'REVOKED', uid: user.uid, reason: 'SUSPENDED' });
              if (canResetFirestoreSdkCache()) await resetFirestoreCache();
              await logoutUser();
              if (unmounted) return;
              setState({
                status: 'signed-out',
                user: null,
                profile: null,
                role: null,
                classIds: [],
                orgId: null,
                error: 'This account is suspended. Please contact the school.',
                recovery: null,
                isOffline: latest.current.isOffline,
                sessionEpoch: epoch,
                themePreference: 'light'
              });
              return;
            }

            if (diff.revoked) {
              // Immediately blank sensitive views & tear down listeners before re-verifying.
              const gen = ++generation.current;
              const epoch = revokeSessionViews(user.uid, diff.reason || 'scope-revoked');
              identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
              broadcastSessionEvent({ type: 'REVOKED', uid: user.uid, reason: diff.reason || 'SCOPE_REVOKED' });
              if (canResetFirestoreSdkCache()) await resetFirestoreCache();
              if (!live(gen)) return;
              if (['ACCESS_PENDING', 'ACCESS_REJECTED', 'PROFILE_INCOMPLETE', 'ROLE_CHANGED', 'ROLE_MISSING'].includes(diff.reason)) {
                setState((s) => ({
                  ...s,
                  status: 'access-blocked',
                  user,
                  profile: null,
                  role: null,
                  classIds: [],
                  orgId: null,
                  error: null,
                  recovery: recoveryFor(diff.reason === 'ROLE_MISSING' ? 'SCOPE_INCOMPLETE' : diff.reason),
                  sessionEpoch: epoch
                }));
                return;
              }
              // For class/school/org removal, force-refresh claims and re-run full load path.
              setState((s) => ({
                ...s,
                status: 'loading',
                profile: null,
                role: null,
                classIds: [],
                orgId: null,
                recovery: null,
                sessionEpoch: epoch
              }));
              await claimsOf(user, true);
              if (!live(gen)) return;
              await signedIn(user, gen, { prevUid: user.uid });
            }
          },
          (err) => {
            if (!isCurrentWatch()) return;
            if (err?.code === 'permission-denied') {
              const epoch = revokeSessionViews(user.uid, 'profile-permission-denied');
              identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
              broadcastSessionEvent({ type: 'REVOKED', uid: user.uid, reason: 'PERMISSION_DENIED' });
              setState((s) => ({
                ...s,
                status: 'access-blocked',
                user,
                profile: null,
                role: null,
                classIds: [],
                orgId: null,
                error: null,
                recovery: recoveryFor('ACCESS_REVOKED'),
                sessionEpoch: epoch
              }));
            }
          }
        );
      } catch {
        /* ignore if listener setup unavailable in synthetic unit harness */
      }
    };

    async function signedIn(user, gen, { forceClaimsRefresh = false, prevUid = null } = {}) {
      // Also on sign-IN: switching accounts in one page load fires this with a
      // new user and never passes through the signed-out branch.
      const priorUid = prevUid !== null ? prevUid : identity.current.uid;
      setState((s) => ({ ...s, status: 'loading', orgId: null, recovery: null, sessionEpoch: getSessionEpoch() }));
      if (priorUid && priorUid !== user.uid) {
        revokeSessionViews(priorUid, 'account-switch');
        broadcastSessionEvent({ type: 'ACCOUNT_SWITCH', uid: user.uid, reason: 'switch' });
        if (canResetFirestoreSdkCache()) {
          await resetFirestoreCache();
          if (!live(gen)) return;
        }
      } else {
        detachProfileWatch();
        clearImperativeOverlays();
      }

      let profile = await getUserProfile(user.uid, user.email);
      if (!profile) {
        // Retry once in case of transient network failure
        await new Promise((r) => setTimeout(r, 600));
        profile = await getUserProfile(user.uid, user.email);
      }
      if (!live(gen)) return;

      if (!profile) {
        // If we already have an active profile for this exact user, retain it instead of forcing a full sign-out
        if (identity.current.ready && identity.current.uid === user.uid && identity.current.profile) {
          console.warn('[Auth] Transient profile read glitch; maintaining existing active session.');
          return;
        }
        const epoch = revokeSessionViews(user.uid, 'profile-unreadable');
        await logoutUser();
        if (!live(gen)) return;
        setState({
          status: 'signed-out', user: null, profile: null, role: null, classIds: [], orgId: null,
          error: 'Could not load your profile. Please sign in again.', recovery: null,
          isOffline: latest.current.isOffline, sessionEpoch: epoch, themePreference: 'light'
        });
        return;
      }

      if (profile._profileError) {
        const epoch = revokeSessionViews(user.uid, 'profile-denied');
        identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState((s) => ({
          ...s,
          status: 'access-blocked',
          user,
          profile: null,
          role: null,
          classIds: [],
          orgId: null,
          error: null,
          recovery: recoveryFor('ACCESS_REVOKED'),
          sessionEpoch: epoch
        }));
        return;
      }

      if (profile._missingProfile) {
        const epoch = revokeSessionViews(user.uid, 'profile-missing');
        identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState((s) => ({
          ...s,
          status: 'access-blocked',
          user,
          profile: null,
          role: null,
          classIds: [],
          orgId: null,
          error: null,
          recovery: recoveryFor('PROFILE_MISSING'),
          sessionEpoch: epoch
        }));
        return;
      }

      // A Microsoft-only session is usable only once the profile is approved and carries the
      // identity the server verified. Until then it can do nothing but request access.
      if (isMicrosoftOnlyUser(user) && !(profile.status === 'active' && profile.microsoftIdentity?.oid)) {
        const epoch = revokeSessionViews(user.uid, 'microsoft-pending', { clearHistory: false });
        setState((s) => ({
          ...s,
          status: 'access-pending', user, profile: null, role: null, classIds: [], orgId: null, error: null, recovery: null, sessionEpoch: epoch
        }));
        return;
      }

      // If a coach-provisioned student just redeemed their setup link and signed in,
      // call GET /api/me once so the server can atomically verify approval and activate
      // the account. Other pending accounts remain strictly pending.
      if (profile._fromFirestore && profile.status === 'pending' && profile.role === 'student') {
        try {
          const me = await schoolRequest('GET', '/api/me');
          if (!live(gen)) return;
          if (me?.status === 'active') {
            const refreshed = await getUserProfile(user.uid, user.email);
            if (!live(gen)) return;
            if (refreshed && !refreshed._missingProfile && !refreshed._profileError) {
              profile = refreshed;
            }
          }
        } catch {
          /* fail closed below */
        }
      }

      const claims = await claimsOf(user, forceClaimsRefresh);
      if (!live(gen)) return;

      // A suspended account is refused by the API immediately, but an ID token
      // already issued stays valid in Firestore rules for up to an hour. Signing
      // out here closes that window in this browser.
      if (profile.status === 'suspended') {
        const epoch = revokeSessionViews(user.uid, 'suspended');
        broadcastSessionEvent({ type: 'REVOKED', uid: user.uid, reason: 'SUSPENDED' });
        await logoutUser();
        if (!live(gen)) return;
        setState({
          status: 'signed-out', user: null, profile: null, role: null, classIds: [], orgId: null,
          error: 'This account is suspended. Please contact the school.', recovery: null,
          isOffline: latest.current.isOffline, sessionEpoch: epoch, themePreference: 'light'
        });
        return;
      }

      if (profile._fromFirestore && profile.status === 'pending') {
        const epoch = revokeSessionViews(user.uid, 'pending');
        identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState((s) => ({
          ...s,
          status: 'access-blocked', user, profile: null, role: null, classIds: [], orgId: null, error: null,
          recovery: recoveryFor('ACCESS_PENDING'), sessionEpoch: epoch
        }));
        return;
      }

      if (profile._fromFirestore && profile.status === 'rejected') {
        const epoch = revokeSessionViews(user.uid, 'rejected');
        identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState((s) => ({
          ...s,
          status: 'access-blocked', user, profile: null, role: null, classIds: [], orgId: null, error: null,
          recovery: recoveryFor('ACCESS_REJECTED'), sessionEpoch: epoch
        }));
        return;
      }

      const claimRole = claims.role;
      const profileRole = profile.role;
      const { role, classIds, schoolIds, orgId } = scopeOf(claims, profile);

      // Only enforce strict Firestore profile status/scope completeness when reading real Firestore docs
      // (unit test mocks omitting _fromFirestore continue to work cleanly).
      if (profile._fromFirestore) {
        const liveOrg = profile.orgId || orgId;
        const missingScope = buildMissingScope(profile, role, liveOrg, profile.schoolIds, profile.classIds);
        if (missingScope.length > 0) {
          const epoch = revokeSessionViews(user.uid, 'scope-incomplete');
          identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
          setState((s) => ({
            ...s,
            status: 'access-blocked', user, profile: null, role: null, classIds: [], orgId: null, error: null,
            recovery: recoveryFor('SCOPE_INCOMPLETE', missingScope), sessionEpoch: epoch
          }));
          return;
        }
      }

      if (role === 'teacher' && profileRole && claimRole && profileRole !== claimRole) {
        console.warn(
          `[Auth] Profile role "${profileRole}" disagrees with the auth claim "${claimRole}". ` +
          'Re-run scripts/grant-coach.js to resync the mirror.'
        );
      }

      startTimeTracking(user.uid);

      // The language saved to the account follows the learner between devices.
      if (profile.locale) setLocale(profile.locale);

      // Theme preference is passed up to the App to initialize ThemeProvider
      const themePreference = profile.themePreference || 'light';
      if (onThemeLoaded) onThemeLoaded(themePreference);

      // Cached so the legacy inline activity code can read the band without an
      // async profile fetch. A presentation hint only - the server re-resolves
      // it and never treats it as a privilege signal.
      try {
        localStorage.setItem('ageBand', profile.ageBand || '13-15');
      } catch { /* private browsing */ }

      // The legacy inline script still branches on this for coach preview mode.
      window.currentUserRole = role;

      const epoch = getSessionEpoch();
      identity.current = { ...identity.current, uid: user.uid, ready: true, profile };
      setState({
        status: 'ready',
        user,
        profile,
        role,
        classIds,
        orgId,
        themePreference,
        error: null,
        recovery: null,
        isOffline: latest.current.isOffline,
        sessionEpoch: epoch
      });

      if (profile._fromFirestore) {
        attachProfileWatch(user, {
          role: profile.role || role,
          status: profile.status || 'active',
          orgId: profile.orgId || orgId,
          schoolIds: profile.schoolIds?.length ? profile.schoolIds : schoolIds,
          classIds: profile.classIds?.length ? profile.classIds : classIds
        });
      }
    }

    // Same account, new ID token (refresh, or claims changed server-side): re-read its claims
    // without reloading the profile. An organization change or removal applies at once; a role
    // change takes the full fail-closed load path again rather than being patched in place.
    async function tokenChanged(user, gen) {
      const claims = await claimsOf(user);
      if (!live(gen)) return;
      const next = scopeOf(claims, identity.current.profile);
      const now = latest.current;
      if (now.status !== 'ready' || now.user?.uid !== user.uid) return;
      if (next.role !== now.role) {
        revokeSessionViews(user.uid, 'role-changed');
        identity.current = { ...identity.current, ready: false };
        await signedIn(user, gen);
        return;
      }
      const sameClasses = next.classIds.length === now.classIds.length && next.classIds.every((c, i) => c === now.classIds[i]);
      if (next.orgId === now.orgId && sameClasses) return;
      const classRemoved = now.classIds.some((c) => !next.classIds.includes(c));
      const orgRemovedOrChanged = next.orgId !== now.orgId;
      let nextEpoch = now.sessionEpoch;
      if (classRemoved || orgRemovedOrChanged) {
        unsubscribeAllListeners();
        nextEpoch = bumpSessionEpoch(orgRemovedOrChanged ? 'org-changed' : 'class-removed');
        purgeUserDataFor(user.uid);
        clearSensitiveRouteHistory();
      }
      setState((s) => (
        s.status === 'ready' && s.user?.uid === user.uid
          ? { ...s, orgId: next.orgId, classIds: next.classIds, sessionEpoch: nextEpoch }
          : s
      ));
    }

    const unsubscribe = subscribeToAuth((user) => {
      if (unmounted) return;
      const gen = ++generation.current;

      if (!user) {
        const devUser = getDevStoredUser();
        if (devUser) {
          const devClaims = {
            role: devUser.role || 'teacher',
            classIds: devUser.classIds || ['class_yr9_climate', 'class_yr12_eng', 'class-wpr-11a', 'class-wpr-12a'],
            orgId: devUser.orgId || 'org-welearn',
            schoolIds: ['sch-bkk', 'school-main']
          };
          const devProfile = {
            uid: devUser.uid,
            email: devUser.email,
            displayName: devUser.displayName,
            role: devUser.role || 'teacher',
            classIds: devClaims.classIds,
            orgId: devClaims.orgId,
            schoolIds: devClaims.schoolIds,
            status: 'active',
            ageBand: devUser.ageBand || '13-15',
            themePreference: 'light'
          };
          window.currentUserRole = devProfile.role;
          identity.current = { uid: devUser.uid, ready: true, profile: devProfile, seq: identity.current.seq + 1 };
          setState({
            status: 'ready',
            user: devUser,
            profile: devProfile,
            role: devProfile.role,
            classIds: devClaims.classIds,
            orgId: devClaims.orgId,
            themePreference: 'light',
            error: null,
            recovery: null,
            isOffline: latest.current.isOffline,
            sessionEpoch: getSessionEpoch()
          });
          return;
        }

        const prevUid = identity.current.uid;
        const epoch = revokeSessionViews(prevUid, 'signed-out');
        identity.current = { uid: null, ready: false, profile: null, seq: identity.current.seq + 1 };
        if (prevUid && canResetFirestoreSdkCache()) {
          resetFirestoreCache().catch(() => {});
        }
        setState({
          status: 'signed-out', user: null, profile: null, role: null, classIds: [], orgId: null,
          error: null, recovery: null, isOffline: latest.current.isOffline, sessionEpoch: epoch, themePreference: 'light'
        });
        return;
      }

      if (user.uid === identity.current.uid && identity.current.ready) { tokenChanged(user, gen); return; }
      const prevUid = identity.current.uid;
      if (user.uid !== prevUid) {
        if (prevUid) revokeSessionViews(prevUid, 'account-switch');
        identity.current = { uid: user.uid, ready: false, profile: null, seq: identity.current.seq + 1 };
      }
      signedIn(user, gen, { prevUid });
    }, { tokens: true });

    const unsubCrossTab = onSessionEvent(async (evt) => {
      if (unmounted) return;
      if (evt.type === 'SIGN_OUT' || evt.type === 'REVOKED' || evt.type === 'ACCOUNT_SWITCH') {
        const currentUid = identity.current.uid;
        if (evt.type === 'REVOKED' && currentUid && evt.uid && evt.uid !== currentUid) return;
        const gen = ++generation.current;
        const epoch = revokeSessionViews(currentUid, `cross-tab-${evt.type.toLowerCase()}`);
        identity.current = { uid: null, ready: false, profile: null, seq: identity.current.seq + 1 };
        if (canResetFirestoreSdkCache()) await resetFirestoreCache();
        if (!live(gen)) return;
        if (evt.type === 'SIGN_OUT' || evt.type === 'REVOKED') {
          setState({
            status: 'signed-out',
            user: null,
            profile: null,
            role: null,
            classIds: [],
            orgId: null,
            error: evt.reason === 'SUSPENDED' ? 'This account is suspended. Please contact the school.' : 'Your session changed in another tab. Please sign in again.',
            recovery: null,
            isOffline: latest.current.isOffline,
            sessionEpoch: epoch,
            themePreference: 'light'
          });
          logoutUser().catch(() => {});
        } else if (auth?.currentUser && live(gen)) {
          signedIn(auth.currentUser, gen, { forceClaimsRefresh: true, prevUid: currentUid });
        }
      }
    });

    const unsubRevocation = onRevocationSignal(async (signal) => {
      if (unmounted) return;
      const currentUid = identity.current.uid;
      if (!currentUid || (signal?.uid && signal.uid !== currentUid)) return;
      if (!latest.current.user) return;
      const gen = ++generation.current;
      const epoch = revokeSessionViews(currentUid, signal?.reason || 'api-revoked');
      identity.current = { uid: currentUid, ready: false, profile: null, seq: identity.current.seq + 1 };
      if (canResetFirestoreSdkCache()) await resetFirestoreCache();
      if (!live(gen)) return;
      if (signal?.status === 401) {
        await logoutUser().catch(() => {});
        if (!live(gen)) return;
        setState({
          status: 'signed-out',
          user: null,
          profile: null,
          role: null,
          classIds: [],
          orgId: null,
          error: signal?.message || 'Your session expired or was revoked. Please sign in again.',
          recovery: null,
          isOffline: latest.current.isOffline,
          sessionEpoch: epoch,
          themePreference: 'light'
        });
        return;
      }
      setState((s) => ({
        ...s,
        status: 'access-blocked',
        profile: null,
        role: null,
        classIds: [],
        orgId: null,
        recovery: recoveryFor(signal?.reason || signal?.code || 'ACCESS_REVOKED', [], signal?.message || ''),
        sessionEpoch: epoch
      }));
    });

    const handleOffline = () => {
      if (unmounted) return;
      setState((s) => ({ ...s, isOffline: true }));
    };

    const handleOnline = () => {
      if (unmounted) return;
      setState((s) => ({ ...s, isOffline: false }));
      const curUser = auth?.currentUser || latest.current.user;
      if (curUser && curUser.uid && latest.current.status === 'ready') {
        const gen = ++generation.current;
        signedIn(curUser, gen, { forceClaimsRefresh: true });
      }
    };

    const handlePageShow = (event) => {
      if (unmounted || !event?.persisted) return;
      const curUid = auth?.currentUser?.uid || null;
      if (!curUid || curUid !== identity.current.uid) {
        const epoch = revokeSessionViews(identity.current.uid, 'bfcache-mismatch');
        identity.current = { uid: null, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState({
          status: 'signed-out',
          user: null,
          profile: null,
          role: null,
          classIds: [],
          orgId: null,
          error: null,
          recovery: null,
          isOffline: latest.current.isOffline,
          sessionEpoch: epoch,
          themePreference: 'light'
        });
      }
    };

    const handleAuthEvent = () => {
      if (unmounted) return;
      const devUser = getDevStoredUser();
      if (devUser) {
        const devClaims = {
          role: devUser.role || 'teacher',
          classIds: devUser.classIds || ['class_yr9_climate', 'class_yr12_eng', 'class-wpr-11a', 'class-wpr-12a'],
          orgId: devUser.orgId || 'org-welearn',
          schoolIds: ['sch-bkk', 'school-main']
        };
        const devProfile = {
          uid: devUser.uid,
          email: devUser.email,
          displayName: devUser.displayName,
          role: devUser.role || 'teacher',
          classIds: devClaims.classIds,
          orgId: devClaims.orgId,
          schoolIds: devClaims.schoolIds,
          status: 'active',
          ageBand: '16-18',
          themePreference: 'light'
        };
        window.currentUserRole = devProfile.role;
        identity.current = { uid: devUser.uid, ready: true, profile: devProfile, seq: identity.current.seq + 1 };
        setState({
          status: 'ready',
          user: devUser,
          profile: devProfile,
          role: devProfile.role,
          classIds: devClaims.classIds,
          orgId: devClaims.orgId,
          themePreference: 'light',
          error: null,
          recovery: null,
          isOffline: latest.current.isOffline,
          sessionEpoch: getSessionEpoch()
        });
      } else if (!auth?.currentUser) {
        const epoch = revokeSessionViews(identity.current.uid, 'auth-event-signed-out');
        identity.current = { uid: null, ready: false, profile: null, seq: identity.current.seq + 1 };
        setState({
          status: 'signed-out', user: null, profile: null, role: null, classIds: [], orgId: null,
          error: null, recovery: null, isOffline: latest.current.isOffline, sessionEpoch: epoch, themePreference: 'light'
        });
      }
    };
    window.addEventListener('hearisland-auth-changed', handleAuthEvent);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      unmounted = true;
      generation.current += 1;
      detachProfileWatch();
      unsubscribe?.();
      unsubCrossTab?.();
      unsubRevocation?.();
      window.removeEventListener('hearisland-auth-changed', handleAuthEvent);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  /**
   * Re-read the profile without a full sign-out.
   * The answer is applied only if the same account is still signed in.
   */
  const refreshProfile = async () => {
    const current = state.user;
    if (!current) return;
    const seq = identity.current.seq;
    const profile = await getUserProfile(current.uid, current.email);
    if (!profile || profile._missingProfile || profile._profileError || seq !== identity.current.seq || identity.current.uid !== current.uid) return;
    identity.current = { ...identity.current, profile };
    setState((s) => (s.status === 'ready' && s.user?.uid === current.uid ? { ...s, profile } : s));
  };

  /**
   * Re-verifies account status and claims from scratch (used by the recovery
   * screen after a coach/admin completes setup or fixes missing scope).
   */
  const retryAccess = async () => {
    const current = auth?.currentUser || state.user;
    if (!current) {
      setState((s) => ({ ...s, status: 'signed-out', user: null, recovery: null }));
      return;
    }
    try {
      await current.getIdTokenResult?.(true);
    } catch { /* proceed to profile check */ }
    window.dispatchEvent(new CustomEvent('hearisland-auth-changed'));
    // Force full reload so all state, claims, and server activation checks re-run cleanly.
    const profile = await getUserProfile(current.uid, current.email);
    if (!profile || profile._missingProfile || profile._profileError) {
      setState((s) => ({
        ...s,
        status: 'access-blocked',
        recovery: recoveryFor(profile?._profileError ? 'ACCESS_REVOKED' : 'PROFILE_MISSING')
      }));
      return;
    }
    if (profile.status === 'pending' && profile.role === 'student') {
      try {
        await schoolRequest('GET', '/api/me');
      } catch { /* remain blocked */ }
    }
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
    }
  };

  const signOut = async () => {
    const prevUid = state.user?.uid || identity.current.uid;
    try { profileWatchUnsub.current?.(); } catch { /* ignore */ }
    profileWatchUnsub.current = null;
    stopTimeTracking();
    clearImperativeOverlays();
    unsubscribeAllListeners();
    bumpSessionEpoch('sign-out');
    window.currentUserRole = null;
    try {
      localStorage.removeItem('hi:dev_user');
      sessionStorage.removeItem('hi:dev_user');
    } catch {}
    purgeUserDataFor(prevUid);
    clearSensitiveRouteHistory();
    broadcastSessionEvent({ type: 'SIGN_OUT', uid: prevUid, reason: 'user-sign-out' });
    await resetFirestoreCache();
    window.dispatchEvent(new CustomEvent('hearisland-auth-changed'));
    await logoutUser();
  };

  return (
    <AuthContext.Provider value={{ ...state, signOut, refreshProfile, retryAccess }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
