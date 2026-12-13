/**
 * My Universe Live Crew Event Relay Router
 * Mounted at /api/universe/crew behind universeTransportGuard + requireUniverseAuth.
 *
 * Stores and forwards small validated events between verified classmates in the same org.
 * Performs no game logic. Feature-flagged off by default (UNIVERSE_CREW_RELAY=on, or
 * per-class allow-list UNIVERSE_CREW_RELAY_CLASSES=<classId,...>).
 */

import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { FieldPath, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { createRateLimiter } from '../lib/ai-resilience.js';
import { sendUniverseError, setUniverseHeaders } from '../lib/universe/http.js';
import { isSafeId } from '../lib/universe/missions.js';
import {
  CREW_MISSION_ID_SET,
  CREW_ROLE_ID_SET,
  formatCoopStewardName,
  resolveVerifiedClassmateUids,
  resolveVerifiedClassmatesForClass
} from '../lib/universe/crewCommon.js';

export const CREW_EVENT_TYPES = Object.freeze([
  'presence',
  'invite',
  'invite-reply',
  'invite-cancel',
  'crew',
  'answers',
  'result',
  'leave',
  'story-ready',
  'story-vote'
]);
const CREW_EVENT_TYPE_SET = new Set(CREW_EVENT_TYPES);

const PRESENCE_STATUS_SET = new Set(['available', 'busy', 'offline']);
const SINGLE_RECIPIENT_TYPES = new Set(['story-ready', 'story-vote']);

const MAX_CREW_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_STORY_STATE_BYTES = 2 * 1024; // 2 KB
const MAX_POLL_EVENTS = 100;
const EVENT_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
const EVENT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_INVITE_HORIZON_MS = 120 * 1000; // 120 seconds
const RATE_LIMIT_MAX_POSTS = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_SHORT_ID_LENGTH = 64;
const MAX_ANSWER_KEYS = 12;
const MAX_ANSWER_VALUE_LENGTH = 32;

let eventSeq = 0;

function nextEventId(nowMs) {
  eventSeq = (eventSeq + 1) % 1_679_616; // 36^4
  const tsPart = Math.max(0, Math.floor(nowMs)).toString(36).padStart(9, '0');
  const seqPart = eventSeq.toString(36).padStart(4, '0');
  const randPart = randomBytes(3).toString('hex');
  return `ev_${tsPart}_${seqPart}_${randPart}`;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSafeShortId(value) {
  return isSafeId(value) && value.length <= MAX_SHORT_ID_LENGTH;
}

export function isGlobalCrewRelayEnabled(raw = process.env.UNIVERSE_CREW_RELAY) {
  const norm = String(raw || '').trim().toLowerCase();
  return norm === 'on' || norm === 'true' || norm === '1';
}

export function parseCrewRelayAllowedClasses(raw = process.env.UNIVERSE_CREW_RELAY_CLASSES) {
  const allowed = new Set();
  if (typeof raw !== 'string' || !raw.trim()) return allowed;
  for (const part of raw.split(',')) {
    const cid = part.trim();
    if (isSafeId(cid)) allowed.add(cid);
  }
  return allowed;
}

export function defaultIsCrewRelayEnabled(_req, caller) {
  if (isGlobalCrewRelayEnabled()) return true;
  const allowedClasses = parseCrewRelayAllowedClasses();
  if (allowedClasses.size === 0) return false;
  const verifiedClassIds = extractCallerClassIds(caller);
  return verifiedClassIds.some((cid) => allowedClasses.has(cid));
}

function crewEventsCol(db, orgId) {
  return db.collection('orgs').doc(orgId).collection('universeCrewEvents');
}

export function encodeCrewCursor(ts, id = '') {
  const seconds = typeof ts?.seconds === 'number' ? ts.seconds : Math.floor(Number(ts || 0) / 1000);
  const nanoseconds = typeof ts?.nanoseconds === 'number' ? ts.nanoseconds : (Math.floor(Number(ts || 0)) % 1000) * 1_000_000;
  const raw = `${seconds}.${nanoseconds}:${id}`;
  return Buffer.from(raw, 'utf8').toString('base64url');
}

export function decodeCrewCursor(cursor) {
  if (typeof cursor !== 'string' || !cursor.trim() || cursor.length > 300) return null;
  try {
    const decoded = Buffer.from(cursor.trim(), 'base64url').toString('utf8');
    const sepIdx = decoded.indexOf(':');
    if (sepIdx <= 0) return null;
    const tsPart = decoded.slice(0, sepIdx);
    const id = decoded.slice(sepIdx + 1);
    const dotIdx = tsPart.indexOf('.');
    if (dotIdx <= 0) return null;
    const seconds = Number(tsPart.slice(0, dotIdx));
    const nanoseconds = Number(tsPart.slice(dotIdx + 1));
    if (!Number.isInteger(seconds) || seconds < 0) return null;
    if (!Number.isInteger(nanoseconds) || nanoseconds < 0 || nanoseconds >= 1_000_000_000) return null;
    if (id !== '' && !isSafeId(id)) return null;
    return { ts: new Timestamp(seconds, nanoseconds), id };
  } catch {
    return null;
  }
}

function compareTimestamp(a, b) {
  if (a.seconds !== b.seconds) return a.seconds - b.seconds;
  return a.nanoseconds - b.nanoseconds;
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

function resolveRelayClassIdsForCaller(caller, usingDefaultFlag) {
  const callerClassIds = extractCallerClassIds(caller);
  if (usingDefaultFlag && !isGlobalCrewRelayEnabled()) {
    const allowedClasses = parseCrewRelayAllowedClasses();
    if (allowedClasses.size > 0) {
      return callerClassIds.filter((cid) => allowedClasses.has(cid));
    }
  }
  return callerClassIds;
}

function resolveVerifiedClassmatesForClasses(caller, classIds) {
  if (!(caller?.classDocsById instanceof Map)) return [];
  const peers = new Set();
  for (const classId of classIds) {
    for (const lid of resolveVerifiedClassmatesForClass(caller, classId)) {
      peers.add(lid);
      if (peers.size >= 40) return Array.from(peers);
    }
  }
  return Array.from(peers);
}

function validateAndSanitizePayload(event, nowMs) {
  switch (event.type) {
    case 'presence': {
      const status = typeof event.status === 'string' ? event.status.trim().slice(0, 64) : '';
      if (!PRESENCE_STATUS_SET.has(status)) {
        return { ok: false, field: 'event.status', message: 'presence status must be available, busy, or offline.' };
      }
      return { ok: true, payload: { status } };
    }

    case 'invite': {
      const inviteId = typeof event.inviteId === 'string' ? event.inviteId.trim() : '';
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      const missionId = typeof event.missionId === 'string' ? event.missionId.trim() : '';
      const galaxyId = typeof event.galaxyId === 'string' ? event.galaxyId.trim() : '';
      const roleId = typeof event.roleId === 'string' ? event.roleId.trim() : '';
      const expiresAt = event.expiresAt;

      if (!isSafeShortId(inviteId)) {
        return { ok: false, field: 'event.inviteId', message: 'Valid inviteId is required.' };
      }
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (!CREW_MISSION_ID_SET.has(missionId)) {
        return { ok: false, field: 'event.missionId', message: 'Unknown crew missionId.' };
      }
      if (!isSafeShortId(galaxyId)) {
        return { ok: false, field: 'event.galaxyId', message: 'Valid galaxyId is required.' };
      }
      if (!CREW_ROLE_ID_SET.has(roleId)) {
        return { ok: false, field: 'event.roleId', message: 'Unknown crew roleId.' };
      }
      if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || expiresAt <= 0 || expiresAt > nowMs + MAX_INVITE_HORIZON_MS) {
        return { ok: false, field: 'event.expiresAt', message: 'expiresAt must be a number within 120 seconds of server time.' };
      }
      return { ok: true, payload: { inviteId, crewId, missionId, galaxyId, roleId, expiresAt } };
    }

    case 'invite-reply': {
      const inviteId = typeof event.inviteId === 'string' ? event.inviteId.trim() : '';
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      if (!isSafeShortId(inviteId)) {
        return { ok: false, field: 'event.inviteId', message: 'Valid inviteId is required.' };
      }
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (typeof event.accept !== 'boolean') {
        return { ok: false, field: 'event.accept', message: 'accept must be a boolean.' };
      }
      return { ok: true, payload: { inviteId, crewId, accept: event.accept } };
    }

    case 'invite-cancel': {
      const inviteId = typeof event.inviteId === 'string' ? event.inviteId.trim() : '';
      if (!isSafeShortId(inviteId)) {
        return { ok: false, field: 'event.inviteId', message: 'Valid inviteId is required.' };
      }
      const payload = { inviteId };
      if (event.crewId !== undefined && event.crewId !== null) {
        const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
        if (!isSafeShortId(crewId)) {
          return { ok: false, field: 'event.crewId', message: 'crewId must be a valid id when provided.' };
        }
        payload.crewId = crewId;
      }
      return { ok: true, payload };
    }

    case 'crew': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (!isPlainObject(event.session)) {
        return { ok: false, field: 'event.session', message: 'session must be an object.' };
      }
      if (event.session.storyState !== undefined && event.session.storyState !== null) {
        if (!isPlainObject(event.session.storyState)) {
          return { ok: false, field: 'event.session.storyState', message: 'session.storyState must be an object.' };
        }
        const storyStateBytes = Buffer.byteLength(JSON.stringify(event.session.storyState), 'utf8');
        if (storyStateBytes > MAX_STORY_STATE_BYTES) {
          return { ok: false, field: 'event.session.storyState', message: 'session.storyState exceeds the 2 KB limit.' };
        }
      }
      return { ok: true, payload: { crewId, session: event.session } };
    }

    case 'answers': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      const payload = { crewId };
      if (event.roleId !== undefined && event.roleId !== null) {
        const roleId = typeof event.roleId === 'string' ? event.roleId.trim() : '';
        if (!CREW_ROLE_ID_SET.has(roleId)) {
          return { ok: false, field: 'event.roleId', message: 'Unknown crew roleId.' };
        }
        payload.roleId = roleId;
      }
      if (!isPlainObject(event.answers)) {
        return { ok: false, field: 'event.answers', message: 'answers must be an object.' };
      }
      const entries = Object.entries(event.answers);
      if (entries.length > MAX_ANSWER_KEYS) {
        return { ok: false, field: 'event.answers', message: `answers may contain at most ${MAX_ANSWER_KEYS} entries.` };
      }
      const cleanAnswers = {};
      for (const [k, v] of entries) {
        const key = typeof k === 'string' ? k.trim() : '';
        if (!isSafeShortId(key)) {
          return { ok: false, field: 'event.answers', message: 'Answer keys must be valid task ids.' };
        }
        if (typeof v === 'string') {
          const trimmed = v.trim();
          if (trimmed.length > MAX_ANSWER_VALUE_LENGTH) {
            return { ok: false, field: 'event.answers', message: `Answer values must be at most ${MAX_ANSWER_VALUE_LENGTH} characters.` };
          }
          cleanAnswers[key] = trimmed;
        } else if (typeof v === 'number' && Number.isFinite(v)) {
          const asStr = String(v);
          if (asStr.length > MAX_ANSWER_VALUE_LENGTH) {
            return { ok: false, field: 'event.answers', message: `Answer values must be at most ${MAX_ANSWER_VALUE_LENGTH} characters.` };
          }
          cleanAnswers[key] = asStr;
        } else {
          return { ok: false, field: 'event.answers', message: 'Answer values must be strings.' };
        }
      }
      payload.answers = cleanAnswers;
      return { ok: true, payload };
    }

    case 'result': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (!isPlainObject(event.result)) {
        return { ok: false, field: 'event.result', message: 'result must be an object.' };
      }
      return { ok: true, payload: { crewId, result: event.result } };
    }

    case 'leave': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      return { ok: true, payload: { crewId } };
    }

    case 'story-ready': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      const storyId = typeof event.storyId === 'string' ? event.storyId.trim() : '';
      const sceneId = typeof event.sceneId === 'string' ? event.sceneId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (!isSafeShortId(storyId)) {
        return { ok: false, field: 'event.storyId', message: 'Valid storyId is required.' };
      }
      if (!isSafeShortId(sceneId)) {
        return { ok: false, field: 'event.sceneId', message: 'Valid sceneId is required.' };
      }
      return { ok: true, payload: { crewId, storyId, sceneId } };
    }

    case 'story-vote': {
      const crewId = typeof event.crewId === 'string' ? event.crewId.trim() : '';
      const storyId = typeof event.storyId === 'string' ? event.storyId.trim() : '';
      const decisionId = typeof event.decisionId === 'string' ? event.decisionId.trim() : '';
      const optionId = typeof event.optionId === 'string' ? event.optionId.trim() : '';
      if (!isSafeShortId(crewId)) {
        return { ok: false, field: 'event.crewId', message: 'Valid crewId is required.' };
      }
      if (!isSafeShortId(storyId)) {
        return { ok: false, field: 'event.storyId', message: 'Valid storyId is required.' };
      }
      if (!isSafeShortId(decisionId)) {
        return { ok: false, field: 'event.decisionId', message: 'Valid decisionId is required.' };
      }
      if (!isSafeShortId(optionId)) {
        return { ok: false, field: 'event.optionId', message: 'Valid optionId is required.' };
      }
      return { ok: true, payload: { crewId, storyId, decisionId, optionId } };
    }

    default:
      return { ok: false, field: 'event.type', message: 'Unsupported event type.' };
  }
}

