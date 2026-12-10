/**
 * Maths Lab: original planet-base problems for grades 4–12, each built around one
 * Singapore-mathematics problem-solving heuristic (MOE framework: model drawing,
 * before–after, supposition, systematic lists, patterns, working backwards…).
 *
 * The problems are written for SPARK. They are inspired by the style of Singapore and
 * SEAMO olympiad papers (short story, one clear question, a strategy that makes it easy),
 * not copied from them. Solving one gives practice credits and a new Build Bay part; it is
 * not assessed mastery and is not reported as a grade.
 */

export const MATHS_BANDS = [
  { id: 'g4-5', label: 'Grades 4–5', grades: [4, 5] },
  { id: 'g6-7', label: 'Grades 6–7', grades: [6, 7] },
  { id: 'g8-9', label: 'Grades 8–9', grades: [8, 9] },
  { id: 'g10-12', label: 'Grades 10–12', grades: [10, 11, 12] }
];

export const bandForGrade = (grade) => MATHS_BANDS.find((b) => b.grades.includes(Number(grade)))?.id || 'g6-7';

export const MATHS_CREDITS = 20;

/**
 * Each challenge: short story + question, numeric answer (with tolerance), a heuristic,
 * hint steps revealed one at a time, and the worked solution shown after solving.
 */
