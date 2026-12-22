/**
 * Hands-on interactive tools for "EcoCool: Smart Urban Heat & Community Garden Monitor"
 * (ecocool-smart-garden-2026). Pure deterministic models, unit-tested cleanly.
 *
 * Aligns with the program's 4 verified measurable impact targets in prototypes/DonPBL/programData.ts:
 *  - Irrigation Water Conservation: >= 40% reduction vs baseline overhead hose
 *  - Micro-Climate Thermal Shielding: root zone <= 28°C at 38°C+ ambient
 *  - Vegetable Seedling Vigor Score: >= 4.0 / 5.0
 *  - Community Volunteer Tending Time: <= 10 min/day (from 45 min/day baseline)
 */

import { SESSION_XP, int, num, bool, pick, round, makeEarnedBadges, sessionToolMap } from './kit.js';

export const PROGRAM_ID = 'ecocool-smart-garden-2026';
export { SESSION_XP };

export const LEVELS = [
  { level: 1, title: 'Microclimate Scout', minXp: 0 },
  { level: 2, title: 'Sensor Calibrator', minXp: 150 },
  { level: 3, title: 'Cooling Architect', minXp: 350 },
  { level: 4, title: 'Garden Systems Engineer', minXp: 600 },
  { level: 5, title: 'Bangkok Resilience Leader', minXp: 900 }
];

export const BADGES = [
  {
    id: 'badge-ecocool-heat-delta',
    name: 'Heat Island Detective',
    icon: '🌡️',
    xpAward: 80,
    condition: 'Find a shading + surface setup that keeps root-zone soil at or below 28°C during a 38°C Bangkok afternoon.',
    description: 'Analysed urban heat deltas and verified passive thermal shielding.'
  },
  {
    id: 'badge-ecocool-hysteresis',
    name: 'Smart Drip Engineer',
    icon: '💧',
    xpAward: 90,
    condition: 'Tune capacitive moisture hysteresis to save at least 40% water while preventing pump chatter.',
    description: 'Designed a calibrated soil-moisture control loop with hysteresis.'
  },
  {
    id: 'badge-ecocool-enclosure',
    name: 'Weatherproof Maker',
    icon: '🧊',
    xpAward: 90,
    condition: 'Pass all IP54 enclosure and Bambu 3D print checks for your outdoor sensor box.',
    description: 'Engineered a safe, print-ready outdoor electronics housing.'
  },
  {
    id: 'badge-ecocool-impact',
    name: 'Community Water Guardian',
    icon: '🌱',
    xpAward: 100,
    condition: 'Model a 14-day community garden plan meeting >=40% water savings and <=10 min/day tending time.',
    description: 'Quantified real environmental and human community impact.'
  }
];

/* ---------------------------------------------------------- 1. Heat Mapper */

const SURFACE_GAIN_C = {
  asphalt: 14,
  concrete: 9,
  bare_soil: 5,
  mulched_soil: 1.5
};

const SHADE_REDUCTION_C = {
  none: 0,
  cotton_30: 4.5,
  shade_mesh_50: 7.0,
  mylar_canopy: 10.5
};

export function cleanHeatLab(d) {
  return {
    ambientC: int(d?.ambientC, 28, 44) ?? 38,
    surface: pick(d?.surface, Object.keys(SURFACE_GAIN_C), 'bare_soil'),
    shade: pick(d?.shade, Object.keys(SHADE_REDUCTION_C), 'none'),
    canopyTiltDeg: int(d?.canopyTiltDeg, 0, 45) ?? 15,
    evapCooling: bool(d?.evapCooling)
  };
}

export function evaluateHeatLab(state) {
  const s = cleanHeatLab(state);
  const surfacePeakC = round(s.ambientC + SURFACE_GAIN_C[s.surface], 1);
  const tiltBonus = s.shade === 'none' ? 0 : (s.canopyTiltDeg >= 10 && s.canopyTiltDeg <= 30 ? 1.2 : 0.4);
  const evapBonus = s.evapCooling ? 1.5 : 0;
  const coolingDeltaC = round(SHADE_REDUCTION_C[s.shade] + tiltBonus + evapBonus, 1);
  const rootZoneC = round(Math.max(20, surfacePeakC - coolingDeltaC - 4.5), 1);
  const meetsTarget = rootZoneC <= 28.0 && s.ambientC >= 38;
  const stressLevel = rootZoneC <= 28 ? 'ok' : rootZoneC <= 32 ? 'warn' : 'bad';
  return {
    surfacePeakC,
    coolingDeltaC,
    rootZoneC,
    meetsTarget,
    stressLevel
  };
}

