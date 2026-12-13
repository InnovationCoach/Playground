// @vitest-environment jsdom
// Step B: the Health Officer (medic), role-distinct tasks, the four task widgets,
// domain-tagged planet missions with elective tracks, and one Step 1 lab per galaxy.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: () => null, OrbitControls: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({ Celebration: () => null, GoalMarker: () => null }));
vi.mock('../src/features/universe/playground/buildParts3d.jsx', () => ({ BaseLayout3D: () => null, HomePad: () => null, PartModel: () => null, StudioLook: () => null }));
vi.mock('../src/features/universe/playground/stormReplay3d.jsx', () => ({ DamageRing: () => null, StormReplay: () => null, WindArrow: () => null }));

import {
  AI_CREW, CREW_HINTS, CREW_MISSIONS, CREW_ROLES, TASK_VISUALS, assembleCrew, checkCrewTask
} from '../src/features/universe/playground/crewMissions.js';
import { CURVES, GAUGES, RULES, TaskVisual, runWhile, zoneFor } from '../src/features/universe/playground/TaskVisual.jsx';
import { CHARACTERS, characterByRole, electiveProgress, galaxyProgress, journeyCrew, journeySteps, labInfo, labStatus, setJourneyCrew } from '../src/features/universe/playground/journey.js';
import { MISSION_DOMAINS, PLANET_MISSIONS, electiveMissionsFor, planetMissionsFor } from '../src/features/universe/playground/planetMissions.js';
import { LAB_BUILDS, LAB_BUILD_ID, MISSION_BUILDS, checkMissionBuild, isLabBuild, labBuildFor, roleGoalIds } from '../src/features/universe/playground/missionBuilds.js';
import { STARTER_BLUEPRINTS } from '../src/features/universe/playground/buildVisuals.js';
import { servableArt } from '../src/features/universe/playground/story/storyArt.js';
import { LAB_KITS_BY_PLANET, analyseLayout, partAllowance } from '../src/features/universe/playground/buildBay.js';
import { BuildBayModal } from '../src/features/universe/playground/BuildBayModal.jsx';
import { JourneyTracker } from '../src/features/universe/playground/JourneyTracker.jsx';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host; let root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const render = async (el) => { await act(async () => root.render(el)); };
const button = (re) => [...host.querySelectorAll('button')].find((b) => re.test(b.textContent));

// The order Gemini's Step A backend accepts (CREW_ROLE_IDS in server/routes/crewCommon.js).
const CREW_ROLE_IDS = ['engineer', 'scientist', 'medic', 'technologist', 'designer', 'navigator', 'envoy'];

describe('B1: the Health Officer joins the crew', () => {
  it('adds the medic role in the backend order, with AI Nira', () => {
    expect(CREW_ROLES.map((r) => r.id)).toEqual(CREW_ROLE_IDS);
    expect(CREW_ROLES.find((r) => r.id === 'medic')).toMatchObject({ name: 'Health Officer', subjects: ['Human Health', 'Biology'], icon: 'heart-pulse' });
    expect(AI_CREW.medic).toEqual({ name: 'Nira', title: 'AI Health Officer' });
  });

  it('gives the medic two tasks with a slip the AI can make, in every mission', () => {
    for (const m of CREW_MISSIONS) {
      expect(m.tasks.medic, m.id).toHaveLength(2);
      expect(m.tasks.medic.some((t) => t.slip), m.id).toBe(true);
      for (const t of m.tasks.medic) if (t.slip) expect(checkCrewTask(t, String(t.slip.answer)).correct, t.prompt).toBe(false);
    }
  });

  it('fills a solo crew of 7 with AI and keeps up to 6 classmates', () => {
    const solo = assembleCrew('medic', []);
    expect(solo).toHaveLength(7);
    expect(solo.filter((m) => m.kind === 'ai')).toHaveLength(6);
    const mates = CREW_ROLE_IDS.filter((r) => r !== 'medic').map((roleId, i) => ({ name: `Mate${i}`, roleId }));
    const s = setJourneyCrew(initialPlaygroundState(), 'lyra-spiral', 'medic', [...mates, { name: 'Extra', roleId: 'envoy' }]);
    expect(journeyCrew(s, 'lyra-spiral').classmates).toHaveLength(6);
  });

  it('lets the learner play Nira, with her approved comic portrait', () => {
    const nira = characterByRole('medic');
    expect(nira).toMatchObject({ id: 'nira', name: 'Nira', role: 'medic' });
    expect(nira.portraitSrc).toBe('/cosmos/story/characters/medic.webp');
    expect(servableArt(nira.portraitSrc)).toBe(nira.portraitSrc);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
  });
});

