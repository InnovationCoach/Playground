/**
 * Part B regression suite: shared program progress reader across
 * users/{uid}/programProgress/{programId} and
 * users/{uid}/activityProgress/pbl-program-{programId}.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', () => ({
  db: {},
  doc: (_db, ...parts) => ({ path: parts.join('/'), segments: parts }),
  collection: (_db, ...parts) => ({ path: parts.join('/'), where: () => ({ path: parts.join('/') }) }),
  query: (col) => col,
  where: () => (q) => q,
  getDoc: vi.fn(),
  getDocs: vi.fn()
}));

import {
  pickNewerProgress,
  pickNewerRawProgramDoc,
  readSingleProgramProgress,
  readAllLearnerProgramProgress
} from '../src/features/pbl/programs/programProgressReader.js';
import { loadDashboardCourses } from '../src/features/dashboard/dashboardCourses.js';
import { learnerRow, classSummary } from '../src/features/coach/learners/learnersModel.js';
import { PROGRAM_ID } from '../src/features/pbl/programs/tools/entrepreneurship.js';

const mockProgram = (overrides = {}) => ({
  id: 'demo-prog',
  title: 'Demo Program',
  renumbered: false,
  sessions: [
    { sessionNumber: 1, title: 'One', activities: ['a', 'b'] },
    { sessionNumber: 2, title: 'Two', activities: ['c'] }
  ],
  phases: [{ id: 'p1', sessions: [{ sessionNumber: 1, activities: ['a', 'b'] }, { sessionNumber: 2, activities: ['c'] }] }],
  ...overrides
});

const rawDoc = (programId, updatedAt, doneSessions = [1], extra = {}) => ({
  programId,
  version: 1,
  sessionKeys: 'course',
  startedAt: 100,
  updatedAt,
  sessions: Object.fromEntries(doneSessions.map((n) => [String(n), { done: true, steps: [0, 1], reflection: '', confidence: 4 }])),
  tools: {},
  badges: [],
  ...extra
});

const snap = (data) => ({ exists: () => data !== null && data !== undefined, data: () => data });

const makeFakeGetDoc = (store, failKeys = new Set()) => async (ref) => {
  const key = Array.isArray(ref?.segments) ? ref.segments.join('/') : String(ref?.path || ref);
  for (const fk of failKeys) {
    if (key.includes(fk)) throw new Error(`permission-denied: ${key}`);
  }
  return snap(Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null);
};

const fakeDocFn = (_db, ...parts) => ({ path: parts.join('/'), segments: parts });

describe('programProgressReader (shared helper)', () => {
  it('handles second device (no local copy, only programProgress exists)', async () => {
    const program = mockProgram();
    const store = {
      'users/u1/programProgress/demo-prog': rawDoc('demo-prog', 500, [1]),
      'users/u1/activityProgress/pbl-program-demo-prog': null
    };
    const res = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(store),
      docFn: fakeDocFn,
      database: {},
      localProgress: null
    });
    expect(res.unavailable).toBe(false);
    expect(res.progress.updatedAt).toBe(500);
    expect(res.progress.sessions['1'].done).toBe(true);
  });

  it('handles old location only (activityProgress/pbl-program-<id>)', async () => {
    const program = mockProgram();
    const store = {
      'users/u1/programProgress/demo-prog': null,
      'users/u1/activityProgress/pbl-program-demo-prog': rawDoc('demo-prog', 300, [1])
    };
    const res = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(store),
      docFn: fakeDocFn,
      database: {}
    });
    expect(res.unavailable).toBe(false);
    expect(res.progress.updatedAt).toBe(300);
  });

  it('picks the newer copy when both locations exist (legacy newer vs primary newer)', async () => {
    const program = mockProgram();
    const legacyNewer = {
      'users/u1/programProgress/demo-prog': rawDoc('demo-prog', 200, [1]),
      'users/u1/activityProgress/pbl-program-demo-prog': rawDoc('demo-prog', 900, [1, 2])
    };
    const r1 = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(legacyNewer),
      docFn: fakeDocFn,
      database: {}
    });
    expect(r1.unavailable).toBe(false);
    expect(r1.progress.updatedAt).toBe(900);
    expect(r1.progress.sessions['2']?.done).toBe(true);

    const primaryNewer = {
      'users/u1/programProgress/demo-prog': rawDoc('demo-prog', 1200, [1, 2]),
      'users/u1/activityProgress/pbl-program-demo-prog': rawDoc('demo-prog', 900, [1])
    };
    const r2 = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(primaryNewer),
      docFn: fakeDocFn,
      database: {}
    });
    expect(r2.unavailable).toBe(false);
    expect(r2.progress.updatedAt).toBe(1200);
    expect(r2.progress.sessions['2']?.done).toBe(true);
  });

  it('reports unavailable (never zero) when either location read is refused', async () => {
    const program = mockProgram();
    const store = {
      'users/u1/programProgress/demo-prog': rawDoc('demo-prog', 500, [1]),
      'users/u1/activityProgress/pbl-program-demo-prog': rawDoc('demo-prog', 400, [1])
    };
    const failPrimary = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(store, new Set(['programProgress'])),
      docFn: fakeDocFn,
      database: {}
    });
    expect(failPrimary.unavailable).toBe(true);
    expect(failPrimary.progress).toBeNull();

    const failLegacy = await readSingleProgramProgress('u1', program, {
      getDocFn: makeFakeGetDoc(store, new Set(['activityProgress'])),
      docFn: fakeDocFn,
      database: {}
    });
    expect(failLegacy.unavailable).toBe(true);
    expect(failLegacy.progress).toBeNull();
  });

  it('preserves needsRecheck and hydrateProgress cleaning', () => {
    const renumbered = mockProgram({ renumbered: true });
    const legacyRaw = {
      programId: 'demo-prog',
      version: 1,
      startedAt: 10,
      updatedAt: 500,
      // No sessionKeys: 'course' => hydrateProgress flags needsRecheck
      sessions: {
        1: { done: true, steps: [0, 99, 'bad'], confidence: 99, reflection: 'hi' },
        999: { done: true } // invalid session number stripped
      },
      tools: { 'bad key!': { x: 1 }, ok_tool: { saved: true } },
      badges: ['good-badge', 'bad badge!']
    };
    const picked = pickNewerProgress({ primary: legacyRaw }, renumbered);
    expect(picked.sessionKeys).toBe('legacy');
    expect(picked.sessions['1'].steps).toEqual([0]);
    expect(picked.sessions['1'].confidence).toBeNull();
    expect(picked.sessions['999']).toBeUndefined();
    expect(picked.tools).toEqual({ ok_tool: { saved: true } });
    expect(picked.badges).toEqual(['good-badge']);
    expect(pickNewerRawProgramDoc(rawDoc('x', 100), rawDoc('x', 100))).toEqual(rawDoc('x', 100));
  });

  it('merges full learner collections and preserves non-program activityProgress docs', async () => {
    const fakeCollectionFn = (_db, ...parts) => ({ path: parts.join('/') });
    const makeGetDocs = (failPart = null) => async (colRef) => {
      if (failPart && colRef.path.includes(failPart)) throw new Error('permission-denied');
      if (colRef.path === 'users/u1/programProgress') {
        return {
          docs: [
            { id: 'prog-new', data: () => rawDoc('prog-new', 800, [1]) },
            { id: 'prog-both', data: () => rawDoc('prog-both', 900, [1, 2]) },
            { id: 'prog-old-wins', data: () => rawDoc('prog-old-wins', 100, [1]) }
          ]
        };
      }
      return {
        docs: [
          { id: 'solar-car', data: () => ({ completed: true, runs: [] }) },
          { id: 'pbl-program-prog-legacy-only', data: () => rawDoc('prog-legacy-only', 400, [1]) },
          { id: 'pbl-program-prog-both', data: () => rawDoc('prog-both', 300, [1]) },
          { id: 'pbl-program-prog-old-wins', data: () => rawDoc('prog-old-wins', 700, [1, 2]) }
        ]
      };
    };

    const merged = await readAllLearnerProgramProgress('u1', {
      getDocsFn: makeGetDocs(),
      collectionFn: fakeCollectionFn,
      database: {}
    });
    expect(merged.unavailable).toBe(false);
    expect(merged.records['solar-car'].completed).toBe(true);
    expect(merged.records['pbl-program-prog-new'].updatedAt).toBe(800);
    expect(merged.records['pbl-program-prog-legacy-only'].updatedAt).toBe(400);
    expect(merged.records['pbl-program-prog-both'].updatedAt).toBe(900);
    expect(merged.records['pbl-program-prog-old-wins'].updatedAt).toBe(700);

    const refused = await readAllLearnerProgramProgress('u1', {
      getDocsFn: makeGetDocs('programProgress'),
      collectionFn: fakeCollectionFn,
      database: {}
    });
    expect(refused.unavailable).toBe(true);
    expect(refused.records).toEqual({});
    expect(refused.docs).toEqual([]);
  });

  it('dashboardCourses reads programProgress on a second device and reports unavailable on refusal', async () => {
    const program = mockProgram();
    const okRes = await loadDashboardCourses('u1', [], 'demo-prog', {
      getDocs: async () => [],
      loadClasses: async () => [],
      getProgram: async () => ({ status: 'found', program }),
      readLocalProgress: () => null,
      getDoc: async (ref) => {
        const p = ref?.path || '';
        if (p.includes('programProgress/demo-prog')) return snap(rawDoc('demo-prog', 600, [1]));
        return snap(null);
      }
    });
    expect(okRes.courses[0].progressUnavailable).toBe(false);
    expect(okRes.courses[0].summary.done).toBe(1);

    const failRes = await loadDashboardCourses('u1', [], 'demo-prog', {
      getDocs: async () => [],
      loadClasses: async () => [],
      getProgram: async () => ({ status: 'found', program }),
      readLocalProgress: () => null,
      getDoc: async (ref) => {
        const p = ref?.path || '';
        if (p.includes('programProgress/demo-prog')) throw new Error('permission-denied');
        return snap(null);
      }
    });
    expect(failRes.courses[0].progressUnavailable).toBe(true);
    expect(failRes.courses[0].summary).toBeNull();
  });

  it('learnerRow and classSummary mark progress unavailable instead of zero', () => {
    const row = learnerRow({
      user: { uid: 'u1', displayName: 'Alex', classIds: ['c1'], status: 'active' },
      stats: [],
      progress: [],
      progressUnavailable: true
    });
    expect(row.progressUnavailable).toBe(true);
    expect(row.flags.map((f) => f.id)).toContain('progress-unavailable');
    expect(row.flags.map((f) => f.id)).not.toContain('new');
    const summary = classSummary([row]);
    expect(summary.missionsDone).toBeNull();
    expect(summary.progressUnavailableCount).toBe(1);

    const realRow = learnerRow({
      user: { uid: 'u2', displayName: 'Bea', classIds: ['c1'], status: 'active' },
      progress: [{ id: `pbl-program-${PROGRAM_ID}`, data: rawDoc(PROGRAM_ID, Date.now(), [1]) }]
    });
    expect(realRow.programs[0].done).toBe(1);
    const mixed = classSummary([row, realRow]);
    expect(mixed.missionsDone).toBe(1);
    expect(mixed.progressUnavailableCount).toBe(1);
  });
});
