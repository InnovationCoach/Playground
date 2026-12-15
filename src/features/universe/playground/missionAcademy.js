/**
 * Mission Academy: short lessons a learner takes before a mission, so they have met the maths,
 * physics, design and health science it needs. One lesson per subject in each galaxy.
 *
 * `steps` are the journey steps or planet missions a lesson prepares for. `covers` lists the exact
 * crew tasks ("engineer-2"), mission maths ids and planet mission ids it teaches.
 * Examples and quick checks never reuse a mission's numbers, so a lesson teaches the method
 * without giving the answer. A lesson is done when both quick checks are solved. It pays no credits.
 *
 * Solved checks are kept in journey.maths beside the other solved problems, so they are saved and
 * merged the same way. docs/MISSION-ACADEMY-SYLLABUS.md is generated from this file by
 * tools/mission-academy/build-syllabus.mjs.
 *
 * Content is original and a draft until an educator has reviewed it. Pure model, no React.
 */

import { activityDone, bestStorm, journeyPlanet, mathsDone, missionStepsSolved } from './journey.js';
import { missionForGalaxy } from './crewMissions.js';
import { planetMissionById } from './planetMissions.js';

export const ACADEMY_SUBJECTS = [
  { id: 'math', name: 'Mathematics' },
  { id: 'physics', name: 'Physics' },
  { id: 'design', name: 'Design' },
  { id: 'health', name: 'Human Health Science' }
];
export const academySubject = (id) => ACADEMY_SUBJECTS.find((s) => s.id === id) || null;

const q = (id, question, answer, unit, hints, solution, extra = {}) => ({ id, question, answer, unit, tolerance: 0, hints, solution, ...extra });

