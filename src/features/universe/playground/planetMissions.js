/**
 * Planet missions: what the crew does on the planet after the core journey steps (field lab,
 * storm test, crew mission). They open one at a time, in order, until every mission on the
 * planet is done; only then does the next galaxy open.
 *
 * Maths is the key of every mission: each one is 2 or 3 linked maths steps (Grade 6 and up),
 * and some also ask the crew to build what they worked out in the Build Bay (the crew mission's
 * existing build checklist in missionBuilds.js).
 *
 * Problems are original, written for SPARK. Facts about the planets are fictional; the maths and
 * the science methods are real. Solving gives no credits (the build keeps its existing reward).
 */

export const PLANET_MISSIONS = [
  /* ---------------------------------------------------------- Thalassa · Lyra Spiral */
  {
    id: 'pm-thalassa-shelter', galaxyId: 'lyra-spiral', planetId: 'thalassa', grade: 'Grade 6',
    title: 'Build the storm shelter', place: 'Landing pad',
    brief: 'Your crew won the plan for the shelter. Check the numbers for the 24 settlers, then build it on your base.',
    facts: ['24 settlers must fit in the shelter.', 'Each pod has 8 bunks. In a storm, 25% of the bunks hold supplies instead of people.', 'Each settler needs 3 litres of water a day, and the storm lasts 3 days.', 'The sealed rain tank holds 250 litres when full. Each day the settlers drink 72 L first, then 10 litres of rain refills the tank.'],
    build: 'crew-storm-shelter',
    steps: [
      {
        id: 'pm-thal-shelter-pods', title: 'Bunks and supplies', heuristic: 'Percent of a total',
        question: 'How many pods does the shelter need so that all 24 settlers have a bunk during the storm?',
        answer: 4, unit: 'pods', tolerance: 0,
        hints: ['25% of 8 bunks hold supplies. How many bunks is that?', 'So each pod has 8 − 2 = 6 bunks for people.', 'How many groups of 6 make 24?'],
        solution: ['25% of 8 = 2 bunks for supplies', '8 − 2 = 6 bunks for people in each pod', '24 ÷ 6 = 4 pods']
      },
      {
        id: 'pm-thal-shelter-water', title: 'Water for three days', heuristic: 'Track what comes in and what goes out',
        question: 'The tank is full when the storm starts. How many litres are left in it when the storm ends?',
        answer: 64, unit: 'litres', tolerance: 0,
        hints: ['Each day the settlers drink 24 × 3 = 72 litres.', 'Then 10 litres of rain come in, so each day the tank goes down by 72 − 10 = 62 litres.', 'Day by day: 250 → 188 → 126 → 64. The tank is never over 250 L.'],
        solution: ['Each day: drink 72 L, then rain adds 10 L: down 62 L a day', 'Day 1: 250 − 72 + 10 = 188 L. Day 2: 126 L. Day 3: 64 L', '250 − 3 × 62 = 64 L, so one tank is enough'],
        nudges: [{ match: 34, message: 'That counts no rain at all. Rain adds 10 litres after the settlers drink each day.' }]
      }
    ]
  },
  {
    id: 'pm-thalassa-wind', galaxyId: 'lyra-spiral', planetId: 'thalassa', grade: 'Grade 7',
    title: 'Is the wind worth it?', place: 'Weather mast',
    brief: 'After the storm the station wants wind turbines. Your wind sensors logged one week (168 hours). Is wind power worth it?',
    facts: ['Below 3 m/s: 20 h at 0% of full power', '3–6 m/s: 50 h at 10%', '6–9 m/s: 60 h at 35%', '9–12 m/s: 30 h at 75%', '12 m/s or more: 8 h at 100%', 'Each turbine gives 1 MW at full power.'],
    steps: [
      {
        id: 'pm-thal-wind-hours', title: 'Full-power hours', heuristic: 'Weighted total',
        question: 'Add up hours × share of full power for every band. How many hours of full power did one turbine give this week?',
        answer: 56.5, unit: 'hours', tolerance: 0.01,
        hints: ['For each band multiply: 50 × 0.10, 60 × 0.35 and so on.', '0 + 5 + 21 + 22.5 + 8.'],
        solution: ['20 × 0 + 50 × 0.1 + 60 × 0.35 + 30 × 0.75 + 8 × 1', '= 0 + 5 + 21 + 22.5 + 8 = 56.5 hours']
      },
      {
        id: 'pm-thal-wind-factor', title: 'Capacity factor', heuristic: 'Part of a whole as a percentage',
        question: 'The capacity factor is full-power hours ÷ all hours. What is it, as a percentage to one decimal place?',
        answer: 33.6, unit: '%', tolerance: 0.05,
        hints: ['All hours = 168.', '56.5 ÷ 168 ≈ 0.3363.', 'As a percentage: × 100, then round to one decimal place.'],
        solution: ['56.5 ÷ 168 ≈ 0.3363', '≈ 33.6%'],
        nudges: [{ match: (v) => Math.abs(v - 33.6) <= 1 || Math.abs(v - 0.336) <= 0.01, message: 'Close. Divide carefully and round to one decimal place: 56.5 ÷ 168 = 0.3363…, which is 33.6%.' }]
      },
      {
        id: 'pm-thal-wind-turbines', title: 'How many turbines?', heuristic: 'Use your answer, then round up',
        question: 'The station needs 2 MW on average. How many 1 MW turbines must it build?',
        answer: 6, unit: 'turbines', tolerance: 0,
        hints: ['Use the capacity factor from step 2 (33.6%, or exactly 56.5 ÷ 168): one turbine gives on average about 0.336 MW.', '2 ÷ 0.336 ≈ 5.95.', 'You cannot build part of a turbine, so round up.'],
        solution: ['Average per turbine ≈ 0.336 MW', '2 ÷ 0.336 ≈ 5.95', 'Round up: 6 turbines'],
        nudges: [{ match: 7, message: 'Check the capacity factor you used: it is 33.6% (56.5 ÷ 168). 2 ÷ 0.336 ≈ 5.95, so 6 turbines are enough.' }, { match: 5, message: '5 turbines give only about 5 × 0.336 = 1.68 MW. Round up, not down.' }]
      }
    ]
  },
  {
    id: 'pm-thalassa-tide', galaxyId: 'lyra-spiral', planetId: 'thalassa', grade: 'Grade 6',
    title: 'Tide watch', place: 'Tide gauge',
    brief: 'Storms are worse at high tide. Read the tide gauge and check whether the research platform stays dry.',
    facts: ['At 06:00 the tide is 1.2 m.', 'It rises steadily to 4.8 m at 12:00.', 'The research platform stands on a fixed coastal pier (it does not float), so its deck stays 5.5 m above the zero mark at every tide.'],
    steps: [
      {
        id: 'pm-thal-tide-rate', title: 'How fast it rises', heuristic: 'Rate = change ÷ time',
        question: 'How many metres does the tide rise each hour?',
        answer: 0.6, unit: 'm per hour', tolerance: 0.001,
        hints: ['Change: 4.8 − 1.2 = 3.6 m.', 'Time: 06:00 to 12:00 is 6 hours.'],
        solution: ['3.6 m ÷ 6 h = 0.6 m per hour']
      },
      {
        id: 'pm-thal-tide-time', title: 'The warning level', heuristic: 'Work from the rate',
        question: 'The alarm sounds when the tide reaches 3.6 m. How many hours after 06:00 is that?',
        answer: 4, unit: 'hours', tolerance: 0,
        hints: ['It must rise 3.6 − 1.2 = 2.4 m.', 'At 0.6 m an hour …'],
        solution: ['2.4 ÷ 0.6 = 4 hours, so at 10:00']
      },
      {
        id: 'pm-thal-tide-surge', title: 'Storm surge', heuristic: 'Percent increase',
        question: 'A storm surge makes the high tide 25% higher. By how many centimetres does the water go over the deck?',
        answer: 50, unit: 'cm', tolerance: 0,
        hints: ['25% higher: 4.8 × 1.25.', 'That is 6.0 m. The deck is at 5.5 m.', '1 m = 100 cm.'],
        solution: ['4.8 × 1.25 = 6.0 m', '6.0 − 5.5 = 0.5 m = 50 cm over the deck'],
        nudges: [{ match: 1.2, message: 'That is how much higher the tide gets (6.0 − 4.8). Compare the new high tide with the deck at 5.5 m.' }]
      }
    ]
  },
  {
    id: 'pm-thalassa-ignis', galaxyId: 'lyra-spiral', planetId: 'thalassa', grade: 'Grade 6',
    title: 'Plan the jump to Ignis', place: 'Launch pad',
    brief: 'Thalassa is safe. Your crew’s last job here: plan the trip to Ignis, the lava world in the same system.',
    facts: ['Ignis is 1,800,000 km away.', 'The ship flies at 45,000 km/h.', 'It burns 3 tonnes of fuel every 10 hours, plus 4 t to launch and 2 t to land.', '6 crew each eat 2.5 kg of food a day.'],
    steps: [
      {
        id: 'pm-thal-ignis-time', title: 'Flight time', heuristic: 'Time = distance ÷ speed',
        question: 'How many hours does the flight take?',
        answer: 40, unit: 'hours', tolerance: 0,
        hints: ['1,800,000 ÷ 45,000.', 'Cancel the zeros: 1800 ÷ 45.'],
        solution: ['1,800,000 ÷ 45,000 = 40 hours']
      },
      {
        id: 'pm-thal-ignis-fuel', title: 'Fuel', heuristic: 'Rate, then add the fixed parts',
        question: 'How many tonnes of fuel does the whole trip need?',
        answer: 18, unit: 'tonnes', tolerance: 0,
        hints: ['40 hours is 4 lots of 10 hours.', '4 × 3 = 12 t for flying.', 'Add launch and landing.'],
        solution: ['4 × 3 = 12 t', '12 + 4 + 2 = 18 t']
      },
      {
        id: 'pm-thal-ignis-food', title: 'Food', heuristic: 'Round up, then multiply',
        question: 'Round the flight up to whole days, then add 2 spare days. How many kg of food must the ship carry?',
        answer: 60, unit: 'kg', tolerance: 0,
        hints: ['40 hours is 1 day and 16 hours, so 2 whole days.', '2 + 2 spare = 4 days.', '6 crew × 2.5 kg × 4 days.'],
        solution: ['40 h → 2 days, + 2 spare = 4 days', '6 × 2.5 × 4 = 60 kg']
      }
    ]
  },

  /* ---------------------------------------------------- Aurelia · Aurora Elliptical */
  {
    id: 'pm-aurelia-greenhouse', galaxyId: 'aurora-elliptical', planetId: 'aurelia', grade: 'Grade 7',
    title: 'Build the greenhouse colony', place: 'Colony site',
    brief: 'Your crew planned the colony. Size the greenhouses, then build them on your base.',
    facts: ['36 settlers each need 2,500 kcal of food a day.', 'One greenhouse module grows 30,000 kcal of food a day.', 'Better seeds raise a module’s yield by 20% each season.'],
    build: 'crew-greenhouse-colony',
    steps: [
      {
        id: 'pm-aur-gh-modules', title: 'How many modules?', heuristic: 'Total need ÷ supply',
        question: 'How many greenhouse modules feed all 36 settlers?',
        answer: 3, unit: 'modules', tolerance: 0,
        hints: ['Total need: 36 × 2,500 kcal.', '90,000 ÷ 30,000.'],
        solution: ['36 × 2,500 = 90,000 kcal', '90,000 ÷ 30,000 = 3 modules']
      },
      {
        id: 'pm-aur-gh-growth', title: 'Two seasons later', heuristic: 'Repeated percent increase',
        question: 'After 2 seasons of better seeds, how many kcal a day does one module grow?',
        answer: 43200, unit: 'kcal', tolerance: 0,
        hints: ['+20% means × 1.2.', 'Two seasons: × 1.2 × 1.2 = × 1.44.', 'Not 30,000 + 40%: the second 20% is of a bigger number.'],
        solution: ['30,000 × 1.2 = 36,000', '36,000 × 1.2 = 43,200 kcal']
      }
    ]
  },
  {
    id: 'pm-aurelia-water', galaxyId: 'aurora-elliptical', planetId: 'aurelia', grade: 'Grade 7',
    title: 'Water from the sky', place: 'Greenhouse roof',
    brief: 'The greenhouse roof collects rain for the plants. Will it be enough?',
    facts: ['360 plants each need 0.25 L of water a day.', 'The roof is 12 m by 7.5 m.', '1 mm of rain on 1 m² gives 1 litre.', 'This week’s rain (mm), Day 1 to Day 7: 0, 0, 6, 0, 3, 0, 0.', 'The irrigation tank stores up to 600 L and delivers 90 L a day to the plants.', 'The tank held 50 L at the start of the week.'],
    steps: [
      {
        id: 'pm-aur-water-mm', title: 'Rain needed', heuristic: 'Area turns mm into litres',
        question: 'How many mm of rain a day does the roof need to collect to water every plant?',
        answer: 1, unit: 'mm', tolerance: 0,
        hints: ['Water needed: 360 × 0.25 L.', 'Roof area: 12 × 7.5 m².', 'Each mm gives 1 litre per m².'],
        solution: ['360 × 0.25 = 90 L a day', '12 × 7.5 = 90 m²', '90 L ÷ 90 m² = 1 mm']
      },
      {
        id: 'pm-aur-water-week', title: 'End of the week', heuristic: 'In − out',
        question: 'How many litres are in the tank at the end of the week?',
        answer: 230, unit: 'L', tolerance: 0,
        hints: ['Rain in: (6 + 3) mm × 90 m².', 'Water out: 7 days × 90 L.', 'Start + in − out.'],
        solution: ['In: 9 × 90 = 810 L', 'Out: 7 × 90 = 630 L', '50 + 810 − 630 = 230 L']
      },
      {
        id: 'pm-aur-water-reserve', title: 'Never run dry', heuristic: 'Check day by day, not just the total',
        question: 'Days 1–2 have no rain. How much extra reserve water is needed before Day 3’s rain so the tank never runs dry?',
        answer: 130, unit: 'L', tolerance: 0,
        hints: ['The week’s total looks fine, but the rain comes late. Look at Days 1 and 2 only.', 'Days 1 and 2 use 2 × 90 = 180 L, and no rain comes in.', 'The tank starts with 50 L. How much is missing?'],
        solution: ['Days 1–2 need 2 × 90 = 180 L', 'The tank has only 50 L', '180 − 50 = 130 L of extra reserve, then Day 3’s rain (540 L) refills it'],
        nudges: [{ match: 180, message: 'That is what Days 1–2 use. The tank already holds 50 L of it.' }, { match: 40, message: 'That covers Day 1 only. Day 2 has no rain either.' }]
      }
    ]
  },

  /* ------------------------------------------------------ Nyxara · Cygnus Nebula */
  {
    id: 'pm-nyxara-rescue', galaxyId: 'cygnus-nebula', planetId: 'nyxara', grade: 'Grades 8–9',
    title: 'Build the rescue route', place: 'Ice shelf',
    brief: 'Your crew planned the rescue. Work out the ramp and the sled run, then build the route.',
    facts: ['Each ice ramp on the rescue route rises 2.4 m over a level distance of 7 m (smaller than the 13 m loading ramp at the sled bay).', 'The ice route to Camp A’s beacon is 12 km: longer than the 10 km straight line, because it goes round the crevasses.', 'The sled goes out at 8 km/h and comes back at 12 km/h. Camp A has 2 hours of heat left.'],
    build: 'crew-ice-rescue',
    steps: [
      {
        id: 'pm-nyx-rescue-ramp', title: 'Ramp length', heuristic: 'Pythagoras',
        question: 'How long is the sloping ramp surface, in metres?',
        answer: 7.4, unit: 'm', tolerance: 0.01,
        hints: ['The ramp is the hypotenuse of a right triangle.', 'Length² = 7² + 2.4².'],
        solution: ['49 + 5.76 = 54.76', '√54.76 = 7.4 m']
      },
      {
        id: 'pm-nyx-rescue-speed', title: 'Average speed', heuristic: 'Total distance ÷ total time',
        question: 'What is the sled’s average speed for the whole round trip, in km/h?',
        answer: 9.6, unit: 'km/h', tolerance: 0.01,
        hints: ['It is not (8 + 12) ÷ 2.', 'Times: 12 ÷ 8 h there, 12 ÷ 12 h back.', 'Total 24 km in 2.5 h.'],
        solution: ['There: 12 ÷ 8 = 1.5 h, inside Camp A’s 2 hours of heat. Back: 1 h', '24 km ÷ 2.5 h = 9.6 km/h'],
        nudges: [{ match: 10, message: 'Averaging the two speeds does not work: the sled spends longer at the slow speed. Use total distance ÷ total time.' }]
      }
    ]
  },
  {
    id: 'pm-nyxara-ice', galaxyId: 'cygnus-nebula', planetId: 'nyxara', grade: 'Grades 8–9',
    title: 'Is the ice safe?', place: 'Frozen lake',
    brief: 'A second team must cross the frozen lake. Check when the ice is thick enough, and mark the safe zone.',
    facts: ['Ice is safe for sleds at 15 cm or more.', 'Today it is 4 cm thick and grows 1.5 cm a day.', 'The safe zone is a circle of radius 50 m around the beacon. Use π ≈ 3.14.'],
    steps: [
      {
        id: 'pm-nyx-ice-days', title: 'Thick enough', heuristic: 'Inequality, then the first whole day',
        question: 'After how many whole days is the ice first 15 cm or thicker?',
        answer: 8, unit: 'days', tolerance: 0,
        hints: ['4 + 1.5 × d ≥ 15.', 'd ≥ 11 ÷ 1.5 ≈ 7.33.', 'After 7 days it is 14.5 cm: not yet.'],
        solution: ['1.5d ≥ 11, so d ≥ 7.33', 'First whole day: 8 (4 + 12 = 16 cm)']
      },
      {
        id: 'pm-nyx-ice-area', title: 'Safe zone', heuristic: 'Area of a circle',
        question: 'What is the area of the safe zone, in m²?',
        answer: 7850, unit: 'm²', tolerance: 10,
        hints: ['Area = π × r².', '3.14 × 50 × 50.'],
        solution: ['3.14 × 2,500 = 7,850 m²']
      }
    ]
  },

  /* --------------------------------------------------------- Tempestra · Helix Rift */
  {
    id: 'pm-tempestra-grid', galaxyId: 'helix-rift', planetId: 'tempestra', grade: 'Grades 10+',
    title: 'Build the storm grid', place: 'Ridge',
    brief: 'Your crew planned the storm grid. Check the energy it gives, size the batteries, then build it.',
    facts: ['2 storm turbines give about 5 kW each at full power (4.8 kW, rounded).', 'Their capacity factor is 40%: on average they give 40% of full power.', 'By day the clinic (4 kW) and the water pump (3 kW) run. On calm nights only the clinic runs: 4 kW for 9 calm hours.', 'Each night battery stores 20 kWh.'],
    build: 'crew-storm-grid',
    steps: [
      {
        id: 'pm-tem-grid-energy', title: 'Energy a day', heuristic: 'Power × time × factor',
        question: 'How many kWh do the turbines give in one day on average?',
        answer: 96, unit: 'kWh', tolerance: 0,
        hints: ['Full power: 2 × 5 = 10 kW.', 'On average 40% of that.', '× 24 hours.'],
        solution: ['10 × 0.4 = 4 kW on average', '4 × 24 = 96 kWh']
      },
      {
        id: 'pm-tem-grid-battery', title: 'Night batteries', heuristic: 'Energy = power × time, then round up',
        question: 'What is the fewest night batteries that keep the clinic running through the calm hours?',
        answer: 2, unit: 'batteries', tolerance: 0,
        hints: ['4 kW for 9 hours = 36 kWh.', 'Each battery stores 20 kWh.', 'You cannot use part of a battery, so round up.'],
        solution: ['4 × 9 = 36 kWh', '36 ÷ 20 = 1.8', 'Round up: 2 batteries']
      }
    ]
  },
  {
    id: 'pm-tempestra-lightning', galaxyId: 'helix-rift', planetId: 'tempestra', grade: 'Grades 10+',
    title: 'Lightning watch', place: 'Lightning rods',
    brief: 'Tempestra has lightning every night. Use sound and probability to keep the crew safe.',
    facts: ['Light arrives almost at once; sound travels at 340 m/s.', 'Thunder came 6 s after the flash.', 'A lightning rod has a 5% chance of a strike in any hour, independently.'],
    steps: [
      {
        id: 'pm-tem-light-distance', title: 'How far away?', heuristic: 'Distance = speed × time',
        question: 'How many metres away was the strike?',
        answer: 2040, unit: 'm', tolerance: 0,
        hints: ['The sound took 6 seconds.', '340 × 6.'],
        solution: ['340 m/s × 6 s = 2,040 m']
      },
      {
        id: 'pm-tem-light-chance', title: 'A quiet night?', heuristic: 'Multiply independent chances',
        question: 'What is the probability, as a percentage to one decimal place, that the rod is NOT struck in 10 hours?',
        answer: 59.9, unit: '%', tolerance: 0.6,
        hints: ['Not struck in one hour: 0.95.', 'Ten hours in a row: 0.95¹⁰.', '0.95¹⁰ ≈ 0.599.'],
        solution: ['0.95¹⁰ ≈ 0.5987', '≈ 59.9%']
      }
    ]
  }
];

