/**
 * Emulator-backed tests for My Universe Live Crew Event Relay,
 * Playground crew/build/maths persistence, and Fourth Galaxy (Helix Rift).
 *
 * Runs strictly against the local Firestore emulator (FIRESTORE_EMULATOR_HOST)
 * with synthetic fixtures on a demo-* project. Never touches production.
 */

import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import express from 'express';
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { API_CONTRACT_VERSION } from '../shared/universe/index.js';
import { createRateLimiter } from '../server/lib/ai-resilience.js';
import { sendUniverseError, universeTransportGuard } from '../server/lib/universe/http.js';
import { createUniverseCrewRouter, encodeCrewCursor } from '../server/routes/universeCrew.js';
import { createUniversePlaygroundRouter, sanitizePlaygroundState } from '../server/routes/universePlayground.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

// Safety guard: refuse to run without verified local Firestore emulator and demo-* project.
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || '';
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'demo-hearisland-rules';

if (!/^(127\.0\.0\.1|localhost):\d+$/.test(FIRESTORE_HOST)) {
  throw new Error(
    `Safety guard: FIRESTORE_EMULATOR_HOST must point to localhost/127.0.0.1, got '${FIRESTORE_HOST}'. Run via npm test or firebase emulators:exec.`
  );
}
if (!/^demo-[a-z0-9-]+$/.test(PROJECT_ID)) {
  throw new Error(`Safety guard: projectId must start with 'demo-', got '${PROJECT_ID}'.`);
}
if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error('Safety guard: GOOGLE_APPLICATION_CREDENTIALS must not be set during emulator tests.');
}

const ORG_ID = 'org-crew-relay-test';
const CLASS_1 = 'class_crew_1';
const CLASS_2 = 'class_crew_2';
const CLASS_3 = 'class_crew_3';

const SYNTHETIC_LEARNERS = {
  learner_a: { uid: 'learner_a', displayName: 'Ana Lopez', classIds: [CLASS_1] },
  learner_b: { uid: 'learner_b', displayName: 'Ben Patel', classIds: [CLASS_1] },
  learner_c: { uid: 'learner_c', displayName: 'Chloe Kim', classIds: [CLASS_1] },
  learner_d: { uid: 'learner_d', displayName: 'Devon Cruz', classIds: [CLASS_2] },
  learner_e: { uid: 'learner_e', displayName: 'Eli Sato', classIds: [CLASS_2, CLASS_3] },
  learner_f: { uid: 'learner_f', displayName: 'Farah Noor', classIds: [CLASS_3] }
};

