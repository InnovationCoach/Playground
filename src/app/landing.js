import { hrefFor, parseRoute } from './routes.js';

/** The sign-in and welcome pages are ways in, not places a signed-in person asked for. */
export const askedFor = (openedHash) => (['login', 'landing'].includes(parseRoute(openedHash)?.screen) ? '' : openedHash);

/** Keep requested deep links; only choose a default when no screen was requested. */
export function signInDestination(role, isPrimary, openedHash) {
  if (isPrimary || parseRoute(askedFor(openedHash))) return null;
  if (role === 'student') return hrefFor.dashboard();
  if (role === 'teacher' || role === 'coach') return hrefFor.coach();
  return hrefFor.spark();
}

/** Destination when an already-signed-in user is still sitting on #/login. */
export function signedInAuthScreenRedirect(role, routeScreen) {
  if (!role || routeScreen !== 'login') return null;
  if (role === 'student') return hrefFor.dashboard();
  if (role === 'teacher' || role === 'coach') return hrefFor.coach();
  return hrefFor.spark();
}
