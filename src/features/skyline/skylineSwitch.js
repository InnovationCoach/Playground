/**
 * Skyline is the learner experience for every age. Pure, tested in tests/skyline.test.jsx.
 *
 * The owner replaced the split by age on 2026-12-30: no age, class or missing answer
 * decides the design any more. The one exception is a staff choice of "existing" for
 * one learner (GET /api/me, server/lib/layoutSelection.js), which keeps the current
 * dashboard. The design gives no access: a primary account (`isPrimary`) keeps its own
 * limits inside Skyline, and every page keeps its own guard.
 */
import { CONTRACT_VERSION } from '../lowerSecondary/layoutSelector.js';

export const SKYLINE = Object.freeze({ design: 'skyline' });
export const CURRENT = Object.freeze({ design: 'current' });

/** The design for this account. Only a staff choice for this same account keeps the current dashboard. */
export function readDesign(session, uid) {
  const answer = session?.layoutSelection;
  const staffChoice = Boolean(uid) && session?.uid === uid && answer?.contractVersion === CONTRACT_VERSION
    && answer.layout === 'existing' && answer.reason === 'staff-override' && answer.override === 'existing';
  return staffChoice ? CURRENT : SKYLINE;
}

/** True when Skyline is this learner's design. Its menu then stays on every page. */
export const learnsInSkyline = ({ contract, role }) => role === 'student' && contract?.design !== 'current';

/** The Skyline screen replaces the front of My Dashboard. A primary account also gets it at the old dashboard's other sections, which show secondary work. */
export const showsSkyline = ({ route, isPrimary = false, ...who }) => learnsInSkyline(who) && route?.screen === 'dashboard' && (!route.section || (isPrimary && route.section !== 'universe'));

/** Creative Space. The old address for it was the dashboard's portfolio section. A primary account does not have it. */
export const showsCreative = ({ route, isPrimary = false, ...who }) => learnsInSkyline(who) && !isPrimary && route?.screen === 'dashboard' && ['creative', 'portfolio'].includes(route.section);

/** My Universe for everyone else in Skyline. */
export const showsUniverse = ({ route, isPrimary = false, ...who }) => learnsInSkyline(who) && !isPrimary && route?.screen === 'dashboard' && route.section === 'universe';

/** A primary account has its own, simpler My Universe page. */
export const showsYoungUniverse = ({ route, isPrimary = false, ...who }) => learnsInSkyline(who) && isPrimary && route?.screen === 'dashboard' && route.section === 'universe';
