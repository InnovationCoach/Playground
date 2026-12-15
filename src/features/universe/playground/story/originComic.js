/**
 * Year 2060 Origin Story & Guided Onboarding — pure model & persistence helpers.
 *
 * Opens automatically when a first-time learner enters My Universe so they immediately
 * understand:
 *  1. What My Universe is (Earth 2025–2045 collaboration + Year 2060, 15 years later)
 *  2. What each of the 7 crew roles actually does on the spaceship and exoplanet
 *  3. Their concrete first goal: pick a role, operate the SPARK Pathfinder spaceship,
 *     and land safely on nearby exoplanet Thalassa (Kepler-22 b) in the Milky Way.
 */

import { hasLanded, journeyCrew, setJourneyCrew } from '../journey.js';
import { saveReflection } from '../comfort.js';

const ORIGIN_KEY = (uid) => `spark_universe_origin_2060_v2_${uid || 'guest'}`;

export const ORIGIN_ROLE_GUIDES = Object.freeze([
  {
    id: 'engineer',
    name: 'Engineer',
    subjects: 'Maths & Physics',
    color: '#f59e0b',
    tagline: 'Builds strong frames, engines & power systems',
    shipJob: 'Balances Pathfinder thrust, hull load, and power output for safe planetary entry.',
    planetJob: 'Designs braced storm shelters, wind turbines, and load-bearing structures that survive extreme weather.',
    firstAction: 'Size the shelter pods & wind-braced frame for Thalassa’s storm, planning for up to 2.06 g.'
  },
  {
    id: 'scientist',
    name: 'Scientist',
    subjects: 'Planetary Science',
    color: '#22c55e',
    tagline: 'Reads real NASA data & runs fair tests',
    shipJob: 'Scans exoplanet atmospheres, starlight, gravity, and storm fronts before touchdown.',
    planetJob: 'Sets up field labs, tests clean water & soil, and guides evidence-based survival decisions.',
    firstAction: 'Analyze Thalassa’s ocean rainfall data and safe clean-water storage.'
  },
  {
    id: 'medic',
    name: 'Health Officer',
    subjects: 'Human Health & Space Medicine',
    color: '#f43f5e',
    tagline: 'Protects human health, water, nutrition & safety',
    shipJob: 'Monitors crew heart rate, bone strength, sleep rhythm, and radiation shields in deep space.',
    planetJob: 'Manages drinking water, balanced nutrition, Clinic backup power, and safe exposure limits in gravity up to 2.06 g.',
    firstAction: 'Calculate safe carry loads for gravity up to 2.06 g and 72-hour lockdown hydration.'
  },
  {
    id: 'technologist',
    name: 'Systems Technologist',
    subjects: 'Computing & Sensors',
    color: '#22d3ee',
    tagline: 'Programs alarms, sensors & ethical AI checks',
    shipJob: 'Runs the Pathfinder’s ethical AI co-pilot, sensor diagnostics, and automated landing triggers.',
    planetJob: 'Wires spaced wind sensors, storm alarms, and failsafe logic rules so warnings never miss.',
    firstAction: 'Debug the storm-alarm rule and verify sensor reading intervals.'
  },
  {
    id: 'designer',
    name: 'Designer',
    subjects: 'Architecture & Human Factors',
    color: '#f472b6',
    tagline: 'Shapes livable habitats, scale plans & clear signs',
    shipJob: 'Designs intuitive cockpit controls and comfortable crew quarters for 15-year voyages.',
    planetJob: 'Plans scale drawings, accessible base walkways, and clear emergency signs for every settler.',
    firstAction: 'Convert the shelter blueprint scale and design clear storm-safe signage.'
  },
  {
    id: 'navigator',
    name: 'Navigator',
    subjects: 'Astrophysics & Routes',
    color: '#60a5fa',
    tagline: 'Charts orbits, bearings & landing paths',
    shipJob: 'Steers the Pathfinder across the Milky Way from Earth to real NASA star systems.',
    planetJob: 'Maps bearings, safe landing zones, and fastest rescue routes across ocean, ice, and ridge terrain.',
    firstAction: 'Plot the safe bearing and rover travel time to Thalassa’s coastal pad.'
  },
  {
    id: 'envoy',
    name: 'Community Envoy',
    subjects: 'Ethics & Resource Systems',
    color: '#a78bfa',
    tagline: 'Leads fair teamwork & settler resource plans',
    shipJob: 'Coordinates all 7 crew stations so every voice is heard and no alert is missed.',
    planetJob: 'Shares pods, food, water, and emergency aid fairly so all 24 settlers stay together and safe.',
    firstAction: 'Plan fair family pod allocation and equal emergency water distribution.'
  }
]);

export const ORIGIN_SHIP_CHECKS = Object.freeze([
  {
    id: 'nav-lock',
    label: 'Navigation Lock',
    detail: 'Course set: Milky Way · Cygnus–Lyra Arm → Thalassa (Kepler-22 b)'
  },
  {
    id: 'station-ready',
    label: 'Crew Station Armed',
    detail: 'Your chosen role console is synced with the Pathfinder AI & crew'
  },
  {
    id: 'thrusters',
    label: 'Entry Thrusters & High-Gravity Shield',
    detail: 'Landing thrusters set for the highest gravity Thalassa could have: 2.06 g'
  }
]);

