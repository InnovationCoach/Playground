import {
  getSessionEpoch,
  bumpSessionEpoch,
  registerSnapshotUnsubscribe,
  unsubscribeAllListeners,
  emitRevocationSignal,
  resetFirestoreSdkCache
} from './services/sessionGuard.js';

// Firebase compat SDK (loaded from CDN in index.html)
// These are available from window.firebase

const firebaseConfig = {
  projectId: "dnd-master-73449",
  appId: "1:80880435576:web:00740e29e4181dd7a9488d",
  storageBucket: "dnd-master-73449.firebasestorage.app",
  apiKey: "AIzaSyBpLWqHOfy3A8FTILx4kE4bimhbbwPlOqQ",
  authDomain: "dnd-master-73449.firebaseapp.com",
  messagingSenderId: "80880435576",
  measurementId: "G-FMJH93L0G0"
};

// index.html's inline script owns initializeApp and the emulator wiring: it is a
// classic script and therefore runs before this module, so it would win any
// contest anyway. Duplicating the config here produced a real bug - the module's
// projectId override was silently discarded, sign-in succeeded against the
// emulator while every document read landed in an empty project namespace.
const USE_EMULATORS = typeof window !== 'undefined' && window.__hearIslandUseEmulators === true;

// Fallback only: index.html has normally initialised the app already. This keeps
// the module usable in isolation, e.g. from a test harness.
if (typeof firebase !== 'undefined' && (!firebase.apps || !firebase.apps.length)) {
  firebase.initializeApp(firebaseConfig);
}

export function getDevStoredUser() {
  if (import.meta.env.PROD || !import.meta.env.DEV) return null;
  if (typeof window === 'undefined' || !window.__hearIslandUseEmulators) return null;
  try {
    const raw = sessionStorage.getItem('hi:dev_user') || localStorage.getItem('hi:dev_user');
    if (!raw) return null;
    const u = JSON.parse(raw);
    const role = u.role || 'teacher';
    const classIds = u.classIds || ['class_yr9_climate', 'class_yr12_eng', 'class-wpr-11a', 'class-wpr-12a'];
    return {
      uid: u.uid || 'coach_rivera_local',
      email: u.email || 'coach.rivera@school.edu',
      displayName: u.displayName || 'Coach Sam Rivera',
      role,
      classIds,
      orgId: u.orgId || 'org-welearn',
      getIdToken: async () => 'mock-dev-token',
      getIdTokenResult: async () => ({ claims: { role, classIds, orgId: u.orgId || 'org-welearn', schoolIds: ['sch-bkk', 'school-main'] } })
    };
  } catch { return null; }
}

const rawAuth = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth() : null;
const auth = rawAuth ? new Proxy(rawAuth, {
  get(target, prop, receiver) {
    if (prop === 'currentUser') {
      const real = Reflect.get(target, prop, receiver);
      if (real) return real;
      return getDevStoredUser();
    }
    const val = Reflect.get(target, prop, receiver);
    return typeof val === 'function' ? val.bind(target) : val;
  }
}) : null;
function getLiveFirestore() {
  if (typeof firebase === 'undefined' || !firebase.firestore) return null;
  if (Array.isArray(firebase.apps) && firebase.apps.length === 0) return null;
  return firebase.firestore();
}

const hasFirestoreCompat = typeof firebase !== 'undefined' && Boolean(firebase.firestore);
const db = hasFirestoreCompat ? new Proxy({}, {
  get(_target, prop) {
    const inst = getLiveFirestore();
    if (!inst) return undefined;
    const val = Reflect.get(inst, prop, inst);
    return typeof val === 'function' ? val.bind(inst) : val;
  }
}) : null;

export function resetFirestoreCache() {
  return resetFirestoreSdkCache(typeof firebase !== 'undefined' ? firebase : null);
}
const storage = (typeof firebase !== 'undefined' && firebase.storage) ? firebase.storage() : null;

export const usingEmulators = USE_EMULATORS;

