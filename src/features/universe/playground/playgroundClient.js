/**
 * Client persistence adapter for My Universe: Learner's Playground.
 * Hydrates from and syncs to /api/universe/playground when a signed-in Firebase
 * user is present; falls back silently to localStorage in offline/preview mode.
 */

import { API_CONTRACT_VERSION, UNIVERSE_SEASON } from '../../../../shared/universe/index.js';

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

/**
 * Servers (by baseUrl) that have answered with this season. Until one has, nothing is read from or
 * written to it, so a server still on an older season can't hand back old progress, and its saved
 * records are never overwritten before they are archived.
 */
const seasonReady = new Set();

export async function loadRemotePlaygroundState({ auth, baseUrl = '' } = {}) {
  try {
    const headers = await authHeaders(auth);
    if (!headers) return null;
    const res = await fetch(`${baseUrl}/api/universe/playground`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.season !== UNIVERSE_SEASON) {
      seasonReady.delete(baseUrl);
      return null;
    }
    seasonReady.add(baseUrl);
    return data.state || null;
  } catch {
    return null;
  }
}

async function onCurrentSeason({ auth, baseUrl }) {
  if (!seasonReady.has(baseUrl)) await loadRemotePlaygroundState({ auth, baseUrl });
  return seasonReady.has(baseUrl);
}

export async function saveRemotePlaygroundState({ auth, baseUrl = '', state } = {}) {
  try {
    const headers = await authHeaders(auth);
    if (!headers || !state || !(await onCurrentSeason({ auth, baseUrl }))) return false;
    const res = await fetch(`${baseUrl}/api/universe/playground/state`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, state })
    });
    return res.ok;
  } catch {
    return false;
  }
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
    if (!(await onCurrentSeason({ auth, baseUrl }))) return null;
    const res = await fetch(`${baseUrl}/api/universe/playground/aid`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON,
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
    if (!(await onCurrentSeason({ auth, baseUrl }))) return { status: 'unavailable' };
    const res = await fetch(`${baseUrl}/api/universe/playground/weekly-event`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, planetIds })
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
    if (!(await onCurrentSeason({ auth, baseUrl }))) return { status: 'unavailable' };
    const res = await fetch(`${baseUrl}/api/universe/playground/aid`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, targetPlanetId })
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
