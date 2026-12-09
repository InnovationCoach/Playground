import { describe, expect, it } from 'vitest';
import {
  COACH_STEPS, HISTORY_LIMIT, armedGuide, coachStep, emptyHistory, facing, joinedLinks, moveItem, partBadge, partPills,
  pushHistory, redoHistory, turnDegrees, undoHistory, windShadow
} from '../src/features/universe/playground/buildGuide.js';
import { analyseLayout, partById } from '../src/features/universe/playground/buildBay.js';
import { LAB_BUILD_ID, checkMissionBuild, kitBalance, MISSION_BUILDS } from '../src/features/universe/playground/missionBuilds.js';
import { runStorm } from '../src/features/universe/playground/stormModel.js';

const it_ = (partId, x, z, rot = 0) => ({ partId, x, z, rot });

describe('build guide: what the plot map and part cards say', () => {
  it('gives every mission kit part a readable badge and keeps the facts on the card', () => {
    for (const b of Object.values(MISSION_BUILDS)) {
      for (const id of b.kit) {
        const badge = partBadge(id);
        expect(badge.code).toMatch(/^[A-Z]{2,3}$/);
        expect(badge.group).not.toBe('other');
      }
    }
    expect(partBadge('shelter-pod').code).toBe('SHL');
    expect(partBadge('storm-frame').code).toBe('FRM');
    expect(partPills(partById('grid-turbine')).map((p) => p.text)).toContain('+5 kW');
    expect(partPills(partById('shelter-pod')).map((p) => p.text)).toEqual(['-1 kW', '6 beds']);
    expect(partPills(partById('grid-battery')).map((p) => p.text)).toContain('20 kWh');
    expect(partPills(partById('field-lab')).map((p) => p.text)).toContain('Tall');
    expect(partPills(partById('irrigation-tank')).map((p) => p.text)).toContain('600 L');
  });

  it('shows which way a part faces and its angle', () => {
    expect([0, 1, 2, 3].map(turnDegrees)).toEqual([0, 90, 180, 270]);
    expect(facing(0).word).toBe('north');
    expect(facing(4).word).toBe('north');
  });
});

describe('build guide: where the part in hand should go', () => {
  it('marks plots next to a pod green for a storm frame', () => {
    const g = armedGuide([it_('shelter-pod', 2, 2)], 'storm-frame');
    expect(g.good).toEqual(expect.arrayContaining([[3, 2], [1, 2], [2, 3], [2, 1]]));
    expect(g.good).toHaveLength(4);
  });

  it('marks plots next to a tall building amber for a rain gauge', () => {
    const g = armedGuide([it_('field-lab', 6, 4)], 'rain-gauge');
    expect(g.avoid).toEqual(expect.arrayContaining([[7, 4], [6, 3], [6, 5], [5, 4]]));
    expect(g.avoid).not.toContainEqual([7, 5]); // diagonal: fine
    expect(g.note).toMatch(/tall building/);
  });

  it('marks plots too close to the first wind sensor amber', () => {
    const g = armedGuide([it_('wind-sensor', 1, 1)], 'wind-sensor');
    expect(g.avoid).toContainEqual([2, 2]);
    expect(g.avoid).toContainEqual([3, 3]);
    expect(g.avoid).not.toContainEqual([4, 1]);
  });

  it('draws the wind shadow where the storm model gives shelter', () => {
    // A wind from the north: an east–west frame (turn 0) shelters the plots south of it.
    const shade = windShadow([4, 2], 0, 'N');
    expect(shade.across).toBe(true);
    expect(shade.cells.map((c) => [c.x, c.z])).toEqual(expect.arrayContaining([[4, 3], [4, 4], [3, 3], [5, 3]]));
    expect(windShadow([4, 2], 1, 'N').cells).toEqual([]); // side-on: no real shadow
    // The storm model agrees: a pod in that shadow takes less damage than the same pod with no frame.
    const podDamage = (items) => runStorm(items, { site: 'ridge', windFrom: 'N' }).parts.find((p) => p.partId === 'shelter-pod').damage;
    expect(podDamage([it_('storm-frame', 4, 2, 0), it_('shelter-pod', 4, 3)])).toBeLessThan(podDamage([it_('shelter-pod', 4, 3)]));
  });
});

