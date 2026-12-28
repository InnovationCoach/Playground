/**
 * Centralized session guard for revocation, stale/late reply rejection,
 * active Firestore listener cleanup, cross-tab synchronization, and
 * sensitive back-navigation protection.
 */

const CHANNEL_NAME = 'hearisland-session';
const STORAGE_EVENT_KEY = 'hearisland:sessionEvent';
const SENSITIVE_ROUTE_PREFIXES = [
  '#/coach',
  '#/admin',
  '#/messages',
  '#/portfolio',
  '#/pbl',
  '#/programs',
  '#/dashboard',
  '#/space',
  '#/parent',
  '#/courses',
  '#/goals',
  '#/journey',
  '#/edmentum'
];

let sessionEpoch = 0;
let lastEpochReason = 'init';
const activeListeners = new Set();
const sessionEventHandlers = new Set();
const revocationHandlers = new Set();
let broadcastChannel = null;
let storageBound = false;

export function getSessionEpoch() {
  return sessionEpoch;
}

export function getLastEpochReason() {
  return lastEpochReason;
}

export function bumpSessionEpoch(reason = 'change') {
  sessionEpoch += 1;
  lastEpochReason = reason;
  return sessionEpoch;
}

/**
 * Registers an active Firestore listener unsubscribe callback so sign-out,
 * account switch, revocation, deletion, or cross-tab logout immediately
 * tears down every live subscription.
 */
export function registerSnapshotUnsubscribe(unsub) {
  if (typeof unsub !== 'function') return () => {};
  let active = true;
  const wrapped = () => {
    if (!active) return;
    active = false;
    activeListeners.delete(wrapped);
    try {
      unsub();
    } catch {
      /* listener already torn down */
    }
  };
  activeListeners.add(wrapped);
  return wrapped;
}

export function activeListenerCount() {
  return activeListeners.size;
}

export function unsubscribeAllListeners() {
  const list = [...activeListeners];
  activeListeners.clear();
  for (const unsub of list) {
    try {
      unsub();
    } catch {
      /* ignore individual unsubscribe error */
    }
  }
}

export function emitRevocationSignal(signal) {
  for (const handler of [...revocationHandlers]) {
    try {
      handler(signal);
    } catch {
      /* keep dispatching to remaining handlers */
    }
  }
}

export function onRevocationSignal(handler) {
  if (typeof handler !== 'function') return () => {};
  revocationHandlers.add(handler);
  return () => { revocationHandlers.delete(handler); };
}

function dispatchSessionEvent(evt) {
  if (!evt || typeof evt !== 'object' || !evt.type) return;
  for (const handler of [...sessionEventHandlers]) {
    try {
      handler(evt);
    } catch {
      /* keep dispatching */
    }
  }
}

function ensureCrossTabBindings() {
  if (typeof window === 'undefined') return;
  if (!broadcastChannel && typeof window.BroadcastChannel === 'function') {
    try {
      broadcastChannel = new window.BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.onmessage = (event) => dispatchSessionEvent(event?.data);
    } catch {
      broadcastChannel = null;
    }
  }
  if (!storageBound) {
    storageBound = true;
    try {
      window.addEventListener('storage', (event) => {
        if (event.key !== STORAGE_EVENT_KEY || !event.newValue) return;
        try {
          dispatchSessionEvent(JSON.parse(event.newValue));
        } catch {
          /* ignore malformed event */
        }
      });
    } catch {
      /* ignore environments without storage events */
    }
  }
}

export function broadcastSessionEvent({ type, uid = null, reason = '' }) {
  const payload = { type, uid, reason, ts: Date.now(), nonce: Math.random().toString(36).slice(2, 10) };
  ensureCrossTabBindings();
  try {
    broadcastChannel?.postMessage(payload);
  } catch {
    /* BroadcastChannel unavailable or closed */
  }
  try {
    window?.localStorage?.setItem(STORAGE_EVENT_KEY, JSON.stringify(payload));
  } catch {
    /* storage unavailable */
  }
  return payload;
}

export function onSessionEvent(handler) {
  if (typeof handler !== 'function') return () => {};
  ensureCrossTabBindings();
  sessionEventHandlers.add(handler);
  return () => { sessionEventHandlers.delete(handler); };
}

const normalizeRoleFamily = (r) => {
  if (r === 'learner') return 'student';
  if (r === 'teacher' || r === 'coach') return 'coach';
  return r || null;
};

