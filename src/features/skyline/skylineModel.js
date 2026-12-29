/** What Skyline shows, from records the learner already has. Pure, tested in tests/skyline.test.jsx. */
import { PencilRuler } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { programJourney } from '../dashboard/learningGuidance.js';
import { checkedToday, dayKey, todayItems } from '../goals/goalPlan.js';
import { courseStatus } from '../lowerSecondary/lowerSecondaryModel.js';
import { menuFor } from '../shell/Sidebar.jsx';
import { missionWords, pictureFor } from './missions.js';

export { pictureFor };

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

/**
 * “Phase 2: DEFINE — Site Selection & Framing (Weeks 3–4)” is “Define” beside “Stage 3 of 7”.
 * The author's own numbering, the part after the dash and the weeks are left out; the
 * full name is still on the project page.
 */
export function stageName(title = '') {
  const words = title.replace(/^(?:(?:stage|phase)\s+\d+[a-z]?\s*(?:\([^)]*\)\s*)*:|\d+\.)\s+/i, '')
    .replace(/\s+—\s.*$/s, '').replace(/\s*\((?:weeks?|wks?)[^)]*\)$/i, '').trim();
  if (!words) return title;
  return words === words.toUpperCase() ? words[0] + words.slice(1).toLowerCase() : words;
}

/** One project card. `status` says why, when there is no honest stage to show. */
export function projectCard(course) {
  const { program } = course, status = courseStatus(course), { stages } = programJourney(course);
  const at = stages.findIndex((stage) => stage.state === 'current');
  const words = missionWords(program);
  return { id: program.id, ...words, href: hrefFor.program(program.id, 'plan'),
    finished: status.kind === 'counted' && status.pct === 100, status, stages, stage: at < 0 ? null : { n: at + 1, total: stages.length, title: stageName(stages[at].title) } };
}

/** The newest feedback a coach has written on this learner's work. */
export const latestFeedback = (submissions) => (submissions || []).find((item) => item.coachFeedback && ['approved', 'revision_requested'].includes(item.status)) || null;

/**
 * The More menu, in groups. Every student page is here or one press away: Home is
 * Today, and My Courses, Find a Quest and the Portfolio maker open from Projects and
 * Portfolio, and My space and Settings are in the account menu (ELSEWHERE). A page added to the student menu later joins the last group.
 */
const GROUPS = [['plan', ['goals', 'competencies']], ['create', ['pbl', 'creative', 'canva']], ['explore', ['universe']], ['connect', ['messages', 'community']]];
const CREATIVE = { key: 'creative', icon: PencilRuler, label: 'explorer.creative', href: hrefFor.tinker() };
export const ELSEWHERE = ['space', 'dashboard', 'spark', 'courses', 'homeSearch', 'futureSkills', 'journey', 'settings'];
export function moreGroups() {
  const items = [CREATIVE, ...menuFor('student').flatMap((group) => group.items).filter((item) => !ELSEWHERE.includes(item.key))]
    .map((item) => (item.key === 'goals' ? { ...item, href: hrefFor.goals() } : item)).filter((item) => item.href);
  const placed = new Set(GROUPS.flatMap(([, keys]) => keys));
  return GROUPS.map(([id, keys]) => ({ id, items: [...keys.map((key) => items.find((item) => item.key === key)).filter(Boolean), ...(id === 'connect' ? items.filter((item) => !placed.has(item.key)) : [])] }));
}

/** “Days 1–3: Biomimicry & Grip” is a time and a title. Only a clear time is split off; the words are never changed. */
export function splitTitle(text = '') {
  const [, when, title] = /^((?:days?|weeks?|wks?)\s+\d+(?:\s*[–-]\s*\d+)?(?:\s*\([^)]*\))?):\s+(\S.*)$/i.exec(text) || [];
  return title ? { when, title } : { when: null, title: text };
}

export const greetingKey = (hour) => (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening');

/** The project a next step opens, if it opens one. */
export function missionFor(next, courses = []) {
  const opens = (item) => next.href === hrefFor.program(item.program.id, 'plan') || next.href?.startsWith(`${hrefFor.program(item.program.id, 'plan')}/`);
  return courses.find(opens) || null;
}

/** The first thing with a date in the next seven days, for the My week card. */
export function nextInWeek({ days }) {
  const n = days.findIndex((d) => d.items.length);
  return n < 0 ? null : { n, day: days[n].day, text: days[n].items[0].text };
}

/** Each skill's own pieces of work: evidence and portfolio entries from the stages where that skill is practised most. */
export function skillWork(skills, project, items) {
  const all = [
    ...(project?.evidence || []).map((e) => ({ id: e.id, phase: e.phase, title: e.title, href: hrefFor.pbl('portfolio') })),
    ...(items || []).map((i) => ({ id: i.id, phase: i.phase, title: i.title, href: hrefFor.portfolio() }))
  ].filter((w) => w.phase && w.title);
  return Object.fromEntries(skills.map((skill) => [skill.id, all.filter((w) => skill.phases.includes(w.phase))]));
}
