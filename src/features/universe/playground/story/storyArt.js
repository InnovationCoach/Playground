/**
 * Static comic-book artwork manifest for My Universe stories.
 * Each AI crew role and Mission Control has a character portrait; each scene mood has a widescreen illustration.
 * Every crew role, whoever holds it, shows that role's hero portrait; learners keep their own names.
 * Both SceneArt and StoryPlayer fall back gracefully to SVG/icons if an image fails to load.
 */

/**
 * Images a person has approved, by served path. Learners only ever see these; anything else falls
 * back to the SVG scene or the role badge. Keep it in step with the `approved` entries in
 * art-manifest.json (a test checks both ways). Approving art means adding it here, in a reviewed change.
 */
export const APPROVED_ART = new Set([
  '/cosmos/story/characters/engineer.webp',
  '/cosmos/story/characters/scientist.webp',
  '/cosmos/story/characters/medic.webp',
  '/cosmos/story/characters/technologist.webp',
  '/cosmos/story/characters/designer.webp',
  '/cosmos/story/characters/navigator.webp',
  '/cosmos/story/characters/envoy.webp',
  '/cosmos/story/characters/control.webp',
  '/cosmos/story/scenes/radio.webp',
  '/cosmos/story/scenes/storm.webp',
  '/cosmos/story/scenes/map.webp',
  '/cosmos/story/scenes/base.webp',
  '/cosmos/story/scenes/dawn.webp',
  '/cosmos/story/panels/crew-storm-shelter/s1-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s1-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s2-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s2-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s3-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s3-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s4-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s5-ridge-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s5-quarry-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s6-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s6-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s7-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s8-fail-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s8-fail-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s8-win-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s8-win-2.webp',
  '/cosmos/story/panels/crew-storm-shelter/s8-win-3.webp',
  '/cosmos/story/panels/crew-storm-shelter/s9-1.webp',
  '/cosmos/story/panels/crew-storm-shelter/s9-2.webp'
]);

let reviewMode = false;

/**
 * Preview harnesses only: show art that is still pending review, so it can be looked at in place.
 * The app never calls this.
 */
export function setArtReviewMode(on) {
  reviewMode = Boolean(on);
}

/** `src` if a learner may see it (approved, or the preview is in review mode), else null. */
export function servableArt(src) {
  if (!src) return null;
  return reviewMode || APPROVED_ART.has(src) ? src : null;
}

export const CHARACTER_ART = {
  engineer: {
    id: 'engineer',
    heroName: 'Kai',
    roleTitle: 'Engineer',
    color: '#f59e0b',
    accent: '#fde68a',
    tagline: 'Builds frames that never bend',
    src: '/cosmos/story/characters/engineer.webp'
  },
  scientist: {
    id: 'scientist',
    heroName: 'Mira',
    roleTitle: 'Scientist',
    color: '#22c55e',
    accent: '#bbf7d0',
    tagline: 'Reads the storm before it hits',
    src: '/cosmos/story/characters/scientist.webp'
  },
  medic: {
    id: 'medic',
    heroName: 'Nira',
    roleTitle: 'Health Officer',
    color: '#f43f5e',
    accent: '#fecdd3',
    tagline: 'Keeps every crewmate breathing easy',
    src: '/cosmos/story/characters/medic.webp'
  },
  technologist: {
    id: 'technologist',
    heroName: 'Byte',
    roleTitle: 'Systems Technologist',
    color: '#22d3ee',
    accent: '#cffafe',
    tagline: 'Keeps every sensor online',
    src: '/cosmos/story/characters/technologist.webp'
  },
  designer: {
    id: 'designer',
    heroName: 'Juno',
    roleTitle: 'Designer',
    color: '#f472b6',
    accent: '#fbcfe8',
    tagline: 'Turns scale plans into shelter',
    src: '/cosmos/story/characters/designer.webp'
  },
  navigator: {
    id: 'navigator',
    heroName: 'Orin',
    roleTitle: 'Navigator',
    color: '#60a5fa',
    accent: '#bfdbfe',
    tagline: 'Charts the safest route home',
    src: '/cosmos/story/characters/navigator.webp'
  },
  envoy: {
    id: 'envoy',
    heroName: 'Sela',
    roleTitle: 'Community Envoy',
    color: '#a78bfa',
    accent: '#ddd6fe',
    tagline: 'Leaves no settler behind',
    src: '/cosmos/story/characters/envoy.webp'
  },
  control: {
    id: 'control',
    heroName: 'Thalassa Control',
    roleTitle: 'Mission Control',
    color: '#38bdf8',
    accent: '#bae6fd',
    tagline: 'Eyes on the horizon',
    src: '/cosmos/story/characters/control.webp'
  }
};

