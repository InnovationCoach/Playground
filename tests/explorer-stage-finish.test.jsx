// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const lang = vi.hoisted(() => ({ now: 'en' }));
vi.mock('../src/app/i18n/LocaleProvider.jsx', () => ({ useLocale: () => ({ locale: lang.now, t: (key) => key }) }));
import { MissionHero } from '../src/features/lowerSecondary/MissionHero.jsx';
import { sceneFor, trailPoint } from '../src/features/lowerSecondary/missionScene.js';
import { markSeen, newFinish, readSeen, rememberNewProjects } from '../src/features/lowerSecondary/stageFinish.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const NEO = 'neo-bangkok-2040-2026';
const course = (finished = 0, extra = {}, id = NEO) => {
  const phases = ['Stage 1 (Wks 1–2): Heatwave Recon', 'Stage 2 (Wks 3–4): Citizen Dilemma', 'Showcase'].map((title, i) => ({ id: `p${i}`, title, sessions: [{ sessionNumber: i + 1, title: `Session ${i + 1}` }] }));
  return { program: { id, title: 'Neo-Bangkok 2040', phases }, summary: { done: finished, total: 3, pct: Math.round(finished / 3 * 100), next: finished < 3 ? { title: `Session ${finished + 1}`, phaseId: `p${finished}`, sessionNumber: finished + 1, activities: [] } : null, byPhase: Object.fromEntries(phases.map((p, i) => [p.id, { complete: i < finished }])) }, ...extra };
};
let host, root;
const render = async (courses, props = {}) => act(async () => root.render(<MissionHero uid="u1" name="Mira" goals={{ loaded: true, plan: { goals: [], priorities: [], checked: {} } }} courses={{ state: 'ready', courses, warnings: [] }} project={null} submissions={[]} classIds={['c1']} calm={false} {...props} />));
const finishScreen = () => host.querySelector('.ls-finish');
// jsdom can't follow links; the handler is what matters here.
const press = (selector) => act(async () => { const a = host.querySelector(selector); a.addEventListener('click', (e) => e.preventDefault()); a.click(); });
beforeEach(() => { lang.now = 'en'; localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { vi.restoreAllMocks(); await act(async () => root.unmount()); host.remove(); });

describe('finishing a stage', () => {
  it('never celebrates old news the first time a project is seen', async () => {
    await render([course(2)]);
    expect(finishScreen()).toBeNull();
    expect(readSeen('u1')).toEqual({ [NEO]: ['p0', 'p1'] });
  });
  it('shows once a stage is newly finished, with the usual next action as the one main button', async () => {
    await render([course(0)]);
    const before = host.querySelector('.ls-primary').getAttribute('href');
    await render([course(1)]);
    expect(host.querySelector('h2').textContent).toBe('You finished Heatwave Recon');
    expect(host.textContent).toContain('Stage 1 of 3, finished');
    expect(host.querySelector('.ls-finish-did').textContent).toContain('Session 1');
    expect(host.querySelectorAll('.ls-primary')).toHaveLength(1);
    expect(host.querySelector('.ls-primary').getAttribute('href')).toBe(before);
    expect(host.querySelectorAll('h1')).toHaveLength(1);
  });
  it('keeps a coach’s request as the next action', async () => {
    await render([course(0)]);
    const submissions = [{ id: 's1', status: 'revision_requested', programId: NEO, milestoneTitle: 'Block map', coachFeedback: 'Add a key.' }];
    await render([course(1)], { submissions });
    expect(finishScreen().textContent).toContain('Block map');
  });
  it('stays until the learner moves on, then doesn’t come back', async () => {
    for (const selector of ['.ls-primary', '.ls-finish-work']) {
      localStorage.clear();
      await render([course(0)]);
      await render([course(1)]); await render([course(1)]);
      expect(finishScreen()).toBeTruthy();
      await press(selector);
      await render([course(1)]);
      expect(finishScreen()).toBeNull();
    }
  });
  it('doesn’t replay when a session is unticked and ticked again', async () => {
    rememberNewProjects('u1', [course(0)]); markSeen('u1', course(1));
    rememberNewProjects('u1', [course(0)]);
    expect(newFinish([course(1)], readSeen('u1'))).toBeNull();
    expect(newFinish([course(2)], readSeen('u1')).number).toBe(2);
  });
  it('names the newest of several finished stages, and marks them all', () => {
    rememberNewProjects('u1', [course(0)]);
    expect(newFinish([course(2)], readSeen('u1'))).toMatchObject({ number: 2, total: 3, done: [1, 2], whole: false });
  });
  it('says so when the whole project is finished', async () => {
    await render([course(2)]); await render([course(3)]);
    expect(host.querySelector('h2').textContent).toBe('You finished Neo-Bangkok 2040');
    expect(host.textContent).toContain('All 3 stages, finished');
  });
  it('says nothing when progress is unknown, needs re-checking or can’t be remembered', async () => {
    await render([course(0)]);
    for (const extra of [{ progressUnavailable: true }, { needsRecheck: true }]) { await render([course(1, extra)]); expect(finishScreen()).toBeNull(); }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    await render([course(1)]);
    expect(finishScreen()).toBeNull();
  });
  it('keeps each learner’s record apart, and survives a damaged one', () => {
    rememberNewProjects('u1', [course(0)]);
    expect(newFinish([course(1)], readSeen('u2'))).toBeNull();
    for (const bad of ['[]', 'null', '3', `{"${NEO}":"x"}`]) { localStorage.setItem('hearisland.explorerStages.v1:u3', bad); expect(newFinish([course(1)], readSeen('u3'))).toBeNull(); rememberNewProjects('u3', [course(0)]); expect(newFinish([course(1)], readSeen('u3'))).toBeTruthy(); }
  });
  it('marks every finished stage in the scene, hides it from screen readers and leaves it out of calm view', async () => {
    await render([course(1)]); await render([course(2)]);
    expect(host.querySelector('img').getAttribute('src')).toBe(sceneFor(NEO));
    expect(host.querySelector('.ls-trail').getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelectorAll('.ls-trail circle')).toHaveLength(2);
    expect(host.querySelectorAll('.ls-trail .is-new')).toHaveLength(1);
    await render([course(2)], { calm: true });
    expect(finishScreen().querySelector('img, .ls-trail')).toBeNull();
    expect(host.querySelector('h2').textContent).toBe('You finished Citizen Dilemma');
  });
  it('never shows points, levels, streaks or praise it can’t back up', async () => {
    await render([course(0)]); await render([course(1)]);
    expect(host.textContent).not.toMatch(/\bXP\b|Level \d|streak|badge|good job|amazing|undefined|\{/i);
  });
  it('speaks Thai and Chinese', async () => {
    await render([course(0)]);
    lang.now = 'th'; await render([course(1)]); expect(host.querySelector('h2').textContent).toBe('คุณทำ Heatwave Recon เสร็จแล้ว');
    lang.now = 'zh'; await render([course(1)]); expect(host.querySelector('h2').textContent).toBe('你完成了“Heatwave Recon”');
  });
  it('places markers in order inside the picture, the last at the end of the trail', () => {
    for (const id of [NEO, 'other', 'constructor']) {
      const points = [1, 2, 3, 4, 5, 6, 7].map((n) => trailPoint(id, n / 7));
      expect(new Set(points.map(String)).size).toBe(7);
      for (const [px, py] of points) { expect(px).toBeGreaterThan(400); expect(px).toBeLessThan(2280); expect(py).toBeGreaterThan(528); expect(py).toBeLessThan(1200); }
    }
    expect(trailPoint('other', 1)).toEqual([1790, 795]);
    expect(trailPoint('other', 2)).toEqual([1790, 795]);
  });
});
