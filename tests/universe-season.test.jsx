// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNIVERSE_SEASON } from '../shared/universe/index.js';
import { hasSeenUniverseIntro } from '../src/features/universe/playground/UniverseOnboardingModal.jsx';
import { initialPlaygroundState, loadPlaygroundState, savePlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { hasSeenOriginComic } from '../src/features/universe/playground/story/originComic.js';

const uid = 'season-learner';
const oldKey = `spark_universe_playground_v1_${uid}`;
const oldState = {
  ...initialPlaygroundState('ignis'),
  credits: 900,
  mathsSolved: ['x'],
  crewMissions: { 'crew-storm-shelter': { status: 'success', attempts: 2 } },
  journey: { landed: { thalassa: true }, accommodations: { tts: true, calmVisuals: true } }
};
const auth = { currentUser: { getIdToken: async () => 'tok' } };
const server = (season, state) => vi.fn(async (url, init) => ({
  ok: true, status: 200, json: async () => (init?.method ? { ok: true, state } : { season, state })
}));
const writes = (f) => f.mock.calls.filter(([, init]) => init?.method);

let client;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules(); // the season check is remembered per page load
  client = await import('../src/features/universe/playground/playgroundClient.js');
});
afterEach(() => vi.unstubAllGlobals());

describe('My Universe season 2 on the device', () => {
  it('starts a returning learner again, keeping only comfort settings', () => {
    localStorage.setItem(oldKey, JSON.stringify(oldState));
    expect(loadPlaygroundState(uid)).toEqual({ ...initialPlaygroundState('thalassa'), journey: { accommodations: oldState.journey.accommodations } });
    expect(JSON.parse(localStorage.getItem(oldKey))).toEqual(oldState);
  });

  it('keeps season 2 progress on later visits and survives an unreadable old copy', () => {
    localStorage.setItem(oldKey, '{broken');
    const fresh = loadPlaygroundState(uid);
    expect(fresh).toEqual(initialPlaygroundState('thalassa'));
    savePlaygroundState(uid, { ...fresh, credits: 145 });
    expect(loadPlaygroundState(uid).credits).toBe(145);
  });

  it('shows the intro and origin comic again', () => {
    localStorage.setItem(`spark_universe_intro_seen_v1_${uid}`, '1');
    localStorage.setItem(`spark_universe_origin_2060_v2_${uid}`, '1');
    expect(hasSeenUniverseIntro(uid)).toBe(false);
    expect(hasSeenOriginComic(loadPlaygroundState(uid), uid)).toBe(false);
  });
});

describe('My Universe season 2 and the server', () => {
  it.each([undefined, UNIVERSE_SEASON - 1])('never loads from or writes to a server on season %s', async (season) => {
    const f = server(season, oldState);
    vi.stubGlobal('fetch', f);
    expect(await client.loadRemotePlaygroundState({ auth })).toBeNull();
    expect(await client.saveRemotePlaygroundState({ auth, state: initialPlaygroundState() })).toBe(false);
    expect(await client.sendCoopAidRemote({ auth, targetPlanetId: 'ignis' })).toBeNull();
    expect(await client.runWeeklyEventRemote({ auth, planetIds: ['ignis'] })).toEqual({ status: 'unavailable' });
    expect(await client.sendHazardAidRemote({ auth, targetPlanetId: 'ignis' })).toEqual({ status: 'unavailable' });
    expect(writes(f)).toHaveLength(0);
  });

  it('loads and saves once the server is on season 2, and sends the season with every write', async () => {
    const state = { ...initialPlaygroundState(), credits: 130 };
    const f = server(UNIVERSE_SEASON, state);
    vi.stubGlobal('fetch', f);
    expect(await client.loadRemotePlaygroundState({ auth })).toEqual(state);
    expect(await client.saveRemotePlaygroundState({ auth, state })).toBe(true);
    await client.sendCoopAidRemote({ auth, targetPlanetId: 'ignis', targetPeerId: 'p1' });
    await client.runWeeklyEventRemote({ auth, planetIds: ['ignis'] });
    await client.sendHazardAidRemote({ auth, targetPlanetId: 'ignis' });
    expect(writes(f)).toHaveLength(4);
    for (const [, init] of writes(f)) expect(JSON.parse(init.body).season).toBe(UNIVERSE_SEASON);
  });
});
