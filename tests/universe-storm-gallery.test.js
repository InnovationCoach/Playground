import { describe, expect, it, vi } from 'vitest';
import { runStorm } from '../src/features/universe/playground/stormModel.js';
import {
  GALLERY_SITES, MAX_ITEMS, cleanLayout, cleanTags, createLocalGalleryStore, createRemoteGalleryStore, miniMap, rankGallery, sampleGallery, shareDraft
} from '../src/features/universe/playground/stormGallery.js';
import { compareLayouts, stormStory } from '../src/features/universe/playground/stormLessons.js';

const pod = (x, z) => ({ partId: 'shelter-pod', x, z, rot: 0 });
const frame = (x, z, rot = 0) => ({ partId: 'storm-frame', x, z, rot });

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

describe('storm gallery: what can be shared', () => {
  it('only planet sites have a gallery', () => {
    expect(GALLERY_SITES).toEqual(['sea', 'plain']);
  });

  it('cleans layouts and tags', () => {
    const items = [pod(4, 3), pod(4, 3), { partId: 'nope', x: 1, z: 1 }, pod(4, 4), pod(9, 0), { partId: 'storm-frame', x: 2, z: 2, rot: 5 }, { partId: 'shelter-pod', x: 1.5, z: 0 }];
    expect(cleanLayout(items)).toEqual([pod(4, 3), frame(2, 2, 1)]);
    const many = Array.from({ length: 81 }, (_, i) => ({ partId: 'corridor', x: i % 9, z: Math.floor(i / 9), rot: 0 }));
    expect(cleanLayout(many).length).toBeLessThanOrEqual(MAX_ITEMS);
    expect(cleanTags(['sea-wall', 'sea-wall', 'bogus', 'compact', 'spread-out'])).toEqual(['sea-wall', 'compact']);
  });

  it('builds a share draft with no author fields', () => {
    const storm = runStorm([pod(4, 3)], { site: 'sea', windFrom: 'E' });
    const d = shareDraft({ planetId: 'thalassa', site: 'sea', items: [pod(4, 3)], tags: ['sea-wall'], storm });
    expect(d).toEqual({ planetId: 'thalassa', site: 'sea', items: [pod(4, 3)], tags: ['sea-wall'], testedWind: 'E', testedScore: storm.score });
    expect(shareDraft({ site: 'ridge', items: [pod(4, 3)] })).toBeNull();
    expect(shareDraft({ site: 'sea', items: [] })).toBeNull();
  });

  it('draws a mini map', () => {
    const m = miniMap([frame(4, 2, 1), pod(4, 3), { partId: 'corridor', x: 3, z: 4, rot: 0 }]);
    expect(m[4][4].kind).toBe('pad');
    expect(m[2][4]).toMatchObject({ kind: 'frame', rot: 1 });
    expect(m[3][4].kind).toBe('pod');
    expect(m[4][3].kind).toBe('part');
    expect(m[0][0].kind).toBe('empty');
  });
});

