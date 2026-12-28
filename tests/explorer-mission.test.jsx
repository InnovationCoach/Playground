// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const lang = vi.hoisted(() => ({ now: 'en' }));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: lang.now, t: (key) => key }) }));
import { MissionHero } from '../src/features/lowerSecondary/MissionHero.jsx';
import { missionCourse, sceneFor, shortStage } from '../src/features/lowerSecondary/missionScene.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const NEO = 'neo-bangkok-2040-2026';
const course = (id = NEO, extra = {}) => ({
  program: { id, title: 'Neo-Bangkok 2040', phases: ['Stage 1 (Wks 1–2): Heatwave Recon', 'Stage 2 (Wks 3–4): Citizen Dilemma', 'Showcase'].map((title, i) => ({ id: `p${i}`, title, sessions: [{ sessionNumber: i + 1 }] })) },
  summary: { done: 1, total: 3, pct: 33, next: { title: 'Ask your street', phaseId: 'p1', sessionNumber: 2, learningGoal: 'Listen before you design.', activities: ['Interview one neighbour.'] }, byPhase: { p0: { complete: true } } }, ...extra
});
const steps = (goals) => ({ loaded: true, plan: { goals, priorities: [], checked: {}, ...(goals.length ? {} : {}) } });
let host, root;
const render = async (props = {}) => act(async () => root.render(<MissionHero name="Mira" goals={steps([])} courses={{ state: 'ready', courses: [course()], warnings: [] }} project={null} submissions={[]} classIds={['c1']} calm={false} {...props} />));
beforeEach(() => { lang.now = 'en'; host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

describe('Explorer mission screen', () => {
  it('has one heading for the page, one next action and one main button', async () => {
    await render();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
    expect(host.querySelector('.ls-primary').getAttribute('href')).toBe(`#/pbl/programs/${NEO}/plan`);
    expect(host.textContent).toContain('Listen before you design.');
    expect(host.textContent).toContain('Interview one neighbour.');
  });
  it('shows the project’s real stages, with the current and finished ones said in words', async () => {
    await render();
    const stages = [...host.querySelectorAll('ol li')];
    expect(stages.map((li) => li.textContent)).toEqual(['Heatwave Recon, finished', 'Citizen Dilemma', 'Showcase']);
    expect(stages.map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(host.textContent).toContain('Stage 2 of 3');
  });
  it('opens and closes the full list of stages', async () => {
    await render();
    const button = host.querySelector('.ls-voyage-toggle');
    expect(document.getElementById(button.getAttribute('aria-controls'))).toBeTruthy();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await act(async () => button.click());
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('ol').className).toBe('is-open');
  });
  it('keeps the picture out of the way of screen readers, and leaves it out of calm view', async () => {
    await render();
    expect(host.querySelector('img').getAttribute('alt')).toBe('');
    await render({ calm: true });
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
  });
  it('waits for the project before choosing a picture', async () => {
    await render({ courses: { state: 'loading', courses: [], warnings: [] } });
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('.ls-mission-art')).toBeTruthy();
    await render();
    expect(host.querySelector('img').getAttribute('src')).toBe(sceneFor(NEO));
    await render({ calm: true, courses: { state: 'loading', courses: [], warnings: [] } });
    expect(host.querySelector('.ls-mission-art')).toBeNull();
  });
  it('shows no stages when progress is unknown or there is no project', async () => {
    for (const courses of [[], [course(NEO, { progressUnavailable: true })], [course(NEO, { needsRecheck: true })]]) {
      await render({ courses: { state: 'ready', courses, warnings: [] } });
      expect(host.querySelector('.ls-voyage')).toBeNull();
      expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
    }
  });
  it('shows the stages for the project the button opens, not the first in the list', async () => {
    const other = course('other'); other.program.title = 'Other project'; other.progressUnavailable = true;
    await render({ courses: { state: 'ready', courses: [other, course()], warnings: [] } });
    expect(host.querySelector('.ls-voyage h3').textContent).toBe('Your journey in Neo-Bangkok 2040');
  });
  it('never shows XP, levels, streaks or age labels', async () => {
    await render();
    expect(host.textContent).not.toMatch(/\bXP\b|Level \d|streak|overdue|\bgrade\b|\bages?\b/i);
  });
  it('speaks Thai and Chinese', async () => {
    lang.now = 'th'; await render(); expect(host.textContent).toContain('ขั้นที่ 2 จาก 3'); expect(host.textContent).not.toContain('marked complete');
    lang.now = 'zh'; await render(); expect(host.textContent).toContain('第 2 阶段，共 3 个');
  });
});

describe('scene and stage helpers', () => {
  it('uses a program’s own scene, and the shared one for every other', () => {
    expect(sceneFor(NEO)).not.toBe(sceneFor('ecocool'));
    for (const id of [undefined, null, '', 'constructor', 'ecocool']) expect(sceneFor(id)).toBe(sceneFor('anything'));
  });
  it('prefers the action’s project, then one with trustworthy progress', () => {
    const bad = course('bad', { progressUnavailable: true }), good = course('good');
    expect(missionCourse([bad, good], undefined)).toBe(good);
    expect(missionCourse([bad, good], bad)).toBe(bad);
    expect(missionCourse([], undefined)).toBeNull();
  });
  it('drops only the “Stage 1 (weeks):” prefix', () => {
    expect(shortStage('Stage 1 (Wks 1–2): Heatwave Recon')).toBe('Heatwave Recon');
    expect(shortStage('Stage 4: Design')).toBe('Design');
    expect(shortStage('Explore: Hack the Loop')).toBe('Explore: Hack the Loop');
    expect(shortStage('Stage 5')).toBe('Stage 5');
  });
});

it('keeps the menu bar solid, so page text never shows through it while scrolling', () => {
  const css = readFileSync('src/features/lowerSecondary/lowerSecondary.css', 'utf8');
  const bars = [...css.matchAll(/\.ls-(?:top|nav) \{([^}]*)\}/g)].map((m) => m[1].match(/background: ([^;]+)/)?.[1]).filter(Boolean);
  expect(bars.length).toBeGreaterThan(1);
  for (const colour of bars) expect(colour).toMatch(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i);
});
