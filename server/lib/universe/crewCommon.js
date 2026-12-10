/**
 * Shared constants and privacy-safe classmate helpers for My Universe
 * Playground and Crew Relay routers.
 */

import { isSafeId } from './missions.js';
import { formatCoopStewardName } from '../../../src/features/universe/playground/playgroundModel.js';

export const CREW_MISSION_IDS = Object.freeze([
  'crew-storm-shelter',
  'crew-greenhouse-colony',
  'crew-ice-rescue',
  'crew-storm-grid'
]);
export const CREW_MISSION_ID_SET = new Set(CREW_MISSION_IDS);

export const CREW_ROLE_IDS = Object.freeze([
  'engineer',
  'scientist',
  'medic',
  'technologist',
  'designer',
  'navigator',
  'envoy'
]);
export const CREW_ROLE_ID_SET = new Set(CREW_ROLE_IDS);

export const MATHS_BAND_IDS = Object.freeze([
  'g4-5',
  'g6-7',
  'g8-9',
  'g10-12'
]);
export const MATHS_BAND_ID_SET = new Set(MATHS_BAND_IDS);

export { formatCoopStewardName };

/**
 * Returns verified classmate UIDs across all classes in caller.classDocsById,
 * excluding the caller and capped at 40.
 */
export function resolveVerifiedClassmateUids(caller) {
  if (!(caller?.classDocsById instanceof Map)) return [];
  const peers = new Set();
  for (const cDoc of caller.classDocsById.values()) {
    const learnerIds = Array.isArray(cDoc?.learnerIds) ? cDoc.learnerIds : [];
    for (const lid of learnerIds) {
      if (isSafeId(lid) && lid !== caller.uid) {
        peers.add(lid);
      }
    }
  }
  return Array.from(peers).slice(0, 40);
}

/**
 * Returns verified classmate UIDs for a single verified class of the caller,
 * excluding the caller and capped at 40.
 */
export function resolveVerifiedClassmatesForClass(caller, classId) {
  if (!(caller?.classDocsById instanceof Map) || !isSafeId(classId)) return [];
  const cDoc = caller.classDocsById.get(classId);
  if (!cDoc) return [];
  const learnerIds = Array.isArray(cDoc.learnerIds) ? cDoc.learnerIds : [];
  const peers = new Set();
  for (const lid of learnerIds) {
    if (isSafeId(lid) && lid !== caller.uid) {
      peers.add(lid);
    }
  }
  return Array.from(peers).slice(0, 40);
}
