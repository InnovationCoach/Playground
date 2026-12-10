import { describe, expect, it } from 'vitest';
import catalogV2 from '../public/cosmos/v2/catalog.json';
import { CREW_GALAXIES, CREW_MISSIONS, checkCrewTask, missionById } from '../src/features/universe/playground/crewMissions.js';
import { CHARACTERS, GALAXY_COMPLETE_CREDITS, awardGalaxyBonuses, galaxyProgress } from '../src/features/universe/playground/journey.js';
import { missionMathsById } from '../src/features/universe/playground/journeyMaths.js';
import { planetMissionById, planetStepById } from '../src/features/universe/playground/planetMissions.js';
import { MISSION_BUILDS, checkMissionBuild } from '../src/features/universe/playground/missionBuilds.js';
import { PAD_CELL, partById } from '../src/features/universe/playground/buildBay.js';
import { SEATS_PER_POD, SETTLERS } from '../src/features/universe/playground/stormModel.js';
import { checkAnswer, parseNumericAnswer } from '../src/features/universe/playground/mathsChallenges.js';
import { mergeJourney } from '../src/features/universe/playground/playgroundModel.js';
import { canLand, planetAccess } from '../src/features/universe/explore/explorerModel.js';
import { galaxyLockMessage } from '../src/features/universe/playground/journey.js';

/**
 * Cross-file canon: the key numbers of each galaxy's story must agree across the crew mission,
 * the mission maths, the planet missions, the Build Bay parts and the mission builds.
 */

const task = (missionId, id) => {
  const m = missionById(missionId);
  const [role, n] = [id.slice(0, id.lastIndexOf('-')), Number(id.slice(id.lastIndexOf('-') + 1)) - 1];
  return m.tasks[role][n];
};
const step = (id) => planetStepById(id);
const row = (partId, n, z) => Array.from({ length: n }, (_, i) => ({ partId, x: i, z, rot: 0 }));

describe('canon: ranks and grade bands', () => {
  it('uses the locked rank names and the Lyra grade label', () => {
    expect(CREW_GALAXIES.map((g) => g.rank)).toEqual(['Cadet', 'Explorer', 'Commander', 'Admiral']);
    expect(CREW_GALAXIES[0].grades).toBe('Grades 5–6');
    // Orin's crew role keeps its name.
    expect(CHARACTERS.find((c) => c.id === 'orin').roleTitle).toBe('Navigator');
  });

  it('pays the galaxy-complete bonus once', () => {
    expect(GALAXY_COMPLETE_CREDITS).toBe(25);
  });
});

describe('canon: Lyra Spiral · Thalassa', () => {
  it('has 24 settlers in 4 pods of 6 everywhere', () => {
    expect(missionById('crew-storm-shelter').brief).toContain('24 settlers');
    expect(SETTLERS).toBe(24);
    expect(SEATS_PER_POD).toBe(6);
    expect(partById('shelter-pod').crew).toBe(6);
    expect(task('crew-storm-shelter', 'engineer-1').answer).toBe(24 / 6);
    expect(step('pm-thal-shelter-pods').answer).toBe(4);
    const lyraCrew = missionMathsById('mm-lyra-crew');
    expect(lyraCrew.story).toMatch(/24 settlers/);
    expect(lyraCrew.story).toMatch(/4 pods/);
    const big = lyraCrew.answer;
    expect(big * 8 + (4 - big) * 4).toBe(24);
    expect(MISSION_BUILDS['crew-storm-shelter'].goals.find((g) => g.id === 'pods').label).toContain('4 shelter pods');
  });

  it('keeps the shelter tank at or under 250 L and ends the storm at the answer', () => {
    let tank = 250, peak = tank;
    for (let day = 0; day < 3; day += 1) { tank -= 24 * 3; tank += 10; peak = Math.max(peak, tank); }
    expect(peak).toBeLessThanOrEqual(250);
    expect(tank).toBe(step('pm-thal-shelter-water').answer);
  });

  it('never lets a step-2 capacity factor lead to a wrong step-3 turbine count', () => {
    const factor = step('pm-thal-wind-factor');
    const turbines = step('pm-thal-wind-turbines');
    for (const pct of [factor.answer - factor.tolerance, factor.answer, factor.answer + factor.tolerance]) {
      expect(Math.ceil(2 / (pct / 100))).toBe(turbines.answer);
    }
    expect(checkAnswer(factor, '33.3').correct).toBe(false);
    expect(checkAnswer(turbines, '7').nudge).toMatch(/capacity factor/);
  });

  it('says the tide platform stands on a fixed pier', () => {
    expect(planetMissionById('pm-thalassa-tide').facts.join(' ')).toMatch(/fixed coastal pier/);
  });

  it('nudges the known Lyra maths slips', () => {
    expect(checkAnswer(missionMathsById('mm-lyra-lab'), '72').nudge).toMatch(/faulty reading/);
    expect(checkAnswer(missionMathsById('mm-lyra-storm'), '720').nudge).toMatch(/speed × speed/);
  });
});

