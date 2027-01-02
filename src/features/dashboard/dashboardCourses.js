import { db, collection, query, where, getDocs, doc, getDoc } from '../../firebase.js';
import { getProgram } from '../../services/pblService.js';
import { withStageNames } from '../pbl/programs/catalog.js';
import { loadClasses } from '../coach/classCodes.js';
import { readLocalProgress } from '../pbl/programs/useProgramProgress.js';
import { programProgress } from '../pbl/programs/progress.js';
import { readSingleProgramProgress } from '../pbl/programs/programProgressReader.js';

export function readLocalAddedPrograms(uid) {
  const ids = [];
  try {
    if (typeof localStorage !== 'undefined') {
      const storageKey = `learningPath_${uid || 'signed-out'}`;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string') {
              const cleaned = item.startsWith('program:') ? item.replace(/^program:/, '') : item;
              if (cleaned && !cleaned.startsWith('activity:')) ids.push(cleaned);
            }
          }
        }
      }
      const enrolledRaw = localStorage.getItem(`hearisland.enrolled_programs.v1:${uid || 'signed-out'}`);
      if (enrolledRaw) {
        const parsedEnrolled = JSON.parse(enrolledRaw);
        if (Array.isArray(parsedEnrolled)) {
          parsedEnrolled.forEach((p) => p && ids.push(p));
        }
      }
    }
  } catch {
    // Non-fatal
  }
  return ids;
}

const millis = (at) => (typeof at?.toMillis === 'function' ? at.toMillis() : Number(at) || 0);
/** When the learner last changed this project, or when it was started or assigned if that is later. */
const lastWorked = (progress, enrolment) => Math.max(millis(progress?.updatedAt), millis(progress?.startedAt), millis(enrolment?.startedAt));

/** Read only the signed-in learner's enrolments and assigned classes. Never enrol or seed. */
export async function loadDashboardCourses(uid, classIds, activeProgramId, services = {}) {
  const api = { getDocs, getDoc, getProgram, loadClasses, readLocalProgress, ...services };
  const warnings = [];
  const ids = new Set(activeProgramId ? [activeProgramId] : []);
  const enrolments = new Map();

  // Read student-added courses from local learning path so all chosen programs appear
  readLocalAddedPrograms(uid).forEach((id) => ids.add(id));

  const results = await Promise.allSettled([
    api.getDocs(query(collection(db, 'enrolments'), where('learnerId', '==', uid))),
    api.loadClasses(classIds)
  ]);
  if (results[0].status === 'fulfilled') {
    results[0].value.forEach((snap) => {
      const row = snap.data();
      if (row.programId && row.status !== 'archived' && row.status !== 'completed') {
        ids.add(row.programId); enrolments.set(row.programId, row);
      }
    });
  } else warnings.push('Your course enrolments could not be loaded.');
  if (results[1].status === 'fulfilled') {
    for (const cls of results[1].value) {
      if (cls.programId) ids.add(cls.programId);
      if (cls.error || cls.missing) warnings.push('A class assignment could not be loaded.');
    }
  } else warnings.push('Your class assignments could not be loaded.');
  const courses = (await Promise.all([...ids].map(async (id) => {
    const result = await api.getProgram(id);
    // A draft cannot be opened by a learner, so a card for it would lead nowhere.
    if (result.status !== 'found' || !result.program || result.program.status === 'draft') {
      warnings.push('An assigned project is unavailable. Open My Courses or ask your coach.');
      return null;
    }
    const program = withStageNames(result.program);
    const localProgress = api.readLocalProgress(uid, program);
    const readResult = await readSingleProgramProgress(uid, program, {
      getDocFn: api.getDoc,
      docFn: doc,
      database: db,
      localProgress
    });
    const progress = readResult.progress;
    const progressUnavailable = readResult.unavailable;
    // Progress saved under the old per-stage numbers can't be counted honestly until the learner re-checks it.
    const recheck = !progressUnavailable && readResult.needsRecheck;
    return { program, lastWorkedAt: lastWorked(progress, enrolments.get(id)), enrolment: enrolments.get(id), summary: !progressUnavailable && progress && !recheck ? programProgress(progress, program) : null, progressUnavailable, needsRecheck: recheck };
  }))).filter(Boolean);
  // The project worked on last comes first. The assigned program only settles a tie, so it can't hide newer work.
  courses.sort((a, b) => b.lastWorkedAt - a.lastWorkedAt || Number(b.program.id === activeProgramId) - Number(a.program.id === activeProgramId));
  return { courses, warnings: [...new Set(warnings)] };
}