export const MATHS_CHALLENGES = [
  /* ---------------------------------------------------------------- Grades 4–5 */
  {
    id: 'g45-cargo-crates', band: 'g4-5', reward: 'cargo-store',
    title: 'Two cargo crates', heuristic: 'Draw a model (sum and difference)',
    story: 'A supply ship drops two crates on your planet.',
    question: 'Together they hold 86 kg. The red crate holds 14 kg more than the blue crate. How many kg are in the red crate?',
    answer: 50, unit: 'kg', tolerance: 0,
    hints: [
      'Draw two bars: a short bar for blue and a longer bar for red. The red bar has an extra 14 kg piece.',
      'Take away the extra 14 kg: 86 − 14 = 72 kg. Now the two bars are equal.',
      'One equal bar is 72 ÷ 2 = 36 kg. Add the extra piece back to get red.'
    ],
    solution: ['86 − 14 = 72', '72 ÷ 2 = 36 (blue)', '36 + 14 = 50 kg (red)']
  },
  {
    id: 'g45-rover-routes', band: 'g4-5', reward: 'rover-garage',
    title: 'Rover routes', heuristic: 'Look for a pattern',
    story: 'Roads on your base form a grid of blocks: 3 blocks wide and 2 blocks tall. The rover starts at the bottom-left corner. The garage is at the top-right corner.',
    question: 'The rover can only drive right or up. How many different routes can it take?',
    answer: 10, unit: 'routes', tolerance: 0,
    hints: [
      'Every corner on the bottom edge and the left edge can be reached in only 1 way. Write 1 on each.',
      'Any other corner: add the number below it and the number to its left.',
      'Fill the grid row by row. Bottom row: 1 1 1 1. Middle row: 1 2 3 4. Top row: 1 3 6 …'
    ],
    solution: ['Bottom row: 1, 1, 1, 1', 'Middle row: 1, 2, 3, 4', 'Top row: 1, 3, 6, 10', 'So there are 10 routes.']
  },
  {
    id: 'g45-water-backwards', band: 'g4-5', reward: 'water-tank',
    title: 'Where did the water go?', heuristic: 'Work backwards',
    story: 'The water tank was filled this morning.',
    question: 'The crew used half of the water. Then they used 30 litres more. Now 50 litres are left. How many litres were in the tank this morning?',
    answer: 160, unit: 'litres', tolerance: 0,
    hints: [
      'Start at the end: 50 litres are left.',
      'Undo the last step: before they used 30 litres, there were 50 + 30 = 80 litres.',
      '80 litres is the half that was left. Undo "used half" by doubling.'
    ],
    solution: ['50 + 30 = 80', '80 × 2 = 160 litres']
  },
  {
    id: 'g45-beacon-lights', band: 'g4-5', reward: 'comms-mast',
    title: 'Beacon lights', heuristic: 'Look for a pattern',
    story: 'A line of signal masts guides ships to your landing pad.',
    question: 'Mast 1 has 4 lights. Each new mast has 3 more lights than the one before. How many lights are on mast 10?',
    answer: 31, unit: 'lights', tolerance: 0,
    hints: [
      'Write the first few: 4, 7, 10, 13 …',
      'From mast 1 to mast 10 there are 9 steps of +3.',
      '4 + 9 × 3 = ?'
    ],
    solution: ['9 steps × 3 = 27', '4 + 27 = 31 lights']
  },

  /* ---------------------------------------------------------------- Grades 6–7 */
  {
    id: 'g67-kelp-ratio', band: 'g6-7', reward: 'wind-turbine',
    title: 'Kelp and algae trays', heuristic: 'Before–after with units',
    story: 'The hydroponics bay grows kelp and algae.',
    question: 'The ratio of kelp trays to algae trays is 3 : 5. After 8 more kelp trays are added, there are the same number of each. How many algae trays are there?',
    answer: 20, unit: 'trays', tolerance: 0,
    hints: [
      'Before: kelp = 3 units, algae = 5 units. Algae does not change.',
      'After: kelp = 3 units + 8 and this equals algae = 5 units.',
      'So 2 units = 8. Find 1 unit, then 5 units.'
    ],
    solution: ['5 units − 3 units = 2 units = 8', '1 unit = 4', 'Algae = 5 × 4 = 20 trays']
  },
  {
    id: 'g67-dusty-solar', band: 'g6-7', reward: 'observatory',
    title: 'Dusty solar panels', heuristic: 'Use a model (percentage)',
    story: 'Your solar array made 240 kWh of energy on Monday.',
    question: 'On Tuesday a dust storm cut the output by 15%. How many kWh did the array make on Tuesday?',
    answer: 204, unit: 'kWh', tolerance: 0,
    hints: [
      '15% of 240 is the part that was lost.',
      '10% of 240 = 24, and 5% of 240 = 12. So 15% = 36.',
      'Tuesday = 240 − 36.'
    ],
    solution: ['15% of 240 = 36', '240 − 36 = 204 kWh', 'Or: 85% of 240 = 0.85 × 240 = 204']
  },
  {
    id: 'g67-drone-time', band: 'g6-7', reward: 'geo-plant',
    title: 'Cargo drone', heuristic: 'Simplify the problem (rates)',
    story: 'A cargo drone carries parts to the geothermal vent.',
    question: 'The drone flies at 45 km per hour. The vent is 18 km away. How many minutes does the trip take?',
    answer: 24, unit: 'minutes', tolerance: 0,
    hints: [
      '45 km in 60 minutes. How far in 1 minute? Or: how long for 9 km?',
      '45 km ÷ 5 = 9 km, and 60 min ÷ 5 = 12 min. So 9 km takes 12 minutes.',
      '18 km is two lots of 9 km.'
    ],
    solution: ['9 km takes 12 minutes', '18 km takes 2 × 12 = 24 minutes']
  },
  {
    id: 'g67-hex-floor', band: 'g6-7', reward: 'landing-pad-2',
    title: 'Hexagon landing pad', heuristic: 'Break into parts',
    story: 'A new landing pad is a regular hexagon made of 6 equal triangles.',
    question: 'Each triangle has an area of 12 m². The pad is covered with tiles of 0.5 m² each. How many tiles are needed?',
    answer: 144, unit: 'tiles', tolerance: 0,
    hints: [
      'First find the area of the whole hexagon.',
      '6 × 12 = 72 m².',
      'Each tile is half a square metre, so there are 2 tiles in every square metre.'
    ],
    solution: ['6 × 12 = 72 m²', '72 ÷ 0.5 = 144 tiles']
  },

  /* ---------------------------------------------------------------- Grades 8–9 */
  {
    id: 'g89-module-supposition', band: 'g8-9', reward: 'cargo-store',
    title: 'Small and large modules', heuristic: 'Make a supposition',
    story: 'Your base has 14 modules. Small modules use 3 kW each. Large modules use 5 kW each.',
    question: 'All 14 modules together use 54 kW. How many large modules are there?',
    answer: 6, unit: 'large modules', tolerance: 0,
    hints: [
      'Suppose all 14 were small. They would use 14 × 3 = 42 kW.',
      'The real total is 54 kW, so 12 kW is missing.',
      'Each time you swap a small for a large module, the total goes up by 2 kW.'
    ],
    solution: ['All small: 14 × 3 = 42 kW', '54 − 42 = 12 kW extra', '12 ÷ 2 = 6 large modules', 'Check: 8 × 3 + 6 × 5 = 24 + 30 = 54 ✓']
  },
  {
    id: 'g89-mast-cable', band: 'g8-9', reward: 'comms-mast',
    title: 'Mast cable', heuristic: 'Draw a diagram (Pythagoras)',
    story: 'A comms mast stands 12 m tall on flat ground.',
    question: 'A straight cable runs from the top of the mast to a peg 5 m from its base. How long is the cable in metres?',
    answer: 13, unit: 'm', tolerance: 0,
    hints: [
      'Sketch it: the mast, the ground and the cable make a right-angled triangle.',
      'The cable is the hypotenuse: c² = 12² + 5².',
      '144 + 25 = 169. What number squared is 169?'
    ],
    solution: ['c² = 12² + 5² = 144 + 25 = 169', 'c = √169 = 13 m']
  },
  {
    id: 'g89-tank-volume', band: 'g8-9', reward: 'water-tank',
    title: 'Cylinder tank', heuristic: 'Use a formula',
    story: 'A water tank is a cylinder with radius 2 m and height 3 m.',
    question: 'What is its volume in m³? Use π ≈ 3.14 and give your answer to 1 decimal place.',
    answer: 37.7, unit: 'm³', tolerance: 0.25,
    hints: [
      'Volume of a cylinder = π × r² × h.',
      'r² = 2 × 2 = 4.',
      '3.14 × 4 × 3 = ?'
    ],
    solution: ['V = π r² h', '3.14 × 4 × 3 = 37.68', '≈ 37.7 m³']
  },
  {
    id: 'g89-oxygen-line', band: 'g8-9', reward: 'rover-garage',
    title: 'Oxygen reserve', heuristic: 'Use an equation (linear change)',
    story: 'The oxygen reserve holds 900 litres. A leak drains 36 litres every hour.',
    question: 'After how many hours will exactly 180 litres be left?',
    answer: 20, unit: 'hours', tolerance: 0,
    hints: [
      'Write it as an equation: 900 − 36h = 180.',
      'How much must drain away? 900 − 180 = 720 litres.',
      '720 ÷ 36 = ?'
    ],
    solution: ['900 − 36h = 180', '36h = 720', 'h = 20 hours']
  },

  /* ---------------------------------------------------------------- Grades 10–12 */
  {
    id: 'g1012-shield-decay', band: 'g10-12', reward: 'wind-turbine',
    title: 'Fading shield', heuristic: 'Use logarithms (exponential decay)',
    story: 'A radiation shield loses 8% of its strength every week. It starts at 100%.',
    question: 'After how many whole weeks is its strength first below 50%?',
    answer: 9, unit: 'weeks', tolerance: 0,
    hints: [
      'After n weeks the strength is 100 × 0.92ⁿ %.',
      'Solve 0.92ⁿ < 0.5: n > log(0.5) ÷ log(0.92).',
      'log(0.5) ÷ log(0.92) ≈ 8.3. The answer must be a whole number of weeks.'
    ],
    solution: ['0.92ⁿ < 0.5', 'n > ln 0.5 ÷ ln 0.92 ≈ 8.31', 'Check: 0.92⁸ ≈ 0.513, 0.92⁹ ≈ 0.472', 'So 9 weeks']
  },
  {
    id: 'g1012-ramp-angle', band: 'g10-12', reward: 'landing-pad-2',
    title: 'Rover ramp', heuristic: 'Draw a diagram (trigonometry)',
    story: 'A ramp to the landing pad rises 3 m over a horizontal distance of 20 m.',
    question: 'What angle does the ramp make with the ground? Give degrees to 1 decimal place.',
    answer: 8.5, unit: '°', tolerance: 0.1,
    hints: [
      'Opposite = 3 m, adjacent = 20 m. Which ratio uses those two?',
      'tan θ = 3 ÷ 20 = 0.15.',
      'θ = tan⁻¹(0.15). Make sure your calculator is in degrees.'
    ],
    solution: ['tan θ = 3 / 20 = 0.15', 'θ = tan⁻¹ 0.15 ≈ 8.53°', '≈ 8.5°']
  },
  {
    id: 'g1012-fence-max', band: 'g10-12', reward: 'geo-plant',
    title: 'Biggest work yard', heuristic: 'Use a quadratic (optimisation)',
    story: 'You have 60 m of fence. You build a rectangular yard against a straight cliff, so only 3 sides need fence.',
    question: 'What is the largest area the yard can have, in m²?',
    answer: 450, unit: 'm²', tolerance: 0,
    hints: [
      'Let each side touching the cliff be x m. The side opposite the cliff is 60 − 2x.',
      'Area A = x(60 − 2x) = 60x − 2x².',
      'The maximum is at the vertex: x = −b ÷ 2a = 60 ÷ 4 = 15.'
    ],
    solution: ['A = x(60 − 2x)', 'Vertex at x = 15', 'A = 15 × 30 = 450 m²']
  },
  {
    id: 'g1012-storm-sensors', band: 'g10-12', reward: 'observatory',
    title: 'Two storm sensors', heuristic: 'Use the complement (probability)',
    story: 'Two separate sensors watch for dust storms. Each one detects a storm with probability 0.9. They work independently.',
    question: 'What is the probability that at least one sensor detects the storm?',
    answer: 0.99, unit: '', tolerance: 0.001,
    hints: [
      '"At least one" is the opposite of "neither".',
      'P(one sensor misses) = 1 − 0.9 = 0.1.',
      'P(both miss) = 0.1 × 0.1. Subtract that from 1.'
    ],
    solution: ['P(both miss) = 0.1 × 0.1 = 0.01', 'P(at least one) = 1 − 0.01 = 0.99']
  }
];

