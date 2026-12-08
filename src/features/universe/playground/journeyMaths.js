/**
 * Mission maths: one olympiad-style checkpoint for each step of each galaxy's journey.
 * Grade 6 and up: Lyra Spiral (Grades 5–6 card) is Grade 6, then Grade 7, Grades 8–9 and Grades 10+.
 *
 * Problems are original and written for SPARK, in the style of SEAMO / AMC 8 / UKMT papers
 * (a short story, one clear question, a strategy that makes it easy). Each step of the journey
 * is done only when its activity AND its maths are done. Solving gives no credits.
 */

export const MISSION_MATHS = [
  /* ------------------------------------------------ Lyra Spiral · Thalassa · Grade 6 */
  {
    id: 'mm-lyra-lab', galaxyId: 'lyra-spiral', step: 'lab', grade: 'Grade 6',
    title: 'The faulty reading', heuristic: 'Work with totals, not averages',
    story: 'Your wind sensor logged 5 readings with a mean of 36 km/h. Then you found that one reading of 28 km/h should have been 58 km/h.',
    question: 'You fix the mistake and add a sixth reading. The new mean of all 6 readings is 42 km/h. What was the sixth reading?',
    answer: 42, unit: 'km/h', tolerance: 0,
    hints: [
      'A mean of 36 over 5 readings means the readings add up to 5 × 36.',
      'Fixing 28 to 58 adds 30 to that total.',
      'A mean of 42 over 6 readings means the new total is 6 × 42. The sixth reading is the difference.'
    ],
    solution: ['5 × 36 = 180', '180 + 30 = 210 after the fix', '6 × 42 = 252', '252 − 210 = 42 km/h'],
    nudges: [{ match: 72, message: 'Did you fix the faulty reading first? Changing 28 to 58 adds 30 to the total of 180.' }, { match: 48, message: 'Work with totals, not averages: the 5 readings add up to 5 × 36 = 180.' }]
  },
  {
    id: 'mm-lyra-storm', galaxyId: 'lyra-spiral', step: 'storm', grade: 'Grade 6',
    title: 'How strong is the frame?', heuristic: 'Use the rule backwards',
    story: 'Wind pushes harder the faster it blows: when the wind speed doubles, the push on a wall becomes 4 times as big; when it triples, 9 times as big.',
    question: 'A storm frame was tested in a 20 km/h wind. It can take 36 times the push of that test wind. What is the fastest wind it can take?',
    answer: 120, unit: 'km/h', tolerance: 0,
    hints: [
      'The push grows with the speed multiplied by itself: 2 → 4, 3 → 9.',
      'Which number times itself makes 36?',
      'The wind can be 6 times as fast as the test wind.'
    ],
    solution: ['Push × 36 means speed × 6, because 6 × 6 = 36', '20 × 6 = 120 km/h', 'So the frame survives the 110 km/h gusts.'],
    nudges: [{ match: 720, message: 'That is 20 × 36. The push grows with speed × speed, so 36 times the push is not 36 times the speed. Which number times itself makes 36?' }, { match: 56, message: 'Adding 36 does not work: the push grows with speed × speed. Which number times itself makes 36?' }]
  },
  {
    id: 'mm-lyra-crew', galaxyId: 'lyra-spiral', step: 'crew', grade: 'Grade 6',
    title: 'Filling the pods', heuristic: 'Suppose, then adjust',
    story: 'All 24 settlers need shelter in the crew’s 4 pods (6 each on average). For a family plan, some pods are set up small, sleeping 4, and some big, sleeping 8.',
    question: 'All 4 pods are used and every pod is exactly full. How many big pods are there?',
    answer: 2, unit: 'big pods', tolerance: 0,
    hints: [
      'Suppose all 4 pods were small. How many people would fit?',
      '4 × 4 = 16, so 8 people still need a place.',
      'Swapping a small pod for a big one makes room for 4 more people.'
    ],
    solution: ['All small: 4 × 4 = 16', '24 − 16 = 8 people short', 'Each swap adds 4: 8 ÷ 4 = 2 big pods', 'Check: 2 × 8 + 2 × 4 = 16 + 8 = 24'],
    nudges: [{ match: 4, message: 'If all 4 pods were big they would sleep 32, more than 24. Start from all small, then swap.' }]
  },

  /* ------------------------------------------- Aurora Elliptical · Aurelia · Grade 7 */
  {
    id: 'mm-aurora-lab', galaxyId: 'aurora-elliptical', step: 'lab', grade: 'Grade 7',
    title: 'Stronger plant food', heuristic: 'Track the part that stays the same',
    story: 'The greenhouse tank holds 40 litres of plant-food mix that is 15% plant-food concentrate and 85% water.',
    question: 'How many litres of pure plant-food concentrate must you add to make the mix 32% concentrate?',
    answer: 10, unit: 'litres', tolerance: 0,
    hints: [
      'Adding concentrate does not change the water. The water is 85% of 40 = 34 litres.',
      'After you add concentrate, the mix is 32% concentrate, so the same 34 L of water must be 100% − 32% = 68% of the new mix.',
      'If 68% of the new mix is 34 L, the whole mix is 34 ÷ 0.68 = 50 L. How much concentrate did you add?'
    ],
    solution: ['Water = 85% of 40 = 34 L, and it does not change', 'New mix: 34 L is 68%, so the mix is 34 ÷ 0.68 = 50 L', '50 − 40 = 10 L of concentrate added'],
    nudges: [{ match: 6.8, message: 'Adding concentrate makes the mix bigger too, so 32% is of the new total, not of 40 L. Track the water: it stays 34 L.' }, { match: 50, message: 'That is the size of the new mix. How much did you add to the 40 L?' }]
  },
  {
    id: 'mm-aurora-crew', galaxyId: 'aurora-elliptical', step: 'crew', grade: 'Grade 7',
    title: 'Seed trays', heuristic: 'Look at one more',
    story: 'A box holds fewer than 100 seeds. Planted in rows of 4, 3 are left over. In rows of 5, 4 are left over. In rows of 6, 5 are left over.',
    question: 'How many seeds are in the box?',
    answer: 59, unit: 'seeds', tolerance: 0,
    hints: [
      'Each time, the box is exactly 1 seed short of filling the last row.',
      'So one more seed would fill rows of 4, 5 and 6 exactly.',
      'The smallest number that 4, 5 and 6 all divide is 60.'
    ],
    solution: ['Seeds + 1 is a multiple of 4, 5 and 6', 'LCM(4, 5, 6) = 60', 'Seeds = 60 − 1 = 59 (the next, 119, is too many)']
  },

  /* --------------------------------------- Cygnus Vortex · Nyxara · Grades 8–9 */
  {
    id: 'mm-cygnus-lab', galaxyId: 'cygnus-nebula', step: 'lab', grade: 'Grades 8–9',
    title: 'Straight back to base', heuristic: 'Combine the moves, then use Pythagoras',
    story: 'On the ice, a rescue rover drives 9 km north, 4 km east, 3 km north and then 5 km east.',
    question: 'How far is the rover from where it started, in a straight line?',
    answer: 15, unit: 'km', tolerance: 0,
    hints: [
      'Add the north moves together and the east moves together.',
      'That makes one right-angled triangle: 12 km north and 9 km east.',
      'Distance² = 12² + 9².'
    ],
    solution: ['North: 9 + 3 = 12 km. East: 4 + 5 = 9 km', '12² + 9² = 144 + 81 = 225', '√225 = 15 km']
  },
  {
    id: 'mm-cygnus-crew', galaxyId: 'cygnus-nebula', step: 'crew', grade: 'Grades 8–9',
    title: 'Pumping out the tunnel', heuristic: 'Work as a fraction per hour',
    story: 'Geothermal meltwater from a warm vent has flooded an ice tunnel at Camp B. Pump A alone empties it in 6 hours. Pumps A and B together empty it in 2 hours.',
    question: 'Both pumps run for 1 hour, then pump B breaks. How many more hours does pump A need to finish?',
    answer: 3, unit: 'hours', tolerance: 0,
    hints: [
      'Together the pumps empty 1/2 of the tunnel each hour.',
      'After 1 hour, 1/2 of the water is still there.',
      'Pump A empties 1/6 each hour on its own.'
    ],
    solution: ['Together: 1/2 per hour, so after 1 hour 1/2 is left', 'A alone: 1/6 per hour', '(1/2) ÷ (1/6) = 3 hours']
  },

  /* --------------------------------------- Helix Rift · Tempestra · Grades 10+ */
  {
    id: 'mm-helix-lab', galaxyId: 'helix-rift', step: 'lab', grade: 'Grades 10+',
    title: 'Catching the lightning', heuristic: 'Use the opposite event',
    story: 'Three lightning sensors work on their own. Two of them each catch a strike with probability 0.8. The third catches it with probability 0.5.',
    question: 'What is the probability, as a percentage, that at least one sensor catches the strike?',
    answer: 98, unit: '%', tolerance: 0,
    hints: [
      '"At least one" is the opposite of "none of them".',
      'The chance a sensor misses is 1 − its chance to catch.',
      'P(all miss) = 0.2 × 0.2 × 0.5.'
    ],
    solution: ['P(all miss) = 0.2 × 0.2 × 0.5 = 0.02', 'P(at least one) = 1 − 0.02 = 0.98 = 98%']
  },
  {
    id: 'mm-helix-crew', galaxyId: 'helix-rift', step: 'crew', grade: 'Grades 10+',
    title: 'The leaking battery', heuristic: 'Repeated percentage change',
    story: 'The settlement’s main storage bank holds 1000 kWh (as much as 50 of the 20 kWh night batteries). A fault makes it lose 10% of the charge it has at the start of each hour.',
    question: 'After how many whole hours does the charge first drop below 500 kWh?',
    answer: 7, unit: 'hours', tolerance: 0,
    hints: [
      'Losing 10% means multiplying by 0.9 each hour.',
      'You need the first n with 1000 × 0.9ⁿ < 500, so 0.9ⁿ < 0.5.',
      '0.9⁶ ≈ 0.531 and 0.9⁷ ≈ 0.478.'
    ],
    solution: ['Charge after n hours = 1000 × 0.9ⁿ', '0.9⁶ ≈ 0.531 → 531 kWh (not yet)', '0.9⁷ ≈ 0.478 → 478 kWh, so 7 hours']
  }
];

export const missionMaths = (galaxyId, step) => MISSION_MATHS.find((m) => m.galaxyId === galaxyId && m.step === step) || null;
export const missionMathsById = (id) => MISSION_MATHS.find((m) => m.id === id) || null;
