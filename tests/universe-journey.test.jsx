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
  journeyCrew, journeySteps, labStatus, markLabDone, recordStormResult, setActiveGalaxy, setCharacter, setJourneyCrew
} from '../src/features/universe/playground/journey.js';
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
const lyraDone = (s) => {
  let st = markLabDone(s, 'lyra-spiral');
  st = recordStormResult(st, 'thalassa', { score: 80 });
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
    expect(galaxyProgress(after, 'lyra-spiral').next.id).toBe('storm');
  });

  it('keeps the best storm score and passes at the threshold', () => {
    let s = markLabDone(base(), 'lyra-spiral');
    s = recordStormResult(s, 'thalassa', { score: 70 });
    s = recordStormResult(s, 'thalassa', { score: 40 });
    expect(bestStorm(s, 'thalassa')).toBe(70);
    expect(s.journey.storms.thalassa.runs).toBe(2);
    expect(recordStormResult(s, 'thalassa', { score: 'x' })).toBe(s);
    const low = recordStormResult(markLabDone(base(), 'lyra-spiral'), 'thalassa', { score: STORM_PASS_SCORE - 1 });
    expect(galaxyProgress(low, 'lyra-spiral').next.id).toBe('storm');
    const pass = recordStormResult(markLabDone(base(), 'lyra-spiral'), 'thalassa', { score: STORM_PASS_SCORE });
    expect(galaxyProgress(pass, 'lyra-spiral').next.id).toBe('crew');
  });

  it('opens the next galaxy only when every step is done', () => {
    const s = base();
    const noStorm = { ...markLabDone(s, 'lyra-spiral'), crewMissions: { 'crew-storm-shelter': { status: 'success' } } };
    expect(isGalaxyUnlocked(noStorm, 'aurora-elliptical')).toBe(false);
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

  it('asks to land first, then starts the storm on the planet', async () => {
    const s = markLabDone(base(), 'lyra-spiral');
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
    const s = recordStormResult(markLabDone(base(), 'lyra-spiral'), 'thalassa', { score: 75 });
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
    for (let i = 0; i < 5 && !byText('button', 'Land on'); i += 1) {
      const next = byText('button', 'Next') || byText('button', 'Continue');
      if (!next) break;
      if (next.disabled) {
        const role = byText('button', 'Scientist');
        if (role) await act(async () => role.click());
      }
      await act(async () => next.click());
    }
    const land = byText('button', 'Land on');
    expect(land?.textContent).toContain('Thalassa');
    await act(async () => land.click());
    expect(j.onLand).toHaveBeenCalled();
    expect(saved.journey.active).toBe('lyra-spiral');
    expect(saved.journey.character.id).toBe('kiro');
    expect(saved.journey.crews['lyra-spiral']).toBeTruthy();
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
