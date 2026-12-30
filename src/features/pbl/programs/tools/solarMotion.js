/**
 * Pure deterministic calculation, validation, badge, and dossier engine
 * for "SOLAR MOTION: Design, Build and Race a Solar Car".
 *
 * Reuses existing physics constants and functions from
 * `src/features/activities/solarCar/solarCarModel.js` so numbers never drift.
 *
 * Strict guarantees:
 * - Zero DOM, React, or network calls.
 * - Zero NaN/Infinity outputs on zero, negative, missing, or invalid inputs.
 * - Measured and Simulated (Model) records are strictly separated.
 * - Simulated records NEVER unlock physical investigation or testing badges.
 * - Coach approval gates (Stage 4 Design, Stage 6 Safety) enforce `isCoach === true`.
 */

import {
  analysePanel,
  analyseDrivetrain,
  resistanceAt,
  SUN_CONDITIONS,
  SURFACES,
  DRIVE_TYPES,
  G,
  AIR_DENSITY,
  FILL_FACTOR
} from '../../../activities/solarCar/solarCarModel.js';
import {
  SOLAR_MOTION_PROGRAM_ID,
  SOLAR_MOTION_TEAM_ROLES,
  SOLAR_MOTION_APPROVAL_GATES
} from '../solarMotionProgram.js';
import { buildSolarMotionAssistanceSummary } from '../../../../../shared/solarMotionAiModes.js';
import {
  SESSION_XP,
  text,
  int,
  num,
  pick,
  bool,
  round,
  normalizeBadges,
  makeEarnedBadges,
  sessionToolMap
} from './kit.js';

export const PROGRAM_ID = SOLAR_MOTION_PROGRAM_ID;
export { SESSION_XP, SUN_CONDITIONS, SURFACES, DRIVE_TYPES, G, AIR_DENSITY, FILL_FACTOR };

export const DATA_SOURCES = ['measured', 'simulated'];
export const PATHWAYS = ['foundation', 'advanced'];

export const BADGES = normalizeBadges([
  {
    id: 'badge-sm-solar-investigator',
    name: 'Solar Investigator',
    icon: '☀️',
    xpAward: 200,
    condition: 'Log ≥ 3 measured solar trials across ≥ 2 angles or shading levels and explain your panel choice.'
  },
  {
    id: 'badge-sm-math-modeller',
    name: 'Maths Modeller',
    icon: '📐',
    xpAward: 200,
    condition: 'Run a valid Drivetrain Calculator comparison and explain why real speed differs from ideal speed.'
  },
  {
    id: 'badge-sm-technical-designer',
    name: 'Technical Designer',
    icon: '📏',
    xpAward: 250,
    condition: 'Coach-verified: Orthographic drawings with mm dimensions/tolerances, 3D assembly, THB BOM, and Stage 4 approval.'
  },
  {
    id: 'badge-sm-mechanical-builder',
    name: 'Mechanical Builder',
    icon: '🔧',
    xpAward: 250,
    condition: 'Coach-verified: Aligned, stiff, maintainable build matching approved drawings or logged deviations.'
  },
  {
    id: 'badge-sm-safety-inspector',
    name: 'Safety Inspector',
    icon: '🛡️',
    xpAward: 200,
    condition: 'Coach-verified: Passed Stage 6 Full Scrutineering before energized or driver testing.'
  },
  {
    id: 'badge-sm-test-engineer',
    name: 'Test Engineer',
    icon: '📊',
    xpAward: 300,
    condition: 'Log ≥ 3 measured baseline runs AND ≥ 3 measured improved runs (one variable changed) with a trade-off explanation.'
  },
  {
    id: 'badge-sm-race-defender',
    name: 'Evidence Defender',
    icon: '🏆',
    xpAward: 300,
    condition: 'Coach-verified: Completed Stage 8 reliability heats, portfolio dossier, and individual oral defence.'
  }
]);

export const LEVELS = [
  { level: 1, title: 'Solar Explorer', minXp: 0 },
  { level: 2, title: 'Circuit Apprentice', minXp: 600 },
  { level: 3, title: 'Drivetrain Analyst', minXp: 1300 },
  { level: 4, title: 'Prototype Engineer', minXp: 2100 },
  { level: 5, title: 'Master Solar Engineer', minXp: 3000 }
];

export const TOOLS = [
  {
    id: 'solar-circuit-lab',
    emoji: '☀️',
    title: 'Solar & Circuit Lab',
    blurb: 'Enter panel voltage and current readings to calculate power (W) and energy (J/Wh), and compare angle or shading experiments.',
    sessions: [3, 4]
  },
  {
    id: 'drivetrain-calc',
    emoji: '⚙️',
    title: 'Drivetrain Calculator',
    blurb: 'Compute wheel circumference, gear ratio, ideal RPM/speed, rolling vs aero resistance, and Advanced torque/efficiency/uncertainty.',
    sessions: [5, 6]
  },
  {
    id: 'drawing-workspace',
    emoji: '📐',
    title: 'Engineering Drawing Workspace',
    blurb: 'Dimensioned orthographic grid (Top/Front/Side), clearances, tolerances, revision history, drawing links, and shortcut to 3D Tinker Studio.',
    sessions: [7, 8, 9, 10]
  },
  {
    id: 'parts-budget',
    emoji: '🧾',
    title: 'Parts & Budget Planner (THB)',
    blurb: 'Track quantities, specs, mass (g), estimated vs actual THB costs, supplier links, and alternatives.',
    sessions: [7, 8]
  },
  {
    id: 'test-notebook',
    emoji: '📊',
    title: 'Test & Data Notebook',
    blurb: 'Log distance, time, mass, V/I, and light conditions. Keep measured and simulated runs strictly separate.',
    sessions: [12, 13, 14, 15]
  },
  {
    id: 'portfolio-review',
    emoji: '🗂️',
    title: 'Design Review & Portfolio',
    blurb: 'Full scrutineering checklist, Stage 4 & Stage 6 human coach gates, AI assistance summaries, rubric, and exportable dossier.',
    sessions: [1, 2, 8, 11, 16]
  }
];

export const SESSION_TOOLS = sessionToolMap(TOOLS);

/** The tools each stage's mission page opens, first one shown. Same pairs as the sessions above. */
export const PHASE_TOOLS = {
  'stage-1-discover-define': ['portfolio-review'],
  'stage-2-investigate-solar': ['solar-circuit-lab'],
  'stage-3-calculate-predict': ['drivetrain-calc'],
  'stage-4-design-communicate': ['drawing-workspace', 'parts-budget', 'portfolio-review'],
  'stage-5-build-integrate': ['drawing-workspace'],
  'stage-6-inspect-test': ['portfolio-review', 'test-notebook'],
  'stage-7-improve-evidence': ['test-notebook'],
  'stage-8-demonstrate-defend': ['test-notebook', 'portfolio-review']
};