/* --------------------------------------------------- 2. Moisture Calibrator */

export function cleanMoistureLab(d) {
  return {
    dryAdc: int(d?.dryAdc, 500, 1023) ?? 820,
    wetAdc: int(d?.wetAdc, 150, 600) ?? 340,
    pumpOnPct: int(d?.pumpOnPct, 15, 65) ?? 35,
    pumpOffPct: int(d?.pumpOffPct, 25, 85) ?? 55,
    waterAfter1700: bool(d?.waterAfter1700 ?? true),
    dripTargetRoot: bool(d?.dripTargetRoot ?? true)
  };
}

export function evaluateMoistureLab(state) {
  const m = cleanMoistureLab(state);
  const span = Math.max(50, m.dryAdc - m.wetAdc);
  const hysteresisBand = m.pumpOffPct - m.pumpOnPct;
  const chatterSafe = hysteresisBand >= 10 && hysteresisBand <= 30;
  const adcAtPumpOn = Math.round(m.dryAdc - (m.pumpOnPct / 100) * span);
  const adcAtPumpOff = Math.round(m.dryAdc - (m.pumpOffPct / 100) * span);

  // Baseline overhead midday hose = 100% water; calculate realistic modeled reduction
  let savingsPct = 12;
  if (m.dripTargetRoot) savingsPct += 24;
  if (m.waterAfter1700) savingsPct += 14;
  if (chatterSafe) savingsPct += 6;
  if (m.pumpOffPct > 70) savingsPct -= 12; // overwatering penalty
  savingsPct = Math.max(0, Math.min(68, savingsPct));

  const meetsWaterTarget = savingsPct >= 40 && chatterSafe;
  return {
    span,
    hysteresisBand,
    chatterSafe,
    adcAtPumpOn,
    adcAtPumpOff,
    savingsPct,
    meetsWaterTarget
  };
}

/* --------------------------------------------------- 3. IP54 Enclosure Spec */

export function cleanEnclosureSpec(d) {
  return {
    lengthMm: int(d?.lengthMm, 60, 220) ?? 110,
    widthMm: int(d?.widthMm, 50, 220) ?? 85,
    heightMm: int(d?.heightMm, 30, 180) ?? 55,
    wallMm: num(d?.wallMm, 1.2, 5.0) ?? 2.6,
    dripLip: bool(d?.dripLip),
    waterIsolation: bool(d?.waterIsolation),
    ventHood: bool(d?.ventHood)
  };
}

export function evaluateEnclosureSpec(state) {
  const e = cleanEnclosureSpec(state);
  const fitsBambuBed = e.lengthMm <= 220 && e.widthMm <= 220 && e.heightMm <= 180;
  const wallOk = e.wallMm >= 2.2 && e.wallMm <= 3.5;
  const fitsMicrobit = e.lengthMm >= 80 && e.widthMm >= 65 && e.heightMm >= 40;
  const safetyPass = e.dripLip && e.waterIsolation;
  const readyForPrint = fitsBambuBed && wallOk && fitsMicrobit && safetyPass;
  const outerVolCm3 = (e.lengthMm * e.widthMm * e.heightMm) / 1000;
  const estPlaGrams = Math.round(outerVolCm3 * 0.22 * (e.wallMm / 2.5));
  return {
    fitsBambuBed,
    wallOk,
    fitsMicrobit,
    safetyPass,
    readyForPrint,
    estPlaGrams
  };
}

/* -------------------------------------------------- 4. Impact & Budget Lab */

export function cleanImpactLab(d) {
  return {
    gardenBeds: int(d?.gardenBeds, 1, 20) ?? 4,
    baselineLitersPerBedDay: num(d?.baselineLitersPerBedDay, 2, 30) ?? 12,
    ecoSavingsPct: int(d?.ecoSavingsPct, 10, 70) ?? 45,
    manualMinPerDay: int(d?.manualMinPerDay, 15, 90) ?? 45,
    automatedCheckMinPerDay: int(d?.automatedCheckMinPerDay, 3, 30) ?? 8,
    unitCostThb: int(d?.unitCostThb, 250, 3500) ?? 890
  };
}

