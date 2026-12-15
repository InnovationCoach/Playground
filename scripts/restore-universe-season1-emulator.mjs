/**
 * Emulator-Only Restore Utility for Archived My Universe Season 1 Playground Records.
 *
 * Strictly refuses to run unless pointed at a local Firestore emulator (`127.0.0.1` / `localhost`)
 * on a `demo-*` project with no `GOOGLE_APPLICATION_CREDENTIALS`. Never touches production.
 *
 * Usage (CLI):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 GCLOUD_PROJECT=demo-hearisland-rules \
 *     node scripts/restore-universe-season1-emulator.mjs --org <orgId> --uid <uid> [--season 1]
 */

import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { isSafeId } from '../server/lib/universe/missions.js';
import { playgroundArchiveDocRef, playgroundDocRef } from '../server/lib/universe/season.js';

export function assertEmulatorOnlyEnvironment(env = process.env) {
  const firestoreHost = String(env.FIRESTORE_EMULATOR_HOST || '').trim();
  const projectId = String(env.GCLOUD_PROJECT || env.GOOGLE_CLOUD_PROJECT || '').trim();
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(firestoreHost)) {
    throw new Error(
      `Emulator safety guard: FIRESTORE_EMULATOR_HOST must be localhost/127.0.0.1:<port>, got "${firestoreHost}".`
    );
  }
  if (!/^demo-[a-z0-9-]+$/.test(projectId)) {
    throw new Error(
      `Emulator safety guard: GCLOUD_PROJECT / GOOGLE_CLOUD_PROJECT must start with "demo-", got "${projectId}".`
    );
  }
  if (env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error(
      'Emulator safety guard: GOOGLE_APPLICATION_CREDENTIALS must not be set when running emulator restore.'
    );
  }
  return { firestoreHost, projectId };
}

/**
 * Restores `orgs/{orgId}/universePlaygroundArchive/{uid}_s{priorSeason}` back into
 * `orgs/{orgId}/universePlayground/{uid}` (stripping archive metadata while keeping
 * the archive document intact). Runs strictly inside the Firestore emulator.
 */
export async function restoreArchivedPlaygroundRecord(
  db,
  { orgId, uid, priorSeason = 1, env = process.env } = {}
) {
  assertEmulatorOnlyEnvironment(env);
  if (!isSafeId(orgId) || !isSafeId(uid)) {
    throw new Error('Valid orgId and uid are required.');
  }
  if (!Number.isInteger(priorSeason) || priorSeason < 1) {
    throw new Error('priorSeason must be a positive integer.');
  }

  const archiveId = `${uid}_s${priorSeason}`;
  const archiveRef = playgroundArchiveDocRef(db, orgId, archiveId);
  const liveRef = playgroundDocRef(db, orgId, uid);

  return db.runTransaction(async (transaction) => {
    const archiveSnap = await transaction.get(archiveRef);
    if (!archiveSnap.exists) {
      return { ok: false, reason: 'archive-not-found', archiveId };
    }
    const raw = archiveSnap.data() || {};
    const {
      archivedAt: _a,
      archivedAtTs: _b,
      archivedFromSeason: _c,
      ...restored
    } = raw;
    transaction.set(liveRef, restored);
    return { ok: true, archiveId, restored };
  });
}

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--org') args.orgId = argv[++i];
    else if (flag === '--uid') args.uid = argv[++i];
    else if (flag === '--season') args.priorSeason = Number(argv[++i]);
  }
  return args;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { projectId } = assertEmulatorOnlyEnvironment();
  const { orgId, uid, priorSeason = 1 } = parseCliArgs(process.argv.slice(2));
  const appName = 'universe-season1-restore-emulator';
  const existing = getApps().find((a) => a.name === appName);
  const app = existing || initializeApp({ projectId }, appName);
  try {
    const db = getFirestore(app);
    const result = await restoreArchivedPlaygroundRecord(db, { orgId, uid, priorSeason });
    console.log(JSON.stringify({ ok: result.ok, archiveId: result.archiveId, reason: result.reason || null }));
    if (!result.ok) process.exitCode = 1;
  } finally {
    await deleteApp(app);
  }
}
