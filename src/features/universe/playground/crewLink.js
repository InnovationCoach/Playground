/**
 * Crew Link: learners on their own devices form one crew.
 *
 *  - Presence: while My Universe is open, each learner says "I'm here" every few seconds.
 *    Others see them in a live list for 35 seconds after their last heartbeat, long enough
 *    for a tab the browser slows down in the background.
 *  - Invites: the captain invites an online learner to one role. The invitee gets a
 *    notification and accepts or declines. Invites expire after 60 seconds.
 *  - Sync: the captain shares the crew (members, roles, phase). Members send their own
 *    answers back. The captain launches and shares the result with everyone.
 *
 * Everything travels as small events through a transport:
 *  - createLocalCrewTransport: BroadcastChannel between tabs on one computer (preview, tests).
 *  - createRemoteCrewTransport: the class relay API in
 *    docs/UNIVERSE-CREW-MISSIONS-CONTRACT-FOR-GEMINI.md. Until the server has it, the
 *    first call returns 404 and the transport reports `unavailable` and stops.
 *
 * This file holds no React. Names are first name plus last initial at most.
 */
import { API_CONTRACT_VERSION } from '../../../../shared/universe/index.js';

export const HEARTBEAT_MS = 5000;
export const PRESENCE_TTL_MS = 35000;
export const INVITE_TTL_MS = 60000;
export const EVENT_TYPES = ['presence', 'invite', 'invite-reply', 'invite-cancel', 'crew', 'answers', 'result', 'leave'];

export const newId = (prefix = 'id') => `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** First name plus last initial, no emails, max 24 characters. */
export function crewDisplayName(raw, fallback = 'Explorer') {
  const cleaned = String(raw || '').replace(/\S+@\S+/g, '').trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/);
  const first = parts[0].slice(0, 20);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1][0].toUpperCase()}.` : first;
}