export const planetMissionById = (id) => PLANET_MISSIONS.find((m) => m.id === id) || null;
export const planetMissionsFor = (galaxyId) => PLANET_MISSIONS.filter((m) => m.galaxyId === galaxyId);
/** A single maths step of a planet mission, by its id, with its mission's grade. */
export function planetStepById(stepId) {
  for (const m of PLANET_MISSIONS) {
    const s = m.steps.find((x) => x.id === stepId);
    if (s) return { ...s, grade: m.grade, missionId: m.id };
  }
  return null;
}

/**
 * The mission facts each step needs (indexes into mission.facts). The sheet highlights these for
 * the open step and dims the others, so there is less to read at once. A step with none listed
 * uses the answer of the step before, so nothing is dimmed.
 */
export const STEP_FACTS = {
  'pm-thal-shelter-pods': [0, 1], 'pm-thal-shelter-water': [2, 3],
  'pm-thal-wind-hours': [0, 1, 2, 3, 4], 'pm-thal-wind-factor': [], 'pm-thal-wind-turbines': [5],
  'pm-thal-tide-rate': [0, 1], 'pm-thal-tide-time': [0], 'pm-thal-tide-surge': [1, 2],
  'pm-thal-ignis-time': [0, 1], 'pm-thal-ignis-fuel': [2], 'pm-thal-ignis-food': [3],
  'pm-aur-gh-modules': [0, 1], 'pm-aur-gh-growth': [1, 2],
  'pm-aur-water-mm': [0, 1, 2], 'pm-aur-water-week': [3, 4, 5], 'pm-aur-water-reserve': [4, 5],
  'pm-nyx-rescue-ramp': [0], 'pm-nyx-rescue-speed': [1, 2],
  'pm-nyx-ice-days': [0, 1], 'pm-nyx-ice-area': [2],
  'pm-tem-grid-energy': [0, 1], 'pm-tem-grid-battery': [2, 3],
  'pm-tem-light-distance': [0, 1], 'pm-tem-light-chance': [2]
};
export const stepFacts = (stepId) => STEP_FACTS[stepId] || [];