export const VOCAB = [
  { en: 'photovoltaic (PV) cell', th: 'เซลล์แสงอาทิตย์', note: 'turns light into electricity' },
  { en: 'voltage (V)', th: 'แรงดันไฟฟ้า (โวลต์)' },
  { en: 'current (A / mA)', th: 'กระแสไฟฟ้า (แอมแปร์ / มิลลิแอมป์)', note: '1 A = 1,000 mA' },
  { en: 'power (W)', th: 'กำลังไฟฟ้า (วัตต์)', note: 'rate: V × I' },
  { en: 'energy (J / Wh)', th: 'พลังงาน (จูล / วัตต์-ชั่วโมง)', note: 'power × time' },
  { en: 'driver / driven gear', th: 'เฟืองขับ / เฟืองตาม', note: 'ratio = driven ÷ driver' },
  { en: 'circumference', th: 'เส้นรอบวง', note: 'π × diameter' },
  { en: 'rolling resistance', th: 'แรงต้านการหมุน' },
  { en: 'orthographic view', th: 'ภาพฉายตั้งฉาก (บน/หน้า/ข้าง)' },
  { en: 'tolerance / clearance', th: 'ค่าความคลาดเคลื่อน / ระยะเผื่อ' },
  { en: 'scrutineering', th: 'การตรวจสภาพทางเทคนิคและความปลอดภัย' },
  { en: 'trade-off', th: 'การแลกเปลี่ยนข้อดี-ข้อเสีย' }
];

const safeUrl = (raw) => {
  const s = text(raw, 400).trim();
  if (!s) return '';
  if (/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(s)) return s;
  return '';
};

const safeId = (raw, fallback) => {
  const cleaned = String(raw || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 32);
  return cleaned || fallback;
};

const validNumber = (v) => v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v));

/* ============================================================================
 * A. Solar & Circuit Lab
 * ========================================================================== */

export function computeElectricalPower(voltageV, currentMa) {
  if (!validNumber(voltageV) || !validNumber(currentMa)) return null;
  const v = Number(voltageV);
  const ma = Number(currentMa);
  if (v < 0 || ma < 0) return null;
  return round(v * (ma / 1000), 4);
}

export function computeEnergy(powerW, durationSec) {
  if (!validNumber(powerW) || !validNumber(durationSec)) return null;
  const p = Number(powerW);
  const t = Number(durationSec);
  if (p < 0 || t < 0) return null;
  return {
    joules: round(p * t, 3),
    wattHours: round((p * t) / 3600, 6)
  };
}

export function cosineAngleFactor(tiltDeg, sunAltitudeDeg = 75) {
  if (!validNumber(tiltDeg) || !validNumber(sunAltitudeDeg)) return null;
  const tilt = Number(tiltDeg);
  const alt = Number(sunAltitudeDeg);
  if (tilt < 0 || tilt > 90 || alt <= 0 || alt > 90) return null;
  const offDeg = Math.abs(90 - alt - tilt);
  return round(Math.max(0, Math.cos((offDeg * Math.PI) / 180)), 4);
}

export const MAX_SOLAR_TRIALS = 24;

/** The example panel in the shade experiment: cells in series, no bypass diode. */
export const MODEL_PANEL = Object.freeze({ voltageV: 5.5, currentMa: 240, powerW: 1.32, columns: 6, skyLight: 0.15 });

export const SHADE_PREDICTIONS = Object.freeze([
  { id: 'most', label: 'About three quarters', said: 'about three quarters' },
  { id: 'half', label: 'About half', said: 'about half' },
  { id: 'little', label: 'Less than a quarter', said: 'less than a quarter' }
]);

/**
 * Model of a card sliding over the panel from one end. Cells in series share one
 * current, so the darkest column sets it for the whole panel. A covered cell still
 * gets some light from the sky. Voltage is held steady to keep the maths readable.
 */
export function modelPanel({ tiltDeg = 0, shadingPct = 0, sunAltitudeDeg = 75 } = {}) {
  const facing = cosineAngleFactor(tiltDeg, sunAltitudeDeg) ?? 0;
  const covered = Math.min(1, (Math.max(0, Math.min(100, Number(shadingPct) || 0)) / 100) * MODEL_PANEL.columns);
  const share = facing * (1 - covered * (1 - MODEL_PANEL.skyLight));
  const currentMa = round(MODEL_PANEL.currentMa * share, 1);
  return { share, currentMa, powerW: computeElectricalPower(MODEL_PANEL.voltageV, currentMa) };
}

/** A fair comparison: the newest shaded trial against a clear one at the same tilt. */
export function readShadeTest(rows) {
  for (const shaded of [...rows].reverse()) {
    if (!(shaded.shadingPct > 0)) continue;
    const clear = rows.find((r) => r.shadingPct === 0 && r.tiltDeg === shaded.tiltDeg && r.effectiveW > 0);
    if (clear) return { shadePct: shaded.shadingPct, tiltDeg: shaded.tiltDeg, lostPct: Math.round((1 - shaded.effectiveW / clear.effectiveW) * 100) };
  }
  return null;
}

