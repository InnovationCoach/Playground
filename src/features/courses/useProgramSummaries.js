/**
 * Read-only progress for every PBL program, for the My Courses dashboard.
 *
 * Uses the shared programProgressReader helper to check both
 * users/{uid}/programProgress/{programId} and
 * users/{uid}/activityProgress/pbl-program-{programId}; newer updatedAt wins.
 * If either read fails, marks the program `{ unavailable: true }` instead of 0.
 * It never writes; editing stays in the program pages.
 */
import { useEffect, useState } from 'react';
import { db, doc, getDoc } from '../../firebase.js';
import { programProgress, needsRecheck } from '../pbl/programs/progress.js';
import { readLocalProgress } from '../pbl/programs/useProgramProgress.js';
import { readSingleProgramProgress } from '../pbl/programs/programProgressReader.js';

const summariseOne = (p, progress, unavailable = false) => {
  if (unavailable) return { unavailable: true };
  if (!progress) return null;
  // Saved under the old per-stage numbers: don't count it until the learner re-checks.
  if (needsRecheck(progress)) return { startedAt: progress.startedAt, updatedAt: progress.updatedAt, needsRecheck: true, done: 0, total: p.sessions?.length || 0, pct: 0, next: null };
  return { startedAt: progress.startedAt, updatedAt: progress.updatedAt, ...programProgress(progress, p) };
};

const summarise = (programs, pick) => Object.fromEntries(programs.map((p) => {
  const entry = pick(p);
  if (entry && entry.unavailable) return [p.id, { unavailable: true }];
  return [p.id, summariseOne(p, entry)];
}));

export function useProgramSummaries(uid, programs, enabled = true) {
  const [byId, setById] = useState(() => (enabled ? summarise(programs, (p) => readLocalProgress(uid, p)) : {}));

  useEffect(() => {
    if (!enabled) { setById({}); return undefined; }
    const local = Object.fromEntries(programs.map((p) => [p.id, readLocalProgress(uid, p)]));
    setById(summarise(programs, (p) => local[p.id]));
    if (!uid) return undefined;

    let cancelled = false;
    Promise.all(programs.map(async (p) => {
      const res = await readSingleProgramProgress(uid, p, {
        getDocFn: getDoc,
        docFn: doc,
        database: db,
        localProgress: local[p.id]
      });
      return res.unavailable ? { unavailable: true } : res.progress;
    })).then((results) => {
      if (cancelled) return;
      setById(summarise(programs, (p) => results[programs.indexOf(p)]));
    });
    return () => { cancelled = true; };
  }, [uid, enabled, (programs || []).map((p) => p.id).join(',')]);

  return byId;
}
