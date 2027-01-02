// @vitest-environment jsdom
/** Projects, Portfolio and Future for every learner: what they show, and what they must never show. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({}));
vi.mock('../src/firebase.js', () => ({ db: {}, auth: {}, storage: {}, usingEmulators: false }));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: 'en', t: (key) => key }) }));
vi.mock('../src/features/dashboard/dashboardStore.js', () => ({ logVisit: () => [], deviceStorage: () => ({ getItem: () => null }), useCloudProject: () => data.cloud, readCloudProject: () => data.read(), useDashboardPrefs: () => ({ prefs: { calm: data.calm } }) }));
vi.mock('../src/features/dashboard/NotesWidget.jsx', () => ({ NotesWidget: () => <div className="notes" /> }));
vi.mock('../src/features/focus/FocusWidget.jsx', () => ({ FocusWidget: () => <div className="focus" /> }));
vi.mock('../src/features/school/SchoolLearningPanel.jsx', () => ({ SchoolLearningPanel: () => <div className="school-calendar" /> }));
vi.mock('../src/features/enrolment/JoinClassPanel.jsx', () => ({ JoinClassPanel: () => <div className="join-panel" /> }));
vi.mock('../src/features/personalization/usePersonalization.js', () => ({ usePersonalization: () => data.space, uploadLearnerFile: vi.fn() }));
vi.mock('../src/features/edmentum/edmentumDashboardService.js', () => ({ openEdmentumLtiCourse: (...a) => data.launch(...a) }));

import { ACTIVITY_NAV } from '../src/features/activities/activityHost.js';
import { buildCatalog, countBySource } from '../src/features/courses/catalog.js';
import { TERM } from '../src/features/pbl/content/pblModel.js';
import { hydrateProject, newProject } from '../src/features/pbl/engine/pblProject.js';
import { defaults } from '../src/features/personalization/personalizationModel.js';
import { CreativePage } from '../src/features/skyline/CreativePage.jsx';
import { parseRoute } from '../src/app/routes.js';
import { FuturePage } from '../src/features/skyline/FuturePage.jsx';
import { PortfolioStudio } from '../src/features/skyline/PortfolioStudio.jsx';
import { ProjectsPage } from '../src/features/skyline/ProjectsPage.jsx';
import { YoungProjects } from '../src/features/skyline/YoungPages.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const render = (el) => act(async () => root.render(el));
const click = (el) => act(async () => el.click());
const button = (text, from = host) => [...from.querySelectorAll('button')].find((b) => b.textContent.startsWith(text));
const setValue = (el, value) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
beforeEach(() => { Object.assign(data, { calm: false, cloud: null, read: async () => null, launch: vi.fn() }); host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

describe('Projects', () => {
  const phases = ['Audit', 'Sizing'].map((title, i) => ({ id: `p${i}`, title, sessions: [{ sessionNumber: i + 1 }] }));
  const programs = ['kinetic-smart-energy-2026', 'streetpaws-animal-rescue-2026', 'coach-made'].map((id) => ({ id, title: `Official ${id}`, drivingQuestion: 'Why?', phases }));
  const catalog = buildCatalog({ activities: ACTIVITY_NAV, programs });
  const props = (extra = {}) => ({ uid: 'a', classIds: ['c1'], onOpenActivity: vi.fn(), q: '', setQ: vi.fn(), source: 'all', setSource: vi.fn(), searching: false, results: [], counts: countBySource(catalog, ''),
    catalog, programs, continuing: [], summaries: {}, byProgram: {}, stats: { started: 0, sessions: 0 }, saved: [], path: [], onToggleSave: vi.fn(), edmentum: { loading: false, data: { providerStatus: 'not_connected' } }, edStatus: { state: 'access_pending', label: 'Access pending', detail: 'x' }, onRetryEdmentum: vi.fn(), ...extra });
  const text = (id) => host.querySelector(`[aria-labelledby="${id}"]`).textContent;

  it('gives an active mission its stage, and does not offer it again below', async () => {
    await render(<ProjectsPage {...props({ continuing: [programs[0]], byProgram: { [programs[0].id]: ['Class A'] }, summaries: { [programs[0].id]: { startedAt: 1, done: 1, total: 2, pct: 50, next: { title: 'x', phaseId: 'p1', sessionNumber: 2 }, byPhase: { p0: { complete: true } } } } })} />);
    expect(text('sky-active')).toContain('Turn movement into electricity');
    expect(text('sky-active')).toContain('Stage 2 of 2: Sizing');
    expect(text('sky-active')).toContain('1 of 2 sessions marked complete');
    expect(text('sky-active')).toContain('In your class: Class A');
    expect(text('sky-missions')).not.toContain('Turn movement');
    expect(text('sky-missions')).toContain('Official coach-made');
  });
  it('says so when progress is unavailable or must be rechecked, with no figures', async () => {
    await render(<ProjectsPage {...props({ continuing: programs.slice(0, 2), stats: { started: '–', sessions: '–' }, summaries: { [programs[0].id]: { unavailable: true }, [programs[1].id]: { needsRecheck: true, done: 0, total: 2, pct: 0 } } })} />);
    expect(text('sky-active')).toContain('Progress could not be loaded');
    expect(text('sky-active')).toContain('Session numbers were corrected');
    expect(text('sky-active')).not.toMatch(/\d+ of \d+ sessions|missions started/i);
  });
  it('opens activities, saves work and leaves other websites to a new tab', async () => {
    const p = props(); await render(<ProjectsPage {...p} />);
    const row = [...host.querySelectorAll('.sky-row')].find((el) => el.textContent.includes('Bunker'));
    await click(row.querySelector('.sky-row-main')); expect(p.onOpenActivity).toHaveBeenCalledWith('bunker');
    await click(row.querySelector('.sky-save')); expect(p.onToggleSave).toHaveBeenCalledWith('activity:bunker');
    expect(text('sky-quick')).not.toContain('Junior');
    const out = [...host.querySelectorAll('[aria-labelledby=sky-partners] a')];
    expect(out.length).toBe(3); expect(out.every((a) => a.target === '_blank' && a.rel.includes('noopener') && a.textContent.includes('opens a new site'))).toBe(true);
  });
  it('shows a saved mission once, and none already active', async () => {
    const saved = catalog.filter((i) => i.source === 'program').slice(0, 2);
    await render(<ProjectsPage {...props({ saved, path: saved.map((i) => i.key), continuing: [programs[0]] })} />);
    expect(host.querySelectorAll('[aria-labelledby=sky-saved] .sky-row')).toHaveLength(1);
  });
  it('never turns a missing Edmentum figure into 0%', async () => {
    await render(<ProjectsPage {...props({ edmentum: { data: { providerStatus: 'connected', enrolledClasses: [{ classId: 1, courseName: 'Algebra', progressPercent: null }] } } })} />);
    expect(text('sky-academic')).toContain('No progress recorded yet'); expect(text('sky-academic')).not.toContain('0%');
    await click(host.querySelector('.sky-academic .sky-link')); expect(data.launch).toHaveBeenCalledTimes(1);
  });
  it('names the parts of a product only on a large cover', async () => {
    const solar = { ...programs[0], id: 'solar-motion-solar-car-2026' };
    await render(<ProjectsPage {...props({ programs: [...programs, solar], continuing: [solar] })} />);
    expect(host.querySelector('.sky-active').textContent).toContain('Solar cells'); expect(host.querySelector('.sky-art-parts').getAttribute('aria-hidden')).toBe('true');
    await render(<ProjectsPage {...props({ programs: [...programs, solar], continuing: [programs[0], solar] })} />);
    expect(host.querySelector('.sky-active').dataset.over).toBe('true'); expect(host.querySelector('.sky-art-parts')).toBeNull();
  });
  it('numbers the parts of every active product and lists the same names, for phones', async () => {
    const solar = { ...programs[0], id: 'solar-motion-solar-car-2026' };
    await render(<ProjectsPage {...props({ programs: [...programs, solar], continuing: [programs[0], solar] })} />);
    expect(host.querySelectorAll('.sky-art-points i')).toHaveLength(5);
    expect([...host.querySelectorAll('.sky-art-list li')].map((li) => li.textContent)).toEqual(['1Clear cover', '2Solar cells', '3Batteries', '4Motor', '5Wheel']);
  });
  it('offers the class code only to a learner without a class, and no pictures in calm view', async () => {
    data.calm = true;
    await render(<ProjectsPage {...props({ classIds: [], continuing: [programs[0]] })} />);
    expect(host.querySelector('.join-panel')).not.toBeNull(); expect(host.querySelectorAll('img')).toHaveLength(0);
  });
});

describe('Creative Space', () => {
  it('has every making tool, each opening a real page, with notes and the focus timer', async () => {
    const open = vi.fn(); await render(<CreativePage uid="a" onOpenActivity={open} />);
    const links = [...host.querySelectorAll('.sky-make[href]')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['#/tinker', '#/canva', '#/journey', '#/pbl/portfolio']);
    expect(links.map((href) => parseRoute(href).screen)).toEqual(['tinker', 'canva', 'journey', 'pbl']);
    await click(button('Micro:bit')); expect(open).toHaveBeenCalledWith('coding');
    expect(host.querySelector('.notes')).not.toBeNull(); expect(host.querySelector('.focus')).not.toBeNull();
  });
});

describe('Projects for a primary account', () => {
  const props = (extra = {}) => ({ uid: 'a', classIds: ['c1'], joined: null, onJoined: vi.fn(), onOpenActivity: vi.fn(), edmentum: { data: { providerStatus: 'not_connected' } }, edStatus: {}, onRetryEdmentum: vi.fn(), ...extra });
  it('offers Junior Explorers and the school calendar, and no other activity, project or website', async () => {
    const p = props(); await render(<YoungProjects {...p} />);
    expect([...host.querySelectorAll('main button, main a')].map((el) => el.textContent)).toEqual(['Start exploring']);
    await click(host.querySelector('.ls-primary')); expect(p.onOpenActivity).toHaveBeenCalledWith('junior');
    expect(host.querySelector('.school-calendar')).not.toBeNull(); expect(host.querySelector('.join-panel')).toBeNull();
  });
  it('shows Edmentum only once a coach has linked it', async () => {
    await render(<YoungProjects {...props({ edmentum: { data: { providerStatus: 'connected', enrolledClasses: [{ classId: 1, courseName: 'Maths', progressPercent: null }] } } })} />);
    expect(host.querySelector('.sky-academic').textContent).toContain('Maths');
  });
});

describe('Portfolio', () => {
  const item = (id, audiences, extra) => ({ id, kind: 'writing', title: `Work ${id}`, body: 'b', link: '', media: null, audiences, ...extra });
  const makeSpace = (change = {}) => {
    const saved = { ...defaults(), items: [item('private', []), item('coach', ['coaches']), item('class', ['coaches', 'classmates'])] };
    saved.dashboard.goals = 'SECRET goal'; saved.dashboard.introduction = 'SECRET about me'; saved.portfolio.introduction = 'Saved words';
    return { saved, draft: structuredClone(saved), history: [], loading: false, busy: false, error: '', status: '', setError: vi.fn(), change: vi.fn(), save: vi.fn(), undo: vi.fn(), discard: vi.fn(), reload: vi.fn(), saveItem: vi.fn(async () => true), ...change };
  };
  const show = () => render(<PortfolioStudio uid="a" name="Tom" />);
  beforeEach(() => { data.space = makeSpace(); });

  it.each([['owner', ['private', 'coach', 'class']], ['coaches', ['coach', 'class']], ['classmates', ['class']], ['wider', []]])('seen as %s, it shows only that audience’s work', async (as, ids) => {
    await show(); if (as !== 'owner') await setValue(host.querySelector('.sky-see select'), as);
    expect([...host.querySelectorAll('.sky-piece h3')].map((h) => h.textContent)).toEqual(ids.map((id) => `Work ${id}`));
    expect(host.textContent).not.toContain('SECRET');
    if (as !== 'owner') { expect(host.querySelector('.sky-pieces button')).toBeNull(); expect(button('Edit portfolio')).toBeUndefined(); }
  });
  it('leaves the term project and maker journey out for a primary account', async () => {
    await show(); expect(host.querySelector('.sky-ready')).not.toBeNull();
    await render(<PortfolioStudio uid="a" name="Tom" isPrimary />); expect(host.querySelector('.sky-ready')).toBeNull();
    expect(host.querySelectorAll('.sky-piece')).toHaveLength(3);
  });
  it('previews what is saved, not an unsaved draft', async () => {
    data.space.draft.portfolio.introduction = 'Draft words';
    await show();
    expect(host.textContent).toContain('Draft words'); expect(host.textContent).toContain('aren’t saved');
    await setValue(host.querySelector('.sky-see select'), 'classmates');
    expect(host.querySelector('.sky-cover').textContent).toContain('Saved words'); expect(host.querySelector('.sky-cover').textContent).not.toContain('Draft words');
  });
  it('says who sees each piece', async () => {
    await show();
    expect([...host.querySelectorAll('.sky-piece-foot > span')].map((s) => s.textContent)).toEqual(['Private, only you', 'Shared with coaches', 'Shared with coaches and classmates']);
  });
  it('edits in a panel: the page behind is inert and Escape closes it', async () => {
    await show(); await click(button('Edit portfolio'));
    const panel = host.querySelector('[role=dialog]');
    expect(document.activeElement.textContent).toBe('Edit portfolio'); expect(host.querySelector('.sky-wrap').hasAttribute('inert')).toBe(true);
    expect(panel.textContent).toContain('never shown in your portfolio'); expect(panel.textContent).not.toContain('SECRET');
    expect(button('Save', panel.querySelector('.sky-panel-foot')).disabled).toBe(true);
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(host.querySelector('[role=dialog]')).toBeNull();
  });
  it('opens the piece chosen, keeps every sharing choice, and asks before losing changes', async () => {
    await show(); await click(host.querySelectorAll('.sky-piece-foot button')[2]);
    const panel = host.querySelector('[role=dialog]');
    const boxes = [...panel.querySelectorAll('.lp-checkbox input')]; expect(boxes.map((b) => b.checked)).toEqual([true, true, false]);
    await click(boxes[1]); await click(host.querySelector('.sky-round'));
    expect(panel.querySelector('.sky-ask').textContent).toContain('isn’t saved');
    await click(button('Keep editing')); await click(button('Save work changes'));
    expect(data.space.saveItem.mock.calls[0][0]).toMatchObject({ id: 'class', audiences: ['coaches'] });
    expect(panel.querySelector('form')).toBeNull();
  });
  it('starts new work private', async () => {
    await show(); await click(button('Add work'));
    expect([...host.querySelectorAll('.lp-checkbox input')].some((b) => b.checked)).toBe(false);
  });
  it('offers a retry when it cannot load, and does not show an empty portfolio', async () => {
    data.space = makeSpace({ saved: null, error: 'Service unavailable' }); await show();
    expect(host.textContent).toContain('Service unavailable'); expect(host.querySelector('.sky-cover')).toBeNull();
    await click(host.querySelector('.ls-retry')); expect(data.space.reload).toHaveBeenCalledTimes(1);
  });
  it('counts showcase parts only for a term project that was started', async () => {
    await show(); expect(host.querySelector('.sky-ready').textContent).toContain('Start your term project');
    data.cloud = hydrateProject({ ...newProject(TERM.id), updatedAt: 5, finalFormat: 'showcase' }, TERM.id);
    await render(<PortfolioStudio key="b" uid="a" name="Tom" />); expect(host.querySelector('.sky-ready').textContent).toMatch(/\d+ of 10 parts ready/);
  });
});

describe('Future', () => {
  const lit = () => [...host.querySelectorAll('.sky-node[data-lit] strong')].map((el) => el.textContent);
  beforeEach(() => { data.space = { saved: { items: [] }, loading: false, reload: vi.fn() }; });
  it('lights a skill only for the learner’s own work, and never grades it', async () => {
    data.space.saved.items = [{ id: 'i', phase: 'share', title: 'My talk', audiences: [] }];
    await render(<FuturePage uid="a" />);
    expect(lit()).toEqual(expect.arrayContaining(['Communication and storytelling'])); expect(lit()).not.toContain('Critical thinking');
    const map = host.querySelector('.sky-space').textContent;
    expect(map).toContain('My talk'); expect(map).toContain('It is not a grade'); expect(map).not.toMatch(/\d+%|level \d|score/i);
  });
  it('shows one skill at a time and keeps the full explanation', async () => {
    await render(<FuturePage uid="a" />);
    await click(button('Collaboration and empathy'));
    expect(host.querySelectorAll('.sky-node [aria-pressed=true]')).toHaveLength(1); expect(host.querySelectorAll('.sky-skill')).toHaveLength(1);
    expect(host.querySelector('#fs-panel h3').textContent).toBe('Collaboration and empathy');
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    for (const id of ['fs-skills', 'fs-process', 'fs-ai', 'fs-growth']) expect(host.querySelector(`#${id}`)).not.toBeNull();
  });
  it('says when work could not be loaded, and lets the learner try again', async () => {
    data.read = vi.fn(async () => { throw new Error('offline'); });
    await render(<FuturePage uid="a" />);
    expect(host.querySelector('[role=alert]').textContent).toContain('may be missing some');
    await click(host.querySelector('[role=alert] button')); expect(data.read).toHaveBeenCalledTimes(2);
  });
});
