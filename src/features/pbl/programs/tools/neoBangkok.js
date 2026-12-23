/**
 * Hands-on gamified simulators for "Neo-Bangkok 2040: Future City Architects"
 * (neo-bangkok-2040-2026). Pure deterministic models, unit-tested cleanly.
 *
 * Designed for ages 12–16: short, punchy controls, instant feedback, zero walls
 * of text, 4 auto-earned badges, 5 XP levels, and a 3-round 2040 Boss Battle.
 */

import { SESSION_XP, int, num, bool, pick, round, makeEarnedBadges, sessionToolMap } from './kit.js';

export const PROGRAM_ID = 'neo-bangkok-2040-2026';
export { SESSION_XP };

export const LEVELS = [
  { level: 1, title: 'City Scout', minXp: 0 },
  { level: 2, title: 'District Mapper', minXp: 150 },
  { level: 3, title: 'Smart Grid Builder', minXp: 350 },
  { level: 4, title: 'Crisis Commander', minXp: 600 },
  { level: 5, title: 'Neo-Bangkok Architect', minXp: 900 }
];

export const BADGES = [
  {
    id: 'badge-nb-pulse',
    name: 'Grid Balancer',
    icon: '⚡',
    xpAward: 80,
    condition: 'Tune City Pulse to >=80 Livability, <=30°C district heat, and <=100% budget.',
    description: 'Balanced shade, solar roofs, sponge parks, and urban farms on one city block.'
  },
  {
    id: 'badge-nb-empathy',
    name: 'Voice of the Block',
    icon: '🤝',
    xpAward: 90,
    condition: 'Solve all 4 Citizen Dilemma cards keeping Trust >=70% and Budget <=100%.',
    description: 'Made tough urban trade-offs that kept real Bangkok residents heard and supported.'
  },
  {
    id: 'badge-nb-pod',
    name: '3D Pod Maker',
    icon: '🧊',
    xpAward: 90,
    condition: 'Pass all Smart Community Pod checks: flood stilts, cool roof, rain capture, solar canopy, ramp, and print-ready walls.',
    description: 'Specified a flood-safe, cool, accessible community pod ready for 3D TinkerStudio.'
  },
  {
    id: 'badge-nb-boss',
    name: '2040 Boss Survivor',
    icon: '🏆',
    xpAward: 100,
    condition: 'Beat all 3 Triple-Crisis Boss Rounds (Heat Dome, Monsoon Surge, Grid Blackout) with >=75% overall resilience.',
    description: 'Proven crisis strategist ready to pitch at the Neo-Bangkok City Council Expo.'
  }
];

/* ----------------------------------------------------- 1. City Pulse Lab */

export function cleanCityPulse(d) {
  return {
    shadeTreePct: int(d?.shadeTreePct, 0, 60) ?? 20,
    solarRoofPct: int(d?.solarRoofPct, 0, 80) ?? 25,
    spongeParkPct: int(d?.spongeParkPct, 0, 50) ?? 10,
    urbanFarmPct: int(d?.urbanFarmPct, 0, 40) ?? 10,
    nightCooling: bool(d?.nightCooling ?? false)
  };
}

