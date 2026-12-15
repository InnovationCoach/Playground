/**
 * My Universe Storm Gallery API Router
 * Mounted at /api/universe/storm-gallery behind universeTransportGuard + requireUniverseAuth.
 *
 * Stores and lists validated storm-test layouts shared by verified classmates in the same org.
 * Performs no scoring and awards no credits. Feature-flagged off by default (UNIVERSE_STORM_GALLERY=on).
 */

import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { createRateLimiter } from '../lib/ai-resilience.js';
import { sendUniverseError, setUniverseHeaders } from '../lib/universe/http.js';
import { isSafeId } from '../lib/universe/missions.js';
import { formatCoopStewardName } from '../lib/universe/crewCommon.js';
import { BUILD_PARTS, GRID_SIZE, PAD_CELL } from '../../src/features/universe/playground/buildBay.js';
import {
  archiveFixedIdDocInTransaction,
  getSeason2StartMs,
  isBeforeSeason2Start,
  playgroundArchiveDocRef
} from '../lib/universe/season.js';

const LEARNER_ROLES = ['student', 'learner'];

export const GALLERY_SITES = Object.freeze(['sea', 'plain']);
const GALLERY_SITE_SET = new Set(GALLERY_SITES);

export const GALLERY_TAG_IDS = Object.freeze([
  'frames-across',
  'sea-wall',
  'joined-pad',
  'pods-behind',
  'high-ground',
  'compact',
  'spread-out',
  'all-winds'
]);
const GALLERY_TAG_ID_SET = new Set(GALLERY_TAG_IDS);

const WIND_DIR_SET = new Set(['N', 'E', 'S', 'W']);
const KNOWN_BUILD_PART_IDS = new Set(BUILD_PARTS.map((p) => p.id));

const MAX_GALLERY_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_GALLERY_ENTRIES = 60;
const MAX_ITEMS = 80;
const MAX_TAGS = 2;
const MAX_PLANET_ID_LENGTH = 40;
const MAX_SHORT_ID_LENGTH = 64;
const RATE_LIMIT_MAX_SHARES = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSafeShortId(value) {
  return isSafeId(value) && value.length <= MAX_SHORT_ID_LENGTH;
}

function defaultIsStormGalleryEnabled() {
  const raw = String(process.env.UNIVERSE_STORM_GALLERY || '').trim().toLowerCase();
  return raw === 'on' || raw === 'true' || raw === '1';
}

function stormGalleryCol(db, orgId) {
  return db.collection('orgs').doc(orgId).collection('universeStormGallery');
}

function galleryDocId(classId, site, uid) {
  return `${classId}_${site}_${uid}`;
}

function publicEntryId(site, uid) {
  return `sg_${site}_${uid}`;
}

function extractCallerClassIds(caller) {
  if (Array.isArray(caller?.classIds) && caller.classIds.length > 0) {
    return Array.from(new Set(caller.classIds.filter(isSafeId)));
  }
  if (caller?.classDocsById instanceof Map) {
    return Array.from(caller.classDocsById.keys()).filter(isSafeId);
  }
  return [];
}

/**
 * Strict validation for a shared storm gallery draft.
 * Rejects invalid fields rather than clamping them, so the gallery reflects exactly what was sent.
 * Unknown top-level fields on `entry` are dropped.
 */