export const ACADEMY_LESSONS = [
  /* ------------------------------------------------ Lyra Spiral · Thalassa · Grades 5–6 */
  {
    id: 'ac-lyra-math', galaxyId: 'lyra-spiral', subject: 'math', title: 'Groups, totals, rates and percents',
    bigIdea: 'Most survival questions ask how many, how much or how fast. Pick the right operation before you calculate.',
    topics: ['Equal groups and sharing', 'Mean and total', 'Rate, distance and time', 'Percent of an amount', 'Rounding up for real things'],
    goals: ['Choose multiplication or division from a story', 'Turn a mean back into a total', 'Use a rate to find a time or an amount', 'Find a percent of an amount, and a percent increase'],
    rules: ['Total = mean × number of values', 'Time = distance ÷ speed', 'Percent of an amount = percent ÷ 100 × amount', 'You cannot build part of a thing, so round up'],
    example: { question: 'A rover bus has 10 seats. 20% of the seats carry tools. How many buses do 30 people need?', steps: ['20% of 10 = 2 seats for tools', '10 − 2 = 8 seats for people', '30 ÷ 8 = 3.75', 'Round up: 4 buses'] },
    watchOut: 'An average hides the total. When a reading changes, go back to the total first.',
    lab: 'Measure your pulse for 15 seconds, four times. Find the mean, then use it to predict your beats in one minute.',
    practice: [
      q('ac-lyra-math-1', 'Four wind readings have a mean of 15 km/h. Three of them are 12, 14 and 16. What is the fourth reading?', 18, 'km/h', ['Find the total of all four readings first.', '4 × 15 = 60. Now take away the three you know.'], ['Total: 4 × 15 = 60', '12 + 14 + 16 = 42', '60 − 42 = 18 km/h']),
      q('ac-lyra-math-2', 'A tank fills at 8 litres every 5 minutes. How many litres go in during 1 hour?', 96, 'litres', ['How many lots of 5 minutes are in 60 minutes?', '60 ÷ 5 = 12 lots, with 8 litres in each.'], ['60 ÷ 5 = 12', '12 × 8 = 96 litres'])
    ],
    steps: ['lab', 'crew', 'pm-thalassa-shelter', 'pm-thalassa-wind', 'pm-thalassa-tide', 'pm-thalassa-ignis'],
    covers: ['engineer-1', 'technologist-2', 'navigator-2', 'envoy-2', 'mm-lyra-lab', 'mm-lyra-crew', 'pm-thalassa-shelter', 'pm-thalassa-wind', 'pm-thalassa-tide', 'pm-thalassa-ignis']
  },
  {
    id: 'ac-lyra-physics', galaxyId: 'lyra-spiral', subject: 'physics', title: 'Wind force, weight and temperature',
    bigIdea: 'Wind pushes with a force that grows with the speed squared. Small changes in speed make big changes in force.',
    topics: ['Force in newtons', 'Force and speed squared', 'Mass and weight', 'Kelvin and degrees Celsius', 'How air keeps a planet warm'],
    goals: ['Predict the wind force when the speed changes', 'Explain why weight changes on another planet but mass does not', 'Change kelvin to °C'],
    rules: ['Wind force ∝ speed²: 2 times the speed gives 4 times the force', 'Weight = mass × g', '°C = K − 273'],
    example: { question: 'At 10 m/s the wind pushes a sign with 50 N. What is the push at 30 m/s?', steps: ['30 ÷ 10 = 3, so the speed is 3 times bigger', 'Force is 3 × 3 = 9 times bigger', '9 × 50 = 450 N'] },
    watchOut: 'Twice the wind speed is not twice the force. It is four times.',
    lab: 'Hold a sheet of card flat in front of a fan on low, then on high. Compare the push you feel. Turn the card edge-on and try again.',
    practice: [
      q('ac-lyra-physics-1', 'A wall feels 60 N in a 15 km/h wind. What force does it feel when the wind is 45 km/h?', 540, 'N', ['How many times faster is 45 than 15?', '3 times the speed gives 3 × 3 = 9 times the force.'], ['45 ÷ 15 = 3', '3² = 9', '9 × 60 = 540 N'], { nudges: [{ match: 180, message: 'That is 3 times the force. The force grows with speed × speed.' }] }),
      q('ac-lyra-physics-2', 'A probe reads 295 K. What is that in °C?', 22, '°C', ['Kelvin starts at absolute zero, 273 degrees lower.', '°C = K − 273.'], ['295 − 273 = 22 °C'])
    ],
    ap: 'Temperature (Ch. 13), forces and weight (Ch. 4)',
    steps: ['storm', 'crew', 'pm-thalassa-gravity', 'pm-thalassa-climate'],
    covers: ['engineer-2', 'scientist-1', 'mm-lyra-storm', 'pm-thalassa-gravity', 'pm-thalassa-climate']
  },
  {
    id: 'ac-lyra-design', galaxyId: 'lyra-spiral', subject: 'design', title: 'Plans, scale, symmetry and strong frames',
    bigIdea: 'A good plan lets someone else build exactly what you meant.',
    topics: ['Scale drawings', 'Compass directions on a plan', 'Lines of symmetry', 'Bracing a frame with triangles', 'Layout: what goes next to what'],
    goals: ['Use a scale to find a real length', 'Find lines of symmetry', 'Explain why a triangle makes a frame stiff', 'Place parts so each can do its job'],
    rules: ['Real length = plan length × scale', 'The opposite of north is south; of east is west', 'A triangle keeps its shape; a square frame can lean'],
    example: { question: 'On a plan, 1 cm stands for 5 m. A path is 6 cm long. How long is it really?', steps: ['Each cm is 5 m', '6 × 5 = 30 m'] },
    watchOut: 'A scale multiplies. Do not add the scale to the length.',
    lab: 'Make a square and a triangle from straws and tape. Push a corner of each. Add one diagonal straw to the square and push again.',
    practice: [
      q('ac-lyra-design-1', 'A plan uses 1 cm for 4 m. A landing pad is 24 m wide. How wide is it on the plan?', 6, 'cm', ['You know the real width, so work backwards.', '24 ÷ 4.'], ['Each cm stands for 4 m', '24 ÷ 4 = 6 cm']),
      q('ac-lyra-design-2', 'How many lines of symmetry does a rectangle that is not a square have?', 2, 'lines', ['Fold it in half each way.', 'Try folding it corner to corner too. Do the edges match?'], ['Folding side to side matches: 1', 'Folding top to bottom matches: 2', 'Corner to corner does not match, so 2 lines'], { nudges: [{ match: 4, message: 'A square has 4. In a longer rectangle, the corner-to-corner folds do not match.' }] })
    ],
    steps: ['lab', 'storm', 'crew', 'pm-thalassa-shelter'],
    covers: ['designer-1', 'designer-2', 'navigator-1']
  },
  {
    id: 'ac-lyra-health', galaxyId: 'lyra-spiral', subject: 'health', title: 'Water, safe loads and a strong body',
    bigIdea: 'A crew that is dehydrated or injured cannot finish the mission.',
    topics: ['Daily water needs', 'Testing if water is safe', 'Fair tests', 'Safe lifting in strong gravity', 'Building strength step by step'],
    goals: ['Plan water for a group over several days', 'Use a limit to judge if water is safe', 'Find a safe load when gravity is stronger'],
    rules: ['Water needed = people × litres a day × days', 'Safe load = Earth load ÷ gravity (in g)', 'In a fair test, change one thing only'],
    example: { question: 'Gravity is 1.5 g. The safe load on Earth is 12 kg. What is the safe load here?', steps: ['Everything feels 1.5 times heavier', 'So carry less: 12 ÷ 1.5', '= 8 kg'] },
    watchOut: 'Stronger gravity means you carry less mass, so divide. Multiplying gives an unsafe load.',
    lab: 'Keep a one-day drink log for yourself. Add up the litres, then work out how much your whole family or class would need for two days.',
    practice: [
      q('ac-lyra-health-1', '10 explorers each need 2.5 litres of water a day. How many litres do they need for 4 days?', 100, 'litres', ['Start with one day for everyone.', '10 × 2.5 = 25 litres a day.'], ['10 × 2.5 = 25 litres a day', '25 × 4 = 100 litres']),
      q('ac-lyra-health-2', 'On a planet with 1.6 g, the safe Earth load is 20 kg. What mass can a settler safely carry?', 12.5, 'kg', ['Loads feel heavier here, so the safe mass is smaller.', '20 ÷ 1.6.'], ['20 ÷ 1.6 = 12.5 kg'], { nudges: [{ match: 32, message: 'That is heavier than on Earth. Stronger gravity means a smaller safe load.' }] })
    ],
    steps: ['crew', 'pm-thalassa-shelter', 'pm-thalassa-gravity'],
    covers: ['medic-1', 'medic-2', 'scientist-2', 'pm-thalassa-shelter', 'pm-thalassa-gravity']
  },

  /* --------------------------------------------- Aurora Elliptical · Aurelia · Grades 6–7 */
  {
    id: 'ac-aurora-math', galaxyId: 'aurora-elliptical', subject: 'math', title: 'Area, ratio and changing percents',
    bigIdea: 'Ratios and percents compare parts with a whole. Always ask: a part of what?',
    topics: ['Area and perimeter', 'Multiplying decimals', 'Sharing in a ratio', 'Repeated percent change', 'Mixtures', 'Lowest common multiple', 'In minus out'],
    goals: ['Tell area from perimeter', 'Share an amount in a ratio', 'Apply a percent change more than once', 'Track the part of a mixture that stays the same'],
    rules: ['Area of a rectangle = length × width', 'One ratio part = total ÷ number of parts', 'A rise of 20% means × 1.2 each time', 'End amount = start + in − out'],
    example: { question: 'Soil and compost are mixed 2 : 3. The bed holds 40 kg. How much is compost?', steps: ['2 + 3 = 5 parts', '40 ÷ 5 = 8 kg for each part', 'Compost: 3 × 8 = 24 kg'] },
    watchOut: 'Two rises of 10% are not 20%. The second rise is 10% of a bigger number.',
    lab: 'Mix juice and water 1 : 4 in a clear glass. Work out the percent that is juice, then add one more part of juice and work it out again.',
    practice: [
      q('ac-aurora-math-1', '45 lights are red and blue in the ratio 4 : 5. How many are blue?', 25, 'lights', ['How many parts are there altogether?', '45 ÷ 9 = 5 lights in each part.'], ['4 + 5 = 9 parts', '45 ÷ 9 = 5', 'Blue: 5 × 5 = 25'], { nudges: [{ match: 20, message: 'That is the red lights. Read which colour the question asks for.' }] }),
      q('ac-aurora-math-2', 'A crop yields 200 kg. It rises by 10% each season. What is the yield after 2 seasons?', 242, 'kg', ['A 10% rise means × 1.1.', 'Do it twice: 200 × 1.1 × 1.1.'], ['200 × 1.1 = 220', '220 × 1.1 = 242 kg'], { nudges: [{ match: 240, message: 'The second rise is 10% of 220, not of 200.' }] })
    ],
    steps: ['lab', 'crew', 'pm-aurelia-greenhouse', 'pm-aurelia-water'],
    covers: ['engineer-1', 'scientist-1', 'technologist-1', 'designer-1', 'navigator-2', 'envoy-2', 'mm-aurora-lab', 'mm-aurora-crew', 'pm-aurelia-greenhouse', 'pm-aurelia-water']
  },
  {
    id: 'ac-aurora-physics', galaxyId: 'aurora-elliptical', subject: 'physics', title: 'Light, power and keeping heat in',
    bigIdea: 'Energy arrives as light and leaves as heat. A greenhouse has to win that race.',
    topics: ['Power in watts', 'Starlight per square metre', 'Light passing through a material', 'Colour of light and plant growth', 'Heat loss and surface area', 'Efficiency'],
    goals: ['Compare results fairly using “per watt”', 'Find how much light gets through a roof', 'Explain why sharing walls saves heat'],
    rules: ['Efficiency = useful output ÷ input', 'Light inside = light outside × fraction let through', 'Less outside wall means less heat lost'],
    example: { question: 'Lamp P uses 20 W and grows a plant 5 cm. Lamp Q uses 50 W and grows it 10 cm. Which is more efficient?', steps: ['P: 5 ÷ 20 = 0.25 cm per watt', 'Q: 10 ÷ 50 = 0.2 cm per watt', 'P is more efficient, even though Q grew more'] },
    watchOut: 'The biggest result is not always the most efficient one.',
    lab: 'Put the same amount of warm (not hot) tap water in a wide bowl and a tall cup. Measure both temperatures every 5 minutes. Which cools faster?',
    practice: [
      q('ac-aurora-physics-1', '800 W/m² of light reaches a window that lets 75% through. How many W/m² get inside?', 600, 'W/m²', ['75% is three quarters.', '800 × 0.75.'], ['800 × 0.75 = 600 W/m²']),
      q('ac-aurora-physics-2', 'Two 4 m × 4 m huts with 2 m walls stand apart. Joined side by side they make one 8 m × 4 m block. How many m² less outside wall does the block have?', 16, 'm²', ['Wall area = perimeter × height. Apart: 2 × 16 m × 2 m.', 'Joined: the perimeter is 2 × (8 + 4) = 24 m.'], ['Apart: 2 × 16 × 2 = 64 m²', 'Joined: 24 × 2 = 48 m²', '64 − 48 = 16 m²'])
    ],
    ap: 'Work, energy and power (Ch. 6), heat transfer (Ch. 14)',
    steps: ['crew', 'pm-aurelia-light'],
    covers: ['engineer-2', 'scientist-2', 'pm-aurelia-light']
  },
  {
    id: 'ac-aurora-design', galaxyId: 'aurora-elliptical', subject: 'design', title: 'Scale models, patterns and site layout',
    bigIdea: 'Designers test ideas small before they build them big.',
    topics: ['Model scales such as 1 : 50', 'Changing units before scaling', 'Colour patterns from a ratio', 'Bearings on a site map', 'Placing test plots for a fair comparison'],
    goals: ['Find a model size from a real size', 'Plan a pattern that keeps its ratio', 'Give a bearing and its return bearing', 'Choose test places that really differ'],
    rules: ['Model size = real size ÷ scale', '1 m = 100 cm: change units first', 'Return bearing = bearing + 180° (take away 360° if it is too big)'],
    example: { question: 'A tower is 9 m tall. How tall is a 1 : 30 model, in cm?', steps: ['9 m = 900 cm', '900 ÷ 30 = 30 cm'] },
    watchOut: 'Change metres to centimetres before you divide, or the model comes out 100 times too small.',
    lab: 'Measure your room and draw it at 1 : 50. Add furniture cut from paper and try three layouts.',
    practice: [
      q('ac-aurora-design-1', 'A real greenhouse is 8 m long. How long is a 1 : 40 model, in cm?', 20, 'cm', ['Change 8 m to centimetres.', '800 ÷ 40.'], ['8 m = 800 cm', '800 ÷ 40 = 20 cm']),
      q('ac-aurora-design-2', 'You walk to a well on a bearing of 050°. What bearing takes you straight back?', 230, '°', ['Going back is the opposite direction.', 'Opposite directions differ by 180°.'], ['50° + 180° = 230°'])
    ],
    steps: ['lab', 'crew', 'pm-aurelia-greenhouse'],
    covers: ['designer-1', 'designer-2', 'navigator-1']
  },
  {
    id: 'ac-aurora-health', galaxyId: 'aurora-elliptical', subject: 'health', title: 'Food, vitamins and sleep',
    bigIdea: 'Enough food is not the same as the right food. Light matters for health too.',
    topics: ['Energy in kilocalories', 'Protein, vitamin C and vitamin D', 'Finding a shortfall', 'The body clock', 'Morning light and evening light'],
    goals: ['Find how much of a nutrient a group is missing', 'Plan food from a need and a supply', 'Explain how light affects sleep'],
    rules: ['Shortfall = need − supply', 'Group total = one person × number of people', 'Bright blue-white light wakes the body; dim warm light helps it rest'],
    example: { question: 'Each person needs 30 g of fibre a day and gets 22 g. How much are 15 people short?', steps: ['One person: 30 − 22 = 8 g short', '15 people: 8 × 15 = 120 g short'] },
    watchOut: 'Find the gap for one person, then remember to multiply by everyone.',
    lab: 'Read the labels on three foods at home. Compare their protein for each 100 g and put them in order.',
    practice: [
      q('ac-aurora-health-1', 'Each explorer needs 1,000 mg of calcium a day. Their food gives 850 mg. How many mg are 20 explorers short each day?', 3000, 'mg', ['Find the gap for one explorer.', '150 mg short each, for 20 explorers.'], ['1,000 − 850 = 150 mg', '150 × 20 = 3,000 mg'], { nudges: [{ match: 150, message: 'That is the gap for one explorer. How many explorers are there?' }] }),
      q('ac-aurora-health-2', 'A crew needs 600 g of protein a day. Lentils give 25 g of protein per 100 g. How many kg of lentils are needed?', 2.4, 'kg', ['How many lots of 25 g make 600 g?', '24 lots, and each lot is 100 g of lentils.'], ['600 ÷ 25 = 24 lots', '24 × 100 g = 2,400 g', '= 2.4 kg'])
    ],
    steps: ['crew', 'pm-aurelia-greenhouse', 'pm-aurelia-nutrition'],
    covers: ['medic-1', 'medic-2', 'pm-aurelia-nutrition']
  },

  /* ------------------------------------------------ Cygnus Nebula · Nyxara · Grades 8–9 */
  {
    id: 'ac-cygnus-math', galaxyId: 'cygnus-nebula', subject: 'math', title: 'Right triangles, average speed and limits',
    bigIdea: 'A rescue is a geometry problem with a clock on it.',
    topics: ['Pythagoras in 2D and 3D', 'Average speed over a whole trip', 'Inequalities', 'Area of a circle', 'Combined work rates', 'Place value in binary', 'Spotting an outlier'],
    goals: ['Find a straight-line distance, flat or in 3D', 'Find the average speed of a trip with two speeds', 'Solve an inequality and choose the right whole number', 'Add work rates as fractions'],
    rules: ['c² = a² + b²; in 3D, d² = x² + y² + z²', 'Average speed = total distance ÷ total time', 'Area of a circle = π × r²', 'Work rate = 1 ÷ time to finish alone'],
    example: { question: 'A drone flies 2 km east, 3 km north and climbs 6 km. How far is it from the start in a straight line?', steps: ['d² = 2² + 3² + 6²', '= 4 + 9 + 36 = 49', 'd = √49 = 7 km'] },
    watchOut: 'Never average two speeds. More time is spent at the slower one.',
    lab: 'Measure the length, width and height of a box. Predict its longest inside diagonal, then check with a stick or string.',
    practice: [
      q('ac-cygnus-math-1', 'A skier goes 12 km at 6 km/h, then 12 km back at 12 km/h. What is the average speed for the whole trip?', 8, 'km/h', ['Find each time first.', 'Times are 2 h and 1 h. Total distance is 24 km.'], ['12 ÷ 6 = 2 h and 12 ÷ 12 = 1 h', '24 km ÷ 3 h = 8 km/h'], { nudges: [{ match: 9, message: 'That averages the two speeds. Use total distance ÷ total time.' }] }),
      q('ac-cygnus-math-2', 'Snow is 10 cm deep and grows 4 cm a day. After how many whole days is it first 25 cm or deeper?', 4, 'days', ['Write 10 + 4d ≥ 25.', 'd ≥ 3.75. Which whole day is the first that works?'], ['4d ≥ 15', 'd ≥ 3.75', 'First whole day: 4'])
    ],
    steps: ['lab', 'crew', 'pm-nyxara-rescue', 'pm-nyxara-ice'],
    covers: ['engineer-1', 'technologist-1', 'technologist-2', 'navigator-1', 'navigator-2', 'envoy-2', 'mm-cygnus-lab', 'mm-cygnus-crew', 'pm-nyxara-rescue', 'pm-nyxara-ice']
  },
  {
    id: 'ac-cygnus-physics', galaxyId: 'cygnus-nebula', subject: 'physics', title: 'Heat, ice, density and pressure',
    bigIdea: 'Heat always moves from warm to cold. Insulation slows it down; it never stops it.',
    topics: ['Heat flow through a wall', 'Temperature difference with negative numbers', 'Density', 'Melting and latent heat', 'Warming and specific heat', 'Pressure', 'Reflected and absorbed light'],
    goals: ['Use Q = kAΔT ÷ d', 'Find a temperature difference that crosses zero', 'Split a heating problem into melting and warming', 'Find and change a pressure'],
    rules: ['Heat flow: Q = k × A × ΔT ÷ d', 'Density = mass ÷ volume', 'Melting: E = m × L. Warming: E = m × c × ΔT', 'Pressure = force ÷ area', 'Absorbed light = 1 − albedo'],
    example: { question: 'A 10 m² wall is 0.2 m thick with k = 0.04 W/(m·K). Inside is 18 °C and outside is −12 °C. What is the heat flow?', steps: ['ΔT = 18 − (−12) = 30 K', 'Q = 0.04 × 10 × 30 ÷ 0.2', '= 60 W'] },
    watchOut: 'While ice melts, its temperature does not rise. Work out melting and warming separately, then add.',
    lab: 'Wrap one ice cube in foil, one in wool and leave one bare. Time how long each takes to melt on a plate.',
    practice: [
      q('ac-cygnus-physics-1', 'You melt 3 kg of ice at 0 °C and warm the water to 10 °C. Melting takes 334 kJ per kg. Warming takes 4.2 kJ per kg per °C. How many kJ in total?', 1128, 'kJ', ['Melting: 3 × 334.', 'Warming: 3 × 4.2 × 10. Then add the two.'], ['Melt: 3 × 334 = 1,002 kJ', 'Warm: 3 × 4.2 × 10 = 126 kJ', '1,002 + 126 = 1,128 kJ'], { nudges: [{ match: 1002, message: 'That melts the ice. Now add the energy to warm the water.' }, { match: 126, message: 'That warms the water. Add the energy to melt the ice first.' }] }),
      q('ac-cygnus-physics-2', 'A crate pushes down with 800 N on a base of 0.4 m². What is the pressure, in pascals?', 2000, 'Pa', ['Pressure = force ÷ area.', '800 ÷ 0.4.'], ['800 ÷ 0.4 = 2,000 Pa'])
    ],
    ap: 'Fluids, density and pressure (Ch. 10), temperature (Ch. 13), heat (Ch. 14)',
    steps: ['crew', 'pm-nyxara-albedo', 'pm-nyxara-sled'],
    covers: ['engineer-2', 'scientist-1', 'scientist-2', 'pm-nyxara-albedo', 'pm-nyxara-sled']
  },
  {
    id: 'ac-cygnus-design', galaxyId: 'cygnus-nebula', subject: 'design', title: 'Ramps, signs and scaling up',
    bigIdea: 'In a rescue, a design must work the first time, in bad light, for someone in a hurry.',
    topics: ['Scale factor for length and area', 'Contrast and readability', 'Ramp slope and length', 'Short, clear routes', 'Placing a depot where it saves time'],
    goals: ['Predict area when a shape is enlarged', 'Choose colours that can be read in snow and low light', 'Check that a ramp is not too steep'],
    rules: ['Lengths × k means area × k²', 'Strong contrast = very different brightness', 'A slope of 1 : 8 rises 1 m for every 8 m along the ground'],
    example: { question: 'A 5 cm² badge is enlarged by a scale factor of 4. What is the new area?', steps: ['Lengths are 4 times longer', 'Area is 4² = 16 times bigger', '16 × 5 = 80 cm²'] },
    watchOut: 'Colour alone is not enough. Two colours can look different up close but the same from far away.',
    lab: 'Make the same warning sign in three colour pairs. Stand 10 steps away in a dim room and ask a friend which is easiest to read.',
    practice: [
      q('ac-cygnus-design-1', 'A 6 cm² symbol is enlarged by a scale factor of 5. What is the new area?', 150, 'cm²', ['Area grows with the scale factor squared.', '5² = 25.'], ['5² = 25', '25 × 6 = 150 cm²'], { nudges: [{ match: 30, message: 'That is the scale factor once. Area needs it squared.' }] }),
      q('ac-cygnus-design-2', 'A ramp must not be steeper than 1 : 8. It rises 1.5 m. What is the shortest ground distance it needs?', 12, 'm', ['For each 1 m up, it needs 8 m along the ground.', '1.5 × 8.'], ['1.5 × 8 = 12 m'])
    ],
    steps: ['lab', 'crew', 'pm-nyxara-rescue'],
    covers: ['designer-1', 'designer-2']
  },
  {
    id: 'ac-cygnus-health', galaxyId: 'cygnus-nebula', subject: 'health', title: 'Body temperature, energy and oxygen',
    bigIdea: 'The body is a heater that needs fuel and air. Cold makes it burn through both.',
    topics: ['Normal core temperature', 'Hypothermia', 'Rates of cooling and safe rewarming', 'Energy needs in the cold', 'Oxygen use at rest and at work'],
    goals: ['Find a safe time limit from a rate', 'Plan food energy for hard work', 'Work out how long an oxygen pack lasts'],
    rules: ['Normal core temperature is about 37 °C; hypothermia is below 35 °C', 'Time = change ÷ rate', 'Energy needed = people × days × kcal a day'],
    example: { question: 'A sensor warns when skin cools from 33 °C to 27 °C. It cools 2 °C every 5 minutes. How long until the warning?', steps: ['33 − 27 = 6 °C', '6 ÷ 2 = 3 lots of 5 minutes', '3 × 5 = 15 minutes'] },
    watchOut: 'Use the energy need for the work being done. Cold, hard work can need far more than a normal day.',
    lab: 'Count your breaths for one minute at rest, then after one minute of marching on the spot. Compare the two rates. Stop if you feel unwell.',
    practice: [
      q('ac-cygnus-health-1', 'An oxygen pack holds 450 L. A worker uses 1.5 L a minute. How many hours does it last?', 5, 'hours', ['450 ÷ 1.5 gives minutes.', '300 minutes. Now change to hours.'], ['450 ÷ 1.5 = 300 minutes', '300 ÷ 60 = 5 hours'], { nudges: [{ match: 300, message: 'That is minutes. The question asks for hours.' }] }),
      q('ac-cygnus-health-2', '3 rescuers each burn 4,000 kcal a day for 2 days. A meal pack has 800 kcal. How many packs do they need?', 30, 'packs', ['Find the total energy first.', '3 × 2 × 4,000 = 24,000 kcal.'], ['3 × 2 × 4,000 = 24,000 kcal', '24,000 ÷ 800 = 30 packs'])
    ],
    steps: ['crew', 'pm-nyxara-cold-body'],
    covers: ['medic-1', 'medic-2', 'pm-nyxara-cold-body']
  },

  /* --------------------------------------------- Helix Rift · Tempestra · Grades 10–12 */
  {
    id: 'ac-helix-math', galaxyId: 'helix-rift', subject: 'math', title: 'Probability, decay, trigonometry and sequences',
    bigIdea: 'When you cannot be certain, measure how likely it is.',
    topics: ['Independent events', '“At least one” and the opposite event', 'Exponential change', 'Sine, cosine and tangent', 'Arithmetic sequences', 'Splitting a budget by percent'],
    goals: ['Use the opposite event for “at least one”', 'Find when a decaying amount passes a limit', 'Split a movement into east and north parts', 'Find any term of a sequence'],
    rules: ['P(at least one) = 1 − P(none)', 'After n steps: start × factorⁿ', 'On a bearing θ: east = d × sin θ, north = d × cos θ', 'nth term = first + (n − 1) × step'],
    example: { question: 'Two alarms each work with probability 0.7, independently. What is the chance at least one works?', steps: ['Each fails with probability 0.3', 'Both fail: 0.3 × 0.3 = 0.09', '1 − 0.09 = 0.91'] },
    watchOut: 'Bearings are measured from north, so sine gives the east part. Draw the triangle before you choose.',
    lab: 'Roll two dice 40 times. Count how often at least one shows a six. Compare with 1 − (5/6)² ≈ 0.31.',
    practice: [
      q('ac-helix-math-1', 'Two radios each work with probability 0.6, independently. What is the probability that at least one works?', 0.84, '', ['First find the chance that both fail.', '0.4 × 0.4 = 0.16.'], ['Both fail: 0.4 × 0.4 = 0.16', '1 − 0.16 = 0.84'], { tolerance: 0.0001, nudges: [{ match: 0.36, message: 'That is the chance that both work. “At least one” is 1 − P(none).' }] }),
      q('ac-helix-math-2', 'A ship sails 80 km on a bearing of 030°. How far east does it go?', 40, 'km', ['Draw it: the angle is measured from north.', 'East = 80 × sin 30°, and sin 30° = 0.5.'], ['East = 80 × sin 30°', '= 80 × 0.5 = 40 km'], { tolerance: 0.1, nudges: [{ match: 69.3, tolerance: 0.2, message: 'That is the north part, from cos 30°. East uses sine because the angle is from north.' }] })
    ],
    steps: ['lab', 'crew', 'pm-tempestra-lightning'],
    covers: ['technologist-1', 'designer-1', 'navigator-1', 'navigator-2', 'envoy-2', 'mm-helix-lab', 'mm-helix-crew', 'pm-tempestra-lightning']
  },
  {
    id: 'ac-helix-physics', galaxyId: 'helix-rift', subject: 'physics', title: 'Wind power, circuits, orbits and light',
    bigIdea: 'The same few laws run a power grid and a solar system.',
    topics: ['Power from the wind', 'Voltage, current and resistance', 'Power and energy (kW and kWh)', 'Kepler’s third law', 'Inverse-square law for starlight', 'Speed of sound', 'Absorption spectra'],
    goals: ['Use the wind power formula and see why v³ matters', 'Rearrange Ohm’s law', 'Tell power from energy', 'Scale an orbit', 'Read which gas a dip in starlight shows'],
    rules: ['P = ½ × ρ × A × v³ × Cp', 'V = I × R', 'Energy (kWh) = power (kW) × time (h)', 'T² ∝ a³', 'Starlight ∝ 1 ÷ distance²', 'Distance = speed × time'],
    example: { question: 'A turbine makes 2 kW in a 5 m/s wind. Within its limits, what does it make at 10 m/s?', steps: ['The speed is 2 times bigger', 'Power grows with v³: 2³ = 8', '8 × 2 = 16 kW'] },
    watchOut: 'kW is how fast energy is used. kWh is how much was used. A battery stores kWh.',
    lab: 'From a safe place indoors, time the gap between a lightning flash and its thunder in a recorded video. Use 340 m/s to estimate the distance.',
    practice: [
      q('ac-helix-physics-1', 'A cable carries 8 A with 24 V across it. What is its resistance?', 3, 'Ω', ['Start from V = I × R.', 'R = V ÷ I.'], ['R = 24 ÷ 8', '= 3 Ω']),
      q('ac-helix-physics-2', 'A planet orbits in 10 days. A second planet orbits the same star 9 times farther out. What is its orbital period, in days?', 270, 'days', ['T² ∝ a³, so T grows by √(9³).', '9³ = 729 and √729 = 27.'], ['√(9³) = √729 = 27', '27 × 10 = 270 days'], { nudges: [{ match: 90, message: 'The period grows faster than the distance. Use T² ∝ a³.' }] })
    ],
    ap: 'Gravitation (Ch. 5), power (Ch. 6), sound (Ch. 12), electric current (Ch. 18), the electromagnetic spectrum (Ch. 22)',
    steps: ['lab', 'crew', 'pm-tempestra-grid', 'pm-tempestra-lightning', 'pm-tempestra-orbit'],
    covers: ['engineer-1', 'engineer-2', 'scientist-1', 'scientist-2', 'pm-tempestra-grid', 'pm-tempestra-lightning', 'pm-tempestra-orbit']
  },
  {
    id: 'ac-helix-design', galaxyId: 'helix-rift', subject: 'design', title: 'Control rooms, panel angles and backup systems',
    bigIdea: 'Good design makes the safe action the easy one.',
    topics: ['Dashboards that show danger fast', 'Colour used with a purpose', 'Units and labels', 'Tilt angles', 'Backups and single points of failure', 'Protecting what matters most'],
    goals: ['Judge a dashboard and improve it', 'Find a tilt angle from a rise and a run', 'Size a backup and round up safely', 'Find the one part whose failure stops everything'],
    rules: ['Use colour for warnings only, and add a label or shape', 'tan θ = rise ÷ run', 'Number of backups = need ÷ size of one, rounded up'],
    example: { question: 'A pump needs 25 kWh overnight. Each battery stores 10 kWh. How many batteries?', steps: ['25 ÷ 10 = 2.5', 'Round up: 3 batteries'] },
    watchOut: 'If everything on a screen is bright, nothing stands out.',
    lab: 'Redraw a car or phone dashboard with only four numbers on it. Show it to someone for three seconds and ask what was wrong.',
    practice: [
      q('ac-helix-design-1', 'A solar panel rises 2 m over a level run of 2 m. What is its tilt angle, in degrees?', 45, '°', ['tan θ = rise ÷ run.', 'tan θ = 1.'], ['tan θ = 2 ÷ 2 = 1', 'θ = 45°']),
      q('ac-helix-design-2', 'A radio mast needs 5 kW for 7 hours. Each battery stores 10 kWh. What is the fewest batteries it needs?', 4, 'batteries', ['Energy = power × time.', '35 kWh ÷ 10 kWh = 3.5. Can you use half a battery?'], ['5 × 7 = 35 kWh', '35 ÷ 10 = 3.5', 'Round up: 4 batteries'])
    ],
    steps: ['lab', 'crew', 'pm-tempestra-grid'],
    covers: ['designer-1', 'designer-2', 'pm-tempestra-grid']
  },
  {
    id: 'ac-helix-health', galaxyId: 'helix-rift', subject: 'health', title: 'Radiation limits and breathable air',
    bigIdea: 'Some dangers cannot be seen or felt. Health officers track them with numbers.',
    topics: ['Radiation dose in millisieverts', 'Dose rate, time and shielding', 'Yearly limits', 'Carbon dioxide in parts per million', 'Margins: how far to the limit', 'Adding and removing at the same time'],
    goals: ['Find how long someone can work before a limit', 'Add doses from different places', 'Find the time left before air becomes unsafe', 'Work out a net rate'],
    rules: ['Dose = dose rate × time', 'Time left = (limit − now) ÷ rate', 'Net change = added − removed'],
    example: { question: 'A room is at 1,000 ppm of CO₂ and rises 200 ppm an hour. When does it reach 2,500 ppm?', steps: ['Margin: 2,500 − 1,000 = 1,500 ppm', '1,500 ÷ 200 = 7.5 hours'] },
    watchOut: 'Start from today’s level, not from zero. The margin is what is left.',
    lab: 'Plan a room for 30 people: list where fresh air comes in, where stale air leaves and what happens if one path is blocked.',
    practice: [
      q('ac-helix-health-1', 'A technician gets 0.04 mSv an hour. Their limit is 20 mSv. How many hours can they work before they reach it?', 500, 'hours', ['Time = limit ÷ dose rate.', '20 ÷ 0.04.'], ['20 ÷ 0.04 = 500 hours']),
      q('ac-helix-health-2', 'CO₂ is at 2,400 ppm. People add 300 ppm an hour and a scrubber removes 500 ppm an hour. How many hours until it is down to 1,000 ppm?', 7, 'hours', ['Net change: 300 − 500 each hour.', 'It must drop 1,400 ppm at 200 ppm an hour.'], ['Net: 300 − 500 = −200 ppm an hour', '2,400 − 1,000 = 1,400 ppm', '1,400 ÷ 200 = 7 hours'])
    ],
    steps: ['crew', 'pm-tempestra-radiation', 'pm-tempestra-air'],
    covers: ['medic-1', 'medic-2', 'pm-tempestra-radiation', 'pm-tempestra-air']
  }
];

