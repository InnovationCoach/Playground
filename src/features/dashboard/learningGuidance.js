import { hrefFor } from '../../app/routes.js';
import { NEXT_TEXT, fill } from './nextActionText.js';

const textOf = (value) => typeof value === 'string' ? value.trim()
  : value && typeof value === 'object' ? textOf(value.prompt || value.text || value.title) : '';
export const nextGoalStep = (goal) => goal.done ? null : goal.steps.find((step) => !step.done && step.text?.trim()) || null;

/** The first sentence of an author's text, whole or not at all: never cut mid-sentence. */
const firstSentence = (text) => (text.match(/^.*?[.!?](?=\s+[A-Z“"(]|$)/s)?.[0] || text).trim();

/** Build one step from its words (nextActionText.js); `id` and `vars` let any screen show it in another language. */
function step(id, vars, extra = {}) {
  const words = NEXT_TEXT.en[id];
  const text = (value) => fill(value, 'work' in vars ? { work: vars.work || NEXT_TEXT.en.ui.yourWork } : vars);
  const out = { id, vars };
  for (const key of ['title', 'body', 'action', 'source', 'why']) if (words[key]) out[key] = text(words[key]);
  if (words.first) out.firstStep = text(words.first);
  return { ...out, ...extra };
}

/** One of today's items, offered as the next step. */
export function questFromItem(item) {
  return step(item.kind === 'step' ? 'goalStep' : 'todayItem', { title: item.text, goal: item.goal }, { href: hrefFor.goals(), item });
}

/** A project's next session, with the reason, length and first activity its author wrote. Nothing is estimated. */
function sessionStep(course) {
  const next = course.summary.next;
  const why = firstSentence(textOf(next.learningGoal));
  const first = firstSentence((next.activities || []).map(textOf).find(Boolean) || '');
  const minutes = Number(next.durationMin ?? next.minutes);
  return step('session', { title: next.title, project: course.program.title }, {
    href: hrefFor.program(course.program.id, 'plan'),
    ...(why && { why, whyFromAuthor: true }),
    ...(first && { firstStep: first, firstFromAuthor: true }),
    ...(minutes > 0 && Number.isFinite(minutes) && { minutes })
  });
}

const workTitle = (submission) => submission.milestoneTitle || submission.projectTitle || '';

/**
 * The one next learning action, shown the same way on Home, My Dashboard / My Day
 * and Goals. Suggest from existing records, never manufacture deadlines or completion.
 * Order: a coach's revision request, the goal step the learner chose for today, the
 * project session in progress, then suggestions.
 *
 * `submissions` is null while the learner's reviewed work is still loading, so the
 * step doesn't change under them; leave it out where that record isn't used.
 */
export function startHere({ data, today, checked, goalsLoaded, hasGoals, termProject = null, submissions = [], hasClass = true }) {
  if (!goalsLoaded || submissions === null) return step('loadingGoals', {}, { loading: true });
  const revision = submissions.find((item) => item.status === 'revision_requested' && data.courses.some((course) => course.program.id === item.programId));
  if (revision) return step('revision', { work: workTitle(revision) }, { href: `${hrefFor.program(revision.programId, 'plan')}${revision.milestoneStage ? `/${encodeURIComponent(revision.milestoneStage)}` : ''}` });
  // A request can only be matched to its project once the projects have loaded.
  if (data.state === 'loading' && submissions.some((item) => item.status === 'revision_requested')) return step('loadingGoals', {}, { loading: true });
  const pending = submissions.find((item) => item.status === 'pending');
  const also = pending && workTitle(pending) ? { alsoWaiting: workTitle(pending) } : {};
  const task = today.find((item) => item.kind === 'step' && !checked.has(item.id));
  if (task) return { ...questFromItem(task), ...also };
  const recheck = data.courses.find((item) => item.needsRecheck);
  if (recheck) return step('recheck', { project: recheck.program.title }, { href: hrefFor.program(recheck.program.id, 'plan') });
  const course = data.courses.find((item) => !item.progressUnavailable && item.summary?.next);
  if (course) return { ...sessionStep(course), ...also };
  const personal = today.find((item) => !checked.has(item.id));
  if (personal) return { ...questFromItem(personal), ...also };
  if (data.state === 'loading') return step('loadingCourses', {}, { loading: true });
  if (data.state === 'error' || data.warnings.length || data.courses.some((item) => item.progressUnavailable)) return step('unavailable', {}, { href: hrefFor.courses() });
  const unstarted = data.courses.find((item) => !item.summary);
  if (unstarted) return { ...step('unstarted', { project: unstarted.program.title }, { href: hrefFor.program(unstarted.program.id, 'plan') }), ...also };
  const term = termStep(termProject);
  if (term) return term;
  if (pending) return step('waiting', { work: workTitle(pending) }, { href: hrefFor.pbl('portfolio') });
  if (!hasClass && !data.courses.length) return step('joinClass', {}, { href: hrefFor.dashboard() });
  if (!hasGoals) return step('firstGoal', {}, { href: hrefFor.goals() });
  return step('lookBack', {}, { href: hrefFor.pbl('portfolio') });
}

/**
 * Live status beside a section in the menu: only a running focus timer or sounds,
 * so a learner can see them from other sections. Counts belong in My Progress,
 * where their meaning is explained.
 */
export function dockStats({ focus = null, playing = false }) {
  const stats = {};
  if (focus) stats.creative = { text: focus, label: `focus timer ${focus} left` };
  else if (playing) stats.creative = { text: '♪', label: 'focus sounds playing' };
  return stats;
}

/** The term project's next step, only for a learner who has started one in PBL Studio. */
export function termStep(project) {
  if (!project?.updatedAt) return null;
  if ((project.problem?.hmw || '').trim().length < 15) return step('termProblem', {}, { href: hrefFor.pbl('project') });
  if ((project.evidence || []).length < 3) return step('termEvidence', {}, { href: hrefFor.pbl('portfolio') });
  return null;
}

/** Course-specific stages only; never substitute the generic term checklist. */
export function programJourney({ program, summary, enrolment, progressUnavailable, needsRecheck }) {
  const phases = program.phases || [];
  if (needsRecheck) return { recheck: true, unavailable: true, stages: [], current: null, task: '', evidence: '' };
  if (progressUnavailable) return { unavailable: true, stages: [], current: null, task: '', evidence: '' };
  const next = summary?.next;
  const current = summary?.pct === 100 ? null : phases.find((phase) => (phase.id || phase.phaseId) === next?.phaseId)
    || phases.find((phase) => next && (phase.sessions || []).some((session) => session.sessionNumber === next.sessionNumber))
    || phases.find((phase) => (phase.id || phase.phaseId) === enrolment?.currentPhaseId)
    || null;
  const currentId = current?.id || current?.phaseId;
  return {
    unavailable: false, current,
    stages: phases.map((phase) => {
      const id = phase.id || phase.phaseId;
      return { id, title: phase.title, state: summary?.byPhase?.[id]?.complete ? 'done' : id === currentId ? 'current' : 'planned' };
    }),
    task: (next?.activities || []).map(textOf).find(Boolean) || textOf(next?.title),
    evidence: textOf(next?.evidenceToCollect) || (current?.evidence || current?.deliverables || []).map(textOf).find(Boolean) || ''
  };
}
