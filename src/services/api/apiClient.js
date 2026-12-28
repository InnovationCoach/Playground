/**
 * Client for the WeLearn backend API (contract: docs/BACKEND-PHASE-A-PROMPT-FOR-GEMINI.md §7).
 *
 * Two modes:
 *   'live' - real HTTP to same-origin /api with the caller's Firebase ID token.
 *   'mock' - an in-browser implementation of the same contract over made-up
 *            accounts (mockBackend.js), so the admin console, account screens
 *            and parent portal can be built before the backend is deployed.
 *
 * Mock is only ever possible against the Firebase emulators or in a Vite dev
 * build. A production build pointed at real Firebase always goes live, so a
 * stray VITE_API_MODE can never show a school made-up records. Screens show a
 * "Test data" banner whenever mock is on (see isMockApi).
 */
import { auth, getAuthClaims, usingEmulators } from '../../firebase.js';
import { API_BASE } from '../apiBase.js';
import { handleSchoolFallback } from './schoolFallback.js';
import { getSessionEpoch, emitRevocationSignal } from '../sessionGuard.js';

export class ApiError extends Error {
  constructor({ code = 'INTERNAL', message = '', field = null, status = 0, details = undefined } = {}) {
    super(message || code);
    this.name = 'ApiError';
    this.code = code;
    this.field = field;
    this.status = status;
    this.details = details;
  }
}

function resolveMode() {
  const requested = import.meta.env?.VITE_API_MODE;
  const mockAllowed = usingEmulators || import.meta.env?.DEV === true;
  if (!mockAllowed) return 'live';
  if (requested === 'live' || requested === 'mock') return requested;
  return usingEmulators ? 'mock' : 'live';
}

export const API_MODE = resolveMode();
export const isMockApi = API_MODE === 'mock';

function buildQuery(query) {
  if (!query) return '';
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    params.set(k, Array.isArray(v) ? v.join(',') : String(v));
  });
  const s = params.toString();
  return s ? `?${s}` : '';
}

let mockModule = null;

async function mockRequest(method, path, { query, body }) {
  mockModule = mockModule || await import('./mockBackend.js');
  const user = auth.currentUser;
  if (!user) throw new ApiError({ code: 'UNAUTHENTICATED', status: 401 });
  const claims = await getAuthClaims();
  const caller = {
    uid: user.uid,
    email: user.email,
    role: claims.role || 'student',
    name: user.displayName || user.email?.split('@')[0] || 'You'
  };
  const res = await mockModule.handle({ method, path, query: query || {}, body: body || null, caller });
  if (res.status >= 400) {
    throw new ApiError({ ...res.body.error, status: res.status });
  }
  return res.body;
}

