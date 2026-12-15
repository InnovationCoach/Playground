/**
 * Clean-up helpers for My Universe storm gallery data
 * (`orgs/{orgId}/universeStormGallery/{classId}_{site}_{uid}`).
 *
 * Scoped strictly to `universeStormGallery`. Other Universe collections
 * (universePlayground, universeCrewEvents, universeMemberships, etc.) are
 * never modified or deleted here.
 *
 * All functions accept a Firestore `db` instance, are idempotent, and log
 * counts only (never learner names or emails).
 */

import { isSafeId } from './missions.js';
import { GALLERY_SITES } from '../../routes/universeStormGallery.js';
import { getSeason2StartMs, isBeforeSeason2Start } from './season.js';

export const MAX_REMOVED_PER_EVENT = 200;
export const MAX_BATCH_DELETES = 400;

function stormGalleryCol(db, orgId) {
  return db.collection('orgs').doc(orgId).collection('universeStormGallery');
}

function galleryDocId(classId, site, uid) {
  return `${classId}_${site}_${uid}`;
}

/** Strict safety check: refuses to delete anything outside `orgs/{orgId}/universeStormGallery/{docId}`. */
function isStormGalleryDocRef(ref) {
  return Boolean(
    ref &&
    ref.parent?.id === 'universeStormGallery' &&
    ref.parent?.parent?.parent?.id === 'orgs'
  );
}

