import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HEARTBEAT_MS, addInvite, applyInviteReply, createCrewSession, eventForMe, expireInvites, finishSession,
  isBusySession, isInviteLive, livePeers, markMemberDone, memberOf, removeMember, setCaptainRole, startTasks
} from './crewLink.js';

/** What my presence says: a member is busy; a captain only once the crew has someone, an invite out, or has started. */
export function presenceStatus(session, mode) {
  if (!session || !mode) return 'available';
  if (mode === 'member') return 'busy';
  return isBusySession(session) ? 'busy' : 'available';
}

/**
 * Keeps one learner connected to their class crew link while My Universe is open:
 * presence, incoming invites (the notification), and the crew they captain or joined.
 * `transport` comes from crewLink.js; pass null to switch the link off.
 */
export function useCrewLink(transport, me) {
  const [status, setStatus] = useState(transport ? 'connecting' : 'off');
  const [presence, setPresence] = useState({});
  const [incoming, setIncoming] = useState([]); // invites sent to me
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState(null); // 'captain' | 'member' | null
  const [memberAnswers, setMemberAnswers] = useState({}); // captain: userId -> { taskId: value }
  const [notice, setNotice] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const ref = useRef({ session: null, mode: null });
  ref.current.session = session;
  ref.current.mode = mode;
  const meRef = useRef(me);
  meRef.current = me;

  const send = useCallback((evt) => transport?.send({ ...evt, from: { id: meRef.current.id, name: meRef.current.name }, at: Date.now() }), [transport]);

  // The captain shares every change with the crew members only.
  const share = useCallback((s) => {
    const to = s.members.filter((m) => !m.captain).map((m) => m.userId);
    if (to.length) send({ type: 'crew', to, crewId: s.crewId, session: s });
  }, [send]);

  const captainUpdate = useCallback((fn) => {
    const cur = ref.current.session;
    if (!cur || ref.current.mode !== 'captain') return null;
    const next = fn(cur);
    if (next !== cur) { ref.current.session = next; setSession(next); share(next); }
    return next;
  }, [share]);

  const onEvent = useCallback((evt) => {
    const meId = meRef.current.id;
    if (!eventForMe(evt, meId)) return;
    const cur = ref.current.session;
    const m = ref.current.mode;
    switch (evt.type) {
      case 'presence':
        setPresence((p) => {
          if (evt.status === 'offline') { const { [evt.from.id]: _gone, ...rest } = p; return rest; }
          return { ...p, [evt.from.id]: { id: evt.from.id, name: evt.from.name, status: evt.status || 'available', at: Date.now() } };
        });
        break;
      case 'invite':
        if (isInviteLive(evt)) setIncoming((list) => [...list.filter((i) => i.inviteId !== evt.inviteId), { ...evt, captainName: evt.from.name, captainId: evt.from.id }]);
        break;
      case 'invite-cancel':
        setIncoming((list) => list.filter((i) => i.inviteId !== evt.inviteId));
        break;
      case 'invite-reply':
        if (m === 'captain' && cur?.crewId === evt.crewId) {
          const out = applyInviteReply(cur, { inviteId: evt.inviteId, fromId: evt.from.id, fromName: evt.from.name, accept: evt.accept });
          if (out.session !== cur) { ref.current.session = out.session; setSession(out.session); share(out.session); }
          if (!out.joined && out.reason === 'declined') setNotice(`${evt.from.name} said no thanks.`);
          if (out.joined) setNotice(`${evt.from.name} joined your crew.`);
        }
        break;
      case 'crew':
        if (m === 'member' && cur?.crewId === evt.crewId) {
          if (!memberOf(evt.session, meId)) { setSession(null); setMode(null); setNotice('That spot was filled before you joined.'); }
          else setSession(evt.session);
        }
        break;
      case 'answers':
        if (m === 'captain' && cur?.crewId === evt.crewId && memberOf(cur, evt.from.id)) {
          const mine = memberOf(cur, evt.from.id);
          const allowed = Object.fromEntries(Object.entries(evt.answers || {}).filter(([id]) => id.startsWith(`${mine.roleId}-`)));
          setMemberAnswers((a) => ({ ...a, [evt.from.id]: { ...(a[evt.from.id] || {}), ...allowed } }));
          const next = markMemberDone(cur, evt.from.id);
          ref.current.session = next; setSession(next); share(next);
        }
        break;
      case 'leave':
        if (m === 'captain' && cur?.crewId === evt.crewId) {
          const next = removeMember(cur, evt.from.id);
          if (next !== cur) { ref.current.session = next; setSession(next); share(next); setNotice(`${evt.from.name} left the crew.`); }
        } else if (m === 'member' && cur?.crewId === evt.crewId && evt.from.id === cur.captainId) {
          setSession(null); setMode(null); setNotice(`${evt.from.name} ended the crew.`);
        }
        setIncoming((list) => list.filter((i) => i.crewId !== evt.crewId || i.captainId !== evt.from.id));
        break;
      default:
    }
  }, [share]);

  // Heartbeat. Sent on a timer, as soon as the link is online, when the tab comes back into view,
  // and after each answered poll if the timer fell behind (browsers slow timers in background tabs).
  const lastBeat = useRef(0);
  const beat = useCallback(() => {
    lastBeat.current = Date.now();
    send({ type: 'presence', status: presenceStatus(ref.current.session, ref.current.mode) });
  }, [send]);

  // Connect, listen and send a heartbeat.
  useEffect(() => {
    if (!transport || !me?.id) { setStatus('off'); return undefined; }
    const off = transport.subscribe(onEvent);
    const onStatus = (st) => { setStatus(st); if (st === 'online') beat(); };
    const onTick = () => { if (Date.now() - lastBeat.current >= HEARTBEAT_MS) beat(); };
    transport.start(onStatus, onTick);
    beat();
    const t = setInterval(() => { beat(); setNow(Date.now()); }, HEARTBEAT_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const onVisible = () => { if (typeof document !== 'undefined' && document.visibilityState === 'visible') { beat(); setNow(Date.now()); } };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t); clearInterval(tick);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      send({ type: 'presence', status: 'offline' });
      off(); transport.stop();
    };
  }, [transport, me?.id, onEvent, send, beat]);

  // Tell the class straight away when I become busy or free again.
  const myStatus = presenceStatus(session, mode);
  const sentStatus = useRef(myStatus);
  useEffect(() => {
    if (sentStatus.current === myStatus) return;
    sentStatus.current = myStatus;
    if (transport && me?.id) beat();
  }, [myStatus, transport, me?.id, beat]);

  // Invites run out after 60 seconds on both ends.
  useEffect(() => {
    setIncoming((list) => (list.some((i) => !isInviteLive(i, now)) ? list.filter((i) => isInviteLive(i, now)) : list));
    if (ref.current.mode === 'captain') captainUpdate((s) => expireInvites(s, now));
  }, [now, captainUpdate]);

  const peers = useMemo(() => livePeers(presence, me?.id, now), [presence, me?.id, now]);

  const api = {
    me, status, peers, incoming, session, mode, memberAnswers, notice, now,
    clearNotice: () => setNotice(null),

    /** Captain: open a crew for a mission. */
    openCrew({ missionId, galaxyId, roleId }) {
      const s = createCrewSession({ missionId, galaxyId, captain: meRef.current, captainRoleId: roleId });
      ref.current.session = s; ref.current.mode = 'captain';
      setSession(s); setMode('captain'); setMemberAnswers({});
      return s;
    },
    setCaptainRole(roleId) { captainUpdate((s) => setCaptainRole(s, roleId)); },
    invite(peer, roleId) {
      let sent = null;
      captainUpdate((s) => {
        const out = addInvite(s, { toId: peer.id, toName: peer.name, roleId });
        sent = out.invite;
        return out.session;
      });
      const s = ref.current.session;
      if (sent && s) send({ type: 'invite', to: peer.id, inviteId: sent.inviteId, crewId: s.crewId, missionId: s.missionId, galaxyId: s.galaxyId, roleId, expiresAt: sent.expiresAt });
      return Boolean(sent);
    },
    cancelInvite(inviteId) {
      const inv = ref.current.session?.invites[inviteId];
      if (!inv) return;
      captainUpdate((s) => ({ ...s, rev: s.rev + 1, invites: { ...s.invites, [inviteId]: { ...inv, status: 'cancelled' } } }));
      send({ type: 'invite-cancel', to: inv.toId, inviteId });
    },
    /** Invitee: answer the notification. */
    reply(invite, accept) {
      setIncoming((list) => list.filter((i) => i.inviteId !== invite.inviteId));
      send({ type: 'invite-reply', to: invite.captainId, inviteId: invite.inviteId, crewId: invite.crewId, accept });
      if (accept) {
        // Wait for the captain's crew snapshot; until then show the mission we were invited to.
        const pending = { crewId: invite.crewId, missionId: invite.missionId, galaxyId: invite.galaxyId, captainId: invite.captainId, captainName: invite.captainName, members: [], invites: {}, phase: 'joining', attempt: 0, failed: [], result: null, rev: -1 };
        ref.current.session = pending; ref.current.mode = 'member';
        setSession(pending); setMode('member');
      }
    },
    startTasks(failed = []) { captainUpdate((s) => startTasks(s, failed)); if (failed.length) setMemberAnswers((a) => Object.fromEntries(Object.entries(a).map(([uid, ans]) => [uid, Object.fromEntries(Object.entries(ans).filter(([id]) => !failed.includes(id)))]))); },
    /** Member: send my answers to the captain. */
    submitAnswers(answers) {
      const s = ref.current.session;
      if (!s || ref.current.mode !== 'member') return;
      send({ type: 'answers', to: s.captainId, crewId: s.crewId, answers });
      setSession({ ...s, members: s.members.map((m) => (m.userId === meRef.current.id ? { ...m, done: true } : m)) });
    },
    finish(result) { captainUpdate((s) => finishSession(s, result)); },
    /** Captain: crewmates who never sent answers are dropped, and the AI crew takes their roles. */
    dropMembers(userIds) {
      const s = ref.current.session;
      if (!s || ref.current.mode !== 'captain' || !userIds?.length) return;
      captainUpdate((cur) => userIds.reduce((acc, id) => removeMember(acc, id), cur));
      send({ type: 'leave', to: userIds, crewId: s.crewId });
    },
    leave() {
      const s = ref.current.session;
      const m = ref.current.mode;
      if (s && m === 'captain') {
        const to = [...s.members.filter((x) => !x.captain).map((x) => x.userId), ...Object.values(s.invites).filter((i) => i.status === 'pending').map((i) => i.toId)];
        if (to.length) send({ type: 'leave', to, crewId: s.crewId });
      } else if (s && m === 'member') {
        send({ type: 'leave', to: s.captainId, crewId: s.crewId });
      }
      ref.current.session = null; ref.current.mode = null;
      setSession(null); setMode(null); setMemberAnswers({});
    }
  };
  return api;
}
