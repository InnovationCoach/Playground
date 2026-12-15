import { UNIVERSE_SEASON } from '../../shared/universe/index.js';

/** Wraps a fetch mock: answers the season check (GET /playground) and passes every other call through. */
export const withSeason = (fetchImpl, season = UNIVERSE_SEASON) => async (url, init) => (
  String(url).endsWith('/api/universe/playground')
    ? { ok: true, status: 200, json: async () => ({ season, state: null }) }
    : fetchImpl(url, init)
);
