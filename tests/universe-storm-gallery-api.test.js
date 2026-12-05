/**
 * Emulator-backed tests for My Universe Storm Gallery API
 * (/api/universe/storm-gallery).
 *
 * Runs strictly against the local Firestore emulator (FIRESTORE_EMULATOR_HOST)
 * with synthetic fixtures on a demo-* project. Never touches production.
 */

import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import express from 'express';
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { API_CONTRACT_VERSION } from '../shared/universe/index.js';
import { createRateLimiter } from '../server/lib/ai-resilience.js';
import { sendUniverseError, universeTransportGuard } from '../server/lib/universe/http.js';
import { createUniverseStormGalleryRouter } from '../server/routes/universeStormGallery.js';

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

const ORG_ID = 'org-storm-gallery-test';
const CLASS_1 = 'class_sg_1';
const CLASS_2 = 'class_sg_2';

const SYNTHETIC_USERS = {
  learner_a: { uid: 'learner_a', role: 'student', displayName: 'Ana Lopez', classIds: [CLASS_1] },
  learner_b: { uid: 'learner_b', role: 'learner', displayName: 'Ben Patel', classIds: [CLASS_1] },
  learner_both: { uid: 'learner_both', role: 'student', displayName: 'Chloe Kim', classIds: [CLASS_1, CLASS_2] },
  learner_other: { uid: 'learner_other', role: 'student', displayName: 'Devon Cruz', classIds: [CLASS_2] },
  learner_noclass: { uid: 'learner_noclass', role: 'student', displayName: 'Eli Park', classIds: [] },
  teacher_1: { uid: 'teacher_1', role: 'teacher', displayName: 'Ms Rivera', classIds: [CLASS_1] }
};

function validDraft(overrides = {}) {
  return {
    planetId: 'thalassa',
    site: 'sea',
    items: [
      { partId: 'storm-frame', x: 3, z: 2, rot: 0 },
      { partId: 'shelter-pod', x: 4, z: 3, rot: 1 }
    ],
    tags: ['sea-wall', 'pods-behind'],
    testedWind: 'N',
    testedScore: 84,
    ...overrides
  };
}

