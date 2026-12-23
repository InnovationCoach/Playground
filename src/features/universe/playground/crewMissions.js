/**
 * Crew Missions: four galaxies, four difficulty ranks, seven crew roles.
 *
 * A learner picks a galaxy (difficulty) and a role. Each role links to STEAM subjects or
 * social studies and gets its own tasks. The mission only succeeds when every role's
 * work is right. Open roles are filled by classmates on the same device (pass-and-play)
 * or by AI crewmates. AI crewmates show their working, and from the Explorer rank up one
 * of them makes a realistic slip that the learner must catch in the crew check.
 *
 * Pure model, no React. All problems are original (no competition questions reused).
 */

import { checkAnswer } from './mathsChallenges.js';

export const CREW_ROLES = [
  { id: 'engineer', name: 'Engineer', subjects: ['Mathematics', 'Engineering', 'Physics'], icon: 'wrench', summary: 'Designs structures and machines. Solves maths, physics and engineering problems.' },
  { id: 'scientist', name: 'Scientist', subjects: ['Science', 'Mathematics'], icon: 'flask', summary: 'Runs fair tests and reads real planet data about water, light, heat and air.' },
  { id: 'medic', name: 'Health Officer', subjects: ['Human Health', 'Biology'], icon: 'heart-pulse', summary: 'Protects crew health, nutrition, clean water, air quality, and safe exposure limits.' },
  { id: 'technologist', name: 'Systems Technologist', subjects: ['Technology', 'Computing'], icon: 'cpu', summary: 'Writes the rules for sensors, code and data.' },
  { id: 'designer', name: 'Designer', subjects: ['Arts', 'Mathematics'], icon: 'palette', summary: 'Plans shapes, scale drawings, colour and signs people can read.' },
  { id: 'navigator', name: 'Navigator', subjects: ['Mathematics', 'Geography'], icon: 'compass', summary: 'Plans routes with maps, bearings, distance and time.' },
  { id: 'envoy', name: 'Community Envoy', subjects: ['Social Studies', 'Mathematics'], icon: 'users', summary: 'Makes fair decisions about people, resources and rules.' }
];

/** The four galaxies are the four difficulty ranks. */
export const CREW_GALAXIES = [
  { galaxyId: 'lyra-spiral', tier: 1, rank: 'Cadet', grades: 'Grades 5–6', band: 'g4-5', missionId: 'crew-storm-shelter' },
  { galaxyId: 'aurora-elliptical', tier: 2, rank: 'Explorer', grades: 'Grades 6–7', band: 'g6-7', missionId: 'crew-greenhouse-colony' },
  { galaxyId: 'cygnus-nebula', tier: 3, rank: 'Commander', grades: 'Grades 8–9', band: 'g8-9', missionId: 'crew-ice-rescue' },
  { galaxyId: 'helix-rift', tier: 4, rank: 'Admiral', grades: 'Grades 10–12', band: 'g10-12', missionId: 'crew-storm-grid' }
];

export const CREW_CREDITS = { 1: 30, 2: 40, 3: 50, 4: 60 };

export const AI_CREW = {
  engineer: { name: 'Kai', title: 'AI Engineer' },
  scientist: { name: 'Mira', title: 'AI Scientist' },
  medic: { name: 'Nira', title: 'AI Health Officer' },
  technologist: { name: 'Byte', title: 'AI Technologist' },
  designer: { name: 'Juno', title: 'AI Designer' },
  navigator: { name: 'Orin', title: 'AI Navigator' },
  envoy: { name: 'Sela', title: 'AI Envoy' }
};

// Task shapes:
//   number: { kind:'number', answer, tolerance?, unit? }
//   choice: { kind:'choice', options:[...], correct: index }
// slip (optional): the wrong answer an AI crewmate may report, with its faulty working.
// Planet values come from the NASA Exoplanet Archive (PSCompPars) records in the v2 catalog:
// Thalassa = Kepler-22 b, Aurelia = Kepler-452 b (with Kepler-186 f), Nyxara = Kepler-16 b,
// Tempestra = K2-18 b. Rounded where a grade needs it; the wording says so.
const n = (subject, prompt, answer, explain, extra = {}) => ({ kind: 'number', subject, prompt, answer, explain, ...extra });
const c = (subject, prompt, options, correct, explain, extra = {}) => ({ kind: 'choice', subject, prompt, options, correct, explain, ...extra });