export function createUniverseCrewRouter({
  getDb = getFirestore,
  isEnabled = defaultIsCrewRelayEnabled,
  rateLimiter = createRateLimiter({ maxEntries: 2000 }),
  now = () => Date.now()
} = {}) {
  const router = Router();

  function sendDisabled(req, res) {
    setUniverseHeaders(req, res);
    return res.status(404).json({
      ok: false,
      code: 'NOT_ENABLED',
      message: 'Live crews are not switched on for this server.'
    });
  }

  /**
   * GET /api/universe/crew/events?since=<cursor>
   * Returns events from the last 2 minutes addressed to the caller (or class broadcasts
   * fanned out to the caller's uid), oldest first, up to 100 events, excluding caller's own.
   */
  router.get('/events', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to access live crews.');
    }
    if (!isEnabled(req, caller)) {
      return sendDisabled(req, res);
    }

    try {
      const db = getDb();
      const col = crewEventsCol(db, caller.orgId);
      const nowMs = now();
      const minTs = Timestamp.fromMillis(nowMs - EVENT_WINDOW_MS);
      const parsedCursor = decodeCrewCursor(typeof req.query?.since === 'string' ? req.query.since : null);
      const useCursor = Boolean(parsedCursor && compareTimestamp(parsedCursor.ts, minTs) >= 0);

      let q = col.where('toUids', 'array-contains', caller.uid);
      if (useCursor && parsedCursor.id) {
        q = q
          .where('at', '>=', minTs)
          .orderBy('at', 'asc')
          .orderBy(FieldPath.documentId(), 'asc')
          .startAfter(parsedCursor.ts, col.doc(parsedCursor.id))
          .limit(MAX_POLL_EVENTS);
      } else if (useCursor) {
        q = q
          .where('at', '>=', parsedCursor.ts)
          .orderBy('at', 'asc')
          .orderBy(FieldPath.documentId(), 'asc')
          .limit(MAX_POLL_EVENTS);
      } else {
        q = q
          .where('at', '>=', minTs)
          .orderBy('at', 'asc')
          .orderBy(FieldPath.documentId(), 'asc')
          .limit(MAX_POLL_EVENTS);
      }

      const snap = await q.get();
      const events = [];
      let lastDoc = null;

      snap.forEach((doc) => {
        const data = doc.data() || {};
        lastDoc = { id: doc.id, at: data.at };
        if (data.from?.id === caller.uid) return;
        const atMs = typeof data.at?.toMillis === 'function' ? data.at.toMillis() : Number(data.at) || nowMs;
        const payload = isPlainObject(data.payload) ? data.payload : {};
        events.push({
          id: doc.id,
          type: data.type,
          from: {
            id: data.from?.id || '',
            name: data.from?.name || 'Classmate'
          },
          ...(data.type !== 'presence' && Array.isArray(data.toUids) ? { to: data.toUids } : {}),
          at: atMs,
          ...payload
        });
      });

      let cursor;
      if (lastDoc && lastDoc.at) {
        cursor = encodeCrewCursor(lastDoc.at, lastDoc.id);
      } else if (useCursor) {
        cursor = req.query.since;
      } else {
        cursor = encodeCrewCursor(Timestamp.fromMillis(nowMs), '');
      }

      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true, events, cursor });
    } catch (err) {
      console.error('[Universe Crew GET Error]:', {
        orgId: caller.orgId,
        code: err?.code || 'UNKNOWN',
        message: err?.message || 'Failed to read crew events'
      });
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not load crew events.');
    }
  });

  /**
   * POST /api/universe/crew/events
   * Validates, sanitizes, stamps server `from`/`at`/`expireAt`, and stores a relay event.
   */
  router.post('/events', async (req, res) => {
    const caller = req.universeCaller;
    if (!caller?.uid || !caller?.orgId) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign in to post crew events.');
    }
    if (!isEnabled(req, caller)) {
      return sendDisabled(req, res);
    }

    // 16 KB body size check (prefer exact rawBodyBytes from express.json verify hook)
    let bodyBytes = typeof req.rawBodyBytes === 'number' ? req.rawBodyBytes : null;
    if (bodyBytes === null) {
      try {
        bodyBytes = Buffer.byteLength(JSON.stringify(req.body || {}), 'utf8');
      } catch {
        return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Invalid JSON body.');
      }
    }
    if (bodyBytes > MAX_CREW_BODY_BYTES) {
      return sendUniverseError(req, res, 413, 'PAYLOAD_TOO_LARGE', 'Crew event request exceeds the 16 KB limit.');
    }

    // Rate limit: 30 posts per minute per caller (presence included)
    const rateKey = `crew:${caller.orgId}:${caller.uid}`;
    if (!rateLimiter.check(rateKey, RATE_LIMIT_MAX_POSTS, RATE_LIMIT_WINDOW_MS)) {
      return sendUniverseError(req, res, 429, 'RATE_LIMITED', 'Too many crew events posted. Slow down and try again.', {
        retryAfter: 60
      });
    }

    const event = req.body?.event;
    if (!isPlainObject(event) || typeof event.type !== 'string' || !CREW_EVENT_TYPE_SET.has(event.type)) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Valid event.type is required.', { field: 'event.type' });
    }

    // Validate `to` recipient list
    let toUids = [];
    if (event.type === 'presence') {
      if (event.to !== undefined && event.to !== null) {
        return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Presence broadcasts must not include a `to` field.', {
          field: 'event.to'
        });
      }
    } else {
      if (event.to === undefined || event.to === null) {
        return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', `Event type "${event.type}" requires a recipient list in \`to\`.`, {
          field: 'event.to'
        });
      }
      if (typeof event.to === 'string') {
        if (!isSafeId(event.to)) {
          return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', 'Recipient uid must be a valid id.', { field: 'event.to' });
        }
        toUids = [event.to];
      } else if (Array.isArray(event.to)) {
        if (event.to.length < 1 || event.to.length > 6 || !event.to.every(isSafeId)) {
          return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', '`to` must be an array of 1 to 6 valid uids.', {
            field: 'event.to'
          });
        }
        toUids = Array.from(new Set(event.to));
      } else {
        return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', '`to` must be a valid uid or array of 1 to 6 valid uids.', {
          field: 'event.to'
        });
      }

      if (SINGLE_RECIPIENT_TYPES.has(event.type) && toUids.length !== 1) {
        return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', `Event type "${event.type}" must address exactly one classmate.`, {
          field: 'event.to'
        });
      }
    }

    const usingDefaultFlag = isEnabled === defaultIsCrewRelayEnabled;
    const allCallerClassIds = extractCallerClassIds(caller);
    const activeClassIds = resolveRelayClassIdsForCaller(caller, usingDefaultFlag);

    if (event.type !== 'presence') {
      const verifiedClassmates = new Set(
        activeClassIds.length === allCallerClassIds.length
          ? resolveVerifiedClassmateUids(caller)
          : resolveVerifiedClassmatesForClasses(caller, activeClassIds)
      );
      if (toUids.some((uid) => !verifiedClassmates.has(uid))) {
        return sendUniverseError(req, res, 403, 'FORBIDDEN', 'Crew events may only be sent to verified classmates in your class.', {
          field: 'event.to'
        });
      }
    }

    const nowMs = now();
    const validated = validateAndSanitizePayload(event, nowMs);
    if (!validated.ok) {
      return sendUniverseError(req, res, 400, 'VALIDATION_ERROR', validated.message, { field: validated.field });
    }

    // Server-authoritative sender identity and timestamps (never trust client `from` or `at`)
    const senderName = formatCoopStewardName(caller.displayName || caller.stewardLabel || '', 'Classmate');
    const from = { id: caller.uid, name: senderName };
    const at = Timestamp.fromMillis(nowMs);
    const expireAt = Timestamp.fromMillis(nowMs + EVENT_TTL_MS);

    try {
      const db = getDb();
      const col = crewEventsCol(db, caller.orgId);

      if (event.type === 'presence') {
        if (activeClassIds.length === 0) {
          setUniverseHeaders(req, res);
          return res.status(200).json({ ok: true, id: `presence_${caller.uid}` });
        }
        const writes = activeClassIds.map((classId) => {
          const docId = `presence_${caller.uid}_${classId}`;
          const classRecipients = resolveVerifiedClassmatesForClass(caller, classId);
          return col.doc(docId).set({
            type: 'presence',
            from,
            toUids: classRecipients,
            classIds: [classId],
            payload: validated.payload,
            at,
            expireAt
          }).then(() => docId);
        });
        const ids = await Promise.all(writes);
        setUniverseHeaders(req, res);
        return res.status(200).json({ ok: true, id: ids[0] });
      }

      const eventId = nextEventId(nowMs);
      await col.doc(eventId).set({
        type: event.type,
        from,
        toUids,
        classIds: activeClassIds,
        payload: validated.payload,
        at,
        expireAt
      });

      setUniverseHeaders(req, res);
      return res.status(200).json({ ok: true, id: eventId });
    } catch (err) {
      console.error('[Universe Crew POST Error]:', {
        orgId: caller.orgId,
        type: event.type,
        recipientCount: toUids.length,
        code: err?.code || 'UNKNOWN',
        message: err?.message || 'Failed to store crew event'
      });
      return sendUniverseError(req, res, 503, 'SERVICE_UNAVAILABLE', 'Could not store crew event.');
    }
  });

  return router;
}