export function validateSolarTrial(row) {
  const errors = {};
  if (!validNumber(row?.voltageV) || Number(row.voltageV) <= 0 || Number(row.voltageV) > 100) {
    errors.voltageV = 'Enter voltage between 0.01 and 100 V (benchtop calibration ≤ 6 V; full-size array ≤ 60 V DC).';
  }
  if (!validNumber(row?.currentMa) || Number(row.currentMa) < 0 || Number(row.currentMa) > 50000) {
    errors.currentMa = 'Enter current between 0 and 50000 mA.';
  }
  if (!validNumber(row?.tiltDeg) || Number(row.tiltDeg) < 0 || Number(row.tiltDeg) > 90) {
    errors.tiltDeg = 'Tilt angle must be 0°–90°.';
  }
  if (!validNumber(row?.shadingPct) || Number(row.shadingPct) < 0 || Number(row.shadingPct) > 100) {
    errors.shadingPct = 'Shading must be 0%–100%.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function cleanSolarLab(d) {
  const rawTrials = Array.isArray(d?.trials) ? d.trials.slice(0, MAX_SOLAR_TRIALS) : [];
  const trials = rawTrials.map((t, i) => ({
    id: safeId(t?.id, `pv-${i + 1}`),
    source: pick(t?.source, DATA_SOURCES, 'measured'),
    readingType: pick(t?.readingType, ['loaded', 'voc_isc'], 'loaded'),
    tiltDeg: num(t?.tiltDeg, 0, 90) ?? 0,
    shadingPct: num(t?.shadingPct, 0, 100) ?? 0,
    voltageV: num(t?.voltageV, 0, 100) ?? 0,
    currentMa: num(t?.currentMa, 0, 50000) ?? 0,
    condition: pick(t?.condition, Object.keys(SUN_CONDITIONS), 'full_sun'),
    note: text(t?.note, 140)
  }));
  return {
    pathway: pick(d?.pathway, PATHWAYS, 'foundation'),
    panelLengthMm: num(d?.panelLengthMm, 10, 3000) ?? 110,
    panelWidthMm: num(d?.panelWidthMm, 10, 3000) ?? 65,
    sunAltitudeDeg: num(d?.sunAltitudeDeg, 10, 90) ?? 75,
    durationSec: num(d?.durationSec, 1, 3600) ?? 6,
    constantsHeld: text(d?.constantsHeld, 240),
    decisionExplanation: text(d?.decisionExplanation, 400),
    fillFactor: num(d?.fillFactor, 0.4, 0.9) ?? FILL_FACTOR,
    shadePrediction: pick(d?.shadePrediction, SHADE_PREDICTIONS.map((p) => p.id), ''),
    trials
  };
}

export function summariseSolarLab(state) {
  const s = cleanSolarLab(state);
  const enrich = (t) => {
    const rawW = computeElectricalPower(t.voltageV, t.currentMa) ?? 0;
    const effectiveW = t.readingType === 'voc_isc' ? round(rawW * s.fillFactor, 4) : rawW;
    const energy = computeEnergy(effectiveW, s.durationSec) || { joules: 0, wattHours: 0 };
    const angleFactor = cosineAngleFactor(t.tiltDeg, s.sunAltitudeDeg);
    return { ...t, rawW, effectiveW, energyJ: energy.joules, energyWh: energy.wattHours, angleFactor };
  };

  const measured = s.trials.filter((t) => t.source === 'measured').map(enrich);
  const simulated = s.trials.filter((t) => t.source === 'simulated').map(enrich);

  const statsFor = (rows) => {
    if (!rows.length) return { count: 0, peakW: 0, bestAngleDeg: null, unshadedW: null, worstShadedW: null, shadingLossPct: null, distinctAngles: 0, distinctShading: 0 };
    const peak = rows.reduce((a, b) => (b.effectiveW > a.effectiveW ? b : a));
    const unshaded = rows.filter((r) => r.shadingPct === 0);
    const shaded = rows.filter((r) => r.shadingPct > 0);
    const unshadedMean = unshaded.length ? unshaded.reduce((acc, r) => acc + r.effectiveW, 0) / unshaded.length : null;
    const worstShaded = shaded.length ? shaded.reduce((a, b) => (b.effectiveW < a.effectiveW ? b : a)) : null;
    const shadingLossPct = unshadedMean && unshadedMean > 0 && worstShaded
      ? round(((unshadedMean - worstShaded.effectiveW) / unshadedMean) * 100, 1)
      : null;
    return {
      count: rows.length,
      peakW: round(peak.effectiveW, 3),
      bestAngleDeg: peak.tiltDeg,
      unshadedW: unshadedMean != null ? round(unshadedMean, 3) : null,
      worstShadedW: worstShaded ? round(worstShaded.effectiveW, 3) : null,
      shadingLossPct,
      distinctAngles: new Set(rows.map((r) => r.tiltDeg)).size,
      distinctShading: new Set(rows.map((r) => r.shadingPct)).size
    };
  };

  const panelRef = analysePanel({
    lengthMm: s.panelLengthMm,
    widthMm: s.panelWidthMm,
    mode: measured.length ? 'measured' : 'rated',
    vmp: (measured[0] || simulated[0])?.voltageV || 0,
    impMa: (measured[0] || simulated[0])?.currentMa || 0,
    voc: (measured[0] || simulated[0])?.voltageV || 0,
    iscMa: (measured[0] || simulated[0])?.currentMa || 0,
    fillFactor: s.fillFactor
  });

  return {
    measured,
    simulated,
    measuredStats: statsFor(measured),
    simulatedStats: statsFor(simulated),
    panelAreaCm2: panelRef.areaCm2,
    plausibility: panelRef.plausibility,
    optimalTiltDeg: round(Math.max(0, 90 - s.sunAltitudeDeg), 1)
  };
}

/* ============================================================================
 * B. Drivetrain Calculator (reuses solarCarModel.js physics)
 * ========================================================================== */

export function cleanDrivetrain(d) {
  const resolvedMassGrams = num(d?.massGrams, 20, 400000) ?? 150000;
  const isBenchtopMass = resolvedMassGrams < 5000;
  return {
    pathway: pick(d?.pathway, PATHWAYS, 'foundation'),
    driveType: pick(d?.driveType, Object.keys(DRIVE_TYPES), 'spur_gears'),
    surface: pick(d?.surface, Object.keys(SURFACES), 'smooth_floor'),
    motorNoLoadRpm: num(d?.motorNoLoadRpm, 100, 30000) ?? 1600,
    loadedFraction: num(d?.loadedFraction, 0.3, 1) ?? 0.75,
    driverTeeth: int(d?.driverTeeth, 1, 200) ?? 12,
    drivenTeeth: int(d?.drivenTeeth, 1, 200) ?? 36,
    wheelDiameterMm: num(d?.wheelDiameterMm, 5, 800) ?? 508,
    massGrams: resolvedMassGrams,
    courseDistanceM: num(d?.courseDistanceM, 1, 1000) ?? 100,
    panelPowerW: num(d?.panelPowerW, 0, 3000) ?? 600,
    motorEfficiency: num(d?.motorEfficiency, 0.1, 0.98) ?? 0.85,
    crr: num(d?.crr, 0.003, 0.3) ?? (isBenchtopMass || d?.surface ? null : 0.008),
    rpmUncertaintyPct: num(d?.rpmUncertaintyPct, 0, 30) ?? 5,
    diaUncertaintyMm: num(d?.diaUncertaintyMm, 0, 5) ?? 1,
    frontalAreaM2: num(d?.frontalAreaM2, 0.001, 3.0) ?? (isBenchtopMass ? 0.012 : 1.0),
    dragCoefficient: num(d?.dragCoefficient, 0.1, 2) ?? (isBenchtopMass ? 0.65 : 0.35),
    comparisonNotes: text(d?.comparisonNotes, 400)
  };
}

export function calculateDrivetrainReport(input) {
  const s = cleanDrivetrain(input);
  const errors = [];
  if (input && typeof input === 'object') {
    const checkPositive = (key, label) => {
      const raw = input[key];
      if (raw !== undefined && raw !== null && raw !== '') {
        const n = Number(raw);
        if (!Number.isFinite(n) || n <= 0) {
          errors.push(`${label} must be greater than 0.`);
        }
      }
    };
    checkPositive('driverTeeth', 'Driver (motor pinion) gear teeth');
    checkPositive('drivenTeeth', 'Driven (wheel axle) gear teeth');
    checkPositive('wheelDiameterMm', 'Wheel diameter (mm)');
    checkPositive('motorNoLoadRpm', 'Motor RPM');
    checkPositive('massGrams', 'Vehicle mass (g)');
    checkPositive('courseDistanceM', 'Course distance (m)');
  }
  if (s.driverTeeth <= 0) errors.push('Driver (motor pinion) gear teeth must be greater than 0.');
  if (s.drivenTeeth <= 0) errors.push('Driven (wheel axle) gear teeth must be greater than 0.');
  if (s.wheelDiameterMm <= 0) errors.push('Wheel diameter must be greater than 0 mm.');
  if (s.motorNoLoadRpm <= 0) errors.push('Motor RPM must be greater than 0.');

  if (errors.length > 0) {
    return { valid: false, errors, input: s };
  }

  const ratioMode = s.driveType === 'direct' ? 'direct' : 'teeth';
  const base = analyseDrivetrain({
    ratioMode,
    driverTeeth: s.driverTeeth,
    drivenTeeth: s.drivenTeeth,
    wheelDiameterMm: s.wheelDiameterMm,
    motorNoLoadRpm: s.motorNoLoadRpm,
    driveType: s.driveType,
    loadedFraction: s.loadedFraction
  });

  const circumferenceM = round(base.wheelCircumferenceM, 4);
  const idealSpeedMs = base.geometricSpeed;
  const idealSpeedKmh = round(idealSpeedMs * 3.6, 2);
  const idealTimeS = idealSpeedMs > 0 ? round(s.courseDistanceM / idealSpeedMs, 2) : null;

  const surfaceMeta = SURFACES[s.surface] || SURFACES.smooth_floor;
  const effectiveCrr = s.crr ?? surfaceMeta.crr;
  const massKg = s.massGrams / 1000;
  const resist = resistanceAt(idealSpeedMs, {
    massKg,
    crr: effectiveCrr,
    dragCoefficient: s.dragCoefficient,
    frontalAreaM2: s.frontalAreaM2
  });

  const totalEfficiency = round(s.motorEfficiency * base.driveEfficiency, 3);
  const mechPowerW = round(s.panelPowerW * totalEfficiency, 3);
  const omegaWheelRadS = base.wheelRpm > 0 ? (base.wheelRpm * 2 * Math.PI) / 60 : 0;
  const rawWheelTorqueNm = omegaWheelRadS > 0 ? mechPowerW / omegaWheelRadS : 0;
  const wheelTorqueNm = round(rawWheelTorqueNm, 4);
  const wheelForceN = base.wheelRadiusM > 0 ? round(rawWheelTorqueNm / base.wheelRadiusM, 3) : 0;
  const netForceN = round(wheelForceN - resist.total, 3);

  // Relative uncertainty propagation (quadrature) for v ∝ RPM * d
  const relRpm = s.rpmUncertaintyPct / 100;
  const relDia = s.wheelDiameterMm > 0 ? s.diaUncertaintyMm / s.wheelDiameterMm : 0;
  const relSpeedUnc = Math.sqrt(relRpm ** 2 + relDia ** 2);
  const speedUncertaintyMs = round(idealSpeedMs * relSpeedUnc, 3);

  const rollingToAeroRatio = resist.aero > 0 ? round(resist.rolling / resist.aero, 1) : null;

  let gearingLabel = 'Direct drive (1:1)';
  if (ratioMode !== 'direct') {
    if (base.gearRatio > 1.05) gearingLabel = 'Torque reduction (slower, stronger launch)';
    else if (base.gearRatio < 0.95) gearingLabel = 'Overdrive (faster ideal speed, weaker launch)';
    else gearingLabel = 'Balanced (~1:1)';
  }

  return {
    valid: true,
    errors: [],
    input: s,
    gearRatio: base.gearRatio,
    gearingLabel,
    driveLabel: base.driveType.label,
    driveEfficiency: base.driveEfficiency,
    totalEfficiency,
    loadedMotorRpm: base.loadedRpm,
    wheelRpm: base.wheelRpm,
    wheelCircumferenceM: circumferenceM,
    wheelCircumferenceMm: round(circumferenceM * 1000, 1),
    idealSpeedMs,
    idealSpeedKmh,
    idealTimeS,
    torqueMultiplier: base.torqueMultiplier,
    mechanicalPowerW: mechPowerW,
    wheelTorqueNm,
    wheelForceN,
    rollingN: round(resist.rolling, 4),
    aeroN: round(resist.aero, 4),
    totalResistN: round(resist.total, 4),
    netForceN,
    rollingToAeroRatio,
    speedUncertaintyMs,
    speedUncertaintyPct: round(relSpeedUnc * 100, 1),
    surfaceLabel: surfaceMeta.label,
    surfaceCrr: effectiveCrr
  };
}

/* ============================================================================
 * C. Engineering Drawing Workspace (Educational 2D Orthographic Aid)
 * ========================================================================== */

export function cleanDrawing(d) {
  const revisions = (Array.isArray(d?.revisions) ? d.revisions : []).slice(0, 12).map((r, i) => ({
    rev: text(r?.rev, 12) || `Rev ${String.fromCharCode(65 + i)}`,
    date: text(r?.date, 20),
    change: text(r?.change, 180),
    reason: text(r?.reason, 180)
  }));
  const parts = (Array.isArray(d?.parts) ? d.parts : []).slice(0, 16).map((p, i) => ({
    id: safeId(p?.id, `pt-${i + 1}`),
    label: text(p?.label, 48),
    qty: int(p?.qty, 1, 99) ?? 1,
    material: text(p?.material, 48),
    note: text(p?.note, 100)
  }));
  return {
    title: text(d?.title, 80) || 'Solar Car Assembly — Sheet 1 (1:10 Scale)',
    scaleLabel: pick(d?.scaleLabel, ['1:10', '1:1', '1:2', '2:1', 'NTS'], '1:10'),
    chassisLengthMm: num(d?.chassisLengthMm, 40, 500) ?? 160,
    chassisWidthMm: num(d?.chassisWidthMm, 25, 300) ?? 70,
    chassisThicknessMm: num(d?.chassisThicknessMm, 1, 40) ?? 6,
    wheelDiameterMm: num(d?.wheelDiameterMm, 10, 150) ?? 38,
    wheelWidthMm: num(d?.wheelWidthMm, 3, 50) ?? 12,
    wheelClearanceMm: num(d?.wheelClearanceMm, 0, 40) ?? 4,
    panelLengthMm: num(d?.panelLengthMm, 20, 300) ?? 110,
    panelWidthMm: num(d?.panelWidthMm, 20, 250) ?? 65,
    panelTiltDeg: num(d?.panelTiltDeg, 0, 60) ?? 15,
    axleDiameterMm: num(d?.axleDiameterMm, 1, 15) ?? 3,
    axleHoleMm: num(d?.axleHoleMm, 1, 16) ?? 3.4,
    toleranceMm: num(d?.toleranceMm, 0.05, 5) ?? 0.2,
    overallHeightMm: num(d?.overallHeightMm, 15, 250) ?? 58,
    externalDrawingUrl: safeUrl(d?.externalDrawingUrl),
    externalDrawingNote: text(d?.externalDrawingNote, 200),
    revisions: revisions.length ? revisions : [{ rev: 'Rev A', date: '', change: 'Initial baseline orthographic layout', reason: 'Stage 4 submission draft' }],
    parts: parts.length ? parts : [
      { id: 'pt-1', label: 'Tubular Frame & Roll Hoop', qty: 1, material: '25 mm steel / 6061-T6', note: '1:10 scale view' },
      { id: 'pt-2', label: '48 V Solar Array (4 × 150 W)', qty: 4, material: '2S2P monocrystalline', note: '600 W rooftop' },
      { id: 'pt-3', label: 'Ackermann Axles & Disc Brakes', qty: 1, material: 'Steel knuckles + rotors', note: 'Dual independent' },
      { id: 'pt-4', label: '20-inch Solar-Car Wheels', qty: 4, material: 'Ø508 mm high-pressure', note: 'Aligned toe-in' }
    ],
    decisionNote: text(d?.decisionNote, 360)
  };
}

export function validateDrawingSpec(spec) {
  const s = cleanDrawing(spec);
  const overallWidthMm = round(s.chassisWidthMm + 2 * s.wheelClearanceMm + 2 * s.wheelWidthMm, 1);
  const axleFitGapMm = round(s.axleHoleMm - s.axleDiameterMm, 2);
  const fitsDraftEnvelope = s.chassisLengthMm <= 300 && overallWidthMm <= 200 && s.overallHeightMm <= 150;
  const checks = [
    { id: 'envelope', ok: fitsDraftEnvelope, label: `1:10 scale orthographic sheet envelope (≤ 300 × 200 × 150 mm = ≤ 3.0 × 2.0 × 1.5 m full-size): ${s.chassisLengthMm} × ${overallWidthMm} × ${s.overallHeightMm} mm` },
    { id: 'wheel-clearance', ok: s.wheelClearanceMm >= 2, label: `Wheel-to-chassis clearance (≥ 2 mm): ${s.wheelClearanceMm} mm` },
    { id: 'axle-fit', ok: axleFitGapMm >= 0.1 && axleFitGapMm <= 1.2, label: `Axle hole diametral clearance (0.1–1.2 mm): ${axleFitGapMm} mm` },
    { id: 'panel-fit', ok: s.panelLengthMm <= s.chassisLengthMm + 20, label: `Solar panel overhang reasonable: ${s.panelLengthMm} mm on ${s.chassisLengthMm} mm deck` },
    { id: 'revisions', ok: s.revisions.length >= 1 && s.revisions.every((r) => r.rev && r.change), label: `Revision history recorded (${s.revisions.length} entr${s.revisions.length === 1 ? 'y' : 'ies'})` }
  ];
  return {
    overallLengthMm: s.chassisLengthMm,
    overallWidthMm,
    overallHeightMm: s.overallHeightMm,
    axleFitGapMm,
    fitsDraftEnvelope,
    checks,
    allPass: checks.every((c) => c.ok)
  };
}

/* ============================================================================
 * D. Test & Data Notebook (Measured vs Simulated Strictly Separate)
 * ========================================================================== */

export function validateRunTrial(row) {
  const errors = {};
  if (!validNumber(row?.distanceM) || Number(row.distanceM) <= 0 || Number(row.distanceM) > 1000) {
    errors.distanceM = 'Distance must be between 0.1 and 1000 m.';
  }
  if (!validNumber(row?.timeS) || Number(row.timeS) <= 0 || Number(row.timeS) > 600) {
    errors.timeS = 'Time must be greater than 0 s.';
  }
  if (row?.massGrams !== '' && row?.massGrams !== null && row?.massGrams !== undefined && (!validNumber(row.massGrams) || Number(row.massGrams) <= 0)) {
    errors.massGrams = 'Mass must be positive (g).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function cleanNotebook(d) {
  const rawTrials = Array.isArray(d?.trials) ? d.trials.slice(0, 40) : [];
  const trials = rawTrials.map((t, i) => ({
    id: safeId(t?.id, `run-${i + 1}`),
    phase: pick(t?.phase, ['baseline', 'improved'], 'baseline'),
    source: pick(t?.source, DATA_SOURCES, 'measured'),
    distanceM: num(t?.distanceM, 0.1, 1000) ?? 100,
    timeS: num(t?.timeS, 0.05, 600) ?? 5,
    massGrams: num(t?.massGrams, 10, 400000) ?? 150000,
    // The form never asked for these, but older runs were saved with a made-up 5.4 V and 240 mA. Show no power for them.
    ...(Number(t?.voltageV) === 5.4 && Number(t?.currentMa) === 240 ? { voltageV: null, currentMa: null }
      : { voltageV: num(t?.voltageV, 0, 100), currentMa: num(t?.currentMa, 0, 50000) }),
    condition: pick(t?.condition, Object.keys(SUN_CONDITIONS), 'full_sun'),
    surface: pick(t?.surface, Object.keys(SURFACES), 'smooth_floor'),
    note: text(t?.note, 140)
  }));
  return {
    pathway: pick(d?.pathway, PATHWAYS, 'foundation'),
    variableChanged: text(d?.variableChanged, 180),
    tradeOffExplanation: text(d?.tradeOffExplanation, 400),
    timeUncertaintyS: num(d?.timeUncertaintyS, 0, 2) ?? 0.2,
    distanceUncertaintyM: num(d?.distanceUncertaintyM, 0, 0.5) ?? 0.02,
    trials
  };
}

function statsOfSpeeds(values) {
  if (!values.length) return { count: 0, mean: null, median: null, min: null, max: null, range: null, stdDev: null };
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / sorted.length;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const variance = sorted.length > 1
    ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (sorted.length - 1)
    : 0;
  return {
    count: sorted.length,
    mean: round(mean, 3),
    median: round(median, 3),
    min: round(min, 3),
    max: round(max, 3),
    range: round(max - min, 3),
    stdDev: round(Math.sqrt(variance), 3)
  };
}

export function summariseNotebook(state) {
  const s = cleanNotebook(state);
  const enrich = (t) => {
    const speedMs = t.timeS > 0 ? round(t.distanceM / t.timeS, 3) : null;
    const powerW = computeElectricalPower(t.voltageV, t.currentMa);
    const relD = t.distanceM > 0 ? s.distanceUncertaintyM / t.distanceM : 0;
    const relT = t.timeS > 0 ? s.timeUncertaintyS / t.timeS : 0;
    const speedUncMs = speedMs != null ? round(speedMs * Math.sqrt(relD ** 2 + relT ** 2), 3) : null;
    return { ...t, speedMs, powerW, speedUncMs };
  };

  const measured = s.trials.filter((t) => t.source === 'measured').map(enrich);
  const simulated = s.trials.filter((t) => t.source === 'simulated').map(enrich);

  const mBase = measured.filter((t) => t.phase === 'baseline' && t.speedMs != null);
  const mImpr = measured.filter((t) => t.phase === 'improved' && t.speedMs != null);
  const sBase = simulated.filter((t) => t.phase === 'baseline' && t.speedMs != null);
  const sImpr = simulated.filter((t) => t.phase === 'improved' && t.speedMs != null);

  const measuredBaseline = statsOfSpeeds(mBase.map((r) => r.speedMs));
  const measuredImproved = statsOfSpeeds(mImpr.map((r) => r.speedMs));
  const simulatedBaseline = statsOfSpeeds(sBase.map((r) => r.speedMs));
  const simulatedImproved = statsOfSpeeds(sImpr.map((r) => r.speedMs));

  // Improvement percentage is ONLY calculated within the SAME data source (never mixing sim & measured).
  const improvementPct = (baseMean, imprMean) => (
    baseMean != null && baseMean > 0 && imprMean != null
      ? round(((imprMean - baseMean) / baseMean) * 100, 1)
      : null
  );

  const measuredImprovementPct = improvementPct(measuredBaseline.mean, measuredImproved.mean);
  const simulatedImprovementPct = improvementPct(simulatedBaseline.mean, simulatedImproved.mean);

  const lightMismatch = mBase.length > 0 && mImpr.length > 0 && (
    new Set(mBase.map((r) => r.condition)).size > 1
    || new Set(mImpr.map((r) => r.condition)).size > 1
    || mBase[0].condition !== mImpr[0].condition
  );

  const exceedsSpread = measuredImprovementPct != null
    && measuredBaseline.mean != null
    && measuredImproved.mean != null
    && measuredBaseline.range != null
    && Math.abs(measuredImproved.mean - measuredBaseline.mean) > Math.max(measuredBaseline.range, measuredImproved.range || 0);

  return {
    measured,
    simulated,
    measuredBaseline,
    measuredImproved,
    simulatedBaseline,
    simulatedImproved,
    measuredImprovementPct,
    simulatedImprovementPct,
    lightMismatch,
    exceedsSpread
  };
}

/* ============================================================================
 * E. Parts & Budget Planner (THB default; unverified prices labelled estimate)
 * ========================================================================== */

export const DEFAULT_BOM_ITEMS = [
  { id: 'bom-1', name: 'Monocrystalline solar panels (4 × 150 W, 24 V)', spec: '2S2P array = 48 V / 600 W total', qty: 4, massG: 7500, estCostThb: 2800, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Flexible marine PV panels' },
  { id: 'bom-2', name: '48 V 1,500 W BLDC motor + controller + throttle', spec: 'Chain/sprocket kit, 1,600 RPM no-load', qty: 1, massG: 6500, estCostThb: 9500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Hub-motor rear wheel' },
  { id: 'bom-3', name: '48 V 20 Ah LiFePO4 battery + BMS + MPPT', spec: '960 Wh supervised pack, fused enclosure', qty: 1, massG: 11000, estCostThb: 14500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: '48 V 15 Ah certified pack' },
  { id: 'bom-4', name: 'Tubular steel / 6061-T6 aluminium frame & roll hoop', spec: '25 mm welded/bolted spaceframe + roll cage', qty: 1, massG: 24000, estCostThb: 8500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Local TIG-welded mild steel' },
  { id: 'bom-5', name: '20-inch (Ø508 mm) solar-car wheels + tires', spec: 'High-pressure tires, sealed hubs, axles', qty: 4, massG: 2500, estCostThb: 1500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Cargo-bike spoked rims' },
  { id: 'bom-6', name: 'Dual independent disc brakes + Ackermann steering', spec: 'Calipers, rotors, tie rods, steering knuckles', qty: 1, massG: 4500, estCostThb: 4800, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Hydraulic MTB disc pair' },
  { id: 'bom-7', name: 'Driver bucket seat, 4-point harness & canopy skin', spec: 'Lightweight aero shell + safety harness', qty: 1, massG: 7500, estCostThb: 4500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Aluminium seat + polycarbonate visor' },
  { id: 'bom-8', name: 'Dual emergency kill switches, main fuse & wiring', spec: 'Cockpit + exterior E-stops, 60 A fuse, AWG 8', qty: 1, massG: 2500, estCostThb: 2500, actualCostThb: null, priceStatus: 'estimate', supplierUrl: '', alternative: 'Anderson SB50 quick-disconnect' }
];

export function cleanBudget(d) {
  const rawItems = Array.isArray(d?.items) && d.items.length ? d.items.slice(0, 25) : DEFAULT_BOM_ITEMS;
  const items = rawItems.map((it, i) => ({
    id: safeId(it?.id, `bom-${i + 1}`),
    name: text(it?.name, 80) || 'Part',
    spec: text(it?.spec, 100),
    qty: int(it?.qty, 0, 100) ?? 1,
    massG: num(it?.massG, 0, 250000) ?? 0,
    estCostThb: num(it?.estCostThb, 0, 500000) ?? 0,
    actualCostThb: validNumber(it?.actualCostThb) ? Math.max(0, Math.min(500000, Number(it.actualCostThb))) : null,
    priceStatus: pick(it?.priceStatus, ['estimate', 'verified'], 'estimate'),
    supplierUrl: safeUrl(it?.supplierUrl),
    alternative: text(it?.alternative, 120)
  }));
  return {
    currency: 'THB',
    budgetCapThb: num(d?.budgetCapThb, 0, 500000) ?? 65000,
    items
  };
}

export function summariseBudget(state) {
  const s = cleanBudget(state);
  let totalEstThb = 0;
  let totalActualThb = 0;
  let totalMassG = 0;
  let estimateCount = 0;
  let actualEnteredCount = 0;

  for (const it of s.items) {
    totalEstThb += it.qty * it.estCostThb;
    totalMassG += it.qty * it.massG;
    if (it.priceStatus !== 'verified') estimateCount += 1;
    if (it.actualCostThb != null) {
      totalActualThb += it.qty * it.actualCostThb;
      actualEnteredCount += 1;
    } else {
      totalActualThb += it.qty * it.estCostThb;
    }
  }

  return {
    currency: 'THB',
    budgetCapThb: s.budgetCapThb,
    totalEstThb: round(totalEstThb, 2),
    totalActualThb: round(totalActualThb, 2),
    varianceThb: round(totalActualThb - totalEstThb, 2),
    withinBudget: s.budgetCapThb <= 0 ? true : totalEstThb <= s.budgetCapThb,
    totalMassG: round(totalMassG, 1),
    estimateCount,
    verifiedCount: s.items.length - estimateCount,
    actualEnteredCount
  };
}

/* ============================================================================
 * F. Design Review, Inspection, Human Coach Gates & Portfolio Dossier
 * ========================================================================== */

export const SCRUTINEERING_ITEMS = [
  { id: 'sc-envelope', label: 'Vehicle fits full-size single-passenger envelope (≤ 3.5 × 1.5 × 1.3 m) with stable 3- or 4-wheel stance.' },
  { id: 'sc-rollcage', label: 'Tubular roll cage/hoop (≥ 50 mm helmet clearance), bolted bucket seat, 4-point harness, and ≤ 5 s driver egress verified.' },
  { id: 'sc-brakes', label: 'Dual independent hydraulic/mechanical disc brakes hold on incline and stop cleanly; Ackermann steering moves freely lock-to-lock.' },
  { id: 'sc-electrical', label: '48 V solar array, MPPT, and LiFePO4 battery pack enclosed, insulated, polarity-labelled, and protected by rated main fuse/contactor.' },
  { id: 'sc-killswitch', label: 'BOTH interior cockpit and exterior red mushroom emergency kill switches immediately cut motor and battery power.' },
  { id: 'sc-guards', label: 'Chain, sprockets, and wheels have protective guards; zero sharp edges, loose fasteners, or pinch points near driver.' },
  { id: 'sc-track', label: 'Closed flat test lane clear with adult spotters, driver helmet/closed shoes, Class C/ABC fire extinguisher, and heat/hydration plan.' }
];

const ROLE_IDS = SOLAR_MOTION_TEAM_ROLES.map((r) => r.id);

export function cleanPortfolioReview(d) {
  const inspection = {};
  for (const item of SCRUTINEERING_ITEMS) {
    inspection[item.id] = bool(d?.inspection?.[item.id]);
  }
  const cleanGate = (g) => ({
    approved: bool(g?.approved),
    requested: bool(g?.requested),
    requestedAt: Number.isFinite(Number(g?.requestedAt)) ? Number(g.requestedAt) : null,
    coachName: text(g?.coachName, 80),
    notes: text(g?.notes, 320),
    decidedAt: Number.isFinite(Number(g?.decidedAt)) ? Number(g.decidedAt) : null
  });
  const aiSummaries = (Array.isArray(d?.aiSummaries) ? d.aiSummaries : []).slice(-12).map((a, i) => ({
    id: safeId(a?.id, `ai-${i + 1}`),
    modeId: text(a?.modeId, 48),
    modeLabel: text(a?.modeLabel, 60),
    stageNumber: int(a?.stageNumber, 1, 8) ?? 1,
    assistanceLevel: text(a?.assistanceLevel, 40) || 'elicit',
    topic: text(a?.topic, 180),
    studentDecision: text(a?.studentDecision, 320),
    summary: text(a?.summary, 400),
    timestamp: Number.isFinite(Number(a?.timestamp)) ? Number(a.timestamp) : 0
  }));
  return {
    teamName: text(d?.teamName, 80),
    mode: pick(d?.mode, ['team', 'solo'], 'team'),
    activeRole: pick(d?.activeRole, ROLE_IDS, ROLE_IDS[0]),
    pathway: pick(d?.pathway, PATHWAYS, 'foundation'),
    projectBrief: text(d?.projectBrief, 500),
    successCriteria: text(d?.successCriteria, 500),
    inspection,
    gates: {
      stage4_design_approval: cleanGate(d?.gates?.stage4_design_approval),
      stage6_safety_approval: cleanGate(d?.gates?.stage6_safety_approval)
    },
    aiSummaries,
    coachFeedback: text(d?.coachFeedback, 500),
    oralDefenceNote: text(d?.oralDefenceNote, 500)
  };
}

/** Strict guard: only a verified human coach role may approve/reject Stage 4 or Stage 6 gates. */
export const canApproveGate = (isCoach) => isCoach === true;

/** Maps Solar Motion human approval gates to their coach-only Firestore phaseProgress doc IDs. */
export const GATE_TO_PHASE_ID = {
  stage4_design_approval: 'stage-4-design-communicate',
  stage6_safety_approval: 'stage-6-inspect-test'
};

/**
 * Builds a coach-only `enrolments/{uid}_{programId}/phaseProgress/{phaseId}` payload
 * matching `firestore.rules` lines 771-803 (students cannot write `coachFeedback` or set `status: 'reviewed'`).
 */
export function buildCoachGatePhaseDoc({ gateId, approved, coachUid, coachName = 'Coach', notes = '', now = Date.now() } = {}) {
  if (!GATE_TO_PHASE_ID[gateId]) {
    throw new Error(`Unknown Solar Motion approval gate: ${gateId}`);
  }
  const cleanCoachUid = typeof coachUid === 'string' ? coachUid.trim() : '';
  if (!cleanCoachUid) {
    throw new Error('A verified coachUid is required to build a coach gate document.');
  }
  return {
    status: approved ? 'reviewed' : 'in_progress',
    coachFeedback: {
      gateId,
      approved: Boolean(approved),
      coachUid: cleanCoachUid.slice(0, 128),
      coachName: text(coachName || 'Coach', 80),
      notes: text(notes, 320),
      decidedAt: Number.isFinite(Number(now)) ? Number(now) : Date.now()
    },
    updatedAt: Number.isFinite(Number(now)) ? Number(now) : Date.now()
  };
}

/**
 * Reads a verified coach gate decision from a coach-only `phaseProgress` document.
 * Returns null if the document lacks valid `coachFeedback`.
 */
export function readVerifiedCoachGate(phaseDoc) {
  const fb = phaseDoc?.coachFeedback;
  if (!fb || typeof fb !== 'object' || Array.isArray(fb)) return null;
  if (!fb.coachUid || typeof fb.coachUid !== 'string') return null;
  return {
    approved: phaseDoc.status === 'reviewed' && fb.approved === true,
    coachUid: text(fb.coachUid, 128),
    coachName: text(fb.coachName || 'Coach', 80),
    notes: text(fb.notes, 320),
    decidedAt: Number.isFinite(Number(fb.decidedAt)) ? Number(fb.decidedAt) : null,
    verifiedSource: 'firestore-coach-only'
  };
}

/**
 * Merges coach-only Firestore `phaseProgress` gate records into the Portfolio Review state.
 * When `strict: true`, any gate without a verified Firestore coach record has `approved: false`
 * so student-writable `programProgress` can never forge coach sign-off.
 */
export function mergeVerifiedCoachGates(reviewState, verifiedPhaseDocs = {}, { strict = false } = {}) {
  const s = cleanPortfolioReview(reviewState);
  const docs = verifiedPhaseDocs && typeof verifiedPhaseDocs === 'object' ? verifiedPhaseDocs : {};
  const nextGates = { ...s.gates };

  for (const [gateId, phaseId] of Object.entries(GATE_TO_PHASE_ID)) {
    const verified = readVerifiedCoachGate(docs[phaseId]);
    if (verified) {
      nextGates[gateId] = {
        ...nextGates[gateId],
        approved: verified.approved,
        coachUid: verified.coachUid,
        coachName: verified.coachName,
        notes: verified.notes,
        decidedAt: verified.decidedAt,
        verifiedSource: 'firestore-coach-only'
      };
    } else if (strict) {
      nextGates[gateId] = {
        ...nextGates[gateId],
        approved: false,
        verifiedSource: 'unverified-local'
      };
    } else {
      nextGates[gateId] = {
        ...nextGates[gateId],
        verifiedSource: 'local-preview'
      };
    }
  }

  return { ...s, gates: nextGates };
}

/**
 * Evaluates whether a learner may access/complete a downstream Solar Motion stage
 * or session based strictly on coach-only Firestore `phaseProgress` records.
 * Forged local approvals inside student-writable `programProgress` are NEVER trusted.
 */
export function evaluateStageGateAccess({
  stageNumber = null,
  sessionNumber = null,
  verifiedGates = null,
  isCoach = false,
  simulationOnly = false
} = {}) {
  if (isCoach === true) {
    return { allowed: true, lockedBy: null, physicalTestingAllowed: true, reason: '' };
  }
  const merged = mergeVerifiedCoachGates(null, verifiedGates || {}, { strict: true });
  const stage4Ok = merged.gates.stage4_design_approval.approved === true
    && merged.gates.stage4_design_approval.verifiedSource === 'firestore-coach-only';
  const stage6Ok = merged.gates.stage6_safety_approval.approved === true
    && merged.gates.stage6_safety_approval.verifiedSource === 'firestore-coach-only';

  const st = Number(stageNumber) || 0;
  const sn = Number(sessionNumber) || 0;

  const needsStage4 = st >= 5 || sn >= 9;
  const needsStage6 = st >= 7 || sn >= 12;

  if (needsStage4 && !stage4Ok) {
    if (simulationOnly) {
      return {
        allowed: true,
        lockedBy: null,
        physicalTestingAllowed: false,
        reason: 'Simulation-first mode: physical fabrication and testing remain locked until a human coach signs off Stage 4 Design Approval.'
      };
    }
    return {
      allowed: false,
      lockedBy: 'stage4_design_approval',
      physicalTestingAllowed: false,
      reason: 'Blocked until a human coach signs off Stage 4 Design Approval (verified Firestore record).'
    };
  }

  if (needsStage6 && !stage6Ok) {
    if (simulationOnly) {
      return {
        allowed: true,
        lockedBy: null,
        physicalTestingAllowed: false,
        reason: 'Simulation-first mode: measured powered testing remains locked until a qualified human coach signs off Stage 6 Full Scrutineering Safety Approval.'
      };
    }
    return {
      allowed: false,
      lockedBy: 'stage6_safety_approval',
      physicalTestingAllowed: false,
      reason: 'Blocked until a qualified human coach signs off Stage 6 Full Scrutineering Safety Approval (verified Firestore record).'
    };
  }

  return {
    allowed: true,
    lockedBy: null,
    physicalTestingAllowed: stage6Ok,
    reason: ''
  };
}

/** Strict check for logging measured powered track runs in Test & Data Notebook. */
export function canLogMeasuredPoweredRun({ verifiedGates = null, isCoach = false } = {}) {
  if (isCoach === true) return true;
  const merged = mergeVerifiedCoachGates(null, verifiedGates || {}, { strict: true });
  return merged.gates.stage6_safety_approval.approved === true
    && merged.gates.stage6_safety_approval.verifiedSource === 'firestore-coach-only';
}

export function applyCoachGateDecision(state, { gateId, approved, coachName = '', notes = '', isCoach = false, now = Date.now() } = {}) {
  const s = cleanPortfolioReview(state);
  if (!canApproveGate(isCoach)) {
    return {
      ok: false,
      error: 'Only a qualified human coach can approve or reject Stage 4 Design and Stage 6 Safety gates.',
      state: s
    };
  }
  if (!SOLAR_MOTION_APPROVAL_GATES.some((g) => g.id === gateId)) {
    return { ok: false, error: `Unknown approval gate: ${gateId}`, state: s };
  }
  const next = {
    ...s,
    gates: {
      ...s.gates,
      [gateId]: {
        ...s.gates[gateId],
        approved: Boolean(approved),
        coachName: text(coachName || 'Coach', 80),
        notes: text(notes, 320),
        decidedAt: now
      }
    }
  };
  return { ok: true, error: null, state: next };
}

export function appendAiAssistanceSummary(state, payload) {
  const s = cleanPortfolioReview(state);
  const entry = buildSolarMotionAssistanceSummary(payload);
  return {
    ...s,
    aiSummaries: [...s.aiSummaries.slice(-11), entry]
  };
}

export function compilePortfolioDossier(toolsState = {}, progress = null, program = null, verifiedPhaseDocs = {}) {
  const solar = summariseSolarLab(toolsState['solar-circuit-lab']);
  const drive = calculateDrivetrainReport(toolsState['drivetrain-calc']);
  const drawing = cleanDrawing(toolsState['drawing-workspace']);
  const drawingCheck = validateDrawingSpec(drawing);
  const budget = summariseBudget(toolsState['parts-budget']);
  const notebook = summariseNotebook(toolsState['test-notebook']);
  const rawReview = cleanPortfolioReview(toolsState['portfolio-review']);
  // ALWAYS enforce strict verification against coach-only Firestore phaseProgress
  // so exported portfolios can NEVER include student-forged approvals.
  const review = mergeVerifiedCoachGates(rawReview, verifiedPhaseDocs || {}, { strict: true });
  const inspectionDone = SCRUTINEERING_ITEMS.filter((it) => review.inspection[it.id]).length;

  return {
    generatedAt: new Date().toISOString(),
    programId: program?.id || PROGRAM_ID,
    programTitle: program?.title || 'SOLAR MOTION: Design, Build and Race a Solar Car',
    teamName: review.teamName || 'Unnamed Team',
    mode: review.mode,
    pathway: review.pathway,
    activeRole: review.activeRole,
    projectBrief: review.projectBrief,
    successCriteria: review.successCriteria,
    solarSummary: {
      measuredCount: solar.measuredStats.count,
      simulatedCount: solar.simulatedStats.count,
      measuredPeakW: solar.measuredStats.peakW,
      measuredShadingLossPct: solar.measuredStats.shadingLossPct
    },
    drivetrainSummary: drive.valid ? {
      gearRatio: drive.gearRatio,
      idealSpeedMs: drive.idealSpeedMs,
      wheelCircumferenceMm: drive.wheelCircumferenceMm,
      rollingN: drive.rollingN,
      aeroN: drive.aeroN,
      wheelTorqueNm: drive.wheelTorqueNm
    } : { valid: false, errors: drive.errors },
    drawingSummary: {
      title: drawing.title,
      overallMm: `${drawingCheck.overallLengthMm} × ${drawingCheck.overallWidthMm} × ${drawingCheck.overallHeightMm}`,
      checksPassed: drawingCheck.allPass,
      revisions: drawing.revisions.length
    },
    budgetSummary: budget,
    testSummary: {
      measuredBaselineMeanMs: notebook.measuredBaseline.mean,
      measuredImprovedMeanMs: notebook.measuredImproved.mean,
      measuredImprovementPct: notebook.measuredImprovementPct,
      simulatedNote: notebook.simulated.length > 0 ? `${notebook.simulated.length} simulated row(s) excluded from physical proof.` : 'No simulated rows.'
    },
    inspection: { done: inspectionDone, total: SCRUTINEERING_ITEMS.length, items: review.inspection },
    gates: review.gates,
    aiAssistanceSummaries: review.aiSummaries,
    coachFeedback: review.coachFeedback,
    oralDefenceNote: review.oralDefenceNote,
    badgesEarned: progress ? earnedBadges(progress) : []
  };
}

/* ============================================================================
 * Evidence-Based Badges (simulated data NEVER unlocks physical badges)
 * ========================================================================== */

const AUTO = {
  'badge-sm-solar-investigator': (tools) => {
    const raw = tools?.['solar-circuit-lab'];
    if (!raw) return false;
    const clean = cleanSolarLab(raw);
    const { measuredStats } = summariseSolarLab(clean);
    const exploredVariation = measuredStats.distinctAngles >= 2 || measuredStats.distinctShading >= 2;
    return measuredStats.count >= 3 && exploredVariation && clean.decisionExplanation.trim().length >= 15;
  },
  'badge-sm-math-modeller': (tools) => {
    const raw = tools?.['drivetrain-calc'];
    if (!raw) return false;
    const clean = cleanDrivetrain(raw);
    const rep = calculateDrivetrainReport(clean);
    return rep.valid && clean.comparisonNotes.trim().length >= 15;
  },
  'badge-sm-test-engineer': (tools) => {
    const raw = tools?.['test-notebook'];
    if (!raw) return false;
    const clean = cleanNotebook(raw);
    const sum = summariseNotebook(clean);
    return sum.measuredBaseline.count >= 3
      && sum.measuredImproved.count >= 3
      && clean.variableChanged.trim().length >= 3
      && clean.tradeOffExplanation.trim().length >= 15;
  }
};

export const autoBadge = (id) => id in AUTO;
export const earnedBadges = makeEarnedBadges(BADGES, AUTO);
