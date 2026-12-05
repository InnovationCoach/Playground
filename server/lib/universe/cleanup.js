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
  const refs = [];
  for (const uid of toProcess) {
    for (const site of GALLERY_SITES) {
      refs.push(col.doc(galleryDocId(classId, site, uid)));
    }
  }

  const deletedDocs = await deleteGalleryRefsInBatches(db, refs);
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
 * Clean up every storm gallery doc for a deleted `classes/{classId}` in the class's org,
 * in batches of at most 400.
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
  let totalDeleted = 0;

  // Page through all docs for this classId in chunks of at most 400.
  for (;;) {
    const snap = await col.where('classId', '==', classId).limit(MAX_BATCH_DELETES).get();
    if (snap.empty) break;
    const refs = snap.docs.map((d) => d.ref);
    const deleted = await deleteGalleryRefsInBatches(db, refs);
    totalDeleted += deleted;
    if (snap.size < MAX_BATCH_DELETES || deleted === 0) break;
  }

  logger?.info?.('[Universe Storm Gallery Cleanup] Deleted class gallery entries', {
    classId,
    orgId,
    deletedDocs: totalDeleted
  });

  return { skipped: false, deletedDocs: totalDeleted };
}

/**
 * Clean up every storm gallery doc authored by a deleted user across all classes and orgs,
 * using a collection-group query on `universeStormGallery` in batches of at most 400.
 */
export async function cleanupDeletedAccount(db, { uid, logger = console } = {}) {
  if (!isSafeId(uid)) {
    return { skipped: true, reason: 'invalid-uid', deletedDocs: 0 };
  }

  let totalDeleted = 0;
  for (;;) {
    const snap = await db
      .collectionGroup('universeStormGallery')
      .where('authorId', '==', uid)
      .limit(MAX_BATCH_DELETES)
      .get();
    if (snap.empty) break;
    const refs = snap.docs.map((d) => d.ref);
    const deleted = await deleteGalleryRefsInBatches(db, refs);
    totalDeleted += deleted;
    if (snap.size < MAX_BATCH_DELETES || deleted === 0) break;
  }

  logger?.info?.('[Universe Storm Gallery Cleanup] Deleted account gallery entries', {
    deletedDocs: totalDeleted
  });

  return { skipped: false, deletedDocs: totalDeleted };
}