export function evaluateCityPulse(state) {
  const s = cleanCityPulse(state);
  const rawTemp = 37.2 - s.shadeTreePct * 0.14 - s.spongeParkPct * 0.06 - s.urbanFarmPct * 0.05 - (s.nightCooling ? 2.4 : 0);
  const districtTempC = round(Math.max(24, rawTemp), 1);
  const floodSafetyPct = Math.min(100, Math.round(22 + s.spongeParkPct * 1.45 + s.shadeTreePct * 0.35 + s.urbanFarmPct * 0.35));
  const cleanPowerPct = Math.min(100, Math.round(15 + s.solarRoofPct * 1.05 + (s.nightCooling ? 4 : 0)));
  const budgetUsedPct = Math.round(
    s.shadeTreePct * 0.55 +
    s.solarRoofPct * 0.45 +
    s.spongeParkPct * 0.68 +
    s.urbanFarmPct * 0.5 +
    (s.nightCooling ? 10 : 0)
  );

  const heatScore = districtTempC <= 30 ? 100 : Math.max(0, Math.round(100 - (districtTempC - 30) * 14));
  const budgetPenalty = budgetUsedPct > 100 ? (budgetUsedPct - 100) * 2.2 : 0;
  const rawLivability = heatScore * 0.32 + floodSafetyPct * 0.3 + cleanPowerPct * 0.25 + s.urbanFarmPct * 0.45 - budgetPenalty;
  const livabilityScore = Math.max(5, Math.min(100, Math.round(rawLivability)));
  const meetsTarget = livabilityScore >= 80 && districtTempC <= 30 && budgetUsedPct <= 100;
  const tone = meetsTarget ? 'ok' : livabilityScore >= 60 && budgetUsedPct <= 105 ? 'warn' : 'bad';

  return {
    districtTempC,
    floodSafetyPct,
    cleanPowerPct,
    budgetUsedPct,
    livabilityScore,
    meetsTarget,
    tone
  };
}

/* ------------------------------------------------- 2. Citizen Dilemmas */

export const DILEMMA_CARDS = [
  {
    id: 'night-vendor',
    persona: 'Street Food Vendor',
    prompt: 'New shade park cuts 3 evening parking spots near her stall.',
    options: [
      { id: 'a', label: 'Ignore & remove spots', trust: -16, budget: 8, green: 12 },
      { id: 'b', label: 'Add shaded cart bay + lights', trust: 22, budget: 18, green: 18 },
      { id: 'c', label: 'Cancel the shade park', trust: 4, budget: 0, green: -12 }
    ]
  },
  {
    id: 'commuter-teen',
    persona: 'Teen Bike Commuter',
    prompt: 'Soi floods ankle-deep every monsoon right before morning bell.',
    options: [
      { id: 'a', label: 'Only build a concrete wall', trust: -4, budget: 24, green: -6 },
      { id: 'b', label: 'Raised bike deck + rain bioswale', trust: 24, budget: 22, green: 22 },
      { id: 'c', label: 'Tell students to walk earlier', trust: -18, budget: 0, green: 0 }
    ]
  },
  {
    id: 'elder-canal',
    persona: 'Canal-Side Elder',
    prompt: 'Afternoon room hits 39°C; AC bill drains her monthly budget.',
    options: [
      { id: 'a', label: 'Cool white roof + trellis shade', trust: 24, budget: 16, green: 20 },
      { id: 'b', label: 'Buy cheap fans only', trust: 4, budget: 10, green: -2 },
      { id: 'c', label: 'Do nothing this year', trust: -20, budget: 0, green: -5 }
    ]
  },
  {
    id: 'gamer-maker',
    persona: 'After-School Maker Club',
    prompt: 'Blackouts kill Wi-Fi & 3D printers during big storm weeks.',
    options: [
      { id: 'a', label: 'Shared solar microgrid + battery', trust: 22, budget: 26, green: 22 },
      { id: 'b', label: 'Diesel backup generator', trust: 2, budget: 20, green: -18 },
      { id: 'c', label: 'Close the club when it rains', trust: -16, budget: 0, green: 0 }
    ]
  }
];

const CHOICE_IDS = ['a', 'b', 'c'];

export function cleanCitizenDilemmas(d) {
  const choices = {};
  for (const card of DILEMMA_CARDS) {
    const val = d?.choices?.[card.id];
    choices[card.id] = CHOICE_IDS.includes(val) ? val : null;
  }
  return { choices };
}

