// @vitest-environment jsdom
import { readFileSync, readdirSync } from 'node:fs';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({}));
vi.mock('../src/firebase.js', () => ({ db: {}, auth: {}, usingEmulators: false, doc: (...a) => a, collection: (...a) => a, query: (...a) => a, orderBy: () => {}, limit: () => {}, where: () => {}, getDocs: async () => ({ docs: [], forEach() {} }), getDoc: async () => ({ exists: false }), setDoc: async () => {}, deleteDoc: async () => {}, onSnapshot: () => () => {} }));
vi.mock('../src/auth.js', () => ({ saveUserProfile: vi.fn(), createNote: vi.fn(), fetchNotes: async () => [], deleteNote: vi.fn() }));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: data.locale, t: (key) => key }) }));
vi.mock('../src/features/dashboard/dashboardStore.js', () => ({ logVisit: () => [], deviceStorage: () => ({ getItem: () => null }), useCloudProject: () => data.project, useDashboardPrefs: () => ({ prefs: { calm: data.calm }, update: data.update }) }));
vi.mock('../src/features/dashboard/useLearningCourses.js', () => ({ useLearningCourses: () => data.courses }));
vi.mock('../src/features/dashboard/useNextAction.js', async (original) => ({ ...(await original()), useMySubmissions: () => data.submissions }));
vi.mock('../src/features/goals/useGoalPlan.js', () => ({ useGoalPlan: () => data.goals }));
vi.mock('../src/features/edmentum/useEdmentumDashboard.js', () => ({ useEdmentumDashboard: () => data.edmentum }));
vi.mock('../src/features/messages/CoachHelp.jsx', () => ({ CoachHelp: () => <p>coach help</p> }));
vi.mock('../src/features/enrolment/JoinClassPanel.jsx', () => ({ JoinClassPanel: () => <div className="join-panel"><input /></div> }));
vi.mock('../src/features/shell/useLearnerAvatar.js', () => ({ useLearnerAvatar: () => null }));

import { hydratePlan } from '../src/features/goals/goalPlan.js';
import { SkylineShell } from '../src/features/skyline/SkylineShell.jsx';
import { greetingKey, latestFeedback, missionFor, moreGroups, nextInWeek, pictureFor, projectCard, skillWork, stageName, weekPlan } from '../src/features/skyline/skylineModel.js';
import { missionWords } from '../src/features/skyline/missions.js';
import { SKILLS } from '../src/features/futureSkills/content.js';
import { PROGRAMS, PUBLISHED_EXTRA_PROGRAMS } from '../src/features/pbl/programs/catalog.js';
import { LIBRARY_PROGRAMS } from '../src/features/pbl/programs/libraryProgramsData.js';
import { SKYLINE_TEXT } from '../src/features/skyline/skylineText.js';
import { learnsInSkyline, readDesign, showsCreative, showsSkyline, showsYoungUniverse, SKYLINE } from '../src/features/skyline/skylineSwitch.js';
import { evaluateLayoutSelection } from '../server/lib/layoutSelection.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-28';
const goal = (id, extra = {}, steps = []) => ({ id, explore: `Goal ${id}`, steps, supports: [], createdAt: 1, ...extra });
const step = (id, extra = {}) => ({ id, text: `Step ${id}`, done: false, ...extra });
const plan = (goals, extra = {}) => hydratePlan({ version: 2, updatedAt: 1, goals, ...extra });
const course = (id = 'net-zero-microgrid', extra = {}) => ({
  program: { id, title: `Project ${id}`, drivingQuestion: 'Can we cut demand?', phases: ['Audit', 'Sizing', 'Defence'].map((title, i) => ({ id: `p${i}`, title, sessions: [{ sessionNumber: i + 1 }] })) },
  summary: { done: 1, total: 3, pct: 33, next: { title: 'Compare batteries', phaseId: 'p1', sessionNumber: 2, activities: [] }, byPhase: { p0: { complete: true } } }, ...extra
});

