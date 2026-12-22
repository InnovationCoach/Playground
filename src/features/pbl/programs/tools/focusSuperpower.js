/**
 * Hands-on interactive tools for "Level Up Your Brain: Focus, Dyslexia & Gaming Superpower"
 * (level-up-your-brain-2026). Pure deterministic models, unit-tested cleanly.
 *
 * Designed for 2e (Twice-Exceptional) learners exploring ADHD executive function,
 * Dyslexia visual/multi-sensory processing, and Gaming/Dopamine balance with zero shame.
 */

import { SESSION_XP, int, num, bool, pick, round, makeEarnedBadges, sessionToolMap } from './kit.js';

export const PROGRAM_ID = 'level-up-your-brain-2026';
export { SESSION_XP };

export const LEVELS = [
  { level: 1, title: 'Focus Explorer', minXp: 0 },
  { level: 2, title: 'Focus Strategist', minXp: 150 },
  { level: 3, title: 'Sensory Architect', minXp: 350 },
  { level: 4, title: 'Flow Engineer', minXp: 600 },
  { level: 5, title: '2e Superpower Leader', minXp: 900 }
];

export const BADGES = [
  {
    id: 'badge-brain-dopamine',
    name: 'Dopamine Hacker',
    icon: '🧠',
    xpAward: 80,
    condition: 'Tune sleep, gaming boundaries, and 10-min starter sprints to reach >=75 Focus Energy with Low Crash Risk.',
    description: 'Modelled dopamine reward loops and built a sustainable daily focus rhythm.'
  },
  {
    id: 'badge-brain-sensory',
    name: 'Sensory Designer',
    icon: '👓',
    xpAward: 90,
    condition: 'Configure dyslexia-friendly spacing, warm tint, and chunked reading to reach >=85 Reading Comfort.',
    description: 'Engineered a personalized low-glare, multi-sensory reading environment.'
  },
  {
    id: 'badge-brain-gadget',
    name: 'Flow Maker',
    icon: '🛠️',
    xpAward: 90,
    condition: 'Design a print-ready 3D Focus Totem (ergonomic size, tactile cue, zero-screen distraction).',
    description: 'Specified a tactile desk focus tool ready for 3D TinkerStudio & Micro:bit.'
  },
  {
    id: 'badge-brain-flow',
    name: 'Flow Scientist',
    icon: '🏆',
    xpAward: 100,
    condition: 'Build a balanced weekly budget reclaiming >=5 creative hours/week while keeping >=8h sleep/night.',
    description: 'Used ratios, percentages, and 5-day data to prove real executive-function growth.'
  }
];

/* ----------------------------------------------------- 1. Dopamine Loop Lab */

export function cleanDopamineLab(d) {
  return {
    sleepHours: num(d?.sleepHours, 5, 10) ?? 7.5,
    scrollMinutes: int(d?.scrollMinutes, 0, 240) ?? 90,
    gamingMinutes: int(d?.gamingMinutes, 0, 300) ?? 120,
    sprintMinutes: int(d?.sprintMinutes, 5, 45) ?? 10,
    lootBoxTriggers: bool(d?.lootBoxTriggers ?? true),
    windDownBreak: bool(d?.windDownBreak ?? false)
  };
}

export function evaluateDopamineLab(state) {
  const s = cleanDopamineLab(state);
  let focusEnergy = 50;
  focusEnergy += (s.sleepHours - 7) * 14;
  focusEnergy -= Math.round(s.scrollMinutes * 0.18);
  focusEnergy -= Math.max(0, s.gamingMinutes - 90) * 0.16;
  if (s.sprintMinutes >= 5 && s.sprintMinutes <= 15) focusEnergy += 12;
  else if (s.sprintMinutes > 30) focusEnergy -= 8; // ADHD initiation wall
  if (s.lootBoxTriggers) focusEnergy -= 14;
  if (s.windDownBreak) focusEnergy += 10;

  focusEnergy = Math.max(5, Math.min(100, Math.round(focusEnergy)));
  const crashRisk = s.lootBoxTriggers || s.scrollMinutes > 90 || s.sleepHours < 7
    ? 'High'
    : s.gamingMinutes > 150 || !s.windDownBreak
      ? 'Medium'
      : 'Low';
  const meetsTarget = focusEnergy >= 75 && crashRisk === 'Low';
  const stateTone = meetsTarget ? 'ok' : focusEnergy >= 55 ? 'warn' : 'bad';

  return {
    focusEnergy,
    crashRisk,
    meetsTarget,
    stateTone
  };
}