export const ORIGIN_COMIC_SCENES = Object.freeze([
  {
    id: 'welcome-2025',
    stage: 1,
    era: 'CHAPTER 1 · EARTH, 2025 – 2045',
    title: 'Welcome to My Universe: The Great Collaboration',
    art: 'earth-shipyard',
    sfx: 'YEAR 2025',
    alt: 'Planet Earth glowing in blue and green from orbit with the sunlit SPARK orbital starship ring being assembled above the clouds.',
    narrator:
      'In 2025, back on Earth, scientists, engineers, creative designers, and health specialists harnessed ethical AI to build an advanced starship program — the SPARK Pathfinder.',
    purposeNote:
      'Your mission in My Universe: explore real NASA galaxies, fly the Pathfinder with a 7-role crew, land on real exoplanets, and use maths, science, design & health to help colonies thrive.',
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
        line: 'With space medicine, clean water loops, and circadian light to keep crews thriving far from Earth.'
      }
    ]
  },
  {
    id: 'odyssey-2060',
    stage: 1,
    era: 'CHAPTER 2 · MILKY WAY, YEAR 2060',
    title: '15 Years Beyond Earth — Heading Into the Unknown',
    art: 'bridge-2060',
    sfx: '15 YEARS LATER',
    alt: 'The SPARK Pathfinder bridge in 2060 showing Earth 15 years behind on a glowing Milky Way star chart as sensors lock onto real NASA exoplanet Kepler-22 b.',
    narrator:
      'By 2045, the Pathfinder left Earth behind and headed into the unknown. Today it is the year 2060 — 15 years have passed since leaving Earth — and our sensors have just found a nearby ocean world in the Milky Way!',
    dialogue: [
      {
        who: 'Orin',
        role: 'Navigator',
        color: '#60a5fa',
        line: 'Fifteen years from Earth — and look at that lock: Kepler-22 b (Thalassa), 635 light-years out!'
      },
      {
        who: 'Mira',
        role: 'Scientist',
        color: '#22c55e',
        line: 'NASA’s data says its gravity is at most 2.06 g, so we plan for the strongest. And there’s a huge storm forming!'
      }
    ]
  },
  {
    id: 'first-goal-ship',
    stage: 1,
    era: 'CHAPTER 3 · YOUR FIRST GOAL',
    title: 'Operate the Starship & Land on Thalassa',
    art: 'flight-deck',
    sfx: 'FLIGHT DECK',
    alt: 'Inside the SPARK Pathfinder cockpit looking through the forward viewport at the glowing turquoise ocean exoplanet Thalassa with three glowing mission steps.',
    narrator:
      'Your first goal is clear: choose your crew role, operate the SPARK Pathfinder spaceship with your crew, and land safely on nearby exoplanet Thalassa before the storm hits 24 settlers.',
    roadmapSteps: [
      'Pick your crew role & learn your exact job',
      'Run the Pathfinder pre-flight console & meet your crew',
      'Land on Thalassa (Kepler-22 b) & build a storm-proof base'
    ],
    dialogue: [
      {
        who: 'Kai',
        role: 'Engineer',
        color: '#f59e0b',
        line: 'Every role on this ship has a real job — no one does the same task. Pick yours on the next panel!'
      }
    ]
  },
  {
    id: 'choose-role',
    stage: 2,
    era: 'STEP 2 · PICK YOUR CREW STATION',
    title: 'Choose Your Role on the Pathfinder',
    art: 'earth-departure',
    sfx: '7 ROLES',
    alt: 'The SPARK Pathfinder streaking out from Earth into the Milky Way as seven crew stations light up across the ship.',
    narrator:
      'Tap any role below to see what that specialist does on the spaceship and on the exoplanet — then choose the station you want to lead first (you can try other roles later!).',
    interactiveRolePicker: true,
    dialogue: []
  },
  {
    id: 'operate-ship',
    stage: 3,
    era: 'STEP 3 · OPERATE THE SPACESHIP',
    title: 'Pre-Flight Check: Fly Into the Milky Way & Land',
    art: 'thalassa-approach',
    sfx: 'READY TO LAUNCH',
    alt: 'The SPARK Pathfinder descending toward Thalassa (Kepler-22 b), a turquoise ocean world with storm clouds gathering over a glowing coastal landing pad.',
    narrator:
      'Tap the 3 Pathfinder flight systems below to arm your ship (or press Launch right away) — then fly into Milky Way · Lyra Spiral to assemble your crew and land on Thalassa!',
    interactiveShipConsole: true,
    dialogue: [
      {
        who: 'Byte',
        role: 'Technologist',
        color: '#22d3ee',
        line: 'All telemetry nominal, Captain. Hit Launch whenever you’re ready to enter the Milky Way!'
      }
    ]
  }
]);

export function roleGuideById(roleId) {
  return ORIGIN_ROLE_GUIDES.find((r) => r.id === roleId) || ORIGIN_ROLE_GUIDES[0];
}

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

export function saveOriginComicProgress(state, roleId = null) {
  const guide = roleGuideById(roleId);
  const existingCrew = journeyCrew(state, 'lyra-spiral');
  let next = state;
  if (roleId && ORIGIN_ROLE_GUIDES.some((r) => r.id === roleId)) {
    next = setJourneyCrew(next, 'lyra-spiral', roleId, existingCrew?.classmates || []);
  }
  const note = `2060 Odyssey started (15 years from Earth) · First Role: ${guide.name}`;
  return saveReflection(next, 'origin-2060', note);
}