export const CREW_MISSIONS = [
  {
    id: 'crew-storm-shelter',
    galaxyId: 'lyra-spiral',
    planet: 'Thalassa',
    title: 'Storm Shelter',
    brief: 'A big storm reaches Thalassa in three days. Your crew must build safe shelter, water and an alarm for 24 settlers.',
    tasks: {
      engineer: [
        n('Mathematics', 'Each shelter pod holds 6 settlers. How many pods do 24 settlers need?', 4, '24 ÷ 6 = 4 pods.', { unit: 'pods', slip: { answer: 3, working: '24 ÷ 8 = 3 pods.' } }),
        n('Physics', 'Wind pushes on a wall with a force that grows with the speed squared (F ∝ v²). At 30 km/h the shelter wall feels 200 N. The storm gusts at 60 km/h. What force does the wall feel?', 800, 'Speed doubles, so the force is 2² = 4 times bigger: 4 × 200 = 800 N.', { unit: 'N', slip: { answer: 400, working: 'Twice the speed, so twice the force: 2 × 200 = 400 N.' } })
      ],
      scientist: [
        n('Science', 'Thalassa (real planet Kepler-22 b) gets about the same starlight as Earth (1.01×). Without any air, NASA works out it would sit at 279 K. To change kelvin to °C, take away 273. What is that in °C?', 6, '279 − 273 = 6 °C. Its real air traps extra heat on top of that, like Earth’s greenhouse effect.', { unit: '°C', slip: { answer: 552, working: '279 + 273 = 552 °C.' } }),
        c('Science', 'You test three rain filters on the same mix of rain and sea spray, with the same amount of water and the same time. Drinking water must have under 0.5 g of salt per litre. Use the table. Which filter makes safe water?', ['Filter A', 'Filter B', 'Filter C'], 1, 'Only Filter B (0.4 g/L) is under 0.5 g/L. The test is fair because only the filter changed.')
      ],
      medic: [
        n('Human Health', 'Scientists do not know Thalassa’s exact gravity. NASA’s data says it is at most 2.06 times Earth’s, so your crew plans for that: every load could feel 2.06 times heavier. A settler should not carry more than what 15 kg feels like on Earth. What is the largest mass they should carry, to the nearest kg?', 7, '15 ÷ 2.06 ≈ 7.28, so about 7 kg. Mass stays the same, but its weight could be up to 2.06 times bigger. Planning for the highest gravity keeps everyone safe.', { unit: 'kg', slip: { answer: 31, working: '15 × 2.06 ≈ 31 kg.' } }),
        n('Human Health', 'In the 72-hour storm lockdown, each settler needs 3 litres of water a day to stay healthy. How many litres do all 24 settlers need for the whole lockdown?', 216, '72 hours = 3 days. 24 × 3 L × 3 days = 216 L.', { unit: 'L', slip: { answer: 72, working: '24 settlers × 3 L = 72 L.' } })
      ],
      technologist: [
        c('Technology', 'The storm alarm must ring when the wind reaches 60 km/h or more. Which rule is right? Test 59, 60 and 61 km/h first.', ['IF wind > 60 THEN ring alarm', 'IF wind >= 60 THEN ring alarm', 'IF wind < 60 THEN ring alarm'], 1, 'At exactly 60 km/h the alarm must ring, so the rule needs “greater than or equal to” (>=).'),
        n('Computing', 'A sensor records the wind every 15 minutes, starting 15 minutes after t = 0 (no reading at t = 0). How many readings does it make in 2 hours?', 8, '2 hours = 120 minutes, and 120 ÷ 15 = 8 readings after t = 0.', { unit: 'readings', slip: { answer: 6, working: '120 ÷ 15 = 6 readings.' } })
      ],
      designer: [
        c('Arts', 'The shelter badge must have exactly one line of symmetry. Which letter works?', ['A', 'F', 'G'], 0, 'A has one vertical line of symmetry. F and G have none.'),
        n('Mathematics', 'On the plan, 1 cm stands for 2 m. The shelter is 7 cm long on the plan. How long is the real shelter?', 14, '7 × 2 = 14 m.', { unit: 'm', slip: { answer: 9, working: '7 + 2 = 9 m.' } })
      ],
      navigator: [
        c('Geography', 'The shelter is north of the landing pad. You walk from the shelter back to the pad. Which way do you walk?', ['North', 'South', 'East', 'West'], 1, 'Going back reverses the direction: north becomes south.'),
        n('Mathematics', 'The safe hill is 3 km away. The rover drives 1 km every 20 minutes. How many minutes does it take?', 60, '3 × 20 = 60 minutes.', { unit: 'minutes', slip: { answer: 23, working: '3 + 20 = 23 minutes.' } })
      ],
      envoy: [
        c('Social Studies', 'A family of 6 wants to stay together in one pod. What is the fairest plan?', ['The first people to run get the best pods', 'Keep families together and fill every pod with 6 people', 'The leader picks their favourite people'], 1, 'Everyone gets a place, families stay together and no one is left out.'),
        n('Mathematics', '48 water bottles are shared equally among 24 settlers. How many bottles does each settler get?', 2, '48 ÷ 24 = 2 bottles.', { unit: 'bottles', slip: { answer: 3, working: '48 ÷ 24 is about 3 bottles.' } })
      ]
    }
  },
  {
    id: 'crew-greenhouse-colony',
    galaxyId: 'aurora-elliptical',
    planet: 'Aurelia',
    title: 'Greenhouse Colony',
    brief: 'Aurelia’s first 36 settlers need food. Your crew must design, water, program and share a greenhouse colony.',
    tasks: {
      engineer: [
        n('Mathematics', 'The greenhouse floor is a rectangle 12 m long and 7.5 m wide. What is its area?', 90, '12 × 7.5 = 90 m².', { unit: 'm²', slip: { answer: 39, working: '12 + 7.5 + 12 + 7.5 = 39 m².' } }),
        n('Physics', 'Heat escapes through outside walls. Three greenhouse modules are each 5 m × 6 m with 3 m walls. Built apart, their outside wall area is 3 × 22 m × 3 m = 198 m². Joined in a row (15 m × 6 m) they share walls. How many m² less outside wall does the joined row have?', 72, 'Joined row perimeter: 2 × (15 + 6) = 42 m, so 42 × 3 = 126 m². 198 − 126 = 72 m² less wall to lose heat through.', { unit: 'm²', slip: { answer: 135, working: 'Joined row: 15 + 6 = 21 m, 21 × 3 = 63 m². 198 − 63 = 135 m².' } })
      ],
      scientist: [
        n('Mathematics', 'Each plant needs 0.25 L of water a day. There are 360 plants. How many litres a day?', 90, '360 × 0.25 = 90 L.', { unit: 'L', slip: { answer: 1440, working: '360 ÷ 0.25 = 1440 L.' } }),
        c('Science', 'Kepler-186 f, a real planet like Aurelia’s neighbour, orbits a cool red-dwarf star (3,755 K) that gives mostly red light. In the trial table, each tray had the same seeds, water, soil and temperature for 14 days. Which LED mix gave the most growth for each watt of power? (The most growth overall is not the same thing.)', ['White 6500 K', 'Red only', 'Red + blue', 'Green only'], 2, 'Growth ÷ watts: white 10 ÷ 40 = 0.25, red 6 ÷ 30 = 0.2, red + blue 9 ÷ 30 = 0.3, green 2.4 ÷ 30 = 0.08. Plants use red and blue light most.')
      ],
      medic: [
        n('Human Health', 'Each settler needs 45 mg of vitamin C a day. The AI meal plan gives only 20 mg each (see the table). How many mg of vitamin C is the whole colony of 36 short each day?', 900, '45 − 20 = 25 mg short for each settler. 25 × 36 = 900 mg a day.', { unit: 'mg', slip: { answer: 25, working: '45 − 20 = 25 mg short.' } }),
        c('Biology', 'Aurelia’s year lasts 385 Earth days and its dome lights must set everyone’s body clock. Which lighting plan protects sleep best?', ['Bright blue-white (6500 K) light all day and all evening', 'Bright blue-white (6500 K) in the morning, then dim warm amber (about 2700 K) in the evening', 'Dim red light all day long'], 1, 'Bright blue-white morning light wakes the body clock; warm dim evening light lets the body make melatonin for sleep.')
      ],
      technologist: [
        n('Computing', 'Every 10 minutes the greenhouse logs 6 values (soil, light, air temperature, humidity, CO₂ and water flow). How many values does it log in one full day?', 864, 'A day has 24 × 6 = 144 ten-minute slots. 144 × 6 = 864 values.', { unit: 'values', slip: { answer: 144, working: '24 hours × 6 readings an hour = 144 values.' } }),
        c('Technology', 'The watering code says: if soil < 30%: water_on() else: water_off(). The soil sensor reads exactly 30%. What happens?', ['The water turns on', 'The water turns off', 'The program crashes'], 1, '30 < 30 is false, so the else branch runs and the water turns off. Test the boundary value!')
      ],
      designer: [
        n('Mathematics', 'Dome tiles are green and white in the ratio 3 : 5. There are 64 tiles. How many are green?', 24, '3 + 5 = 8 parts; 64 ÷ 8 = 8; green = 3 × 8 = 24.', { unit: 'tiles', slip: { answer: 40, working: '5 parts × 8 = 40 green tiles.' } }),
        c('Arts', 'You make a 1 : 50 scale model. The real dome is 6 m tall. How tall is the model?', ['12 cm', '30 cm', '3 cm'], 0, '6 m = 600 cm, and 600 ÷ 50 = 12 cm.')
      ],
      navigator: [
        n('Geography', 'The supply depot is due east of camp, a bearing of 090°. What bearing takes you from the depot back to camp?', 270, 'Add 180°: 090° + 180° = 270°.', { unit: '°' }),
        n('Mathematics', 'On the map the depot is 4.5 cm away. The scale is 1 cm : 2 km. How far is it really?', 9, '4.5 × 2 = 9 km.', { unit: 'km', slip: { answer: 6.5, working: '4.5 + 2 = 6.5 km.' } })
      ],
      envoy: [
        c('Social Studies', 'There is only enough water for 3 of 4 crops. Which way of choosing is most democratic?', ['The settler with the most credits decides', 'Every settler hears the facts about each crop, then gets one vote', 'The oldest settler decides'], 1, 'One person, one vote, after everyone has the same information.'),
        n('Mathematics', 'A survey of all 36 settlers finds 25% want potatoes. How many settlers is that?', 9, '25% = one quarter; 36 ÷ 4 = 9.', { unit: 'settlers', slip: { answer: 25, working: '25% of 36 = 25 settlers.' } })
      ]
    }
  },
  {
    id: 'crew-ice-rescue',
    galaxyId: 'cygnus-nebula',
    planet: 'Nyxara',
    title: 'Ice-Moon Rescue',
    brief: 'Two research teams are trapped on the ice of Nyxara: 3 people at Camp A and 5 at Camp B. Your crew must plan the route, the power and a fair rescue order before the heat runs out.',
    tasks: {
      engineer: [
        n('Mathematics', 'The loading ramp up to the sled bay rises 5 m over a horizontal distance of 12 m. How long is the ramp?', 13, '√(5² + 12²) = √169 = 13 m.', { unit: 'm', slip: { answer: 17, working: '5 + 12 = 17 m.' } }),
        n('Physics', 'Heat lost through the shelter wall: Q = k × A × ΔT ÷ d. Foam has k = 0.03 W/(m·K), the wall is 40 m² and 0.1 m thick. Inside is 20 °C; outside is −67 °C (NASA’s 206 K for Kepler-16 b). What is Q in watts?', 1044, 'ΔT = 20 − (−67) = 87 K. Q = 0.03 × 40 × 87 ÷ 0.1 = 1044 W.', { unit: 'W', tolerance: 0.5, slip: { answer: 564, working: 'ΔT = 67 − 20 = 47 K, so Q = 0.03 × 40 × 47 ÷ 0.1 = 564 W.' } })
      ],
      scientist: [
        n('Mathematics', 'You melt 0.6 m³ of ice. Ice has a density of 920 kg/m³. What mass of water do you get?', 552, 'Mass stays the same: 0.6 × 920 = 552 kg.', { unit: 'kg', slip: { answer: 600, working: '0.6 m³ × 1000 kg/m³ = 600 kg.' } }),
        n('Science', 'To make warm drinking water you melt 2 kg of ice at 0 °C, then warm the water to 37 °C. Melting needs 334 kJ per kg (latent heat); warming water needs 4.2 kJ per kg per °C. How many kJ in total?', 978.8, 'Melt: 2 × 334 = 668 kJ. Warm: 2 × 4.2 × 37 = 310.8 kJ. Total 978.8 kJ.', { unit: 'kJ', tolerance: 0.5, slip: { answer: 310.8, working: '2 × 4.2 × 37 = 310.8 kJ.' } })
      ],
      medic: [
        n('Human Health', 'A rescuer’s heated suit fails in −67 °C wind. Their core temperature drops 0.5 °C every 10 minutes from 37 °C. Hypothermia starts below 35 °C. How many minutes is their safe window outside?', 40, '37 − 35 = 2 °C of margin. 2 ÷ 0.5 = 4 steps of 10 minutes = 40 minutes.', { unit: 'minutes', slip: { answer: 20, working: '2 °C at 1 °C per 10 minutes = 20 minutes.' } }),
        n('Biology', 'Hauling sleds in the cold burns 4,500 kcal a day instead of 2,500. The 2-person sled crew works for 3 days. Ration bars hold 250 kcal. How many bars do they need?', 108, '2 × 3 × 4,500 = 27,000 kcal. 27,000 ÷ 250 = 108 bars.', { unit: 'bars', slip: { answer: 60, working: '2 × 3 × 2,500 = 15,000 kcal; 15,000 ÷ 250 = 60 bars.' } })
      ],
      technologist: [
        n('Computing', 'The rescue beacon sends the binary code 101101. What is it in decimal?', 45, '32 + 8 + 4 + 1 = 45.', { slip: { answer: 54, working: 'Read right to left: 101101 → 54.' } }),
        c('Technology', 'Temperature readings: −20, −19, −21, +85, −20 °C. What should the program do with +85?', ['Include it in the average', 'Flag it as a likely sensor error and check the sensor', 'Delete all the data'], 1, '+85 °C on an ice moon is an outlier. Flag it and check before using it.')
      ],
      designer: [
        n('Mathematics', 'The rescue logo is enlarged by a scale factor of 3. The original area is 8 cm². What is the new area?', 72, 'Area scales by 3² = 9; 8 × 9 = 72 cm².', { unit: 'cm²', slip: { answer: 24, working: '8 × 3 = 24 cm².' } }),
        c('Arts', 'Rescue signs must be read on white snow in low light. Which colour pair is clearest?', ['White on pale yellow', 'Black on orange', 'Light grey on white'], 1, 'Black on orange has strong contrast and stands out against snow.')
      ],
      navigator: [
        n('Mathematics', 'The sled crosses 6 km of smooth ice at 15 km/h, then 4 km of rough snow at 8 km/h. How many minutes does the whole trip take?', 54, 'Ice: 6 ÷ 15 = 0.4 h = 24 min. Snow: 4 ÷ 8 = 0.5 h = 30 min. Total 54 minutes.', { unit: 'minutes', slip: { answer: 52, working: 'Average speed (15 + 8) ÷ 2 = 11.5 km/h; 10 ÷ 11.5 ≈ 52 minutes.' } }),
        n('Geography', 'Camp A is 6 km north and 8 km east of base, and 3 km higher up on an ice dome. What is the straight-line (3D) distance to it, to 1 decimal place?', 10.4, '√(6² + 8² + 3²) = √109 ≈ 10.4 km.', { unit: 'km', tolerance: 0.05, slip: { answer: 10, working: '√(6² + 8²) = 10 km.' } })
      ],
      envoy: [
        c('Social Studies', 'There is one sled. Camp A: 3 people, 2 hours of heat left. Camp B: 5 people, 6 hours of heat left. Which plan is most just?', ['Rescue Camp B first because it is bigger', 'Rescue Camp A first because their danger is most urgent, then return for Camp B well within 6 hours', 'Flip a coin'], 1, 'Both teams can be saved if the most urgent danger goes first.'),
        n('Mathematics', 'Rations for Camp B: 5 people for 4 days, 3 meals a day each. How many meals are needed?', 60, '5 × 4 × 3 = 60 meals.', { unit: 'meals', slip: { answer: 45, working: '5 × 3 × 3 = 45 meals.' } })
      ]
    }
  },
  {
    id: 'crew-storm-grid',
    galaxyId: 'helix-rift',
    planet: 'Tempestra',
    title: 'Storm Grid',
    brief: 'Tempestra’s 120 settlers need a power grid that survives lightning storms. Your crew must size it, protect it, code it and share the power fairly.',
    tasks: {
      engineer: [
        n('Engineering', 'Turbine power P = ½ × ρ × A × v³ × Cp. Air density ρ = 1.2 kg/m³, area A = 20 m², wind v = 10 m/s, Cp = 0.4. What is P in kW?', 4.8, '0.5 × 1.2 × 20 × 1000 × 0.4 = 4800 W = 4.8 kW (the build plan rounds this to about 5 kW per turbine).', { unit: 'kW', tolerance: 0.01, slip: { answer: 0.48, working: '0.5 × 1.2 × 20 × 10² × 0.4 = 480 W = 0.48 kW.' } }),
        n('Physics', 'A 20 kA lightning strike runs down the clinic’s earth rod. To keep the clinic safe, the voltage across the earth path (V = I × R) must stay under 50 kV. What is the largest earth resistance allowed, in ohms?', 2.5, 'R = V ÷ I = 50,000 V ÷ 20,000 A = 2.5 Ω.', { unit: 'Ω', tolerance: 0.01, slip: { answer: 0.4, working: 'R = I ÷ V = 20 ÷ 50 = 0.4 Ω.' } })
      ],
      scientist: [
        n('Science', 'Kepler’s third law: around the same star, T² ∝ a³. Tempestra (real planet K2-18 b) takes 32.9 days to orbit. A relay satellite would orbit the same star 4 times farther out. What is its orbital period in days?', 263.2, 'a is 4×, so T is √(4³) = √64 = 8 times longer: 32.9 × 8 = 263.2 days.', { unit: 'days', tolerance: 0.1, slip: { answer: 131.6, working: '4 times farther, so 4 times longer: 32.9 × 4 = 131.6 days.' } }),
        c('Science', 'The JWST table shows how much starlight K2-18 b’s air blocks at each wavelength (a bigger dip means more absorption). Each gas absorbs at its own wavelengths. Which gases do the strong dips show?', ['Methane (CH₄) and carbon dioxide (CO₂)', 'Water (H₂O) only', 'No gases at all'], 0, 'The strong dips sit at methane bands (1.7, 2.3, 3.3 µm) and the carbon dioxide band (4.3 µm). The water band shows almost nothing.')
      ],
      medic: [
        n('Human Health', 'K2-18 b’s red-dwarf star throws out flares. Behind the aluminium wall the dose is 0.02 mSv per hour; behind the water wall it is 0.008 mSv per hour. The yearly limit is 50 mSv. How many hours a year can a settler work behind the aluminium wall before reaching the limit?', 2500, '50 ÷ 0.02 = 2,500 hours. Behind the water wall it would be 50 ÷ 0.008 = 6,250 hours.', { unit: 'hours', slip: { answer: 6250, working: '50 ÷ 0.008 = 6,250 hours.' } }),
        n('Human Health', 'The CO₂ scrubbers fail. Breathing by 120 settlers raises the habitat’s CO₂ by 450 ppm each hour. It starts at 800 ppm. Above 5,000 ppm people get headaches and confusion. How many hours until it reaches 5,000 ppm, to 1 decimal place?', 9.3, '5,000 − 800 = 4,200 ppm of margin. 4,200 ÷ 450 ≈ 9.3 hours.', { unit: 'hours', tolerance: 0.05, slip: { answer: 11.1, working: '5,000 ÷ 450 ≈ 11.1 hours.' } })
      ],
      technologist: [
        n('Mathematics', 'Two backup pumps run in parallel: the water keeps flowing if at least one works. Each works 90% of the time, independently. What is the probability that the water keeps flowing?', 0.99, 'Both fail: 0.1 × 0.1 = 0.01. At least one works: 1 − 0.01 = 0.99.', { tolerance: 0.0001, slip: { answer: 0.81, working: 'Both must work: 0.9 × 0.9 = 0.81 (that is the series rule).' } }),
        c('Computing', 'The grid code runs: while demand > supply: shed_load(). If shed_load() never lowers demand, what happens?', ['The loop never ends and the program hangs', 'The loop runs once', 'Demand becomes negative'], 0, 'The condition stays true forever, so it is an infinite loop.')
      ],
      designer: [
        n('Mathematics', 'Solar panels are tilted so that tan θ = 0.75. What is θ to the nearest degree?', 37, 'θ = tan⁻¹(0.75) ≈ 36.87°, which rounds to 37°.', { unit: '°', tolerance: 0.5, slip: { answer: 53, working: 'tan⁻¹(0.75) ≈ 53°.' } }),
        c('Arts', 'The control-room dashboard shows six numbers. Which design helps operators spot danger fastest?', ['All values in the same colour and size', 'Clear labels, the same units throughout, and colour used only for warnings', 'Animated rainbow backgrounds'], 1, 'When colour only means danger, warnings stand out immediately.')
      ],
      navigator: [
        n('Mathematics', 'A storm moves on a bearing of 060° at 30 km/h. How far east does it travel in 2 hours, to 1 decimal place?', 52, '60 km × sin 60° ≈ 52.0 km east.', { unit: 'km', tolerance: 0.1, slip: { answer: 30, working: '60 × cos 60° = 30 km east.' } }),
        n('Geography', 'Storm gusts follow 40, 46, 52, … km/h. What is the 10th gust?', 94, '40 + 9 × 6 = 94 km/h.', { unit: 'km/h' })
      ],
      envoy: [
        c('Social Studies', 'At night the grid can power only 80% of homes. Which policy best balances fairness and safety?', ['Rotate short outages across all districts and keep the clinic and water pumps on', 'Switch off the poorest district every night', 'Whoever pays more keeps their power'], 0, 'Sharing the burden is fair, and essential services protect everyone.'),
        n('Mathematics', 'A budget of 120 000 credits: 45% to the grid, 30% to housing and the rest to education. How many credits go to education?', 30000, '100 − 45 − 30 = 25%; 25% of 120 000 = 30 000.', { unit: 'credits', slip: { answer: 25000, working: 'Education gets 25%, so 25 000 credits.' } })
      ]
    }
  }
];