describe('who sees Skyline', () => {
  // The server's own function answers here, so a change to it that breaks the app fails this test.
  const answer = (input) => ({ uid: 'a', layoutSelection: evaluateLayoutSelection({ role: 'student', ...input }) });
  const aged = (trustedAge, extra) => answer({ trustedAge, trustedAgeStatus: 'valid', ...extra });
  const cohort = (min, max) => answer({ trustedCohortStatus: 'valid', trustedAgeRange: { min, max } });
  const design = (session, role = 'student') => (showsSkyline({ contract: readDesign(session, 'a'), role, route: { screen: 'dashboard' } }) ? 'skyline' : 'current');

  it('is every learner, at every age the server accepts', () => {
    for (let age = 4; age <= 25; age += 1) for (const isPrimary of [true, false]) expect([age, design(aged(age, { isPrimary }))]).toEqual([age, 'skyline']);
    for (const [min, max] of [[6, 8], [6, 11], [11, 14], [13, 15], [15, 18], [19, 22]]) expect(design(cohort(min, max))).toBe('skyline');
  });
  it('is every learner whose age is unknown or whose answer is missing or damaged', () => {
    for (const session of [answer({}), answer({ hasUnverifiedAgeSignal: true }), null, undefined, 'text', {}, { uid: 'a' }, { uid: 'a', layoutSelection: 'older' }]) expect(design(session)).toBe('skyline');
  });
  it('replaces Explorer for a learner staff had placed there', () => {
    expect(design(aged(13, { staffOverride: 'lower-secondary' }))).toBe('skyline');
  });
  it('leaves out a learner staff kept on the current dashboard, for that account only', () => {
    for (const age of [9, 13, 16]) expect(design(aged(age, { staffOverride: 'existing' }))).toBe('current');
    expect(design({ ...aged(16, { staffOverride: 'existing' }), uid: 'b' })).toBe('skyline');
    expect(design({ uid: 'a', layoutOverride: 'existing', override: 'existing' })).toBe('skyline'); // profile fields never count
  });
  it('is never a coach, parent or admin', () => {
    for (const role of ['teacher', 'coach', 'parent', 'admin', 'supervisor', undefined]) expect(learnsInSkyline({ contract: SKYLINE, role })).toBe(false);
  });
  it('never sends a primary account to the older dashboard, which shows secondary work', () => {
    const at = (section, isPrimary) => ({ contract: SKYLINE, role: 'student', isPrimary, route: { screen: 'dashboard', section } });
    for (const section of ['learning', 'portfolio']) { expect(showsSkyline(at(section, true))).toBe(true); expect(showsSkyline(at(section, false))).toBe(false); }
    expect(showsSkyline(at('universe', true))).toBe(false);
    expect(showsYoungUniverse(at('universe', true))).toBe(true);
    expect(showsYoungUniverse(at('universe', false))).toBe(false);
  });
  it('gives Creative Space its own page, at its old address too, but not to a primary account', () => {
    const at = (section, isPrimary) => ({ contract: SKYLINE, role: 'student', isPrimary, route: { screen: 'dashboard', section } });
    for (const section of ['creative', 'portfolio']) { expect(showsCreative(at(section, false))).toBe(true); expect(showsCreative(at(section, true))).toBe(false); expect(showsSkyline(at(section, true))).toBe(true); }
    for (const section of [undefined, 'universe', 'learning']) expect(showsCreative(at(section, false))).toBe(false);
  });
  it('replaces only the front of My Dashboard', () => {
    for (const route of [null, { screen: 'courses' }, { screen: 'dashboard', section: 'universe' }]) expect(showsSkyline({ contract: SKYLINE, role: 'student', route })).toBe(false);
  });
});