/** Crew tasks outside the four Academy subjects (coding logic and social studies). */
export const ACADEMY_GAPS = {
  'lyra-spiral': ['technologist-1', 'envoy-1'],
  'aurora-elliptical': ['technologist-2', 'envoy-1'],
  'cygnus-nebula': ['envoy-1'],
  'helix-rift': ['technologist-2', 'envoy-1']
};

export const lessonById = (id) => ACADEMY_LESSONS.find((l) => l.id === id) || null;
export const lessonsForGalaxy = (galaxyId) => ACADEMY_LESSONS.filter((l) => l.galaxyId === galaxyId);
/** The lessons that prepare for one journey step or planet mission. */
export const lessonsForStep = (galaxyId, stepId) => lessonsForGalaxy(galaxyId).filter((l) => l.steps.includes(stepId));

const solvedMap = (state) => state?.journey?.maths || {};
export const lessonSolvedIds = (state, lesson) => lesson.practice.filter((p) => solvedMap(state)[p.id]).map((p) => p.id);
export const lessonDone = (state, lesson) => lessonSolvedIds(state, lesson).length === lesson.practice.length;
/** Lessons still to do before a step. */
export const lessonsToDo = (state, galaxyId, stepId) => lessonsForStep(galaxyId, stepId).filter((l) => !lessonDone(state, l));