describe('storm gallery: fair ranking', () => {
  it('scores every layout in the viewer\'s storm, best first, and marks mine', () => {
    const entries = [
      { id: 'a', authorId: 'u1', authorName: 'Ava R.', site: 'sea', items: [pod(4, 3)], sharedAt: 1 },
      { id: 'b', authorId: 'me', authorName: 'Me', site: 'sea', items: [pod(4, 3), frame(3, 2), frame(4, 2), frame(5, 2)], sharedAt: 2 },
      { id: 'c', authorId: 'u2', authorName: 'Leo M.', site: 'plain', items: [pod(4, 3)], sharedAt: 3 }
    ];
    const ranked = rankGallery(entries, { site: 'sea', windFrom: 'N', meId: 'me' });
    expect(ranked.map((e) => e.id)).toEqual(['b', 'a']);
    expect(ranked[0].mine).toBe(true);
    expect(ranked[0].score).toBe(runStorm(entries[1].items, { site: 'sea', windFrom: 'N' }).score);
    expect(ranked[0].frames).toBe(3);
    // A stored score is never trusted: the same layout in a south wind scores differently.
    const south = rankGallery(entries, { site: 'sea', windFrom: 'S', meId: 'me' });
    expect(south.find((e) => e.id === 'b').score).toBeLessThan(ranked[0].score);
  });

  it('lists real shelters before layouts with only a base score', () => {
    const entries = [
      { id: 'base', authorId: 'u1', site: 'plain', items: [{ partId: 'corridor', x: 4, z: 3, rot: 0 }] },
      { id: 'shelter', authorId: 'u2', site: 'plain', items: [pod(1, 1)] }
    ];
    const ranked = rankGallery(entries, { site: 'plain', windFrom: 'N' });
    expect(ranked.map((e) => e.scoreLabel)).toEqual(['Shelter score', 'Base score']);
  });

  it('a gallery layout used as Layout A shows the author in the story', () => {
    const cmp = { ...compareLayouts([pod(4, 3)], [pod(4, 3), frame(4, 2)], { site: 'sea', windFrom: 'N' }), from: 'Ava R.' };
    const res = runStorm([pod(4, 3), frame(4, 2)], { site: 'sea', windFrom: 'N' });
    expect(stormStory(res, { compare: cmp }).find((p) => p.id === 'compare').text).toMatch(/Layout A \(Ava R\.'s layout\)/);
  });
});

describe('storm gallery: stores', () => {
  it('the preview store starts with sample classmates and keeps one entry per site for me', async () => {
    const store = createLocalGalleryStore({ storage: memory(), me: { id: 'me', name: 'Sam' } });
    expect((await store.list('sea')).entries.every((e) => e.sample)).toBe(true);
    expect(sampleGallery().every((e) => cleanLayout(e.items).length === e.items.length)).toBe(true);
    const draft = shareDraft({ site: 'sea', items: [pod(4, 3)], tags: [] });
    await store.share(draft);
    await store.share({ ...draft, items: [pod(4, 5)] });
    const mine = (await store.list('sea')).entries.filter((e) => e.authorId === 'me');
    expect(mine).toHaveLength(1);
    expect(mine[0].items).toEqual([pod(4, 5)]);
    expect(mine[0].authorName).toBe('Sam');
    await store.remove('sea');
    expect((await store.list('sea')).entries.some((e) => e.authorId === 'me')).toBe(false);
  });

  it('the remote store calls the class API and reports when it is not switched on', async () => {
    const auth = { currentUser: { getIdToken: async () => 'tok' } };
    const off = createRemoteGalleryStore({ auth, fetchImpl: vi.fn(async () => ({ status: 404, ok: false })) });
    expect(await off.list('sea')).toEqual({ status: 'unavailable', entries: [] });
    const fetchImpl = vi.fn(async () => ({ status: 200, ok: true, json: async () => ({ entries: [{ id: 'x' }], entry: { id: 'y' } }) }));
    const on = createRemoteGalleryStore({ auth, baseUrl: 'https://api.test', fetchImpl });
    expect((await on.list('plain')).entries).toEqual([{ id: 'x' }]);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.test/api/universe/storm-gallery?site=plain');
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
    const shared = await on.share(shareDraft({ site: 'plain', items: [pod(4, 3)] }));
    expect(shared).toEqual({ status: 'ok', entry: { id: 'y' } });
    expect(fetchImpl.mock.calls[1][1].method).toBe('POST');
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body).entry.site).toBe('plain');
    await on.remove('plain');
    expect(fetchImpl.mock.calls[2][0]).toBe('https://api.test/api/universe/storm-gallery/mine?site=plain');
    const signedOut = createRemoteGalleryStore({ auth: { currentUser: null }, fetchImpl });
    expect((await signedOut.list('sea')).status).toBe('unavailable');
  });
});