export function evaluateCitizenDilemmas(state) {
  const s = cleanCitizenDilemmas(state);
  let trust = 20;
  let budgetUsedPct = 0;
  let greenImpact = 0;
  let answeredCount = 0;

  for (const card of DILEMMA_CARDS) {
    const picked = s.choices[card.id];
    if (!picked) continue;
    const opt = card.options.find((o) => o.id === picked);
    if (!opt) continue;
    answeredCount += 1;
    trust += opt.trust;
    budgetUsedPct += opt.budget;
    greenImpact += opt.green;
  }

  const trustScore = Math.max(0, Math.min(100, Math.round(trust)));
  const meetsTarget = answeredCount === DILEMMA_CARDS.length && trustScore >= 70 && budgetUsedPct <= 100;
  const tone = meetsTarget ? 'ok' : answeredCount > 0 && trustScore >= 50 ? 'warn' : 'bad';

  return {
    answeredCount,
    totalCards: DILEMMA_CARDS.length,
    trustScore,
    budgetUsedPct,
    greenImpact,
    meetsTarget,
    tone
  };
}

/* ----------------------------------------------------- 3. 3D Pod Builder */

export function cleanPodBuilder(d) {
  return {
    footprintMm: int(d?.footprintMm, 80, 200) ?? 150,
    stiltHeightMm: int(d?.stiltHeightMm, 15, 50) ?? 20,
    wallMm: num(d?.wallMm, 1.5, 4.0) ?? 2.0,
    coolRoof: bool(d?.coolRoof ?? true),
    rainCatcher: bool(d?.rainCatcher ?? false),
    solarCanopy: bool(d?.solarCanopy ?? false),
    wheelchairRamp: bool(d?.wheelchairRamp ?? false)
  };
}

export function evaluatePodBuilder(state) {
  const p = cleanPodBuilder(state);
  const checks = [
    { id: 'bed', label: 'Fits 180 mm modular print bed', pass: p.footprintMm <= 180, detail: `${p.footprintMm} mm` },
    { id: 'stilts', label: 'Flood stilts >= 25 mm clearance', pass: p.stiltHeightMm >= 25, detail: `${p.stiltHeightMm} mm` },
    { id: 'walls', label: 'Strong walls 2.2–3.5 mm', pass: p.wallMm >= 2.2 && p.wallMm <= 3.5, detail: `${p.wallMm} mm` },
    { id: 'cool', label: 'Reflective cool roof coating', pass: p.coolRoof, detail: p.coolRoof ? 'On' : 'Off' },
    { id: 'rain', label: 'Rainwater cistern capture', pass: p.rainCatcher, detail: p.rainCatcher ? 'On' : 'Off' },
    { id: 'solar', label: 'Solar shade canopy integrated', pass: p.solarCanopy, detail: p.solarCanopy ? 'On' : 'Off' },
    { id: 'ramp', label: 'Accessible step-free ramp', pass: p.wheelchairRamp, detail: p.wheelchairRamp ? 'On' : 'Off' }
  ];
  const passedCount = checks.filter((c) => c.pass).length;
  const readyFor3d = passedCount === checks.length;
  const scorePct = Math.round((passedCount / checks.length) * 100);
  return {
    checks,
    passedCount,
    totalChecks: checks.length,
    scorePct,
    readyFor3d,
    tone: readyFor3d ? 'ok' : passedCount >= 4 ? 'warn' : 'bad'
  };
}

/* --------------------------------------------- 4. 2040 Boss Gauntlet */

const DEFENSE_MODES = ['low', 'balanced', 'smart'];

const HEAT_BONUS = { low: 20, balanced: 46, smart: 72 };
const FLOOD_BONUS = { low: 18, balanced: 42, smart: 64 };
const GRID_BONUS = { low: 16, balanced: 40, smart: 62 };

export function cleanBossGauntlet(d) {
  return {
    heatDefense: pick(d?.heatDefense, DEFENSE_MODES, 'low'),
    floodDefense: pick(d?.floodDefense, DEFENSE_MODES, 'low'),
    gridDefense: pick(d?.gridDefense, DEFENSE_MODES, 'low'),
    backupBatteryPct: int(d?.backupBatteryPct, 0, 100) ?? 30,
    emergencySpongePct: int(d?.emergencySpongePct, 0, 100) ?? 25
  };
}

