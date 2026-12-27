/**
 * "Look what you did": what a learner has really finished, across My Universe,
 * their projects, goals and portfolio. Pure and record-driven: every win comes
 * from a saved record, nothing is estimated, and a source with nothing finished
 * is left out rather than shown as a zero.
 */
import { hrefFor } from '../../app/routes.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (value) => (Array.isArray(value) ? value : []);

export function buildAchievements({ universe = null, plan = null, courses = [], project = null, reviewed = 0, verified = 0 } = {}) {
  const wins = [];

  for (const planet of list(universe?.planets)) {
    if (!planet?.done) continue;
    wins.push(planet.done >= planet.total
      ? { id: `universe:${planet.id}`, kind: 'universe', title: `You finished ${planet.name}`, detail: `All ${plural(planet.total, 'mission')} done in My Universe`, href: '#/dashboard/universe' }
      : { id: `universe:${planet.id}`, kind: 'universe', title: `${planet.done} of ${plural(planet.total, 'mission')} done on ${planet.name}`, detail: planet.next ? `Next: ${planet.next}` : 'My Universe', href: '#/dashboard/universe' });
  }

  if (verified > 0) wins.push({ id: 'verified', kind: 'coach', title: `Your coach confirmed ${plural(verified, 'skill')}`, detail: 'Based on work you handed in', href: hrefFor.pbl('competencies') });
  if (reviewed > 0) wins.push({ id: 'reviewed', kind: 'coach', title: `Your coach reviewed ${plural(reviewed, 'mission')}`, detail: 'From My Universe', href: '#/dashboard/universe' });

  for (const course of list(courses)) {
    if (!course?.summary?.done || course.progressUnavailable || course.needsRecheck) continue;
    wins.push({ id: `course:${course.program.id}`, kind: 'project', title: `${plural(course.summary.done, 'project session')} done`, detail: course.program.title, href: hrefFor.program(course.program.id, 'plan') });
  }

  const ticked = Object.values(project?.tasksDone || {}).reduce((n, tasks) => n + list(tasks).length, 0);
  if (ticked) wins.push({ id: 'term', kind: 'project', title: `${plural(ticked, 'term project task')} ticked`, detail: 'In PBL Studio', href: hrefFor.pbl('project') });

  // Same rule as Goal setting: a goal counts once the learner says it's done.
  const finished = list(plan?.goals).filter((goal) => goal.done);
  if (finished.length) wins.push({ id: 'goals', kind: 'goal', title: `You finished ${plural(finished.length, 'goal')}`, detail: finished.at(-1).explore || 'Goals you set yourself', href: hrefFor.goals() });

  const evidence = list(project?.evidence).length;
  if (evidence) wins.push({ id: 'evidence', kind: 'portfolio', title: `${plural(evidence, 'piece')} of work saved`, detail: 'In your portfolio', href: hrefFor.pbl('portfolio') });

  return wins;
}

/** A few wins for the dashboard: one of each kind first, so one busy area can't hide the rest. */
export function topWins(wins, max = 3) {
  const seen = new Set();
  const first = wins.filter((win) => !seen.has(win.kind) && seen.add(win.kind));
  return [...first, ...wins.filter((win) => !first.includes(win))].slice(0, max);
}
