/**
 * Bunker Survival: a pure, tested teaching model.
 *
 * Learners pick a hazard and a hull, place modules on an underground floor
 * plan, then run the bunker day by day for a 90-day mission. Every day the
 * model works out water, food, power, inside temperature, inside air and
 * flooding, and the mission ends on the first day the crew would have to
 * evacuate.
 *
 * Every number is tagged:
 *   DATA       - from a published source (named next to it)
 *   ESTIMATE   - a rounded real-world figure, good to an order of magnitude
 *   ASSUMPTION - a teaching simplification, chosen to make trade-offs visible
 */

export const COLS = 6;
export const ROWS = 4;
export const CELLS = COLS * ROWS;
export const CREW = 4;
export const MISSION_DAYS = 90;
export const BUDGET = 250000;
export const EXCAVATION_COST = 15000; // ASSUMPTION: digging and site work

// DATA: Sphere Handbook (2018) minimum of 15 L per person per day for
// drinking, cooking and basic hygiene.
export const WATER_L_PER_PERSON_DAY = 15;
// ESTIMATE: lights, ventilation fans, cooking, devices for one person.
export const BASE_KWH_PER_PERSON_DAY = 2;
// ESTIMATE: deep soil in the tropics stays close to the yearly mean air temperature.
export const GROUND_TEMP_C = 25;
// ASSUMPTION: four people, cooking and electronics warm a sealed space ~3 °C.
export const CREW_HEAT_C = 3;
// ESTIMATE: above ~35 °C indoors, heat stress becomes dangerous within days.
export const HEAT_LIMIT_C = 35;
export const HEAT_DAYS_TO_FAIL = 3;
// DATA: US EPA AQI - above 150 is "unhealthy" for everyone.
export const AIR_LIMIT_AQI = 150;
export const AIR_DAYS_TO_FAIL = 2;
// ASSUMPTION: past this much water inside, electrics and bunks are lost.
export const FLOOD_LIMIT_L = 6000;

export const HAZARDS = {
  heatwave: {
    id: 'heatwave', name: 'Deadly 50 °C Heatwave', emoji: '☀️', colour: '#f97316',
    brief: 'Two months of record heat. The surface reaches 50 °C by day, the sun never lets up, and the power grid has failed.',
    threat: 'Heat creeps through the walls. Keep it cool without running out of power.'
  },
  hypercane: {
    id: 'hypercane', name: 'Category 5+ Hypercane', emoji: '🌀', colour: '#38bdf8',
    brief: 'A storm far stronger than any on record makes landfall on day 4, with 300 km/h winds and a storm surge.',
    threat: 'The wind will wreck anything on the surface. The surge tests your seals and your hull.'
  },
  wildfire: {
    id: 'wildfire', name: 'Toxic Wildfire (AQI 999+)', emoji: '🔥', colour: '#ef4444',
    brief: 'A firestorm passes overhead in week two. Smoke blots out the sun for a month and the air outside is poison.',
    threat: 'Filter the air and plan for weeks with almost no solar power.'
  },
  flood: {
    id: 'flood', name: 'Mega Flash Flood', emoji: '🌊', colour: '#3b82f6',
    brief: 'Three weeks of rain put the whole valley under water. Surface water and wells are contaminated.',
    threat: 'Water will push in through every gap. Keep it out, and keep clean water to drink.'
  }
};

export const HULLS = {
  steel: {
    id: 'steel', name: 'Corrugated Steel', cost: 25000, colour: '#94a3b8',
    strength: 40, insulation: 0.35, waterproof: 0.55,
    note: 'Cheap and quick to bury, but it conducts heat and dents easily.'
  },
  concrete: {
    id: 'concrete', name: 'Reinforced Concrete Vault', cost: 65000, colour: '#a8a29e',
    strength: 70, insulation: 0.65, waterproof: 0.75,
    note: 'The classic shelter: heavy, strong, and a good thermal mass.'
  },
  deep: {
    id: 'deep', name: 'Deep Rock Vault', cost: 120000, colour: '#57534e',
    strength: 95, insulation: 0.9, waterproof: 0.9,
    note: 'Dug far below the surface. Barely notices weather, but costs a fortune.'
  }
};