export const SCENE_ART = {
  radio: { mood: 'radio', src: '/cosmos/story/scenes/radio.webp' },
  storm: { mood: 'storm', src: '/cosmos/story/scenes/storm.webp' },
  map: { mood: 'map', src: '/cosmos/story/scenes/map.webp' },
  base: { mood: 'base', src: '/cosmos/story/scenes/base.webp' },
  dawn: { mood: 'dawn', src: '/cosmos/story/scenes/dawn.webp' }
};

export function characterArtFor(who) {
  return CHARACTER_ART[who] || CHARACTER_ART.control;
}

/** Speaker kinds that wear their role's hero portrait: the AI crew and real crewmates alike. */
const ROLE_PORTRAIT_KINDS = new Set(['ai', 'learner', 'classmate', 'remote']);

/**
 * The portrait image for a speaker from `speakerFor`. Every crew role shows its hero portrait,
 * whoever holds it (Mani's decision, 2026-12-04): a learner or classmate keeps their own name but wears
 * the role's AI hero face as an avatar. The portraits are original characters, never likenesses of real
 * children. A cast member with no portrait gets null, and the player shows a badge instead.
 */
export function portraitSrcFor(speaker, who) {
  if (!speaker) return null;
  if (speaker.kind === 'cast') return servableArt(CHARACTER_ART[who]?.src);
  if (!ROLE_PORTRAIT_KINDS.has(speaker.kind)) return null;
  return servableArt(CHARACTER_ART[speaker.roleId]?.src);
}

/**
 * Panel illustrations, by story and then by `<sceneId>-<n>`, where n counts the scene's panels from 1
 * in the story file (including panels hidden by `when`). Only reviewed art from the art manifest is
 * listed here; any panel without an entry shows its mood background.
 */
export const PANEL_ART = {
  'crew-storm-shelter': {
    's1-1': '/cosmos/story/panels/crew-storm-shelter/s1-1.webp',
    's1-2': '/cosmos/story/panels/crew-storm-shelter/s1-2.webp',
    's2-1': '/cosmos/story/panels/crew-storm-shelter/s2-1.webp',
    's2-2': '/cosmos/story/panels/crew-storm-shelter/s2-2.webp',
    's3-1': '/cosmos/story/panels/crew-storm-shelter/s3-1.webp',
    's3-2': '/cosmos/story/panels/crew-storm-shelter/s3-2.webp',
    's4-1': '/cosmos/story/panels/crew-storm-shelter/s4-1.webp',
    's5-ridge-1': '/cosmos/story/panels/crew-storm-shelter/s5-ridge-1.webp',
    's5-quarry-1': '/cosmos/story/panels/crew-storm-shelter/s5-quarry-1.webp',
    's6-1': '/cosmos/story/panels/crew-storm-shelter/s6-1.webp',
    's6-2': '/cosmos/story/panels/crew-storm-shelter/s6-2.webp',
    's7-1': '/cosmos/story/panels/crew-storm-shelter/s7-1.webp',
    's8-fail-1': '/cosmos/story/panels/crew-storm-shelter/s8-fail-1.webp',
    's8-fail-2': '/cosmos/story/panels/crew-storm-shelter/s8-fail-2.webp',
    's8-win-1': '/cosmos/story/panels/crew-storm-shelter/s8-win-1.webp',
    's8-win-2': '/cosmos/story/panels/crew-storm-shelter/s8-win-2.webp',
    's8-win-3': '/cosmos/story/panels/crew-storm-shelter/s8-win-3.webp',
    's9-1': '/cosmos/story/panels/crew-storm-shelter/s9-1.webp',
    's9-2': '/cosmos/story/panels/crew-storm-shelter/s9-2.webp'
  }
};

export function panelArtFor(storyId, sceneId, n) {
  return servableArt(PANEL_ART[storyId]?.[`${sceneId}-${n}`]);
}

/** The mood background a learner may see, or null (the player then draws the SVG scene). */
export function moodArtSrcFor(mood) {
  return servableArt(SCENE_ART[mood]?.src);
}

export function sceneArtFor(mood) {
  return SCENE_ART[mood] || null;
}