async function liveRequest(method, path, { query, body, refreshToken = false, isRetry = false, _epoch = null, _uid = null } = {}) {
  const user = auth.currentUser;
  if (!user) throw new ApiError({ code: 'UNAUTHENTICATED', status: 401 });
  const reqUid = _uid || user.uid;
  const reqEpoch = _epoch !== null ? _epoch : getSessionEpoch();
  const isStale = () => reqEpoch !== getSessionEpoch() || (auth.currentUser && auth.currentUser.uid !== reqUid);

  let token;
  try {
    token = await user.getIdToken(refreshToken);
  } catch (err) {
    if (isStale()) {
      throw new ApiError({ code: 'STALE_RESPONSE', message: 'Session changed while request was in flight.', status: 0 });
    }
    if (err?.code === 'auth/invalid-refresh-token' || err?.message?.includes('invalid-refresh-token') || err?.code === 'auth/user-token-expired') {
      emitRevocationSignal({ status: 401, code: 'UNAUTHENTICATED', reason: 'TOKEN_EXPIRED', uid: reqUid, message: 'Session expired. Please sign in again.' });
      await auth.signOut().catch(() => {});
      throw new ApiError({ code: 'UNAUTHENTICATED', message: 'Session expired. Please sign in again.', status: 401 });
    }
    throw err;
  }
  if (isStale()) {
    throw new ApiError({ code: 'STALE_RESPONSE', message: 'Session changed while request was in flight.', status: 0 });
  }
  const claims = await getAuthClaims().catch(() => ({}));
  const callerRole = claims?.role || (typeof window !== 'undefined' && window.currentUserRole) || 'teacher';
  const mockAllowed = isMockApi || (Boolean(import.meta.env?.DEV) && Boolean(usingEmulators) && typeof window !== 'undefined' && (
    Boolean(window.sessionStorage?.getItem('hi:dev_user') || window.localStorage?.getItem('hi:dev_user')) ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ));
  let res;
  try {
    res = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    if (isStale()) {
      throw new ApiError({ code: 'STALE_RESPONSE', message: 'Session changed while request was in flight.', status: 0 });
    }
    const fb = mockAllowed ? handleSchoolFallback(method, path, body, callerRole) : null;
    if (fb !== null) return fb;
    throw new ApiError({ code: 'UNAVAILABLE', message: 'The school service could not be reached. Please try again.', status: 0 });
  }

  if (isStale()) {
    throw new ApiError({ code: 'STALE_RESPONSE', message: 'Session changed while request was in flight.', status: 0 });
  }

  // Automatic single retry with fresh ID token if 401 returned for a signed-in user
  if (res.status === 401 && !isRetry && auth.currentUser && !isStale()) {
    try {
      return await liveRequest(method, path, { query, body, refreshToken: true, isRetry: true, _epoch: reqEpoch, _uid: reqUid });
    } catch {
      // Fallthrough to standard error processing if retry also fails
    }
  }

  const text = await res.text();
  if (isStale()) {
    throw new ApiError({ code: 'STALE_RESPONSE', message: 'Session changed while request was in flight.', status: 0 });
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }

  if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
    if (mockAllowed && (res.status >= 500 || res.status === 404 || !data || !res.headers.get('content-type')?.includes('application/json'))) {
      const fb = handleSchoolFallback(method, path, body, callerRole);
      if (fb !== null) return fb;
    }
    const err = data?.error;
    const errCode = err?.code || (res.status === 401 ? 'UNAUTHENTICATED'
      : res.status === 403 ? 'FORBIDDEN'
      : res.status === 404 ? 'NOT_FOUND'
      : res.status === 429 ? 'RATE_LIMITED'
      : !res.headers.get('content-type')?.includes('application/json') ? 'UNAVAILABLE'
      : 'INTERNAL');
    if (
      !isStale()
      && path !== '/api/me'
      && (
        res.status === 401
        || errCode === 'ACCESS_PENDING'
        || errCode === 'ACCESS_REJECTED'
        || (res.status === 403 && ['PROFILE_MISSING', 'PROFILE_INCOMPLETE'].includes(err?.details?.reason))
      )
    ) {
      emitRevocationSignal({
        status: res.status,
        code: errCode,
        reason: err?.details?.reason || errCode,
        uid: reqUid,
        message: err?.message || 'Access revoked.'
      });
    }
    if (err?.code) throw new ApiError({ ...err, status: res.status });
    throw new ApiError({ code: errCode, status: res.status });
  }
  return data;
}

// New school workflows always use the real service, even when legacy account
// tools are explicitly running in sample mode. They never simulate a save.
export const schoolRequest = liveRequest;

export function apiRequest(method, path, options = {}) {
  return (isMockApi ? mockRequest : liveRequest)(method, path, options);
}

/**
 * Message for an ApiError in the current language. `t` comes from useLocale().
 * Server messages are English only, so a known code is always translated
 * locally; the server's text is used only for codes we have no string for.
 */
export function describeApiError(err, t) {
  if (!err) return '';
  if (err.code === 'VALIDATION') return err.message || t('common.error');
  const key = `errors.${err.code}`;
  const translated = t(key);
  if (translated !== key) return translated;
  return err.message || t('common.error');
}