/**
 * Modules a learner can place. `kind` groups them for the palette.
 * Power is kWh per day; water is litres; food is person-days.
 */
export const MODULES = {
  bunks:      { id: 'bunks', kind: 'living', name: 'Bunk Room', emoji: '🛏️', cost: 4000, sleeps: 2, colour: '#a78bfa',
                note: 'Sleeps 2. You need enough beds for the whole crew.' },
  med:        { id: 'med', kind: 'living', name: 'Medical Bay', emoji: '🩺', cost: 10000, colour: '#f1f5f9',
                note: 'Treats heat stress and smoke: the crew can ride out one extra bad day of heat or air.' },
  food:       { id: 'food', kind: 'supplies', name: 'Food Store', emoji: '🥫', cost: 6000, food: 180, colour: '#f59e0b',
                note: '180 person-days of food: 45 days for a crew of 4.' },
  tank:       { id: 'tank', kind: 'supplies', name: 'Water Tank', emoji: '🛢️', cost: 3500, water: 2000, colour: '#38bdf8',
                note: '2,000 L of clean water. A crew of 4 uses 60 L a day.' },
  watergen:   { id: 'watergen', kind: 'supplies', name: 'Water Maker', emoji: '💧', cost: 18500, makes: 45, power: 8, colour: '#22d3ee',
                note: 'Pulls 45 L of water a day out of humid air. Needs 8 kWh a day and clean intake air.' },
  hepa:       { id: 'hepa', kind: 'air', name: 'HEPA Fan Filter', emoji: '🌀', cost: 4500, filter: 0.7, power: 1, colour: '#cbd5e1',
                note: 'Removes about 70% of smoke and dust.' },
  nbc:        { id: 'nbc', kind: 'air', name: 'NBC Filter', emoji: '🛡️', cost: 14500, filter: 0.95, power: 3, colour: '#4ade80',
                note: 'Military-grade: removes 95% of smoke, dust and chemicals.' },
  scrubber:   { id: 'scrubber', kind: 'air', name: 'Closed-Loop O₂ Scrubber', emoji: '🫧', cost: 32000, filter: 1, sealed: true, power: 6, colour: '#2dd4bf',
                note: 'Recycles the air inside, so the bunker can seal completely. 6 kWh a day.' },
  solar:      { id: 'solar', kind: 'power', name: 'Solar + Battery', emoji: '🔆', cost: 12000, solar: 30, store: 40, colour: '#facc15',
                note: 'Up to 30 kWh a day in full sun, 40 kWh battery. Panels sit on the surface.' },
  diesel:     { id: 'diesel', kind: 'power', name: 'Diesel Generator', emoji: '⛽', cost: 16000, output: 40, fuel: 1200, colour: '#fb923c',
                note: '40 kWh a day on demand, until its 1,200 kWh of fuel runs out.' },
  geo:        { id: 'geo', kind: 'power', name: 'Geothermal Unit', emoji: '🌋', cost: 45000, output: 25, cooling: 4, colour: '#ef4444',
                note: 'Steady 25 kWh a day from deep heat, and its ground loop cools the bunker by 4 °C.' },
  cooler:     { id: 'cooler', kind: 'climate', name: 'Cooling Unit', emoji: '❄️', cost: 9000, cooling: 7, power: 10, colour: '#93c5fd',
                note: 'Air-conditioning: cools by up to 7 °C, using 10 kWh a day when it is running.' },
  pump:       { id: 'pump', kind: 'climate', name: 'Sump Pump', emoji: '🚰', cost: 6000, pumps: 2500, power: 2, colour: '#60a5fa',
                note: 'Pumps up to 2,500 L of leaking water out a day.' },
  marinedoor: { id: 'marinedoor', kind: 'door', name: 'Marine Pressure Door', emoji: '🚪', cost: 5000, seal: 0.7, strength: 50, colour: '#64748b',
                note: 'The entrance. Watertight-ish: seals out 70%. Must go in the top row.' },
  blastdoor:  { id: 'blastdoor', kind: 'door', name: 'Blast Door', emoji: '🔒', cost: 18000, seal: 0.95, strength: 90, colour: '#334155',
                note: 'The entrance. Seals out 95% and survives a direct hit. Must go in the top row.' }
};

