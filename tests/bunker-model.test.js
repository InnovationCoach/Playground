import { describe, expect, it } from 'vitest';
import {
  BUDGET, CELLS, COLS, CREW, HAZARDS, HULLS, MISSION_DAYS, MODULES,
  adviceFor, canPlace, designCost, emptyGrid, isValidGrid, outsideOn, simulate, validateDesign
} from '../src/features/activities/bunker/bunkerModel.js';

function build(hazardId, hullId, modules) {
  const grid = emptyGrid();
  let i = COLS; // leave the top row for the door
  modules.forEach((m) => {
    if (MODULES[m].kind === 'door') grid[0] = m;
    else grid[i++] = m;
  });
  return { hazardId, hullId, grid };
}

const BALANCED = ['blastdoor', 'bunks', 'bunks', 'tank', 'tank', 'tank', 'food', 'food', 'solar', 'diesel', 'nbc', 'cooler', 'pump'];
const CHEAP = ['marinedoor', 'bunks', 'bunks', 'tank', 'food', 'solar', 'hepa'];

describe('bunker design rules', () => {
  it('uses a 24-cell grid that validates module ids', () => {
    expect(CELLS).toBe(24);
    expect(isValidGrid(emptyGrid())).toBe(true);
    expect(isValidGrid(['x'])).toBe(false);
    const bad = emptyGrid(); bad[3] = 'rocket';
    expect(isValidGrid(bad)).toBe(false);
  });

  it('only allows doors in the top row', () => {
    expect(canPlace('blastdoor', 2)).toBe(true);
    expect(canPlace('blastdoor', COLS + 1)).toBe(false);
    expect(canPlace('tank', COLS + 1)).toBe(true);
  });

  it('prices the hull, excavation and every module', () => {
    const d = build('flood', 'concrete', ['marinedoor', 'bunks']);
    expect(designCost(d)).toBe(15000 + HULLS.concrete.cost + MODULES.marinedoor.cost + MODULES.bunks.cost);
  });

  it('blocks a run without beds for the crew, a door or within budget', () => {
    const noBeds = build('heatwave', 'steel', ['marinedoor', 'bunks']);
    expect(validateDesign(noBeds).join(' ')).toMatch(/needs 4 beds/);
    const noDoor = build('heatwave', 'steel', ['bunks', 'bunks']);
    expect(validateDesign(noDoor).join(' ')).toMatch(/entrance door/);
    const rich = build('heatwave', 'deep', ['blastdoor', 'bunks', 'bunks', 'scrubber', 'geo', 'geo', 'watergen']);
    expect(designCost(rich)).toBeGreaterThan(BUDGET);
    expect(validateDesign(rich).join(' ')).toMatch(/over the/);
    expect(validateDesign(build('heatwave', 'steel', BALANCED))).toEqual([]);
  });
});

describe('the outside world', () => {
  it('gives each hazard its own signature', () => {
    expect(outsideOn('heatwave', 30).temp).toBeGreaterThanOrEqual(49);
    expect(outsideOn('hypercane', 4).wind).toBe(100);
    expect(outsideOn('wildfire', 10).aqi).toBe(999);
    expect(outsideOn('flood', 5).flood).toBe(1);
  });
});

describe('simulation', () => {
  it('is deterministic and records one day per day survived', () => {
    const d = build('wildfire', 'concrete', BALANCED);
    const a = simulate(d); const b = simulate(d);
    expect(a).toEqual(b);
    expect(a.days).toHaveLength(MISSION_DAYS);
    expect(a.success).toBe(true);
    expect(a.survivedDays).toBe(MISSION_DAYS);
  });

  it('a balanced concrete bunker survives every hazard', () => {
    Object.keys(HAZARDS).forEach((h) => {
      const r = simulate(build(h, 'concrete', BALANCED));
      expect(r.success, h).toBe(true);
      expect(r.score).toBeGreaterThan(80);
    });
  });

  it('one water tank runs dry after about a month', () => {
    const r = simulate(build('flood', 'deep', ['blastdoor', 'bunks', 'bunks', 'tank', 'food', 'food', 'pump', 'diesel']));
    expect(r.failure.key).toBe('water');
    expect(r.survivedDays).toBe(Math.floor(2000 / (CREW * 15)));
  });

  it('a HEPA filter cannot keep out a firestorm', () => {
    const r = simulate(build('wildfire', 'concrete', CHEAP));
    expect(r.failure.key).toBe('air');
  });

  it('a steel hull cannot survive a hypercane', () => {
    const r = simulate(build('hypercane', 'steel', BALANCED));
    expect(r.failure.key).toBe('structure');
    expect(r.survivedDays).toBeLessThan(5);
  });

  it('hypercane winds destroy surface solar panels', () => {
    const r = simulate(build('hypercane', 'concrete', BALANCED));
    expect(r.days[0].solarAlive).toBe(true);
    expect(r.days[10].solarAlive).toBe(false);
  });

  it('a steel hull without cooling overheats in the heatwave', () => {
    const r = simulate(build('heatwave', 'steel', CHEAP));
    expect(r.failure.key).toBe('heat');
  });

  it('without a pump a steel bunker floods', () => {
    const r = simulate(build('flood', 'steel', CHEAP));
    expect(r.failure.key).toBe('flood');
  });

  it('gives advice that names the failure', () => {
    const d = build('wildfire', 'concrete', CHEAP);
    const tips = adviceFor(d, simulate(d)).join(' ');
    expect(tips).toMatch(/NBC Filter/);
  });
});
