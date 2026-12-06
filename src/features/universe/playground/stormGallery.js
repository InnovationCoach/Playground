/**
 * Phase 4 of the storm test: a class gallery of storm shelters.
 *
 *  - A learner shares the layout that just faced a storm, with up to 2 "what I tried" tags.
 *    Tags come from a fixed list, so there is no free text to moderate.
 *  - Classmates browse the gallery for the same site (sea platform or lava plain).
 *    Every layout is scored again in the viewer's next forecast storm on the viewer's
 *    own ground, so the ranking is a fair test and nobody's stored score is trusted.
 *  - "Use as Layout A" puts a classmate's layout into the phase 3 compare. It is never
 *    placed on the learner's ground, so it needs none of their parts.
 *
 * Stores:
 *  - createLocalGalleryStore: localStorage on this device, with synthetic sample entries
 *    for the preview. Used by previews and tests only.
 *  - createRemoteGalleryStore: the class API in docs/UNIVERSE-STORM-GALLERY-CONTRACT-FOR-GEMINI.md.
 *    Until the server has it, the first call returns 404 and the store reports `unavailable`.
 *
 * No React here. No credits. Names are first name plus last initial at most.
 */
import { API_CONTRACT_VERSION } from '../../../../shared/universe/index.js';
import { GRID_SIZE, PAD_CELL, partById } from './buildBay.js';
import { STORM_SITES, WIND_DIRS, runStorm } from './stormModel.js';

export const GALLERY_TAGS = [
  { id: 'frames-across', label: 'Frames across the wind' },
  { id: 'sea-wall', label: 'A wall on the windward edge' },
  { id: 'joined-pad', label: 'Everything joined to the pad' },
  { id: 'pods-behind', label: 'Pods behind other parts' },
  { id: 'high-ground', label: 'Kept off the low ground' },
  { id: 'compact', label: 'Built close together' },
  { id: 'spread-out', label: 'Spread out' },
  { id: 'all-winds', label: 'Ready for any wind' }
];
export const MAX_TAGS = 2;
export const MAX_ITEMS = 80;
export const GALLERY_SITES = Object.values(STORM_SITES).filter((s) => s.planet).map((s) => s.id);

const tagIds = new Set(GALLERY_TAGS.map((t) => t.id));

