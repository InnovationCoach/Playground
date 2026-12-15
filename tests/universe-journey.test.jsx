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
  STORM_PASS_SCORE, bestStorm, currentGalaxy, galaxyProgress, getCharacter, hasLanded, isGalaxyUnlocked,
  journeyCrew, journeySteps, labStatus, markLabDone, recordStormResult, setActiveGalaxy, setCharacter, setJourneyCrew,
  solveMissionMaths, storyPrelude, saveStoryPrelude, coreSteps, missionStepsSolved
} from '../src/features/universe/playground/journey.js';
import { MISSION_MATHS, missionMaths } from '../src/features/universe/playground/journeyMaths.js';
import { checkAnswer } from '../src/features/universe/playground/mathsChallenges.js';
import { JourneyMaths, PlanetMissionSheet } from '../src/features/universe/playground/JourneyMaths.jsx';
import { PLANET_MISSIONS, planetMissionById, planetMissionsFor, planetStepById } from '../src/features/universe/playground/planetMissions.js';
import { newlyUnlockedParts, partAllowance } from '../src/features/universe/playground/buildBay.js';
import { MISSION_BUILDS } from '../src/features/universe/playground/missionBuilds.js';
import { initialPlaygroundState, mergeRemotePlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { JourneyTracker } from '../src/features/universe/playground/JourneyTracker.jsx';
import { CrewDeckModal } from '../src/features/universe/playground/CrewDeckModal.jsx';
import { MissionAcademyModal } from '../src/features/universe/playground/MissionAcademy.jsx';
import { ACADEMY_GAPS, ACADEMY_LESSONS, academyLock, lessonById, lessonDone, lessonsForGalaxy, lessonsForStep, lessonsToDo, solveAcademyCheck } from '../src/features/universe/playground/missionAcademy.js';
import { CREW_GALAXIES, missionById } from '../src/features/universe/playground/crewMissions.js';
import { sanitizeJourney } from '../server/routes/universePlayground.js';
import { readFileSync } from 'node:fs';
import { buildSyllabus } from '../tools/mission-academy/build-syllabus.mjs';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const base = () => initialPlaygroundState();
const it_ = (partId, x, z) => ({ partId, x, z, rot: 0 });
// Pad is at (4,4). Everything sits in one row so it is joined to the pad.
const goodLab = [it_('rain-gauge', 1, 4), it_('corridor', 2, 4), it_('wind-sensor', 3, 4), it_('field-lab', 5, 4), it_('wind-sensor', 6, 4)];
const withLayout = (state, planetId, items) => ({ ...state, buildLayouts: { ...(state.buildLayouts || {}), [planetId]: { items } } });
const solve = (s, galaxyId, step) => solveMissionMaths(s, missionMaths(galaxyId, step).id);
const solvePlanet = (s, missionId) => planetMissionById(missionId).steps.reduce((acc, st) => solveMissionMaths(acc, st.id), s);
const planetsDone = (s, galaxyId) => planetMissionsFor(galaxyId).reduce((acc, m) => solvePlanet(acc, m.id), s);
// A crew mission won in a crew run: the crewMissions record and the journey's crewWins entry.
const crewWon = (s, missionId = 'crew-storm-shelter', extra = {}) => ({
  ...s,
  crewMissions: { ...(s.crewMissions || {}), [missionId]: { status: 'success', ...extra } },
  journey: { ...(s.journey || {}), crewWins: { ...(s.journey?.crewWins || {}), [missionId]: 1 } }
});
// Lab, storm and crew done (with their maths), the shelter not built yet and no planet mission solved.
const coreDone = (s) => {
  let st = solve(recordStormResult(labDone(s), 'thalassa', { score: 80 }), 'lyra-spiral', 'storm');
  st = solve(crewWon(st), 'lyra-spiral', 'crew');
  return st;
};
const labDone = (s) => solve(markLabDone(s, 'lyra-spiral'), 'lyra-spiral', 'lab');
const lyraDone = (s) => {
  let st = labDone(s);
  st = solve(recordStormResult(st, 'thalassa', { score: 80 }), 'lyra-spiral', 'storm');
  st = solve(st, 'lyra-spiral', 'crew');
  st = crewWon(st, 'crew-storm-shelter', { built: true });
  return planetsDone(st, 'lyra-spiral');
};

describe('journey model', () => {
  it('opens only the first galaxy at the start', () => {
    const s = base();
    expect(isGalaxyUnlocked(s, 'lyra-spiral')).toBe(true);
    expect(isGalaxyUnlocked(s, 'aurora-elliptical')).toBe(false);
    expect(isGalaxyUnlocked(s, 'helix-rift')).toBe(false);
    expect(currentGalaxy(s)).toBe('lyra-spiral');
  });

  it('has lab, storm and crew on a storm planet and lab then crew elsewhere', () => {
    expect(coreSteps('lyra-spiral')).toEqual(['lab', 'storm', 'crew']);
    expect(coreSteps('aurora-elliptical')).toEqual(['lab', 'crew']);
    expect(journeySteps('lyra-spiral')).toEqual(['lab', 'storm', 'crew', 'pm-thalassa-shelter', 'pm-thalassa-wind', 'pm-thalassa-tide', 'pm-thalassa-ignis']);
    expect(journeySteps('aurora-elliptical')).toEqual(['lab', 'crew', 'pm-aurelia-greenhouse', 'pm-aurelia-water']);
  });

  it('keeps later steps closed until the one before is done', () => {
    const p = galaxyProgress(base(), 'lyra-spiral');
    expect(p.next.id).toBe('lab');
    expect(p.steps.map((x) => x.open)).toEqual([true, false, false, false, false, false, false]);
  });

  it('checks the lab checklist: sensors apart, gauge in the open, all joined', () => {
    expect(labStatus(withLayout(base(), 'thalassa', goodLab), 'thalassa').done).toBe(true);
    const close = goodLab.map((i) => (i.partId === 'wind-sensor' && i.x === 6 ? it_('wind-sensor', 3, 5) : i));
    expect(labStatus(withLayout(base(), 'thalassa', close), 'thalassa').goals.find((g) => g.id === 'wind').done).toBe(false);
    const covered = [...goodLab, it_('field-lab', 1, 5)];
    expect(labStatus(withLayout(base(), 'thalassa', covered), 'thalassa').goals.find((g) => g.id === 'rain').done).toBe(false);
    const loose = [...goodLab, it_('wind-sensor', 8, 8)];
    expect(labStatus(withLayout(base(), 'thalassa', loose), 'thalassa').goals.find((g) => g.id === 'joined').done).toBe(false);
  });

  it('gives lab parts from the start and sends the mission kit once the lab is done', () => {
    const s = base();
    const before = partAllowance(s, 'thalassa');
    expect(before['field-lab']).toBe(1);
    expect(before['wind-sensor']).toBe(2);
    expect(before['shelter-pod']).toBe(0);
    expect(newlyUnlockedParts(s, 'thalassa').some((p) => p.source?.type === 'journey')).toBe(false);
    const after = markLabDone(s, 'lyra-spiral');
    expect(partAllowance(after, 'thalassa')['shelter-pod']).toBeGreaterThan(0);
    // The lab is built but its maths is not solved yet, so the lab step is still the next one.
    const p = galaxyProgress(after, 'lyra-spiral');
    expect(p.next).toMatchObject({ id: 'lab', activity: true, maths: false, mathsId: 'mm-lyra-lab' });
    expect(galaxyProgress(labDone(s), 'lyra-spiral').next.id).toBe('storm');
  });

  it('keeps the best storm score and passes at the threshold', () => {
    let s = labDone(base());
    s = recordStormResult(s, 'thalassa', { score: 70 });
    s = recordStormResult(s, 'thalassa', { score: 40 });
    expect(bestStorm(s, 'thalassa')).toBe(70);
    expect(s.journey.storms.thalassa.runs).toBe(2);
    expect(recordStormResult(s, 'thalassa', { score: 'x' })).toBe(s);
    const low = recordStormResult(labDone(base()), 'thalassa', { score: STORM_PASS_SCORE - 1 });
    expect(galaxyProgress(low, 'lyra-spiral').next).toMatchObject({ id: 'storm', activity: false });
    const pass = recordStormResult(labDone(base()), 'thalassa', { score: STORM_PASS_SCORE });
    expect(galaxyProgress(pass, 'lyra-spiral').next).toMatchObject({ id: 'storm', activity: true, maths: false });
    expect(galaxyProgress(solve(pass, 'lyra-spiral', 'storm'), 'lyra-spiral').next.id).toBe('crew');
  });

  it('opens the next galaxy only when every step is done', () => {
    const s = base();
    const noStorm = crewWon(labDone(s));
    expect(isGalaxyUnlocked(noStorm, 'aurora-elliptical')).toBe(false);
    const noCrewMaths = crewWon(solve(recordStormResult(labDone(s), 'thalassa', { score: 80 }), 'lyra-spiral', 'storm'));
    expect(isGalaxyUnlocked(noCrewMaths, 'aurora-elliptical')).toBe(false);
    const done = lyraDone(s);
    expect(galaxyProgress(done, 'lyra-spiral').complete).toBe(true);
    expect(isGalaxyUnlocked(done, 'aurora-elliptical')).toBe(true);
    expect(currentGalaxy(done)).toBe('aurora-elliptical');
  });

  it('opens a galaxy only from the galaxy before, never from an old crew win', () => {
    const s = { ...base(), crewMissions: { 'crew-greenhouse-colony': { status: 'success' } } };
    expect(isGalaxyUnlocked(s, 'aurora-elliptical')).toBe(false);
    expect(isGalaxyUnlocked(s, 'cygnus-nebula')).toBe(false);
  });

  it('counts the crew step only for a win played in a crew run', () => {
    const ready = solve(solve(recordStormResult(labDone(base()), 'thalassa', { score: 80 }), 'lyra-spiral', 'storm'), 'lyra-spiral', 'crew');
    const oldWin = { ...ready, crewMissions: { 'crew-storm-shelter': { status: 'success' } } };
    expect(galaxyProgress(oldWin, 'lyra-spiral').steps.find((x) => x.id === 'crew').done).toBe(false);
    expect(galaxyProgress(crewWon(ready), 'lyra-spiral').steps.find((x) => x.id === 'crew').done).toBe(true);
  });

  it('saves a character, crew and landing, and ignores bad input', () => {
    let s = setCharacter(base(), 'mira', '#f43f5e');
    expect(getCharacter(s)).toMatchObject({ id: 'mira', name: 'Mira', suit: '#f43f5e', portraitSrc: '/cosmos/story/characters/scientist.webp' });
    // Legacy saved character ids upgrade seamlessly to the matching Storm Comic hero.
    expect(getCharacter(setCharacter(base(), 'nova', '#f43f5e'))).toMatchObject({ id: 'mira', suit: '#f43f5e' });
    expect(setCharacter(s, 'nobody')).toBe(s);
    expect(getCharacter(setCharacter(s, 'kai', 'red')).suit).toBe('#f59e0b');
    const mates = Array.from({ length: 8 }, (_, i) => ({ name: `Mate ${i}`, roleId: 'engineer' }));
    s = setJourneyCrew(s, 'lyra-spiral', 'scientist', [...mates, { name: '', roleId: 'x' }, null]);
    expect(journeyCrew(s, 'lyra-spiral').classmates).toHaveLength(6);
    expect(s.crewRole).toBe('scientist');
    expect(hasLanded(s, 'lyra-spiral')).toBe(false);
    s = setActiveGalaxy(s, 'lyra-spiral');
    expect(hasLanded(s, 'lyra-spiral')).toBe(true);
    expect(setActiveGalaxy(s, 'nowhere')).toBe(s);
  });

  it('keeps journey progress when the server state is merged in', () => {
    const local = markLabDone(base(), 'lyra-spiral');
    const merged = mergeRemotePlaygroundState(local, { ...base() });
    expect(merged.journey?.labs?.thalassa).toBeTruthy();
  });
});

let host; let root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.clear(); });
const byText = (sel, text) => [...document.body.querySelectorAll(sel)].find((el) => el.textContent.includes(text));
const render = async (el) => { await act(async () => root.render(el)); };

