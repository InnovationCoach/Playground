// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-three/fiber', () => ({ Canvas: ({ children }) => <div>{children}</div>, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: ({ children }) => <div>{children}</div>, OrbitControls: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({
  MissionStage: () => <div data-testid="mission-stage" />,
  ROLE_COLORS: { engineer: '#f59e0b', scientist: '#22c55e', technologist: '#22d3ee', designer: '#f472b6', navigator: '#60a5fa', envoy: '#a78bfa' }
}));

import {
  PRESENCE_TTL_MS, addInvite, applyInviteReply, createCrewSession, createRemoteCrewTransport, isBusySession, startTasks
} from '../src/features/universe/playground/crewLink.js';
import { presenceStatus, useCrewLink } from '../src/features/universe/playground/useCrewLink.js';
import { CrewDeckModal, SWITCH_TO_AI_MS } from '../src/features/universe/playground/CrewDeckModal.jsx';
import {
  galaxyProgress, markLabDone, recordStormResult, setActiveGalaxy, setCharacter, setJourneyCrew, solveMissionMaths
} from '../src/features/universe/playground/journey.js';
import { missionMaths } from '../src/features/universe/playground/journeyMaths.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const ana = { id: 'u-ana', name: 'Ana L.' };
const ravi = { id: 'u-ravi', name: 'Ravi' };

describe('who can be invited', () => {
  it('keeps a captain alone in a forming crew available; anything more is busy', () => {
    const s = createCrewSession({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', captain: ana, captainRoleId: 'engineer' });
    expect(isBusySession(null)).toBe(false);
    expect(isBusySession(s)).toBe(false);
    const invited = addInvite(s, { toId: ravi.id, toName: ravi.name, roleId: 'scientist' }, 1000);
    expect(isBusySession(invited.session)).toBe(true);
    const joined = applyInviteReply(invited.session, { inviteId: invited.invite.inviteId, fromId: ravi.id, fromName: ravi.name, accept: true }, 2000);
    expect(isBusySession(joined.session)).toBe(true);
    expect(isBusySession(startTasks(s))).toBe(true);
    expect(presenceStatus(s, 'captain')).toBe('available');
    expect(presenceStatus(invited.session, 'captain')).toBe('busy');
    expect(presenceStatus({ crewId: 'c' }, 'member')).toBe('busy');
    expect(presenceStatus(null, null)).toBe('available');
  });

  it('keeps a learner listed long enough for a slowed background tab', () => {
    expect(PRESENCE_TTL_MS).toBe(35000);
  });
});

describe('remote transport', () => {
  it('reports each answered poll so a heartbeat can ride on it', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ events: [], cursor: 'c1' }) }));
    const t = createRemoteCrewTransport({ auth: { currentUser: { getIdToken: async () => 'tok' } }, fetchImpl, pollMs: 2000 });
    const onStatus = vi.fn();
    const onTick = vi.fn();
    t.start(onStatus, onTick);
    await vi.advanceTimersByTimeAsync(10);
    expect(onStatus).toHaveBeenCalledWith('online');
    expect(onTick).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(onTick).toHaveBeenCalledTimes(2);
    t.stop();
    vi.useRealTimers();
  });
});

/** A transport we control: start() waits for us to say it is online, like the real relay. */
function fakeTransport() {
  const listeners = new Set();
  const t = {
    sent: [], onStatus: null,
    start(onStatus) { t.onStatus = onStatus; onStatus('connecting'); },
    send(evt) { t.sent.push(evt); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    stop() {},
    deliver(evt) { listeners.forEach((fn) => fn(evt)); }
  };
  return t;
}

let host; let root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); });
const render = async (el) => { await act(async () => root.render(el)); };

