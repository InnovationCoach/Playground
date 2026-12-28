/**
 * Which stage a learner has newly finished, so My Day can mark it once. Pure
 * except for one small record on this device; tested in
 * tests/explorer-stage-finish.test.jsx.
 *
 * It only ever repeats what the learner's own progress says. It awards nothing
 * and nothing is sent anywhere.
 */
const key = (uid) => `hearisland.explorerStages.v1:${uid}`;
const idOf = (phase) => phase.id || phase.phaseId;

/** { programId: [stage ids already marked] }; null when this device can't keep the record. */
export function readSeen(uid) {
  try {
    const stored = JSON.parse(localStorage.getItem(key(uid)) || '{}');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch { return null; }
}

const writeSeen = (uid, seen) => { try { localStorage.setItem(key(uid), JSON.stringify(seen)); } catch { /* the screen may simply not show */ } };

/** Finished stages in project order, or null when progress can't be trusted. */
export function finishedStages(course) {
  if (course.progressUnavailable || course.needsRecheck) return null;
  return (course.program.phases || []).filter((phase) => course.summary?.byPhase?.[idOf(phase)]?.complete);
}

const recordFor = (seen, course) => (Object.hasOwn(seen, course.program.id) && Array.isArray(seen[course.program.id]) ? seen[course.program.id] : null);

/** The newest stage this device hasn't marked yet. A project seen for the first time is never old news. */
export function newFinish(courses, seen) {
  if (!seen) return null;
  for (const course of courses) {
    const done = finishedStages(course), known = recordFor(seen, course);
    if (!done || !known) continue;
    const stage = done.filter((phase) => !known.includes(idOf(phase))).at(-1);
    if (!stage) continue;
    const phases = course.program.phases;
    return { course, stage, number: phases.indexOf(stage) + 1, total: phases.length, done: done.map((phase) => phases.indexOf(phase) + 1), whole: done.length === phases.length };
  }
  return null;
}

/** Projects without a record yet start from where the learner is now. */
export function rememberNewProjects(uid, courses) {
  const seen = readSeen(uid);
  if (!seen) return;
  const fresh = courses.filter((course) => finishedStages(course) && !recordFor(seen, course));
  if (fresh.length) writeSeen(uid, { ...seen, ...Object.fromEntries(fresh.map((course) => [course.program.id, finishedStages(course).map(idOf)])) });
}

/** Marked stages stay marked, so unticking and re-ticking a session doesn't replay the screen. */
export function markSeen(uid, course) {
  const seen = readSeen(uid);
  if (!seen) return;
  writeSeen(uid, { ...seen, [course.program.id]: [...new Set([...(recordFor(seen, course) || []), ...finishedStages(course).map(idOf)])] });
}