export function evaluateBossGauntlet(state) {
  const b = cleanBossGauntlet(state);
  const heatScore = Math.min(100, Math.round(HEAT_BONUS[b.heatDefense] + b.backupBatteryPct * 0.22 + b.emergencySpongePct * 0.14));
  const floodScore = Math.min(100, Math.round(FLOOD_BONUS[b.floodDefense] + b.emergencySpongePct * 0.42));
  const gridScore = Math.min(100, Math.round(GRID_BONUS[b.gridDefense] + b.backupBatteryPct * 0.45));

  const rounds = [
    { id: 'heat', name: 'Boss 1 · 44°C Heat Dome', score: heatScore, won: heatScore >= 75 },
    { id: 'flood', name: 'Boss 2 · Monsoon Surge', score: floodScore, won: floodScore >= 75 },
    { id: 'grid', name: 'Boss 3 · 6-Hour Blackout', score: gridScore, won: gridScore >= 75 }
  ];
  const roundsWon = rounds.filter((r) => r.won).length;
  const overallResilience = Math.round((heatScore + floodScore + gridScore) / 3);
  const meetsTarget = roundsWon === 3 && overallResilience >= 75;
  const tone = meetsTarget ? 'ok' : roundsWon >= 1 ? 'warn' : 'bad';

  return {
    heatScore,
    floodScore,
    gridScore,
    rounds,
    roundsWon,
    overallResilience,
    meetsTarget,
    tone
  };
}

/* ----------------------------------------------------- Toolkit Registration */

export const TOOLS = [
  {
    id: 'city-pulse',
    emoji: '⚡',
    title: 'City Pulse Sandbox',
    blurb: 'Balance shade trees, solar roofs, sponge parks & urban farms to beat heat without breaking the budget.',
    sessions: [1, 2, 5, 6]
  },
  {
    id: 'citizen-dilemma',
    emoji: '🤝',
    title: 'Citizen Dilemma Cards',
    blurb: 'Solve 4 fast Bangkok resident trade-offs to keep Trust >=70% on a tight block budget.',
    sessions: [3, 4]
  },
  {
    id: 'pod-builder',
    emoji: '🧊',
    title: 'Smart Pod 3D Spec Builder',
    blurb: 'Configure flood stilts, cool roof, rain tank & solar canopy — then launch straight into 3D TinkerStudio.',
    sessions: [7, 8, 9, 10]
  },
  {
    id: 'boss-gauntlet',
    emoji: '🏆',
    title: '2040 Triple-Crisis Boss Battle',
    blurb: 'Survive a 44°C Heat Dome, Monsoon Surge & 6-Hour Blackout to unlock your final Expo proof.',
    sessions: [11, 12, 13, 14]
  }
];

export const PHASE_TOOLS = {
  explore: ['city-pulse'],
  empathise: ['citizen-dilemma', 'city-pulse'],
  define: ['city-pulse', 'citizen-dilemma'],
  ideate: ['pod-builder', 'city-pulse'],
  prototype: ['pod-builder'],
  test: ['boss-gauntlet', 'city-pulse'],
  showcase: ['boss-gauntlet', 'pod-builder'],
  share: ['boss-gauntlet', 'pod-builder']
};

export const SESSION_TOOLS = sessionToolMap(TOOLS);

const BADGE_CHECKS = {
  'badge-nb-pulse': (tools) => Boolean(tools?.['city-pulse'] && evaluateCityPulse(tools['city-pulse']).meetsTarget),
  'badge-nb-empathy': (tools) => Boolean(tools?.['citizen-dilemma'] && evaluateCitizenDilemmas(tools['citizen-dilemma']).meetsTarget),
  'badge-nb-pod': (tools) => Boolean(tools?.['pod-builder'] && evaluatePodBuilder(tools['pod-builder']).readyFor3d),
  'badge-nb-boss': (tools) => Boolean(tools?.['boss-gauntlet'] && evaluateBossGauntlet(tools['boss-gauntlet']).meetsTarget)
};

export const autoBadge = (badgeId) => Boolean(BADGE_CHECKS[badgeId]);
export const earnedBadges = makeEarnedBadges(BADGES, BADGE_CHECKS);