export const KINDS = [
  { id: 'living', label: 'Living' },
  { id: 'supplies', label: 'Supplies' },
  { id: 'air', label: 'Air' },
  { id: 'power', label: 'Power' },
  { id: 'climate', label: 'Climate' },
  { id: 'door', label: 'Entrance' }
];

export const emptyGrid = () => Array(CELLS).fill('');

export function isValidGrid(grid) {
  return Array.isArray(grid) && grid.length === CELLS && grid.every((c) => c === '' || Boolean(MODULES[c]));
}

export const rowOf = (i) => Math.floor(i / COLS);
export const colOf = (i) => i % COLS;

/** Can this module go in this cell? Doors only on the top row (the surface side). */
export function canPlace(moduleId, index) {
  const m = MODULES[moduleId];
  if (!m || index < 0 || index >= CELLS) return false;
  if (m.kind === 'door') return rowOf(index) === 0;
  return true;
}

export function countModules(grid) {
  const counts = {};
  (grid || []).forEach((c) => { if (c) counts[c] = (counts[c] || 0) + 1; });
  return counts;
}

export function designCost(design) {
  const hull = HULLS[design.hullId];
  let cost = EXCAVATION_COST + (hull ? hull.cost : 0);
  (design.grid || []).forEach((c) => { if (MODULES[c]) cost += MODULES[c].cost; });
  return cost;
}

/** Problems that stop a simulation starting, as plain sentences. */
export function validateDesign(design) {
  const problems = [];
  if (!HAZARDS[design.hazardId]) problems.push('Choose the hazard your bunker must survive.');
  if (!HULLS[design.hullId]) problems.push('Choose a hull.');
  const counts = countModules(design.grid);
  const beds = (counts.bunks || 0) * MODULES.bunks.sleeps;
  if (beds < CREW) problems.push(`Your crew of ${CREW} needs ${CREW} beds - you have ${beds}. Add a Bunk Room.`);
  const doors = (counts.marinedoor || 0) + (counts.blastdoor || 0);
  if (doors === 0) problems.push('Add an entrance door in the top row.');
  if (doors > 1) problems.push('Use only one entrance: every extra door is another weak point.');
  const cost = designCost(design);
  if (cost > BUDGET) problems.push(`You are $${(cost - BUDGET).toLocaleString()} over the $${BUDGET.toLocaleString()} budget.`);
  return problems;
}

/**
 * What the world outside is doing on a given day of a hazard.
 * temp °C, aqi (0-999), wind (structural load 0-100), flood (0-1 depth over
 * the bunker), sun (fraction of clear-sky solar).
 * All shapes are ASSUMPTIONS built to make each hazard's challenge distinct.
 */
export function outsideOn(hazardId, day) {
  const base = { temp: 31, aqi: 40, wind: 10, flood: 0, sun: 1, label: '' };
  switch (hazardId) {
    case 'heatwave': {
      const peak = day <= 60 ? 46 + 4 * Math.sin((day / 60) * Math.PI) : 46 - ((day - 60) / 30) * 8;
      return { ...base, temp: Math.round(peak * 10) / 10, aqi: 70, sun: 1, label: day <= 60 ? 'Extreme heat' : 'Heat easing' };
    }
    case 'hypercane': {
      if (day < 3) return { ...base, temp: 30, wind: 25, sun: 0.6, label: 'Storm approaching' };
      if (day <= 6) return { ...base, temp: 28, wind: day === 4 ? 100 : 80, flood: day >= 4 ? 0.7 : 0.2, sun: 0.1, aqi: 60, label: day === 4 ? 'Landfall - eye wall' : 'Hypercane' };
      if (day <= 12) return { ...base, temp: 29, wind: 20, flood: Math.max(0, 0.6 - (day - 6) * 0.1), sun: 0.5, label: 'Surge retreating' };
      return { ...base, temp: 31, wind: 10, sun: 0.75, label: 'Recovery' };
    }
    case 'wildfire': {
      if (day < 8) return { ...base, temp: 38, aqi: 180 + day * 40, sun: 0.7, wind: 30, label: 'Fire front approaching' };
      if (day <= 14) return { ...base, temp: 52, aqi: 999, sun: 0.1, wind: 45, label: 'Firestorm overhead' };
      if (day <= 40) return { ...base, temp: 36, aqi: Math.round(600 - (day - 14) * 18), sun: 0.25, wind: 15, label: 'Smoke and ash' };
      return { ...base, temp: 33, aqi: 90, sun: 0.8, label: 'Air clearing' };
    }
    case 'flood': {
      if (day < 2) return { ...base, temp: 29, sun: 0.4, wind: 20, label: 'Heavy rain' };
      if (day <= 21) return { ...base, temp: 28, flood: day <= 12 ? 1 : 1 - (day - 12) * 0.09, sun: 0.35, wind: 15, aqi: 60, label: day <= 12 ? 'Valley under water' : 'Water receding' };
      return { ...base, temp: 30, sun: 0.7, label: 'Mud and clean-up' };
    }
    default:
      return base;
  }
}