export function validateGalleryDraft(rawEntry) {
  if (!isPlainObject(rawEntry)) {
    return { ok: false, field: 'entry', message: 'entry must be an object.' };
  }

  const planetId = rawEntry.planetId;
  if (typeof planetId !== 'string' || !isSafeId(planetId) || planetId.length > MAX_PLANET_ID_LENGTH) {
    return { ok: false, field: 'entry.planetId', message: `planetId must be a valid id of at most ${MAX_PLANET_ID_LENGTH} characters.` };
  }

  const site = rawEntry.site;
  if (typeof site !== 'string' || !GALLERY_SITE_SET.has(site)) {
    return { ok: false, field: 'entry.site', message: 'site must be "sea" or "plain".' };
  }

  if (!Array.isArray(rawEntry.items) || rawEntry.items.length < 1 || rawEntry.items.length > MAX_ITEMS) {
    return { ok: false, field: 'entry.items', message: `items must contain between 1 and ${MAX_ITEMS} items.` };
  }

  const seenPlots = new Set();
  const cleanItems = [];
  for (let i = 0; i < rawEntry.items.length; i += 1) {
    const it = rawEntry.items[i];
    if (!isPlainObject(it)) {
      return { ok: false, field: `entry.items[${i}]`, message: 'Each item must be an object.' };
    }
    const { partId, x, z, rot } = it;
    if (typeof partId !== 'string' || !isSafeShortId(partId) || !KNOWN_BUILD_PART_IDS.has(partId)) {
      return { ok: false, field: `entry.items[${i}].partId`, message: 'Unknown or invalid build partId.' };
    }
    if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x >= GRID_SIZE) {
      return { ok: false, field: `entry.items[${i}].x`, message: `x must be an integer from 0 to ${GRID_SIZE - 1}.` };
    }
    if (typeof z !== 'number' || !Number.isInteger(z) || z < 0 || z >= GRID_SIZE) {
      return { ok: false, field: `entry.items[${i}].z`, message: `z must be an integer from 0 to ${GRID_SIZE - 1}.` };
    }
    if (x === PAD_CELL.x && z === PAD_CELL.z) {
      return { ok: false, field: `entry.items[${i}]`, message: 'Items cannot be placed on the landing pad cell (4,4).' };
    }
    const plotKey = `${x},${z}`;
    if (seenPlots.has(plotKey)) {
      return { ok: false, field: `entry.items[${i}]`, message: 'Only one item is allowed per plot.' };
    }
    seenPlots.add(plotKey);

    if (typeof rot !== 'number' || !Number.isInteger(rot) || rot < 0 || rot > 3) {
      return { ok: false, field: `entry.items[${i}].rot`, message: 'rot must be an integer from 0 to 3.' };
    }
    cleanItems.push({ partId, x, z, rot });
  }

  if (!Array.isArray(rawEntry.tags) || rawEntry.tags.length > MAX_TAGS) {
    return { ok: false, field: 'entry.tags', message: `tags must be an array of 0 to ${MAX_TAGS} tag ids.` };
  }
  const seenTags = new Set();
  const cleanTags = [];
  for (let i = 0; i < rawEntry.tags.length; i += 1) {
    const tag = rawEntry.tags[i];
    if (typeof tag !== 'string' || !GALLERY_TAG_ID_SET.has(tag)) {
      return { ok: false, field: `entry.tags[${i}]`, message: 'Unknown gallery tag id.' };
    }
    if (seenTags.has(tag)) {
      return { ok: false, field: `entry.tags[${i}]`, message: 'Duplicate tags are not allowed.' };
    }
    seenTags.add(tag);
    cleanTags.push(tag);
  }

  let testedWind = null;
  if (rawEntry.testedWind !== undefined && rawEntry.testedWind !== null) {
    if (typeof rawEntry.testedWind !== 'string' || !WIND_DIR_SET.has(rawEntry.testedWind)) {
      return { ok: false, field: 'entry.testedWind', message: 'testedWind must be N, E, S, W, or null.' };
    }
    testedWind = rawEntry.testedWind;
  }

  let testedScore = null;
  if (rawEntry.testedScore !== undefined && rawEntry.testedScore !== null) {
    if (typeof rawEntry.testedScore !== 'number' || !Number.isInteger(rawEntry.testedScore) || rawEntry.testedScore < 0 || rawEntry.testedScore > 100) {
      return { ok: false, field: 'entry.testedScore', message: 'testedScore must be an integer from 0 to 100, or null.' };
    }
    testedScore = rawEntry.testedScore;
  }

  return {
    ok: true,
    draft: {
      planetId,
      site,
      items: cleanItems,
      tags: cleanTags,
      testedWind,
      testedScore
    }
  };
}

