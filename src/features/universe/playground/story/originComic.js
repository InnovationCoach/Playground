/**
 * Year 2060 Origin Comic — pure story model & persistence helpers.
 *
 * Played when a learner enters the Milky Way galaxy for the first time, bridging
 * Earth (2025–2045) to the Year 2060 (15 years after leaving Earth) right before
 * launching their first exoplanet mission on Thalassa (Kepler-22 b).
 */

import { hasLanded } from '../journey.js';
import { saveReflection } from '../comfort.js';

const ORIGIN_KEY = (uid) => `spark_universe_origin_2060_v1_${uid || 'guest'}`;

export const ORIGIN_PLEDGES = Object.freeze([
  {
    id: 'protect-life',
    label: 'Protect every settler’s health & safety',
    roleHint: 'Health & Life Support focus',
    color: '#f43f5e'
  },
  {
    id: 'engineer-bold',
    label: 'Design resilient bases that beat any storm',
    roleHint: 'Maths, Physics & Design focus',
    color: '#f59e0b'
  },
  {
    id: 'follow-science',
    label: 'Follow real NASA data and fair-test evidence',
    roleHint: 'Planetary Science & Systems focus',
    color: '#22c55e'
  }
]);

export const ORIGIN_COMIC_SCENES = Object.freeze([
  {
    id: 'earth-2025',
    era: 'EARTH · 2025 – 2045',
    title: 'The Great Collaboration',
    art: 'earth-shipyard',
    sfx: 'SPARK ONLINE',
    alt: 'Planet Earth glowing in blue and green from orbit with the sunlit SPARK orbital starship ring being assembled above the clouds.',
    narrator:
      'In 2025, back on Earth, scientists, engineers, creative designers, and health specialists harnessed ethical AI to launch an ambitious new starship program.',
    dialogue: [
      {
        who: 'Juno',
        role: 'Designer',
        color: '#f472b6',
        line: 'We didn’t just build a rocket — we designed a living ship for every kind of thinker.'
      },
      {
        who: 'Nira',
        role: 'Health Officer',
        color: '#f43f5e',
        line: 'With space medicine, clean water loops, and circadian light to keep crews thriving far from home.'
      }
    ]
  },
  {
    id: 'departure-2045',
    era: 'SOLAR SYSTEM · 2045',
    title: 'Leaving Earth Behind',
    art: 'earth-departure',
    sfx: 'IGNITION!',
    alt: 'The SPARK Pathfinder starship fires bright cyan and gold fusion thrusters as a sunlit blue Earth shrinks behind it against the Milky Way.',
    narrator:
      'By 2045, the SPARK Pathfinder was complete. Looking back at Earth one last time, the young crew set course into the unknown depths of the Milky Way.',
    dialogue: [
      {
        who: 'Kai',
        role: 'Engineer',
        color: '#f59e0b',
        line: 'Fusion drives steady at 100%! Earth is glowing in our rear viewport.'
      },
      {
        who: 'Byte',
        role: 'Technologist',
        color: '#22d3ee',
        line: 'Ethical AI navigation locked onto the Cygnus–Lyra spiral arm. Recording our log!'
      }
    ]
  },
  {
    id: 'odyssey-2060',
    era: 'DEEP MILKY WAY · 2060',
    title: '15 Years Beyond Earth',
    art: 'bridge-2060',
    sfx: 'SIGNAL LOCK',
    alt: 'Inside the Pathfinder bridge in 2060, a glowing star chart traces a 15-year voyage from Earth to real NASA exoplanet Kepler-22 b.',
    narrator:
      'Year 2060. Fifteen years have passed since we left Earth. Across the quiet bridge, a chime wakes the crew — long-range telescopes have locked onto a real ocean exoplanet.',
    dialogue: [
      {
        who: 'Orin',
        role: 'Navigator',
        color: '#60a5fa',
        line: 'Fifteen years from Earth — and we’ve reached Kepler-22 b, 635 light-years out!'
      },
      {
        who: 'Mira',
        role: 'Scientist',
        color: '#22c55e',
        line: 'Liquid oceans, Sun-like starlight, and 2.06 g gravity. Real science will keep our settlers safe.'
      }
    ]
  },
  {
    id: 'first-mission-2060',
    era: 'KEPLER-22 b (THALASSA) · 2060',
    title: 'Your First Mission Begins',
    art: 'thalassa-approach',
    sfx: 'STORM ALERT',
    alt: 'The SPARK Pathfinder descends toward Thalassa (Kepler-22 b), a sweeping turquoise ocean super-Earth with dramatic storm clouds gathering over a coastal landing pad.',
    narrator:
      'On Thalassa (Kepler-22 b), a super-storm is building over the sea platform. Choose your 2060 crew pledge, then pick your explorer, role, and crew to launch your first mission!',
    dialogue: [
      {
        who: 'Sela',
        role: 'Community Envoy',
        color: '#a78bfa',
        line: 'Twenty-four settlers are counting on our crew. Ready to step onto the deck, Captain?'
      }
    ],
    interactivePledge: true
  }
]);

export function hasSeenOriginComic(state, uid) {
  if (hasLanded(state, 'lyra-spiral')) return true;
  if (state?.journey?.reflections?.['origin-2060']?.text) return true;
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(ORIGIN_KEY(uid)) === '1';
  } catch {
    return false;
  }
}

export function markOriginComicSeen(uid) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ORIGIN_KEY(uid), '1');
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function saveOriginComicProgress(state, pledgeId = null) {
  const pledge = ORIGIN_PLEDGES.find((p) => p.id === pledgeId);
  const note = pledge
    ? `2060 Odyssey completed (15 years from Earth) · Pledge: ${pledge.label}`
    : '2060 Odyssey completed (15 years from Earth)';
  return saveReflection(state, 'origin-2060', note);
}