describe('B2: role-distinct tasks and the four task widgets', () => {
  const allTasks = CREW_MISSIONS.flatMap((m) => Object.entries(m.tasks).flatMap(([role, list]) => list.map((t, i) => ({ m, role, id: `${role}-${i + 1}`, t }))));

  it('drops the trivia and duplicate drills', () => {
    const prompts = allTasks.map((x) => x.t.prompt.toLowerCase());
    expect(prompts.some((p) => p.includes('sealed tank'))).toBe(false);
    expect(prompts.filter((p) => /half-life|halves every/.test(p))).toHaveLength(0);
    expect(prompts.filter((p) => /at least one/.test(p) && /probability/.test(p))).toHaveLength(1);
    // Every prompt is unique across all missions.
    expect(new Set(prompts).size).toBe(prompts.length);
  });

  it('keeps every task answerable with commas, spaces and units', () => {
    for (const { t } of allTasks) {
      if (t.kind !== 'number') continue;
      expect(checkCrewTask(t, `${t.answer} ${t.unit || ''}`.trim()).correct, t.prompt).toBe(true);
      if (Math.abs(t.answer) >= 1000 && Number.isInteger(t.answer)) expect(checkCrewTask(t, t.answer.toLocaleString('en')).correct, t.prompt).toBe(true);
    }
  });

  it('has hints for every task and visuals only for tasks that exist', () => {
    for (const { m, id } of allTasks) expect(CREW_HINTS[m.id][id]?.length, `${m.id} ${id}`).toBeGreaterThan(0);
    for (const m of CREW_MISSIONS) for (const id of Object.keys(TASK_VISUALS[m.id] || {})) {
      const [role, n] = id.split('-');
      expect(m.tasks[role]?.[Number(n) - 1], `${m.id} ${id}`).toBeTruthy();
    }
  });

  it('never lets a slider land on the answer: the learner still works it out', () => {
    for (const { m, id, t } of allTasks) {
      const v = TASK_VISUALS[m.id]?.[id];
      if (!v || !['healthGauge', 'physicsCurve'].includes(v.type) || t.kind !== 'number') continue;
      const input = v.type === 'healthGauge' ? v.input : v.x;
      const f = v.type === 'healthGauge' ? GAUGES[v.gauge] : CURVES[v.curve];
      expect(f, `${m.id} ${id}`).toBeTypeOf('function');
      for (let x = input.min; x <= input.max + 1e-9; x += input.step) {
        expect(Math.abs(f(x) - t.answer) > 1e-6 && Math.abs(x - t.answer) > 1e-6, `${m.id} ${id} at ${x}`).toBe(true);
      }
    }
  });

  it('models the physics and health curves correctly', () => {
    expect(CURVES.windForce(60)).toBeCloseTo(800);
    expect(CURVES.insulation(0.1)).toBeCloseTo(1044);
    expect(CURVES.turbine(10)).toBeCloseTo(4.8);
    expect(CURVES.turbine(2)).toBe(0); // below cut-in
    expect(CURVES.turbine(25)).toBe(0); // cut-out
    expect(CURVES.turbine(20)).toBe(20); // rated cap
    expect(GAUGES.coreTemp(40)).toBeCloseTo(35);
    expect(GAUGES.co2(2)).toBe(1700);
    const zones = [{ upTo: 35, label: 'Hypothermia', below: true }, { upTo: Infinity, label: 'Safe' }];
    expect(zoneFor(zones, 34.9).label).toBe('Hypothermia');
    expect(zoneFor(zones, 35).label).toBe('Safe');
  });

  it('tests IF rules on boundaries and catches a WHILE loop that never ends', () => {
    expect([59, 60, 61].map(RULES.gte60.test)).toEqual([false, true, true]);
    expect([59, 60, 61].map(RULES.gt60.test)).toEqual([false, false, true]);
    expect(RULES.soilLt30.test(30)).toBe(false);
    expect(runWhile('shedWorks', { demand: 12, supply: 9 })).toMatchObject({ ended: true, passes: 2 });
    expect(runWhile('shedBroken', { demand: 12, supply: 9 })).toMatchObject({ ended: false, passes: 10 });
  });

  it('renders the widgets: a sortable fair-test table and a boundary tester', async () => {
    const m = CREW_MISSIONS.find((x) => x.id === 'crew-greenhouse-colony');
    await render(<TaskVisual visual={TASK_VISUALS[m.id]['scientist-2']} task={m.tasks.scientist[1]} value="" onPick={() => {}} />);
    await act(async () => button(/Fair test/).click());
    expect(host.querySelector('th.is-same')?.textContent).toMatch(/Water/);
    expect(host.querySelector('th.is-varies')?.textContent).toMatch(/Power/);
    const growth = [...host.querySelectorAll('th button')].find((b) => /Growth/.test(b.textContent));
    await act(async () => growth.click());
    await act(async () => growth.click());
    // Most growth overall is white light, not the per-watt winner: sorting alone does not give the answer away.
    expect(host.querySelector('tbody tr').textContent).toMatch(/White/);

    const s = CREW_MISSIONS.find((x) => x.id === 'crew-storm-shelter');
    await render(<TaskVisual visual={TASK_VISUALS[s.id]['technologist-1']} task={s.tasks.technologist[0]} value="" onPick={() => {}} />);
    await act(async () => button(/^60 km\/h$/).click());
    const out = [...host.querySelectorAll('[role=status]')].map((e) => e.textContent);
    expect(out).toEqual(['wind = 60 km/h → alarm stays silent', 'wind = 60 km/h → alarm rings ✓', 'wind = 60 km/h → alarm stays silent']);
  });
});