describe('JourneyTracker', () => {
  const props = (state, extra = {}) => ({ state, galaxyId: 'lyra-spiral', galaxyName: 'Lyra Spiral', planetName: 'Thalassa', onLab: vi.fn(), onStorm: vi.fn(), onFly: vi.fn(), onCrew: vi.fn(), onDashboard: vi.fn(), ...extra });

  it('starts with the lab and locks the rest', async () => {
    const p = props(base());
    await render(<JourneyTracker {...p} />);
    expect(host.textContent).toContain('0 of 7 done');
    expect(host.textContent).toContain('Planet missions · 0 of 4');
    expect(host.querySelectorAll('li.is-locked')).toHaveLength(6);
    await act(async () => byText('button', 'Set up the lab').click());
    expect(p.onLab).toHaveBeenCalled();
    await act(async () => byText('button', 'All galaxies').click());
    expect(p.onDashboard).toHaveBeenCalled();
  });

  it('asks for the mission maths once the lab is built', async () => {
    const onMaths = vi.fn();
    await render(<JourneyTracker {...props(markLabDone(base(), 'lyra-spiral'), { onMaths })} />);
    expect(host.textContent).toContain('The faulty reading');
    await act(async () => byText('button', 'Solve the mission maths').click());
    expect(onMaths).toHaveBeenCalledWith('mm-lyra-lab', 'Set up your field lab');
  });

  it('asks to land first, then starts the storm on the planet', async () => {
    const s = labDone(base());
    const p = props(s);
    await render(<JourneyTracker {...p} />);
    await act(async () => byText('button', 'Land on Thalassa').click());
    expect(p.onFly).toHaveBeenCalled();
    const q = props(s, { onPlanet: true, canStorm: true });
    await render(<JourneyTracker {...q} />);
    await act(async () => byText('button', 'Start the storm test').click());
    expect(q.onStorm).toHaveBeenCalled();
  });

  it('offers the crew mission after the storm, then says the galaxy is done', async () => {
    const s = solve(recordStormResult(labDone(base()), 'thalassa', { score: 75 }), 'lyra-spiral', 'storm');
    const p = props(s);
    await render(<JourneyTracker {...p} />);
    expect(host.textContent).toContain('Best score: 75');
    await act(async () => byText('button', 'Start the crew mission').click());
    expect(p.onCrew).toHaveBeenCalled();
    await render(<JourneyTracker {...props(lyraDone(base()))} />);
    expect(host.textContent).toContain('Every mission on Thalassa is done');
  });
});

