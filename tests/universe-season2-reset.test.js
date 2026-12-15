/**
 * Emulator-backed tests for My Universe Season 2 Reset Server Contract
 * (docs/UNIVERSE-SEASON-2-RESET-CONTRACT-FOR-GEMINI.md).
 *
 * Covers all 10 required contract scenarios plus Firestore rules (deny-all on
 * universePlaygroundArchive) and Storm Gallery / cleanup / projects hiding.
 *
 * Runs strictly against the local Firestore emulator (FIRESTORE_EMULATOR_HOST)
 * with synthetic fixtures on a demo-* project. Never touches production.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, beforeAll, afterAll, beforeEach, expect, vi } from 'vitest';
import express from 'express';
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { API_CONTRACT_VERSION, PUBLISHED_RELEASES, UNIVERSE_SEASON } from '../shared/universe/index.js';
import { FIXTURE_RELEASES, REFERENCE_ARTIFACTS } from '../shared/universe/fixtures/index.js';
import { initialPlaygroundState, mergeRemotePlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { getDraftDocId, getOpenSlotDocId } from '../server/lib/universe/missions.js';
import { sendUniverseError, universeTransportGuard } from '../server/lib/universe/http.js';
import { createUniversePlaygroundRouter } from '../server/routes/universePlayground.js';
import { createUniverseStormGalleryRouter } from '../server/routes/universeStormGallery.js';
import {
  cleanupDeletedAccount,
  cleanupDeletedClass,
  cleanupRemovedLearnersFromClass
} from '../server/lib/universe/cleanup.js';
import {
  assertEmulatorOnlyEnvironment,
  restoreArchivedPlaygroundRecord
} from '../scripts/restore-universe-season1-emulator.mjs';

// Safety guard: refuse to run without verified local Firestore emulator and demo-* project.
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || '';
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'demo-hearisland-rules';

if (!/^(127\.0\.0\.1|localhost):\d+$/.test(FIRESTORE_HOST)) {
  throw new Error(
    `Safety guard: FIRESTORE_EMULATOR_HOST must point to localhost/127.0.0.1, got '${FIRESTORE_HOST}'. Run via firebase emulators:exec.`
  );
}
if (!/^demo-[a-z0-9-]+$/.test(PROJECT_ID)) {
  throw new Error(`Safety guard: projectId must start with 'demo-', got '${PROJECT_ID}'.`);
}
if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error('Safety guard: GOOGLE_APPLICATION_CREDENTIALS must not be set during emulator tests.');
}

const ORG_ID = 'org-season2-test';
const CLASS_1 = 'class_s2_1';

const SYNTHETIC_USERS = {
  learner_a: { uid: 'learner_a', role: 'student', displayName: 'Ana Lopez', classIds: [CLASS_1] },
  learner_b: { uid: 'learner_b', role: 'student', displayName: 'Ben Patel', classIds: [CLASS_1] },
  coach_1: { uid: 'coach_1', role: 'coach', displayName: 'Coach Rivera', classIds: [CLASS_1] }
};

let testDbRef = null;

// Synthetic test-only auth middleware (production requireUniverseAuth is untouched).
vi.mock('../server/lib/universe/auth.js', () => ({
  requireUniverseAuth: async (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer synthetic:') ? authHeader.slice('Bearer synthetic:'.length).trim() : null;
    const profile = token ? SYNTHETIC_USERS[token] : null;
    if (!profile) {
      return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
    }
    const classDocsById = new Map();
    if (testDbRef) {
      for (const cid of profile.classIds) {
        const snap = await testDbRef.collection('classes').doc(cid).get();
        if (snap.exists) classDocsById.set(cid, snap.data());
      }
    }
    req.universeCaller = {
      uid: profile.uid,
      role: profile.role,
      orgId: ORG_ID,
      displayName: profile.displayName,
      classIds: profile.classIds,
      classDocsById
    };
    return next();
  }
}));

const { createUniverseRouter } = await import('../server/routes/universe.js');
const { createCoachUniverseRouter } = await import('../server/routes/coach-universe.js');

function buildSeason1PlaygroundDoc(uid, overrides = {}) {
  return {
    ...initialPlaygroundState('ignis'),
    credits: 450,
    week: 6,
    stewardLabel: uid === 'learner_b' ? 'Ben P.' : 'Ana L.',
    unlockedFacilities: ['research-laboratory', 'solar-collector'],
    completedMissionIds: ['thalassa-wind-survey'],
    verifiedCompetencies: ['scientific_reasoning', 'data_interpretation'],
    developmentStage: 'research_outpost',
    developmentHistory: [{ id: 'hist-s1', type: 'mission_ai_approved', missionId: 'thalassa-wind-survey', at: '2026-12-01T00:00:00.000Z' }],
    missionHistory: ['Season 1 Storm Study'],
    mathsSolved: ['g45-cargo-crates'],
    crewMissions: {
      'crew-storm-shelter': { status: 'success', attempts: 2, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: 1764547200000 }
    },
    creditLedger: {
      goals: ['first-mission'],
      spark: ['spark-goal-1'],
      aid: ['6:ignis'],
      crewWins: ['crew-storm-shelter'],
      builds: ['crew-storm-shelter'],
      maths: ['g45-cargo-crates'],
      galaxies: ['lyra-spiral']
    },
    journey: {
      active: 'aurora-elliptical',
      landed: { 'lyra-spiral': true },
      crewWins: { 'crew-storm-shelter': 1764547200000 },
      accommodations: { tts: true, calmVisuals: true, readableType: false }
    },
    updatedAt: '2026-12-01T12:00:00.000Z',
    ...overrides
  };
}

describe('My Universe Season 2 Reset Server Contract (Firestore Emulator)', () => {
  let adminApp;
  let db;
  let server;
  let baseUrl;
  let clockMs;
  const origSeasonStart = process.env.UNIVERSE_SEASON_2_STARTS_AT;
  const origGalleryFlag = process.env.UNIVERSE_STORM_GALLERY;

  const PUBLISHED_TEST_FIXTURES = FIXTURE_RELEASES.map((bundle) => ({
    ...bundle,
    status: 'published',
    policy: { ...(bundle.policy || {}), productionSubmissionsAllowed: true },
    missions: (bundle.missions || []).map((m) => ({ ...m, status: 'published' }))
  }));
  const COMBINED_REGISTRY = [...PUBLISHED_RELEASES, ...PUBLISHED_TEST_FIXTURES];

  async function clearCollections() {
    const orgSubCols = [
      'universePlayground',
      'universePlaygroundArchive',
      'universeStormGallery',
      'universeProjects',
      'universeMissions',
      'universeWorlds'
    ];
    for (const sub of orgSubCols) {
      const snap = await db.collection('orgs').doc(ORG_ID).collection(sub).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }
    const topCols = ['missionSubmissions', 'missionSubmissionLocks', 'missionDrafts', 'missionRevisionLinks', 'universeIdempotency', 'universeTaskStatus'];
    for (const colName of topCols) {
      const snap = await db.collection(colName).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }
  }

  async function api(method, path, { user = null, body, query, headers: extraHeaders } = {}) {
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
    if (user) headers.Authorization = `Bearer synthetic:${user}`;
    const res = await fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, body: json };
  }

  beforeAll(async () => {
    const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
    adminApp = existingDefault || initializeApp({ projectId: PROJECT_ID });
    db = getFirestore(adminApp);
    testDbRef = db;

    await Promise.all([
      db.collection('classes').doc(CLASS_1).set({
        classId: CLASS_1,
        orgId: ORG_ID,
        name: 'Season 2 Class',
        status: 'active',
        coachIds: ['coach_1'],
        learnerIds: ['learner_a', 'learner_b']
      }),
      db.collection('users').doc('learner_a').set({ uid: 'learner_a', orgId: ORG_ID, displayName: 'Ana Lopez', classIds: [CLASS_1] }),
      db.collection('users').doc('learner_b').set({ uid: 'learner_b', orgId: ORG_ID, displayName: 'Ben Patel', classIds: [CLASS_1] })
    ]);

    clockMs = Date.now();
    const app = express();
    app.use(express.json({ limit: '4mb' }));

    // Mount standalone playground & storm gallery routers with controllable clock for playground tests,
    // plus full universe & coach-universe routers for mission submission, AI approval, and coach review tests.
    const injectAuth = async (req, res, next) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer synthetic:') ? authHeader.slice('Bearer synthetic:'.length).trim() : null;
      const profile = token ? SYNTHETIC_USERS[token] : null;
      if (!profile) return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
      const classDocsById = new Map();
      for (const cid of profile.classIds) {
        const snap = await db.collection('classes').doc(cid).get();
        if (snap.exists) classDocsById.set(cid, snap.data());
      }
      req.universeCaller = {
        uid: profile.uid,
        role: profile.role,
        orgId: ORG_ID,
        displayName: profile.displayName,
        classIds: profile.classIds,
        classDocsById
      };
      return next();
    };

    app.use('/api/universe/playground', universeTransportGuard, injectAuth, createUniversePlaygroundRouter({
      getDb: () => db,
      getMinWeekGapHours: () => 0,
      now: () => clockMs
    }));
    app.use('/api/universe/storm-gallery', universeTransportGuard, injectAuth, createUniverseStormGalleryRouter({
      getDb: () => db,
      now: () => clockMs
    }));
    app.use('/api/universe', createUniverseRouter({
      getRegistry: () => COMBINED_REGISTRY,
      generateText: async () => JSON.stringify({
        decision: 'approved',
        coachNote: 'Strong scientific reasoning for Season 2.',
        competencies: ['scientific_reasoning'],
        strengths: ['Clear calculation'],
        improvements: []
      })
    }));
    app.use('/api/coach/universe', createCoachUniverseRouter({
      getRegistry: () => COMBINED_REGISTRY
    }));

    server = await new Promise((resolveServer) => {
      const s = app.listen(0, '127.0.0.1', () => resolveServer(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    if (origSeasonStart === undefined) delete process.env.UNIVERSE_SEASON_2_STARTS_AT;
    else process.env.UNIVERSE_SEASON_2_STARTS_AT = origSeasonStart;
    if (origGalleryFlag === undefined) delete process.env.UNIVERSE_STORM_GALLERY;
    else process.env.UNIVERSE_STORM_GALLERY = origGalleryFlag;

    await clearCollections();
    if (server) {
      await new Promise((resolveClose) => server.close(resolveClose));
    }
    testDbRef = null;
    if (adminApp && adminApp.name !== '[DEFAULT]') {
      await deleteApp(adminApp);
    }
  });

  beforeEach(async () => {
    clockMs = Date.now();
    // Default Season 2 active (started 1 hour ago)
    process.env.UNIVERSE_SEASON_2_STARTS_AT = new Date(clockMs - 3600_000).toISOString();
    process.env.UNIVERSE_STORM_GALLERY = 'on';
    await clearCollections();
  });

  it('1. old record, first GET: archives full record, resets to fresh state & empty ledger, keeps comfort settings', async () => {
    const oldDoc = buildSeason1PlaygroundDoc('learner_a');
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    const res = await api('GET', '/api/universe/playground', { user: 'learner_a' });
    expect(res.status).toBe(200);
    expect(res.body.season).toBe(UNIVERSE_SEASON);
    expect(res.body.state.season).toBeUndefined(); // season sits beside state, never inside
    expect(res.body.state.credits).toBe(100);
    expect(res.body.state.week).toBe(1);
    expect(res.body.state.stewardLabel).toBe('Ana L.');
    expect(res.body.state.creditLedger).toEqual({
      goals: [], spark: [], aid: [], crewWins: [], builds: [], maths: [], galaxies: []
    });
    expect(res.body.state.unlockedFacilities).toEqual([]);
    expect(res.body.state.completedMissionIds).toEqual([]);
    expect(res.body.state.verifiedCompetencies).toEqual([]);
    expect(res.body.state.developmentHistory).toEqual([]);
    expect(res.body.state.missionHistory).toEqual([]);
    expect(res.body.state.crewMissions).toEqual({});
    expect(res.body.state.mathsSolved).toEqual([]);
    expect(res.body.state.journey).toEqual({
      accommodations: { tts: true, calmVisuals: true, readableType: false }
    });

    // Archive holds the full Season 1 record plus archivedAt
    const archSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1').get();
    expect(archSnap.exists).toBe(true);
    const archived = archSnap.data();
    expect(archived.credits).toBe(450);
    expect(archived.week).toBe(6);
    expect(archived.verifiedCompetencies).toEqual(['scientific_reasoning', 'data_interpretation']);
    expect(archived.creditLedger.crewWins).toEqual(['crew-storm-shelter']);
    expect(typeof archived.archivedAt).toBe('string');

    // Live doc is tagged with season: 2
    const liveSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').get();
    expect(liveSnap.data().season).toBe(UNIVERSE_SEASON);
    expect(liveSnap.data().credits).toBe(100);
  });

  it('2. two first GETs at once: produces exactly one archive and one reset without overwriting archive', async () => {
    const oldDoc = buildSeason1PlaygroundDoc('learner_a', { credits: 777 });
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    const [r1, r2] = await Promise.all([
      api('GET', '/api/universe/playground', { user: 'learner_a' }),
      api('GET', '/api/universe/playground', { user: 'learner_a' })
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.season).toBe(UNIVERSE_SEASON);
    expect(r2.body.season).toBe(UNIVERSE_SEASON);
    expect(r1.body.state.credits).toBe(100);
    expect(r2.body.state.credits).toBe(100);

    const archCol = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').get();
    expect(archCol.size).toBe(1);
    expect(archCol.docs[0].id).toBe('learner_a_s1');
    expect(archCol.docs[0].data().credits).toBe(777);
  });

  it('3. old tab PUT /state, POST /aid, and POST /weekly-event without season: 2 return 409 SEASON_OUTDATED and leave record unchanged', async () => {
    const oldDoc = buildSeason1PlaygroundDoc('learner_a', { credits: 520 });
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    const putRes = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, state: { ...initialPlaygroundState('thalassa'), credits: 520 } }
    });
    expect(putRes.status).toBe(409);
    expect(putRes.body?.error?.code).toBe('SEASON_OUTDATED');

    const aidRes = await api('POST', '/api/universe/playground/aid', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, targetPlanetId: 'ignis' }
    });
    expect(aidRes.status).toBe(409);
    expect(aidRes.body?.error?.code).toBe('SEASON_OUTDATED');

    const weekRes = await api('POST', '/api/universe/playground/weekly-event', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, planetIds: ['thalassa', 'ignis'] }
    });
    expect(weekRes.status).toBe(409);
    expect(weekRes.body?.error?.code).toBe('SEASON_OUTDATED');

    // Also reject season: 1 explicitly
    const s1PutRes = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, season: 1, state: { ...initialPlaygroundState('thalassa'), credits: 520 } }
    });
    expect(s1PutRes.status).toBe(409);
    expect(s1PutRes.body?.error?.code).toBe('SEASON_OUTDATED');

    // Old Season 1 record is completely untouched and not yet archived/reset
    const liveSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').get();
    expect(liveSnap.data().credits).toBe(520);
    expect(liveSnap.data().season).toBeUndefined();
    const archSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1').get();
    expect(archSnap.exists).toBe(false);
  });

  it('4. old device and new server through the real merge: nothing from Season 1 returns', async () => {
    const oldServerDoc = buildSeason1PlaygroundDoc('learner_a');
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldServerDoc);

    // Server resets on first GET
    const getRes = await api('GET', '/api/universe/playground', { user: 'learner_a' });
    expect(getRes.status).toBe(200);
    expect(getRes.body.season).toBe(UNIVERSE_SEASON);

    // Season 2 device starts fresh with only comfort settings copied from Season 1 localStorage
    const freshDeviceState = {
      ...initialPlaygroundState('thalassa'),
      journey: { accommodations: oldServerDoc.journey.accommodations }
    };

    const merged = mergeRemotePlaygroundState(freshDeviceState, getRes.body.state);
    expect(merged.credits).toBe(100);
    expect(merged.crewMissions).toEqual({});
    expect(merged.mathsSolved).toEqual([]);
    expect(merged.completedMissionIds).toEqual([]);
    expect(merged.verifiedCompetencies).toEqual([]);
    expect(merged.journey?.accommodations).toEqual({ tts: true, calmVisuals: true, readableType: false });
    expect(merged.journey?.landed).toBeUndefined();
    expect(merged.journey?.crewWins).toBeUndefined();
    expect(merged.journey?.active).toBeUndefined();

    // Save merged Season 2 state back to server
    const putRes = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, state: merged }
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.state.credits).toBe(100);
    expect(putRes.body.state.crewMissions).toEqual({});
  });

  it('5. a Season 1 mission win earns credits again once in Season 2, and only once', async () => {
    const oldDoc = buildSeason1PlaygroundDoc('learner_a'); // already won crew-storm-shelter in Season 1
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    const getRes = await api('GET', '/api/universe/playground', { user: 'learner_a' });
    expect(getRes.body.state.credits).toBe(100);
    expect(getRes.body.state.creditLedger.crewWins).toEqual([]);

    // Win crew-storm-shelter (+30 credits) in Season 2 -> 130
    const firstWin = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        season: UNIVERSE_SEASON,
        state: {
          ...getRes.body.state,
          credits: 130,
          crewMissions: {
            'crew-storm-shelter': { status: 'success', attempts: 1, rolesWon: ['medic'], lastRole: 'medic', wonAt: clockMs }
          }
        }
      }
    });
    expect(firstWin.status).toBe(200);
    expect(firstWin.body.state.credits).toBe(130);
    expect(firstWin.body.state.creditLedger.crewWins).toEqual(['crew-storm-shelter']);

    // Toggle off and replay win -> stays capped at 130
    await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        season: UNIVERSE_SEASON,
        state: {
          ...firstWin.body.state,
          crewMissions: {
            'crew-storm-shelter': { status: 'attempted', attempts: 1, rolesWon: [], lastRole: 'medic' }
          }
        }
      }
    });

    const replayWin = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        season: UNIVERSE_SEASON,
        state: {
          ...firstWin.body.state,
          credits: 160,
          crewMissions: {
            'crew-storm-shelter': { status: 'success', attempts: 2, rolesWon: ['medic'], lastRole: 'medic', wonAt: clockMs + 1000 }
          }
        }
      }
    });
    expect(replayWin.status).toBe(200);
    expect(replayWin.body.state.credits).toBe(130);
  });

  it('6. old approved/pending mission & draft: can submit again as attempt 1, old hidden from learner history & coach queue, old review/link blocked', async () => {
    const refReq = JSON.parse(
      JSON.stringify(REFERENCE_ARTIFACTS.find((a) => a.name === 'spacecraft-journey-guided').request)
    );
    const missionId = 'spacecraft-journey';
    const identity = {
      releaseId: refReq.releaseId,
      missionId,
      missionVersion: refReq.missionVersion,
      routeId: refReq.routeId,
      taskId: refReq.taskId,
      policyVersion: refReq.policyVersion
    };

    const s1Time = Timestamp.fromMillis(clockMs - 7200_000); // 2 hours ago (before Season 2 start)
    const s1Iso = s1Time.toDate().toISOString();

    // Seed Season 1 approved submission, Season 1 pending submission, Season 1 returned submission,
    // Season 1 open lock (attemptCount: 3), and Season 1 draft (revision: 2).
    const lockId = getOpenSlotDocId(ORG_ID, 'learner_a', missionId);
    const draftId = getDraftDocId(ORG_ID, 'learner_a', identity);

    await Promise.all([
      db.collection('missionSubmissions').doc('s1_approved_sub').set({
        submissionId: 's1_approved_sub',
        id: 's1_approved_sub',
        submissionRevision: 2,
        attemptNumber: 2,
        ...identity,
        supportMode: 'guided',
        learnerUid: 'learner_a',
        learnerDisplayName: 'Ana Lopez',
        orgId: ORG_ID,
        classIds: [CLASS_1],
        status: 'approved',
        reflection: 'Old approved reflection',
        evidence: [{ partId: 'criteria', kind: 'text', text: 'Old evidence' }],
        createdAt: s1Time,
        createdAtIso: s1Iso,
        reviewedAt: s1Time,
        reviewedAtIso: s1Iso,
        legacyFormat: false
      }),
      db.collection('missionSubmissions').doc('s1_pending_sub').set({
        submissionId: 's1_pending_sub',
        id: 's1_pending_sub',
        submissionRevision: 1,
        attemptNumber: 3,
        ...identity,
        supportMode: 'guided',
        learnerUid: 'learner_a',
        learnerDisplayName: 'Ana Lopez',
        orgId: ORG_ID,
        classIds: [CLASS_1],
        status: 'submitted',
        reflection: 'Old pending reflection',
        evidence: [{ partId: 'criteria', kind: 'text', text: 'Old pending evidence' }],
        createdAt: s1Time,
        createdAtIso: s1Iso,
        legacyFormat: false
      }),
      db.collection('missionSubmissions').doc('s1_returned_sub').set({
        submissionId: 's1_returned_sub',
        id: 's1_returned_sub',
        submissionRevision: 2,
        attemptNumber: 1,
        ...identity,
        supportMode: 'guided',
        learnerUid: 'learner_a',
        learnerDisplayName: 'Ana Lopez',
        orgId: ORG_ID,
        classIds: [CLASS_1],
        status: 'returned',
        reflection: 'Old returned reflection',
        evidence: [{ partId: 'criteria', kind: 'text', text: 'Old returned evidence' }],
        createdAt: s1Time,
        createdAtIso: s1Iso,
        legacyFormat: false
      }),
      db.collection('missionSubmissionLocks').doc(lockId).set({
        lockId,
        orgId: ORG_ID,
        learnerUid: 'learner_a',
        missionId,
        status: 'open',
        openSubmissionId: 's1_pending_sub',
        lastSubmissionId: 's1_pending_sub',
        attemptCount: 3,
        updatedAt: s1Time
      }),
      db.collection('missionDrafts').doc(draftId).set({
        draftId,
        orgId: ORG_ID,
        learnerUid: 'learner_a',
        classIds: [CLASS_1],
        ...identity,
        revision: 2,
        supportMode: 'guided',
        activeStepId: 'days',
        answers: [],
        evidence: [],
        reflection: 'Season 1 draft',
        updatedAt: s1Time,
        updatedAtIso: s1Iso
      })
    ]);

    // 1. Old submissions are absent from learner history and coach queue
    const histRes = await api('GET', '/api/universe/missions/submissions/mine', { user: 'learner_a' });
    expect(histRes.status).toBe(200);
    expect(histRes.body.submissions).toEqual([]);

    const queuePending = await api('GET', '/api/coach/universe/submissions', {
      user: 'coach_1',
      query: { status: 'submitted' }
    });
    expect(queuePending.status).toBe(200);
    expect(queuePending.body.submissions).toEqual([]);

    const queueApproved = await api('GET', '/api/coach/universe/submissions', {
      user: 'coach_1',
      query: { status: 'approved' }
    });
    expect(queueApproved.status).toBe(200);
    expect(queueApproved.body.submissions).toEqual([]);

    // 2. Coach cannot review a Season 1 submission
    const reviewOld = await api('POST', '/api/coach/universe/submissions/s1_pending_sub/review', {
      user: 'coach_1',
      headers: { 'Idempotency-Key': 'idem-season2-review-s1-0001' },
      body: {
        contractVersion: API_CONTRACT_VERSION,
        expectedSubmissionRevision: 1,
        decision: 'approved',
        note: 'Trying to review old season.'
      }
    });
    expect(reviewOld.status).toBe(409);
    expect(reviewOld.body?.error?.code).toBe('SEASON_OUTDATED');

    // 3. Season 1 draft does not load; saving Season 2 draft at expectedRevision 0 archives old draft
    const getDraftRes = await api('GET', `/api/universe/missions/${missionId}/draft`, {
      user: 'learner_a',
      query: identity
    });
    expect(getDraftRes.status).toBe(200);
    expect(getDraftRes.body.draft).toBeNull();
    expect(getDraftRes.body.revision).toBe(0);

    const { missionId: _omitMissionId, ...draftIdentity } = identity;
    const putDraftRes = await api('PUT', `/api/universe/missions/${missionId}/draft`, {
      user: 'learner_a',
      headers: { 'Idempotency-Key': 'idem-season2-draft-save-0001' },
      body: {
        contractVersion: API_CONTRACT_VERSION,
        ...draftIdentity,
        expectedRevision: 0,
        supportMode: 'guided',
        activeStepId: 'days',
        answers: [{ stepId: 'days', kind: 'number', rawText: '41.67', value: 41.67 }],
        evidence: [{ partId: 'criteria', kind: 'text', text: 'Season 2 draft evidence.' }],
        reflection: 'Season 2 draft reflection.'
      }
    });
    expect(putDraftRes.status).toBe(200);
    expect(putDraftRes.body.revision).toBe(1);
    const archivedDraft = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc(`draft_${draftId}_s1`).get();
    expect(archivedDraft.exists).toBe(true);
    expect(archivedDraft.data().reflection).toBe('Season 1 draft');

    // 4. Reject previousSubmissionId pointing to Season 1 returned submission
    const badPrevRes = await api('POST', `/api/universe/missions/${missionId}/submissions`, {
      user: 'learner_a',
      headers: { 'Idempotency-Key': 'idem-season2-bad-prev-0001' },
      body: { ...refReq, previousSubmissionId: 's1_returned_sub' }
    });
    expect(badPrevRes.status).toBe(400);
    expect(badPrevRes.body?.error?.field).toBe('previousSubmissionId');

    // 5. Submitting again in Season 2 succeeds as attemptNumber 1 and archives the old Season 1 lock
    const newSubRes = await api('POST', `/api/universe/missions/${missionId}/submissions`, {
      user: 'learner_a',
      headers: { 'Idempotency-Key': 'idem-season2-sub-attempt-0001' },
      body: refReq
    });
    expect(newSubRes.status).toBe(201);
    expect(newSubRes.body.attemptNumber).toBe(1);

    const archivedLock = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc(`lock_${lockId}_s1`).get();
    expect(archivedLock.exists).toBe(true);
    expect(archivedLock.data().attemptCount).toBe(3);

    // New Season 2 submission IS visible in learner history and coach queue
    const histAfter = await api('GET', '/api/universe/missions/submissions/mine', { user: 'learner_a' });
    expect(histAfter.body.submissions).toHaveLength(1);
    expect(histAfter.body.submissions[0].attemptNumber).toBe(1);

    const queueAfter = await api('GET', '/api/coach/universe/submissions', {
      user: 'coach_1',
      query: { status: 'submitted' }
    });
    expect(queueAfter.body.submissions).toHaveLength(1);
    expect(queueAfter.body.submissions[0].submissionId).toBe(newSubRes.body.submissionId);
  });

  it('7. AI approval as a learner’s first Season 2 action: archives Season 1, awards fresh credits, and old skills do not return', async () => {
    const pubBundle = PUBLISHED_RELEASES[0];
    const pubMission = pubBundle.missions[0];
    const windRef = JSON.parse(
      JSON.stringify(REFERENCE_ARTIFACTS.find((a) => a.name === 'thalassa-wind-survey-guided').request)
    );

    // Seed Season 1 doc with old skills, old facility, old credits, and this exact mission already completed in Season 1
    const oldDoc = buildSeason1PlaygroundDoc('learner_a', {
      credits: 450,
      completedMissionIds: [pubMission.id],
      verifiedCompetencies: ['legacy_s1_skill'],
      unlockedFacilities: ['legacy-s1-lab']
    });
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    // Submit WITHOUT calling GET /playground first (first Season 2 action!)
    const subRes = await api('POST', `/api/universe/missions/${pubMission.id}/submissions`, {
      user: 'learner_a',
      headers: { 'Idempotency-Key': 'idem-s2-ai-first' },
      body: {
        ...windRef,
        contractVersion: API_CONTRACT_VERSION,
        releaseId: pubBundle.releaseId,
        missionVersion: pubMission.version,
        policyVersion: pubBundle.policy.version
      }
    });
    expect(subRes.status).toBe(201);
    expect(subRes.body.status).toBe('approved');
    expect(subRes.body.outcome?.creditsAwarded).toBe(60);

    // Season 1 doc was archived in full
    const archSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1').get();
    expect(archSnap.exists).toBe(true);
    expect(archSnap.data().verifiedCompetencies).toEqual(['legacy_s1_skill']);

    // Live doc is Season 2: 100 + 60 = 160 credits, ZERO old skills or facilities returned
    const liveSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').get();
    const live = liveSnap.data();
    expect(live.season).toBe(UNIVERSE_SEASON);
    expect(live.credits).toBe(160);
    expect(live.verifiedCompetencies).toContain('scientific_reasoning');
    expect(live.verifiedCompetencies).not.toContain('legacy_s1_skill');
    expect(live.unlockedFacilities).not.toContain('legacy-s1-lab');
    expect(live.journey?.accommodations).toEqual({ tts: true, calmVisuals: true, readableType: false });
  });

  it('8. classmate not yet reset: hidden from classmates/visit/aid and their Season 1 record is untouched', async () => {
    await Promise.all([
      db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set({
        ...buildSeason1PlaygroundDoc('learner_a'),
        credits: 100,
        season: UNIVERSE_SEASON
      }),
      // learner_b has NOT logged in for Season 2 yet (still Season 1, no season field)
      db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_b').set(
        buildSeason1PlaygroundDoc('learner_b', { credits: 610 })
      )
    ]);

    const classmatesRes = await api('GET', '/api/universe/playground/classmates', { user: 'learner_a' });
    expect(classmatesRes.status).toBe(200);
    expect(classmatesRes.body.peers).toEqual([]);

    const visitRes = await api('GET', '/api/universe/playground/visit/learner_b', { user: 'learner_a' });
    expect(visitRes.status).toBe(404);

    const aidRes = await api('POST', '/api/universe/playground/aid', {
      user: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        season: UNIVERSE_SEASON,
        targetPlanetId: 'ignis',
        targetPeerId: 'learner_b'
      }
    });
    expect(aidRes.status).toBe(404);

    // learner_b's record is completely untouched and NOT archived or reset by learner_a's requests
    const peerSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_b').get();
    expect(peerSnap.data().credits).toBe(610);
    expect(peerSnap.data().season).toBeUndefined();
    const peerArch = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_b_s1').get();
    expect(peerArch.exists).toBe(false);
  });

  it('9. switch unset, invalid, or in the future: current Season 1 behaviour unchanged and GET returns no season', async () => {
    const oldDoc = buildSeason1PlaygroundDoc('learner_a', { credits: 390 });
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    for (const val of [undefined, '', 'not-a-date', new Date(clockMs + 3600_000).toISOString()]) {
      if (val === undefined) delete process.env.UNIVERSE_SEASON_2_STARTS_AT;
      else process.env.UNIVERSE_SEASON_2_STARTS_AT = val;

      const getRes = await api('GET', '/api/universe/playground', { user: 'learner_a' });
      expect(getRes.status).toBe(200);
      expect(getRes.body.season).toBeUndefined();
      expect(getRes.body.state.credits).toBe(390);
      expect(getRes.body.state.verifiedCompetencies).toEqual(['scientific_reasoning', 'data_interpretation']);
    }

    // Writes without `season` succeed normally when switch is unset
    delete process.env.UNIVERSE_SEASON_2_STARTS_AT;
    const putRes = await api('PUT', '/api/universe/playground/state', {
      user: 'learner_a',
      body: { contractVersion: API_CONTRACT_VERSION, state: { ...initialPlaygroundState('ignis'), credits: 390 } }
    });
    expect(putRes.status).toBe(200);
    const archSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1').get();
    expect(archSnap.exists).toBe(false);
  });

  it('10. restore: archived Season 1 record can be put back via emulator-only script (and script refuses non-emulator env)', async () => {
    expect(() => assertEmulatorOnlyEnvironment({ FIRESTORE_EMULATOR_HOST: '', GCLOUD_PROJECT: 'dnd-master-73449' })).toThrow();
    expect(() => assertEmulatorOnlyEnvironment({ FIRESTORE_EMULATOR_HOST: '127.0.0.1:8088', GCLOUD_PROJECT: 'dnd-master-73449' })).toThrow();

    const oldDoc = buildSeason1PlaygroundDoc('learner_a', { credits: 888, week: 9 });
    await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').set(oldDoc);

    // Trigger Season 2 archive + reset
    const getRes = await api('GET', '/api/universe/playground', { user: 'learner_a' });
    expect(getRes.body.state.credits).toBe(100);

    // Restore from archive on emulator
    const restored = await restoreArchivedPlaygroundRecord(db, {
      orgId: ORG_ID,
      uid: 'learner_a',
      priorSeason: 1
    });
    expect(restored.ok).toBe(true);

    const liveSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlayground').doc('learner_a').get();
    expect(liveSnap.data().credits).toBe(888);
    expect(liveSnap.data().week).toBe(9);
    expect(liveSnap.data().verifiedCompetencies).toEqual(['scientific_reasoning', 'data_interpretation']);
    expect(liveSnap.data().archivedAt).toBeUndefined();

    // Archive doc remains intact as backup
    const archSnap = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1').get();
    expect(archSnap.exists).toBe(true);
  });

  it('11. Storm Gallery, cleanup.js, universeProjects, and universeManagement hide/preserve Season 1 records', async () => {
    const preSeasonMs = clockMs - 7200_000;
    const preSeasonIso = new Date(preSeasonMs).toISOString();
    const s2Iso = new Date(clockMs).toISOString();

    // Seed Season 1 storm gallery doc + Season 1 project + Season 2 project + Season 1 pending mission
    const sgDocId = `${CLASS_1}_sea_learner_a`;
    const sgCol = db.collection('orgs').doc(ORG_ID).collection('universeStormGallery');
    await Promise.all([
      sgCol.doc(sgDocId).set({
        id: 'sea_learner_a',
        authorId: 'learner_a',
        authorName: 'Ana L.',
        classId: CLASS_1,
        orgId: ORG_ID,
        planetId: 'thalassa',
        site: 'sea',
        items: [{ partId: 'storm-frame', x: 3, z: 2, rot: 0 }],
        tags: ['sea-wall'],
        testedWind: 'N',
        testedScore: 90,
        sharedAt: preSeasonMs
      }),
      db.collection('orgs').doc(ORG_ID).collection('universeProjects').doc('proj-s1').set({
        id: 'proj-s1', uid: 'learner_a', orgId: ORG_ID, name: 'Old Craft', createdAt: preSeasonIso
      }),
      db.collection('orgs').doc(ORG_ID).collection('universeProjects').doc('proj-s2').set({
        id: 'proj-s2', uid: 'learner_a', orgId: ORG_ID, name: 'New Craft', createdAt: s2Iso
      }),
      db.collection('orgs').doc(ORG_ID).collection('universeMissions').doc('m-s1').set({
        id: 'm-s1', uid: 'learner_a', orgId: ORG_ID, status: 'pending_review', createdAt: preSeasonIso
      })
    ]);

    // Season 1 Storm Gallery entry is hidden from GET
    const sgGet = await api('GET', '/api/universe/storm-gallery', { user: 'learner_a', query: { site: 'sea' } });
    expect(sgGet.status).toBe(200);
    expect(sgGet.body.entries).toEqual([]);

    // cleanup.js excludes pre-Season-2 gallery entries from deletion
    await cleanupRemovedLearnersFromClass(db, {
      classId: CLASS_1,
      beforeData: { orgId: ORG_ID, learnerIds: ['learner_a', 'learner_b'] },
      afterData: { orgId: ORG_ID, learnerIds: ['learner_b'] }
    });
    await cleanupDeletedClass(db, { classId: CLASS_1, beforeData: { orgId: ORG_ID } });
    await cleanupDeletedAccount(db, { uid: 'learner_a' });
    expect((await sgCol.doc(sgDocId).get()).exists).toBe(true);

    // Sharing a Season 2 layout archives the Season 1 gallery entry before overwriting
    const sgPost = await api('POST', '/api/universe/storm-gallery', {
      user: 'learner_a',
      body: {
        contractVersion: API_CONTRACT_VERSION,
        entry: {
          planetId: 'thalassa',
          site: 'sea',
          items: [{ partId: 'storm-frame', x: 3, z: 2, rot: 0 }],
          tags: ['sea-wall'],
          testedWind: 'N',
          testedScore: 95
        }
      }
    });
    expect(sgPost.status).toBe(200);
    const archivedSg = await db.collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc(`gallery_${sgDocId}_s1`).get();
    expect(archivedSg.exists).toBe(true);
    expect(archivedSg.data().testedScore).toBe(90);

    // Projects and coach management overview hide Season 1 records
    const projRes = await api('GET', '/api/universe/playground/projects', { user: 'learner_a' });
    expect(projRes.status).toBe(200);
    expect(projRes.body.projects.map((p) => p.id)).toEqual(['proj-s2']);

    const mgmtRes = await api('GET', '/api/coach/universe/management/overview', { user: 'coach_1' });
    expect(mgmtRes.status).toBe(200);
    expect(mgmtRes.body.pendingMissions).toEqual([]);
    expect(mgmtRes.body.projects.map((p) => p.id)).toEqual(['proj-s2']);
  });

  it('12. Firestore Security Rules deny all client read and write access to universePlaygroundArchive', async () => {
    const [host, portStr] = FIRESTORE_HOST.split(':');
    const rulesEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host,
        port: Number(portStr),
        rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8')
      }
    });

    try {
      const learnerCtx = rulesEnv.authenticatedContext('learner_a', { role: 'student', orgId: ORG_ID });
      const adminCtx = rulesEnv.authenticatedContext('admin_1', { role: 'admin', orgId: ORG_ID });
      const unauthCtx = rulesEnv.unauthenticatedContext();

      for (const ctx of [learnerCtx, adminCtx, unauthCtx]) {
        const ref = ctx.firestore().collection('orgs').doc(ORG_ID).collection('universePlaygroundArchive').doc('learner_a_s1');
        await assertFails(ref.get());
        await assertFails(ref.set({ credits: 999 }));
      }
    } finally {
      await rulesEnv.cleanup();
    }
  });
});
