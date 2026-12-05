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
  solveMissionMaths, storyPrelude, saveStoryPrelude
} from '../src/features/universe/playground/journey.js';
import { MISSION_MATHS, missionMaths } from '../src/features/universe/playground/journeyMaths.js';
import { checkAnswer } from '../src/features/universe/playground/mathsChallenges.js';
import { JourneyMaths } from '../src/features/universe/playground/JourneyMaths.jsx';
import { newlyUnlockedParts, partAllowance } from '../src/features/universe/playground/buildBay.js';
import { initialPlaygroundState, mergeRemotePlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { JourneyTracker } from '../src/features/universe/playground/JourneyTracker.jsx';
import { CrewDeckModal } from '../src/features/universe/playground/CrewDeckModal.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const base = () => initialPlaygroundState();
const it_ = (partId, x, z) => ({ partId, x, z, rot: 0 });
// Pad is at (4,4). Everything sits in one row so it is joined to the pad.
const goodLab = [it_('rain-gauge', 1, 4), it_('corridor', 2, 4), it_('wind-sensor', 3, 4), it_('field-lab', 5, 4), it_('wind-sensor', 6, 4)];
const withLayout = (state, planetId, items) => ({ ...state, buildLayouts: { ...(state.buildLayouts || {}), [planetId]: { items } } });
const solve = (s, galaxyId, step) => solveMissionMaths(s, missionMaths(galaxyId, step).id);
const labDone = (s) => solve(markLabDone(s, 'lyra-spiral'), 'lyra-spiral', 'lab');
const lyraDone = (s) => {
  let st = labDone(s);
  st = solve(recordStormResult(st, 'thalassa', { score: 80 }), 'lyra-spiral', 'storm');
  st = solve(st, 'lyra-spiral', 'crew');
  return { ...st, crewMissions: { ...(st.crewMissions || {}), 'crew-storm-shelter': { status: 'success' } } };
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
    expect(journeySteps('lyra-spiral')).toEqual(['lab', 'storm', 'crew']);
    expect(journeySteps('aurora-elliptical')).toEqual(['lab', 'crew']);
  });

  it('keeps later steps closed until the one before is done', () => {
    const p = galaxyProgress(base(), 'lyra-spiral');
    expect(p.next.id).toBe('lab');
    expect(p.steps.map((x) => x.open)).toEqual([true, false, false]);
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
    const noStorm = { ...labDone(s), crewMissions: { 'crew-storm-shelter': { status: 'success' } } };
    expect(isGalaxyUnlocked(noStorm, 'aurora-elliptical')).toBe(false);
    const noCrewMaths = { ...solve(recordStormResult(labDone(s), 'thalassa', { score: 80 }), 'lyra-spiral', 'storm'), crewMissions: { 'crew-storm-shelter': { status: 'success' } } };
    expect(isGalaxyUnlocked(noCrewMaths, 'aurora-elliptical')).toBe(false);
    const done = lyraDone(s);
    expect(galaxyProgress(done, 'lyra-spiral').complete).toBe(true);
    expect(isGalaxyUnlocked(done, 'aurora-elliptical')).toBe(true);
    expect(currentGalaxy(done)).toBe('aurora-elliptical');
  });

  it('keeps a galaxy open for a learner who already won its crew mission', () => {
    const s = { ...base(), crewMissions: { 'crew-greenhouse-colony': { status: 'success' } } };
    expect(isGalaxyUnlocked(s, 'aurora-elliptical')).toBe(true);
    expect(isGalaxyUnlocked(s, 'cygnus-nebula')).toBe(false);
  });

  it('saves a character, crew and landing, and ignores bad input', () => {
    let s = setCharacter(base(), 'nova', '#f43f5e');
    expect(getCharacter(s)).toMatchObject({ id: 'nova', suit: '#f43f5e' });
    expect(setCharacter(s, 'nobody')).toBe(s);
    expect(getCharacter(setCharacter(s, 'kiro', 'red')).suit).toBe('#f97316');
    const mates = Array.from({ length: 8 }, (_, i) => ({ name: `Mate ${i}`, roleId: 'engineer' }));
    s = setJourneyCrew(s, 'lyra-spiral', 'scientist', [...mates, { name: '', roleId: 'x' }, null]);
    expect(journeyCrew(s, 'lyra-spiral').classmates).toHaveLength(5);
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
    expect(host.textContent).toContain('0 of 3 done');
    expect(host.querySelectorAll('li.is-locked')).toHaveLength(2);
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
    expect(onMaths).toHaveBeenCalledWith('mm-lyra-lab', 'Set up the field lab');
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
    expect(host.textContent).toContain('Galaxy done!');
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
    await act(async () => byText('button', 'Kiro').click());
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
    expect(saved.journey.character.id).toBe('kiro');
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
      for (const step of journeySteps(g)) expect(missionMaths(g, step), `${g} ${step}`).toBeTruthy();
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
