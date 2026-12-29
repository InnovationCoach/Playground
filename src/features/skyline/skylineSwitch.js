/**
 * Who sees Skyline, the design for ages 12 to 18. Pure, tested in
 * tests/skyline.test.jsx.
 *
 * The server verifies the age (GET /api/me, server/lib/layoutSelection.js) and
 * answers "eligible" for 11 to 14 or "older" above that; this keeps the part that
 * is 12 to 18. It is asked before Explorer, which keeps the rest of 11 to 14: age
 * 11, a primary account, and a class whose range includes 11. A staff override
 * always wins: "lower-secondary" keeps one learner on Explorer and "existing" on
 * the current dashboard. Anything missing, unverified or unexpected is refused.
 *
 * The owner widened this from 15 to 18 on 2026-12-29, "for now". Setting
 * SKYLINE_MIN_AGE back to 15 gives ages 12 to 14 Explorer again.
 */
import { CONTRACT_VERSION } from '../lowerSecondary/layoutSelector.js';

export const SKYLINE_MIN_AGE = 12;
export const SKYLINE_MAX_AGE = 18;
const inRange = (age) => Number.isInteger(age) && age >= SKYLINE_MIN_AGE && age <= SKYLINE_MAX_AGE;

/** { verified, design: 'skyline' } when the server's answer for this account allows Skyline, or null. */
export function readSkylineContract(session, uid) {
  const answer = session?.layoutSelection;
  if (!uid || !answer || typeof answer !== 'object' || session.uid !== uid) return null;
  if (answer.contractVersion !== CONTRACT_VERSION) return null;
  const older = answer.layout === 'existing' && answer.reason === 'older';
  const younger = answer.layout === 'lower-secondary' && answer.reason === 'eligible' && answer.isPrimary === false;
  if (!older && !younger) return null;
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
