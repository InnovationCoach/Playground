/** The live site reads the project from the database, not from the app. That copy must show the new words too. */
import { describe, expect, it } from 'vitest';
import { KINETIC_ENERGY_PROGRAM as SOURCE } from '../prototypes/DonPBL/kineticEnergyProgram.ts';
import { normaliseContractProgram } from '../src/services/pblService.js';
import { programView } from '../src/features/pbl/programs/movingFloor/programView.js';
import { STAGE_WORDS } from '../src/features/pbl/programs/movingFloor/frontWords.js';

const reorder = (v) => (Array.isArray(v) ? v.map(reorder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, reorder(v[k])])) : v);
const saved = (change = (p) => p) => normaliseContractProgram(change(reorder(JSON.parse(JSON.stringify(SOURCE)))));
const OLD = /ESP32|Arduino|INA219|Peltier|OLED|KiCad|Pavegen|Activity \d/;

/** Every text in the program, except the old sessions kept for learners who already wrote in them. */
const texts = (v, skip, path = '') => (typeof v === 'string' ? [`${path}: ${v}`]
  : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (skip && k === 'sessions' ? [] : texts(x, skip, `${path}.${k}`))) : []);

describe('the moving-floor project read from the database', () => {
  it('shows coaches and learners no old boards or activities', () => {
    for (const isCoach of [true, false]) expect(texts(programView(saved(), isCoach), !isCoach).filter((t) => OLD.test(t))).toEqual([]);
  });
  it('uses the new goal in every place a stage repeats it', () => {
    for (const ph of programView(saved()).phases) {
      expect([ph.goal, ph.learningGoal, ph.instructions]).toEqual(Array(3).fill(STAGE_WORDS[ph.id].goal));
      expect(ph.deliverables).toEqual(ph.evidence);
      expect(ph.checklist.map((c) => c.label)).toEqual(ph.tasks);
    }
  });
  it('keeps what a coach changed', () => {
    const view = programView(saved((p) => { p.phases[2].learningGoal = 'My own goal'; p.phases[2].checklist = [{ id: 'mine', label: 'My own task', required: true }]; return p; }), true);
    expect(view.phases[2].learningGoal).toBe('My own goal');
    expect(view.phases[2].checklist).toEqual([{ id: 'mine', label: 'My own task', required: true }]);
    expect(view.phases[2].goal).toBe(STAGE_WORDS.define.goal);
  });
});
