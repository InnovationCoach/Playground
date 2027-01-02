/** The live site reads the project from the database, not from the app. That copy must show the new words too. */
import { describe, expect, it, vi } from 'vitest';
import { KINETIC_ENERGY_PROGRAM as SOURCE } from '../prototypes/DonPBL/kineticEnergyProgram.ts';
import { normaliseContractProgram } from '../src/services/pblService.js';
import { programView } from '../src/features/pbl/programs/movingFloor/programView.js';
import { STAGE_START, STAGE_WORDS } from '../src/features/pbl/programs/movingFloor/frontWords.js';

import { loadDashboardCourses } from '../src/features/dashboard/dashboardCourses.js';
import { withStageNames } from '../src/features/pbl/programs/catalog.js';
import { programJourney, startHere } from '../src/features/dashboard/learningGuidance.js';
import { CAMPUS_STAGES } from '../src/features/pbl/programs/movingFloor/campusContent.js';
import { SCREENS } from '../src/features/pbl/programs/movingFloor/content.js';
import { programById } from '../src/features/pbl/programs/catalog.js';
import { programProgress } from '../src/features/pbl/programs/progress.js';
import { projectCard } from '../src/features/skyline/skylineModel.js';
import { newProgress } from '../src/features/pbl/programs/progress.js';

vi.mock('../src/firebase.js', async (real) => ({ ...(await real()), collection: () => ({}), where: () => ({}), query: () => ({}), doc: () => ({}) }));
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
  it('gives Today and Projects the same stage name and number as the lesson', async () => {
    const program = saved();
    const card = async (stagesDone) => {
      const progress = { ...newProgress(program.id), startedAt: 1, updatedAt: 2, tools: { 'campus-floor': { stagesDone } } };
      const { courses } = await loadDashboardCourses('student-a', [], program.id, { getDocs: vi.fn().mockResolvedValue([]), loadClasses: vi.fn().mockResolvedValue([]), getProgram: async () => ({ status: 'found', program }), getDoc: vi.fn().mockResolvedValue({ exists: false }), readLocalProgress: () => progress });
      expect(courses[0].summary.next.title).toBe(courses[0].program.phases[stagesDone.length].title);
      return projectCard(courses[0]).stage;
    };
    const ids = Object.keys(STAGE_WORDS);
    for (let i = 0; i < ids.length; i += 1) expect(await card(ids.slice(0, i))).toMatchObject({ n: i + 1, total: 7, title: STAGE_WORDS[ids[i]].name });
  });
  it('renames only for showing, keeps a coach\'s own title, and leaves other programs alone', () => {
    const own = saved((p) => { p.phases[1].title = 'My own stage'; return p; }), before = JSON.stringify(own), view = withStageNames(own);
    expect(JSON.stringify(own)).toBe(before);
    expect(view.phases[1]).toMatchObject({ title: 'My own stage' });
    expect(view.phases[1].shortName).toBeUndefined();
    const other = { id: 'coach-made', phases: [] };
    expect(withStageNames(other)).toBe(other);
  });
  it('gives the next step cards the lesson\'s own words in every stage, from the database or the app', () => {
    const ids = Object.keys(STAGE_WORDS);
    for (const program of [withStageNames(saved()), programById('kinetic-smart-energy-2026')]) for (let i = 0; i < ids.length; i += 1) {
      const progress = { ...newProgress(program.id), startedAt: 1, tools: { 'campus-floor': { stagesDone: ids.slice(0, i) } } };
      const course = { program, summary: programProgress(progress, program) };
      const next = startHere({ data: { state: 'ready', courses: [course], warnings: [] }, today: [], checked: new Set(), goalsLoaded: true });
      expect(next).toMatchObject({ why: expect.any(String), minutes: 45 });
      expect(STAGE_WORDS[ids[i]].goal.startsWith(next.why)).toBe(true);
      expect(STAGE_START[ids[i]].task.startsWith(next.firstStep)).toBe(true);
      const { task, evidence } = programJourney(course);
      expect([task, evidence]).toEqual([STAGE_START[ids[i]].task, STAGE_START[ids[i]].makes]);
      expect(course.summary.next.sessionNumber).toBe(program.phases[i].sessions[0].sessionNumber);
    }
    for (const id of ids.slice(1)) expect(STAGE_START[id]).toEqual({ task: CAMPUS_STAGES[id].screens[0].task, makes: CAMPUS_STAGES[id].makes[0] });
    expect(STAGE_START.explore.task).toBe(SCREENS[0].task);
  });
  it('keeps a coach\'s own goal, step or time on the next step card', () => {
    const view = withStageNames(saved((p) => { p.phases[0].sessions[0].learningGoal = 'My own goal'; p.sessions = undefined; return p; }));
    expect(view.sessions[0].nextWords).toMatchObject({ learningGoal: 'My own goal', activities: [STAGE_START.explore.task] });
  });
});