/** Projects a stored Firestore document strictly onto the public Entry shape (never returns classId or orgId). */
function toPublicEntry(data) {
  const authorId = typeof data?.authorId === 'string' ? data.authorId : '';
  const site = typeof data?.site === 'string' ? data.site : '';
  return {
    id: typeof data?.id === 'string' && data.id ? data.id : publicEntryId(site, authorId),
    authorId,
    authorName: typeof data?.authorName === 'string' && data.authorName ? data.authorName : 'Classmate',
    planetId: typeof data?.planetId === 'string' ? data.planetId : '',
    site,
    items: Array.isArray(data?.items)
      ? data.items.map((it) => ({ partId: it.partId, x: it.x, z: it.z, rot: it.rot }))
      : [],
    tags: Array.isArray(data?.tags) ? data.tags.filter((t) => GALLERY_TAG_ID_SET.has(t)) : [],
    testedWind: WIND_DIR_SET.has(data?.testedWind) ? data.testedWind : null,
    testedScore: Number.isInteger(data?.testedScore) ? data.testedScore : null,
    sharedAt: typeof data?.sharedAt === 'number' && Number.isFinite(data.sharedAt) ? data.sharedAt : 0
  };
}

export function createUniverseStormGalleryRouter({
  getDb = getFirestore,
  isEnabled = defaultIsStormGalleryEnabled,
  rateLimiter = createRateLimiter({ maxEntries: 2000 }),
  now = () => Date.now()
} = {}) {
  const router = Router();

  function sendDisabled(req, res) {
    setUniverseHeaders(req, res);
    return res.status(404).json({
      ok: false,
      code: 'NOT_ENABLED',
      message: 'The class storm gallery is not switched on for this server.'
    });
  }

  function guardBase(req, res) {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to access the class storm gallery.');
      return null;
    }
    if (!isEnabled(req, caller)) {
      sendDisabled(req, res);
      return null;
    }
    if (!LEARNER_ROLES.includes(caller.role)) {
      sendUniverseError(req, res, 403, 'FORBIDDEN', 'Only learners may access the class storm gallery.');
      return null;
    }
    return caller;
  }

  /**
   * GET /api/universe/storm-gallery?site=<sea|plain>
   * Lists up to 60 newest gallery entries across the caller's verified classes for that site,
   * deduplicated by authorId (newest sharedAt wins) and including the caller's own entry.
   */
  router.get('/', async (req, res) => {
    const caller = guardBase(req, res);
    if (!caller) return undefined;

    const site = typeof req.query?.site === 'string' ? req.query.site.trim() : '';
    if (!GALLERY_SITE_SET.has(site)) {
      return sendUniverseError(req, res, 400, 'INVALID_SITE', 'Query parameter `site` must be "sea" or "plain".', {
        field: 'site'
      });
    }

    const callerClassIds = extractCallerClassIds(caller);
    if (callerClassIds.length === 0) {
      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true, entries: [] });
    }

    try {
      const db = getDb();
      const seasonStartMs = getSeason2StartMs(now());
      const col = stormGalleryCol(db, caller.orgId);

      const snapshots = await Promise.all(
        callerClassIds.map((classId) => {
          let q = col
            .where('classId', '==', classId)
            .where('site', '==', site);
          if (seasonStartMs !== null) {
            q = q.where('sharedAt', '>=', seasonStartMs);
          }
          return q
            .orderBy('sharedAt', 'desc')
            .limit(MAX_GALLERY_ENTRIES)
            .get();
        })
      );

      // Deduplicate by authorId across multiple classes, keeping the newest sharedAt.
      const byAuthor = new Map();
      for (let i = 0; i < snapshots.length; i += 1) {
        const classId = callerClassIds[i];
        const cDoc = caller.classDocsById instanceof Map ? caller.classDocsById.get(classId) : null;
        const rosterSet = Array.isArray(cDoc?.learnerIds) ? new Set(cDoc.learnerIds) : null;

        snapshots[i].forEach((doc) => {
          const data = doc.data();
          if (!data || typeof data.authorId !== 'string' || !data.authorId) return;
          if (seasonStartMs !== null && isBeforeSeason2Start(data.sharedAt, seasonStartMs)) return;
          if (rosterSet && data.authorId !== caller.uid && !rosterSet.has(data.authorId)) return;
          const entry = toPublicEntry(data);
          const existing = byAuthor.get(entry.authorId);
          if (!existing || entry.sharedAt > existing.sharedAt) {
            byAuthor.set(entry.authorId, entry);
          }
        });
      }

      const entries = Array.from(byAuthor.values())
        .sort((a, b) => b.sharedAt - a.sharedAt)
        .slice(0, MAX_GALLERY_ENTRIES);

      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true, entries });
    } catch (err) {
      console.error('[Universe Storm Gallery GET Error]:', {
        orgId: caller.orgId,
        site,
        code: err?.code || 'UNKNOWN',
        message: err?.message || 'Failed to read storm gallery entries'
      });
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load class gallery.');
    }
  });

  /**
   * POST /api/universe/storm-gallery
   * Body: { contractVersion, entry: Draft }
   * Validates strictly, writes one doc per verified class of the caller ({classId}_{site}_{uid}),
   * stamps server identity and sharedAt, and returns { ok: true, entry }.
   */
  router.post('/', async (req, res) => {
    const caller = guardBase(req, res);
    if (!caller) return undefined;

    // 16 KB body size check (prefer exact rawBodyBytes from express.json verify hook)
    let bodyBytes = typeof req.rawBodyBytes === 'number' ? req.rawBodyBytes : null;
    if (bodyBytes === null) {
      try {
        bodyBytes = Buffer.byteLength(JSON.stringify(req.body || {}), 'utf8');
      } catch {
        return sendUniverseError(req, res, 400, 'INVALID_ENTRY', 'Invalid JSON body.');
      }
    }
    if (bodyBytes > MAX_GALLERY_BODY_BYTES) {
      return sendUniverseError(req, res, 413, 'PAYLOAD_TOO_LARGE', 'Storm gallery request exceeds the 16 KB limit.');
    }

    const callerClassIds = extractCallerClassIds(caller);
    if (callerClassIds.length === 0) {
      return sendUniverseError(req, res, 403, 'NO_CLASS', 'You must belong to a verified class to share a layout.');
    }

    const validated = validateGalleryDraft(req.body?.entry);
    if (!validated.ok) {
      return sendUniverseError(req, res, 400, 'INVALID_ENTRY', validated.message, { field: validated.field });
    }

    // Rate limit: 10 shares per learner per hour
    const rateKey = `storm-gallery:${caller.orgId}:${caller.uid}`;
    if (!rateLimiter.check(rateKey, RATE_LIMIT_MAX_SHARES, RATE_LIMIT_WINDOW_MS)) {
      return sendUniverseError(req, res, 429, 'RATE_LIMITED', 'You have shared too many layouts this hour. Try again later.', {
        retryAfter: 3600
      });
    }

    const nowMs = now();
    const authorName = formatCoopStewardName(caller.displayName || caller.stewardLabel || '', 'Classmate');
    const entry = {
      id: publicEntryId(validated.draft.site, caller.uid),
      authorId: caller.uid,
      authorName,
      ...validated.draft,
      sharedAt: nowMs
    };

    try {
      const db = getDb();
      const seasonStartMs = getSeason2StartMs(nowMs);
      const col = stormGalleryCol(db, caller.orgId);

      if (seasonStartMs !== null && typeof db?.runTransaction === 'function') {
        await db.runTransaction(async (transaction) => {
          const pairs = callerClassIds.map((classId) => {
            const docId = galleryDocId(classId, validated.draft.site, caller.uid);
            return {
              classId,
              docId,
              docRef: col.doc(docId),
              archiveRef: playgroundArchiveDocRef(db, caller.orgId, `gallery_${docId}_s1`)
            };
          });
          const snaps = await Promise.all(
            pairs.flatMap((p) => [transaction.get(p.docRef), transaction.get(p.archiveRef)])
          );
          for (let i = 0; i < pairs.length; i += 1) {
            const p = pairs[i];
            const existingSnap = snaps[i * 2];
            const archiveSnap = snaps[i * 2 + 1];
            if (existingSnap.exists && isBeforeSeason2Start(existingSnap.data()?.sharedAt, seasonStartMs)) {
              archiveFixedIdDocInTransaction(transaction, {
                archiveRef: p.archiveRef,
                archiveSnap,
                existingData: existingSnap.data(),
                kind: 'stormGallery',
                sourceId: p.docId,
                nowMs
              });
            }
            transaction.set(p.docRef, {
              ...entry,
              classId: p.classId,
              orgId: caller.orgId
            });
          }
        });
      } else {
        const batch = db.batch();
        for (const classId of callerClassIds) {
          const docRef = col.doc(galleryDocId(classId, validated.draft.site, caller.uid));
          batch.set(docRef, {
            ...entry,
            classId,
            orgId: caller.orgId
          });
        }
        await batch.commit();
      }

      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true, entry });
    } catch (err) {
      console.error('[Universe Storm Gallery POST Error]:', {
        orgId: caller.orgId,
        site: validated.draft.site,
        classCount: callerClassIds.length,
        code: err?.code || 'UNKNOWN',
        message: err?.message || 'Failed to store storm gallery entry'
      });
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not share layout.');
    }
  });

  /**
   * DELETE /api/universe/storm-gallery/mine?site=<sea|plain>
   * Removes the caller's entry for that site across all of their verified classes.
   * When Season 2 is active, pre-Season-2 entries are preserved (never deleted).
   * Succeeds cleanly ({ ok: true }) even if no entry existed.
   */
  router.delete('/mine', async (req, res) => {
    const caller = guardBase(req, res);
    if (!caller) return undefined;

    const site = typeof req.query?.site === 'string' ? req.query.site.trim() : '';
    if (!GALLERY_SITE_SET.has(site)) {
      return sendUniverseError(req, res, 400, 'INVALID_SITE', 'Query parameter `site` must be "sea" or "plain".', {
        field: 'site'
      });
    }

    const callerClassIds = extractCallerClassIds(caller);
    if (callerClassIds.length === 0) {
      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true });
    }

    try {
      const db = getDb();
      const seasonStartMs = getSeason2StartMs(now());
      const col = stormGalleryCol(db, caller.orgId);
      const docRefs = callerClassIds.map((classId) => col.doc(galleryDocId(classId, site, caller.uid)));

      let refsToDelete = docRefs;
      if (seasonStartMs !== null) {
        const snaps = await Promise.all(docRefs.map((ref) => ref.get()));
        refsToDelete = [];
        for (let i = 0; i < snaps.length; i += 1) {
          if (!snaps[i].exists) continue;
          if (isBeforeSeason2Start(snaps[i].data()?.sharedAt, seasonStartMs)) continue;
          refsToDelete.push(docRefs[i]);
        }
      }

      if (refsToDelete.length > 0) {
        const batch = db.batch();
        for (const ref of refsToDelete) {
          batch.delete(ref);
        }
        await batch.commit();
      }

      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[Universe Storm Gallery DELETE Error]:', {
        orgId: caller.orgId,
        site,
        code: err?.code || 'UNKNOWN',
        message: err?.message || 'Failed to delete storm gallery entry'
      });
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not remove layout.');
    }
  });

  return router;
}