describe('B3: domain-tagged planet missions and elective tracks', () => {
  const core = ['pm-thalassa-shelter', 'pm-thalassa-wind', 'pm-thalassa-tide', 'pm-thalassa-ignis', 'pm-aurelia-greenhouse', 'pm-aurelia-water', 'pm-nyxara-rescue', 'pm-nyxara-ice', 'pm-tempestra-grid', 'pm-tempestra-lightning'];

  it('tags every planet mission with a domain and recommended roles', () => {
    for (const pm of PLANET_MISSIONS) {
      expect(Object.keys(MISSION_DOMAINS), pm.id).toContain(pm.domain);
      expect(pm.recommendedRoles.length, pm.id).toBeGreaterThan(0);
      for (const r of pm.recommendedRoles) expect(CREW_ROLE_IDS, pm.id).toContain(r);
    }
    for (const domain of Object.keys(MISSION_DOMAINS)) expect(PLANET_MISSIONS.some((pm) => pm.domain === domain), domain).toBe(true);
  });

  it('keeps the core mission ids so finished learners never regress, and never gates on electives', () => {
    const coreIds = ['lyra-spiral', 'aurora-elliptical', 'cygnus-nebula', 'helix-rift'].flatMap((g) => planetMissionsFor(g).map((m) => m.id));
    expect(coreIds).toEqual(core);
    for (const g of ['lyra-spiral', 'aurora-elliptical', 'cygnus-nebula', 'helix-rift']) {
      const electives = electiveMissionsFor(g);
      expect(electives.length, g).toBeGreaterThanOrEqual(2);
      for (const e of electives) expect(journeySteps(g)).not.toContain(e.id);
      expect(galaxyProgress(initialPlaygroundState(), g).steps.some((st) => electives.some((e) => e.id === st.id))).toBe(false);
    }
  });

  it('lists the electives recommended for the learner’s role first', () => {
    expect(electiveMissionsFor('helix-rift', 'medic').map((m) => m.id).slice(0, 2)).toEqual(['pm-tempestra-radiation', 'pm-tempestra-air']);
    expect(electiveMissionsFor('helix-rift', 'technologist')[0].id).toBe('pm-tempestra-air');
    const s = { ...initialPlaygroundState(), crewRole: 'medic' };
    expect(electiveProgress(s, 'lyra-spiral')[0]).toMatchObject({ id: 'pm-thalassa-gravity', recommended: true, done: false, totalSteps: 2 });
  });

  it('shows domain badges, the role pick and the extra tracks on the journey card', async () => {
    const s = { ...initialPlaygroundState(), crewRole: 'medic' };
    const onMission = vi.fn();
    await render(<JourneyTracker state={s} galaxyId="lyra-spiral" planetName="Thalassa" onPlanet={false} onMission={onMission} onMaths={() => {}} onLab={() => {}} onStorm={() => {}} onFly={() => {}} onCrew={() => {}} onBuildMission={() => {}} />);
    expect(host.textContent).toContain('Human Health');
    expect(host.textContent).toContain('Recommended for your role');
    expect(host.textContent).toContain('Extra tracks · Health Officer picks first');
    const start = [...host.querySelectorAll('.jy-electives button')][0];
    await act(async () => start.click());
    expect(onMission).toHaveBeenCalledWith('pm-thalassa-gravity');
  });
});