describe('My Universe Storm Gallery Backend (Firestore Emulator)', () => {
  let adminApp;
  let db;
  let server;
  let baseUrl;
  let rateLimiter;
  let clockMs;
  const origFlag = process.env.UNIVERSE_STORM_GALLERY;

  async function clearGalleryCollection() {
    const snap = await db.collection('orgs').doc(ORG_ID).collection('universeStormGallery').get();
    if (!snap.empty) {
      const batch = db.batch();
      snap.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }

  async function api(method, path, { user = null, body, rawBody, query } = {}) {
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
      'X-Universe-Contract-Version': API_CONTRACT_VERSION
    };
    if (user) {
      headers.Authorization = `Bearer synthetic:${user}`;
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
    return { status: res.status, body: json };
  }

  const listGallery = (user, site) => api('GET', '/api/universe/storm-gallery', { user, query: site !== undefined ? { site } : undefined });
  const shareGallery = (user, entry, extra = {}) => api('POST', '/api/universe/storm-gallery', {
    user,
    body: { contractVersion: API_CONTRACT_VERSION, entry, ...extra }
  });
  const deleteMine = (user, site) => api('DELETE', '/api/universe/storm-gallery/mine', {
    user,
    query: site !== undefined ? { site } : undefined,
    body: { contractVersion: API_CONTRACT_VERSION }
  });

  beforeAll(async () => {
    const appName = 'universe-storm-gallery-test';
    const existing = getApps().find((a) => a.name === appName);
    adminApp = existing || initializeApp({ projectId: PROJECT_ID }, appName);
    db = getFirestore(adminApp);

    await Promise.all([
      db.collection('classes').doc(CLASS_1).set({
        classId: CLASS_1,
        orgId: ORG_ID,
        name: 'Storm Gallery Class 1',
        coachIds: ['teacher_1'],
        learnerIds: ['learner_a', 'learner_b', 'learner_both']
      }),
      db.collection('classes').doc(CLASS_2).set({
        classId: CLASS_2,
        orgId: ORG_ID,
        name: 'Storm Gallery Class 2',
        coachIds: ['teacher_1'],
        learnerIds: ['learner_both', 'learner_other']
      })
    ]);

    rateLimiter = createRateLimiter({ maxEntries: 500 });
    clockMs = 1_760_000_000_000;

    const app = express();
    app.use(express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        req.rawBodyBytes = buf.byteLength;
      }
    }));

    app.use('/api/universe', universeTransportGuard);
    app.use('/api/universe', async (req, res, next) => {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer synthetic:')) {
        return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Sign-in required.');
      }
      const userId = authHeader.slice('Bearer synthetic:'.length).trim();
      const user = SYNTHETIC_USERS[userId];
      if (!user) {
        return sendUniverseError(req, res, 401, 'UNAUTHENTICATED', 'Unknown synthetic user.');
      }
      const classDocsById = new Map();
      for (const cid of user.classIds) {
        const snap = await db.collection('classes').doc(cid).get();
        if (snap.exists) classDocsById.set(cid, snap.data());
      }
      req.universeCaller = {
        uid: user.uid,
        orgId: ORG_ID,
        role: user.role,
        displayName: user.displayName,
        classIds: [...user.classIds],
        classDocsById
      };
      return next();
    });

    app.use('/api/universe/storm-gallery', createUniverseStormGalleryRouter({
      getDb: () => db,
      rateLimiter,
      now: () => clockMs
    }));

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (origFlag === undefined) delete process.env.UNIVERSE_STORM_GALLERY;
    else process.env.UNIVERSE_STORM_GALLERY = origFlag;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await clearGalleryCollection();
    if (adminApp) {
      await deleteApp(adminApp);
    }
  });

  beforeEach(async () => {
    await clearGalleryCollection();
    rateLimiter = createRateLimiter({ maxEntries: 500 });
    process.env.UNIVERSE_STORM_GALLERY = 'on';
    clockMs += 1000;
  });

  it('returns 404 on all three endpoints when UNIVERSE_STORM_GALLERY is off (default)', async () => {
    delete process.env.UNIVERSE_STORM_GALLERY;

    const getRes = await listGallery('learner_a', 'sea');
    expect(getRes.status).toBe(404);
    expect(getRes.body?.code).toBe('NOT_ENABLED');

    const postRes = await shareGallery('learner_a', validDraft());
    expect(postRes.status).toBe(404);
    expect(postRes.body?.code).toBe('NOT_ENABLED');

    const delRes = await deleteMine('learner_a', 'sea');
    expect(delRes.status).toBe(404);
    expect(delRes.body?.code).toBe('NOT_ENABLED');
  });

  it('supports share, list, and replace for one site while keeping the other site intact', async () => {
    clockMs = 1_760_000_010_000;
    const sea1 = await shareGallery('learner_a', validDraft({ site: 'sea', planetId: 'thalassa', testedScore: 72 }));
    expect(sea1.status).toBe(200);
    expect(sea1.body.ok).toBe(true);
    expect(sea1.body.entry.testedScore).toBe(72);

    clockMs = 1_760_000_020_000;
    const plain1 = await shareGallery('learner_a', validDraft({ site: 'plain', planetId: 'ignis', testedScore: 91 }));
    expect(plain1.status).toBe(200);

    // Second share for sea replaces the first
    clockMs = 1_760_000_030_000;
    const sea2 = await shareGallery('learner_a', validDraft({
      site: 'sea',
      planetId: 'thalassa',
      tags: ['compact'],
      testedWind: 'W',
      testedScore: 95
    }));
    expect(sea2.status).toBe(200);
    expect(sea2.body.entry.testedScore).toBe(95);
    expect(sea2.body.entry.tags).toEqual(['compact']);

    // Sea list has only the replaced entry (including caller's own entry)
    const seaList = await listGallery('learner_a', 'sea');
    expect(seaList.status).toBe(200);
    expect(seaList.body.entries).toHaveLength(1);
    expect(seaList.body.entries[0].testedScore).toBe(95);
    expect(seaList.body.entries[0].testedWind).toBe('W');
    expect(seaList.body.entries[0].sharedAt).toBe(1_760_000_030_000);

    // Plain site still keeps its own entry
    const plainList = await listGallery('learner_a', 'plain');
    expect(plainList.status).toBe(200);
    expect(plainList.body.entries).toHaveLength(1);
    expect(plainList.body.entries[0].testedScore).toBe(91);
    expect(plainList.body.entries[0].planetId).toBe('ignis');
  });

  it('DELETE /mine removes only the caller entry for that site and succeeds when none exist', async () => {
    await shareGallery('learner_a', validDraft({ site: 'sea', planetId: 'thalassa' }));
    await shareGallery('learner_a', validDraft({ site: 'plain', planetId: 'ignis' }));
    await shareGallery('learner_b', validDraft({ site: 'sea', planetId: 'thalassa' }));

    const delSea = await deleteMine('learner_a', 'sea');
    expect(delSea.status).toBe(200);
    expect(delSea.body).toEqual({ ok: true });

    // Deleting again when none exist still returns { ok: true }
    const delAgain = await deleteMine('learner_a', 'sea');
    expect(delAgain.status).toBe(200);
    expect(delAgain.body).toEqual({ ok: true });

    // learner_b's sea entry and learner_a's plain entry remain untouched
    const seaList = await listGallery('learner_b', 'sea');
    expect(seaList.body.entries.map((e) => e.authorId)).toEqual(['learner_b']);

    const plainList = await listGallery('learner_a', 'plain');
    expect(plainList.body.entries.map((e) => e.authorId)).toEqual(['learner_a']);
  });

  it('isolates classes and deduplicates a learner who shares across two classes', async () => {
    clockMs = 1_760_000_100_000;
    await shareGallery('learner_a', validDraft({ site: 'sea' })); // CLASS_1 only
    clockMs = 1_760_000_110_000;
    await shareGallery('learner_both', validDraft({ site: 'sea' })); // CLASS_1 & CLASS_2
    clockMs = 1_760_000_120_000;
    await shareGallery('learner_other', validDraft({ site: 'sea' })); // CLASS_2 only

    // learner_other (CLASS_2 only) sees learner_other & learner_both, never learner_a
    const otherList = await listGallery('learner_other', 'sea');
    expect(otherList.status).toBe(200);
    expect(otherList.body.entries.map((e) => e.authorId)).toEqual(['learner_other', 'learner_both']);

    // learner_a (CLASS_1 only) sees learner_both & learner_a, never learner_other
    const aList = await listGallery('learner_a', 'sea');
    expect(aList.status).toBe(200);
    expect(aList.body.entries.map((e) => e.authorId)).toEqual(['learner_both', 'learner_a']);

    // learner_both (in BOTH CLASS_1 and CLASS_2) appears ONCE, newest first
    const bothList = await listGallery('learner_both', 'sea');
    expect(bothList.status).toBe(200);
    expect(bothList.body.entries.map((e) => e.authorId)).toEqual(['learner_other', 'learner_both', 'learner_a']);
  });

  it('overwrites client-supplied authorId, authorName, sharedAt, drops unknown fields, and never returns classId or orgId', async () => {
    clockMs = 1_760_000_200_000;
    const spoofed = validDraft({
      id: 'forged-id',
      authorId: 'someone_else',
      authorName: 'Fake Full Surname <spoof@school.edu>',
      sharedAt: 999,
      classId: 'class_forged',
      orgId: 'org_forged',
      extraSneakyField: 'should-be-dropped'
    });

    const postRes = await shareGallery('learner_a', spoofed);
    expect(postRes.status).toBe(200);
    const e = postRes.body.entry;
    expect(e.authorId).toBe('learner_a');
    expect(e.authorName).toBe('Ana L.');
    expect(e.sharedAt).toBe(1_760_000_200_000);
    expect(e).not.toHaveProperty('classId');
    expect(e).not.toHaveProperty('orgId');
    expect(e).not.toHaveProperty('extraSneakyField');
    expect(e.id).not.toContain(CLASS_1);

    const listRes = await listGallery('learner_b', 'sea');
    expect(listRes.status).toBe(200);
    expect(listRes.body.entries).toHaveLength(1);
    const listed = listRes.body.entries[0];
    expect(listed.authorId).toBe('learner_a');
    expect(listed.authorName).toBe('Ana L.');
    expect(listed.sharedAt).toBe(1_760_000_200_000);
    expect(listed).not.toHaveProperty('classId');
    expect(listed).not.toHaveProperty('orgId');
    expect(listed).not.toHaveProperty('extraSneakyField');
  });

  it('strictly rejects invalid drafts with 400 INVALID_ENTRY and oversized bodies with 413', async () => {
    // Unknown site on GET and DELETE
    expect((await listGallery('learner_a', 'volcano')).status).toBe(400);
    expect((await deleteMine('learner_a', 'volcano')).status).toBe(400);

    // 81 distinct valid plots (8x9 + 9 = 81, excluding pad (4,4) gives 80 max; add an extra to reach 81)
    const eightyOneItems = [];
    for (let x = 0; x < 9; x += 1) {
      for (let z = 0; z < 9; z += 1) {
        eightyOneItems.push({ partId: 'corridor', x, z, rot: 0 });
      }
    }
    expect(eightyOneItems).toHaveLength(81);

    const badCases = [
      ['unknown site', validDraft({ site: 'crater' })],
      ['unknown part', validDraft({ items: [{ partId: 'warp-core-9000', x: 1, z: 1, rot: 0 }] })],
      ['pad cell (4,4)', validDraft({ items: [{ partId: 'storm-frame', x: 4, z: 4, rot: 0 }] })],
      ['two items on one plot', validDraft({
        items: [
          { partId: 'storm-frame', x: 2, z: 2, rot: 0 },
          { partId: 'shelter-pod', x: 2, z: 2, rot: 1 }
        ]
      })],
      ['0 items', validDraft({ items: [] })],
      ['81 items', validDraft({ items: eightyOneItems })],
      ['x = 9', validDraft({ items: [{ partId: 'storm-frame', x: 9, z: 2, rot: 0 }] })],
      ['rot = 4', validDraft({ items: [{ partId: 'storm-frame', x: 2, z: 2, rot: 4 }] })],
      ['fractional x', validDraft({ items: [{ partId: 'storm-frame', x: 1.5, z: 2, rot: 0 }] })],
      ['unknown tag', validDraft({ tags: ['not-a-tag'] })],
      ['3 tags', validDraft({ tags: ['sea-wall', 'compact', 'all-winds'] })],
      ['repeated tag', validDraft({ tags: ['sea-wall', 'sea-wall'] })],
      ['testedScore 101', validDraft({ testedScore: 101 })]
    ];

    for (const [label, badDraft] of badCases) {
      const res = await shareGallery('learner_a', badDraft);
      expect(res.status, `Expected 400 for ${label}`).toBe(400);
      expect(res.body?.error?.code, `Expected INVALID_ENTRY for ${label}`).toBe('INVALID_ENTRY');
    }

    // Body over 16 KB -> 413
    const hugeBody = JSON.stringify({
      contractVersion: API_CONTRACT_VERSION,
      entry: validDraft({ padding: 'x'.repeat(17 * 1024) })
    });
    const tooLarge = await api('POST', '/api/universe/storm-gallery', {
      user: 'learner_a',
      rawBody: hugeBody
    });
    expect(tooLarge.status).toBe(413);
  });

  it('enforces auth (401), learner role (403), verified class (403 NO_CLASS), and 10 shares/hour rate limit (429)', async () => {
    // No auth -> 401
    expect((await listGallery(null, 'sea')).status).toBe(401);

    // Non-learner role -> 403
    expect((await listGallery('teacher_1', 'sea')).status).toBe(403);
    expect((await shareGallery('teacher_1', validDraft())).status).toBe(403);
    expect((await deleteMine('teacher_1', 'sea')).status).toBe(403);

    // Learner with no verified class -> 403 NO_CLASS on POST
    const noClassRes = await shareGallery('learner_noclass', validDraft());
    expect(noClassRes.status).toBe(403);
    expect(noClassRes.body?.error?.code).toBe('NO_CLASS');

    // Use a dedicated fresh router instance with a clean rateLimiter to verify exact 10/hr cap
    const freshLimiter = createRateLimiter({ maxEntries: 50 });
    const rlApp = express();
    rlApp.use(express.json({ verify: (req, _res, buf) => { req.rawBodyBytes = buf.byteLength; } }));
    rlApp.use('/api/universe', universeTransportGuard);
    rlApp.use('/api/universe', (req, _res, next) => {
      req.universeCaller = {
        uid: 'learner_rl',
        orgId: ORG_ID,
        role: 'student',
        displayName: 'Rate Tester',
        classIds: [CLASS_1],
        classDocsById: new Map([[CLASS_1, { learnerIds: ['learner_rl'] }]])
      };
      next();
    });
    rlApp.use('/api/universe/storm-gallery', createUniverseStormGalleryRouter({
      getDb: () => db,
      rateLimiter: freshLimiter,
      now: () => clockMs
    }));

    const rlServer = await new Promise((resolve) => {
      const s = rlApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const rlUrl = `http://127.0.0.1:${rlServer.address().port}/api/universe/storm-gallery`;

    try {
      for (let i = 1; i <= 10; i += 1) {
        const r = await fetch(rlUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Universe-Contract-Version': API_CONTRACT_VERSION
          },
          body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, entry: validDraft() })
        });
        expect(r.status, `Share #${i} should succeed`).toBe(200);
      }

      const eleventh = await fetch(rlUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Universe-Contract-Version': API_CONTRACT_VERSION
        },
        body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, entry: validDraft() })
      });
      expect(eleventh.status).toBe(429);
    } finally {
      await new Promise((resolve) => rlServer.close(resolve));
    }
  });
});