export function evaluateImpactLab(state) {
  const x = cleanImpactLab(state);
  const baseline14dLiters = round(x.gardenBeds * x.baselineLitersPerBedDay * 14, 1);
  const saved14dLiters = round(baseline14dLiters * (x.ecoSavingsPct / 100), 1);
  const eco14dLiters = round(baseline14dLiters - saved14dLiters, 1);
  const volunteerHoursSaved14d = round(((x.manualMinPerDay - x.automatedCheckMinPerDay) * 14) / 60, 1);
  const totalBudgetThb = x.gardenBeds * x.unitCostThb;
  const meetsAllTargets = x.ecoSavingsPct >= 40 && x.automatedCheckMinPerDay <= 10;
  return {
    baseline14dLiters,
    saved14dLiters,
    eco14dLiters,
    volunteerHoursSaved14d,
    totalBudgetThb,
    meetsAllTargets
  };
}

/* ------------------------------------------------------- Toolkit Registry */

export const TOOLS = [
  {
    id: 'heat-mapper',
    emoji: '🌡️',
    title: 'Bangkok Urban Heat & Shading Simulator',
    blurb: 'Test asphalt, concrete, and shaded garden soil to find how to keep roots at or below 28°C during a 38°C heatwave.',
    sessions: [1]
  },
  {
    id: 'moisture-calibrator',
    emoji: '💧',
    title: 'Soil Moisture & Hysteresis Loop Lab',
    blurb: 'Calibrate analog sensor dry/wet values and tune pump hysteresis to save >=40% water without relay chatter.',
    sessions: [2, 3, 4, 10, 11]
  },
  {
    id: 'enclosure-spec',
    emoji: '🧊',
    title: 'IP54 Sensor Housing & Canopy Spec Builder',
    blurb: 'Verify Bambu 3D printer dimensions, wall thickness, and water-electronics separation, then launch straight into 3D TinkerStudio.',
    sessions: [5, 6, 7, 12, 13, 14, 15, 16, 17]
  },
  {
    id: 'impact-budget',
    emoji: '🌱',
    title: '14-Day Water Conservation & Community Impact Model',
    blurb: 'Use ratios, percentages, and Bangkok THB component budgeting to prove your prototype impact for the Showcase Expo.',
    sessions: [8, 9, 18, 19, 20, 21, 22, 23, 24]
  }
];

export const PHASE_TOOLS = {
  explore: ['heat-mapper', 'moisture-calibrator'],
  empathise: ['heat-mapper', 'impact-budget'],
  define: ['moisture-calibrator', 'enclosure-spec'],
  ideate: ['enclosure-spec', 'heat-mapper'],
  prototype: ['enclosure-spec', 'moisture-calibrator'],
  test: ['moisture-calibrator', 'impact-budget'],
  showcase: ['impact-budget', 'heat-mapper'],
  share: ['impact-budget', 'heat-mapper']
};

export const SESSION_TOOLS = sessionToolMap(TOOLS);

const BADGE_CHECKS = {
  'badge-ecocool-heat-delta': (tools) => Boolean(tools?.['heat-mapper'] && evaluateHeatLab(tools['heat-mapper']).meetsTarget),
  'badge-ecocool-hysteresis': (tools) => Boolean(tools?.['moisture-calibrator'] && evaluateMoistureLab(tools['moisture-calibrator']).meetsWaterTarget),
  'badge-ecocool-enclosure': (tools) => Boolean(tools?.['enclosure-spec'] && evaluateEnclosureSpec(tools['enclosure-spec']).readyForPrint),
  'badge-ecocool-impact': (tools) => Boolean(tools?.['impact-budget'] && evaluateImpactLab(tools['impact-budget']).meetsAllTargets)
};

export const autoBadge = (badgeId) => Boolean(BADGE_CHECKS[badgeId]);
export const earnedBadges = makeEarnedBadges(BADGES, BADGE_CHECKS);