// Auth helper functions (Compat SDK instance wrappers)
export function createUserWithEmailAndPassword(authInstance, email, password) {
  const targetAuth = (authInstance && authInstance.createUserWithEmailAndPassword) ? authInstance : auth;
  const targetEmail = (authInstance && authInstance.createUserWithEmailAndPassword) ? email : authInstance;
  const targetPassword = (authInstance && authInstance.createUserWithEmailAndPassword) ? password : email;
  return targetAuth.createUserWithEmailAndPassword(targetEmail, targetPassword);
}

export function signInWithEmailAndPassword(authInstance, email, password) {
  const targetAuth = (authInstance && authInstance.signInWithEmailAndPassword) ? authInstance : auth;
  const targetEmail = (authInstance && authInstance.signInWithEmailAndPassword) ? email : authInstance;
  const targetPassword = (authInstance && authInstance.signInWithEmailAndPassword) ? password : email;
  return targetAuth.signInWithEmailAndPassword(targetEmail, targetPassword);
}

export async function signOut(authInstance) {
  unsubscribeAllListeners();
  bumpSessionEpoch('sign-out');
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('hi:dev_user');
      sessionStorage.removeItem('hi:dev_user');
      window.dispatchEvent(new CustomEvent('hearisland-auth-changed'));
    }
  } catch {}
  await resetFirestoreCache();
  const targetAuth = (authInstance && authInstance.signOut) ? authInstance : auth;
  return targetAuth?.signOut ? targetAuth.signOut() : Promise.resolve();
}

export function onAuthStateChanged(authInstance, callback) {
  const targetAuth = (authInstance && authInstance.onAuthStateChanged) ? authInstance : auth;
  const cb = typeof authInstance === 'function' ? authInstance : callback;
  return targetAuth.onAuthStateChanged(cb);
}

export function onIdTokenChanged(authInstance, callback) {
  const targetAuth = (authInstance && authInstance.onIdTokenChanged) ? authInstance : auth;
  const cb = typeof authInstance === 'function' ? authInstance : callback;
  return targetAuth.onIdTokenChanged(cb);
}

export function getMicrosoftOAuthProvider() {
  if (typeof firebase === 'undefined' || !firebase.auth || !firebase.auth.OAuthProvider) {
    return null;
  }
  const provider = new firebase.auth.OAuthProvider('microsoft.com');
  provider.setCustomParameters({
    tenant: 'd96d8911-c39b-488b-9236-489bd6a80b00',
    prompt: 'select_account'
  });
  provider.addScope('email');
  provider.addScope('profile');
  provider.addScope('openid');
  provider.addScope('User.Read');
  return provider;
}

// Firestore helper functions
export function doc(dbInstance, ...paths) {
  const targetDb = (dbInstance && dbInstance.collection) ? dbInstance : db;
  const pathParts = (dbInstance && dbInstance.collection) ? paths : [dbInstance, ...paths];
  if (!targetDb || typeof targetDb.collection !== 'function') {
    return {
      id: pathParts[pathParts.length - 1] || 'mock-doc',
      path: pathParts.join('/'),
      get: async () => ({ exists: false, data: () => null }),
      set: async () => {},
      update: async () => {},
      delete: async () => {}
    };
  }
  if (pathParts.length === 1) {
    return targetDb.doc(pathParts[0]);
  }
  const collectionName = pathParts[0];
  const docPath = pathParts.slice(1).join('/');
  return targetDb.collection(collectionName).doc(docPath);
}

export function setDoc(docRef, data, options) {
  return docRef ? docRef.set(data, options) : Promise.resolve();
}

export function getDoc(docRef) {
  return docRef ? docRef.get() : Promise.resolve({ exists: false, data: () => null });
}

export function collection(dbInstance, ...paths) {
  const targetDb = (dbInstance && dbInstance.collection) ? dbInstance : db;
  const pathParts = (dbInstance && dbInstance.collection) ? paths : [dbInstance, ...paths];
  if (!targetDb || typeof targetDb.collection !== 'function') {
    return {
      id: pathParts[pathParts.length - 1] || 'mock-col',
      path: pathParts.join('/'),
      doc: (id) => doc(null, ...pathParts, id)
    };
  }
  return targetDb.collection(pathParts.join('/'));
}

export function addDoc(collectionRef, data) {
  return collectionRef.add(data);
}

export function getDocs(queryOrRef) {
  return queryOrRef.get();
}

export function updateDoc(docRef, data) {
  return docRef.update(data);
}

