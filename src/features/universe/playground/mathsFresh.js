/**
 * "Fresh versions": a sibling of each mission maths problem with the same structure and new
 * numbers. A learner who is stuck sees the worked solution of the original, then proves the
 * method on its fresh version, so nobody hits a dead end and the step still means mastery.
 * Each version is self-contained (it repeats any facts it needs). Written for SPARK.
 */
export const FRESH_VERSIONS = {
  /* ---------- journey checkpoints (journeyMaths.js) ---------- */
  'mm-lyra-lab': {
    story: 'A rain sensor logged 4 readings with a mean of 30 mm. One reading of 22 mm should have been 46 mm.',
    question: 'You fix it and add a fifth reading. The new mean of all 5 readings is 35 mm. What was the fifth reading?',
    answer: 31, unit: 'mm', tolerance: 0,
    solution: ['4 × 30 = 120', 'Fixing 22 to 46 adds 24: 144', '5 × 35 = 175', '175 − 144 = 31 mm']
  },
  'mm-lyra-storm': {
    story: 'When the wind speed doubles, its push becomes 4 times as big; when it triples, 9 times as big.',
    question: 'A shelter wall was tested in a 15 km/h wind. It can take 49 times that push. What is the fastest wind it can take?',
    answer: 105, unit: 'km/h', tolerance: 0,
    solution: ['49 = 7 × 7, so the wind can be 7 times as fast', '15 × 7 = 105 km/h']
  },
  'mm-lyra-crew': {
    story: '33 settlers sleep in 6 pods. Small pods sleep 4 and big pods sleep 7.',
    question: 'All 6 pods are used and every pod is exactly full. How many big pods are there?',
    answer: 3, unit: 'big pods', tolerance: 0,
    solution: ['All small: 6 × 4 = 24', '33 − 24 = 9 people short', 'Each swap adds 3: 9 ÷ 3 = 3 big pods', 'Check: 3 × 7 + 3 × 4 = 21 + 12 = 33']
  },
  'mm-aurora-lab': {
    story: 'A 60 L tank of plant food is 20% concentrate and 80% water.',
    question: 'How many litres of pure concentrate must you add to make it 40% concentrate?',
    answer: 20, unit: 'litres', tolerance: 0,
    solution: ['Water = 80% of 60 = 48 L, and it does not change', 'New mix: 48 L is 60%, so the mix is 48 ÷ 0.6 = 80 L', '80 − 60 = 20 L of concentrate added']
  },
  'mm-aurora-crew': {
    story: 'A tray holds between 12 and 30 seeds. In rows of 2, 1 is left over. In rows of 3, 2 are left over. In rows of 4, 3 are left over.',
    question: 'How many seeds are in the tray?',
    answer: 23, unit: 'seeds', tolerance: 0,
    solution: ['Seeds + 1 is a multiple of 2, 3 and 4', 'LCM(2, 3, 4) = 12, so seeds + 1 is 12, 24, 36…', 'Seeds = 11 or 23; only 23 is between 12 and 30']
  },
  'mm-cygnus-lab': {
    story: 'A rover drives 7 km north, 3 km east, 5 km north and then 2 km east.',
    question: 'How far is it from where it started, in a straight line?',
    answer: 13, unit: 'km', tolerance: 0,
    solution: ['North: 7 + 5 = 12 km. East: 3 + 2 = 5 km', '12² + 5² = 144 + 25 = 169', '√169 = 13 km']
  },
  'mm-cygnus-crew': {
    story: 'Pump A alone empties a flooded tunnel in 8 hours. Pumps A and B together empty it in 4 hours.',
    question: 'Both pumps run for 2 hours, then pump B breaks. How many more hours does pump A need?',
    answer: 4, unit: 'hours', tolerance: 0,
    solution: ['Together: 1/4 per hour, so after 2 hours 1/2 is left', 'A alone: 1/8 per hour', '(1/2) ÷ (1/8) = 4 hours']
  },
  'mm-helix-lab': {
    story: 'Three sensors work on their own. Two catch a strike with probability 0.9 each. The third catches it with probability 0.6.',
    question: 'What is the probability, as a percentage, that at least one sensor catches the strike?',
    answer: 99.6, unit: '%', tolerance: 0.05,
    solution: ['P(all miss) = 0.1 × 0.1 × 0.4 = 0.004', 'P(at least one) = 1 − 0.004 = 0.996 = 99.6%']
  },
  'mm-helix-crew': {
    story: 'A storage bank holds 1200 kWh and loses 15% of the charge it has at the start of each hour.',
    question: 'After how many whole hours does the charge first drop below 300 kWh?',
    answer: 9, unit: 'hours', tolerance: 0,
    solution: ['Charge after n hours = 1200 × 0.85ⁿ', 'Need 0.85ⁿ < 0.25', '0.85⁸ ≈ 0.272 (not yet), 0.85⁹ ≈ 0.232, so 9 hours']
  },

  /* ---------- planet missions (planetMissions.js) ---------- */
  'pm-thal-shelter-pods': {
    story: '30 settlers need bunks. Each pod has 10 bunks, and in a storm 30% of the bunks hold supplies.',
    question: 'How many pods are needed so every settler has a bunk?',
    answer: 5, unit: 'pods', tolerance: 0,
    solution: ['30% of 10 = 3 bunks for supplies, so 7 for people', '30 ÷ 7 ≈ 4.3', 'Round up: 5 pods']
  },
  'pm-thal-shelter-water': {
    story: 'A full 300 L tank. 20 settlers each drink 3 L a day, then 15 L of rain comes in each day. The storm lasts 4 days.',
    question: 'How many litres are left when the storm ends?',
    answer: 120, unit: 'litres', tolerance: 0,
    solution: ['Each day: drink 60 L, rain adds 15 L: down 45 L a day', '300 − 4 × 45 = 120 L']
  },
  'pm-thal-wind-hours': {
    story: 'One week (168 h) of wind: 30 h at 0% of full power, 40 h at 20%, 50 h at 40%, 40 h at 80%, 8 h at 100%.',
    question: 'How many hours of full power did one turbine give this week?',
    answer: 68, unit: 'hours', tolerance: 0.01,
    solution: ['30 × 0 + 40 × 0.2 + 50 × 0.4 + 40 × 0.8 + 8 × 1', '= 0 + 8 + 20 + 32 + 8 = 68 hours']
  },
  'pm-thal-wind-factor': {
    story: 'A turbine gave 63 hours of full power in a 168-hour week.',
    question: 'What is its capacity factor (full-power hours ÷ all hours), as a percentage to one decimal place?',
    answer: 37.5, unit: '%', tolerance: 0.05,
    solution: ['63 ÷ 168 = 0.375', '= 37.5%']
  },
  'pm-thal-wind-turbines': {
    story: 'Each turbine gives 1 MW at full power, and its capacity factor is 37.5%.',
    question: 'The station needs 2.5 MW on average. How many turbines must it build?',
    answer: 7, unit: 'turbines', tolerance: 0,
    solution: ['Average per turbine = 0.375 MW', '2.5 ÷ 0.375 ≈ 6.67', 'Round up: 7 turbines']
  },
  'pm-thal-tide-rate': {
    story: 'At 05:00 the tide is 0.8 m. It rises steadily to 4.4 m at 09:00.',
    question: 'How many metres does it rise each hour?',
    answer: 0.9, unit: 'm per hour', tolerance: 0.001,
    solution: ['4.4 − 0.8 = 3.6 m in 4 hours', '3.6 ÷ 4 = 0.9 m per hour']
  },
  'pm-thal-tide-time': {
    story: 'The tide is 0.8 m at 05:00 and rises 0.9 m each hour.',
    question: 'The alarm sounds at 3.5 m. How many hours after 05:00 is that?',
    answer: 3, unit: 'hours', tolerance: 0,
    solution: ['3.5 − 0.8 = 2.7 m to rise', '2.7 ÷ 0.9 = 3 hours, so at 08:00']
  },
  'pm-thal-tide-surge': {
    story: 'High tide is 4.4 m. A storm surge makes it 25% higher. A fixed deck stands 5.2 m above the zero mark.',
    question: 'By how many centimetres does the water go over the deck?',
    answer: 30, unit: 'cm', tolerance: 0,
    solution: ['4.4 × 1.25 = 5.5 m', '5.5 − 5.2 = 0.3 m = 30 cm']
  },
  'pm-thal-ignis-time': {
    story: 'A moon base is 2,100,000 km away. The ship flies at 35,000 km/h.',
    question: 'How many hours does the flight take?',
    answer: 60, unit: 'hours', tolerance: 0,
    solution: ['2,100,000 ÷ 35,000 = 60 hours']
  },
  'pm-thal-ignis-fuel': {
    story: 'A 60-hour flight burns 2 tonnes of fuel every 10 hours, plus 5 t to launch and 3 t to land.',
    question: 'How many tonnes of fuel does the whole trip need?',
    answer: 20, unit: 'tonnes', tolerance: 0,
    solution: ['6 × 2 = 12 t in flight', '12 + 5 + 3 = 20 t']
  },
  'pm-thal-ignis-food': {
    story: 'The flight takes 60 hours. 5 crew each eat 2 kg of food a day.',
    question: 'Round the flight up to whole days, then add 1 spare day. How many kg of food must the ship carry?',
    answer: 40, unit: 'kg', tolerance: 0,
    solution: ['60 h = 2.5 days → 3 days, + 1 spare = 4 days', '5 × 2 × 4 = 40 kg']
  },
  'pm-aur-gh-modules': {
    story: '48 settlers each need 2,000 kcal a day. One greenhouse module grows 25,000 kcal a day.',
    question: 'How many modules feed everyone?',
    answer: 4, unit: 'modules', tolerance: 0,
    solution: ['48 × 2,000 = 96,000 kcal', '96,000 ÷ 25,000 = 3.84', 'Round up: 4 modules']
  },
  'pm-aur-gh-growth': {
    story: 'A module grows 25,000 kcal a day. Better seeds raise its yield by 10% each season.',
    question: 'After 2 seasons, how many kcal a day does it grow?',
    answer: 30250, unit: 'kcal', tolerance: 0,
    solution: ['25,000 × 1.1 = 27,500', '27,500 × 1.1 = 30,250 kcal']
  },
  'pm-aur-water-mm': {
    story: '480 plants each need 0.25 L a day. The roof is 10 m by 6 m. 1 mm of rain on 1 m² gives 1 L.',
    question: 'How many mm of rain a day must the roof collect to water every plant?',
    answer: 2, unit: 'mm', tolerance: 0,
    solution: ['480 × 0.25 = 120 L a day', '10 × 6 = 60 m²', '120 ÷ 60 = 2 mm']
  },
  'pm-aur-water-week': {
    story: 'The tank starts the week with 150 L and gives 60 L to the plants every day. The 60 m² roof collects rain: 1 mm gives 1 L per m². Rain (mm), Day 1 to Day 7: 0, 0, 5, 0, 3, 0, 0. The tank never fills up.',
    question: 'How many litres are in the tank at the end of the week?',
    answer: 210, unit: 'L', tolerance: 0,
    solution: ['In: 8 × 60 = 480 L', 'Out: 7 × 60 = 420 L', '150 + 480 − 420 = 210 L']
  },
  'pm-aur-water-reserve': {
    story: 'The tank gives 60 L a day and holds 40 L. Days 1 to 3 have no rain.',
    question: 'How much extra water is needed before Day 4 so the tank never runs dry?',
    answer: 140, unit: 'L', tolerance: 0,
    solution: ['3 × 60 = 180 L needed', '180 − 40 = 140 L extra']
  },
  'pm-nyx-rescue-ramp': {
    story: 'An ice ramp rises 1.6 m over a level distance of 6.3 m.',
    question: 'How long is the sloping ramp surface, in metres?',
    answer: 6.5, unit: 'm', tolerance: 0.01,
    solution: ['1.6² + 6.3² = 2.56 + 39.69 = 42.25', '√42.25 = 6.5 m']
  },
  'pm-nyx-rescue-speed': {
    story: 'A 15 km route: the sled goes out at 10 km/h and comes back at 15 km/h.',
    question: 'What is its average speed for the whole round trip, in km/h?',
    answer: 12, unit: 'km/h', tolerance: 0.01,
    solution: ['Out: 15 ÷ 10 = 1.5 h. Back: 15 ÷ 15 = 1 h', '30 km ÷ 2.5 h = 12 km/h']
  },
  'pm-nyx-ice-days': {
    story: 'Ice is safe at 18 cm or more. Today it is 5 cm and it grows 2 cm a day.',
    question: 'After how many whole days is it first 18 cm or thicker?',
    answer: 7, unit: 'days', tolerance: 0,
    solution: ['2d ≥ 13, so d ≥ 6.5', 'First whole day: 7 (5 + 14 = 19 cm)']
  },
  'pm-nyx-ice-area': {
    story: 'A safe zone is a circle of radius 40 m. Use π ≈ 3.14.',
    question: 'What is its area, in m²?',
    answer: 5024, unit: 'm²', tolerance: 10,
    solution: ['40² = 1,600', '3.14 × 1,600 = 5,024 m²']
  },
  'pm-tem-grid-energy': {
    story: '3 turbines each give 4 kW at full power. Their capacity factor is 25%.',
    question: 'How many kWh do they give in one day on average?',
    answer: 72, unit: 'kWh', tolerance: 0,
    solution: ['12 × 0.25 = 3 kW on average', '3 × 24 = 72 kWh']
  },
  'pm-tem-grid-battery': {
    story: 'At night a clinic uses 5 kW for 7 calm hours. Each battery stores 15 kWh.',
    question: 'What is the fewest batteries that keep it running?',
    answer: 3, unit: 'batteries', tolerance: 0,
    solution: ['5 × 7 = 35 kWh', '35 ÷ 15 ≈ 2.33', 'Round up: 3 batteries']
  },
  'pm-tem-light-distance': {
    story: 'Sound travels at 340 m/s. Thunder came 4.5 s after the flash.',
    question: 'How many metres away was the strike?',
    answer: 1530, unit: 'm', tolerance: 0,
    solution: ['340 × 4.5 = 1,530 m']
  },
  'pm-tem-light-chance': {
    story: 'A lightning rod has a 4% chance of a strike in any hour, independently.',
    question: 'What is the probability, as a percentage to one decimal place, that it is NOT struck in 12 hours?',
    answer: 61.3, unit: '%', tolerance: 0.6,
    solution: ['0.96¹² ≈ 0.6127', '≈ 61.3%']
  },
  /* ---------- elective tracks (Step B) ---------- */
  'pm-thal-grav-weight': { story: 'On a planet with 1.5 times Earth’s gravity, g ≈ 14.7 N per kg.', question: 'A settler has a mass of 30 kg. What is their weight there, in newtons?', answer: 441, unit: 'N', tolerance: 0, solution: ['W = m × g = 30 × 14.7', '= 441 N'] },
  'pm-thal-grav-plan': { story: 'A balance plan starts at 10 step-ups a day in week 1 and adds 4 more each week.', question: 'In which week does it first reach 34 step-ups a day?', answer: 7, unit: 'week', tolerance: 0, solution: ['10 + 4 × (w − 1) = 34', '4 × (w − 1) = 24, so w − 1 = 6', 'Week 7'] },
  'pm-thal-clim-light': { story: 'Earth gets about 1,361 W/m² of sunlight. A planet gets 0.9 times as much.', question: 'How many W/m² reach the top of its air, to the nearest whole number?', answer: 1225, unit: 'W/m²', tolerance: 0.5, solution: ['1,361 × 0.9 = 1,224.9', '≈ 1,225 W/m²'] },
  'pm-thal-clim-green': { story: 'Without air a planet would be 250 K. Its air warms it by 20 degrees.', question: 'What is its average temperature in °C?', answer: -3, unit: '°C', tolerance: 0, solution: ['250 + 20 = 270 K', '270 − 273 = −3 °C'] },
  'pm-aur-nut-protein': { story: 'Each of 24 settlers needs 55 g of protein a day. Lentils give 110 g of protein per kg.', question: 'How many kg of lentils a day are needed?', answer: 12, unit: 'kg', tolerance: 0.01, solution: ['24 × 55 = 1,320 g', '1,320 ÷ 110 = 12 kg'] },
  'pm-aur-nut-vitd': { story: 'Each settler needs 20 µg of vitamin D a day. A 30 µg tablet is given every other day.', question: 'On average, how many µg a day is each settler short?', answer: 5, unit: 'µg', tolerance: 0.01, solution: ['30 ÷ 2 = 15 µg a day', '20 − 15 = 5 µg short'] },
  'pm-aur-light-roof': { story: 'A planet gets 0.8 times Earth’s 1,361 W/m². A glass roof lets 90% through.', question: 'How many W/m² reach the plants, to the nearest whole number?', answer: 980, unit: 'W/m²', tolerance: 0.5, solution: ['1,361 × 0.8 = 1,088.8', '× 0.9 = 979.9 ≈ 980 W/m²'] },
  'pm-aur-light-ratio': { story: 'Planet P gets 1.20 times Earth’s starlight; planet Q gets 0.45 times. Both use the same roof.', question: 'How many times more light do P’s plants get, to 1 decimal place?', answer: 2.7, unit: 'times', tolerance: 0.05, solution: ['The roof cancels', '1.20 ÷ 0.45 ≈ 2.67 ≈ 2.7'] },
  'pm-nyx-body-rewarm': { story: 'A climber’s core temperature is 33.5 °C. Safe rewarming adds 1.2 °C per hour. Target: 36.5 °C.', question: 'How many minutes does rewarming take?', answer: 150, unit: 'minutes', tolerance: 0, solution: ['36.5 − 33.5 = 3 °C', '3 ÷ 1.2 = 2.5 h', '2.5 × 60 = 150 minutes'] },
  'pm-nyx-body-oxygen': { story: 'Hard work uses 1.5 L of oxygen a minute. A pack holds 450 L.', question: 'How many hours does one pack last, to 1 decimal place?', answer: 5, unit: 'hours', tolerance: 0.05, solution: ['450 ÷ 1.5 = 300 minutes', '300 ÷ 60 = 5.0 hours'] },
  'pm-nyx-alb-snow': { story: 'A moon gets 400 W/m² of starlight. Old snow reflects 70% of it.', question: 'How many W/m² does the snow absorb?', answer: 120, unit: 'W/m²', tolerance: 0.5, solution: ['Absorbed = 1 − 0.70 = 0.30', '400 × 0.30 = 120 W/m²'] },
  'pm-nyx-alb-roof': { story: 'Old snow absorbs 30% of starlight. A black panel absorbs 96%.', question: 'How many times more does the panel absorb, to 1 decimal place?', answer: 3.2, unit: 'times', tolerance: 0.05, solution: ['0.96 ÷ 0.30 = 3.2'] },
  'pm-nyx-sled-pressure': { story: 'A sled pushes down with 2,400 N on 2 runners, each 1.5 m long and 4 cm wide.', question: 'What pressure does it put on the ice, in Pa?', answer: 20000, unit: 'Pa', tolerance: 0, solution: ['A = 2 × 1.5 × 0.04 = 0.12 m²', 'P = 2,400 ÷ 0.12 = 20,000 Pa'] },
  'pm-nyx-sled-width': { story: 'A sled pushes down with 2,400 N on 2 runners, each 1.5 m long. Safe ice: 8,000 Pa.', question: 'How wide must each runner be, in cm?', answer: 10, unit: 'cm', tolerance: 0.01, solution: ['A = 2,400 ÷ 8,000 = 0.3 m²', 'Each: 0.15 ÷ 1.5 = 0.1 m', '= 10 cm'] },
  'pm-tem-rad-storm': { story: 'During a 4-day flare, each settler works outdoors 1.5 hours a day at 0.4 mSv per hour.', question: 'What dose do they get outdoors, in mSv?', answer: 2.4, unit: 'mSv', tolerance: 0.01, solution: ['4 × 1.5 = 6 hours', '6 × 0.4 = 2.4 mSv'] },
  'pm-tem-rad-year': { story: 'Indoors: 200 days × 10 hours at 0.015 mSv per hour. Plus a 4 mSv storm dose.', question: 'What is the total yearly dose, in mSv?', answer: 34, unit: 'mSv', tolerance: 0, solution: ['200 × 10 × 0.015 = 30 mSv', '30 + 4 = 34 mSv'] },
  'pm-tem-orb-closer': { story: 'Starlight S ∝ 1 ÷ a². A planet moves to 0.5 times its orbit size.', question: 'How many times more starlight does it get?', answer: 4, unit: 'times', tolerance: 0.005, solution: ['1 ÷ 0.5² = 1 ÷ 0.25', '= 4'] },
  'pm-tem-orb-dist': { story: 'For Earth-like starlight, a = √L AU. A star gives 0.04 times the Sun’s light.', question: 'How far out (AU, to 3 decimal places) is Earth-like starlight?', answer: 0.2, unit: 'AU', tolerance: 0.0005, solution: ['a = √0.04', '= 0.200 AU'] },
  'pm-tem-air-net': { story: '80 settlers add 300 ppm of CO₂ an hour. Three scrubbers each remove 160 ppm an hour.', question: 'By how many ppm does CO₂ change each hour? (Use a minus sign for a drop.)', answer: -180, unit: 'ppm/h', tolerance: 0, solution: ['300 − 3 × 160 = 300 − 480', '= −180 ppm per hour'] },
  'pm-tem-air-hours': { story: 'Air is at 2,700 ppm of CO₂ and falls 180 ppm each hour. Target: 1,000 ppm.', question: 'How many hours, to 1 decimal place, until it is fresh again?', answer: 9.4, unit: 'hours', tolerance: 0.05, solution: ['2,700 − 1,000 = 1,700 ppm', '1,700 ÷ 180 ≈ 9.4 hours'] }
};

/** The fresh version of a problem as a full problem object (same id root, no hints), or null. */
export function freshVersionOf(problem) {
  const v = problem ? FRESH_VERSIONS[problem.id] : null;
  return v ? { id: `${problem.id}-fresh`, heuristic: problem.heuristic, hints: [], nudges: [], ...v } : null;
}
