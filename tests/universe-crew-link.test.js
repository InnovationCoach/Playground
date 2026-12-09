import { describe, expect, it, vi } from 'vitest';
import {
  INVITE_TTL_MS, addInvite, applyInviteReply, createCrewSession, createLocalCrewTransport, createRemoteCrewTransport,
  crewDisplayName, eventForMe, expireInvites, livePeers, markMemberDone, remoteCrewEntries, startTasks, waitingOn
} from '../src/features/universe/playground/crewLink.js';
import { assembleCrew } from '../src/features/universe/playground/crewMissions.js';

const ana = { id: 'u-ana', name: 'Ana L.' };
const ravi = { id: 'u-ravi', name: 'Ravi' };
const kim = { id: 'u-kim', name: 'Kim' };
const T = 1_000_000;

describe('crew link', () => {
  it('shows only learners seen in the last 35 seconds, never me, by first name and initial', () => {
    expect(crewDisplayName('Ana Lopez ana@school.org')).toBe('Ana L.');
    // 20 s covers a background tab whose timer the browser has slowed; 40 s is gone.
    const presence = { a: { id: 'u-ana', name: 'Ana L.', at: T }, r: { id: 'u-ravi', name: 'Ravi', at: T - 20000 }, k: { id: 'u-kim', name: 'Kim', at: T - 40000 } };
    expect(livePeers(presence, 'u-ana', T).map((p) => p.name)).toEqual(['Ravi']);
  });

  it('invites, accepts and adds the member to the chosen role', () => {
    let s = createCrewSession({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', captain: ana, captainRoleId: 'engineer' });
    const sent = addInvite(s, { toId: ravi.id, toName: ravi.name, roleId: 'navigator' }, T);
    expect(sent.invite).toBeTruthy();
    // A second invite to the same person, or for a taken role, is refused.
    expect(addInvite(sent.session, { toId: ravi.id, toName: ravi.name, roleId: 'designer' }, T).invite).toBeNull();
    expect(addInvite(sent.session, { toId: kim.id, toName: kim.name, roleId: 'engineer' }, T).invite).toBeNull();
    s = applyInviteReply(sent.session, { inviteId: sent.invite.inviteId, fromId: ravi.id, fromName: ravi.name, accept: true }, T + 1000).session;
    expect(s.members.map((m) => m.roleId)).toEqual(['engineer', 'navigator']);
    const crew = assembleCrew('engineer', remoteCrewEntries(s));
    expect(crew.find((m) => m.roleId === 'navigator')).toMatchObject({ kind: 'remote', name: 'Ravi', userId: ravi.id });
    expect(crew.filter((m) => m.kind === 'ai')).toHaveLength(4);
  });

  it('handles decline, expiry, someone else replying, and a role filled meanwhile', () => {
    const s0 = createCrewSession({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', captain: ana, captainRoleId: 'engineer' });
    const a = addInvite(s0, { toId: ravi.id, toName: ravi.name, roleId: 'navigator' }, T);
    expect(applyInviteReply(a.session, { inviteId: a.invite.inviteId, fromId: ravi.id, accept: false }, T).reason).toBe('declined');
    expect(applyInviteReply(a.session, { inviteId: a.invite.inviteId, fromId: kim.id, accept: true }, T).reason).toBe('unknown-invite');
    expect(applyInviteReply(a.session, { inviteId: a.invite.inviteId, fromId: ravi.id, accept: true }, T + INVITE_TTL_MS + 1).reason).toBe('expired');
    expect(expireInvites(a.session, T + INVITE_TTL_MS + 1).invites[a.invite.inviteId].status).toBe('expired');

    const b = addInvite(a.session, { toId: kim.id, toName: kim.name, roleId: 'designer' }, T);
    const kimIn = applyInviteReply(b.session, { inviteId: b.invite.inviteId, fromId: kim.id, accept: true }, T).session;
    const started = startTasks(kimIn);
    expect(applyInviteReply(started, { inviteId: a.invite.inviteId, fromId: ravi.id, accept: true }, T).reason).toBe('role-taken');
  });

  it('tracks who still owes answers, and a retry only resets the round', () => {
    let s = createCrewSession({ missionId: 'm', galaxyId: 'g', captain: ana, captainRoleId: 'engineer' });
    const inv = addInvite(s, { toId: ravi.id, toName: ravi.name, roleId: 'navigator' }, T);
    s = applyInviteReply(inv.session, { inviteId: inv.invite.inviteId, fromId: ravi.id, accept: true }, T).session;
    s = startTasks(s);
    expect(waitingOn(s).map((m) => m.userId)).toEqual([ravi.id]);
    s = markMemberDone(s, ravi.id);
    expect(waitingOn(s)).toHaveLength(0);
    s = startTasks(s, ['navigator-2']);
    expect(s).toMatchObject({ attempt: 1, failed: ['navigator-2'] });
    expect(waitingOn(s)).toHaveLength(1);
  });

  it('ignores events meant for someone else or sent by me', () => {
    expect(eventForMe({ type: 'invite', to: 'u-ravi', from: ana }, 'u-ravi')).toBe(true);
    expect(eventForMe({ type: 'invite', to: 'u-kim', from: ana }, 'u-ravi')).toBe(false);
    expect(eventForMe({ type: 'presence', from: ana }, 'u-ana')).toBe(false);
    expect(eventForMe({ type: 'hack', from: ana }, 'u-ravi')).toBe(false);
  });

  it('carries events between two learners on the local transport', async () => {
    const t1 = createLocalCrewTransport({ channel: 'crew-test' });
    const t2 = createLocalCrewTransport({ channel: 'crew-test' });
    t1.start(); t2.start();
    const got = new Promise((resolve) => t2.subscribe(resolve));
    t1.send({ type: 'invite', to: ravi.id, from: ana, inviteId: 'i1' });
    await expect(got).resolves.toMatchObject({ type: 'invite', inviteId: 'i1' });
    t1.stop(); t2.stop();
  });

  it('switches off quietly when the class relay is not on the server, and never posts', async () => {
    const fetchImpl = vi.fn(async () => ({ status: 404, ok: false, json: async () => ({}) }));
    const auth = { currentUser: { getIdToken: async () => 'token' } };
    const t = createRemoteCrewTransport({ auth, fetchImpl, pollMs: 10 });
    const statuses = [];
    t.start((st) => statuses.push(st));
    await new Promise((r) => setTimeout(r, 40));
    await t.send({ type: 'presence' });
    t.stop();
    expect(statuses).toContain('unavailable');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls.every(([, init]) => !init?.method)).toBe(true);
  });
});
