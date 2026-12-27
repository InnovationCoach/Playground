/**
 * My Universe progress for screens outside the explorer. Read only: it never
 * saves, so opening the dashboard can't change a learner's Universe.
 */
import { CREW_GALAXIES } from './crewMissions.js';
import { galaxyProgress, journeyPlanet } from './journey.js';
import { loadPlaygroundState, mergeRemotePlaygroundState } from './playgroundModel.js';
import { loadRemotePlaygroundState } from './playgroundClient.js';

const nameOf = (id) => id.charAt(0).toUpperCase() + id.slice(1);

/** One row per planet with at least one finished mission. A damaged planet is skipped, not guessed. */
export function summariseUniverse(state) {
  const planets = CREW_GALAXIES.flatMap(({ galaxyId }) => {
    try {
      const { doneCount, total, next } = galaxyProgress(state, galaxyId);
      const id = journeyPlanet(galaxyId);
      return doneCount ? [{ id, name: nameOf(id), done: doneCount, total, next: next?.title || null }] : [];
    } catch { return []; }
  });
  return { planets };
}

export const readLocalUniverse = (uid) => summariseUniverse(loadPlaygroundState(uid));

export async function readUniverse(uid, auth) {
  let unavailable = false;
  const remote = await loadRemotePlaygroundState({ auth, onUnavailable: () => { unavailable = true; } });
  if (unavailable) return { ...readLocalUniverse(uid), unavailable };
  try { return summariseUniverse(mergeRemotePlaygroundState(loadPlaygroundState(uid), remote)); } catch { return readLocalUniverse(uid); }
}