describe('My Universe Crew Relay Backend (Firestore Emulator)', () => {
  let adminApp;
  let db;
  let server;
  let baseUrl;
  let rateLimiter;
  let clockMs;
  const origFlag = process.env.UNIVERSE_CREW_RELAY;
  const origClassesFlag = process.env.UNIVERSE_CREW_RELAY_CLASSES;

  async function clearOrgCollections() {
    const colNames = ['universeCrewEvents', 'universePlayground', 'universeWorlds'];
    for (const colName of colNames) {
      const snap = await db.collection('orgs').doc(ORG_ID).collection(colName).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }
  }

  async function api(method, path, { learner = null, body, rawBody, query, extraHeaders } = {}) {
    let url = `${baseUrl}${path}`;
    if (query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null) params.set(k, String(v));
      }
      const qs = params.toString();
      if (qs) url += `?${qs}`;
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Universe-Contract-Version': API_CONTRACT_VERSION,
      ...(extraHeaders || {})
    };
    if (learner) {
      headers.Authorization = `Bearer synthetic:${learner}`;
    }

    const fetchOpts = { method, headers };
    if (typeof rawBody === 'string') {
      fetchOpts.body = rawBody;
    } else if (body !== undefined) {
      fetchOpts.body = JSON.stringify(body);
    }

    const res = await fetch(url, fetchOpts);
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    const resHeaders = {};
    res.headers.forEach((val, key) => {
      resHeaders[key.toLowerCase()] = val;
    });
    return { status: res.status, body: json, headers: resHeaders };
  }

  function postEvent(learner, event) {
    return api('POST', '/api/universe/crew/events', {
      learner,
      body: { contractVersion: API_CONTRACT_VERSION, event }
    });
  }

  function getEvents(learner, since) {
    return api('GET', '/api/universe/crew/events', {
      learner,
      query: since ? { since } : undefined
    });
  }

  beforeAll(async () => {
    const appName = 'universe-crew-relay-test';
    const existing = getApps().find((a) => a.name === appName);
    adminApp = existing || initializeApp({ projectId: PROJECT_ID }, appName);
    db = getFirestore(adminApp);

    // Seed synthetic classes in Firestore emulator
    await Promise.all([
      db.collection('classes').doc(CLASS_1).set({
        classId: CLASS_1,
        orgId: ORG_ID,
        name: 'Crew Class 1',
        coachIds: ['coach_1'],
        learnerIds: ['learner_a', 'learner_b', 'learner_c']
      }),
      db.collection('classes').doc(CLASS_2).set({
        classId: CLASS_2,
        orgId: ORG_ID,
        name: 'Crew Class 2',
        coachIds: ['coach_2'],
        learnerIds: ['learner_d', 'learner_e']
      }),
      db.collection('classes').doc(CLASS_3).set({
        classId: CLASS_3,
        orgId: ORG_ID,
        name: 'Crew Class 3',
        coachIds: ['coach_3'],
        learnerIds: ['learner_e', 'learner_f']
      })
    ]);

    rateLimiter = createRateLimiter({ maxEntries: 500 });
    clockMs = Date.now();

    const app = express();
    app.use(express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        req.rawBodyBytes = buf.byteLength;
      }
    }));

    // Universe transport guard + synthetic emulator auth resolving real Firestore class docs
    app.use('/api/universe', universeTransportGuard);
    app.use('/api/universe', async (req, res, next) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer synthetic:') ? authHeader.slice('Bearer synthetic:'.length).trim() : null;
      const profile = token ? SYNTHETIC_LEARNERS[token] : null;
      if (!profile) {
        return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
      }
      const classDocsById = new Map();
      for (const cid of profile.classIds) {
        const snap = await db.collection('classes').doc(cid).get();
        if (snap.exists) classDocsById.set(cid, snap.data());
      }
      req.universeCaller = {
        uid: profile.uid,
        role: 'student',
        orgId: ORG_ID,
        displayName: profile.displayName,
        classIds: profile.classIds,
        classDocsById
      };
      return next();
    });

    app.use('/api/universe/crew', createUniverseCrewRouter({
      getDb: () => db,
      rateLimiter,
      now: () => clockMs
    }));
    app.use('/api/universe/playground', createUniversePlaygroundRouter({
      getDb: () => db
    }));

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    if (origFlag === undefined) delete process.env.UNIVERSE_CREW_RELAY;
    else process.env.UNIVERSE_CREW_RELAY = origFlag;
    if (origClassesFlag === undefined) delete process.env.UNIVERSE_CREW_RELAY_CLASSES;
    else process.env.UNIVERSE_CREW_RELAY_CLASSES = origClassesFlag;

    await clearOrgCollections();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (adminApp) {
      await deleteApp(adminApp);
    }
  });

  beforeEach(async () => {
    process.env.UNIVERSE_CREW_RELAY = 'on';
    delete process.env.UNIVERSE_CREW_RELAY_CLASSES;
    rateLimiter.clear();
    clockMs = Date.now();
    await clearOrgCollections();
  });

  it('1. returns 404 NOT_ENABLED on GET and POST when feature flag is off (default)', async () => {
    delete process.env.UNIVERSE_CREW_RELAY;

    const getRes = await getEvents('learner_a');
    expect(getRes.status).toBe(404);
    expect(getRes.body).toMatchObject({ ok: false, code: 'NOT_ENABLED' });

    const postRes = await postEvent('learner_a', { type: 'presence', status: 'available' });
    expect(postRes.status).toBe(404);
    expect(postRes.body).toMatchObject({ ok: false, code: 'NOT_ENABLED' });
  });

  it('2. returns 401 UNAUTHENTICATED without auth on GET and POST', async () => {
    const getRes = await getEvents(null);
    expect(getRes.status).toBe(401);
    expect(getRes.body?.error?.code).toBe('UNAUTHENTICATED');

    const postRes = await postEvent(null, { type: 'presence', status: 'available' });
    expect(postRes.status).toBe(401);
    expect(postRes.body?.error?.code).toBe('UNAUTHENTICATED');
  });

  it('3. presence from A is seen by classmates B and C, not by D (class 2) and not by A', async () => {
    const postRes = await postEvent('learner_a', { type: 'presence', status: 'available' });
    expect(postRes.status).toBe(200);
    expect(postRes.body.ok).toBe(true);

    const [pollA, pollB, pollC, pollD] = await Promise.all([
      getEvents('learner_a'),
      getEvents('learner_b'),
      getEvents('learner_c'),
      getEvents('learner_d')
    ]);

    expect(pollA.status).toBe(200);
    expect(pollA.body.events).toHaveLength(0);

    expect(pollB.status).toBe(200);
    expect(pollB.body.events).toHaveLength(1);
    expect(pollB.body.events[0]).toMatchObject({
      type: 'presence',
      status: 'available',
      from: { id: 'learner_a', name: 'Ana L.' }
    });
    expect(pollB.body.events[0].to).toBeUndefined();

    expect(pollC.status).toBe(200);
    expect(pollC.body.events).toHaveLength(1);
    expect(pollC.body.events[0]).toMatchObject({
      type: 'presence',
      status: 'available',
      from: { id: 'learner_a', name: 'Ana L.' }
    });

    expect(pollD.status).toBe(200);
    expect(pollD.body.events).toHaveLength(0);
  });

  it('4. five presence posts from A collapse into one stored presence document', async () => {
    for (let i = 0; i < 5; i += 1) {
      clockMs += 1000;
      const res = await postEvent('learner_a', { type: 'presence', status: i % 2 === 0 ? 'available' : 'busy' });
      expect(res.status).toBe(200);
    }

    const snap = await db.collection('orgs').doc(ORG_ID).collection('universeCrewEvents').get();
    expect(snap.size).toBe(1);
    const doc = snap.docs[0];
    expect(doc.id).toBe(`presence_learner_a_${CLASS_1}`);
    expect(doc.data().payload).toEqual({ status: 'available' });
  });

  it('5. invite from A to B is seen only by B and server overwrites spoofed `from` with "First L."', async () => {
    const expiresAt = clockMs + 60_000;
    const postRes = await postEvent('learner_a', {
      type: 'invite',
      to: ['learner_b'],
      inviteId: 'inv-101',
      crewId: 'crew-202',
      missionId: 'crew-storm-shelter',
      galaxyId: 'lyra-spiral',
      roleId: 'navigator',
      expiresAt,
      from: { id: 'learner_c', name: 'Spoofed Full Surname spoof@evil.test' }
    });
    expect(postRes.status).toBe(200);

    const [pollA, pollB, pollC, pollD] = await Promise.all([
      getEvents('learner_a'),
      getEvents('learner_b'),
      getEvents('learner_c'),
      getEvents('learner_d')
    ]);

    expect(pollA.body.events).toHaveLength(0);
    expect(pollC.body.events).toHaveLength(0);
    expect(pollD.body.events).toHaveLength(0);

    expect(pollB.body.events).toHaveLength(1);
    expect(pollB.body.events[0]).toMatchObject({
      type: 'invite',
      from: { id: 'learner_a', name: 'Ana L.' },
      to: ['learner_b'],
      inviteId: 'inv-101',
      crewId: 'crew-202',
      missionId: 'crew-storm-shelter',
      galaxyId: 'lyra-spiral',
      roleId: 'navigator',
      expiresAt
    });
  });

  it('6. rejects A -> D (different class) with 403 FORBIDDEN and stores nothing', async () => {
    const postRes = await postEvent('learner_a', {
      type: 'invite',
      to: ['learner_d'],
      inviteId: 'inv-cross',
      crewId: 'crew-cross',
      missionId: 'crew-storm-shelter',
      galaxyId: 'lyra-spiral',
      roleId: 'engineer',
      expiresAt: clockMs + 30_000
    });
    expect(postRes.status).toBe(403);
    expect(postRes.body?.error?.code).toBe('FORBIDDEN');

    const snap = await db.collection('orgs').doc(ORG_ID).collection('universeCrewEvents').get();
    expect(snap.empty).toBe(true);
  });

  it('7. rejects unknown type, bad missionId/roleId, and drops extra payload keys', async () => {
    const badType = await postEvent('learner_a', { type: 'teleport', to: ['learner_b'] });
    expect(badType.status).toBe(400);
    expect(badType.body?.error?.code).toBe('VALIDATION_ERROR');

    const badMission = await postEvent('learner_a', {
      type: 'invite',
      to: ['learner_b'],
      inviteId: 'inv-bad-m',
      crewId: 'crew-1',
      missionId: 'crew-not-real',
      galaxyId: 'lyra-spiral',
      roleId: 'engineer',
      expiresAt: clockMs + 30_000
    });
    expect(badMission.status).toBe(400);
    expect(badMission.body?.error?.code).toBe('VALIDATION_ERROR');

    const badRole = await postEvent('learner_a', {
      type: 'invite',
      to: ['learner_b'],
      inviteId: 'inv-bad-r',
      crewId: 'crew-1',
      missionId: 'crew-storm-shelter',
      galaxyId: 'lyra-spiral',
      roleId: 'admiral-hacker',
      expiresAt: clockMs + 30_000
    });
    expect(badRole.status).toBe(400);
    expect(badRole.body?.error?.code).toBe('VALIDATION_ERROR');

    // Valid event with extra disallowed keys: succeeds and drops extra keys
    const withExtras = await postEvent('learner_a', {
      type: 'leave',
      to: 'learner_b', // also verifies string `to` emitted by useCrewLink.js
      crewId: 'crew-clean',
      secretEmail: 'ana@school.edu',
      injectedScript: '<script>alert(1)</script>'
    });
    expect(withExtras.status).toBe(200);

    const pollB = await getEvents('learner_b');
    expect(pollB.body.events).toHaveLength(1);
    expect(pollB.body.events[0]).toMatchObject({ type: 'leave', crewId: 'crew-clean' });
    expect(pollB.body.events[0].secretEmail).toBeUndefined();
    expect(pollB.body.events[0].injectedScript).toBeUndefined();
  });

  it('8. rejects a body over 16 KB with 413 PAYLOAD_TOO_LARGE', async () => {
    const bigSession = { blob: 'x'.repeat(17_000) };
    const res = await postEvent('learner_a', {
      type: 'crew',
      to: ['learner_b'],
      crewId: 'crew-big',
      session: bigSession
    });
    expect(res.status).toBe(413);
    expect(res.body?.error?.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('9. rejects the 31st post in a minute with 429 RATE_LIMITED and Retry-After header', async () => {
    for (let i = 0; i < 30; i += 1) {
      const r = await postEvent('learner_a', { type: 'presence', status: 'available' });
      expect(r.status).toBe(200);
    }

    const r31 = await postEvent('learner_a', { type: 'presence', status: 'available' });
    expect(r31.status).toBe(429);
    expect(r31.body?.error?.code).toBe('RATE_LIMITED');
    expect(r31.headers['retry-after']).toBeDefined();
    expect(Number(r31.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('10. cursor pagination returns no duplicates and no gaps, including two events with the exact same `at`', async () => {
    const col = db.collection('orgs').doc(ORG_ID).collection('universeCrewEvents');
    const sameAt = Timestamp.fromMillis(clockMs - 5_000);
    const expireAt = Timestamp.fromMillis(clockMs + 600_000);

    // Seed two events with the exact same `at` timestamp
    await col.doc('evt_same_01').set({
      type: 'leave',
      from: { id: 'learner_a', name: 'Ana L.' },
      toUids: ['learner_b'],
      classIds: [CLASS_1],
      payload: { crewId: 'crew-same-1' },
      at: sameAt,
      expireAt
    });
    await col.doc('evt_same_02').set({
      type: 'leave',
      from: { id: 'learner_a', name: 'Ana L.' },
      toUids: ['learner_b'],
      classIds: [CLASS_1],
      payload: { crewId: 'crew-same-2' },
      at: sameAt,
      expireAt
    });

    // Polling after evt_same_01's exact cursor must return evt_same_02 (same `at`, greater id)
    const midCursor = encodeCrewCursor(sameAt, 'evt_same_01');
    const pollMid = await getEvents('learner_b', midCursor);
    expect(pollMid.status).toBe(200);
    expect(pollMid.body.events.map((e) => e.id)).toEqual(['evt_same_02']);

    // Polling again with the returned cursor returns no duplicates
    const pollAfterMid = await getEvents('learner_b', pollMid.body.cursor);
    expect(pollAfterMid.status).toBe(200);
    expect(pollAfterMid.body.events).toHaveLength(0);

    // Posting a third event later is picked up on the next poll with no gaps
    clockMs += 2000;
    const post3 = await postEvent('learner_a', { type: 'leave', to: ['learner_b'], crewId: 'crew-after' });
    expect(post3.status).toBe(200);

    const poll3 = await getEvents('learner_b', pollAfterMid.body.cursor);
    expect(poll3.status).toBe(200);
    expect(poll3.body.events).toHaveLength(1);
    expect(poll3.body.events[0].crewId).toBe('crew-after');

    const poll4 = await getEvents('learner_b', poll3.body.cursor);
    expect(poll4.status).toBe(200);
    expect(poll4.body.events).toHaveLength(0);
  });

  it('11. events older than 2 minutes are not returned', async () => {
    const col = db.collection('orgs').doc(ORG_ID).collection('universeCrewEvents');
    const oldAt = Timestamp.fromMillis(clockMs - 3 * 60 * 1000);
    const freshAt = Timestamp.fromMillis(clockMs - 30 * 1000);
    const expireAt = Timestamp.fromMillis(clockMs + 600_000);

    await col.doc('evt_old').set({
      type: 'leave',
      from: { id: 'learner_a', name: 'Ana L.' },
      toUids: ['learner_b'],
      classIds: [CLASS_1],
      payload: { crewId: 'crew-old' },
      at: oldAt,
      expireAt
    });
    await col.doc('evt_fresh').set({
      type: 'leave',
      from: { id: 'learner_a', name: 'Ana L.' },
      toUids: ['learner_b'],
      classIds: [CLASS_1],
      payload: { crewId: 'crew-fresh' },
      at: freshAt,
      expireAt
    });

    const poll = await getEvents('learner_b');
    expect(poll.status).toBe(200);
    expect(poll.body.events.map((e) => e.id)).toEqual(['evt_fresh']);
  });

  it('12. playground sanitizer round-trips all 6 new fields via Firestore and clamps bad values', async () => {
    const nowTs = Date.now();
    const base = initialPlaygroundState('thalassa');
    const dirtyState = {
      ...base,
      crewRole: 'navigator',
      mathsBand: 'g8-9',
      crewMissions: {
        'crew-storm-shelter': {
          status: 'success',
          attempts: 1500, // should clamp to 999
          rolesWon: ['engineer', 'navigator', 'fake-role', 'engineer'],
          lastRole: 'navigator',
          wonAt: nowTs - 10_000,
          built: true,
          builtAt: nowTs - 5_000
        },
        'crew-ice-rescue': {
          status: 'attempted',
          attempts: -5, // should clamp to 0
          rolesWon: [],
          lastRole: 'scientist'
        },
        'unknown-mission': {
          status: 'success',
          attempts: 1,
          rolesWon: ['engineer'],
          lastRole: 'engineer'
        }
      },
      buildLayouts: {
        thalassa: {
          items: [
            { partId: 'shelter-pod', x: -3, z: 12, rot: 7 }, // clamp to x:0, z:8, rot:3
            { partId: 'storm-alarm', x: 4, z: 5, rot: -1 }, // clamp rot to 0
            { partId: 'bad id with spaces', x: 1, z: 1, rot: 0 }, // dropped
            ...Array.from({ length: 90 }, (_, i) => ({ partId: `part-${i}`, x: i % 9, z: 1, rot: i % 4 }))
          ],
          savedAt: '2026-12-03T10:00:00.000Z'
        }
      },
      buildSeenParts: Array.from({ length: 70 }, (_, i) => `seen-part-${i}`),
      mathsSolved: Array.from({ length: 70 }, (_, i) => `maths-chal-${i}`)
    };

    // Direct sanitizer checks
    const sanitizedBadMeta = sanitizePlaygroundState({ ...base, crewRole: 'captain-bogus', mathsBand: 'g99' });
    expect(sanitizedBadMeta.crewRole).toBeUndefined();
    expect(sanitizedBadMeta.mathsBand).toBeUndefined();

    // Full PUT -> GET round-trip against Firestore emulator
    const putRes = await api('PUT', '/api/universe/playground/state', {
      learner: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, state: dirtyState }
    });
    expect(putRes.status).toBe(200);

    const getRes = await api('GET', '/api/universe/playground', { learner: 'learner_a' });
    expect(getRes.status).toBe(200);
    const saved = getRes.body.state;

    expect(saved.crewRole).toBe('navigator');
    expect(saved.mathsBand).toBe('g8-9');
    expect(Object.keys(saved.crewMissions).sort()).toEqual(['crew-ice-rescue', 'crew-storm-shelter']);
    expect(saved.crewMissions['crew-storm-shelter']).toEqual({
      status: 'success',
      attempts: 999,
      rolesWon: ['engineer', 'navigator'],
      lastRole: 'navigator',
      wonAt: nowTs - 10_000,
      built: true,
      builtAt: nowTs - 5_000
    });
    expect(saved.crewMissions['crew-ice-rescue']).toEqual({
      status: 'attempted',
      attempts: 0,
      rolesWon: [],
      lastRole: 'scientist'
    });

    expect(saved.buildLayouts.thalassa.items).toHaveLength(80);
    expect(saved.buildLayouts.thalassa.items[0]).toEqual({ partId: 'shelter-pod', x: 0, z: 8, rot: 3 });
    expect(saved.buildLayouts.thalassa.items[1]).toEqual({ partId: 'storm-alarm', x: 4, z: 5, rot: 0 });
    expect(saved.buildLayouts.thalassa.savedAt).toBe('2026-12-03T10:00:00.000Z');
    expect(saved.buildSeenParts).toHaveLength(64);
    expect(saved.mathsSolved).toHaveLength(64);
  });

  it('13. GET /api/universe/playground/galaxies returns 4 galaxies including helix-rift', async () => {
    const res = await api('GET', '/api/universe/playground/galaxies', { learner: 'learner_a' });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.galaxies).toHaveLength(4);
    expect(res.body.galaxies).toContainEqual(expect.objectContaining({
      id: 'helix-rift',
      name: 'Centaurus A · Helix Rift',
      realName: 'Centaurus A',
      planetCount: 2,
      stewardCount: 0
    }));
  });

  it('14. story-ready and story-vote from B to captain A are seen only by A, drop extras, and reject multi-recipient (400) or non-classmate (403)', async () => {
    const readyRes = await postEvent('learner_b', {
      type: 'story-ready',
      to: ['learner_a'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      sceneId: 'scene-2',
      extraJunk: 'drop-me'
    });
    expect(readyRes.status).toBe(200);

    clockMs += 100;
    const voteRes = await postEvent('learner_b', {
      type: 'story-vote',
      to: ['learner_a'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      decisionId: 'dec-roof',
      optionId: 'opt-truss',
      secretNote: 'drop-me-too'
    });
    expect(voteRes.status).toBe(200);

    const [pollA, pollB, pollC, pollD] = await Promise.all([
      getEvents('learner_a'),
      getEvents('learner_b'),
      getEvents('learner_c'),
      getEvents('learner_d')
    ]);

    expect(pollB.body.events).toHaveLength(0);
    expect(pollC.body.events).toHaveLength(0);
    expect(pollD.body.events).toHaveLength(0);
    expect(pollA.body.events).toHaveLength(2);

    expect(pollA.body.events[0]).toMatchObject({
      type: 'story-ready',
      from: { id: 'learner_b', name: 'Ben P.' },
      to: ['learner_a'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      sceneId: 'scene-2'
    });
    expect(pollA.body.events[0].extraJunk).toBeUndefined();

    expect(pollA.body.events[1]).toMatchObject({
      type: 'story-vote',
      from: { id: 'learner_b', name: 'Ben P.' },
      to: ['learner_a'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      decisionId: 'dec-roof',
      optionId: 'opt-truss'
    });
    expect(pollA.body.events[1].secretNote).toBeUndefined();

    // More than one uid in `to` -> 400
    const multiTo = await postEvent('learner_b', {
      type: 'story-vote',
      to: ['learner_a', 'learner_c'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      decisionId: 'dec-roof',
      optionId: 'opt-truss'
    });
    expect(multiTo.status).toBe(400);
    expect(multiTo.body?.error?.code).toBe('VALIDATION_ERROR');

    // Non-classmate in `to` -> 403
    const crossClass = await postEvent('learner_b', {
      type: 'story-ready',
      to: ['learner_d'],
      crewId: 'crew-story-1',
      storyId: 'storm-shelter-comic-1',
      sceneId: 'scene-2'
    });
    expect(crossClass.status).toBe(403);
    expect(crossClass.body?.error?.code).toBe('FORBIDDEN');
  });

  it('15. crew event rejects session.storyState over 2 KB with 400, and stores/returns storyState under 2 KB unchanged', async () => {
    const oversizedStoryState = {
      storyId: 'storm-shelter-comic-1',
      version: 1,
      sceneId: 'scene-3',
      history: Array.from({ length: 120 }, (_, i) => `scene-entry-padding-${i}-xxxxxxxx`),
      decisions: {}
    };
    expect(Buffer.byteLength(JSON.stringify(oversizedStoryState), 'utf8')).toBeGreaterThan(2048);

    const badCrew = await postEvent('learner_a', {
      type: 'crew',
      to: ['learner_b'],
      crewId: 'crew-story-oversized',
      session: {
        crewId: 'crew-story-oversized',
        phase: 'forming',
        storyState: oversizedStoryState
      }
    });
    expect(badCrew.status).toBe(400);
    expect(badCrew.body?.error?.code).toBe('VALIDATION_ERROR');

    const validStoryState = {
      storyId: 'storm-shelter-comic-1',
      version: 1,
      sceneId: 'scene-2',
      history: ['scene-1', 'scene-2'],
      decisions: { 'dec-roof': 'opt-truss' }
    };
    const okCrew = await postEvent('learner_a', {
      type: 'crew',
      to: ['learner_b'],
      crewId: 'crew-story-ok',
      session: {
        crewId: 'crew-story-ok',
        phase: 'tasks',
        members: [{ userId: 'learner_a', roleId: 'engineer', captain: true }],
        storyState: validStoryState
      }
    });
    expect(okCrew.status).toBe(200);

    const pollB = await getEvents('learner_b');
    expect(pollB.status).toBe(200);
    expect(pollB.body.events).toHaveLength(1);
    expect(pollB.body.events[0].session.storyState).toEqual(validStoryState);
  });

  it('16. Playground creditLedger persists in Firestore emulator, seeds legacy docs, and blocks toggle replays', async () => {
    const pgRef = db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a');
    const legacyState = {
      ...initialPlaygroundState('thalassa'),
      credits: 180,
      crewMissions: {
        'crew-storm-shelter': { status: 'success', attempts: 1, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
      },
      mathsSolved: ['g45-cargo-crates']
    };
    await pgRef.set(legacyState);

    // First PUT after deploy: seeds existing win + maths, pays only for one genuinely new maths solve (+20 -> 200)
    const firstPut = await api('PUT', '/api/universe/playground/state', {
      learner: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        state: {
          ...legacyState,
          credits: 200,
          mathsSolved: ['g45-cargo-crates', 'g45-rover-routes'],
          creditLedger: { goals: [], spark: [], aid: [], crewWins: [], builds: [], maths: [] }
        }
      }
    });
    expect(firstPut.status).toBe(200);
    expect(firstPut.body.state.credits).toBe(200);

    const savedSnap = await pgRef.get();
    expect(savedSnap.data().creditLedger.crewWins).toEqual(['crew-storm-shelter']);
    expect(savedSnap.data().creditLedger.maths).toEqual(['g45-cargo-crates', 'g45-rover-routes']);

    // Toggle crew win off and on again -> must stay capped at 200
    const offPut = await api('PUT', '/api/universe/playground/state', {
      learner: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        state: {
          ...firstPut.body.state,
          crewMissions: {
            'crew-storm-shelter': { status: 'attempted', attempts: 1, rolesWon: [], lastRole: 'engineer' }
          }
        }
      }
    });
    expect(offPut.status).toBe(200);

    const replayPut = await api('PUT', '/api/universe/playground/state', {
      learner: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        state: {
          ...offPut.body.state,
          credits: 230,
          crewMissions: {
            'crew-storm-shelter': { status: 'success', attempts: 2, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
          }
        }
      }
    });
    expect(replayPut.status).toBe(200);
    expect(replayPut.body.state.credits).toBe(200);
  });

  it('17. UNIVERSE_CREW_RELAY_CLASSES enables only verified members of listed classes and ignores client-supplied classId', async () => {
    delete process.env.UNIVERSE_CREW_RELAY;

    // Empty / whitespace / malformed allow-list stays off
    process.env.UNIVERSE_CREW_RELAY_CLASSES = '  , ../invalid ,  ';
    expect((await getEvents('learner_a')).status).toBe(404);
    expect((await postEvent('learner_a', { type: 'presence', status: 'available' })).status).toBe(404);

    // Single pilot class enabled
    process.env.UNIVERSE_CREW_RELAY_CLASSES = CLASS_1;
    const postA = await postEvent('learner_a', { type: 'presence', status: 'available' });
    expect(postA.status).toBe(200);
    const pollB = await getEvents('learner_b');
    expect(pollB.status).toBe(200);
    expect(pollB.body.events).toHaveLength(1);

    // Learner in CLASS_2 is rejected even when trying to spoof CLASS_1 via query, header, or body
    const spoofGet = await api('GET', '/api/universe/crew/events', {
      learner: 'learner_d',
      query: { classId: CLASS_1 },
      extraHeaders: { 'X-Class-Id': CLASS_1 }
    });
    expect(spoofGet.status).toBe(404);
    expect(spoofGet.body).toMatchObject({ ok: false, code: 'NOT_ENABLED' });

    const spoofPost = await api('POST', '/api/universe/crew/events', {
      learner: 'learner_d',
      query: { classId: CLASS_1 },
      extraHeaders: { 'X-Class-Id': CLASS_1 },
      body: {
        contractVersion: API_CONTRACT_VERSION,
        classId: CLASS_1,
        event: { type: 'presence', status: 'available', classId: CLASS_1 }
      }
    });
    expect(spoofPost.status).toBe(404);
    expect(spoofPost.body).toMatchObject({ ok: false, code: 'NOT_ENABLED' });

    // Multiple comma-separated classes with surrounding spaces
    process.env.UNIVERSE_CREW_RELAY_CLASSES = ` ${CLASS_1} , ${CLASS_2} `;
    expect((await getEvents('learner_a')).status).toBe(200);
    expect((await getEvents('learner_d')).status).toBe(200);
    expect((await getEvents('learner_f')).status).toBe(404);

    // Global UNIVERSE_CREW_RELAY=on keeps enabling every verified class regardless of class allow-list
    process.env.UNIVERSE_CREW_RELAY = 'on';
    process.env.UNIVERSE_CREW_RELAY_CLASSES = CLASS_1;
    expect((await getEvents('learner_f')).status).toBe(200);
  });

  it('18. multi-class learner is scoped strictly to allow-listed classes when UNIVERSE_CREW_RELAY_CLASSES is active', async () => {
    delete process.env.UNIVERSE_CREW_RELAY;
    process.env.UNIVERSE_CREW_RELAY_CLASSES = CLASS_2;

    // learner_e belongs to [CLASS_2, CLASS_3]; only CLASS_2 is enabled
    const presenceRes = await postEvent('learner_e', { type: 'presence', status: 'available' });
    expect(presenceRes.status).toBe(200);

    // Presence document is written ONLY for CLASS_2, never for non-enabled CLASS_3
    const snap = await db.collection('orgs').doc(ORG_ID).collection('universeCrewEvents').get();
    expect(snap.size).toBe(1);
    expect(snap.docs[0].id).toBe(`presence_learner_e_${CLASS_2}`);
    expect(snap.docs[0].data().classIds).toEqual([CLASS_2]);

    // learner_e can send a story event to learner_d (CLASS_2)
    const okToD = await postEvent('learner_e', {
      type: 'story-ready',
      to: ['learner_d'],
      crewId: 'crew-pilot-1',
      storyId: 'crew-storm-shelter',
      sceneId: 's1'
    });
    expect(okToD.status).toBe(200);

    // learner_e cannot target learner_f (only in non-enabled CLASS_3)
    const blockedToF = await postEvent('learner_e', {
      type: 'story-ready',
      to: ['learner_f'],
      crewId: 'crew-pilot-1',
      storyId: 'crew-storm-shelter',
      sceneId: 's1'
    });
    expect(blockedToF.status).toBe(403);
    expect(blockedToF.body?.error?.code).toBe('FORBIDDEN');

    // learner_f remains disabled
    expect((await getEvents('learner_f')).status).toBe(404);
  });
});