/**
 * Run the bunker for MISSION_DAYS. Returns one record per day (0 = sealing
 * the door), an event log and the outcome. Pure: same design, same result.
 */
export function simulate(design) {
  const hazard = HAZARDS[design.hazardId];
  const hull = HULLS[design.hullId];
  const counts = countModules(design.grid);
  const n = (id) => counts[id] || 0;

  const door = n('blastdoor') ? MODULES.blastdoor : n('marinedoor') ? MODULES.marinedoor : null;
  const doorSeal = door ? door.seal : 0;

  // Best air module wins; a closed-loop scrubber lets the bunker seal completely.
  const airModule = n('scrubber') ? MODULES.scrubber : n('nbc') ? MODULES.nbc : n('hepa') ? MODULES.hepa : null;

  let water = n('tank') * MODULES.tank.water;
  let food = n('food') * MODULES.food.food;
  const batteryCap = 10 + n('solar') * MODULES.solar.store; // ASSUMPTION: 10 kWh of house batteries
  let battery = batteryCap;
  let fuel = n('diesel') * MODULES.diesel.fuel;
  let integrity = 100;
  let inside = 0; // litres of flood water inside
  let solarAlive = n('solar') > 0;
  let heatStreak = 0;
  let airStreak = 0;
  let medicalSaves = n('med'); // each bay absorbs one extra bad day

  const days = [];
  const events = [];
  const log = (day, type, text) => events.push({ day, type, text });
  let failedOn = null;
  let failure = null;

  log(0, 'info', `Door sealed. ${CREW} crew inside, facing a ${hazard.name.toLowerCase()}.`);

  for (let day = 1; day <= MISSION_DAYS; day += 1) {
    const out = outsideOn(design.hazardId, day);
    const prev = day > 1 ? outsideOn(design.hazardId, day - 1) : null;
    if (out.label && (!prev || prev.label !== out.label)) log(day, 'hazard', `${out.label}.`);

    // ---- structure ---------------------------------------------------
    const load = out.wind * (1 - hull.insulation * 0.3); // deep vaults feel less of the surface
    const resist = Math.max(hull.strength, door ? Math.min(hull.strength, door.strength + 20) : 0);
    if (load > resist) {
      const dmg = Math.round((load - resist) * 1.5);
      integrity = Math.max(0, integrity - dmg);
      log(day, 'warn', `The hull takes a hit: integrity down ${dmg}% to ${integrity}%.`);
    }
    if (solarAlive && out.wind >= 80) {
      solarAlive = false;
      log(day, 'warn', 'Hurricane winds tear the solar panels off the surface. Solar power is gone.');
    }

    // ---- power -------------------------------------------------------
    const crewKwh = CREW * BASE_KWH_PER_PERSON_DAY;
    const outsideHot = out.temp > 30;
    const coolingDemand = outsideHot ? n('cooler') * MODULES.cooler.power : 0;
    const pumpDemand = out.flood > 0 || inside > 0 ? n('pump') * MODULES.pump.power : 0;
    const demand = crewKwh
      + n('watergen') * MODULES.watergen.power
      + (airModule ? airModule.power : 0)
      + coolingDemand + pumpDemand;

    let supply = n('geo') * MODULES.geo.output
      + (solarAlive ? n('solar') * MODULES.solar.solar * out.sun * (out.temp > 45 ? 0.85 : 1) : 0);
    // Diesel tops up only what is missing, so fuel lasts as long as possible.
    let gap = demand - supply - battery;
    if (gap > 0 && fuel > 0) {
      const burn = Math.min(gap, fuel, n('diesel') * MODULES.diesel.output);
      fuel -= burn; supply += burn;
      if (fuel <= 0) log(day, 'warn', 'The diesel generator runs out of fuel.');
    }
    const net = supply - demand;
    battery = Math.min(batteryCap, battery + net);
    let powered = 1;
    if (battery < 0) {
      powered = Math.max(0, (demand + battery) / demand);
      battery = 0;
    }
    if (powered < 1 && (!days.length || days[days.length - 1].powered >= 1)) {
      log(day, 'warn', `Power shortage: only ${Math.round(powered * 100)}% of the load can run.`);
    }

    // ---- water -------------------------------------------------------
    const intakeClean = airModule ? airModule.filter : 0.3;
    const smokeHit = out.aqi > 300 ? intakeClean : 1; // a dirty intake clogs the water maker
    const made = n('watergen') * MODULES.watergen.makes * powered * smokeHit;
    water = water + made - CREW * WATER_L_PER_PERSON_DAY;

    // ---- food --------------------------------------------------------
    food -= CREW;

    // ---- flooding ----------------------------------------------------
    const leak = out.flood * 4000 * (1 - hull.waterproof) * (1 - doorSeal * 0.8) * (integrity < 60 ? 2 : 1);
    const pumped = Math.min(inside + leak, n('pump') * MODULES.pump.pumps * powered);
    inside = Math.max(0, inside + leak - pumped);

    // ---- temperature -------------------------------------------------
    const passive = GROUND_TEMP_C + (out.temp - GROUND_TEMP_C) * (1 - hull.insulation) * 0.6 + CREW_HEAT_C;
    const cooling = n('geo') * MODULES.geo.cooling + (outsideHot ? n('cooler') * MODULES.cooler.cooling * powered : 0);
    const insideTemp = Math.round(Math.max(GROUND_TEMP_C - 2, passive - cooling) * 10) / 10;

    // ---- air -------------------------------------------------------
    const sealedLeak = airModule && airModule.sealed ? 0.02 : 1 - doorSeal * 0.6;
    const filter = airModule ? airModule.filter * powered : 0;
    const insideAqi = Math.round(Math.max(15, out.aqi * sealedLeak * (1 - filter) + (integrity < 50 ? out.aqi * 0.2 : 0)));

    // ---- crew danger streaks ---------------------------------------------
    heatStreak = insideTemp > HEAT_LIMIT_C ? heatStreak + 1 : 0;
    airStreak = insideAqi > AIR_LIMIT_AQI ? airStreak + 1 : 0;
    if (heatStreak === 1) log(day, 'warn', `It is ${insideTemp} °C inside - the crew are suffering heat stress.`);
    if (airStreak === 1) log(day, 'warn', `Smoke is getting in: inside air quality ${insideAqi} AQI.`);

    const record = {
      day, outside: out, water: Math.max(0, Math.round(water)), food: Math.max(0, food),
      battery: Math.round(battery), batteryCap, fuel: Math.round(fuel), powered: Math.round(powered * 100) / 100,
      insideTemp, insideAqi, integrity, floodInside: Math.round(inside), solarAlive
    };
    days.push(record);

    // ---- does the crew have to leave? --------------------------------
    let reason = null;
    if (water < 0) reason = { key: 'water', text: 'The water ran out.' };
    else if (food < 0) reason = { key: 'food', text: 'The food ran out.' };
    else if (inside > FLOOD_LIMIT_L) reason = { key: 'flood', text: 'The bunker flooded.' };
    else if (integrity <= 0) reason = { key: 'structure', text: 'The hull collapsed.' };
    else if (heatStreak >= HEAT_DAYS_TO_FAIL || airStreak >= AIR_DAYS_TO_FAIL) {
      if (medicalSaves > 0) {
        medicalSaves -= 1;
        log(day, 'info', 'The medical bay treats the crew and buys them another day.');
        heatStreak = Math.min(heatStreak, HEAT_DAYS_TO_FAIL - 1);
        airStreak = Math.min(airStreak, AIR_DAYS_TO_FAIL - 1);
      } else if (heatStreak >= HEAT_DAYS_TO_FAIL) {
        reason = { key: 'heat', text: `${HEAT_DAYS_TO_FAIL} days above ${HEAT_LIMIT_C} °C inside: the crew had to evacuate.` };
      } else {
        reason = { key: 'air', text: `${AIR_DAYS_TO_FAIL} days of unhealthy air inside: the crew had to evacuate.` };
      }
    }
    if (reason) {
      failedOn = day; failure = reason;
      log(day, 'fail', reason.text);
      break;
    }
    if (day === 30 || day === 60) log(day, 'ok', `Day ${day}: everyone is safe.`);
  }

  const survivedDays = failedOn ? failedOn - 1 : MISSION_DAYS;
  if (!failedOn) log(MISSION_DAYS, 'ok', `Day ${MISSION_DAYS}: the crew walks out safely. Mission complete!`);

  const cost = designCost(design);
  const last = days[days.length - 1] || {};
  const margins = {
    water: last.water || 0,
    food: last.food || 0,
    peakTemp: Math.max(...days.map((d) => d.insideTemp)),
    peakAqi: Math.max(...days.map((d) => d.insideAqi)),
    minIntegrity: Math.min(100, ...days.map((d) => d.integrity))
  };
  const score = scoreRun({ survivedDays, cost, margins, success: !failedOn });

  return { days, events, survivedDays, success: !failedOn, failure, cost, margins, score };
}