describe('Crew Deck as the My Universe dashboard', () => {
  const journeyProps = () => ({ onLand: vi.fn(), onContinue: vi.fn(), onView: vi.fn() });
  const deck = (state, journey, onChange = vi.fn()) => (
    <CrewDeckModal state={state} onChange={onChange} onClose={vi.fn()} notify={vi.fn()} journey={journey} motion={false}
      galaxyNames={{ 'lyra-spiral': 'Lyra Spiral', 'aurora-elliptical': 'Aurora Elliptical' }} />
  );

  it('offers the first galaxy and lets locked galaxies be viewed only', async () => {
    const j = journeyProps();
    await render(deck(base(), j));
    const cards = [...document.body.querySelectorAll('button')];
    expect(cards.some((b) => b.textContent.includes('Start mission'))).toBe(true);
    const locked = cards.find((b) => b.textContent.includes('View only'));
    expect(locked).toBeTruthy();
    await act(async () => locked.click());
    expect(j.onView).toHaveBeenCalled();
  });

  it('picks a character, role and crew, then lands', async () => {
    const j = journeyProps();
    let saved = null;
    function Harness() {
      const [st, setSt] = React.useState(base());
      saved = st;
      return deck(st, j, setSt);
    }
    await render(<Harness />);
    await act(async () => byText('button', 'Start mission').click());
    expect(document.body.textContent).toContain('Choose your explorer');
    await act(async () => byText('button', 'Kai').click());
    expect(document.body.querySelector('img[src="/cosmos/story/characters/engineer.webp"]')).toBeTruthy();
    for (let i = 0; i < 5 && !byText('button', 'Next: the story'); i += 1) {
      const next = byText('button', 'Next') || byText('button', 'Continue');
      if (!next) break;
      if (next.disabled) {
        const role = byText('button', 'Scientist');
        if (role) await act(async () => role.click());
      }
      await act(async () => next.click());
    }
    // The story comes before landing: read until the roles start work.
    await act(async () => byText('button', 'Next: the story').click());
    for (let i = 0; i < 12 && !byText('button', 'Land on'); i += 1) {
      const opt = byText('button', 'The ridge');
      const next = byText('button', 'Ready to land') || byText('button', 'Next');
      await act(async () => (opt || next).click());
    }
    expect(document.body.textContent).toContain('Story read.');
    const land = byText('button', 'Land on');
    expect(land?.textContent).toContain('Thalassa');
    await act(async () => land.click());
    expect(j.onLand).toHaveBeenCalled();
    expect(saved.journey.active).toBe('lyra-spiral');
    expect(saved.journey.character.id).toBe('kai');
    expect(saved.journey.crews['lyra-spiral']).toBeTruthy();
    expect(storyPrelude(saved, 'lyra-spiral')).toMatchObject({ sceneId: 's7', decisions: { site: 'ridge' } });
  });

  it('skips the opening it already read and goes straight to the crew tasks', async () => {
    const j = journeyProps();
    let s = setCharacter(base(), 'nova');
    s = setJourneyCrew(s, 'lyra-spiral', 'scientist', []);
    s = setActiveGalaxy(s, 'lyra-spiral');
    s = saveStoryPrelude(s, 'lyra-spiral', { sceneId: 's7', segment: 2, decisions: { site: 'ridge' } });
    s = solve(recordStormResult(labDone(s), 'thalassa', { score: 80 }), 'lyra-spiral', 'storm');
    await render(deck(s, j));
    await act(async () => byText('button', 'Lyra').click());
    const start = byText('button', 'Start the mission');
    expect(start).toBeTruthy();
    await act(async () => start.click());
    expect(document.body.textContent).not.toContain('Incoming transmission');
    expect(document.body.querySelector('.sp-option, [class*="sp-"]')).toBeNull();
  });

  it('sends a learner who already landed straight back to the next step', async () => {
    const j = journeyProps();
    let s = setCharacter(base(), 'nova');
    s = setJourneyCrew(s, 'lyra-spiral', 'scientist', []);
    s = setActiveGalaxy(s, 'lyra-spiral');
    await render(deck(s, j));
    await act(async () => byText('button', 'Lyra').click());
    expect(j.onContinue).toHaveBeenCalled();
  });
});

