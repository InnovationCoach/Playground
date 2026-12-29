/** Made-up people and records. ?learner=new|quiet switches the learner; ?courses=error|loading, ?missions=id,id chooses the active programs, ?edmentum=off|failed switch states. */
import { dayKey, hydratePlan } from '../../src/features/goals/goalPlan.js';
import { PROGRAM_CATALOGUE } from '../../src/features/pbl/content/programCatalogue.js';
import { PROGRAMS, PUBLISHED_EXTRA_PROGRAMS } from '../../src/features/pbl/programs/catalog.js';
import { LIBRARY_PROGRAMS } from '../../src/features/pbl/programs/libraryProgramsData.js';
import { TERM } from '../../src/features/pbl/content/pblModel.js';
const params = new URLSearchParams(location.search);
export const mode = (key) => params.get(key);
export const learner = params.get('learner') || 'full';
export const uid = `skyline-${learner}`;
const isNew = learner === 'new';
const on = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayKey(d); };
const goal = (id, explore, steps, extra = {}) => ({ id, explore, steps, supports: [], createdAt: 1, ...extra });

export const plan = hydratePlan({ version: 2, updatedAt: Date.now(), goals: isNew ? [] : learner === 'quiet' ? [goal('g1', 'Learn how batteries age', [])] : [
  goal('g1', 'Size the battery for our campus', [{ id: 's1', text: 'Compare two battery sizes with my load table', done: false }, { id: 's2', text: 'Hand in my sizing draft', done: false, dueDate: on(1) }]),
  goal('g2', 'Make a robot that crosses gravel', [{ id: 's3', text: 'Bring my gait sketch to review', done: false, dueDate: on(3) }], { targetDate: on(5) }),
  goal('g3', 'Finish Algebra II unit 4', [{ id: 's4', text: 'Redo the practice questions I missed', done: false, dueDate: on(-2) }], { targetDate: on(4) })
] });

const catalogue = (id, doneStages, next) => {
  const entry = PROGRAM_CATALOGUE.find((p) => p.id === id);
  const phases = entry.milestones.map((m, i) => ({ ...m, sessions: [{ sessionNumber: i + 1, title: m.title }] })), at = phases[doneStages];
  return { program: { ...entry, phases }, summary: { done: doneStages, total: phases.length, pct: Math.round(100 * doneStages / phases.length),
    next: at ? { title: next, phaseId: at.id, sessionNumber: doneStages + 1, activities: [] } : null,
    byPhase: Object.fromEntries(phases.map((p, i) => [p.id, { complete: i < doneStages }])) } };
};
/** Every published program, with made-up progress for the ones in ?missions=. */
export const programs = [...new Map([...PROGRAMS, ...LIBRARY_PROGRAMS, ...PUBLISHED_EXTRA_PROGRAMS].map((p) => [p.id, p])).values()];
const chosen = (mode('missions') || '').split(',').map((id) => programs.find((p) => p.id.startsWith(id) && id)).filter(Boolean);
export const summaryOf = (program, n) => {
  const sessions = program.phases.flatMap((p) => (p.sessions || []).map((x) => ({ ...x, phaseId: p.id }))), done = Math.min(2 * n, sessions.length - 1), at = sessions[done];
  return { startedAt: 1, done, total: sessions.length, pct: Math.round(100 * done / sessions.length), next: { title: at.title, phaseId: at.phaseId, sessionNumber: at.sessionNumber, activities: [] },
    byPhase: Object.fromEntries(program.phases.map((p) => [p.id, { complete: (p.sessions || []).length > 0 && sessions.findLastIndex((x) => x.phaseId === p.id) < done }])) };
};
export const courses = isNew ? [] : chosen.length ? chosen.map((program, i) => ({ program, summary: summaryOf(program, 3 - i > 0 ? 3 - i : 1) })) : [
  catalogue('net-zero-microgrid', 1, 'Compare two battery sizes'), catalogue('project-arachne', 0, 'Sketch a gait'),
  ...(mode('courses') === 'mixed' ? [{ ...catalogue('net-zero-microgrid', 0, 'x'), program: { id: 'passion', title: 'Passion Project Blueprint', phases: [] }, summary: null }, { ...catalogue('project-arachne', 0, 'x'), program: { id: 'hex', title: 'Hex City Thailand', phases: [] }, summary: null, needsRecheck: true }] : [])
];
export const submissions = isNew ? [] : [{ id: 'm1', status: 'approved', programId: 'net-zero-microgrid', milestoneTitle: 'Campus Energy Audit', coachFeedback: 'Strong audit. Now show me the load data behind your 65% figure.' }];
export const project = isNew || learner === 'quiet' ? null : { updatedAt: Date.now(), termId: TERM.id, problem: { hmw: 'How might we cut our campus peak demand?', criteria: 'Peak demand falls by 65%', impactMeasure: 'Monthly peak in kilowatts' }, impact: 'both',
  evidence: ['ai', 'data', 'reflection'].map((kind, i) => ({ id: `e${i}`, kind, phase: 'empathise', title: kind, body: 'x', competencies: [], createdAt: 1 })) };
export const edmentum = () => {
  if (isNew || mode('edmentum') === 'off') return { providerStatus: 'not_connected', enrolledClasses: [] };
  if (mode('edmentum') === 'failed') return { providerStatus: 'sync_failed', enrolledClasses: [] };
  return { providerStatus: 'connected', enrolledClasses: [{ classId: 'c1', courseName: 'Algebra II', progressPercent: 46 }, { classId: 'c2', courseName: 'Chemistry', progressPercent: null }] };
};
export const profile = { displayName: isNew ? 'Noa Lind' : 'Tom Adeyemi' };
export const classIds = isNew ? [] : ['fixture-class'];