describe('B4: one Step 1 lab per galaxy', () => {
  it('has four labs, keeps journey-lab as the Lyra alias and picks the lab by galaxy or planet', () => {
    expect(Object.keys(LAB_BUILDS)).toEqual(['lab-lyra-weather', 'lab-aurora-bio', 'lab-cygnus-cryo', 'lab-helix-volt']);
    expect(MISSION_BUILDS[LAB_BUILD_ID]).toBe(LAB_BUILDS['lab-lyra-weather']);
    expect(labBuildFor('aurora-elliptical')).toBe('lab-aurora-bio');
    expect(labBuildFor('nyxara')).toBe('lab-cygnus-cryo');
    expect(isLabBuild('journey-lab') && isLabBuild('lab-helix-volt') && !isLabBuild('crew-storm-grid')).toBe(true);
    expect(labInfo('helix-rift').title).toBe('Set up your volt lab');
    expect(MISSION_BUILDS['lab-aurora-bio'].kit).not.toContain('rain-gauge');
  });

  it('keeps each lab kit in step with the parts the Build Bay grants', () => {
    for (const b of Object.values(LAB_BUILDS)) expect(LAB_KITS_BY_PLANET[b.planetId], b.planetId).toEqual(b.kit);
    const s = initialPlaygroundState();
    expect(partAllowance(s, 'tempestra').clinic).toBe(0);
    expect(partAllowance(s, 'tempestra', LAB_BUILDS['lab-helix-volt'].kit).clinic).toBeGreaterThan(0);
    const done = { ...s, journey: { labs: { tempestra: 1 } } };
    expect(partAllowance(done, 'tempestra')['lightning-rod']).toBeGreaterThan(0);
  });

  it('has a starter blueprint that meets every goal, and a goal for every role', () => {
    for (const id of Object.keys(LAB_BUILDS)) {
      const items = STARTER_BLUEPRINTS[id];
      const st = checkMissionBuild(id, items, analyseLayout(items));
      expect(st.goals.filter((g) => !g.done).map((g) => g.id), id).toEqual([]);
      for (const role of CREW_ROLE_IDS) expect(roleGoalIds(id, role).length, `${id} ${role}`).toBeGreaterThan(0);
    }
  });

  it('checks the new lab rules', () => {
    const at = (partId, x, z) => ({ partId, x, z, rot: 0 });
    const sameZone = [at('soil-probe', 2, 2), at('soil-probe', 6, 2)];
    expect(checkMissionBuild('lab-aurora-bio', sameZone).goals.find((g) => g.id === 'probes').done).toBe(false);
    const closeAnchors = [at('seismic-anchor', 2, 4), at('seismic-anchor', 3, 4)];
    expect(checkMissionBuild('lab-cygnus-cryo', closeAnchors).goals.find((g) => g.id === 'anchors').done).toBe(false);
    const farDepot = [at('sled-depot', 7, 7)];
    expect(checkMissionBuild('lab-cygnus-cryo', farDepot).goals.find((g) => g.id === 'depot').done).toBe(false);
    const ungrounded = [at('clinic', 1, 1), at('lightning-rod', 7, 7)];
    expect(checkMissionBuild('lab-helix-volt', ungrounded).goals.find((g) => g.id === 'grounded').done).toBe(false);
  });

  it('still counts a layout that met the original weather lab, so nobody loses the step', () => {
    const at = (partId, x, z) => ({ partId, x, z, rot: 0 });
    const weather = [at('rain-gauge', 1, 4), at('corridor', 2, 4), at('wind-sensor', 3, 4), at('field-lab', 5, 4), at('wind-sensor', 6, 4)];
    const s = { ...initialPlaygroundState(), buildLayouts: { aurelia: { items: weather } } };
    expect(labStatus(s, 'aurelia')).toMatchObject({ done: true, legacy: true });
  });

  it('highlights the goal that matches the learner’s role in the Build Bay', async () => {
    const s = { ...initialPlaygroundState(), crewRole: 'medic' };
    await render(<BuildBayModal state={s} roleId="medic" planet={{ id: 'aurelia', name: 'Aurelia', kind: 'garden' }} challengeId="lab-aurora-bio" onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    const mine = host.querySelector('.bb-checklist li.is-mine');
    expect(mine?.textContent).toMatch(/irrigation tank/);
    expect(mine?.textContent).toContain('Your role’s goal');
    expect(host.textContent).toContain('Set up your bio lab');
  });
});