describe('the week', () => {
  it('shows today and six more days, each dated item on its day', () => {
    const week = weekPlan(plan([goal('g1', { targetDate: '2027-01-02' }, [step('s1', { dueDate: '2026-12-29' })])]), TODAY);
    expect(week.days.map((d) => d.day)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(week.days[1].items).toMatchObject([{ text: 'Step s1', goal: 'Goal g1' }]);
    expect(week.days[5].items).toMatchObject([{ text: 'Goal g1', goal: null }]);
  });
  it('lists an undated step today, and a dated one only on its own day', () => {
    const week = weekPlan(plan([goal('g1', {}, [step('s1')]), goal('g2', {}, [step('s2', { dueDate: '2026-12-30' })])]), TODAY);
    expect(week.days[0].items.map((i) => i.text)).toEqual(['Step s1']);
    expect(week.days[2].items.map((i) => i.text)).toEqual(['Step s2']);
  });
  it('leaves out finished work, and work ticked today', () => {
    const week = weekPlan(plan([goal('g1', { done: true, targetDate: TODAY }), goal('g2', {}, [step('s1', { done: true, dueDate: TODAY })]), goal('g3', {}, [step('s2')])], { days: { [TODAY]: ['step:g3:s2'] } }), TODAY);
    expect(week.empty).toBe(true);
    expect(week.earlier).toEqual([]);
  });
  it('keeps unfinished work whose date has passed, oldest first', () => {
    const week = weekPlan(plan([goal('g1', { targetDate: '2026-12-20' }, [step('s1', { dueDate: '2026-12-10' })])]), TODAY);
    expect(week.earlier.map((i) => i.text)).toEqual(['Step s1', 'Goal g1']);
    expect(week.empty).toBe(true);
  });
  it('never invents anything for an empty or missing plan', () => {
    expect(weekPlan(plan([]), TODAY).empty).toBe(true);
    expect(weekPlan(null, TODAY).days).toHaveLength(7);
  });
  it('does not skip or repeat a day when the clocks change', () => {
    expect(new Set(weekPlan(plan([]), '2026-03-26').days.map((d) => d.day)).size).toBe(7);
    expect(new Set(weekPlan(plan([]), '2026-10-22').days.map((d) => d.day)).size).toBe(7);
  });
});

describe('cards', () => {
  it('names the stage a learner is in, or says why it cannot', () => {
    expect(projectCard(course()).stage).toEqual({ n: 2, total: 3, title: 'Sizing' });
    expect(projectCard(course('x', { summary: null })).status.kind).toBe('unstarted');
    expect(projectCard(course('x', { summary: null, needsRecheck: true })).status.kind).toBe('recheck');
    expect(projectCard(course('x', { summary: null, progressUnavailable: true })).status.kind).toBe('unavailable');
    expect(projectCard(course('x', { summary: { done: 3, total: 3, pct: 100, next: null, byPhase: {} } })).finished).toBe(true);
  });
  it('gives every program in the catalogue its own picture and plain words', () => {
    const programs = [...PROGRAMS, ...LIBRARY_PROGRAMS, ...PUBLISHED_EXTRA_PROGRAMS];
    const ids = [...new Set(programs.map((p) => p.id))];
    expect(ids.length).toBeGreaterThan(12);
    expect(ids.filter((id) => pictureFor(id) === pictureFor('unknown'))).toEqual([]);
    expect(new Set(ids.map(pictureFor)).size).toBe(ids.length);
    for (const program of programs) { const words = missionWords(program); expect(words.title && words.line && words.theme, program.id).toBeTruthy(); expect(words.title.length, words.title).toBeLessThan(50); }
  });
  it('calls a science picture an illustration, so no learner reads it as measured data', () => {
    for (const { id } of [...PROGRAMS, ...LIBRARY_PROGRAMS]) { const words = missionWords({ id }); expect(words.view, id).toBeTruthy(); if (words.view === 'studio') expect(words.parts?.length, id).toBeGreaterThan(3); if (words.view === 'science') expect(words.caption, id).toContain('Illustration'); }
  });
  it('keeps a coach’s own title and question for a program it does not know', () => {
    expect(missionWords({ id: 'mine', title: 'Our garden', drivingQuestion: 'What grows here?' })).toMatchObject({ title: 'Our garden', line: 'What grows here?', theme: '', learn: '' });
  });
  it('shares the campus picture between projects without their own', () => {
    expect(pictureFor('project-arachne')).not.toBe(pictureFor('net-zero-microgrid'));
    expect(pictureFor('unknown')).toBe(pictureFor('constructor'));
    expect(pictureFor('unknown')).toBe(pictureFor(undefined));
  });
  it('shows only feedback a coach has written', () => {
    expect(latestFeedback(null)).toBeNull();
    expect(latestFeedback([{ status: 'pending', coachFeedback: 'draft' }, { status: 'approved' }])).toBeNull();
    expect(latestFeedback([{ id: 1, status: 'revision_requested', coachFeedback: 'Add data' }]).id).toBe(1);
  });
  it('groups the More menu, with a real address each and no second Home', () => {
    const groups = moreGroups();
    expect(groups.map((g) => [g.id, g.items.map((i) => i.key)])).toEqual([['plan', ['goals', 'competencies']], ['create', ['creative', 'journey', 'pbl', 'canva']], ['explore', ['universe']], ['connect', ['messages', 'community']]]);
    expect(groups.flatMap((g) => g.items).every((i) => i.href?.startsWith('#/') && i.icon)).toBe(true);
  });
  it('shows the mission a step opens, and only that one', () => {
    const list = [course('a'), course('ab')];
    expect(missionFor({ href: '#/pbl/programs/ab/plan/stage-2' }, list).program.id).toBe('ab');
    expect(missionFor({ href: '#/goals' }, list)).toBeNull();
    expect(missionFor({}, list)).toBeNull();
  });
  it('names the next thing planned, or nothing', () => {
    expect(nextInWeek(weekPlan(plan([goal('g1', { targetDate: '2026-12-30' })]), TODAY))).toEqual({ n: 2, day: '2026-12-30', text: 'Goal g1' });
    expect(nextInWeek(weekPlan(plan([]), TODAY))).toBeNull();
  });
  it('lists work under the skills its stage practises, and invents none', () => {
    const work = skillWork(SKILLS, { evidence: [{ id: 'e1', phase: 'explore', title: 'Notes' }] }, [{ id: 'i1', phase: 'share', title: 'Talk' }, { id: 'i2', title: 'No stage' }]);
    for (const skill of SKILLS) expect(work[skill.id].map((w) => w.id)).toEqual([skill.phases.includes('explore') && 'e1', skill.phases.includes('share') && 'i1'].filter(Boolean));
    expect(Object.values(skillWork(SKILLS, null, undefined)).every((list) => list.length === 0)).toBe(true);
  });
  it('greets by the time of day', () => {
    expect([0, 11, 12, 17, 18, 23].map(greetingKey)).toEqual(['morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  });
  it('has the same words and blanks in all three languages', () => {
    const blanks = (text) => (text.match(/\{\w+\}/g) || []).sort();
    for (const lang of ['zh', 'th']) {
      expect(Object.keys(SKYLINE_TEXT[lang])).toEqual(Object.keys(SKYLINE_TEXT.en));
      for (const [key, text] of Object.entries(SKYLINE_TEXT.en)) expect(blanks(SKYLINE_TEXT[lang][key]), `${lang} ${key}`).toEqual(blanks(text));
    }
  });
});

it('shares no class name with another feature, whose styles would leak in', () => {
  const names = (css) => new Set((css.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.sky-[\w-]+/g) || []));
  const mine = names(readFileSync('src/features/skyline/skyline.css', 'utf8') + readFileSync('src/features/skyline/skylinePages.css', 'utf8'));
  expect(mine.size).toBeGreaterThan(20);
  const others = readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.css') && !f.includes('skyline'));
  for (const file of others) for (const name of names(readFileSync(`src/${file}`, 'utf8'))) expect(mine.has(name), `${name} in ${file}`).toBe(false);
  const used = readFileSync('src/features/skyline/SkylineShell.jsx', 'utf8').match(/(?<![\w-])sk-[a-z]+/g);
  expect(used).toBeNull();
});

describe('stage names', () => {
  it('leave out the author’s own numbers, the weeks and the long second half', () => {
    expect(stageName('Phase 2: DEFINE — Site Selection, System Specs & Feasibility Framing (Weeks 3–4)')).toBe('Define');
    expect(stageName('Phase 5 (Part A): TEST & ANALYZE — 1,000-Footstep Stress Test (Weeks 10–11)')).toBe('Test & analyze');
    expect(stageName('1. Explore — Week 1: Bipedal Balance')).toBe('Explore');
    expect(stageName('Stage 1 (Wks 1–2): Heatwave Recon & City Pulse')).toBe('Heatwave Recon & City Pulse');
    expect(stageName('Stage 2: Investigate solar energy')).toBe('Investigate solar energy');
    expect(stageName('Sizing')).toBe('Sizing');
    expect(stageName('Stage 5')).toBe('Stage 5');
  });
  it('are never empty or numbered twice in any published project', () => {
    for (const program of [...PROGRAMS, ...PUBLISHED_EXTRA_PROGRAMS, ...LIBRARY_PROGRAMS]) for (const phase of program.phases || []) {
      expect(stageName(phase.title), phase.title).toMatch(/^(?!(stage|phase)\s+\d)\S/i);
    }
  });
});

describe('the screen', () => {
  let host, root;
  const show = (props = {}) => act(async () => root.render(<SkylineShell uid="a" profile={{ displayName: 'Tom Adeyemi' }} classIds={['c1']} {...props} />));
  const openTool = (id) => act(async () => host.querySelector(`[data-tool=${id}]`).click());
  const section = (id) => host.querySelector(`[aria-labelledby="${id}"]`);
  beforeEach(() => {
    Object.assign(data, { locale: 'en', calm: false, update: vi.fn(), project: null, submissions: [], goals: { loaded: true, plan: plan([]) },
      courses: { state: 'ready', courses: [course()], warnings: [], retry: vi.fn() }, edmentum: { data: { providerStatus: 'not_connected', enrolledClasses: [] }, loading: false, refresh: vi.fn() } });
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

  it('gives a primary account its own page: Junior Explorers, and none of the secondary work', async () => {
    const open = vi.fn(), chatbot = window.senIntegration;
    window.senIntegration = { chatbot: {} }; // left behind by an older learner on a shared computer
    data.goals = { loaded: true, plan: plan([goal('g', {}, [step('s')])]) };
    await show({ isPrimary: true, onOpenActivity: open });
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('.sky-mission h2').textContent).toBe('Junior Explorers');
    await act(async () => host.querySelector('.ls-primary').click());
    expect(open).toHaveBeenCalledWith('junior');
    expect([...host.querySelectorAll('.ls-nav > a')].map((el) => el.getAttribute('href'))).toEqual(['#/dashboard', '#/courses', '#/dashboard/universe', '#/portfolio']);
    await act(async () => host.querySelector('.ls-more button').click());
    const links = [...host.querySelectorAll('a')].map((el) => el.getAttribute('href'));
    expect(links).toContain('#/messages');
    for (const no of ['#/goals', '#/pbl', '#/future-skills', '#/space', '#/community', '#/tinker']) expect(links.filter((href) => href.startsWith(no)), no).toEqual([]);
    expect(host.querySelector('.ls-help-menu')).toBeNull();
    expect(host.textContent).not.toMatch(/net-zero|Step s|help\.spark/);
    window.senIntegration = chatbot;
  });
  it('lets a primary account join a class, and keeps calm view free of pictures', async () => {
    data.calm = true;
    await show({ isPrimary: true, classIds: [] });
    expect(host.querySelector('.join-panel')).toBeTruthy();
    expect(host.querySelectorAll('img, picture')).toHaveLength(0);
  });
  it('has one heading, one next action and one main button', async () => {
    await show();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('.sky-mission h2').textContent).toBe('Project net-zero-microgrid');
    expect(host.querySelector('.sky-mission').textContent).toContain('Next: Compare batteries');
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
    expect(host.querySelector('.ls-primary').getAttribute('href')).toBe('#/pbl/programs/net-zero-microgrid/plan');
    expect(host.querySelector('h1').textContent).toMatch(/^Good (morning|afternoon|evening), Tom$/);
  });
  it('leads with the mission and keeps today’s goal step in one row under it', async () => {
    data.goals = { loaded: true, plan: plan([goal('g', {}, [step('s')])]) };
    await show();
    expect(host.querySelector('.sky-mission h2').textContent).toBe('Project net-zero-microgrid');
    expect(host.querySelector('.sky-mission').textContent).toContain('Stage 2 of 3: Sizing');
    expect(host.querySelector('.sky-mission .ls-primary').getAttribute('href')).toBe('#/pbl/programs/net-zero-microgrid/plan');
    expect(section('sky-also').querySelector('h2').textContent).toBe('Step s');
    expect(section('sky-also').querySelector('a').getAttribute('href')).toMatch(/^#\/goals/);
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
  });
  it('gives the goal step the main place when no project is waiting', async () => {
    data.goals = { loaded: true, plan: plan([goal('g', {}, [step('s')])]) }; data.courses = { ...data.courses, courses: [] };
    await show();
    expect(host.querySelector('.sky-mission h2').textContent).toBe('Step s');
    expect(section('sky-also')).toBeNull();
  });
  it('shows a mission once, not twice, when it already leads', async () => {
    await show();
    expect(section('sky-also')).toBeNull();
  });
  it('gives every menu item and link a place to go', async () => {
    await show();
    expect([...host.querySelectorAll('.ls-nav > a')].map((a) => a.getAttribute('href'))).toEqual(['#/dashboard', '#/courses', '#/portfolio', '#/future-skills']);
    expect(host.querySelector('.ls-nav [aria-current=page]').textContent).toBe('Today');
    expect([...host.querySelectorAll('a')].every((a) => a.getAttribute('href')?.startsWith('#'))).toBe(true);
  });
  it('says the stage in words; the bar and pictures are decoration', async () => {
    await show();
    expect(section('sky-next').textContent).toContain('Stage 2 of 3: Sizing');
    expect(host.querySelectorAll('.sky-mission .sky-parts .is-on')).toHaveLength(2);
    expect([...host.querySelectorAll('img')].every((img) => img.getAttribute('alt') === '')).toBe(true);
    expect(host.querySelector('.sky-parts').getAttribute('aria-hidden')).toBe('true');
  });
  it('leaves every picture out of calm view and keeps the words', async () => {
    data.calm = true;
    await show();
    expect(host.querySelectorAll('img, picture')).toHaveLength(0);
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
  });
  it('turns calm view on from the account menu', async () => {
    await show();
    await act(async () => host.querySelector('.ls-account button').click());
    await act(async () => host.querySelector('#sky-account [role=switch]').click());
    expect(data.update.mock.calls[0][0]({ other: 1 })).toEqual({ other: 1, calm: true });
  });
  it('keeps the learner\'s sky: one star a step, lit only when done, and the words say so', async () => {
    data.goals = { ...data.goals, loaded: true, plan: plan([goal('g', {}, [step('a', { done: true }), step('b')]), goal('h', {}, [step('c')])]) };
    await show();
    expect(host.querySelectorAll('.sky-stars g')).toHaveLength(3);
    expect(host.querySelectorAll('.sky-stars g[data-lit]')).toHaveLength(1);
    expect(host.querySelector('.sky-night').textContent).toContain('Every bright star is a step you finished.');
    expect([...host.querySelectorAll('.sky-night li')].map((li) => li.textContent)).toEqual(['Step a']);
  });
  it('invites a learner with no goals to set one, and draws no made-up stars', async () => {
    data.goals = { ...data.goals, loaded: true, plan: plan([]) };
    await show();
    expect(host.querySelector('.sky-stars')).toBeNull();
    expect(host.querySelector('.sky-night').textContent).toContain('Set a goal and its steps appear here');
  });
  it('waits for the plan instead of calling it empty', async () => {
    data.goals = { loaded: false, plan: plan([]) }; data.submissions = null;
    await show();
    expect(host.querySelector('[data-tool=week]').textContent).toContain('Loading your plan');
    await openTool('week');
    expect(section('sky-week').textContent).toContain('Loading your plan');
    expect(section('sky-week').textContent).not.toContain('Nothing has a date');
    await openTool('coach');
    expect(section('sky-coach').textContent).toContain('Loading your feedback');
  });
  it('offers a retry when projects fail, and does not say there are none', async () => {
    data.courses = { state: 'error', courses: [], warnings: ['Your courses could not be loaded. Please try again.'], retry: vi.fn() };
    await show();
    expect(host.querySelector('main').textContent).toContain('could not be loaded');
    await act(async () => host.querySelector('main .ls-retry').click());
    expect(data.courses.retry).toHaveBeenCalledTimes(1);
  });
  it('shows a coach’s words with a link to that work', async () => {
    data.submissions = [{ id: 1, status: 'approved', programId: 'net-zero-microgrid', milestoneTitle: 'Audit', coachFeedback: 'Strong audit.' }];
    await show();
    expect(host.querySelector('[data-tool=coach]').textContent).toContain('Feedback on Audit');
    await openTool('coach');
    expect(section('sky-coach').querySelector('blockquote').textContent).toBe('Strong audit.');
    expect(section('sky-coach').querySelector('a').getAttribute('href')).toBe('#/pbl/programs/net-zero-microgrid/plan');
  });
  it('shows Edmentum courses only when linked, and never turns a missing figure into 0%', async () => {
    await show();
    expect([...host.querySelectorAll('.sky-tool')].find((el) => el.textContent.includes('Academics')).getAttribute('href')).toBe('#/courses');
    data.edmentum = { ...data.edmentum, data: { providerStatus: 'connected', enrolledClasses: [{ classId: 1, courseName: 'Algebra II', progressPercent: 0 }, { classId: 2, courseName: 'Chemistry', progressPercent: null }] } };
    await show({ profile: {} });
    await openTool('academics');
    expect([...section('sky-courses').querySelectorAll('li')].map((li) => li.querySelector('div span').textContent)).toEqual(['0% complete', 'No progress recorded yet']);
    data.edmentum = { ...data.edmentum, data: { providerStatus: 'sync_failed', enrolledClasses: [] } };
    await show({ profile: { displayName: 'x' } });
    await act(async () => section('sky-courses').querySelector('.ls-retry').click());
    expect(data.edmentum.refresh).toHaveBeenCalledTimes(1);
  });
  it('lets a learner without a class join one here', async () => {
    data.courses = { ...data.courses, courses: [] };
    await show({ classIds: [] });
    await act(async () => host.querySelector('.sky-mission .ls-primary').click());
    expect(document.activeElement).toBe(host.querySelector('.join-panel input'));
  });
});