const toIdSet = (list) => new Set(
  Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []
);

/**
 * Pure helper detecting privilege/scope reductions between a previous active
 * session and a live Firestore profile or refreshed claims.
 */
export function isScopeReduced(prev = {}, next = {}) {
  if (!next || typeof next !== 'object') {
    return { changed: true, revoked: true, reason: 'PROFILE_MISSING' };
  }
  if (next.status === 'suspended') {
    return { changed: true, revoked: true, reason: 'SUSPENDED' };
  }
  if (next.status === 'rejected') {
    return { changed: true, revoked: true, reason: 'ACCESS_REJECTED' };
  }
  if (next.status === 'pending') {
    return { changed: true, revoked: true, reason: 'ACCESS_PENDING' };
  }
  if (next.status !== 'active') {
    return { changed: true, revoked: true, reason: 'PROFILE_INCOMPLETE' };
  }

  const prevRole = normalizeRoleFamily(prev.role);
  const nextRole = normalizeRoleFamily(next.role);
  if (prevRole && nextRole && prevRole !== nextRole) {
    return { changed: true, revoked: true, reason: 'ROLE_CHANGED' };
  }
  if (!nextRole) {
    return { changed: true, revoked: true, reason: 'ROLE_MISSING' };
  }

  const prevOrg = typeof prev.orgId === 'string' && prev.orgId.trim() ? prev.orgId.trim() : null;
  const nextOrg = typeof next.orgId === 'string' && next.orgId.trim() ? next.orgId.trim() : null;
  if (prevOrg !== nextOrg) {
    return { changed: true, revoked: true, reason: 'ORG_CHANGED' };
  }

  const prevSchools = toIdSet(prev.schoolIds);
  const nextSchools = toIdSet(next.schoolIds);
  for (const sid of prevSchools) {
    if (!nextSchools.has(sid)) {
      return { changed: true, revoked: true, reason: 'SCHOOL_REMOVED' };
    }
  }

  const prevClasses = toIdSet(prev.classIds);
  const nextClasses = toIdSet(next.classIds);
  for (const cid of prevClasses) {
    if (!nextClasses.has(cid)) {
      return { changed: true, revoked: true, reason: 'CLASS_REMOVED' };
    }
  }

  const addedSchool = [...nextSchools].some((sid) => !prevSchools.has(sid));
  const addedClass = [...nextClasses].some((cid) => !prevClasses.has(cid));
  if (addedSchool || addedClass) {
    return { changed: true, revoked: false, reason: 'SCOPE_EXPANDED' };
  }

  return { changed: false, revoked: false, reason: null };
}

/**
 * Replaces sensitive hash URLs so Back navigation cannot reopen another
 * user's or revoked user's sensitive route on a shared device.
 */
export function clearSensitiveRouteHistory() {
  if (typeof window === 'undefined' || !window.location) return false;
  const hash = String(window.location.hash || '');
  const isSensitive = SENSITIVE_ROUTE_PREFIXES.some((prefix) => hash === prefix || hash.startsWith(`${prefix}/`) || hash.startsWith(`${prefix}?`));
  if (!isSensitive) return false;
  try {
    const cleanUrl = `${window.location.pathname}${window.location.search}#/`;
    window.history.replaceState(null, '', cleanUrl);
    window.dispatchEvent(new Event('hashchange'));
    return true;
  } catch {
    return false;
  }
}

let pendingFirestoreReset = null;

/**
 * Returns true when a live Firebase compat app with Firestore is initialized.
 * Used to avoid adding unnecessary async ticks in pure unit tests without Firebase.
 */
export function canResetFirestoreSdkCache(firebaseNs = globalThis.firebase) {
  return Boolean(
    firebaseNs
    && typeof firebaseNs.firestore === 'function'
    && Array.isArray(firebaseNs.apps)
    && firebaseNs.apps.length > 0
  );
}

function captureFirestoreSettings(oldDb) {
  const s = oldDb?._delegate?._settings || oldDb?._settings || {};
  return {
    host: typeof s.host === 'string' && s.host ? s.host : null,
    ssl: s.ssl,
    experimentalForceLongPolling: s.experimentalForceLongPolling,
    experimentalAutoDetectLongPolling: s.experimentalAutoDetectLongPolling,
    ignoreUndefinedProperties: s.ignoreUndefinedProperties
  };
}