describe('mission maths', () => {
  it('has one checkpoint for every journey step, Grade 6 and up', () => {
    for (const g of ['lyra-spiral', 'aurora-elliptical', 'cygnus-nebula', 'helix-rift']) {
      for (const step of coreSteps(g)) expect(missionMaths(g, step), `${g} ${step}`).toBeTruthy();
    }
    expect(new Set(MISSION_MATHS.map((m) => m.id)).size).toBe(MISSION_MATHS.length);
    for (const m of MISSION_MATHS) {
      expect(m.grade).toMatch(/Grade/);
      expect(m.grade).not.toMatch(/Grades? [45]\b/);
      expect(m.hints.length).toBeGreaterThanOrEqual(2);
      expect(m.solution.length).toBeGreaterThanOrEqual(2);
      expect(checkAnswer(m, String(m.answer)).correct).toBe(true);
      expect(checkAnswer(m, String(m.answer + 1)).correct).toBe(false);
    }
  });

  it('checks the worked answers', () => {
    expect((6 * 42) - (5 * 36 + 30)).toBe(42);
    expect(20 * Math.sqrt(36)).toBe(120);
    expect(3 * 6 + 5 * 4).toBe(38);
    expect((6 + 10) / (40 + 10)).toBeCloseTo(0.32);
    expect([59 % 4, 59 % 5, 59 % 6]).toEqual([3, 4, 5]);
    expect(Math.hypot(12, 9)).toBe(15);
    expect((1 - 1 / 2) / (1 / 6)).toBeCloseTo(3);
    expect(Math.round((1 - 0.2 * 0.2 * 0.5) * 100)).toBe(98);
    expect([1000 * 0.9 ** 6 >= 500, 1000 * 0.9 ** 7 < 500]).toEqual([true, true]);
  });

  it('records a solve once, gives no credits and ignores unknown ids', () => {
    const s = base();
    const a = solveMissionMaths(s, 'mm-lyra-lab', 5);
    expect(a.journey.maths['mm-lyra-lab']).toBe(5);
    expect(a.credits).toBe(s.credits);
    expect(solveMissionMaths(a, 'mm-lyra-lab', 9)).toBe(a);
    expect(solveMissionMaths(s, 'nope')).toBe(s);
  });

  it('saves where the story stopped before landing', () => {
    const s = saveStoryPrelude(base(), 'lyra-spiral', { sceneId: 's7', segment: 2, decisions: { site: 'quarry' }, history: [1] });
    expect(storyPrelude(s, 'lyra-spiral')).toEqual({ sceneId: 's7', segment: 2, decisions: { site: 'quarry' } });
    expect(storyPrelude(saveStoryPrelude(base(), 'lyra-spiral', null, true), 'lyra-spiral')).toEqual({ skipped: true });
  });

  it('shows hints, rejects a wrong answer and clears on the right one', async () => {
    const onSolve = vi.fn();
    await render(<JourneyMaths challenge={missionMaths('lyra-spiral', 'lab')} onSolve={onSolve} onClose={vi.fn()} />);
    await act(async () => byText('button', 'Show a hint').click());
    expect(host.textContent).toContain('Step 1.');
    const input = host.querySelector('#jm-input');
    const type = async (v) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      await act(async () => { setter.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); });
      await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    };
    await type('36');
    expect(host.textContent).toContain('Not yet');
    expect(onSolve).not.toHaveBeenCalled();
    await type('42 km/h');
    expect(onSolve).toHaveBeenCalledWith('mm-lyra-lab');
    expect(host.textContent).toContain('Worked solution');
  });
});

