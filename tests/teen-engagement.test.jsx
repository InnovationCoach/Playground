// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ plan: null, update: null, project: null, apply: null }));
vi.mock('../src/features/goals/useGoalPlan.js', () => ({ useGoalPlan: () => ({ plan: store.plan, update: store.update, loaded: true, syncState: 'saved' }) }));
vi.mock('../src/features/pbl/engine/usePblProject.js', () => ({ usePblProject: () => ({ project: store.project, apply: store.apply, syncState: 'idle' }) }));

import { buildAchievements, topWins } from '../src/features/dashboard/achievements.js';
import { WinsCard } from '../src/features/dashboard/Wins.jsx';
import { buildPersonalizedLearningMap } from '../src/features/dashboard/personalizedLearningMap.js';
import { splitGoals } from '../src/features/dashboard/slideModel.js';
import { DailyGoalsNotice } from '../src/features/goals/DailyGoalsNotice.jsx';
import { PblStudio } from '../src/features/pbl/PblStudio.jsx';
import { newProject } from '../src/features/pbl/engine/pblProject.js';
import { hydratePlan } from '../src/features/goals/goalPlan.js';
import { studentContext } from '../src/features/spark/sparkContext.js';
import { readUniverse, summariseUniverse } from '../src/features/universe/playground/progressSummary.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { markLabDone, solveMissionMaths, galaxyProgress } from '../src/features/universe/playground/journey.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const render = (element) => act(() => root.render(element));
const click = (element) => act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true })));
beforeEach(() => {
  localStorage.clear();
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
  store.update = vi.fn(); store.apply = vi.fn();
  store.plan = hydratePlan({ goals: [{ id: 'g1', explore: 'Build a robot', done: false, steps: [{ id: 's1', text: 'Sketch it', done: false }] }], focus: { habit: 'Ask one question' }, updatedAt: 1 });
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('Look what you did', () => {
  it('counts finished goals the same way as the goals section', () => {
    const plan = { goals: [{ explore: 'A', done: true, steps: [] }, { explore: 'B', done: false, steps: [{ id: 's', text: 'x', done: true }] }] };
    expect(splitGoals(plan).completed).toHaveLength(1);
    expect(buildAchievements({ plan }).map((w) => w.title)).toEqual(['You finished 1 goal']);
  });

  it('shows nothing, not zeros, when nothing is finished', () => {
    expect(buildAchievements()).toEqual([]);
    expect(buildAchievements({ universe: { planets: [] }, plan: { goals: [] }, courses: [{ program: { id: 'p' }, summary: null }], project: newProject('t') })).toEqual([]);
    render(<WinsCard wins={[]} />);
    expect(host.innerHTML).toBe('');
  });

  it('collects real wins, and leaves out progress that could not be loaded', () => {
    const wins = buildAchievements({
      universe: { planets: [{ id: 'thalassa', name: 'Thalassa', done: 7, total: 7, next: null }, { id: 'aurelia', name: 'Aurelia', done: 1, total: 6, next: 'Win the crew mission' }] },
      plan: { goals: [{ explore: 'Build a robot', done: true, steps: [] }, { explore: 'Later', done: false, steps: [{ id: 's', text: 'x', done: true }] }] },
      courses: [{ program: { id: 'a', title: 'A' }, summary: { done: 1 } }, { program: { id: 'b', title: 'B' }, summary: { done: 4 }, needsRecheck: true }],
      project: { ...newProject('t'), evidence: [{ id: 'e' }] }, verified: 2
    });
    expect(wins.map((w) => w.title)).toEqual(['You finished Thalassa', '1 of 6 missions done on Aurelia', 'Your coach confirmed 2 skills', '1 project session done', 'You finished 1 goal', '1 piece of work saved']);
    expect(topWins(wins).map((w) => w.kind)).toEqual(['universe', 'coach', 'project']);
    expect(topWins(wins, 12)).toHaveLength(6);
    expect(topWins(wins, 12)[0].title).toBe('You finished Thalassa');
  });

  it('reads Universe wins from the saved journey, and survives damaged data', () => {
    expect(summariseUniverse(initialPlaygroundState()).planets).toEqual([]);
    let state = markLabDone(initialPlaygroundState(), 'lyra-spiral');
    state = solveMissionMaths(state, galaxyProgress(state, 'lyra-spiral').steps[0].mathsId);
    expect(summariseUniverse(state).planets).toEqual([expect.objectContaining({ name: 'Thalassa', done: 1, total: 7 })]);
    for (const bad of [{}, { journey: 5 }, { planets: null, buildLayouts: 'x' }]) expect(() => summariseUniverse(bad)).not.toThrow();
  });
});

describe('every page agrees on the stage', () => {
  const program = { id: 'smart', title: 'Smart Cities: Energy', phases: [{ id: 'explore' }, { id: 'prototype' }, { id: 'share' }] };
  const project = { ...newProject('t'), currentPhase: 'prototype', updatedAt: 5 };
  const title = (course) => buildPersonalizedLearningMap({ project, courses: [{ program, ...course }] }).weeklyMission.title;

  it('never borrows the term project stage for another project', () => {
    expect(title({ summary: null })).toBe('Smart Cities · Stage: Explore');
    expect(title({ summary: { next: { phaseId: 'share' } } })).toBe('Smart Cities · Stage: Share');
    expect(title({ summary: { next: null } })).toBe('Smart Cities · Stage: Share');
    expect(title({ summary: null, progressUnavailable: true })).toBe('Smart Cities');
    expect(buildPersonalizedLearningMap({ project, courses: [] }).weeklyMission.title).toBe('EcoCool · Stage: Explore'); // only suggested, not started
  });

  it('marks the learner’s stage on the term plan and follows the account copy when it arrives', () => {
    const current = () => host.querySelector('.pb-term-strip [aria-current="step"] span').textContent;
    store.project = { ...newProject('t') };
    render(<PblStudio uid="u" role="student" tab="project" />);
    expect(current()).toBe('Explore');
    store.project = project;
    render(<PblStudio uid="u" role="student" tab="project" classIds={[]} />);
    expect(current()).toBe('Prototype');
    expect(host.querySelector('#pb-phase-title').textContent).toBe('Prototype');
  });

  it('says where you are, without a zero, on Home', () => {
    const t = (key, values) => `${key} ${JSON.stringify(values)}`;
    expect(studentContext({ project }, t).project).toBe('spark.ctx.nowIn {"phase":"Prototype"}');
    expect(studentContext({ project: { ...project, tasksDone: { explore: [0] } } }, t).project).toContain('"done":1');
  });
});

describe('Today’s goals button', () => {
  const pill = () => host.querySelector('.gl-pill');
  const panel = () => host.querySelector('#gl-notice');

  it('stays closed until asked, then opens, ticks and closes', () => {
    render(<DailyGoalsNotice uid="u" />);
    expect(pill().getAttribute('aria-label')).toMatch(/^Today's goals: 0 of \d done$/);
    expect(panel()).toBeNull();
    click(pill());
    expect(panel()).not.toBeNull();
    click(host.querySelector('.gl-check'));
    expect(store.update).toHaveBeenCalledOnce();
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(pill());
    click(pill());
    act(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(panel()).toBeNull();
  });

  it('can be hidden for the day and respects reminder settings', () => {
    render(<DailyGoalsNotice uid="u" />);
    click(pill());
    click([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Hide for today'));
    expect(pill()).toBeNull();
    act(() => root.unmount()); root = createRoot(host); localStorage.clear();
    store.plan = { ...store.plan, notificationPrefs: { dailyReminder: false } };
    render(<DailyGoalsNotice uid="u" />);
    expect(pill()).toBeNull();
  });
});

it('lets learners preview another stage without moving their saved milestone', () => {
  store.project = newProject('t');
  render(<PblStudio uid="u" role="student" tab="project" />);
  click(host.querySelectorAll('.pb-step')[1]);
  expect(store.apply).not.toHaveBeenCalled();
  click(host.querySelector('.pb-phase-head button'));
  expect(store.apply).toHaveBeenCalledTimes(1);
});

it('says My Universe could not sync when the request is refused or the learner is offline', async () => {
  const auth = { currentUser: { uid: 'u', getIdToken: async () => 'token' } };
  const real = globalThis.fetch;
  try {
    for (const failing of [async () => ({ ok: false }), async () => { throw new TypeError('offline'); }]) {
      globalThis.fetch = failing;
      expect((await readUniverse('u', auth)).unavailable).toBe(true);
    }
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ state: null }) });
    expect((await readUniverse('u', auth))?.unavailable).toBeUndefined();
  } finally { globalThis.fetch = real; }
});