/** 60 for days survived, 20 for staying under budget, 20 for safety margins. */
export function scoreRun({ survivedDays, cost, margins, success }) {
  const daysPart = (survivedDays / MISSION_DAYS) * 60;
  const budgetPart = cost <= BUDGET ? 20 * (1 - Math.max(0, cost - 120000) / (BUDGET - 120000) * 0.5) : 0;
  let safety = 0;
  if (success) {
    if (margins.peakTemp <= 32) safety += 7; else if (margins.peakTemp <= HEAT_LIMIT_C) safety += 3;
    if (margins.peakAqi <= 100) safety += 7; else if (margins.peakAqi <= AIR_LIMIT_AQI) safety += 3;
    if (margins.minIntegrity >= 80) safety += 6; else if (margins.minIntegrity >= 50) safety += 3;
  }
  return Math.round(Math.min(100, daysPart + budgetPart + safety));
}

/** Concrete, model-based advice for the debrief. */
export function adviceFor(design, result) {
  const tips = [];
  const counts = countModules(design.grid);
  const key = result.failure?.key;
  if (key === 'water') tips.push('Each Water Tank lasts a crew of 4 about 33 days. Add tanks, or a Water Maker (it needs power and clean air).');
  if (key === 'food') tips.push(`A crew of ${CREW} eats ${CREW * MISSION_DAYS} person-days of food in ${MISSION_DAYS} days. Each Food Store holds 180.`);
  if (key === 'heat') tips.push('Heat is getting in. A deeper, better-insulated hull, a Cooling Unit or a Geothermal Unit would help - and cooling needs power.');
  if (key === 'air') tips.push('Smoke is getting in. Use an NBC Filter or an O₂ Scrubber, and a Blast Door seals better than a Marine Door.');
  if (key === 'flood') tips.push('Water is leaking in. Add a Sump Pump, a better-sealed door or a more waterproof hull.');
  if (key === 'structure') tips.push('The hull could not take the load. Concrete or a Deep Rock Vault is much stronger than steel.');
  if (result.days.some((d) => d.powered < 1)) {
    tips.push(counts.solar && !counts.geo && !counts.diesel
      ? 'You relied only on solar. Smoke, storms and night all cut it: add a second kind of power.'
      : 'You ran short of power. Add generation, or remove modules you do not need.');
  }
  if (result.success && result.cost > 200000) tips.push('You survived - can you do it for less? Look for modules that never made a difference.');
  if (result.success && !tips.length) tips.push('A strong design. Try the same bunker against a different hazard - does it still hold?');
  return tips;
}