describe('planet missions', () => {
  it('gives every journey planet at least 2 missions, each with 2–3 maths steps at Grade 6 and up', () => {
    for (const g of ['lyra-spiral', 'aurora-elliptical', 'cygnus-nebula', 'helix-rift']) expect(planetMissionsFor(g).length).toBeGreaterThanOrEqual(2);
    expect(planetMissionsFor('lyra-spiral')).toHaveLength(4);
    const ids = PLANET_MISSIONS.flatMap((m) => [m.id, ...m.steps.map((st) => st.id)]);
    expect(new Set([...ids, ...MISSION_MATHS.map((m) => m.id)]).size).toBe(ids.length + MISSION_MATHS.length);
    for (const m of PLANET_MISSIONS) {
      expect(m.steps.length).toBeGreaterThanOrEqual(2);
      expect(m.steps.length).toBeLessThanOrEqual(3);
      expect(m.grade).not.toMatch(/Grades? [45]\b/);
      expect(m.facts.length).toBeGreaterThan(0);
      for (const st of m.steps) {
        expect(st.hints.length, st.id).toBeGreaterThanOrEqual(2);
        expect(checkAnswer(st, String(st.answer)).correct, st.id).toBe(true);
        expect(checkAnswer(st, String(st.answer * 2 + 1)).correct, st.id).toBe(false);
      }
    }
  });

  it('checks the worked answers', () => {
    expect(Math.ceil((30 * 1.2) / 6)).toBe(6);
    expect(Math.ceil((30 * 3 * 3) / 120)).toBe(3);
    const full = 20 * 0 + 50 * 0.1 + 60 * 0.35 + 30 * 0.75 + 8 * 1;
    expect(full).toBeCloseTo(56.5);
    expect((full / 168) * 100).toBeCloseTo(33.6, 1);
    expect(Math.ceil(2 / (full / 168))).toBe(6);
    expect((4.8 - 1.2) / 6).toBeCloseTo(0.6);
    expect((3.6 - 1.2) / 0.6).toBeCloseTo(4);
    expect(Math.round((4.8 * 1.25 - 5.5) * 100)).toBe(50);
    expect(24 / (8 - 8 * 0.25)).toBe(4);
    expect(250 + 3 * 10 - 24 * 3 * 3).toBe(64);
    expect(1800000 / 45000).toBe(40);
    expect((40 / 10) * 3 + 4 + 2).toBe(18);
    expect((Math.ceil(40 / 24) + 2) * 6 * 2.5).toBe(60);
    expect((36 * 2500) / 30000).toBe(3);
    expect(Math.round(30000 * 1.2 * 1.2)).toBe(43200);
    expect((360 * 0.25) / (12 * 7.5)).toBe(1);
    expect(50 + 9 * 90 - 7 * 90).toBe(230);
    expect(Math.hypot(7, 2.4)).toBeCloseTo(7.4);
    expect(24 / (12 / 8 + 12 / 12)).toBeCloseTo(9.6);
    expect(Math.ceil((15 - 4) / 1.5)).toBe(8);
    expect(3.14 * 50 * 50).toBeCloseTo(7850);
    expect(2 * 5 * 0.4 * 24).toBeCloseTo(96);
    expect(Math.ceil((4 * 9) / 20)).toBe(2);
    expect(340 * 6).toBe(2040);
    expect(0.95 ** 10 * 100).toBeCloseTo(59.9, 1);
  });

  it('agrees with the Build Bay: the numbers the maths gives are the numbers the build asks for', () => {
    const goal = (build, id) => MISSION_BUILDS[build].goals.find((g) => g.id === id).label;
    const ans = (stepId) => String(planetStepById(stepId).answer);
    expect(goal('crew-storm-shelter', 'pods')).toContain(`Place ${ans('pm-thal-shelter-pods')} shelter pods`);
    expect(goal('crew-greenhouse-colony', 'modules')).toContain(`Place ${ans('pm-aur-gh-modules')} greenhouse modules`);
    expect(goal('crew-storm-grid', 'night')).toContain(`Add ${ans('pm-tem-grid-battery')} night batteries`);
  });

  it('opens one mission at a time after the crew mission, and needs the build where there is one', () => {
    let s = coreDone(base());
    let p = galaxyProgress(s, 'lyra-spiral');
    expect(p.next).toMatchObject({ id: 'pm-thalassa-shelter', kind: 'planet', maths: false, activity: false, build: 'crew-storm-shelter' });
    expect(p.steps.find((x) => x.id === 'pm-thalassa-wind').open).toBe(false);
    s = solvePlanet(s, 'pm-thalassa-shelter');
    p = galaxyProgress(s, 'lyra-spiral');
    expect(p.next).toMatchObject({ id: 'pm-thalassa-shelter', maths: true, activity: false });
    s = { ...s, crewMissions: { 'crew-storm-shelter': { status: 'success', built: true } } };
    expect(galaxyProgress(s, 'lyra-spiral').next.id).toBe('pm-thalassa-wind');
    s = solveMissionMaths(s, 'pm-thal-wind-hours');
    expect(missionStepsSolved(s, 'pm-thalassa-wind')).toBe(1);
    expect(galaxyProgress(s, 'lyra-spiral').next.id).toBe('pm-thalassa-wind');
    s = solvePlanet(s, 'pm-thalassa-wind');
    expect(galaxyProgress(s, 'lyra-spiral').next.id).toBe('pm-thalassa-tide');
    expect(isGalaxyUnlocked(s, 'aurora-elliptical')).toBe(false);
    s = solvePlanet(solvePlanet(s, 'pm-thalassa-tide'), 'pm-thalassa-ignis');
    expect(galaxyProgress(s, 'lyra-spiral').complete).toBe(true);
    expect(isGalaxyUnlocked(s, 'aurora-elliptical')).toBe(true);
    expect(s.credits).toBe(base().credits);
  });

  it('folds to its header while the arrival card is open, and the learner can open it', async () => {
    await render(<JourneyTracker state={coreDone(base())} galaxyId="lyra-spiral" galaxyName="Lyra Spiral" planetName="Thalassa" onDashboard={vi.fn()} crowded />);
    expect(host.textContent).toContain('Build the storm shelter on Thalassa');
    expect(host.textContent).not.toContain('Planet missions · 0 of 4');
    await act(async () => host.querySelector('[aria-label="Show mission steps"]').click());
    expect(host.textContent).toContain('Planet missions · 0 of 4');
  });

  it('shows the next planet mission on the card and opens it', async () => {
    const onMission = vi.fn();
    const onBuildMission = vi.fn();
    const p = { galaxyId: 'lyra-spiral', galaxyName: 'Lyra Spiral', planetName: 'Thalassa', onMission, onBuildMission, onDashboard: vi.fn() };
    let s = coreDone(base());
    await render(<JourneyTracker state={s} {...p} />);
    expect(host.textContent).toContain('Planet missions · 0 of 4');
    expect(host.textContent).toContain('Build the storm shelter on Thalassa');
    await act(async () => byText('button', 'Start the mission').click());
    expect(onMission).toHaveBeenCalledWith('pm-thalassa-shelter');
    s = solvePlanet(s, 'pm-thalassa-shelter');
    await render(<JourneyTracker state={s} {...p} />);
    await act(async () => byText('button', 'Build it on your base').click());
    expect(onBuildMission).toHaveBeenCalledWith('crew-storm-shelter');
  });

  it('runs a planet mission step by step, then sends the crew to build', async () => {
    const onSolve = vi.fn();
    const onBuild = vi.fn();
    await render(<PlanetMissionSheet mission={planetMissionById('pm-thalassa-shelter')} onSolve={onSolve} onBuild={onBuild} onClose={vi.fn()} />);
    expect(host.textContent).toContain('Step 1 of 2: Bunks and supplies');
    expect(byText('button', 'Water for three days').disabled).toBe(true);
    const answer = async (v) => {
      const input = host.querySelector('#jm-input');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      await act(async () => { setter.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); });
      await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    };
    await answer('5');
    expect(host.textContent).toContain('Not yet');
    await answer('4');
    expect(onSolve).toHaveBeenCalledWith('pm-thal-shelter-pods');
    await act(async () => byText('button', 'Next step').click());
    expect(host.textContent).toContain('Step 2 of 2: Water for three days');
    await answer('64 litres');
    expect(onSolve).toHaveBeenCalledWith('pm-thal-shelter-water');
    await act(async () => byText('button', 'Build it on your base').click());
    expect(onBuild).toHaveBeenCalledWith('crew-storm-shelter');
  });

  it('says the mission is complete when it has no build', async () => {
    const m = planetMissionById('pm-thalassa-tide');
    await render(<PlanetMissionSheet mission={m} solvedIds={m.steps.map((st) => st.id)} onClose={vi.fn()} />);
    expect(host.textContent).toContain('Mission complete!');
    expect(host.textContent).toContain('Step 3 of 3');
  });
});