/** Learners seen in the last 35 seconds, except me, sorted by name. */
export function livePeers(presence, meId, now = Date.now()) {
  return Object.values(presence || {})
    .filter((p) => p && p.id !== meId && now - p.at < PRESENCE_TTL_MS)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function isInviteLive(invite, now = Date.now()) {
  return Boolean(invite) && invite.expiresAt > now;
}

/* ---------- crew session (owned by the captain) ---------- */

/**
 * A captain alone in a crew that is still forming, with no invite out, can still be invited
 * by someone else: they show as available. Anything more than that shows as busy.
 */
export function isBusySession(s) {
  return Boolean(s && (s.phase !== 'forming' || s.members.some((m) => !m.captain) || Object.values(s.invites || {}).some((i) => i.status === 'pending')));
}

export function createCrewSession({ crewId = newId('crew'), missionId, galaxyId, captain, captainRoleId }) {
  return {
    crewId, missionId, galaxyId,
    captainId: captain.id, captainName: captain.name,
    members: [{ userId: captain.id, name: captain.name, roleId: captainRoleId, captain: true, done: false }],
    invites: {}, // inviteId -> { inviteId, toId, toName, roleId, status: 'pending'|'accepted'|'declined'|'expired'|'cancelled', expiresAt }
    phase: 'forming', // forming -> tasks -> done
    attempt: 0,
    failed: [], // task ids to redo on a retry
    result: null,
    rev: 0
  };
}

const bump = (s) => ({ ...s, rev: (s.rev || 0) + 1 });
export const roleTaken = (session, roleId) => session.members.some((m) => m.roleId === roleId);
export const memberOf = (session, userId) => session?.members.find((m) => m.userId === userId) || null;

export function setCaptainRole(session, roleId) {
  if (session.members.some((m) => !m.captain && m.roleId === roleId)) return session;
  return bump({ ...session, members: session.members.map((m) => (m.captain ? { ...m, roleId } : m)) });
}

export function addInvite(session, { inviteId = newId('inv'), toId, toName, roleId }, now = Date.now()) {
  if (roleTaken(session, roleId) || memberOf(session, toId)) return { session, invite: null };
  const pendingForPerson = Object.values(session.invites).some((i) => i.toId === toId && i.status === 'pending' && i.expiresAt > now);
  if (pendingForPerson) return { session, invite: null };
  const invite = { inviteId, toId, toName, roleId, status: 'pending', expiresAt: now + INVITE_TTL_MS };
  return { session: bump({ ...session, invites: { ...session.invites, [inviteId]: invite } }), invite };
}

/** Applies an invitee's reply. A yes only counts while the invite is live and the role is free. */
export function applyInviteReply(session, { inviteId, fromId, fromName, accept }, now = Date.now()) {
  const inv = session.invites[inviteId];
  if (!inv || inv.toId !== fromId || inv.status !== 'pending') return { session, joined: false, reason: 'unknown-invite' };
  if (!isInviteLive(inv, now)) {
    return { session: bump({ ...session, invites: { ...session.invites, [inviteId]: { ...inv, status: 'expired' } } }), joined: false, reason: 'expired' };
  }
  if (!accept) return { session: bump({ ...session, invites: { ...session.invites, [inviteId]: { ...inv, status: 'declined' } } }), joined: false, reason: 'declined' };
  if (roleTaken(session, inv.roleId) || session.phase !== 'forming') {
    return { session: bump({ ...session, invites: { ...session.invites, [inviteId]: { ...inv, status: 'cancelled' } } }), joined: false, reason: 'role-taken' };
  }
  return {
    session: bump({
      ...session,
      invites: { ...session.invites, [inviteId]: { ...inv, status: 'accepted' } },
      members: [...session.members, { userId: fromId, name: fromName || inv.toName, roleId: inv.roleId, captain: false, done: false }]
    }),
    joined: true
  };
}

export function expireInvites(session, now = Date.now()) {
  let changed = false;
  const invites = Object.fromEntries(Object.entries(session.invites).map(([id, inv]) => {
    if (inv.status === 'pending' && inv.expiresAt <= now) { changed = true; return [id, { ...inv, status: 'expired' }]; }
    return [id, inv];
  }));
  return changed ? bump({ ...session, invites }) : session;
}

export function removeMember(session, userId) {
  if (!memberOf(session, userId) || userId === session.captainId) return session;
  return bump({ ...session, members: session.members.filter((m) => m.userId !== userId) });
}

export function startTasks(session, failed = []) {
  return bump({
    ...session,
    phase: 'tasks',
    attempt: failed.length ? session.attempt + 1 : session.attempt,
    failed,
    result: null,
    members: session.members.map((m) => ({ ...m, done: m.captain ? m.done : false }))
  });
}

export function markMemberDone(session, userId) {
  if (!memberOf(session, userId)) return session;
  return bump({ ...session, members: session.members.map((m) => (m.userId === userId ? { ...m, done: true } : m)) });
}

export function finishSession(session, result) {
  return bump({ ...session, phase: 'done', result });
}

/** Members (not the captain) who still owe answers this round. */
export function waitingOn(session) {
  return session.members.filter((m) => !m.captain && !m.done);
}

/** The crew members as Crew Deck crew entries (remote humans). */
export function remoteCrewEntries(session) {
  return (session?.members || []).filter((m) => !m.captain).map((m) => ({ name: m.name, roleId: m.roleId, kind: 'remote', userId: m.userId }));
}

/** Accepts an incoming event only if it is well-formed and meant for me (or for everyone). */
export function eventForMe(evt, meId) {
  if (!evt || typeof evt !== 'object' || !EVENT_TYPES.includes(evt.type) || !evt.from?.id) return false;
  if (evt.from.id === meId) return false;
  return !evt.to || evt.to === meId || (Array.isArray(evt.to) && evt.to.includes(meId));
}

/* ---------- transports ---------- */

/** Tabs on one computer. Each tab is a separate learner (for previews and tests). */
export function createLocalCrewTransport({ channel = 'spark-crew-link' } = {}) {
  let bc = null;
  const listeners = new Set();
  return {
    kind: 'local',
    start(onStatus) {
      if (typeof BroadcastChannel === 'undefined') { onStatus?.('unavailable'); return; }
      bc = new BroadcastChannel(channel);
      bc.onmessage = (e) => listeners.forEach((fn) => fn(e.data));
      onStatus?.('online');
    },
    send(evt) { bc?.postMessage(evt); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    stop() { bc?.close(); bc = null; listeners.clear(); }
  };
}

/**
 * The class relay API (see the contract doc). Polls for events every 2 seconds.
 * The server fills in `from` and checks `to` is a verified classmate, so a client cannot
 * pretend to be someone else or reach other classes.
 */
export function createRemoteCrewTransport({ auth, baseUrl = '', fetchImpl = globalThis.fetch, pollMs = 2000 } = {}) {
  const listeners = new Set();
  let cursor = null;
  let timer = null;
  let stopped = false;
  let status = 'connecting';
  let report = () => {};
  let onPoll = () => {};
  const headers = async () => {
    const token = await auth?.currentUser?.getIdToken?.();
    if (!token) return null;
    return { 'Content-Type': 'application/json', 'X-Universe-Contract-Version': API_CONTRACT_VERSION, Authorization: `Bearer ${token}` };
  };
  const setStatus = (s) => { if (s !== status) { status = s; report(s); } };
  const poll = async () => {
    if (stopped) return;
    try {
      const h = await headers();
      if (!h) { setStatus('unavailable'); return; }
      const res = await fetchImpl(`${baseUrl}/api/universe/crew/events${cursor ? `?since=${encodeURIComponent(cursor)}` : ''}`, { headers: h });
      if (res.status === 404 || res.status === 501) { setStatus('unavailable'); return; } // not switched on: stop for this visit
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      cursor = data?.cursor ?? cursor;
      (Array.isArray(data?.events) ? data.events : []).forEach((evt) => listeners.forEach((fn) => fn(evt)));
      setStatus('online');
      onPoll();
    } catch {
      setStatus('offline');
    }
    if (!stopped) timer = setTimeout(poll, status === 'offline' ? pollMs * 3 : pollMs);
  };
  return {
    kind: 'remote',
    /** onTick runs after every answered poll, so a heartbeat can ride on it in a throttled background tab. */
    start(onStatus, onTick) { report = onStatus || report; onPoll = onTick || onPoll; stopped = false; report('connecting'); poll(); },
    async send(evt) {
      // Nothing is posted until the relay has answered a poll, so a server without the API never gets writes.
      if (status !== 'online') return;
      try {
        const h = await headers();
        if (!h) return;
        await fetchImpl(`${baseUrl}/api/universe/crew/events`, { method: 'POST', headers: h, body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, event: evt }) });
      } catch { /* the next heartbeat or snapshot repeats the state */ }
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    stop() { stopped = true; clearTimeout(timer); listeners.clear(); }
  };
}
