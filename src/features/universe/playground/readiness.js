/**
 * Galaxy Readiness Challenge (curriculum compacting). A learner who is ready for a harder galaxy
 * can test out instead of playing every step of the one before: three problems at that galaxy's
 * level, one of each kind (a quantity to model, a spatial or engineering limit, and a mistake to
 * spot). All three right opens the galaxy now (journey.compacted). Earlier galaxies stay playable.
 *
 * Problems are original, written for SPARK. Pure model, no React.
 */
import { checkAnswer } from './mathsChallenges.js';

export const READINESS_KINDS = {
  model: 'Model the quantities',
  spatial: 'Spatial and engineering limits',
  verify: 'Spot the mistake'
};

const STEP_OPTIONS = ['Step 1', 'Step 2', 'Step 3', 'There is no mistake'];

export const READINESS = {
  'aurora-elliptical': [
    {
      id: 'rc-aurora-water', kind: 'model', type: 'number',
      prompt: 'Each greenhouse plant drinks 0.4 L of water a day. The 300 L tank is refilled every 5 days. What is the largest number of plants the tank can water?',
      answer: 150, unit: 'plants', tolerance: 0,
      why: 'One plant needs 0.4 × 5 = 2 L between refills, and 300 ÷ 2 = 150 plants.'
    },
    {
      id: 'rc-aurora-tiles', kind: 'spatial', type: 'number',
      prompt: 'The greenhouse floor is 12 m by 8 m. It is covered with square tiles 0.5 m on each side. How many tiles are needed?',
      answer: 384, unit: 'tiles', tolerance: 0,
      why: '24 tiles fit along 12 m and 16 along 8 m, so 24 × 16 = 384 tiles. (Floor area 96 m² ÷ 0.25 m² per tile gives the same.)'
    },
    {
      id: 'rc-aurora-verify', kind: 'verify', type: 'choice',
      prompt: 'Juno works out 30% of 250 settlers. Step 1: 10% of 250 is 25. Step 2: so 30% is 25 + 3 = 28. Step 3: 28 settlers. Which step has the mistake?',
      options: STEP_OPTIONS, correct: 1,
      why: 'Step 2: 30% is three lots of 10%, so 25 × 3 = 75, not 25 + 3.'
    }
  ],
  'cygnus-nebula': [
    {
      id: 'rc-cygnus-heater', kind: 'model', type: 'number',
      prompt: 'A heater uses 1.5 kW. Its battery stores 18 kWh, but 20% must stay in reserve. For how many hours can the heater run?',
      answer: 9.6, unit: 'hours', tolerance: 0.01,
      why: 'Usable energy is 80% of 18 = 14.4 kWh, and 14.4 ÷ 1.5 = 9.6 hours.'
    },
    {
      id: 'rc-cygnus-ramp', kind: 'spatial', type: 'number',
      prompt: 'A ramp must rise 3 m and be no steeper than 1 : 4 (1 m up for every 4 m along the ground). What is the shortest the sloping ramp can be, to 1 decimal place?',
      answer: 12.4, unit: 'm', tolerance: 0.05,
      why: 'At the steepest allowed slope it runs 3 × 4 = 12 m along the ground. Length = √(3² + 12²) = √153 ≈ 12.4 m.'
    },
    {
      id: 'rc-cygnus-verify', kind: 'verify', type: 'choice',
      prompt: 'Orin solves 3(x − 4) = 2x + 5. Step 1: 3x − 4 = 2x + 5. Step 2: x − 4 = 5. Step 3: x = 9. Which step has the mistake?',
      options: STEP_OPTIONS, correct: 0,
      why: 'Step 1: the 3 multiplies both terms, so 3(x − 4) = 3x − 12. Then x = 17.'
    }
  ],
  'helix-rift': [
    {
      id: 'rc-helix-decay', kind: 'model', type: 'number',
      prompt: 'A storage bank loses 5% of its charge every hour. It starts at 800 kWh. How much charge is left after 4 hours, to the nearest kWh?',
      answer: 652, unit: 'kWh', tolerance: 0.5,
      why: '800 × 0.95⁴ = 800 × 0.8145… ≈ 651.6, so 652 kWh. Taking 4 × 5% = 20% off (640) ignores that each loss is from a smaller charge.'
    },
    {
      id: 'rc-helix-wire', kind: 'spatial', type: 'number',
      prompt: 'A 24 m lightning mast is held by a wire from its top to a ground anchor 10 m from its base. The fittings need 2 m of extra wire. How long a wire must you cut?',
      answer: 28, unit: 'm', tolerance: 0,
      why: 'Wire span = √(24² + 10²) = √676 = 26 m, plus 2 m for fittings = 28 m.'
    },
    {
      id: 'rc-helix-verify', kind: 'verify', type: 'choice',
      prompt: 'Three sensors each fail with probability 0.2, independently. Byte works out P(at least one fails). Step 1: P(a sensor works) = 0.8. Step 2: P(all three work) = 0.8³ = 0.512. Step 3: P(at least one fails) = 0.512. Which step has the mistake?',
      options: STEP_OPTIONS, correct: 2,
      why: 'Step 3: “at least one fails” is the opposite of “all work”, so it is 1 − 0.512 = 0.488.'
    }
  ]
};

export const readinessFor = (galaxyId) => READINESS[galaxyId] || null;

/** Marks one problem. Choice answers are the option index as text. */
export function checkReadinessItem(item, raw) {
  if (item.type === 'choice') return raw !== '' && raw != null && Number(raw) === item.correct;
  return checkAnswer(item, raw).correct === true;
}

/** Marks the whole challenge: { passed, results: { [id]: boolean } }. Every problem must be right. */
export function checkReadiness(galaxyId, answers = {}) {
  const items = readinessFor(galaxyId) || [];
  const results = Object.fromEntries(items.map((it) => [it.id, checkReadinessItem(it, answers[it.id])]));
  return { passed: items.length > 0 && items.every((it) => results[it.id]), results };
}