/** Deletes verified storm gallery DocumentReferences in batches of at most `MAX_BATCH_DELETES` (400). */
async function deleteGalleryRefsInBatches(db, refs) {
  const safeRefs = refs.filter(isStormGalleryDocRef);
  let deleted = 0;
  for (let i = 0; i < safeRefs.length; i += MAX_BATCH_DELETES) {
    const chunk = safeRefs.slice(i, i + MAX_BATCH_DELETES);
    const batch = db.batch();
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

/**
 * Returns safe UIDs present in `beforeData.learnerIds` that are no longer in `afterData.learnerIds`.
 */
export function diffRemovedLearnerIds(beforeData, afterData) {
  const beforeIds = Array.isArray(beforeData?.learnerIds) ? beforeData.learnerIds : [];
  if (beforeIds.length === 0) return [];
  const afterSet = new Set(
    (Array.isArray(afterData?.learnerIds) ? afterData.learnerIds : []).filter(isSafeId)
  );
  const removed = [];
  const seen = new Set();
  for (const uid of beforeIds) {
    if (!isSafeId(uid) || seen.has(uid) || afterSet.has(uid)) continue;
    seen.add(uid);
    removed.push(uid);
  }
  return removed;
}

/**
 * Clean up storm gallery docs (`sea`, `plain`) for learners removed from `classes/{classId}.learnerIds`.
 * Skips quietly if `classId` or `orgId` is missing/unsafe, or if `learnerIds` did not lose any members.
 * When Season 2 is active, pre-Season-2 entries are preserved (excluded from deletion).
 * Caps work at `maxRemoved` (default 200) removed UIDs per event.
 */
export async function cleanupRemovedLearnersFromClass(
  db,
  { classId, beforeData, afterData, maxRemoved = MAX_REMOVED_PER_EVENT, logger = console } = {}
) {
  if (!isSafeId(classId)) {
    return { skipped: true, reason: 'invalid-class-id', removedLearners: 0, deletedDocs: 0, capped: false };
  }
  const orgId = afterData?.orgId || beforeData?.orgId;
  if (!isSafeId(orgId)) {
    return { skipped: true, reason: 'missing-org-id', removedLearners: 0, deletedDocs: 0, capped: false };
  }

  const allRemoved = diffRemovedLearnerIds(beforeData, afterData);
  if (allRemoved.length === 0) {
    return { skipped: false, removedLearners: 0, deletedDocs: 0, capped: false };
  }

  const cap = Number.isInteger(maxRemoved) && maxRemoved > 0 ? maxRemoved : MAX_REMOVED_PER_EVENT;
  const capped = allRemoved.length > cap;
  const toProcess = capped ? allRemoved.slice(0, cap) : allRemoved;

  const col = stormGalleryCol(db, orgId);
  const seasonStartMs = getSeason2StartMs();
  const candidateRefs = [];
  for (const uid of toProcess) {
    for (const site of GALLERY_SITES) {
      candidateRefs.push(col.doc(galleryDocId(classId, site, uid)));
    }
  }

  let refsToDelete = candidateRefs;
  if (seasonStartMs !== null && candidateRefs.length > 0) {
    const snaps = await Promise.all(candidateRefs.map((ref) => ref.get()));
    refsToDelete = [];
    for (let i = 0; i < snaps.length; i += 1) {
      const snap = snaps[i];
      if (!snap.exists) continue;
      if (isBeforeSeason2Start(snap.data()?.sharedAt, seasonStartMs)) continue;
      refsToDelete.push(candidateRefs[i]);
    }
  }

  const deletedDocs = await deleteGalleryRefsInBatches(db, refsToDelete);
  logger?.info?.('[Universe Storm Gallery Cleanup] Removed learners from class', {
    classId,
    orgId,
    removedLearners: toProcess.length,
    deletedRefs: deletedDocs,
    capped
  });

  return {
    skipped: false,
    removedLearners: toProcess.length,
    deletedDocs,
    capped
  };
}

/**
 * Clean up storm gallery docs for a deleted `classes/{classId}` in the class's org,
 * in batches of at most 400. Preserves pre-Season-2 entries when Season 2 is active.
 */
export async function cleanupDeletedClass(db, { classId, beforeData, logger = console } = {}) {
  if (!isSafeId(classId)) {
    return { skipped: true, reason: 'invalid-class-id', deletedDocs: 0 };
  }
  const orgId = beforeData?.orgId;
  if (!isSafeId(orgId)) {
    return { skipped: true, reason: 'missing-org-id', deletedDocs: 0 };
  }

  const col = stormGalleryCol(db, orgId);
  const seasonStartMs = getSeason2StartMs();
  let totalDeleted = 0;
  let lastDoc = null;

  // Page through all docs for this classId in chunks of at most 400.
  for (;;) {
    let q = col.where('classId', '==', classId).limit(MAX_BATCH_DELETES);
    if (lastDoc) q = q.startAfter(lastDoc);
    const snap = await q.get();
    if (snap.empty) break;
    lastDoc = snap.docs[snap.docs.length - 1];
    const refs = snap.docs
      .filter((d) => seasonStartMs === null || !isBeforeSeason2Start(d.data()?.sharedAt, seasonStartMs))
      .map((d) => d.ref);
    if (refs.length > 0) {
      totalDeleted += await deleteGalleryRefsInBatches(db, refs);
    }
    if (snap.size < MAX_BATCH_DELETES) break;
  }

  logger?.info?.('[Universe Storm Gallery Cleanup] Deleted class gallery entries', {
    classId,
    orgId,
    deletedDocs: totalDeleted
  });

  return { skipped: false, deletedDocs: totalDeleted };
}

/**
 * Clean up storm gallery docs authored by a deleted user across all classes and orgs,
 * using a collection-group query on `universeStormGallery` in batches of at most 400.
 * Preserves pre-Season-2 entries when Season 2 is active.
 */
export async function cleanupDeletedAccount(db, { uid, logger = console } = {}) {
  if (!isSafeId(uid)) {
    return { skipped: true, reason: 'invalid-uid', deletedDocs: 0 };
  }

  const seasonStartMs = getSeason2StartMs();
  let totalDeleted = 0;
  let lastDoc = null;
  for (;;) {
    let q = db
      .collectionGroup('universeStormGallery')
      .where('authorId', '==', uid)
      .limit(MAX_BATCH_DELETES);
    if (lastDoc) q = q.startAfter(lastDoc);
    const snap = await q.get();
    if (snap.empty) break;
    lastDoc = snap.docs[snap.docs.length - 1];
    const refs = snap.docs
      .filter((d) => seasonStartMs === null || !isBeforeSeason2Start(d.data()?.sharedAt, seasonStartMs))
      .map((d) => d.ref);
    if (refs.length > 0) {
      totalDeleted += await deleteGalleryRefsInBatches(db, refs);
    }
    if (snap.size < MAX_BATCH_DELETES) break;
  }

  logger?.info?.('[Universe Storm Gallery Cleanup] Deleted account gallery entries', {
    deletedDocs: totalDeleted
  });

  return { skipped: false, deletedDocs: totalDeleted };
}
