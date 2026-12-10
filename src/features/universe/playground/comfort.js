/**
 * 2e comfort settings and learner reflections, kept in state.journey so they follow the
 * learner to any device (the server stores journey.accommodations and journey.reflections).
 *
 * Pure model, no React.
 */

const journeyOf = (state) => (state?.journey && typeof state.journey === 'object' ? state.journey : {});

/**
 * Defaults chosen for twice-exceptional learners: no countdown pressure, and no strategy
 * spoilers so a gifted learner can find the method first. Each can be changed in Comfort & Focus.
 */
export const ACCOMMODATION_DEFAULTS = Object.freeze({
  tts: false,
  untimed: true,
  calmVisuals: false,
  readableType: false,
  hideStrategySpoilers: true
});

export const ACCOMMODATION_INFO = [
  { key: 'tts', label: 'Read aloud', help: 'Adds a Read aloud button to briefs, stories, maths and storm results.' },
  { key: 'untimed', label: 'No storm countdown', help: 'Storm tests start without a timer. You can still pick the 60 s Timed Challenge.' },
  { key: 'calmVisuals', label: 'Calm visuals', help: 'No lightning flashes, much less rain and spray, and gentler swaying in storms.' },
  { key: 'readableType', label: 'Easier reading', help: 'More space between lines and letters, and stronger borders on cards.' },
  { key: 'hideStrategySpoilers', label: 'Hide strategy clues', help: 'Keeps the maths strategy hidden until you choose “Show strategy clue”.' }
];

/** The learner's settings with the defaults filled in. */
export function accommodationsOf(state) {
  const saved = journeyOf(state).accommodations;
  const out = { ...ACCOMMODATION_DEFAULTS };
  if (saved && typeof saved === 'object') {
    for (const key of Object.keys(ACCOMMODATION_DEFAULTS)) if (typeof saved[key] === 'boolean') out[key] = saved[key];
  }
  return out;
}

export function setAccommodation(state, key, value) {
  if (!(key in ACCOMMODATION_DEFAULTS) || typeof value !== 'boolean') return state;
  const j = journeyOf(state);
  return { ...state, journey: { ...j, accommodations: { ...accommodationsOf(state), [key]: value } } };
}

/* ---------- reflections ---------- */

export const REFLECTION_MAX = 300;
export const MAX_REFLECTIONS = 24;

/** Sentence starters for learners who find writing from a blank box hard. */
export const REFLECTION_STARTERS = [
  'I changed ___ because ___',
  'I was surprised that ___',
  'Next time I will ___',
  'The hardest part was ___'
];

/** The same cleaning the server applies: no control characters or email addresses, one line, 300 characters. */
export function cleanReflection(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\S+@\S+\.\S+/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, REFLECTION_MAX);
}

const safeKey = (key) => typeof key === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(key);

export const reflectionOf = (state, key) => journeyOf(state).reflections?.[key] || null;

/** Saves { text, at } under key, keeping at most MAX_REFLECTIONS (the oldest go first). */
export function saveReflection(state, key, text, now = Date.now()) {
  const clean = cleanReflection(text);
  if (!safeKey(key) || !clean) return state;
  const j = journeyOf(state);
  const all = { ...(j.reflections || {}), [key]: { text: clean, at: now } };
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, MAX_REFLECTIONS);
  return { ...state, journey: { ...j, reflections: Object.fromEntries(keys.map((k) => [k, all[k]])) } };
}
