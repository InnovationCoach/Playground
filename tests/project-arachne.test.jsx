// @vitest-environment jsdom
/** Project Arachne: the lessons match the outline, the sums are right, and drafts stay away from learners. */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()), query: () => ({}), where: () => ({}), collection: () => ({}), doc: () => ({}),
  getDoc: async () => ({ exists: () => false }), getDocs: async () => ({ forEach() {}, docs: [] })
}));

import { ARACHNE_CODE, ARACHNE_PROGRAM, ARACHNE_PROGRAM_ID, ARACHNE_RUBRIC, ARACHNE_STAGES } from '../src/features/pbl/programs/arachneProgram.js';
import { BUILT_IN_PROGRAM_IDS, PUBLISHED_EXTRA_PROGRAMS, programById, programCompetencies, speechToTextOffers } from '../src/features/pbl/programs/catalog.js';
import { resolveInteractiveStagePack } from '../src/features/pbl/programs/ecocoolInteractive.js';
import { programById as outlineById } from '../src/features/pbl/content/programCatalogue.js';
import { competencyById } from '../src/features/pbl/content/competencies.js';
import { EVIDENCE_KINDS } from '../src/features/pbl/content/pblModel.js';
import { MISSIONS } from '../src/features/activities/microbit/missions.js';
import { sanitizeRichHtml } from '../src/features/coach/studio/richContentModel.js';
import { RichContentRenderer } from '../src/features/pbl/programs/RichContentRenderer.jsx';
import { ProgramDetail } from '../src/features/pbl/programs/ProgramDetail.jsx';
import { loadDashboardCourses } from '../src/features/dashboard/dashboardCourses.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const program = programById(ARACHNE_PROGRAM_ID);
let host, root;
beforeEach(() => { localStorage.clear(); window.scrollTo = () => {}; host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

describe('Project Arachne lessons', () => {
  it('fills in every stage of the existing outline', () => {
    const outline = outlineById(ARACHNE_PROGRAM_ID);
    expect(program.phases.map((p) => [p.id, p.title])).toEqual(outline.milestones.map((m) => [m.id, m.title]));
    expect(program.drivingQuestion).toBe(outline.drivingQuestion);
    expect(ARACHNE_RUBRIC.criteria.map((c) => c.weight)).toEqual(outline.rubric.map((r) => r.weight));
    ARACHNE_RUBRIC.criteria.forEach((c, i) => {
      expect(c.name).toContain(outline.rubric[i].title);
      expect(c.name).toContain(outline.rubric[i].standard);
      expect(c.levels).toHaveLength(4);
    });
    expect(program.sessions.map((s) => s.sessionNumber)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(program.phases.map((p) => p.weeks)).toEqual([[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]]);
    for (const p of program.phases) for (const s of p.sessions) expect(p.weeks).toContain(s.week);
  });

  it('gives every session a 90-minute plan with evidence the app accepts', () => {
    const kinds = new Set(EVIDENCE_KINDS.map((k) => k.id));
    for (const s of program.sessions) {
      let clock = 0;
      expect(s.activities.length, s.title).toBeLessThanOrEqual(5);
      for (const step of s.activities) {
        const [, from, to] = /^(\d+)–(\d+) min: /.exec(step);
        expect(Number(from), s.title).toBe(clock);
        clock = Number(to);
      }
      expect(clock, s.title).toBe(90);
      expect(kinds.has(s.evidenceToCollect.kind), s.title).toBe(true);
      expect(s.evidenceToCollect.targetCompetencies.length).toBeGreaterThan(0);
      expect(s.reflectionPrompt && s.teacherTips).toBeTruthy();
    }
  });

  it('uses real school competencies and passes every blocking check', () => {
    ARACHNE_STAGES.flatMap((s) => [...s.competencies, ...s.stretchCompetencies]).forEach((id) => expect(competencyById(id), id).toBeTruthy());
    expect(programCompetencies(program).length).toBeGreaterThan(10);
    expect(program.issues.filter((i) => i.level === 'block')).toEqual([]);
    expect(speechToTextOffers(ARACHNE_PROGRAM)).toEqual([]);
  });

  it('has valid quizzes, with the right answers not always in the same place', () => {
    const quiz = ARACHNE_STAGES.flatMap((s) => s.quiz);
    expect(new Set(quiz.map((q) => q.id)).size).toBe(quiz.length);
    for (const q of quiz) expect(q.options[q.answers[0]], q.id).toBeTruthy();
    expect(new Set(quiz.map((q) => q.answers[0])).size).toBe(3);
  });

  it('names only Robot Lab missions that exist, and only the micro:bit as controller', () => {
    const text = JSON.stringify(ARACHNE_STAGES);
    const titles = new Set(MISSIONS.map((m) => m.title));
    for (const name of ['Wake the robot', 'Power up the servos', 'Remote control', 'Climb and park']) {
      expect(titles.has(name), name).toBe(true);
      expect(text).toContain(name);
    }
    expect(JSON.stringify(ARACHNE_PROGRAM)).not.toMatch(/arduino|esp32/i);
  });

  it('keeps the worked examples correct', () => {
    // Distance from a point to the diagonal through (60, 45) and (-60, -45).
    const margin = (x, y) => Math.abs(45 * x - 60 * y) / Math.hypot(45, 60);
    expect(margin(0, 0)).toBe(0);
    expect(margin(-10, 10)).toBeCloseTo(14, 5);
    const torque = (0.5 * 9.8 / 3) * 0.045;
    expect(torque).toBeCloseTo(0.073, 2);
    expect(torque / 0.0980665).toBeCloseTo(0.75, 2);
    expect(5 * 8 * 0.25).toBe(10);
    expect(8 * 0.7).toBeCloseTo(5.6, 5);
    expect(Math.tan(31 * Math.PI / 180)).toBeCloseTo(0.6, 2);
    expect([1.6 / 0.0002, 1.6 / 0.0008].map(Math.round)).toEqual([8000, 2000]);
    expect(Math.floor(1500 * 4096 / 20000)).toBe(307);
    expect(Math.round(25e6 / (4096 * 50)) - 1).toBe(121); // driver chip setting for 50 pulses a second
    expect([(21 + 24 + 27) / 3, (17 + 18 + 19) / 3]).toEqual([24, 18]);
    expect([100 / 24, 100 / 18].map((v) => v.toFixed(1))).toEqual(['4.2', '5.6']);
  });

  it('gives each stage its own interactive steps and a coach checkpoint', () => {
    for (const phase of program.phases) {
      const pack = resolveInteractiveStagePack(program, phase);
      expect(pack.introHook).toBe(ARACHNE_STAGES[phase.stageNumber - 1].intro);
      for (const level of ['guided', 'standard', 'stretch']) expect(pack.selfPacedSteps[level]).toHaveLength(3);
      expect(pack.conceptCheck.map((q) => q.correctIndex)).toEqual(phase.quiz.map((q) => q.answers[0]));
      expect(phase.approvalGate.requirement).toMatch(/coach|adult/i);
    }
    // The generic app lock belongs to Solar Motion's stage numbers and must not apply here.
    expect(program.approvalGates).toBeUndefined();
  });

  it('shows the lesson and its code without losing any of it', async () => {
    for (const phase of program.phases) {
      for (const b of phase.contentBlocks.filter((x) => x.type === 'richtext')) expect(sanitizeRichHtml(b.html)).toBe(b.html);
    }
    await act(async () => root.render(<RichContentRenderer blocks={program.phases[3].contentBlocks} />));
    expect(host.querySelector('pre code').textContent).toBe(ARACHNE_CODE.crawl);
    expect(host.textContent).toContain('Checkpoint 4: Ready for the Gauntlet');
    expect(host.querySelectorAll('.rc-check-btn')).toHaveLength(6);
  });
});

describe('while Project Arachne is a draft', () => {
  it('ships with the app but is not offered to learners', () => {
    expect(ARACHNE_PROGRAM.status).toBe('draft');
    expect(BUILT_IN_PROGRAM_IDS.has(ARACHNE_PROGRAM_ID)).toBe(true);
    expect(PUBLISHED_EXTRA_PROGRAMS.some((p) => p.id === ARACHNE_PROGRAM_ID)).toBe(false);
  });

  it('tells a learner who opens the link that it is waiting for review', async () => {
    await act(async () => root.render(<ProgramDetail programId={ARACHNE_PROGRAM_ID} uid="learner" isCoach={false} />));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(host.textContent).toContain('Awaiting Coach Review');
    expect(host.textContent).not.toContain('Checkpoint 1');
  });

  it('gives an enrolled learner the "ask your coach" note instead of a card that leads nowhere', async () => {
    const services = {
      getDocs: async () => [{ data: () => ({ programId: ARACHNE_PROGRAM_ID, status: 'active' }) }],
      loadClasses: async () => [], getDoc: async () => ({ exists: () => false }), readLocalProgress: () => null
    };
    const load = (status) => loadDashboardCourses('learner', [], null, { ...services, getProgram: async () => ({ status: 'found', program: { ...program, status } }) });
    const draft = await load('draft');
    expect(draft.courses).toEqual([]);
    expect(draft.warnings.join()).toContain('ask your coach');
    expect((await load('published')).courses).toHaveLength(1);
  });

  it('lets a coach read the whole program, with headings that fit it', async () => {
    await act(async () => root.render(<ProgramDetail programId={ARACHNE_PROGRAM_ID} section="overview" uid="coach" isCoach />));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(host.textContent).toContain('Roles for one to four learners');
    expect(host.textContent).toContain('Where this comes from');
    expect(host.textContent).not.toContain('Official Competition');
    expect(host.textContent).not.toContain('NGSS Foundation');
    expect(host.textContent).toContain('HS-PS3-3');
    expect(host.textContent).not.toMatch(/Younger Primary|Arduino/);
    expect(host.textContent).toContain('Review it first');
    expect([...host.querySelectorAll('button')].some((b) => b.textContent.includes('Publish Draft'))).toBe(false);
  });
});
