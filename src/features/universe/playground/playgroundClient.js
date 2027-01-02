/**
 * Client persistence adapter for My Universe: Learner's Playground.
 * Hydrates from and syncs to /api/universe/playground when a signed-in Firebase
 * user is present; falls back silently to localStorage in offline/preview mode.
 */

import { API_CONTRACT_VERSION } from '../../../../shared/universe/index.js';

// The /api/universe transport guard rejects any PUT/POST without a matching contractVersion
// (400 CONTRACT_VERSION_UNSUPPORTED), so every save must carry it in the body and header.
const CONTRACT_HEADER = 'X-Universe-Contract-Version';

async function authHeaders(auth) {
  const headers = { 'Content-Type': 'application/json', [CONTRACT_HEADER]: API_CONTRACT_VERSION };
  const token = await auth?.currentUser?.getIdToken?.();
  if (!token) return null;
  headers.Authorization = `Bearer ${token}`;
  return headers;
}

/**
 * Optional NASA astronomy bulletin (offline archive data plus cached DONKI space weather).
 * Signed-in only; returns null when signed out, on any error, or if the route is not deployed.
 * The browser never calls api.nasa.gov: the server holds any key.
 */
export async function loadAstronomyBulletin({ auth, baseUrl = '', planetId = null } = {}) {
  try {
    const headers = await authHeaders(auth);
    if (!headers) return null;
    const q = planetId && /^[a-z0-9-]{1,40}$/.test(planetId) ? `?planetId=${encodeURIComponent(planetId)}` : '';
    const res = await fetch(`${baseUrl}/api/universe/playground/astronomy-bulletin${q}`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.bulletin && typeof data.bulletin === 'object' ? data.bulletin : null;
  } catch {
    return null;
  }
}

export async function loadRemotePlaygroundState({ auth, baseUrl = '', onLivingPlanet, onUnavailable = () => {} } = {}) {
  try {
    const headers = await authHeaders(auth);
    if (!headers) { onUnavailable(); return null; }
    const res = await fetch(`${baseUrl}/api/universe/playground`, { headers });
    if (!res.ok) { onUnavailable(); return null; }
    const data = await res.json();
    onLivingPlanet?.(data?.livingPlanets || [data?.livingPlanet].filter(Boolean), data?.canRegisterStewardship === true);
    return data?.state || null;
  } catch {
    onUnavailable();
    return null;
  }
}

/**
 * Saves go out one at a time, in the order they were made. The server refuses a save (409) when the
 * record changes while it is being written, so two saves at once could lose the newest work.
 * Every save is sent, because the server pays some credits from a single save.
 */
const SAVE_LIMIT_MS = 15000;
const RETRY_AFTER_MS = 250;
const saveQueues = new Map(); // one per learner: { waiting: [{ job, done: [resolve] }] }

async function putState({ auth, baseUrl, state, uid }) {
  const headers = await authHeaders(auth);
  // Another learner may have signed in on this device while the save was waiting.
  if (!headers || auth.currentUser?.uid !== uid) return 'refused';
  const res = await fetch(`${baseUrl}/api/universe/playground/state`, {
    method: 'PUT',
    headers,
    signal: globalThis.AbortSignal?.timeout?.(SAVE_LIMIT_MS),
    body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, state })
  });
  return res.ok ? 'saved' : res.status === 409 ? 'changed' : 'refused';
}

async function sendSave(job) {
  try {
    let result = await putState(job);
    if (result === 'changed') {
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      result = await putState(job);
    }
    return result;
  } catch {
    return 'offline';
  }
}

async function drain(key, queue) {
  while (queue.waiting.length) {
    const { job, done } = queue.waiting.shift();
    const result = await sendSave(job);
    done.forEach((resolve) => resolve(result === 'saved'));
    // With no connection, do not wait for each old save in turn: go straight to the newest.
    if (result === 'offline' && queue.waiting.length > 1) {
      const newest = queue.waiting.pop();
      newest.done.push(...queue.waiting.flatMap((item) => item.done));
      queue.waiting = [newest];
    }
  }
  saveQueues.delete(key);
}

/** Resolves to true when the server has stored this state, or a newer one that replaced it. */
export function saveRemotePlaygroundState({ auth, baseUrl = '', state } = {}) {
  if (!state || !auth?.currentUser) return Promise.resolve(false);
  const uid = auth.currentUser.uid;
  const key = `${baseUrl}|${uid}`;
  return new Promise((resolve) => {
    const item = { job: { auth, baseUrl, state, uid }, done: [resolve] };
    const queue = saveQueues.get(key);
    if (queue) { queue.waiting.push(item); return; }
    const started = { waiting: [item] };
    saveQueues.set(key, started);
    drain(key, started);
  });
}

