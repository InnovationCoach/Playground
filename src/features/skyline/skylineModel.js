/** What Skyline shows, from records the learner already has. Pure, tested in tests/skyline.test.jsx. */
import { hrefFor } from '../../app/routes.js';
import { programJourney } from '../dashboard/learningGuidance.js';
import { checkedToday, dayKey, todayItems } from '../goals/goalPlan.js';
import { courseStatus } from '../lowerSecondary/lowerSecondaryModel.js';
import { shortStage } from '../lowerSecondary/missionScene.js';
import { menuFor } from '../shell/Sidebar.jsx';
import campus from './art/campus.webp?url&no-inline';
import microgrid from './art/microgrid.webp?url&no-inline';
import robot from './art/robot.webp?url&no-inline';

const DAYS = 7;
/** Midday, so a clock change never skips or repeats a day. */
const dayFrom = (today, n) => { const [y, m, d] = today.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n, 12)); };

/**
 * Today and the next six days, from the dates on the learner's own goals and
 * steps. Projects and Edmentum work have no due dates in SPARK, so none are shown.
 * Today also lists the undated steps on today's plan. `earlier` is unfinished work
 * whose date has passed.
 */
export function weekPlan(plan, today = dayKey()) {
  const dated = [];
  for (const goal of (plan?.goals || []).filter((g) => !g.done)) {
    if (goal.targetDate) dated.push({ id: goal.id, day: goal.targetDate, text: goal.explore, goal: null });
    for (const step of goal.steps || []) if (!step.done && step.dueDate) dated.push({ id: `${goal.id}:${step.id}`, day: step.dueDate, text: step.text, goal: goal.explore });
  }
  const known = new Set(dated.map((item) => item.id)), ticked = checkedToday(plan, today);
  const chosen = todayItems(plan, today).filter((item) => item.kind === 'step' && !ticked.has(item.id) && !known.has(`${item.goalId}:${item.stepId}`))
    .map((item) => ({ id: `${item.goalId}:${item.stepId}`, day: today, text: item.text, goal: item.goal }));
  const days = Array.from({ length: DAYS }, (_, n) => dayFrom(today, n))
    .map((day, n) => ({ day, items: [...dated.filter((item) => item.day === day), ...(n ? [] : chosen)] }));
  return { days, earlier: dated.filter((item) => item.day < today).sort((a, b) => a.day.localeCompare(b.day)), empty: days.every((d) => !d.items.length) };
}

/** Project pictures. A project without its own shows the campus, never another project's picture. */
const PICTURES = { 'net-zero-microgrid': microgrid, 'project-arachne': robot, 'biomechanics-robotics-2026': robot };
export const pictureFor = (programId) => (Object.hasOwn(PICTURES, programId || '') ? PICTURES[programId] : campus);

/** One project card. `status` says why, when there is no honest stage to show. */
export function projectCard(course) {
  const { program } = course, status = courseStatus(course), { stages } = programJourney(course);
  const at = stages.findIndex((stage) => stage.state === 'current');
  const question = [program.drivingQuestion, program.description].find((text) => typeof text === 'string' && text.trim()) || '';
  return { id: program.id, title: program.title, question, picture: pictureFor(program.id), href: hrefFor.program(program.id, 'plan'),
    finished: status.kind === 'counted' && status.pct === 100, status, stages, stage: at < 0 ? null : { n: at + 1, total: stages.length, title: shortStage(stages[at].title) } };
}

/** The newest feedback a coach has written on this learner's work. */
export const latestFeedback = (submissions) => (submissions || []).find((item) => item.coachFeedback && ['approved', 'revision_requested'].includes(item.status)) || null;

/** Everything in the existing student menu that the bar doesn't already show, with Goals first. */
export function moreItems() {
  const items = menuFor('student').flatMap((group) => group.items).filter((item) => !['dashboard', 'courses', 'futureSkills', 'settings'].includes(item.key))
    .map((item) => (item.key === 'goals' ? { ...item, href: hrefFor.goals() } : item)).filter((item) => item.href);
  return [...items.filter((item) => item.key === 'goals'), ...items.filter((item) => item.key !== 'goals')];
}

/** “Days 1–3: Biomimicry & Grip” is a time and a title. Only a clear time is split off; the words are never changed. */
export function splitTitle(text = '') {
  const [, when, title] = /^((?:days?|weeks?|wks?)\s+\d+(?:\s*[–-]\s*\d+)?(?:\s*\([^)]*\))?):\s+(\S.*)$/i.exec(text) || [];
  return title ? { when, title } : { when: null, title: text };
}

export const greetingKey = (hour) => (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening');
