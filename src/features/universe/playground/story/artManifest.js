/**
 * Checks for the comic art manifest (art-manifest.json): every shipped image must say where it came
 * from and whether a person has approved it. Pure functions, so tests and the review page share them.
 * Rules: docs/UNIVERSE-COMIC-CHARACTER-BIBLE.md.
 */
import { CHARACTER_ART, PANEL_ART, SCENE_ART } from './storyArt.js';

export const ART_KINDS = ['portrait', 'scene', 'panel', 'sheet'];
export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'];

/**
 * Words that must never appear in a prompt or note: real franchises and studios. Names that are also
 * everyday phrases (such as one franchise called "one piece") are left out, because they would flag
 * ordinary prompts; the person reviewing each image still checks for those.
 */
export const BANNED_ART_WORDS = [
  'marvel', 'dc comics', 'disney', 'pixar', 'dreamworks', 'ghibli', 'avengers', 'spider-man', 'spiderman',
  'iron man', 'batman', 'superman', 'naruto', 'dragon ball', 'pokemon', 'pokémon', 'star wars', 'nintendo'
];

const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Whole words or phrases only, so "marvellous" or "iron mantle" are not flagged. Letters
// with accents count as word characters, so "pokémon" still matches as one word.
const BANNED_RE = BANNED_ART_WORDS.map((w) => [w, new RegExp(`(?<![\\p{L}\\p{N}])${escape(w)}(?![\\p{L}\\p{N}])`, 'iu')]);

/** The banned franchise words that appear as whole words or phrases in `text`. */
export function bannedWordsIn(text) {
  return BANNED_RE.filter(([, re]) => re.test(text || '')).map(([w]) => w);
}

const SHIPPED_PREFIX = '/cosmos/story/';
const SHEET_PREFIX = 'tools/story-art/sheets/';

/** Problems with the manifest's shape and content. An empty list means it is well formed. */
export function manifestProblems(manifest) {
  const out = [];
  const ids = new Set();
  const files = new Set();
  for (const a of manifest?.assets || []) {
    const at = a?.id || '(no id)';
    if (!a?.id) out.push('An asset has no id.');
    else if (ids.has(a.id)) out.push(`${at}: duplicate id.`);
    ids.add(a?.id);
    if (!ART_KINDS.includes(a?.kind)) out.push(`${at}: kind must be one of ${ART_KINDS.join(', ')}.`);
    if (!REVIEW_STATUSES.includes(a?.reviewStatus)) out.push(`${at}: reviewStatus must be one of ${REVIEW_STATUSES.join(', ')}.`);
    if (typeof a?.file !== 'string' || !a.file.endsWith('.webp')) out.push(`${at}: file must be a .webp path.`);
    else {
      if (files.has(a.file)) out.push(`${at}: file is listed twice.`);
      files.add(a.file);
      if (a.kind === 'sheet' ? !a.file.startsWith(SHEET_PREFIX) : !a.file.startsWith(SHIPPED_PREFIX)) {
        out.push(`${at}: ${a.kind === 'sheet' ? `sheets live in ${SHEET_PREFIX}` : `shipped art lives in ${SHIPPED_PREFIX}`}.`);
      }
    }
    if (a?.reviewStatus === 'approved') {
      if (!a.approvedBy || !a.approvedAt) out.push(`${at}: approved art needs approvedBy and approvedAt.`);
      if (!a.model || !a.prompt) out.push(`${at}: approved art needs the model and prompt it was made with.`);
    }
    for (const w of bannedWordsIn(`${a?.prompt || ''} ${a?.notes || ''}`)) out.push(`${at}: mentions "${w}". Prompts must not name real franchises.`);
  }
  return out;
}

/** Every image path the player can load, so each can be matched to a manifest entry. */
export function referencedArt() {
  const panels = Object.values(PANEL_ART).flatMap((byPanel) => Object.values(byPanel));
  return [...Object.values(CHARACTER_ART).map((c) => c.src), ...Object.values(SCENE_ART).map((s) => s.src), ...panels];
}

/** PANEL_ART keys that do not point at a real panel of a real story. */
export function badPanelKeys(stories) {
  const out = [];
  for (const [storyId, byPanel] of Object.entries(PANEL_ART)) {
    const story = stories.find((s) => s.storyId === storyId);
    for (const key of Object.keys(byPanel)) {
      const m = /^(.+)-(\d+)$/.exec(key);
      const scene = m && story?.scenes?.[m[1]];
      if (!scene || Number(m[2]) < 1 || Number(m[2]) > scene.panels.length) out.push(`${storyId}/${key}`);
    }
  }
  return out;
}

/** What stops the art from being released: anything shipped that a person has not approved. */
export function releaseBlockers(manifest) {
  return (manifest?.assets || [])
    .filter((a) => a.kind !== 'sheet' && a.reviewStatus !== 'approved')
    .map((a) => `${a.id}: ${a.reviewStatus === 'rejected' ? 'rejected, replace it' : 'not approved yet'}`);
}