// Units learners type after a number. Longest first so "kWh" is stripped before "kW" and "h".
const KNOWN_UNITS = [
  'mm/day', 'km/h', 'km/hr', 'm/s', 'kg/m³', 'kg/m3', 'per hour', 'm per hour', 'credits', 'credit', 'litres', 'liters', 'litre', 'liter',
  'kcal', 'kWh', 'kw', 'kW', 'MW', 'kN', 'cm²', 'cm2', 'm²', 'm2', 'm³', 'm3', 'km', 'cm', 'mm', 'kg', 'Cr', 'min', 'minutes', 'minute',
  'hours', 'hour', 'hrs', 'hr', 'days', 'day', 'tonnes', 'tonne', 'pods', 'pod', 'big pods', 'modules', 'module', 'turbines', 'turbine',
  'batteries', 'battery', 'settlers', 'seeds', 'tiles', 'readings', 'bottles', 'meals', 'degrees', '°C', '°', '%', 'L', 'l', 'm', 'h', 't', 'g', 's', 'W',
  // Step B health and physics units
  'W/m²', 'W/m2', 'ppm/h', 'ppm', 'mSv', 'µg', 'ug', 'mg', 'mL', 'kJ', 'Pa', 'AU', 'Ω', 'ohms', 'ohm', 'N', 'times', 'weeks', 'week', 'values', 'bars', 'bar', 'passes'
].sort((a, b) => b.length - a.length);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const UNIT_TAIL = new RegExp(`\\s*(?:${KNOWN_UNITS.map(escapeRe).join('|')})\\.?\\s*$`, 'i');

