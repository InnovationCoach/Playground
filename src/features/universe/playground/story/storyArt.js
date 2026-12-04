/**
 * Static Anime × Marvel comic-book artwork manifest for My Universe stories.
 * Each role has its own character portrait and each scene mood has a widescreen illustration.
 * Both SceneArt and StoryPlayer fall back gracefully to SVG/icons if an image fails to load.
 */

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

export function sceneArtFor(mood) {
  return SCENE_ART[mood] || null;
}
