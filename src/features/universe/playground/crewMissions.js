/**
 * Crew Missions: four galaxies, four difficulty ranks, six crew roles.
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
  { id: 'engineer', name: 'Engineer', subjects: ['Mathematics', 'Engineering'], icon: 'wrench', summary: 'Designs structures and machines. Solves maths and engineering problems.' },
  { id: 'scientist', name: 'Scientist', subjects: ['Science', 'Mathematics'], icon: 'flask', summary: 'Runs fair tests and reads data about water, plants, heat and weather.' },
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
  technologist: { name: 'Byte', title: 'AI Technologist' },
  designer: { name: 'Juno', title: 'AI Designer' },
  navigator: { name: 'Orin', title: 'AI Navigator' },
  envoy: { name: 'Sela', title: 'AI Envoy' }
};

// Task shapes:
//   number: { kind:'number', answer, tolerance?, unit? }
//   choice: { kind:'choice', options:[...], correct: index }
// slip (optional): the wrong answer an AI crewmate may report, with its faulty working.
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
        c('Engineering', 'Which frame shape keeps its shape best in strong wind?', ['A square frame', 'A braced triangle frame', 'A circle of rope'], 1, 'A triangle cannot change shape unless a side changes length, so it stays rigid.')
      ],
      scientist: [
        n('Mathematics', 'The rain gauge read 12 mm on Monday, 18 mm on Tuesday and 30 mm on Wednesday. How much rain fell in total?', 60, '12 + 18 + 30 = 60 mm.', { unit: 'mm', slip: { answer: 50, working: '12 + 18 + 30 = 50 mm.' } }),
        c('Science', 'Settlers must store drinking water during the storm. Which container keeps it clean?', ['An open bucket', 'A sealed tank', 'A cloth bag'], 1, 'A sealed tank keeps out dirt, rain run-off and insects.')
      ],
      technologist: [
        c('Technology', 'The storm alarm must ring when the wind is faster than 60 km/h. Which rule is right?', ['IF wind > 60 THEN ring alarm', 'IF wind < 60 THEN ring alarm', 'Ring the alarm every 60 minutes'], 0, 'The alarm should ring only when the wind is above 60 km/h.'),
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
        c('Engineering', 'The roof must let light in and survive hail. Which material is best?', ['Thin window glass', 'Twin-wall polycarbonate panels', 'Steel sheet'], 1, 'Polycarbonate is clear and much tougher than thin glass. Steel blocks the light.')
      ],
      scientist: [
        n('Mathematics', 'Each plant needs 0.25 L of water a day. There are 360 plants. How many litres a day?', 90, '360 × 0.25 = 90 L.', { unit: 'L', slip: { answer: 1440, working: '360 ÷ 0.25 = 1440 L.' } }),
        c('Science', 'You test whether red-blue lights make plants grow faster. To keep the test fair, what do you change?', ['The light and the amount of water', 'Only the light; keep water, soil and temperature the same', 'The type of plant in each tray'], 1, 'Change one variable only, so any difference must come from the light.')
      ],
      technologist: [
        n('Computing', 'A spreadsheet adds 4 new readings every hour. How many readings after one full day?', 96, '24 × 4 = 96 readings.', { unit: 'readings', slip: { answer: 28, working: '24 + 4 = 28 readings.' } }),
        c('Technology', 'The watering code says: if soil < 30%: water_on(). The soil sensor reads 25%. What happens?', ['The water turns on', 'The water turns off', 'Nothing happens'], 0, '25% is less than 30%, so the condition is true and the water turns on.')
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
        n('Engineering', 'An ice drill uses 2.4 kW for 3.5 hours. How much energy does it use?', 8.4, '2.4 × 3.5 = 8.4 kWh.', { unit: 'kWh', tolerance: 0.01 })
      ],
      scientist: [
        n('Mathematics', 'You melt 0.6 m³ of ice. Ice has a density of 920 kg/m³. What mass of water do you get?', 552, 'Mass stays the same: 0.6 × 920 = 552 kg.', { unit: 'kg', slip: { answer: 600, working: '0.6 m³ × 1000 kg/m³ = 600 kg.' } }),
        c('Science', 'Why is a rescue blanket shiny?', ['It reflects infrared radiation back towards the body', 'It makes the blanket heavier', 'It conducts heat away faster'], 0, 'A shiny surface is a poor emitter and a good reflector of infrared, so body heat stays in.')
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
        n('Mathematics', 'Camp A is 6 km north and 8 km east of base. What is the straight-line distance?', 10, '√(6² + 8²) = √100 = 10 km.', { unit: 'km', slip: { answer: 14, working: '6 + 8 = 14 km.' } }),
        n('Geography', 'The sled averages 12 km/h over 10 km. How many minutes does the trip take?', 50, '10 ÷ 12 = 5/6 h = 50 minutes.', { unit: 'minutes' })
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
        n('Mathematics', 'A mast beam fails at 36 kN. You need a safety factor of 2.5. What is the largest safe working load?', 14.4, '36 ÷ 2.5 = 14.4 kN.', { unit: 'kN', tolerance: 0.01 })
      ],
      scientist: [
        n('Mathematics', 'A stored battery loses 4% of its charge each day (exponential decay). It starts at 100%. What is the charge after 5 days, to 1 decimal place?', 81.5, '100 × 0.96⁵ ≈ 81.5%.', { unit: '%', tolerance: 0.1, slip: { answer: 80, working: '100 − 5 × 4 = 80%.' } }),
        c('Science', 'Why is the mast joined to a deep earth rod?', ['It gives lightning a low-resistance path into the ground', 'It makes the mast taller', 'It stores lightning energy for later'], 0, 'Current follows the easiest path. The earth rod carries it safely away from the equipment.')
      ],
      technologist: [
        n('Mathematics', 'Three independent backups each fail with probability 0.1. What is the probability all three fail?', 0.001, '0.1 × 0.1 × 0.1 = 0.001.', { tolerance: 0.00001, slip: { answer: 0.3, working: '0.1 + 0.1 + 0.1 = 0.3.' } }),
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
    'engineer-2': ['Push on the corner of a square frame. What happens to its shape?', 'A triangle can only change shape if one of its sides changes length.'],
    'scientist-1': ['Add the three readings.', '12 + 18 = 30. Now add Wednesday.'],
    'scientist-2': ['What could get into water during a storm?', 'Which container can be closed tight?'],
    'technologist-1': ['The alarm is for strong wind. Is strong wind more or less than 60 km/h?', '“>” means “greater than”.'],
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
    'engineer-2': ['The roof must let light through AND survive hail.', 'Steel blocks the light. Thin glass breaks in hail.'],
    'scientist-1': ['Each of the 360 plants needs 0.25 L.', '0.25 L is a quarter of a litre, so find a quarter of 360.'],
    'scientist-2': ['In a fair test you change only one thing.', 'Which option changes only the light?'],
    'technologist-1': ['How many hours are in one full day?', '4 readings each hour for 24 hours: 24 × 4.'],
    'technologist-2': ['Is 25 less than 30?', 'When the condition is true, the code inside it runs.'],
    'designer-1': ['3 : 5 means 3 green for every 5 white, so 8 tiles in each group.', 'How many groups of 8 make 64? Then take 3 from each group.'],
    'designer-2': ['Change 6 m into centimetres first.', 'Then divide by 50.'],
    'navigator-1': ['The way back is the opposite direction.', 'Opposite bearings differ by 180°.'],
    'navigator-2': ['Each 1 cm on the map is 2 km.', '4.5 lots of 2 km.'],
    'envoy-1': ['Democratic means everyone has an equal say.', 'Which option gives every settler the facts and one vote?'],
    'envoy-2': ['25% is one quarter.', 'Find a quarter of 36.']
  },
  'crew-ice-rescue': {
    'engineer-1': ['The rise, the run and the ramp make a right-angled triangle.', 'Ramp² = 5² + 12².'],
    'engineer-2': ['Energy = power × time.', '2.4 × 3.5 = 2.4 × 3 + 2.4 × 0.5.'],
    'scientist-1': ['Melting changes ice to water, but not its mass.', 'Mass = volume × the density of the ice.'],
    'scientist-2': ['Shiny surfaces reflect.', 'What should the blanket reflect back towards the body?'],
    'technologist-1': ['From the right, binary place values are 1, 2, 4, 8, 16, 32.', 'Add the place values that have a 1.'],
    'technologist-2': ['Compare +85 with the other readings.', 'One odd reading on an ice moon is most likely a sensor fault.'],
    'designer-1': ['When lengths grow 3 times, area grows 3 × 3 times.', '8 × 9.'],
    'designer-2': ['Contrast means very different brightness.', 'Which pair would you see from far away on snow?'],
    'navigator-1': ['North and east make a right angle.', 'Distance² = 6² + 8².'],
    'navigator-2': ['Time = distance ÷ speed, in hours.', '10 ÷ 12 of an hour. One hour is 60 minutes.'],
    'envoy-1': ['Who is in the most urgent danger?', 'Can both camps be saved if you go to one of them first?'],
    'envoy-2': ['Meals = people × days × meals a day.', '5 × 4 × 3.']
  },
  'crew-storm-grid': {
    'engineer-1': ['Work out v³ first: 10 × 10 × 10.', 'Multiply everything to get watts, then divide by 1000 for kW.'],
    'engineer-2': ['Safe load = failure load ÷ safety factor.', '36 ÷ 2.5.'],
    'scientist-1': ['Losing 4% each day means keeping 96%: multiply by 0.96.', 'Do it 5 times: 100 × 0.96⁵.'],
    'scientist-2': ['Electric current takes the easiest path.', 'Where should the lightning go so that it harms nothing?'],
    'technologist-1': ['“All three fail” means the first fails AND the second AND the third.', 'For independent events, multiply: 0.1 × 0.1 × 0.1.'],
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

export const TASK_VISUALS = {
  'crew-storm-shelter': {
    'engineer-1': { type: 'groups', total: 24, size: 6, item: 'pod', caption: 'Fill the bar of 24 settlers with pods of 6.' },
    'technologist-2': { type: 'groups', total: 120, size: 15, item: 'reading', unit: 'min', caption: '2 hours = 120 minutes. One reading every 15 minutes.' },
    'designer-2': { type: 'ruler', length: 7, perCm: 2, unit: 'm' },
    'navigator-1': { type: 'compass', marks: [{ label: 'Shelter', bearing: 0 }], centre: 'Pad' },
    'envoy-2': { type: 'bar', rows: [{ label: 'Bottles', units: 24, color: '#38bdf8' }], total: 48, unitName: 'bottles', caption: 'One box for each settler. What goes in each box?' }
  },
  'crew-greenhouse-colony': {
    'designer-1': { type: 'bar', rows: [{ label: 'Green', units: 3, color: '#22c55e' }, { label: 'White', units: 5, color: '#e2e8f0' }], total: 64, unitName: 'tiles' },
    'navigator-1': { type: 'compass', mode: 'bearing', marks: [{ label: 'Depot', bearing: 90 }], centre: 'Camp' },
    'navigator-2': { type: 'ruler', length: 4.5, perCm: 2, unit: 'km' },
    'envoy-2': { type: 'bar', rows: [{ label: 'All settlers (100%)', units: 4, color: '#a78bfa' }], total: 36, unitName: 'settlers', caption: '25% is one of four equal parts.' }
  },
  'crew-ice-rescue': {
    'engineer-1': { type: 'triangle', a: 5, b: 12, unit: 'm', caption: 'Rise 5 m, run 12 m. The ramp is the long side.' },
    'navigator-1': { type: 'triangle', a: 6, b: 8, unit: 'km', caption: '6 km north, 8 km east. Straight line home is the long side.' }
  },
  'crew-storm-grid': {
    'navigator-1': { type: 'compass', mode: 'view', marks: [{ label: 'Storm 060°', bearing: 60 }], showComponents: true, centre: 'Grid', caption: 'The storm path splits into an east part and a north part. East = distance × sin 60°.' },
    'envoy-2': { type: 'bar', rows: [{ label: 'Grid 45%', units: 9, color: '#f59e0b' }, { label: 'Housing 30%', units: 6, color: '#60a5fa' }, { label: 'Education', units: 5, color: '#a78bfa' }], total: 120000, unitName: 'credits', caption: 'Each box is 5% of the budget.' }
  }
};

export const taskVisual = (missionId, id) => TASK_VISUALS[missionId]?.[id] || null;