describe('Mission Academy', () => {
  const solveLesson = (s, l) => l.practice.reduce((acc, p) => solveAcademyCheck(acc, p.id), s);

  it('has one lesson per subject in every galaxy, with answers its own solutions reach', () => {
    for (const g of CREW_GALAXIES) expect(lessonsForGalaxy(g.galaxyId).map((l) => l.subject)).toEqual(['math', 'physics', 'design', 'health']);
    const ids = ACADEMY_LESSONS.flatMap((l) => l.practice.map((p) => p.id));
    expect(new Set(ids).size).toBe(32);
    for (const p of ACADEMY_LESSONS.flatMap((l) => l.practice)) {
      expect(checkAnswer(p, String(p.answer)).correct, p.id).toBe(true);
      expect(p.solution.join(' ').replace(/,/g, ''), p.id).toContain(String(p.answer));
      for (const n of p.nudges || []) expect(checkAnswer(p, String(n.match)), p.id).toMatchObject({ correct: false, nudge: n.message });
    }
  });

  it('covers every crew task, mission maths and planet mission, or lists it as a gap', () => {
    for (const g of CREW_GALAXIES) {
      const tasks = Object.entries(missionById(g.missionId).tasks).flatMap(([r, t]) => t.map((_, i) => `${r}-${i + 1}`));
      const needed = [...tasks, ...MISSION_MATHS.filter((m) => m.galaxyId === g.galaxyId).map((m) => m.id), ...PLANET_MISSIONS.filter((m) => m.galaxyId === g.galaxyId).map((m) => m.id)];
      const covered = new Set(lessonsForGalaxy(g.galaxyId).flatMap((l) => l.covers));
      expect([...covered].filter((id) => !needed.includes(id))).toEqual([]);
      expect(needed.filter((id) => !covered.has(id)).sort()).toEqual([...ACADEMY_GAPS[g.galaxyId]].sort());
      for (const step of [...journeySteps(g.galaxyId), ...PLANET_MISSIONS.filter((m) => m.galaxyId === g.galaxyId).map((m) => m.id)]) {
        expect(lessonsForStep(g.galaxyId, step).length, step).toBeGreaterThan(0);
      }
    }
  });

  it('saves checks where the server keeps them, without moving the mission on', () => {
    const s = solveLesson(base(), lessonById('ac-lyra-math'));
    expect(lessonDone(s, lessonById('ac-lyra-math'))).toBe(true);
    expect(sanitizeJourney(s.journey).maths).toEqual(s.journey.maths);
    expect(s.credits).toBe(base().credits);
    expect(galaxyProgress(s, 'lyra-spiral').doneCount).toBe(0);
    expect(solveAcademyCheck(s, 'not-a-check')).toBe(s);
    // The server keeps at most 128 solved problems: all missions and lessons together must fit.
    const all = MISSION_MATHS.length + PLANET_MISSIONS.reduce((n, m) => n + m.steps.length, 0) + ACADEMY_LESSONS.length * 2;
    expect(all).toBeLessThanOrEqual(128);
  });

  it('keeps the mission closed until its lessons are done', async () => {
    const onAcademy = vi.fn();
    const p = { galaxyId: 'lyra-spiral', galaxyName: 'Lyra Spiral', planetName: 'Thalassa', onLab: vi.fn(), onDashboard: vi.fn(), onAcademy };
    await render(<JourneyTracker state={base()} {...p} />);
    expect(host.textContent).toContain('Finish 2 lessons to open this mission.');
    expect(byText('button', 'Set up the lab')).toBeUndefined();
    await act(async () => byText('button', 'Go to Mission Academy').click());
    expect(onAcademy).toHaveBeenCalledWith('lab');
    const ready = lessonsToDo(base(), 'lyra-spiral', 'lab').reduce(solveLesson, base());
    await render(<JourneyTracker state={ready} {...p} />);
    expect(host.textContent).toContain('You are ready');
    await act(async () => byText('button', 'Set up the lab').click());
    expect(p.onLab).toHaveBeenCalled();
  });

  it('never locks a step the learner has already started', () => {
    const locked = (s, step) => academyLock(s, 'lyra-spiral', step).length > 0;
    for (const step of journeySteps('lyra-spiral')) expect(locked(base(), step), step).toBe(true);
    expect(locked(markLabDone(base(), 'lyra-spiral'), 'lab')).toBe(false);
    expect(locked(recordStormResult(base(), 'thalassa', { score: 20 }), 'storm')).toBe(false);
    expect(locked({ ...base(), crewMissions: { 'crew-storm-shelter': { status: 'attempted', attempts: 1 } } }, 'crew')).toBe(false);
    expect(locked(solveMissionMaths(base(), 'pm-thal-tide-rate'), 'pm-thalassa-tide')).toBe(false);
    for (const step of journeySteps('lyra-spiral')) expect(locked(lyraDone(base()), step), step).toBe(false);
  });

  it('sends the learner from the Crew Deck to the lessons before the crew mission', async () => {
    const crewNext = setCharacter(setJourneyCrew(setActiveGalaxy(solve(recordStormResult(labDone(base()), 'thalassa', { score: 75 }), 'lyra-spiral', 'storm'), 'lyra-spiral'), 'lyra-spiral', 'engineer'), 'kai');
    const state = { ...crewNext, journey: { ...crewNext.journey, landed: { 'lyra-spiral': true } } };
    const journey = { onLand: vi.fn(), onContinue: vi.fn(), onView: vi.fn(), onAcademy: vi.fn() };
    const deck = (s) => <CrewDeckModal key={s === state ? 'a' : 'b'} state={s} onChange={vi.fn()} onClose={vi.fn()} notify={vi.fn()} journey={journey} motion={false} />;
    await render(deck(state));
    await act(async () => byText('.cd-galaxies button', 'Next:').click());
    expect(journey.onAcademy).toHaveBeenCalledWith('lyra-spiral');
    await render(deck(lessonsToDo(state, 'lyra-spiral', 'crew').reduce(solveLesson, state)));
    await act(async () => byText('.cd-galaxies button', 'Next:').click());
    expect(journey.onAcademy).toHaveBeenCalledTimes(1);
  });

  it('teaches a lesson, checks it twice and goes back to the mission', async () => {
    const onClose = vi.fn();
    function Harness() {
      const [state, setState] = React.useState(base());
      return <MissionAcademyModal state={state} galaxyId="lyra-spiral" stepId="lab" onSolve={(id) => setState((s) => solveAcademyCheck(s, id))} onClose={onClose} />;
    }
    await render(<Harness />);
    const answer = async (value) => {
      const input = document.querySelector('#jm-input');
      await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
      await act(async () => byText('button', 'Check').click());
    };
    await act(async () => document.querySelector('[aria-label^="Start: Groups"]').click());
    expect(document.body.textContent).toContain('Worked example');
    await answer('18');
    await act(async () => byText('button', 'Next check').click());
    await answer('96');
    expect(document.body.textContent).toContain('Lesson done.');
    await act(async () => byText('button', 'Next: Plans, scale').click());
    await answer('6');
    await act(async () => byText('button', 'Next check').click());
    await answer('2');
    await act(async () => byText('button', 'Back to the mission').click());
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the written syllabus in step with the lessons', () => {
    expect(readFileSync('docs/MISSION-ACADEMY-SYLLABUS.md', 'utf8')).toBe(buildSyllabus());
  });
});