/* ---------- lookups ---------- */

export const roleById = (id) => CREW_ROLES.find((r) => r.id === id) || null;
export const missionById = (id) => CREW_MISSIONS.find((m) => m.id === id) || null;
export const galaxyInfo = (galaxyId) => CREW_GALAXIES.find((g) => g.galaxyId === galaxyId) || null;
export const missionForGalaxy = (galaxyId) => missionById(galaxyInfo(galaxyId)?.missionId);
export const taskId = (roleId, i) => `${roleId}-${i + 1}`;

/** Recommended rank from the Maths Lab grade choice; Cadet when unknown. */
export function recommendedTier(state) {
  return CREW_GALAXIES.find((g) => g.band === state?.mathsBand)?.tier || 1;
}

/** Galaxies up to the learner's grade are open; harder ones open after a crew wins the rank below. */
export function isGalaxyOpen(state, galaxyId) {
  const info = galaxyInfo(galaxyId);
  if (!info) return false;
  if (info.tier <= recommendedTier(state)) return true;
  const below = CREW_GALAXIES.find((g) => g.tier === info.tier - 1);
  return state?.crewMissions?.[below?.missionId]?.status === 'success';
}

/* ---------- crew ---------- */

/** Cleans a classmate's typed name: first name only, letters only, max 20 characters. */
export function cleanCrewName(raw) {
  const first = String(raw || '').replace(/\S+@\S+/g, '').trim().split(/\s+/)[0] || '';
  return first.replace(/[^\p{L}\p{M}'-]/gu, '').slice(0, 20);
}

/**
 * Builds the crew: the learner, classmates on this device ('classmate') or on their own
 * device ('remote', joined by invite), then AI crewmates for every open role.
 * Each role has exactly one member.
 */
export function assembleCrew(learnerRoleId, classmates = []) {
  const taken = new Set([learnerRoleId]);
  const crew = [{ roleId: learnerRoleId, kind: 'learner', name: 'You' }];
  for (const m of classmates) {
    const name = m?.kind === 'remote' ? String(m.name || '').slice(0, 24) : cleanCrewName(m?.name);
    if (!name || !roleById(m?.roleId) || taken.has(m.roleId)) continue;
    taken.add(m.roleId);
    crew.push(m?.kind === 'remote' ? { roleId: m.roleId, kind: 'remote', name, userId: m.userId } : { roleId: m.roleId, kind: 'classmate', name });
  }
  for (const r of CREW_ROLES) {
    if (!taken.has(r.id)) crew.push({ roleId: r.id, kind: 'ai', name: AI_CREW[r.id].name });
  }
  return CREW_ROLES.map((r) => crew.find((m) => m.roleId === r.id));
}

/**
 * What the AI crewmates report. From tier 2 up, one AI crewmate slips on one task.
 * Which one rotates with the attempt number, so a retry is a fresh check, not a memory test.
 */
export function aiReports(mission, crew, attempt = 0) {
  const tier = galaxyInfo(mission.galaxyId)?.tier || 1;
  const aiRoles = crew.filter((m) => m.kind === 'ai').map((m) => m.roleId);
  const slipCandidates = [];
  for (const roleId of aiRoles) {
    mission.tasks[roleId].forEach((t, i) => { if (t.slip) slipCandidates.push(taskId(roleId, i)); });
  }
  const slipId = tier >= 2 && slipCandidates.length ? slipCandidates[attempt % slipCandidates.length] : null;
  const out = {};
  for (const roleId of aiRoles) {
    mission.tasks[roleId].forEach((t, i) => {
      const id = taskId(roleId, i);
      if (id === slipId) {
        out[id] = { value: String(t.slip.answer), working: t.slip.working, slipped: true };
      } else {
        out[id] = { value: t.kind === 'choice' ? String(t.correct) : String(t.answer), working: t.explain, slipped: false };
      }
    });
  }
  return out;
}

/**
 * Numbers: accepts "30 000", "30,000", "30,000 credits", "8.5", "3/4", "1 1/2", "−4" (see parseNumericAnswer).
 * Choices: the option index as text. A wrong number may carry a `nudge` (targeted hint).
 */
export function checkCrewTask(task, raw) {
  if (task.kind === 'choice') return { answered: raw !== '' && raw !== null && raw !== undefined, correct: Number(raw) === task.correct };
  const res = checkAnswer(task, raw);
  if (res.reason === 'not-a-number') return { answered: false, correct: false };
  return { answered: true, correct: res.correct, value: res.value, ...(res.nudge ? { nudge: res.nudge } : {}) };
}

/** Feedback when the crew flags an AI answer that was right. */
export const WRONG_FLAG_TEXT = 'That AI calculation was actually right. Check their working before flagging.';

/**
 * Judges the whole crew. Human tasks must be right. AI tasks pass unless an AI slipped and the
 * crew approved it. Catching a slip means flagging it AND giving the corrected value (`fixes[id]`),
 * so the crew has to find what went wrong, not just click. Flagging a right AI answer fails that
 * task too (otherwise flagging every card would always pass). Pass `fixes = null` to skip the
 * corrected-value check.
 */
export function evaluateCrewMission(mission, crew, answers = {}, reviews = {}, reports = {}, fixes = null) {
  const roles = crew.map((member) => {
    const tasks = mission.tasks[member.roleId].map((task, i) => {
      const id = taskId(member.roleId, i);
      if (member.kind === 'ai') {
        const rep = reports[id];
        const review = reviews[id] || null;
        if (rep?.slipped) {
          const caught = review === 'flag';
          const fixed = caught && (fixes === null || checkCrewTask(task, fixes[id]).correct);
          return { id, ok: fixed, caught, fixed, missedSlip: !caught, ...(caught && !fixed ? { badFix: true } : {}) };
        }
        const wrongFlag = review === 'flag';
        return { id, ok: !wrongFlag, wrongFlag, ...(wrongFlag ? { feedback: WRONG_FLAG_TEXT } : {}) };
      }
      const res = checkCrewTask(task, answers[id]);
      return { id, ok: res.correct, answered: res.answered };
    });
    return { roleId: member.roleId, kind: member.kind, name: member.name, ok: tasks.every((t) => t.ok), tasks };
  });
  return { success: roles.every((r) => r.ok), roles };
}

/** Saves the attempt. Credits are given the first time a crew wins each mission. */
export function recordCrewResult(state, missionId, result, learnerRoleId, now = Date.now()) {
  const mission = missionById(missionId);
  if (!mission) return { state, firstWin: false, credits: 0 };
  const prev = state.crewMissions?.[missionId] || { attempts: 0, status: 'new' };
  const firstWin = result.success && prev.status !== 'success';
  const tier = galaxyInfo(mission.galaxyId)?.tier || 1;
  const credits = firstWin ? CREW_CREDITS[tier] : 0;
  const rolesWon = new Set(prev.rolesWon || []);
  if (result.success) rolesWon.add(learnerRoleId);
  const record = {
    status: result.success || prev.status === 'success' ? 'success' : 'attempted',
    attempts: (prev.attempts || 0) + 1,
    rolesWon: [...rolesWon],
    lastRole: learnerRoleId,
    ...(firstWin ? { wonAt: now } : prev.wonAt ? { wonAt: prev.wonAt } : {})
  };
  // The mission journey counts the crew step only for a win played in this crew run (journey.crewWins),
  // not for an old crewMissions status, so an earlier win elsewhere never ticks the step on its own.
  const j = state.journey && typeof state.journey === 'object' ? state.journey : {};
  const journey = result.success && !j.crewWins?.[missionId] ? { ...j, crewWins: { ...(j.crewWins || {}), [missionId]: now } } : state.journey;
  return {
    state: { ...state, credits: (state.credits || 0) + credits, crewRole: learnerRoleId, crewMissions: { ...(state.crewMissions || {}), [missionId]: record }, ...(journey ? { journey } : {}) },
    firstWin,
    credits
  };
}

export function crewWins(state) {
  return Object.values(state?.crewMissions || {}).filter((r) => r?.status === 'success').length;
}

/* ---------- progressive hints (one or two steps per task) ---------- */

export const CREW_HINTS = {
  'crew-storm-shelter': {
    'engineer-1': ['How many groups of 6 make 24?', 'Count up in 6s: 6, 12, 18, 24.'],
    'engineer-2': ['How many times faster is 60 km/h than 30 km/h?', 'With F ∝ v², twice the speed gives 2 × 2 times the force.'],
    'scientist-1': ['Kelvin and °C have the same size steps; only the zero is different.', '°C = K − 273.'],
    'scientist-2': ['Find the safe line in the table: under 0.5 g/L.', 'Which filter is the only one below that line?'],
    'medic-1': ['At the highest gravity Thalassa could have, 1 kg feels like 2.06 kg does on Earth.', 'How many kg feel like 15 kg? Work out 15 ÷ 2.06, then round.'],
    'medic-2': ['How many days is 72 hours?', 'Litres = settlers × litres a day × days.'],
    'technologist-1': ['Try each rule with 59, 60 and 61 km/h.', 'At exactly 60 km/h the alarm must ring.'],
    'technologist-2': ['How many minutes are in 2 hours?', 'How many 15-minute steps fit in 120 minutes? The first reading is at 15 minutes.'],
    'designer-1': ['A line of symmetry splits a shape into two mirror halves.', 'Imagine folding each letter down the middle.'],
    'designer-2': ['Each 1 cm on the plan is 2 m in real life.', 'So 7 cm is 7 lots of 2 m.'],
    'navigator-1': ['Draw it: the shelter is above (north of) the pad.', 'Going back means going the opposite way.'],
    'navigator-2': ['Each km takes 20 minutes.', 'There are 3 km, so 3 lots of 20 minutes.'],
    'envoy-1': ['A fair plan gives everyone a place.', 'Which plan keeps families together and leaves no one out?'],
    'envoy-2': ['Share 48 equally between 24 people.', '24 + 24 = 48. How many 24s?']
  },
  'crew-greenhouse-colony': {
    'engineer-1': ['Area of a rectangle = length × width.', '12 × 7.5 = 12 × 7 + 12 × 0.5.'],
    'engineer-2': ['Find the perimeter of the joined 15 m × 6 m row.', 'Outside wall area = perimeter × 3 m. Then compare with 198 m².'],
    'scientist-1': ['Each of the 360 plants needs 0.25 L.', '0.25 L is a quarter of a litre, so find a quarter of 360.'],
    'scientist-2': ['The trays used different power, so compare growth ÷ watts.', 'Work out cm per watt for every row, then pick the biggest.'],
    'medic-1': ['How many mg short is one settler?', 'Then multiply by all 36 settlers.'],
    'medic-2': ['Blue-white light tells the body “daytime”.', 'Which plan dims and warms the light before sleep?'],
    'technologist-1': ['How many 10-minute slots are in a day? 6 an hour.', 'Each slot logs 6 values.'],
    'technologist-2': ['Is 30 < 30 true or false?', 'When the condition is false, the else part runs.'],
    'designer-1': ['3 : 5 means 3 green for every 5 white, so 8 tiles in each group.', 'How many groups of 8 make 64? Then take 3 from each group.'],
    'designer-2': ['Change 6 m into centimetres first.', 'Then divide by 50.'],
    'navigator-1': ['The way back is the opposite direction.', 'Opposite bearings differ by 180°.'],
    'navigator-2': ['Each 1 cm on the map is 2 km.', '4.5 lots of 2 km.'],
    'envoy-1': ['Democratic means everyone has an equal say.', 'Which option gives every settler the facts and one vote?'],
    'envoy-2': ['25% is one quarter.', 'Find a quarter of 36.']
  },
  'crew-ice-rescue': {
    'engineer-1': ['The rise, the run and the ramp make a right-angled triangle.', 'Ramp² = 5² + 12².'],
    'engineer-2': ['First find ΔT: the gap from −67 °C up to 20 °C.', 'ΔT = 20 − (−67). Then Q = 0.03 × 40 × ΔT ÷ 0.1.'],
    'scientist-1': ['Melting changes ice to water, but not its mass.', 'Mass = volume × the density of the ice.'],
    'scientist-2': ['Two parts: melting the ice, then warming the water.', 'Melt: m × 334. Warm: m × 4.2 × 37. Add them.'],
    'medic-1': ['How many °C can the core temperature drop before 35 °C?', 'Each 0.5 °C takes 10 minutes.'],
    'medic-2': ['Use the cold-weather burn, 4,500 kcal, not 2,500.', 'Total kcal = people × days × 4,500. Then ÷ 250 per bar.'],
    'technologist-1': ['From the right, binary place values are 1, 2, 4, 8, 16, 32.', 'Add the place values that have a 1.'],
    'technologist-2': ['Compare +85 with the other readings.', 'One odd reading on an ice moon is most likely a sensor fault.'],
    'designer-1': ['When lengths grow 3 times, area grows 3 × 3 times.', '8 × 9.'],
    'designer-2': ['Contrast means very different brightness.', 'Which pair would you see from far away on snow?'],
    'navigator-1': ['Different ground, different speed: work out each part on its own.', 'Time = distance ÷ speed for each part, then add the minutes.'],
    'navigator-2': ['In 3D, distance² = north² + east² + up².', '√(36 + 64 + 9).'],
    'envoy-1': ['Who is in the most urgent danger?', 'Can both camps be saved if you go to one of them first?'],
    'envoy-2': ['Meals = people × days × meals a day.', '5 × 4 × 3.']
  },
  'crew-storm-grid': {
    'engineer-1': ['Work out v³ first: 10 × 10 × 10.', 'Multiply everything to get watts, then divide by 1000 for kW.'],
    'engineer-2': ['Ohm’s law: V = I × R, so R = V ÷ I.', 'Use volts and amps: 50,000 ÷ 20,000.'],
    'scientist-1': ['T² ∝ a³ means T ∝ a^1.5.', '4^1.5 = √(4³) = √64 = 8.'],
    'scientist-2': ['Match each big dip with the gas that absorbs at that wavelength.', 'Which gases own the deepest dips? Is the water band deep?'],
    'medic-1': ['Hours = yearly limit ÷ dose per hour.', 'Use the aluminium dose: 50 ÷ 0.02.'],
    'medic-2': ['How much room is left between 800 ppm and 5,000 ppm?', 'Divide that margin by 450 ppm per hour.'],
    'technologist-1': ['The water stops only if both pumps fail.', 'P(both fail) = 0.1 × 0.1. Take that away from 1.'],
    'technologist-2': ['Does the condition ever become false?', 'A loop whose condition never changes never ends.'],
    'designer-1': ['θ = tan⁻¹(0.75), with the calculator in degrees.', '0.75 = 3/4: think of a 3-4-5 triangle.'],
    'designer-2': ['What should catch the eye first?', 'If colour only means danger, warnings stand out.'],
    'navigator-1': ['Distance travelled = 30 × 2 km.', 'East part = distance × sin 60°.'],
    'navigator-2': ['The gusts go up by 6 each time.', '10th gust = 40 + 9 × 6.'],
    'envoy-1': ['Fair means sharing the burden.', 'Which services must never go off?'],
    'envoy-2': ['Grid and housing take 45% + 30%. What percent is left?', 'Find that percent of 120 000.']
  }
};

export const crewTaskHints = (missionId, id) => CREW_HINTS[missionId]?.[id] || [];

/* ---------- interactive visuals (TaskVisual.jsx) ---------- */
// Health gauges and curves move in steps that skip the exact answer, so the learner still has to work it out.

export const TASK_VISUALS = {
  'crew-storm-shelter': {
    'engineer-1': { type: 'groups', total: 24, size: 6, item: 'pod', caption: 'Fill the bar of 24 settlers with pods of 6.' },
    'engineer-2': { type: 'physicsCurve', title: 'Wind force on the wall (F ∝ v²)', x: { label: 'Wind speed', unit: 'km/h', min: 10, max: 70, step: 20, start: 30 }, y: { label: 'Force', unit: 'N', max: 1200 }, curve: 'windForce', caption: 'Slide the wind speed. Watch the force grow faster than the speed.' },
    'scientist-2': { type: 'dataTable', title: 'Filter test (same water, same time)', columns: [{ key: 'filter', label: 'Filter' }, { key: 'water', label: 'Water in', unit: 'L' }, { key: 'minutes', label: 'Time', unit: 'min' }, { key: 'salt', label: 'Salt after', unit: 'g/L' }],
      rows: [{ filter: 'A', water: 5, minutes: 30, salt: 3.2 }, { filter: 'B', water: 5, minutes: 30, salt: 0.4 }, { filter: 'C', water: 5, minutes: 30, salt: 1.1 }], limit: { key: 'salt', below: 0.5, label: 'Safe to drink: under 0.5 g/L' } },
    'medic-1': { type: 'healthGauge', title: 'Carry load at 2.06 g (the highest it could be)', input: { label: 'Mass carried', unit: 'kg', min: 2, max: 14, step: 2, start: 4 }, reading: { label: 'Feels like on Earth', unit: 'kg', digits: 1 }, gauge: 'carryLoad', zones: [{ upTo: 15, label: 'Safe' }, { upTo: Infinity, label: 'Too heavy' }] },
    'medic-2': { type: 'healthGauge', title: 'Daily water for one settler', input: { label: 'Water drunk', unit: 'L/day', min: 1, max: 5, step: 0.5, start: 1.5 }, reading: { label: 'Body water status', unit: 'L/day', digits: 1 }, gauge: 'identity', zones: [{ upTo: 2, label: 'Dehydration risk' }, { upTo: 2.99, label: 'Caution' }, { upTo: Infinity, label: 'Healthy' }], caption: 'Find the healthy daily amount, then scale it up for the whole crew and lockdown.' },
    'technologist-1': { type: 'logicTester', variable: 'wind', unit: 'km/h', readings: [59, 60, 61], action: 'alarm rings', elseAction: 'alarm stays silent', rules: ['gt60', 'gte60', 'lt60'] },
    'technologist-2': { type: 'groups', total: 120, size: 15, item: 'reading', unit: 'min', caption: '2 hours = 120 minutes. One reading every 15 minutes.' },
    'designer-2': { type: 'ruler', length: 7, perCm: 2, unit: 'm' },
    'navigator-1': { type: 'compass', marks: [{ label: 'Shelter', bearing: 0 }], centre: 'Pad' },
    'envoy-2': { type: 'bar', rows: [{ label: 'Bottles', units: 24, color: '#38bdf8' }], total: 48, unitName: 'bottles', caption: 'One box for each settler. What goes in each box?' }
  },
  'crew-greenhouse-colony': {
    'scientist-2': { type: 'dataTable', title: 'LED growth trial (14 days)', columns: [{ key: 'mix', label: 'LED mix' }, { key: 'watts', label: 'Power', unit: 'W' }, { key: 'water', label: 'Water', unit: 'mL/day' }, { key: 'temp', label: 'Air', unit: '°C' }, { key: 'growth', label: 'Growth', unit: 'cm' }],
      rows: [{ mix: 'White 6500 K', watts: 40, water: 250, temp: 22, growth: 10 }, { mix: 'Red only', watts: 30, water: 250, temp: 22, growth: 6 }, { mix: 'Red + blue', watts: 30, water: 250, temp: 22, growth: 9 }, { mix: 'Green only', watts: 30, water: 250, temp: 22, growth: 2.4 }] },
    'medic-1': { type: 'dataTable', title: 'AI meal plan for one settler, per day', columns: [{ key: 'nutrient', label: 'Nutrient' }, { key: 'plan', label: 'In the plan' }, { key: 'need', label: 'Daily need' }],
      rows: [{ nutrient: 'Energy (kcal)', plan: 2400, need: 2400 }, { nutrient: 'Protein (g)', plan: 62, need: 50 }, { nutrient: 'Vitamin C (mg)', plan: 20, need: 45 }, { nutrient: 'Vitamin D (µg)', plan: 15, need: 15 }], compare: ['plan', 'need'] },
    'technologist-2': { type: 'logicTester', variable: 'soil', unit: '%', readings: [25, 30, 35], action: 'water on', elseAction: 'water off', rules: ['soilLt30'] },
    'designer-1': { type: 'bar', rows: [{ label: 'Green', units: 3, color: '#22c55e' }, { label: 'White', units: 5, color: '#e2e8f0' }], total: 64, unitName: 'tiles' },
    'navigator-1': { type: 'compass', mode: 'bearing', marks: [{ label: 'Depot', bearing: 90 }], centre: 'Camp' },
    'navigator-2': { type: 'ruler', length: 4.5, perCm: 2, unit: 'km' },
    'envoy-2': { type: 'bar', rows: [{ label: 'All settlers (100%)', units: 4, color: '#a78bfa' }], total: 36, unitName: 'settlers', caption: '25% is one of four equal parts.' }
  },
  'crew-ice-rescue': {
    'engineer-1': { type: 'triangle', a: 5, b: 12, unit: 'm', caption: 'Rise 5 m, run 12 m. The ramp is the long side.' },
    'engineer-2': { type: 'physicsCurve', title: 'Heat loss through the wall (Q = kAΔT ÷ d)', x: { label: 'Foam thickness', unit: 'm', min: 0.05, max: 0.35, step: 0.1, start: 0.05 }, y: { label: 'Heat loss', unit: 'W', max: 2400 }, curve: 'insulation', caption: 'Thicker foam, less heat lost. Halving the thickness doubles the loss.' },
    'medic-1': { type: 'healthGauge', title: 'Core temperature after the suit fails', input: { label: 'Minutes outside', unit: 'min', min: 0, max: 60, step: 15, start: 0 }, reading: { label: 'Core temperature', unit: '°C', digits: 2 }, gauge: 'coreTemp', zones: [{ upTo: 35, label: 'Hypothermia', below: true }, { upTo: 36, label: 'Caution', below: true }, { upTo: Infinity, label: 'Safe' }] },
    'technologist-2': { type: 'dataTable', title: 'Camp B temperature log', columns: [{ key: 't', label: 'Time' }, { key: 'temp', label: 'Reading', unit: '°C' }], rows: [{ t: '06:00', temp: -20 }, { t: '06:10', temp: -19 }, { t: '06:20', temp: -21 }, { t: '06:30', temp: 85 }, { t: '06:40', temp: -20 }] }
  },
  'crew-storm-grid': {
    'engineer-1': { type: 'physicsCurve', title: 'Turbine power curve (P = ½ρAv³Cp)', x: { label: 'Wind speed', unit: 'm/s', min: 0, max: 27, step: 3, start: 3 }, y: { label: 'Power', unit: 'kW', max: 25 }, curve: 'turbine', bands: [{ to: 3, label: 'Below cut-in: blades parked' }, { from: 25, label: 'Above cut-out: blades parked for safety' }], caption: 'Power grows with v³ between cut-in (3 m/s) and cut-out (25 m/s). Rated power caps it at 20 kW.' },
    'scientist-2': { type: 'dataTable', title: 'K2-18 b transmission dips (JWST, simplified)', columns: [{ key: 'wl', label: 'Wavelength', unit: 'µm' }, { key: 'gas', label: 'Gas that absorbs here' }, { key: 'dip', label: 'Dip', unit: 'ppm' }],
      rows: [{ wl: 1.4, gas: 'Water (H₂O)', dip: 10 }, { wl: 1.7, gas: 'Methane (CH₄)', dip: 95 }, { wl: 2.3, gas: 'Methane (CH₄)', dip: 110 }, { wl: 2.7, gas: 'Water (H₂O)', dip: 15 }, { wl: 3.3, gas: 'Methane (CH₄)', dip: 140 }, { wl: 4.3, gas: 'Carbon dioxide (CO₂)', dip: 130 }], note: 'Rounded teaching values based on the 2023 JWST result for K2-18 b.' },
    'medic-1': { type: 'healthGauge', title: 'Radiation dose behind the aluminium wall', input: { label: 'Hours worked this year', unit: 'h', min: 400, max: 3200, step: 400, start: 400 }, reading: { label: 'Dose', unit: 'mSv', digits: 0 }, gauge: 'radiation', zones: [{ upTo: 40, label: 'Safe' }, { upTo: 50, label: 'Caution' }, { upTo: Infinity, label: 'Over the yearly limit' }] },
    'medic-2': { type: 'healthGauge', title: 'Habitat CO₂ with the scrubbers off', input: { label: 'Hours since failure', unit: 'h', min: 0, max: 12, step: 2, start: 0 }, reading: { label: 'CO₂', unit: 'ppm', digits: 0 }, gauge: 'co2', zones: [{ upTo: 2000, label: 'Safe' }, { upTo: 5000, label: 'Caution: stuffy, headaches' }, { upTo: Infinity, label: 'Danger' }] },
    'technologist-2': { type: 'logicTester', mode: 'while', variable: 'demand', unit: 'kW', start: { demand: 12, supply: 9 }, action: 'shed_load()', rules: ['shedWorks', 'shedBroken'] },
    'navigator-1': { type: 'compass', mode: 'view', marks: [{ label: 'Storm 060°', bearing: 60 }], showComponents: true, centre: 'Grid', caption: 'The storm path splits into an east part and a north part. East = distance × sin 60°.' },
    'envoy-2': { type: 'bar', rows: [{ label: 'Grid 45%', units: 9, color: '#f59e0b' }, { label: 'Housing 30%', units: 6, color: '#60a5fa' }, { label: 'Education', units: 5, color: '#a78bfa' }], total: 120000, unitName: 'credits', caption: 'Each box is 5% of the budget.' }
  }
};

export const taskVisual = (missionId, id) => TASK_VISUALS[missionId]?.[id] || null;