function restoreFirestoreSettings(nextDb, saved) {
  if (!nextDb || !saved) return;
  const { host, ssl, experimentalForceLongPolling, experimentalAutoDetectLongPolling, ignoreUndefinedProperties } = saved;
  if (host && ssl === false) {
    const colon = host.lastIndexOf(':');
    if (colon > 0) {
      const hostname = host.slice(0, colon).replace(/^\[|\]$/g, '');
      const port = Number(host.slice(colon + 1));
      if (hostname && Number.isInteger(port) && port > 0) {
        const emuOptions = {};
        if (typeof experimentalForceLongPolling === 'boolean') {
          emuOptions.experimentalForceLongPolling = experimentalForceLongPolling;
        }
        nextDb.useEmulator(hostname, port, Object.keys(emuOptions).length ? emuOptions : undefined);
        return;
      }
    }
  }
  const extra = {};
  if (host && !host.includes('firestore.googleapis.com')) extra.host = host;
  if (typeof ssl === 'boolean' && extra.host) extra.ssl = ssl;
  if (typeof experimentalForceLongPolling === 'boolean') extra.experimentalForceLongPolling = experimentalForceLongPolling;
  if (typeof experimentalAutoDetectLongPolling === 'boolean') extra.experimentalAutoDetectLongPolling = experimentalAutoDetectLongPolling;
  if (typeof ignoreUndefinedProperties === 'boolean') extra.ignoreUndefinedProperties = ignoreUndefinedProperties;
  if (Object.keys(extra).length > 0 && typeof nextDb.settings === 'function') {
    nextDb.settings(extra);
  }
}

/**
 * Fully disposes the Firestore compat SDK's in-memory (and optional IndexedDB)
 * cache by terminating the active instance, clearing persistence, detaching the
 * compat/modular service instances from the default Firebase App (keeping Auth
 * intact), and instantiating a brand-new Firestore service with the original
 * emulator/host settings restored.
 */
export async function resetFirestoreSdkCache(firebaseNs = globalThis.firebase) {
  unsubscribeAllListeners();
  if (!canResetFirestoreSdkCache(firebaseNs)) {
    return false;
  }
  if (pendingFirestoreReset) {
    return pendingFirestoreReset;
  }
  pendingFirestoreReset = (async () => {
    try {
      const app = typeof firebaseNs.app === 'function' ? firebaseNs.app() : firebaseNs.apps[0];
      const oldDb = firebaseNs.firestore();
      const savedSettings = captureFirestoreSettings(oldDb);

      if (typeof oldDb?.terminate === 'function') {
        await oldDb.terminate().catch(() => {});
      }
      if (typeof oldDb?.clearPersistence === 'function') {
        await oldDb.clearPersistence().catch(() => {});
      }

      const container = app?._delegate?.container;
      if (container && typeof container.getProvider === 'function') {
        for (const name of ['firestore-compat', 'firestore']) {
          try { container.getProvider(name)?.clearInstance?.(); } catch { /* ignore */ }
        }
      }
      for (const name of ['firestore-compat', 'firestore']) {
        try { app?._removeServiceInstance?.(name); } catch { /* ignore */ }
      }

      const nextDb = firebaseNs.firestore();
      restoreFirestoreSettings(nextDb, savedSettings);
      return true;
    } catch {
      return false;
    } finally {
      pendingFirestoreReset = null;
    }
  })();
  return pendingFirestoreReset;
}

/**
 * Tears down live listeners first, then clears the Firestore SDK memory cache
 * (and IndexedDB persistence if enabled).
 */
export async function clearFirestoreMemoryCache(firebaseOrDb) {
  if (firebaseOrDb && typeof firebaseOrDb.firestore === 'function' && Array.isArray(firebaseOrDb.apps)) {
    return resetFirestoreSdkCache(firebaseOrDb);
  }
  if (canResetFirestoreSdkCache(globalThis.firebase)) {
    return resetFirestoreSdkCache(globalThis.firebase);
  }
  unsubscribeAllListeners();
  if (!firebaseOrDb || typeof firebaseOrDb.clearPersistence !== 'function') return false;
  try {
    await firebaseOrDb.clearPersistence();
    return true;
  } catch {
    return false;
  }
}

/** Reset helper for unit tests only. */
export function __resetSessionGuardForTests() {
  unsubscribeAllListeners();
  sessionEventHandlers.clear();
  revocationHandlers.clear();
  sessionEpoch = 0;
  lastEpochReason = 'init';
  pendingFirestoreReset = null;
}
