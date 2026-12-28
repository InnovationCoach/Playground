/**
 * Who sees Skyline, the first screen for ages 15 to 18. Pure, tested in
 * tests/skyline.test.jsx.
 *
 * It is off for everyone. The server has no 15 to 18 answer yet, so the only way
 * in is this pilot switch, which needs the local Firebase emulators, a build made
 * with VITE_SKYLINE_PILOT_UIDS and this account named in it. A production build
 * has neither. Explorer (ages 11 to 14) is chosen first in App.jsx and wins.
 */
export function skylinePilot({ uid, emulators, uids = '' } = {}) {
  if (emulators !== true || !uid) return false;
  return String(uids).split(',').map((id) => id.trim()).filter(Boolean).includes(uid);
}

/** Skyline replaces the front of My Dashboard only. Its other sections and every other page stay as they are. */
export function showsSkyline({ pilot, role, isPrimary, route }) {
  return pilot === true && role === 'student' && !isPrimary && route?.screen === 'dashboard' && !route.section;
}