export async function loadClassmatePlanets({ auth, baseUrl = '' } = {}) {
  try {
    const headers = await authHeaders(auth);
    if (!headers) return [];
    const res = await fetch(`${baseUrl}/api/universe/playground/classmates`, { headers });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.peers) ? data.peers : [];
  } catch {
    return [];
  }
}

export async function visitClassmatePlanet({ auth, baseUrl = '', peerId } = {}) {
  try {
    if (!peerId) return null;
    const headers = await authHeaders(auth);
    if (!headers) return null;
    const res = await fetch(`${baseUrl}/api/universe/playground/visit/${encodeURIComponent(peerId)}`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.visit || null;
  } catch {
    return null;
  }
}

export async function sendCoopAidRemote({ auth, baseUrl = '', targetPlanetId, targetPeerId = null } = {}) {
  try {
    if (!targetPlanetId) return null;
    const headers = await authHeaders(auth);
    if (!headers) return null;
    const res = await fetch(`${baseUrl}/api/universe/playground/aid`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        contractVersion: API_CONTRACT_VERSION,
        targetPlanetId,
        ...(targetPeerId ? { targetPeerId } : {})
      })
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Asks the server to run the Universe Creator's weekly event (next week, new hazards).
 * The server owns the week, so a signed-in learner never advances it on the device.
 * Returns { status: 'ok', state } | { status: 'too-soon' } | { status: 'unavailable' }.
 */
export async function runWeeklyEventRemote({ auth, baseUrl = '', planetIds } = {}) {
  try {
    if (!Array.isArray(planetIds) || planetIds.length === 0) return { status: 'unavailable' };
    const headers = await authHeaders(auth);
    if (!headers) return { status: 'unavailable' };
    const res = await fetch(`${baseUrl}/api/universe/playground/weekly-event`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, planetIds })
    });
    if (res.status === 429) return { status: 'too-soon' };
    if (!res.ok) return { status: 'unavailable' };
    const data = await res.json();
    return data?.ok && data.state ? { status: 'ok', state: data.state } : { status: 'unavailable' };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * Sends aid to a planet hit by this week's hazard. The server checks the stored hazard,
 * pays +10 once per planet per week and returns the new state.
 * Returns { status: 'ok', state, creditDelta } | { status: 'rejected', reason } | { status: 'unavailable' }.
 * reason is the server's error.details.reason: 'no-hazard', 'own-planet' or 'already-aided'.
 */
export async function sendHazardAidRemote({ auth, baseUrl = '', targetPlanetId } = {}) {
  try {
    if (!targetPlanetId) return { status: 'unavailable' };
    const headers = await authHeaders(auth);
    if (!headers) return { status: 'unavailable' };
    const res = await fetch(`${baseUrl}/api/universe/playground/aid`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, targetPlanetId })
    });
    if (res.status === 400 || res.status === 409) {
      const data = await res.json().catch(() => null);
      if (data?.error?.code !== 'AID_REJECTED') return { status: 'unavailable' };
      const fromDetails = data.error.details?.reason;
      const fromMessage = /Cannot send aid: ([a-z-]+)/.exec(data.error.message || '')?.[1];
      return { status: 'rejected', reason: fromDetails || fromMessage || (res.status === 409 ? 'already-aided' : 'no-hazard') };
    }
    if (!res.ok) return { status: 'unavailable' };
    const data = await res.json();
    return data?.ok && data.state
      ? { status: 'ok', state: data.state, creditDelta: Number(data.creditDelta) || 0 }
      : { status: 'unavailable' };
  } catch {
    return { status: 'unavailable' };
  }
}

export async function livingRequest({ auth, baseUrl, uid, planetId = 'thalassa' }, action = '', body) {
  if (auth?.currentUser?.uid !== uid) throw new Error('Sign in again to sync the base.');
  const headers = await authHeaders(auth);
  if (!headers || auth.currentUser?.uid !== uid) throw new Error('Sign in again to sync the base.');
  const query = planetId === 'thalassa' ? '' : '?planetId=' + encodeURIComponent(planetId);
  const res = await fetch(baseUrl + '/api/universe/playground/living' + action + query, {
    headers, method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(action === '/build' || action === '/personalise' ? 25000 : 12000),
    body: body ? JSON.stringify({ contractVersion: API_CONTRACT_VERSION, ...body }) : undefined
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Object.assign(new Error(typeof data.error === 'string' ? data.error : 'Cannot sync the base.'), { status: res.status });
  }
  const world = await res.json();
  if (!Number.isSafeInteger(world?.version)) throw new Error('Base sync unavailable.');
  return world;
}