/* ---------------------------------------------- 2. Dyslexia & Sensory Tuner */

const TINTS = ['bright_white', 'warm_cream', 'soft_sage', 'calm_slate'];

export function cleanSensoryLab(d) {
  return {
    letterSpacingEm: num(d?.letterSpacingEm, 0, 0.14) ?? 0.02,
    lineHeight: num(d?.lineHeight, 1.2, 2.2) ?? 1.4,
    chunkChars: int(d?.chunkChars, 35, 95) ?? 78,
    tint: pick(d?.tint, TINTS, 'bright_white'),
    audioAssist: bool(d?.audioAssist ?? false)
  };
}

export function evaluateSensoryLab(state) {
  const x = cleanSensoryLab(state);
  let comfort = 35;
  if (x.letterSpacingEm >= 0.04 && x.letterSpacingEm <= 0.12) comfort += 18;
  if (x.lineHeight >= 1.55 && x.lineHeight <= 2.0) comfort += 18;
  if (x.chunkChars <= 62) comfort += 15;
  if (x.tint !== 'bright_white') comfort += 10;
  if (x.audioAssist) comfort += 10;

  comfort = Math.max(10, Math.min(100, Math.round(comfort)));
  const crowdingLevel = x.chunkChars > 70 || x.lineHeight < 1.45 ? 'High glare / crowding' : 'Calm & scannable';
  const meetsComfortTarget = comfort >= 85;
  return {
    comfort,
    crowdingLevel,
    meetsComfortTarget,
    tone: meetsComfortTarget ? 'ok' : comfort >= 65 ? 'warn' : 'bad'
  };
}

/* ---------------------------------------------- 3. 3D Focus Totem Spec Lab */

export function cleanGadgetSpec(d) {
  return {
    baseMm: int(d?.baseMm, 40, 140) ?? 75,
    heightMm: int(d?.heightMm, 30, 150) ?? 65,
    tactileGrip: bool(d?.tactileGrip ?? true),
    visualTimerSlot: bool(d?.visualTimerSlot ?? true),
    zeroPhoneScreen: bool(d?.zeroPhoneScreen ?? true),
    microbitDock: bool(d?.microbitDock ?? false)
  };
}

export function evaluateGadgetSpec(state) {
  const g = cleanGadgetSpec(state);
  const fitsPalmAndDesk = g.baseMm >= 55 && g.baseMm <= 110 && g.heightMm >= 40 && g.heightMm <= 120;
  const calmScore = (g.tactileGrip ? 25 : 0) + (g.visualTimerSlot ? 25 : 0) + (g.zeroPhoneScreen ? 30 : 0) + (g.microbitDock ? 20 : 0);
  const estGrams = Math.round((g.baseMm * g.baseMm * g.heightMm) / 9000);
  const readyFor3d = fitsPalmAndDesk && g.tactileGrip && g.zeroPhoneScreen && calmScore >= 80;
  return {
    fitsPalmAndDesk,
    calmScore,
    estGrams,
    readyFor3d
  };
}

/* ------------------------------------- 4. Weekly Focus Budget & Flow Model */

