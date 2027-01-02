// @vitest-environment jsdom
/** Wins, readiness and badges in the learner's own Portfolio: only real records, only for the owner, never empty too early. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({}));
vi.mock('../src/firebase.js', () => ({
  db: {}, auth: { currentUser: { uid: 'u1' } }, storage: {}, usingEmulators: false, serverTimestamp: () => 0, increment: (n) => n, getAuthClaims: async () => ({}),
  collection: (_db, ...p) => p.join('/'), doc: (_db, ...p) => p.join('/'), query: (r) => r, where: () => null, orderBy: () => null, limit: () => null,
  getDoc: (ref) => io.getDoc(ref), getDocs: async () => ({ docs: [], forEach() {} }), setDoc: async () => {}, updateDoc: async () => {}, addDoc: async () => ({ id: 'x' }), deleteDoc: async () => {}, onSnapshot: () => () => {}
}));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: 'en', t: (k) => k }) }));
vi.mock('../src/features/personalization/usePersonalization.js', () => ({ usePersonalization: () => io.space, uploadLearnerFile: vi.fn() }));
vi.mock('../src/services/api/apiClient.js', async (real) => ({ ...(await real()), apiRequest: (...a) => io.api(...a) }));
vi.mock('../src/features/dashboard/useLearningCourses.js', () => ({ useLearningCourses: () => io.courses }));
vi.mock('../src/features/universe/playground/progressSummary.js', () => ({ readLocalUniverse: () => io.universe, readUniverse: async () => io.universe }));

const { PortfolioStudio } = await import('../src/features/skyline/PortfolioStudio.jsx');
const { defaults } = await import('../src/features/personalization/personalizationModel.js');
const { hydratePlan } = await import('../src/features/goals/goalPlan.js');
const { planStorageKey } = await import('../src/features/goals/useGoalPlan.js');
const { hydrateProject, newProject } = await import('../src/features/pbl/engine/pblProject.js');
const { TERM } = await import('../src/features/pbl/content/pblModel.js');
const { STORAGE_KEYS, BADGES, dayKey } = await import('../src/features/dashboard/dashboardModel.js');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const show = (props) => act(async () => root.render(<PortfolioStudio uid="u1" name="Tom" {...props} />));
const part = (id) => host.querySelector(`[aria-labelledby="${id}"]`);
const goals = (...list) => localStorage.setItem(planStorageKey('u1'), JSON.stringify(hydratePlan({ version: 3, updatedAt: 5, goals: list.map(([explore, done], i) => ({ id: `g${i}`, category: 'academic', explore, done, steps: [] })) })));
const badge = (label) => [...part('sky-badges').querySelectorAll('li')].find((li) => li.querySelector('strong').textContent === label);
beforeEach(() => {
  localStorage.clear();
  const saved = defaults();
  Object.assign(io, { space: { saved, draft: structuredClone(saved), history: [], loading: false, busy: false, error: '', status: '' }, courses: { state: 'ready', courses: [], warnings: [] }, universe: { planets: [] },
    getDoc: async () => ({ exists: false, data: () => ({}) }), api: async () => ({ items: [], submissions: [] }) });
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

describe('wins', () => {
  it('lists what the learner finished, each with a way there', async () => {
    goals(['Learn fractions', true]);
    io.courses.courses = [{ program: { id: 'kinetic', title: 'Kinetic' }, summary: { done: 2, total: 5 } }];
    io.universe = { planets: [{ id: 't', name: 'Thalassa', done: 1, total: 3, next: 'Storm' }] };
    io.api = async (_m, path) => (path.includes('universe') ? { submissions: [{ reviewedAt: 1 }, {}] } : { items: [{ status: 'approved', verifiedCompetencies: ['a', 'b'] }, { status: 'pending', verifiedCompetencies: ['c'] }] });
    await show();
    const text = part('sky-wins').textContent;
    for (const words of ['You finished 1 goal', '2 project sessions done', '1 of 3 missions done on Thalassa', 'confirmed 2 skills', 'reviewed 1 mission', 'Only you see this']) expect(text).toContain(words);
    expect([...part('sky-wins').querySelectorAll('a')].every((a) => a.getAttribute('href').startsWith('#/'))).toBe(true);
  });
  it('says it is looking, not that there is nothing, until every record has answered', async () => {
    let answer; io.api = () => new Promise((r) => { answer = r; });
    await show();
    expect(part('sky-wins').textContent).toContain('Looking for your wins');
    expect(part('sky-wins').textContent).not.toContain('first win');
    io.api = async () => ({ items: [] });
    await act(async () => root.render(<PortfolioStudio key="again" uid="u1" name="Tom" />));
    expect(part('sky-wins').textContent).toContain('Your first win will show here');
    answer({});
  });
  it.each([['coach work', () => { io.api = async () => { throw new Error('down'); }; }], ['projects', () => { io.courses = { state: 'error', courses: [], warnings: ['x'] }; }], ['goals', () => { io.getDoc = async () => { throw new Error('down'); }; }], ['My Universe', () => { io.universe = { planets: [], unavailable: true }; }]])('says wins may be missing when %s could not be read', async (_what, fail) => {
    fail(); await show();
    expect(part('sky-wins').textContent).toContain('wins may be missing');
    expect(part('sky-wins').textContent).not.toContain('Your first win');
  });
});

describe('readiness and badges', () => {
  it('names every part, done or not', async () => {
    localStorage.setItem(STORAGE_KEYS.project('u1'), JSON.stringify(hydrateProject({ ...newProject(TERM.id), updatedAt: 5, finalFormat: 'showcase' }, TERM.id)));
    await show();
    const rows = [...part('sky-ready').querySelectorAll('.sky-ready-parts li')];
    expect(rows).toHaveLength(10);
    expect(rows.filter((li) => li.dataset.done).map((li) => li.textContent)).toEqual(['Showcase or presentation chosen (done)']);
  });
  it('shows every badge, earned ones first, with how to earn the rest', async () => {
    goals(['Learn fractions', true]);
    await show();
    const rows = [...part('sky-badges').querySelectorAll('li')], earned = rows.filter((li) => li.dataset.earned);
    expect(rows).toHaveLength(BADGES.length);
    expect(earned.length).toBeGreaterThan(0);
    expect(rows.slice(0, earned.length)).toEqual(earned);
    expect(badge('Goal getter').dataset.earned).toBe('true');
    expect(badge('Engineer').textContent).toContain('Start the Solar Car challenge');
    expect(part('sky-badges').textContent).toContain(`${earned.length} of ${BADGES.length} earned`);
  });
  it('counts today as a visit, so three days in a row earns its badge', async () => {
    const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
    localStorage.setItem(STORAGE_KEYS.visits('u1'), JSON.stringify([ago(2), ago(1)]));
    await show();
    expect(badge('On a roll').dataset.earned).toBe('true');
  });
});

describe('who sees it', () => {
  it('is the owner only, never the other views of the portfolio, and not a primary account', async () => {
    goals(['Secret goal', true]);
    await show();
    expect(part('sky-wins').textContent).toContain('Secret goal');
    const see = host.querySelector('.sky-see select');
    for (const as of ['coaches', 'classmates', 'wider']) {
      await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(see, as); see.dispatchEvent(new Event('change', { bubbles: true })); });
      for (const id of ['sky-wins', 'sky-ready', 'sky-badges']) expect(part(id), as).toBeNull();
      expect(host.textContent).not.toContain('Secret goal');
    }
    await act(async () => root.render(<PortfolioStudio key="p" uid="u1" name="Tom" isPrimary />));
    expect(part('sky-wins')).toBeNull();
  });
});