export function deleteDoc(docRef) {
  return docRef.delete();
}

/** Atomic multi-document write. Compat: batch.set(ref, data), then batch.commit(). */
export function writeBatch(dbInstance) {
  const target = (dbInstance && dbInstance.batch) ? dbInstance : db;
  if (!target || typeof target.batch !== 'function') {
    return {
      set: () => {},
      update: () => {},
      delete: () => {},
      commit: async () => {}
    };
  }
  return target.batch();
}

/** Read-then-write atomically. Compat: fn receives tx with get/set/update/delete. */
export function runTransaction(dbInstance, fn) {
  return ((dbInstance && dbInstance.runTransaction) ? dbInstance : db).runTransaction(fn);
}

export function serverTimestamp() {
  if (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.serverTimestamp) {
    return firebase.firestore.FieldValue.serverTimestamp();
  }
  return new Date();
}

export function increment(n = 1) {
  if (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.increment) {
    return firebase.firestore.FieldValue.increment(n);
  }
  return n;
}

export function arrayUnion(...elements) {
  if (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.arrayUnion) {
    return firebase.firestore.FieldValue.arrayUnion(...elements);
  }
  return elements;
}

export function arrayRemove(...elements) {
  if (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.arrayRemove) {
    return firebase.firestore.FieldValue.arrayRemove(...elements);
  }
  return elements;
}

export function onSnapshot(queryOrRef, callback, errorCallback) {
  if (!queryOrRef || typeof queryOrRef.onSnapshot !== 'function') {
    return () => {};
  }
  const epoch = getSessionEpoch();
  let wrappedUnsub = () => {};
  const safeNext = (snap) => {
    if (epoch !== getSessionEpoch()) {
      wrappedUnsub();
      return;
    }
    callback?.(snap);
  };
  const safeError = (err) => {
    if (epoch !== getSessionEpoch()) {
      wrappedUnsub();
      return;
    }
    if (err?.code === 'permission-denied') {
      wrappedUnsub();
      emitRevocationSignal({
        code: 'permission-denied',
        reason: 'FIRESTORE_PERMISSION_DENIED',
        uid: auth?.currentUser?.uid || null,
        message: err?.message || 'Access revoked.'
      });
    }
    errorCallback?.(err);
  };
  const rawUnsub = queryOrRef.onSnapshot(safeNext, safeError);
  wrappedUnsub = registerSnapshotUnsubscribe(rawUnsub);
  return wrappedUnsub;
}

/**
 * Modular-style query builders over the compat SDK.
 *
 * Needed so callers can constrain a collection read. Under the hardened rules an
 * unconstrained read of `users` is rejected outright - a coach must ask only for
 * students in their own classes. See CoachDashboard.loadData.
 */
export function query(ref, ...constraints) {
  return constraints.reduce((q, apply) => apply(q), ref);
}

export function where(field, op, value) {
  return (q) => q.where(field, op, value);
}

export function orderBy(field, direction = 'asc') {
  return (q) => q.orderBy(field, direction);
}

export function limit(n) {
  return (q) => q.limit(n);
}

/**
 * Custom claims from the signed-in user's ID token.
 *
 * `role` and `classIds` live here rather than in Firestore: a claim is signed by
 * Firebase Auth and cannot be forged or edited by the client, and reading it
 * costs no document reads. Claims are set by scripts/grant-coach.js and refresh
 * on next sign-in, or immediately with forceRefresh.
 */
export async function getAuthClaims(forceRefresh = false) {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const result = await user.getIdTokenResult(forceRefresh);
    return result?.claims || {};
  } catch (err) {
    console.warn('[Firebase] Could not read auth claims:', err.message);
    return {};
  }
}

export { auth, db, storage };

// Student provisioning must use the authenticated server route. Never create a
// secondary client Auth session: that bypasses coach authorization and leaves
// class assignment and partial-account cleanup to the browser.
export async function registerStudentAccount(student) {
  if (!student || typeof student !== 'object' || Array.isArray(student)) {
    throw new Error('Use the student invitation form with a verified class.');
  }
  const { schoolRequest } = await import('./services/api/apiClient.js');
  return schoolRequest('POST', '/api/coach/students', { body: student });
}
