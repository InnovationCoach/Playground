// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: 'en', t: (key) => key }) }));
vi.mock('../src/features/messages/CoachHelp.jsx', () => ({ CoachHelp: () => <p>coach help</p> }));
vi.mock('../src/features/studentProfile/NotificationBell.jsx', () => ({ NotificationBell: () => <button type="button">bell</button> }));
vi.mock('../src/features/shell/useLearnerAvatar.js', () => ({ useLearnerAvatar: () => null }));

import { parseRoute } from '../src/app/routes.js';
import { LearnerFrame } from '../src/features/shell/LearnerFrame.jsx';
import { currentTab, DESIGNS } from '../src/features/shell/learnerNav.js';
import { splitTitle } from '../src/features/skyline/skylineModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('which menu item a page belongs to', () => {
  it.each([
    ['#/dashboard', 'today', 'dashboard'], ['#/dashboard/universe', 'more', 'universe'], ['#/courses', 'projects', 'learning'],
    ['#/pbl/programs/net-zero-microgrid/plan', 'projects', 'learning'], ['#/portfolio', 'portfolio', 'portfolio'], ['#/pbl/portfolio', 'portfolio', 'portfolio'],
    ['#/future-skills', 'future', 'more'], ['#/pbl/competencies', 'more', 'more'], ['#/goals', 'more', 'more'], ['#/settings', 'more', 'more'], ['#/messages', 'more', 'more']
  ])('%s', (hash, skyline, explorer) => {
    expect(currentTab(DESIGNS.SKYLINE, parseRoute(hash))).toBe(skyline);
    expect(currentTab(DESIGNS.EXPLORER, parseRoute(hash))).toBe(explorer);
  });
  it('marks My Universe for a primary account, whose menu has it, and never an item it lacks', () => {
    expect(currentTab(DESIGNS.SKYLINE, parseRoute('#/dashboard/universe'), true)).toBe('universe');
    expect(currentTab(DESIGNS.SKYLINE, parseRoute('#/future-skills'), true)).toBe('more');
    expect(currentTab(DESIGNS.SKYLINE, parseRoute('#/dashboard'), true)).toBe('today');
  });
  it('places an activity, which has no address, with projects', () => {
    expect(currentTab(DESIGNS.SKYLINE, null)).toBe('projects');
    expect(currentTab(DESIGNS.EXPLORER, null)).toBe('learning');
  });
});

describe('the menu around other pages', () => {
  let host, root;
  const show = (design, hash) => act(async () => root.render(<><LearnerFrame design={design} route={parseRoute(hash)} uid="a" profile={{ displayName: 'Tom' }} onSignOut={() => {}} /><div id="page">page</div></>));
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

  it.each([[DESIGNS.SKYLINE, '#/dashboard'], [DESIGNS.EXPLORER, '#/dashboard']])('%s: every page keeps the way home, the bell and sign out', async (design, home) => {
    for (const hash of ['#/courses', '#/portfolio', '#/goals', '#/settings']) {
      await show(design, hash);
      expect(host.querySelector('.ls-nav a').getAttribute('href')).toBe(home);
      expect(host.querySelector('.ls-brand').getAttribute('href')).toBe(home);
      expect(host.querySelectorAll('.ls-nav [aria-current], .ls-more.is-current')).toHaveLength(1);
      expect(host.textContent).toContain('bell');
    }
    await act(async () => host.querySelector('.ls-account button').click());
    expect(host.querySelector('.ls-account .ls-menu').textContent).toMatch(/sign ?out/i);
    expect(host.querySelector('.ls-account [role=switch]')).toBeNull();
  });
  it('skips to the page, and leaves no room behind when it goes', async () => {
    await show(DESIGNS.SKYLINE, '#/courses');
    expect(document.body.classList.contains('has-learner-bar')).toBe(true);
    await act(async () => host.querySelector('.ls-skip').click());
    expect(document.activeElement.id).toBe('page');
    await act(async () => root.render(null));
    expect(document.body.classList.contains('has-learner-bar')).toBe(false);
  });
});

it('splits off only a clear time from a mission title', () => {
  expect(splitTitle('Days 1–3: Biomimicry & Grip')).toEqual({ when: 'Days 1–3', title: 'Biomimicry & Grip' });
  expect(splitTitle('Week 1 (Thu–Fri): Activity 1.1 "Human Watt"')).toEqual({ when: 'Week 1 (Thu–Fri)', title: 'Activity 1.1 "Human Watt"' });
  for (const text of ['Compare batteries', 'Session 2A: Circuits', 'Days 1–3:', '']) expect(splitTitle(text)).toEqual({ when: null, title: text });
  expect(splitTitle()).toEqual({ when: null, title: '' });
});