describe('useCrewLink heartbeat and status', () => {
  let api;
  function Probe({ transport }) { api = useCrewLink(transport, ana); return null; }
  const presences = (t) => t.sent.filter((e) => e.type === 'presence').map((e) => e.status);

  it('beats as soon as the link is online and when the tab comes back into view', async () => {
    const t = fakeTransport();
    await render(<Probe transport={t} />);
    const before = presences(t).length;
    await act(async () => t.onStatus('online'));
    expect(presences(t).length).toBe(before + 1);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(presences(t).length).toBe(before + 2);
  });

  it('stays available with an empty crew, and turns busy once an invite goes out', async () => {
    const t = fakeTransport();
    await render(<Probe transport={t} />);
    await act(async () => t.onStatus('online'));
    await act(async () => { api.openCrew({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', roleId: 'engineer' }); });
    expect(presences(t).at(-1)).toBe('available');
    await act(async () => { api.invite(ravi, 'scientist'); });
    expect(presences(t).at(-1)).toBe('busy');
    expect(t.sent.some((e) => e.type === 'invite' && e.to === ravi.id)).toBe(true);
  });

  it('lets the captain hand a silent crewmate’s role to the AI crew', async () => {
    const t = fakeTransport();
    await render(<Probe transport={t} />);
    await act(async () => t.onStatus('online'));
    await act(async () => { api.openCrew({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', roleId: 'engineer' }); });
    await act(async () => { api.invite(ravi, 'scientist'); });
    const inv = Object.values(api.session.invites)[0];
    await act(async () => t.deliver({ type: 'invite-reply', from: ravi, to: ana.id, inviteId: inv.inviteId, crewId: api.session.crewId, accept: true }));
    expect(api.session.members.map((m) => m.userId)).toContain(ravi.id);
    await act(async () => { api.dropMembers([ravi.id]); });
    expect(api.session.members.map((m) => m.userId)).not.toContain(ravi.id);
    expect(t.sent.some((e) => e.type === 'leave' && e.to.includes(ravi.id))).toBe(true);
  });
});

describe('Crew Deck with the live link', () => {
  /** Lyra with the lab and storm done: the crew mission is next. */
  const crewNext = () => {
    let s = initialPlaygroundState('thalassa');
    s = setCharacter(s, 'kai');
    s = setActiveGalaxy(setJourneyCrew(s, 'lyra-spiral', 'engineer', []), 'lyra-spiral');
    s = markLabDone(s, 'lyra-spiral');
    s = recordStormResult(s, 'thalassa', { score: 80 });
    for (const step of ['lab', 'storm']) { const m = missionMaths('lyra-spiral', step); if (m) s = solveMissionMaths(s, m.id); }
    return s;
  };
  const link = (over = {}) => ({
    status: 'online', mode: null, session: null, peers: [], incoming: [], now: Date.now(), notice: null,
    openCrew: vi.fn(), setCaptainRole: vi.fn(), leave: vi.fn(), invite: vi.fn(), cancelInvite: vi.fn(), dropMembers: vi.fn(), startTasks: vi.fn(), ...over
  });
  const deck = (state, l, onClose = vi.fn()) => <CrewDeckModal state={state} onChange={vi.fn()} onClose={onClose} notify={vi.fn()} link={l} motion={false}
    journey={{ onLand: vi.fn(), onContinue: vi.fn(), onView: vi.fn() }} galaxyNames={{ 'lyra-spiral': 'Lyra Spiral' }} />;
  const button = (re) => [...document.body.querySelectorAll('button')].find((b) => re.test(b.textContent));

  it('opens the live crew when a landed galaxy goes straight to the crew step', async () => {
    const state = crewNext();
    expect(galaxyProgress(state, 'lyra-spiral').next.id).toBe('crew');
    const l = link();
    await render(deck(state, l));
    await act(async () => button(/Lyra Spiral/).click());
    expect(host.textContent).toContain('Online now in your class');
    expect(l.openCrew).toHaveBeenCalledWith(expect.objectContaining({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', roleId: 'engineer' }));
  });

  it('asks before closing when classmates are linked to the crew', async () => {
    const session = { ...createCrewSession({ missionId: 'crew-storm-shelter', galaxyId: 'lyra-spiral', captain: ana, captainRoleId: 'engineer' }) };
    session.members = [...session.members, { userId: ravi.id, name: 'Ravi', roleId: 'scientist', captain: false, done: false }];
    const l = link({ mode: 'captain', session });
    const onClose = vi.fn();
    await render(deck(crewNext(), l, onClose));
    await act(async () => document.body.querySelector('[aria-label="Close Crew Deck"]').click());
    expect(onClose).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Leave your crew?');
    expect(host.textContent).toContain('Ravi');
    await act(async () => button(/Stay with my crew/).click());
    expect(host.textContent).not.toContain('Leave your crew?');
    await act(async () => document.body.querySelector('[aria-label="Close Crew Deck"]').click());
    await act(async () => button(/Leave and end the crew/).click());
    expect(l.leave).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('pre-selects the explorer’s own role on the role step', async () => {
    let s = setCharacter(initialPlaygroundState('thalassa'), 'kai');
    await render(deck(s, null));
    await act(async () => button(/Lyra Spiral/).click());
    await act(async () => button(/Next: your role/).click());
    const picked = document.body.querySelector('.cd-role.is-picked');
    expect(picked).toBeTruthy();
    expect(host.textContent).toMatch(/is picked to match Kai/);
  });

  it('waits 45 seconds before offering to switch to the AI crew', () => {
    expect(SWITCH_TO_AI_MS).toBe(45000);
  });
});
