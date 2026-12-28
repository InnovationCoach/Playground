/**
 * Shared read-only loader for PBL program progress across both storage locations:
 *   - current: users/{uid}/programProgress/{programId}
 *   - legacy:  users/{uid}/activityProgress/pbl-program-{programId}
 *
 * Contract:
 *   - Reads BOTH locations and picks the copy with the newer `updatedAt`.
 *   - Never writes, copies, or migrates data.
 *   - If EITHER read fails (network error, permission-denied, etc.), reports
 *     `unavailable: true` instead of silently returning zero/empty progress.
 *   - Preserves `needsRecheck` (`sessionKeys: 'legacy'`) and `hydrateProgress()` cleaning.
 */
import { db, doc, getDoc, collection, getDocs } from '../../../firebase.js';
import { hydrateProgress, progressDocId, needsRecheck } from './progress.js';

const LEGACY_PREFIX = 'pbl-program-';

const snapExists = (snap) => Boolean(
  snap && (typeof snap.exists === 'function' ? snap.exists() : snap.exists)
);

const numericUpdatedAt = (data) => (
  data && typeof data === 'object' && Number.isFinite(Number(data.updatedAt)) && Number(data.updatedAt) > 0
    ? Number(data.updatedAt)
    : 0
);

const hasStartedOrContent = (progress) => Boolean(
  progress && (
    progress.startedAt
    || Object.keys(progress.sessions || {}).length > 0
    || Object.keys(progress.tools || {}).length > 0
    || (Array.isArray(progress.badges) && progress.badges.length > 0)
  )
);

/**
 * Pure helper: choose the newer hydrated progress copy from `{ primary, legacy, local }`.
 * Ties favour `programProgress` (`primary`), then `activityProgress` (`legacy`), then `local`.
 */
export function pickNewerProgress({ primary = null, legacy = null, local = null } = {}, program) {
  const candidates = [];
  if (primary) {
    const hydrated = hydrateProgress(primary, program);
    if (hasStartedOrContent(hydrated) || hydrated.updatedAt) {
      candidates.push({ progress: hydrated, ts: hydrated.updatedAt || 0, rank: 3 });
    }
  }
  if (legacy) {
    const hydrated = hydrateProgress(legacy, program);
    if (hasStartedOrContent(hydrated) || hydrated.updatedAt) {
      candidates.push({ progress: hydrated, ts: hydrated.updatedAt || 0, rank: 2 });
    }
  }
  if (local) {
    const hydrated = hydrateProgress(local, program);
    if (hasStartedOrContent(hydrated) || hydrated.updatedAt) {
      candidates.push({ progress: hydrated, ts: hydrated.updatedAt || 0, rank: 1 });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => (b.ts - a.ts) || (b.rank - a.rank));
  return candidates[0].progress;
}

/**
 * Pure helper: choose between two raw program progress documents (primary vs legacy).
 * Used when merging full learner collections where program catalogs may not all be needed yet.
 * Ties favour `primary` (`programProgress`).
 */
export function pickNewerRawProgramDoc(primaryRaw, legacyRaw) {
  if (primaryRaw && !legacyRaw) return primaryRaw;
  if (legacyRaw && !primaryRaw) return legacyRaw;
  if (!primaryRaw && !legacyRaw) return null;
  return numericUpdatedAt(legacyRaw) > numericUpdatedAt(primaryRaw) ? legacyRaw : primaryRaw;
}

/**
 * Read progress for ONE program from both `programProgress/{programId}` and
 * `activityProgress/pbl-program-{programId}`.
 *
 * Returns:
 *   - `{ progress, unavailable: false, needsRecheck, error: null }` when both reads succeed.
 *   - `{ progress: null, unavailable: true, needsRecheck: false, error }` when either read fails.
 */
export async function readSingleProgramProgress(
  uid,
  program,
  { getDocFn = getDoc, docFn = doc, database = db, localProgress = null } = {}
) {
  const programId = program?.id;
  if (!uid || !programId) {
    return {
      progress: localProgress || null,
      unavailable: false,
      needsRecheck: needsRecheck(localProgress),
      error: null
    };
  }

  const [primaryRes, legacyRes] = await Promise.allSettled([
    getDocFn(docFn(database, 'users', uid, 'programProgress', programId)),
    getDocFn(docFn(database, 'users', uid, 'activityProgress', progressDocId(programId)))
  ]);

  if (primaryRes.status === 'rejected' || legacyRes.status === 'rejected') {
    const error = primaryRes.status === 'rejected' ? primaryRes.reason : legacyRes.reason;
    return { progress: null, unavailable: true, needsRecheck: false, error };
  }

  const primaryRaw = snapExists(primaryRes.value) ? primaryRes.value.data() : null;
  const legacyRaw = snapExists(legacyRes.value) ? legacyRes.value.data() : null;
  const progress = pickNewerProgress({ primary: primaryRaw, legacy: legacyRaw, local: localProgress }, program);

  return {
    progress,
    unavailable: false,
    needsRecheck: needsRecheck(progress),
    error: null
  };
}

/**
 * Read ALL learner activity and PBL program progress docs from both
 * `users/{uid}/programProgress` and `users/{uid}/activityProgress`.
 *
 * Non-program docs in `activityProgress` (e.g. `solar-car`, `plant-lab`, `pbl-term-...`)
 * are preserved verbatim. For every PBL program present in either collection, the copy
 * with the newer `updatedAt` wins and is returned under canonical id `pbl-program-{programId}`.
 *
 * Returns:
 *   - `{ docs: Array<{id, data}>, records: Record<string, object>, unavailable: false, error: null }`
 *   - `{ docs: [], records: {}, unavailable: true, error }` if either collection read fails.
 */
export async function readAllLearnerProgramProgress(
  uid,
  { getDocsFn = getDocs, collectionFn = collection, database = db } = {}
) {
  if (!uid) {
    return { docs: [], records: {}, unavailable: false, error: null };
  }

  const [primaryRes, legacyRes] = await Promise.allSettled([
    getDocsFn(collectionFn(database, 'users', uid, 'programProgress')),
    getDocsFn(collectionFn(database, 'users', uid, 'activityProgress'))
  ]);

  if (primaryRes.status === 'rejected' || legacyRes.status === 'rejected') {
    const error = primaryRes.status === 'rejected' ? primaryRes.reason : legacyRes.reason;
    return { docs: [], records: {}, unavailable: true, error };
  }

  const primaryByProgram = new Map();
  for (const d of primaryRes.value?.docs || []) {
    const data = d.data();
    const pid = data?.programId || d.id;
    if (pid) primaryByProgram.set(pid, data);
  }

  const legacyByProgram = new Map();
  const docs = [];
  const records = {};

  for (const d of legacyRes.value?.docs || []) {
    const id = String(d.id);
    const data = d.data();
    if (id.startsWith(LEGACY_PREFIX)) {
      const pid = data?.programId || id.slice(LEGACY_PREFIX.length);
      if (pid) legacyByProgram.set(pid, data);
    } else {
      docs.push({ id, data });
      records[id] = data;
    }
  }

  const programIds = new Set([...primaryByProgram.keys(), ...legacyByProgram.keys()]);
  for (const pid of programIds) {
    const chosen = pickNewerRawProgramDoc(primaryByProgram.get(pid), legacyByProgram.get(pid));
    if (!chosen) continue;
    const canonicalId = progressDocId(pid);
    docs.push({ id: canonicalId, data: chosen });
    records[canonicalId] = chosen;
  }

  return { docs, records, unavailable: false, error: null };
}