/** Keeps only real parts on real plots (not the pad), one per plot, and at most 80. */
export function cleanLayout(items) {
  const seen = new Set();
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const x = Number(it?.x), z = Number(it?.z);
    if (!partById(it?.partId) || !Number.isInteger(x) || !Number.isInteger(z)) continue;
    if (x < 0 || z < 0 || x >= GRID_SIZE || z >= GRID_SIZE || (x === PAD_CELL.x && z === PAD_CELL.z)) continue;
    const k = `${x},${z}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ partId: it.partId, x, z, rot: ((Number(it.rot) || 0) % 4 + 4) % 4 });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

export function cleanTags(tags) {
  return [...new Set((Array.isArray(tags) ? tags : []).filter((t) => tagIds.has(t)))].slice(0, MAX_TAGS);
}

export const tagLabel = (id) => GALLERY_TAGS.find((t) => t.id === id)?.label || id;

/**
 * What the client sends when sharing. The server sets the id, author and time itself.
 * `storm` is the storm the layout just faced; it is shown as "tested in a storm from …".
 */
export function shareDraft({ planetId, site, items, tags, storm }) {
  if (!GALLERY_SITES.includes(site)) return null;
  const layout = cleanLayout(items);
  if (!layout.length) return null;
  return {
    planetId: String(planetId || ''),
    site,
    items: layout,
    tags: cleanTags(tags),
    testedWind: WIND_DIRS[storm?.windFrom] ? storm.windFrom : null,
    testedScore: Number.isFinite(storm?.score) ? Math.round(storm.score) : null
  };
}

/**
 * Gallery cards for one site, each scored in the viewer's next storm on the viewer's ground.
 * Layouts with storm shelter pods come first, then best score first; ties keep the newest first.
 * The viewer's own entry is marked.
 */
const shelterFirst = (e) => (e.scoreLabel === 'Shelter score' ? 0 : 1);

export function rankGallery(entries, { site, windFrom, heights = null, meId = null }) {
  return (entries || [])
    .filter((e) => e && e.site === site)
    .map((e) => {
      const items = cleanLayout(e.items);
      const storm = runStorm(items, { site, windFrom, heights });
      return {
        ...e, items, mine: Boolean(meId && e.authorId === meId),
        score: storm.score, scoreLabel: storm.scoreLabel, worst: storm.worst,
        parts: items.length, frames: items.filter((it) => it.partId === 'storm-frame').length,
        pods: items.filter((it) => it.partId === 'shelter-pod').length
      };
    })
    // Shelter scores and base scores measure different things, so real shelters (with pods) come first.
    .sort((a, b) => shelterFirst(a) - shelterFirst(b) || (b.score ?? -1) - (a.score ?? -1) || (b.sharedAt || 0) - (a.sharedAt || 0));
}

/** A tiny map of a layout for a gallery card: GRID_SIZE rows of cells. */
export function miniMap(items) {
  const at = new Map(cleanLayout(items).map((it) => [`${it.x},${it.z}`, it]));
  return Array.from({ length: GRID_SIZE }, (_, z) => Array.from({ length: GRID_SIZE }, (_, x) => {
    if (x === PAD_CELL.x && z === PAD_CELL.z) return { kind: 'pad' };
    const it = at.get(`${x},${z}`);
    if (!it) return { kind: 'empty' };
    const kind = it.partId === 'storm-frame' ? 'frame' : it.partId === 'shelter-pod' ? 'pod' : 'part';
    return { kind, name: partById(it.partId).name, rot: it.rot };
  }));
}

/* ---------- stores ---------- */

const SAMPLE_AUTHORS = [['sample-ava', 'Ava R.'], ['sample-leo', 'Leo M.'], ['sample-noor', 'Noor S.'], ['sample-kai', 'Kai T.']];
const f = (x, z, rot = 0) => ({ partId: 'storm-frame', x, z, rot });
const p = (x, z) => ({ partId: 'shelter-pod', x, z, rot: 0 });
const c = (x, z, rot = 0) => ({ partId: 'corridor', x, z, rot });
const pod = (x, z) => ({ partId: 'crew-pod', x, z, rot: 0 });

/** Synthetic entries so the preview gallery is not empty. Clearly sample names, no real learners. */
export function sampleGallery(now = Date.now()) {
  const layouts = [
    { site: 'sea', tags: ['sea-wall', 'pods-behind'], items: [f(3, 2), f(4, 2), f(5, 2), p(4, 3), p(3, 3), p(5, 3), c(3, 4), c(5, 4)] },
    { site: 'sea', tags: ['spread-out'], items: [p(1, 1), p(7, 1), p(1, 7), p(7, 7), pod(4, 3)] },
    { site: 'plain', tags: ['frames-across', 'joined-pad'], items: [f(3, 2), f(4, 2), f(5, 2), c(4, 3), p(3, 3), p(5, 3), c(3, 4), p(2, 4)] },
    { site: 'plain', tags: ['compact', 'all-winds'], items: [c(4, 3), c(3, 4), c(5, 4), c(4, 5), p(3, 3), p(5, 3), p(3, 5), p(5, 5), f(4, 2), f(6, 4, 1)] }
  ];
  return layouts.map((l, i) => ({
    id: `sample-${i + 1}`, authorId: SAMPLE_AUTHORS[i][0], authorName: SAMPLE_AUTHORS[i][1], planetId: l.site === 'sea' ? 'thalassa' : 'ignis',
    site: l.site, items: l.items, tags: l.tags, testedWind: 'N', testedScore: null, sharedAt: now - (i + 1) * 3600_000, sample: true
  }));
}

/**
 * Device-only gallery for previews and tests. One entry per author and site:
 * sharing again replaces the old one.
 */
export function createLocalGalleryStore({ storage = globalThis.localStorage, key = 'spark_universe_storm_gallery_preview', samples = true, me = { id: 'preview-me', name: 'You' } } = {}) {
  const read = () => {
    try { const v = JSON.parse(storage?.getItem(key) || 'null'); if (Array.isArray(v)) return v; } catch { /* ignore */ }
    return samples ? sampleGallery() : [];
  };
  const write = (list) => { try { storage?.setItem(key, JSON.stringify(list)); } catch { /* ignore */ } };
  return {
    kind: 'local',
    async list(site) { return { status: 'ok', entries: read().filter((e) => !site || e.site === site) }; },
    async share(draft) {
      if (!draft) return { status: 'error' };
      const entry = { ...draft, id: `local-${me.id}-${draft.site}`, authorId: me.id, authorName: me.name, sharedAt: Date.now() };
      write([entry, ...read().filter((e) => !(e.authorId === me.id && e.site === draft.site))]);
      return { status: 'ok', entry };
    },
    async remove(site) {
      write(read().filter((e) => !(e.authorId === me.id && e.site === site)));
      return { status: 'ok' };
    }
  };
}

/** The class gallery API. A 404 means it is not switched on yet for this class. */
export function createRemoteGalleryStore({ auth, baseUrl = '', fetchImpl = globalThis.fetch } = {}) {
  const headers = async () => {
    const token = await auth?.currentUser?.getIdToken?.();
    if (!token) return null;
    return { 'Content-Type': 'application/json', 'X-Universe-Contract-Version': API_CONTRACT_VERSION, Authorization: `Bearer ${token}` };
  };
  const call = async (path, init = {}) => {
    try {
      const h = await headers();
      if (!h) return { status: 'unavailable' };
      const res = await fetchImpl(`${baseUrl}/api/universe/storm-gallery${path}`, { ...init, headers: h });
      if (res.status === 404) return { status: 'unavailable' };
      if (!res.ok) return { status: 'error' };
      return { status: 'ok', data: await res.json().catch(() => ({})) };
    } catch {
      return { status: 'error' };
    }
  };
  return {
    kind: 'remote',
    async list(site) {
      const r = await call(`?site=${encodeURIComponent(site)}`);
      return r.status === 'ok' ? { status: 'ok', entries: Array.isArray(r.data?.entries) ? r.data.entries : [] } : { status: r.status, entries: [] };
    },
    async share(draft) {
      if (!draft) return { status: 'error' };
      const r = await call('', { method: 'POST', body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION, entry: draft }) });
      return r.status === 'ok' ? { status: 'ok', entry: r.data?.entry || null } : { status: r.status };
    },
    async remove(site) {
      const r = await call(`/mine?site=${encodeURIComponent(site)}`, { method: 'DELETE', body: JSON.stringify({ contractVersion: API_CONTRACT_VERSION }) });
      return { status: r.status };
    }
  };
}