describe('canon: Aurora Elliptical · Aurelia', () => {
  it('has 36 settlers fed by 3 modules of 12', () => {
    expect(missionById('crew-greenhouse-colony').brief).toContain('36 settlers');
    expect(task('crew-greenhouse-colony', 'envoy-2').answer).toBe(36 * 0.25);
    expect(task('crew-greenhouse-colony', 'engineer-1').answer).toBe(3 * 30);
    expect(partById('greenhouse-module').food).toBe(12);
    expect(step('pm-aur-gh-modules').answer).toBe(36 / partById('greenhouse-module').food);
    const build = MISSION_BUILDS['crew-greenhouse-colony'];
    expect(build.intro).toMatch(/30,000 kcal\/day for 12 settlers/);
    // Three modules in a row from the pad, with the tank and probe right next to them.
    const items = [...row('greenhouse-module', 3, PAD_CELL.z).map((it) => ({ ...it, x: PAD_CELL.x + 1 + it.x })),
      { partId: 'irrigation-tank', x: PAD_CELL.x + 1, z: PAD_CELL.z + 1, rot: 0 }, { partId: 'soil-probe', x: PAD_CELL.x + 2, z: PAD_CELL.z + 1, rot: 0 }];
    expect(checkMissionBuild('crew-greenhouse-colony', items).done).toBe(true);
    expect(checkMissionBuild('crew-greenhouse-colony', items.filter((_, i) => i !== 2)).goals.find((g) => g.id === 'food').done).toBe(false);
  });

  it('describes the irrigation tank and the soil probe in the same units as the maths', () => {
    expect(partById('irrigation-tank').summary).toBe('Stores 600 L (delivers 90 L/day).');
    expect(partById('soil-probe').summary).toContain('soil < 30%');
    expect(task('crew-greenhouse-colony', 'technologist-2').prompt).toContain('soil < 30%');
  });

  it('asks for the reserve before Day 3’s rain', () => {
    const m = planetMissionById('pm-aurelia-water');
    expect(m.steps).toHaveLength(3);
    const use = 360 * 0.25;
    expect(use).toBe(90);
    expect(step('pm-aur-water-reserve').answer).toBe(2 * use - 50);
    expect(step('pm-aur-water-week').answer).toBe(50 + 9 * 90 - 7 * 90);
  });

  it('tracks the unchanged water in the plant-food problem', () => {
    const m = missionMathsById('mm-aurora-lab');
    expect(m.heuristic).toBe('Track the part that stays the same');
    expect(m.story).toMatch(/plant-food concentrate/);
    expect(m.hints.join(' ')).toMatch(/34/);
    expect(m.hints.join(' ')).toMatch(/68%/);
    expect(34 / 0.68 - 40).toBeCloseTo(m.answer);
  });
});

describe('canon: Cygnus Vortex · Nyxara', () => {
  it('keeps the two ramps distinct and right', () => {
    expect(task('crew-ice-rescue', 'engineer-1').prompt).toMatch(/loading ramp/);
    expect(Math.hypot(5, 12)).toBe(task('crew-ice-rescue', 'engineer-1').answer);
    expect(Math.hypot(7, 2.4)).toBeCloseTo(step('pm-nyx-rescue-ramp').answer, 5);
  });

  it('reaches Camp A inside its heat window and names both camps', () => {
    expect(missionById('crew-ice-rescue').brief).toMatch(/3 people at Camp A and 5 at Camp B/);
    const out = 12 / 8;
    expect(out).toBeLessThan(2);
    expect(step('pm-nyx-rescue-speed').answer).toBeCloseTo(24 / (12 / 8 + 12 / 12));
    expect(missionMathsById('mm-cygnus-crew').story).toMatch(/Geothermal meltwater/);
  });

  it('describes Nyxara as ice, not ocean', () => {
    const env = catalogV2.environments.find((e) => e.id === 'nyxara-surface');
    const text = JSON.stringify(env.locations);
    expect(text).not.toMatch(/ocean chemistry|Floating habitat/i);
    expect(MISSION_BUILDS['crew-ice-rescue'].intro).toMatch(/grid lines/);
  });
});