/**
 * Reads a learner's number the way a teacher would. Accepts:
 *   "50", "50 kg", "8.5°", "0,99" (decimal comma), "43,200" / "43 200" / "30,000 credits" (thousands),
 *   "1/2", "1 / 2", "1 1/2" (mixed number), "1e-3", "−4" (Unicode minus), "99%".
 * Returns { value, percent, unit } where unit is what was typed after the number ('' if none),
 * or { value: NaN } when it cannot read a number. `percent` is true when the learner typed "%".
 */
export function parseNumericAnswer(raw) {
  let text = String(raw ?? '')
    .replace(/[−–—‒]/g, '-') // minus, en and em dashes
    .replace(/[     ]/g, ' ') // non-breaking and thin spaces
    .replace(/[×]/g, 'x')
    .trim();
  if (!text) return { value: NaN, percent: false, unit: '' };
  const percent = /%\s*$/.test(text);
  // Strip one trailing unit (repeat once for things like "50 cm." or "30,000 credits").
  let unit = '';
  for (let i = 0; i < 2; i += 1) {
    const m = text.match(UNIT_TAIL);
    if (!m || m.index === 0 && !/\d/.test(text.slice(0, m.index))) break;
    unit = unit || m[0].trim().replace(/\.$/, '');
    text = text.slice(0, m.index).trim();
  }
  text = text.replace(/^[a-z]{1,3}\s*=\s*/i, '').replace(/^(?:about|approx\.?|roughly)\s+/i, '').replace(/^[≈~=]\s*/, '').replace(/^\+/, '');
  // Mixed number "1 1/2" or "-2 3/4".
  let m = text.match(/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) { const d = Number(m[4]); return { value: d ? (m[1] ? -1 : 1) * (Number(m[2]) + Number(m[3]) / d) : NaN, percent, unit }; }
  // Fraction "1/2" or "1 / 2" (decimals allowed: "2.5/5").
  m = text.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (m) { const d = Number(m[2]); return { value: d ? Number(m[1]) / d : NaN, percent, unit }; }
  // Thousands with commas or spaces: "43,200", "43 200", "1,800,000", "7,850.5".
  if (/^-?\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?$/.test(text)) return { value: Number(text.replace(/[ ,]/g, '')), percent, unit };
  // Thousands with dots and a decimal comma: "43.200,5".
  if (/^-?\d{1,3}(?:\.\d{3})+,\d+$/.test(text)) return { value: Number(text.replace(/\./g, '').replace(',', '.')), percent, unit };
  // A single comma with 1–2 digits after it and no dot is a decimal comma: "0,99", "8,5".
  if (/^-?\d+,\d{1,2}$/.test(text)) return { value: Number(text.replace(',', '.')), percent, unit };
  // Plain or scientific: "8.5", ".5", "1e-3", "2.4E3".
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(text)) return { value: Number(text), percent, unit };
  return { value: NaN, percent, unit };
}