export function cleanFlowTracker(d) {
  return {
    sleepHoursNight: num(d?.sleepHoursNight, 5, 10) ?? 8,
    gamingHoursWeek: num(d?.gamingHoursWeek, 0, 45) ?? 21,
    targetGamingHoursWeek: num(d?.targetGamingHoursWeek, 0, 35) ?? 10,
    sprintsPerWeek: int(d?.sprintsPerWeek, 0, 30) ?? 8,
    avgFocusMinPerSprint: int(d?.avgFocusMinPerSprint, 5, 45) ?? 15
  };
}

export function evaluateFlowTracker(state) {
  const f = cleanFlowTracker(state);
  const reclaimedHoursWeek = round(Math.max(0, f.gamingHoursWeek - f.targetGamingHoursWeek), 1);
  const reclaimedHoursYear = Math.round(reclaimedHoursWeek * 52);
  const gamingCutPct = f.gamingHoursWeek > 0
    ? Math.round(((f.gamingHoursWeek - f.targetGamingHoursWeek) / f.gamingHoursWeek) * 100)
    : 0;
  const weeklyFlowHours = round((f.sprintsPerWeek * f.avgFocusMinPerSprint) / 60, 1);
  const meetsBalanceTarget = f.sleepHoursNight >= 8 && reclaimedHoursWeek >= 5 && weeklyFlowHours >= 2;
  return {
    reclaimedHoursWeek,
    reclaimedHoursYear,
    gamingCutPct,
    weeklyFlowHours,
    meetsBalanceTarget
  };
}

/* ------------------------------------------------------- Toolkit Registry */

export const TOOLS = [
  {
    id: 'dopamine-lab',
    emoji: '🧠',
    title: 'Dopamine Loop & Gaming Balance Simulator',
    blurb: 'Test how sleep, loot-box triggers, and 10-minute starter sprints change your Focus Energy and burnout risk.',
    sessions: [1]
  },
  {
    id: 'sensory-lab',
    emoji: '👓',
    title: 'Dyslexia & Sensory Reading Tuner',
    blurb: 'Tune letter spacing, line height, warm paper tints, and audio read-aloud to build your calmest reading setup.',
    sessions: [2]
  },
  {
    id: 'flow-tracker',
    emoji: '⏱️',
    title: 'Focus Budget & 5-Day Flow Calculator',
    blurb: 'Use ratios and percentages to see how many hours/year you reclaim when you trade autopilot scrolling for flow.',
    sessions: [3, 6, 7]
  },
  {
    id: 'gadget-spec',
    emoji: '🛠️',
    title: '3D Focus Totem & Micro:bit Break-Timer Builder',
    blurb: 'Design an ergonomic desk Focus Totem with zero screen distraction, then build it in 3D TinkerStudio.',
    sessions: [4, 5]
  }
];

export const PHASE_TOOLS = {
  explore: ['dopamine-lab'],
  empathise: ['sensory-lab'],
  define: ['flow-tracker', 'dopamine-lab'],
  ideate: ['gadget-spec'],
  prototype: ['gadget-spec', 'dopamine-lab'],
  test: ['flow-tracker', 'sensory-lab'],
  showcase: ['flow-tracker'],
  share: ['flow-tracker']
};

export const SESSION_TOOLS = sessionToolMap(TOOLS);

const BADGE_CHECKS = {
  'badge-brain-dopamine': (tools) => Boolean(tools?.['dopamine-lab'] && evaluateDopamineLab(tools['dopamine-lab']).meetsTarget),
  'badge-brain-sensory': (tools) => Boolean(tools?.['sensory-lab'] && evaluateSensoryLab(tools['sensory-lab']).meetsComfortTarget),
  'badge-brain-gadget': (tools) => Boolean(tools?.['gadget-spec'] && evaluateGadgetSpec(tools['gadget-spec']).readyFor3d),
  'badge-brain-flow': (tools) => Boolean(tools?.['flow-tracker'] && evaluateFlowTracker(tools['flow-tracker']).meetsBalanceTarget)
};

export const autoBadge = (badgeId) => Boolean(BADGE_CHECKS[badgeId]);
export const earnedBadges = makeEarnedBadges(BADGES, BADGE_CHECKS);
