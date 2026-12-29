/**
 * Who sees Skyline, the first screen for ages 15 to 18. Pure, tested in
 * tests/skyline.test.jsx.
 *
 * The server decides (GET /api/me, server/lib/layoutSelection.js). It answers
 * "older" for a learner whose staff-verified age or class is above Explorer's
 * range; this checks that it is also 15 to 18. A staff override of "existing"
 * keeps one learner on the current dashboard. Anything missing, unverified or
 * unexpected does the same. Explorer (11 to 14) is chosen first in App.jsx.
 */
import { CONTRACT_VERSION } from '../lowerSecondary/layoutSelector.js';

export const SKYLINE_MIN_AGE = 15;
export const SKYLINE_MAX_AGE = 18;
const inRange = (age) => Number.isInteger(age) && age >= SKYLINE_MIN_AGE && age <= SKYLINE_MAX_AGE;

/** { verified, design: 'skyline' } when the server's answer for this account allows Skyline, or null. */
export function readSkylineContract(session, uid) {
  const answer = session?.layoutSelection;
  if (!uid || !answer || typeof answer !== 'object' || session.uid !== uid) return null;
  if (answer.contractVersion !== CONTRACT_VERSION || answer.layout !== 'existing' || answer.reason !== 'older') return null;
  if (answer.verified !== true || answer.evidenceVerified !== true || answer.overrideBlocked !== false || answer.override != null) return null;
  const { age, ageRange } = answer;
  const fits = age !== undefined ? inRange(age) : inRange(ageRange?.min) && inRange(ageRange?.max) && ageRange.min <= ageRange.max;
  return fits ? { verified: true, design: 'skyline' } : null;
}

/** For made-up accounts: needs the local emulators and a build naming this account. A production build has neither. */
export function skylinePilot({ uid, emulators, uids = '' } = {}) {
  if (emulators !== true || !uid) return false;
  return String(uids).split(',').map((id) => id.trim()).filter(Boolean).includes(uid);
}

/** True when Skyline is this learner's design. Its menu then stays on every page. */
export const learnsInSkyline = ({ contract, pilot, role, isPrimary }) => (pilot === true || (contract?.verified === true && contract.design === 'skyline')) && role === 'student' && !isPrimary;

/** The Skyline screen replaces the front of My Dashboard only. Every other page keeps its own content. */
export const showsSkyline = ({ route, ...who }) => learnsInSkyline(who) && route?.screen === 'dashboard' && !route.section;