/** True once a learner has begun a step, so lessons added later never lock work in progress. */
function stepStarted(state, galaxyId, stepId) {
  if (planetMissionById(stepId)) return missionStepsSolved(state, stepId) > 0;
  if (activityDone(state, galaxyId, stepId) || mathsDone(state, galaxyId, stepId)) return true;
  if (stepId === 'storm') return bestStorm(state, journeyPlanet(galaxyId)) !== null;
  return stepId === 'crew' && Boolean(state?.crewMissions?.[missionForGalaxy(galaxyId)?.id]);
}

/** Lessons are required before a step: the ones still locking it, or an empty list when it is open. */
export const academyLock = (state, galaxyId, stepId) => (stepStarted(state, galaxyId, stepId) ? [] : lessonsToDo(state, galaxyId, stepId));

/** Marks a quick check as solved. Pays nothing and never counts as a mission step. */
export function solveAcademyCheck(state, checkId, now = Date.now()) {
  if (!ACADEMY_LESSONS.some((l) => l.practice.some((p) => p.id === checkId)) || solvedMap(state)[checkId]) return state;
  const journey = state.journey && typeof state.journey === 'object' ? state.journey : {};
  return { ...state, journey: { ...journey, maths: { ...(journey.maths || {}), [checkId]: now } } };
}