describe('canon: Helix Rift · Tempestra', () => {
  it('rounds the 4.8 kW turbine to the 5 kW part and sizes the night batteries', () => {
    expect(Math.round(task('crew-storm-grid', 'engineer-1').answer)).toBe(partById('grid-turbine').power);
    expect(-partById('clinic').power + -partById('water-pump').power).toBe(7);
    const nightKWh = -partById('clinic').power * 9;
    expect(nightKWh).toBe(36);
    expect(Math.ceil(nightKWh / partById('grid-battery').storage)).toBe(step('pm-tem-grid-battery').answer);
    expect(MISSION_BUILDS['crew-storm-grid'].intro).toMatch(/4\.8 kW/);
    expect(missionMathsById('mm-helix-crew').story).toMatch(/50 of the 20 kWh/);
  });
});

describe('canon: answers parse the way learners type them', () => {
  it('reads thousands, units, fractions and percentages', () => {
    for (const [raw, v] of [['43,200', 43200], ['43 200', 43200], ['7,850', 7850], ['2,040', 2040], ['30,000 credits', 30000], ['1 1/2', 1.5], ['1 / 2', 0.5], ['1e-3', 0.001], ['−4', -4], ['0,99', 0.99], ['8.4 kWh', 8.4], ['12 mm/day', 12]]) {
      expect(parseNumericAnswer(raw).value, raw).toBeCloseTo(v, 9);
    }
    expect(checkCrewTask(task('crew-storm-grid', 'envoy-2'), '30,000 credits').correct).toBe(true);
    expect(checkAnswer({ answer: 0.99, unit: '', tolerance: 0.001 }, '99%').correct).toBe(true);
    expect(checkAnswer({ answer: 50, unit: 'cm' }, '0.5').nudge).toBe('Check your units — this asks for cm.');
    // Every crew number task accepts its own answer with its unit typed after it.
    for (const m of CREW_MISSIONS) {
      for (const list of Object.values(m.tasks)) {
        for (const t of list) if (t.kind === 'number' && t.unit) expect(checkCrewTask(t, `${t.answer} ${t.unit}`).correct, `${m.id} ${t.prompt}`).toBe(true);
      }
    }
  });
});

describe('canon: journey sync and the galaxy bonus', () => {
  it('merges two devices’ journeys without losing steps', () => {
    const a = { labs: { thalassa: 5 }, maths: { x: 1 }, crewWins: { m1: 3 }, storms: { thalassa: { best: 70, runs: 2 } }, active: 'lyra-spiral' };
    const b = { maths: { y: 2 }, crewWins: { m1: 1 }, galaxiesRewarded: { 'lyra-spiral': 9 }, storms: { thalassa: { best: 55, runs: 4 } } };
    const m = mergeJourney(a, b);
    expect(m.maths).toEqual({ x: 1, y: 2 });
    expect(m.crewWins.m1).toBe(1);
    expect(m.galaxiesRewarded['lyra-spiral']).toBe(9);
    expect(m.storms.thalassa.best).toBe(70);
    expect(m.storms.thalassa.runs).toBe(4);
    expect(m.labs.thalassa).toBe(5);
    expect(m.active).toBe('lyra-spiral');
  });

  it('pays nothing for an unfinished galaxy', () => {
    const s = { credits: 10, journey: {} };
    expect(galaxyProgress(s, 'lyra-spiral').complete).toBe(false);
    expect(awardGalaxyBonuses(s)).toMatchObject({ awarded: [], credits: 0 });
  });
});

describe('canon: locked galaxies are view only', () => {
  it('blocks landing on a planet in a galaxy that is not open yet, with a clear message', () => {
    const s = { journey: {} };
    const aurelia = catalogV2.planets.find((p) => p.id === 'aurelia');
    const thalassa = catalogV2.planets.find((p) => p.id === 'thalassa');
    const galaxyOf = (p) => catalogV2.systems.find((sys) => sys.id === p.systemId).galaxyId;
    const journeyLock = (p) => galaxyLockMessage(s, galaxyOf(p), (id) => catalogV2.galaxies.find((g) => g.id === id).name);
    const opts = { serverAccess: null, journeyLock };
    expect(planetAccess(aurelia, opts)).toMatchObject({ status: 'locked', viewOnly: true });
    expect(planetAccess(aurelia, opts).requirementText).toMatch(/View only: finish every step in Milky Way · Lyra Spiral to open Messier 87 · Aurora Elliptical/);
    expect(canLand(aurelia, opts)).toBe(false);
    expect(galaxyLockMessage(s, 'lyra-spiral')).toBeNull();
    expect(planetAccess(thalassa, opts).status).not.toBe('locked');
  });
});