describe('build guide: editing', () => {
  it('moves a part to an empty plot and keeps its turn', () => {
    const items = [it_('crew-pod', 2, 2, 3), it_('corridor', 3, 2)];
    expect(moveItem(items, [2, 2], [1, 1]).items[0]).toEqual({ partId: 'crew-pod', x: 1, z: 1, rot: 3 });
    expect(moveItem(items, [2, 2], [3, 2]).reason).toBe('occupied');
    expect(moveItem(items, [2, 2], [4, 4]).reason).toBe('pad');
    expect(moveItem(items, [0, 0], [1, 1]).reason).toBe('empty');
  });

  it('undoes and redoes up to 20 steps', () => {
    let h = emptyHistory();
    for (let i = 0; i < 25; i += 1) h = pushHistory(h, [it_('corridor', i % 9, 0)]);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    const cur = [it_('crew-pod', 1, 1)];
    const u = undoHistory(h, cur);
    expect(u.items).toEqual(h.past.at(-1));
    const r = redoHistory(u.history, u.items);
    expect(r.items).toEqual(cur);
    expect(undoHistory(emptyHistory(), cur)).toBeNull();
  });

  it('links only parts joined to the pad', () => {
    const links = joinedLinks([it_('corridor', 5, 4), it_('crew-pod', 6, 4), it_('crew-pod', 0, 0)]);
    expect(links).toHaveLength(2);
    expect(links.flat().some(([x, z]) => x === 0 && z === 0)).toBe(false);
  });

  it('walks the coach on as the learner picks and places', () => {
    expect(COACH_STEPS).toHaveLength(3);
    expect(coachStep({ armed: null, placedSinceOpen: false })).toBe(0);
    expect(coachStep({ armed: 'corridor', placedSinceOpen: false })).toBe(1);
    expect(coachStep({ armed: null, placedSinceOpen: true })).toBe(2);
  });
});

describe('mission goals: live numbers and "show me"', () => {
  it('counts wind sensor spacing and names the tall building that blocks the rain gauge', () => {
    const items = [it_('field-lab', 5, 4), it_('wind-sensor', 6, 4), it_('wind-sensor', 7, 4), it_('rain-gauge', 5, 5)];
    const st = checkMissionBuild(LAB_BUILD_ID, items, analyseLayout(items));
    const wind = st.goals.find((g) => g.id === 'wind');
    expect(wind.done).toBe(false);
    expect(wind.progress).toBe('Spacing: 1 / 3 plots');
    const rain = st.goals.find((g) => g.id === 'rain');
    expect(rain.label).toMatch(/tall buildings/);
    expect(rain.focus.cells).toEqual([[5, 4]]);
    expect(rain.focus.why).toMatch(/blocks the rain/);
  });

  it('counts only the mission kit’s power for the storm grid and says so', () => {
    const kit = MISSION_BUILDS['crew-storm-grid'].kit;
    const items = [it_('clinic', 5, 4), it_('water-pump', 6, 4), it_('grid-turbine', 3, 4), it_('geo-plant', 4, 5)];
    const a = analyseLayout(items);
    expect(a.balance).toBeGreaterThan(0); // the whole base makes enough…
    expect(kitBalance(items, kit)).toEqual({ made: 5, used: 7 }); // …but the kit does not
    const power = checkMissionBuild('crew-storm-grid', items, a).goals.find((g) => g.id === 'power');
    expect(power.done).toBe(false);
    expect(power.progress).toBe('Turbines 5 / 7 kW');
    expect(power.label).toMatch(/does not count/);
    const night = checkMissionBuild('crew-storm-grid', [...items, it_('grid-battery', 2, 4)], a).goals.find((g) => g.id === 'night');
    expect(night.progress).toBe('Storage: 20 / 36 kWh');
  });

  it('gives every unmet goal a progress line or a "show me" hint', () => {
    for (const id of Object.keys(MISSION_BUILDS)) {
      const st = checkMissionBuild(id, [], analyseLayout([]));
      for (const g of st.goals) expect(Boolean(g.progress || g.focus), `${id}/${g.id}`).toBe(true);
    }
  });

  it('adds up water in litres where the tank size is known', () => {
    const a = analyseLayout([it_('irrigation-tank', 5, 4), it_('rain-tank', 6, 4)]);
    expect(a.litres).toBe(600);
    expect(a.tanks).toBe(2);
  });
});