/** Reads "50", "50 kg", "8.5°", "0,99", "1/2" and similar. Returns NaN when it cannot. */
export function parseAnswer(raw) {
  return parseNumericAnswer(raw).value;
}

const close = (a, b, tol) => Math.abs(a - b) <= (tol || 0) + 1e-9;
const normUnit = (u) => String(u || '').trim().toLowerCase().replace(/²/g, '2').replace(/³/g, '3');

/**
 * Checks a number answer against { answer, tolerance, unit, nudges }.
 * "99%" counts as 0.99 when the answer has no % unit, and 0.98 counts as 98 when it does.
 * A wrong answer can carry a targeted hint: a matching nudge ({ match, message }) or a
 * units hint when the number is right but in other units (0.5 typed when 50 cm is expected).
 */
export function checkAnswer(challenge, raw) {
  const parsed = parseNumericAnswer(raw);
  const { value } = parsed;
  if (!Number.isFinite(value)) return { correct: false, reason: 'not-a-number' };
  const tol = challenge.tolerance || 0;
  const pctAnswer = normUnit(challenge.unit) === '%';
  const candidates = [value];
  if (parsed.percent && !pctAnswer) candidates.push(value / 100);
  if (pctAnswer && Math.abs(value) <= 1 && Math.abs(challenge.answer) > 1) candidates.push(value * 100);
  if (candidates.some((v) => close(v, challenge.answer, tol))) return { correct: true, value };
  return { correct: false, value, nudge: answerNudge(challenge, value, parsed.unit) };
}

/** The targeted hint for a wrong number, or null. */
export function answerNudge(challenge, value, typedUnit = '') {
  const tol = challenge.tolerance || 0;
  for (const n of challenge.nudges || []) {
    const hit = typeof n.match === 'function' ? n.match(value) : close(value, Number(n.match), n.tolerance ?? tol);
    if (hit) return n.message;
  }
  const unit = challenge.unit;
  if (!unit || !Number.isFinite(challenge.answer) || challenge.answer === 0) return null;
  const want = canonUnit(unit);
  if (!UNIT_WORDS.has(want)) return null; // counts like "pods" or "settlers" have no other units
  const typed = canonUnit(typedUnit);
  if (typed && typed !== want && UNIT_WORDS.has(typed)) return `Check your units — this asks for ${unit}.`;
  for (const f of [10, 100, 1000, 60]) {
    if (close(value * f, challenge.answer, tol * f + 1e-6) || close(value / f, challenge.answer, tol)) return `Check your units — this asks for ${unit}.`;
  }
  return null;
}
// Measurement units where a factor of 10, 100, 1000 or 60 means a units slip (not counts like "pods").
const UNIT_WORDS = new Set(['m', 'cm', 'mm', 'km', 'l', 'kg', 't', 'g', 'kw', 'kwh', 'mw', 'w', 'h', 'min', 's', 'km/h', 'm/s', 'm/h', 'm2', 'cm2', 'kcal']);
const UNIT_SYNONYMS = {
  litres: 'l', liters: 'l', litre: 'l', liter: 'l', hours: 'h', hour: 'h', hr: 'h', hrs: 'h', minutes: 'min', minute: 'min',
  tonnes: 't', tonne: 't', 'm per hour': 'm/h', 'km/hr': 'km/h', 'seconds': 's'
};
function canonUnit(u) {
  const n = normUnit(u);
  return UNIT_SYNONYMS[n] || n;
}

/** Records a solve once: credits and the Build Bay part are granted the first time only. */
export function solveChallenge(state, challengeId) {
  const solved = state.mathsSolved || [];
  if (solved.includes(challengeId)) return { state, ok: false, reason: 'already-solved' };
  const ch = MATHS_CHALLENGES.find((c) => c.id === challengeId);
  if (!ch) return { state, ok: false, reason: 'unknown' };
  return {
    ok: true,
    challenge: ch,
    state: { ...state, credits: (state.credits || 0) + MATHS_CREDITS, mathsSolved: [...solved, challengeId] }
  };
}

export function setMathsBand(state, bandId) {
  return MATHS_BANDS.some((b) => b.id === bandId) ? { ...state, mathsBand: bandId } : state;
}
