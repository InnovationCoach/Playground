// @vitest-environment jsdom
/** Chats, goals and stages must never look empty, lost or started when they are not. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({}));
vi.mock('../src/firebase.js', () => ({
  db: {}, auth: { currentUser: null }, storage: {}, usingEmulators: false, serverTimestamp: () => 0, increment: (n) => n, getAuthClaims: async () => ({}),
  collection: (_db, path) => path, doc: (_db, ...p) => p.join('/'), query: (ref) => ref, where: () => null, orderBy: () => null,
  getDoc: (ref) => io.getDoc(ref), getDocs: async () => ({ docs: [], forEach() {} }), setDoc: (...a) => io.setDoc(...a), updateDoc: async () => {}, addDoc: async () => ({ id: 'x' }), deleteDoc: async () => {},
  onSnapshot: (ref, next) => { io.listen[ref] = next; return () => {}; }
}));
vi.mock('../src/app/AuthProvider.jsx', () => ({ useAuth: () => ({ user: io.user }) }));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: 'en', t: (k) => k }) }));
vi.mock('../src/services/coachRoster.js', () => ({ fetchCoachRoster: (...a) => io.roster(...a) }));

const { ConversationList } = await import('../src/features/messages/ConversationList.jsx');
const { ConversationView } = await import('../src/features/messages/ConversationView.jsx');
const { conversationTitle, needsStudentName } = await import('../src/features/messages/messageModel.js');
const { GoalsPage } = await import('../src/features/goals/GoalsPage.jsx');
const { planStorageKey } = await import('../src/features/goals/useGoalPlan.js');
const { hydratePlan } = await import('../src/features/goals/goalPlan.js');
const { ProgramDetail } = await import('../src/features/pbl/programs/ProgramDetail.jsx');
const { programById } = await import('../src/features/pbl/programs/catalog.js');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = () => {};
let host, root;
const render = (el) => act(async () => root.render(el));
const tell = (ref, value) => act(async () => io.listen[ref](value));
const docs = (rows) => ({ docs: rows.map(({ id, ...d }) => ({ id, data: () => d })) });
const text = () => host.textContent;
beforeEach(() => {
  localStorage.clear();
  Object.assign(io, { listen: {}, user: { uid: `coach-${Math.random()}` }, roster: vi.fn(async () => [{ uid: 's1', displayName: 'Charlie Day' }]), setDoc: vi.fn(async () => {}), getDoc: vi.fn(async () => ({ exists: false, data: () => ({}) })) });
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
});
afterEach(async () => { vi.useRealTimers(); await act(async () => root.unmount()); host.remove(); });

describe('chat names', () => {
  const chat = (extra = {}) => ({ id: 'c1', type: 'direct', coachId: io.user.uid, studentId: 's1', participantIds: [io.user.uid, 's1'], ...extra });
  it('uses the saved name, then the student\'s last message, then the class list', () => {
    const me = io.user.uid;
    expect(conversationTitle(chat({ studentName: 'Mia' }), me, { s1: 'Other' })).toBe('Mia');
    expect(conversationTitle(chat({ lastSenderId: 's1', lastSenderName: 'Charlie' }), me)).toBe('Charlie');
    expect(conversationTitle(chat({ lastSenderId: me, lastSenderName: 'Coach Sam' }), me, { s1: 'Charlie Day' })).toBe('Charlie Day');
    expect(conversationTitle(chat({ studentName: 'Student' }), me, { s1: 'Charlie Day' })).toBe('Charlie Day');
    expect(conversationTitle(chat(), me)).toBe('Student');
    expect(needsStudentName(chat(), 's1')).toBe(false);
  });
  it('names an old chat in the list, and finds it by that name', async () => {
    await render(<ConversationList userRole="coach" />);
    expect(text()).toContain('Loading conversations');
    await tell('conversations', docs([chat()]));
    expect(host.querySelector('.ms-item strong').textContent).toBe('Charlie Day');
    expect(io.roster).toHaveBeenCalledTimes(1);
  });
  it('asks for the class list only when a name is missing, and keeps working when it fails', async () => {
    await render(<ConversationList userRole="coach" />);
    await tell('conversations', docs([chat({ studentName: 'Mia' })]));
    expect(io.roster).not.toHaveBeenCalled();
    io.roster.mockRejectedValue(new Error('offline'));
    await tell('conversations', docs([chat()]));
    expect(host.querySelector('.ms-item strong').textContent).toBe('Student');
  });
  it('says a chat is loading before it says it is empty', async () => {
    await render(<ConversationView conversationId="c1" role="coach" />);
    await tell('conversations/c1', { exists: true, id: 'c1', data: () => chat({ studentName: 'Mia' }) });
    expect(text()).toContain('Loading messages');
    expect(text()).not.toContain('This is the start');
    await tell('conversations/c1/messages', docs([]));
    expect(text()).toContain('This is the start of your conversation with Mia');
    expect(text()).not.toContain('Loading messages');
  });
});

describe('goals', () => {
  const plan = (explore, updatedAt, steps = []) => hydratePlan({ version: 3, updatedAt, goals: [{ id: 'g1', category: 'academic', explore, steps }] });
  const account = (goalPlan) => ({ exists: true, data: () => ({ goalPlan }) });
  it('shows no counts until the goals have loaded', async () => {
    const waiting = [], answer = (v) => waiting.forEach((r) => r(v)); // more than one part of the page reads the account
    io.getDoc.mockImplementation((ref) => (ref === 'users/u1' ? new Promise((r) => { waiting.push(r); }) : Promise.resolve({ exists: false, data: () => ({}) })));
    await render(<GoalsPage uid="u1" displayName="Yuri" />);
    expect(text()).toContain('Loading your goals');
    expect(text()).not.toMatch(/0\/0|0 active|0 Active|Start with one goal/);
    await act(async () => answer(account(plan('Learn fractions', 5))));
    expect(text()).toContain('1 Active');
    expect(text()).toContain('No milestones yet');
    expect(text()).not.toContain('0/0');
  });
  it('says so when goals cannot be loaded, offers another try, and never saves an empty list over them', async () => {
    io.getDoc.mockRejectedValue(new Error('offline'));
    await render(<GoalsPage uid="u1" displayName="Yuri" />);
    expect(host.querySelector('[role=alert]').textContent).toMatch(/could not be loaded/);
    expect(text()).not.toMatch(/0\/0|0 Active/);
    io.getDoc.mockResolvedValue(account(plan('Learn fractions', 5)));
    await act(async () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Try again').click());
    expect(text()).toContain('1 Active');
    expect(io.setDoc).not.toHaveBeenCalled();
  });
  it('does not save an older copy on this device over newer goals in the account', async () => {
    vi.useFakeTimers();
    localStorage.setItem(planStorageKey('u1'), JSON.stringify(plan('Old goal', 1)));
    const waiting = [], answer = (v) => waiting.forEach((r) => r(v)); // more than one part of the page reads the account
    io.getDoc.mockImplementation((ref) => (ref === 'users/u1' ? new Promise((r) => { waiting.push(r); }) : Promise.resolve({ exists: false, data: () => ({}) })));
    await render(<GoalsPage uid="u1" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(io.setDoc).not.toHaveBeenCalled();
    await act(async () => answer(account(plan('New goal', 9))));
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    const saves = io.setDoc.mock.calls.filter(([ref]) => ref === 'users/u1');
    expect(saves.length).toBeGreaterThan(0);
    for (const [, data] of saves) expect(data.goalPlan.goals[0].explore).toBe('New goal');
  });
  it('does not save this device\'s copy over the account when the account could not be read, and saves again once it can', async () => {
    vi.useFakeTimers();
    localStorage.setItem(planStorageKey('u1'), JSON.stringify(plan('Old goal', 1)));
    io.getDoc.mockRejectedValue(new Error('offline'));
    await render(<GoalsPage uid="u1" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(text()).toContain('1 Active');
    expect(io.setDoc).not.toHaveBeenCalled();
    io.getDoc.mockResolvedValue(account(plan('New goal', 9)));
    await render(null);
    await render(<GoalsPage uid="u1" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    const saves = io.setDoc.mock.calls.filter(([ref]) => ref === 'users/u1');
    expect(saves.length).toBeGreaterThan(0);
    for (const [, data] of saves) expect(data.goalPlan.goals[0].explore).toBe('New goal');
  });
});

describe('stage status', () => {
  const id = 'kinetic-smart-energy-2026';
  const open = async (progress) => {
    if (progress) localStorage.setItem(`hearisland.pblProgram.v1:u1:${id}`, JSON.stringify({ version: 1, programId: id, sessionKeys: 'course', sessions: {}, tools: {}, badges: [], updatedAt: 9, ...progress }));
    await render(<ProgramDetail programId={id} section="plan" uid="u1" isCoach={false} />);
  };
  const stages = () => [...host.querySelectorAll('.pg-stepper-item')];
  const labels = () => stages().map((s) => s.querySelector('.pg-stepper-status').textContent);
  const look = (n) => act(async () => stages()[n].querySelector('button').click());
  it('does not call a stage started because it was opened', async () => {
    await open();
    expect(labels().slice(0, 3)).toEqual(['Start here', 'Preview', 'Preview']);
    await look(4);
    expect(stages()[4].querySelector('[aria-current=step]')).not.toBeNull();
    expect(labels()).toEqual(['Start here', ...Array(6).fill('Preview')]);
  });
  it('keeps "In progress" on the stage being worked on while others are viewed', async () => {
    const first = programById(id).phases[0].sessions.map((s) => [s.sessionNumber, { done: true }]);
    await open({ startedAt: 1, sessions: Object.fromEntries(first) });
    const want = ['Complete', 'In progress', 'Ready next', ...Array(4).fill('Preview')];
    expect(labels()).toEqual(want);
    await look(5); expect(labels()).toEqual(want);
    await look(0); expect(labels()).toEqual(want);
  });
});
