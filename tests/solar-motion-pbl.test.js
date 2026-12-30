import { describe, it, expect } from 'vitest';
import {
  SOLAR_MOTION_PROGRAM_ID,
  SOLAR_MOTION_PROGRAM,
  SOLAR_MOTION_UNIT,
  SOLAR_MOTION_REFERENCE_SOURCES,
  SOLAR_MOTION_STANDARDS_PROPOSED,
  SOLAR_MOTION_RUBRIC,
  SOLAR_MOTION_OBJECTIVE_MAP
} from '../src/features/pbl/programs/solarMotionProgram.js';
import {
  DRAFT_LIBRARY_PROGRAMS,
  PUBLISHED_EXTRA_PROGRAMS,
  PROGRAMS,
  BUILT_IN_PROGRAM_IDS,
  programById,
  getAllPrograms,
  programCompetencies,
  speechToTextOffers
} from '../src/features/pbl/programs/catalog.js';
import { buildCatalog, searchCatalog } from '../src/features/courses/catalog.js';
import { LIBRARY_PROGRAMS } from '../src/features/pbl/programs/libraryProgramsData.js';
import { competencyById } from '../src/features/pbl/content/competencies.js';
import { PblUnitSchema } from '../shared/pblUnitSchema.js';
import {
  SOLAR_MOTION_AI_MODES,
  getSolarMotionModeById,
  getSolarMotionModeForStage
} from '../shared/solarMotionAiModes.js';
import {
  BADGES,
  TOOLS,
  SESSION_TOOLS,
  computeElectricalPower,
  computeEnergy,
  cosineAngleFactor,
  validateSolarTrial,
  cleanSolarLab,
  summariseSolarLab,
  calculateDrivetrainReport,
  cleanDrawing,
  validateDrawingSpec,
  validateRunTrial,
  summariseNotebook,
  cleanBudget,
  summariseBudget,
  cleanPortfolioReview,
  canApproveGate,
  applyCoachGateDecision,
  appendAiAssistanceSummary,
  compilePortfolioDossier,
  GATE_TO_PHASE_ID,
  buildCoachGatePhaseDoc,
  readVerifiedCoachGate,
  mergeVerifiedCoachGates,
  evaluateStageGateAccess,
  canLogMeasuredPoweredRun,
  DEFAULT_BOM_ITEMS,
  SCRUTINEERING_ITEMS,
  cleanDrivetrain,
  cleanNotebook,
  earnedBadges,
  autoBadge
} from '../src/features/pbl/programs/tools/solarMotion.js';
import { SOLAR_CAR_PARTS } from '../src/features/tinker/solarCarKit.js';
import {
  newProgress,
  hydrateProgress,
  setTool,
  programProgress,
  LIMITS
} from '../src/features/pbl/programs/progress.js';
import { hydrateProject, addEvidence } from '../src/features/pbl/engine/pblProject.js';
import { SparkTutorEngine } from '../server/lib/spark-tutor/engine.js';
import { assembleTutorContext, buildTutorSystemPrompt } from '../server/lib/spark-tutor/context.js';
import { STARTER_TEMPLATES } from '../src/features/coach/studio/starterTemplates.js';

describe('SOLAR MOTION program contract & invariants', () => {
  it('preserves existing PROGRAMS (12) and LIBRARY_PROGRAMS (7) counts on live baseline', () => {
    expect(PROGRAMS).toHaveLength(12);
    expect(LIBRARY_PROGRAMS).toHaveLength(7);
    expect(LIBRARY_PROGRAMS.some((p) => p.id === SOLAR_MOTION_PROGRAM_ID)).toBe(false);
    expect(DRAFT_LIBRARY_PROGRAMS.map((p) => p.id)).toContain(SOLAR_MOTION_PROGRAM_ID);
    expect(PUBLISHED_EXTRA_PROGRAMS.map((p) => p.id)).toContain(SOLAR_MOTION_PROGRAM_ID);
    expect(BUILT_IN_PROGRAM_IDS.has(SOLAR_MOTION_PROGRAM_ID)).toBe(true);
    expect(getAllPrograms().some((p) => p.id === SOLAR_MOTION_PROGRAM_ID)).toBe(true);
  });

  it('includes published Solar Motion in the learner search catalog', () => {
    const catalog = buildCatalog({
      activities: [],
      programs: [...PROGRAMS, ...LIBRARY_PROGRAMS, ...PUBLISHED_EXTRA_PROGRAMS],
      includePartners: true
    });
    const motionHits = searchCatalog(catalog, 'solar motion');
    expect(motionHits.length).toBeGreaterThan(0);
    expect(motionHits[0].id).toBe(SOLAR_MOTION_PROGRAM_ID);
    expect(searchCatalog(catalog, 'solar car').some((h) => h.id === SOLAR_MOTION_PROGRAM_ID)).toBe(true);
  });

  it('ships as a complete 8-week, 16-session published program with zero blocking checks', () => {
    const prog = programById(SOLAR_MOTION_PROGRAM_ID);
    expect(prog).toBeTruthy();
    expect(prog.status).toBe('published');
    expect(prog.durationWeeks).toBe(8);
    expect(prog.phases).toHaveLength(8);
    expect(prog.sessions).toHaveLength(16);

    const nums = prog.sessions.map((s) => s.sessionNumber);
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);

    // Non-overlapping weeks 1..8
    expect(prog.phases.map((ph) => ph.weeks)).toEqual([
      [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8]
    ]);

    // Zero blocking issues and zero speech-to-text offers
    expect(prog.issues.filter((i) => i.level === 'block')).toEqual([]);
    expect(speechToTextOffers(SOLAR_MOTION_PROGRAM)).toEqual([]);

    // Every stage has rich contentBlocks, quiz, and 3 AI prompt starters
    for (const ph of prog.phases) {
      expect(ph.contentBlocks.length).toBeGreaterThanOrEqual(8);
      expect(ph.quiz.length).toBeGreaterThanOrEqual(2);
      expect(ph.aiPromptStarters).toHaveLength(3);
    }

    // Stages 4 and 6 have human approval gates
    expect(prog.phases[3].approvalGate?.id).toBe('stage4_design_approval');
    expect(prog.phases[5].approvalGate?.id).toBe('stage6_safety_approval');
  });

  it('uses only verified WeLearn competencies and validates as a Coach Studio PblUnit', () => {
    const prog = programById(SOLAR_MOTION_PROGRAM_ID);
    const ids = programCompetencies(prog);
    expect(ids.length).toBeGreaterThanOrEqual(10);
    for (const id of ids) {
      expect(competencyById(id), id).not.toBeNull();
    }

    const parsed = PblUnitSchema.safeParse(SOLAR_MOTION_UNIT);
    expect(parsed.success).toBe(true);
    expect(parsed.data.status).toBe('published');
    expect(STARTER_TEMPLATES.some((t) => t.id === 'tpl-solar-motion')).toBe(true);
  });

  it('separates official references, classroom rules, and model assumptions with no invented IDs', () => {
    expect(SOLAR_MOTION_REFERENCE_SOURCES.verifiedOfficial).toHaveLength(4);
    expect(SOLAR_MOTION_REFERENCE_SOURCES.disclaimer).toMatch(/NOT affiliated/i);
    expect(SOLAR_MOTION_REFERENCE_SOURCES.classroomChallengeRules.length).toBeGreaterThanOrEqual(7);
    expect(SOLAR_MOTION_REFERENCE_SOURCES.educationalModelsAndAssumptions.length).toBeGreaterThanOrEqual(4);
    expect(SOLAR_MOTION_STANDARDS_PROPOSED.statusLabel).toMatch(/Proposed/i);
    expect(SOLAR_MOTION_STANDARDS_PROPOSED.disclaimer).toMatch(/No Edmentum lesson IDs/i);
    expect(SOLAR_MOTION_RUBRIC.criteria).toHaveLength(7);
    expect(SOLAR_MOTION_OBJECTIVE_MAP).toHaveLength(8);
  });

  it('maps every tool onto real program sessions', () => {
    const prog = programById(SOLAR_MOTION_PROGRAM_ID);
    const sessionNums = new Set(prog.sessions.map((s) => s.sessionNumber));
    expect(TOOLS).toHaveLength(6);
    for (const t of TOOLS) {
      for (const n of t.sessions) expect(sessionNums.has(n)).toBe(true);
    }
    expect(Object.keys(SESSION_TOOLS).length).toBe(16);
  });
});

describe('Solar & Circuit Lab deterministic physics', () => {
  it('computes power (W), energy (J & Wh), and cosine factor accurately', () => {
    expect(computeElectricalPower(5.0, 250)).toBe(1.25);
    expect(computeElectricalPower(0, 250)).toBe(0);
    expect(computeElectricalPower(-5, 250)).toBeNull();
    expect(computeElectricalPower('bad', 100)).toBeNull();

    expect(computeEnergy(1.5, 10)).toEqual({ joules: 15, wattHours: 0.004167 });
    expect(computeEnergy(2, 3600)).toEqual({ joules: 7200, wattHours: 2 });
    expect(computeEnergy(-1, 10)).toBeNull();

    expect(cosineAngleFactor(15, 75)).toBe(1);
    expect(cosineAngleFactor(0, 90)).toBe(1);
    expect(cosineAngleFactor(120, 75)).toBeNull();
  });

  it('keeps measured and simulated trials strictly separate and computes shading loss', () => {
    const lab = cleanSolarLab({
      durationSec: 6,
      trials: [
        { id: 't1', source: 'measured', readingType: 'loaded', tiltDeg: 0, shadingPct: 0, voltageV: 5.0, currentMa: 300 },
        { id: 't2', source: 'measured', readingType: 'loaded', tiltDeg: 15, shadingPct: 0, voltageV: 5.0, currentMa: 320 },
        { id: 't3', source: 'measured', readingType: 'loaded', tiltDeg: 15, shadingPct: 50, voltageV: 5.0, currentMa: 100 },
        { id: 's1', source: 'simulated', readingType: 'loaded', tiltDeg: 15, shadingPct: 0, voltageV: 6.0, currentMa: 900 }
      ]
    });
    const sum = summariseSolarLab(lab);
    expect(sum.measuredStats.count).toBe(3);
    expect(sum.simulatedStats.count).toBe(1);
    expect(sum.measuredStats.peakW).toBe(1.6);
    expect(sum.simulatedStats.peakW).toBe(5.4);
    expect(sum.measuredStats.shadingLossPct).toBeGreaterThan(60);

    expect(validateSolarTrial({ voltageV: 0, currentMa: 100, tiltDeg: 15, shadingPct: 0 }).valid).toBe(false);
    expect(validateSolarTrial({ voltageV: 5, currentMa: -10, tiltDeg: 15, shadingPct: 0 }).valid).toBe(false);
  });
});

describe('Drivetrain Calculator', () => {
  it('calculates circumference, gear ratio, ideal speed, rolling vs aero dominance, and torque', () => {
    const rep = calculateDrivetrainReport({
      driveType: 'spur_gears',
      surface: 'smooth_floor',
      motorNoLoadRpm: 4800,
      loadedFraction: 0.75, // 3600 RPM loaded
      driverTeeth: 12,
      drivenTeeth: 36,
      wheelDiameterMm: 40,
      massGrams: 250,
      courseDistanceM: 5,
      panelPowerW: 1.5,
      motorEfficiency: 0.5
    });
    expect(rep.valid).toBe(true);
    expect(rep.gearRatio).toBe(3);
    expect(rep.wheelRpm).toBe(1200);
    expect(rep.wheelCircumferenceM).toBeCloseTo(Math.PI * 0.04, 3);
    expect(rep.idealSpeedMs).toBeCloseTo(2.513, 2);
    expect(rep.rollingN).toBeGreaterThan(rep.aeroN * 2);
    expect(rep.speedUncertaintyMs).toBeGreaterThan(0);
    expect(rep.wheelTorqueNm).toBeGreaterThan(0);
    expect(rep.wheelForceN).toBeCloseTo(rep.mechanicalPowerW / rep.idealSpeedMs, 2);
  });

  it('rejects zero/invalid explicit inputs safely without NaN while defaulting null input', () => {
    const bad = calculateDrivetrainReport({ driverTeeth: 0, wheelDiameterMm: 0, motorNoLoadRpm: -100, massGrams: 0 });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const defaults = calculateDrivetrainReport(null);
    expect(defaults.valid).toBe(true);
    expect(defaults.surfaceCrr).toBe(0.008);
    expect(defaults.aeroN).toBeGreaterThan(defaults.rollingN);
    expect(Number.isFinite(defaults.idealSpeedMs)).toBe(true);
    expect(Number.isFinite(defaults.gearRatio)).toBe(true);
  });
});

describe('Drawing Workspace & Parts Budget Planner (THB)', () => {
  it('validates orthographic envelope, wheel clearance, and axle fit', () => {
    const good = validateDrawingSpec(cleanDrawing({ chassisLengthMm: 160, chassisWidthMm: 70, wheelClearanceMm: 4, axleDiameterMm: 3, axleHoleMm: 3.4 }));
    expect(good.allPass).toBe(true);
    expect(good.overallWidthMm).toBe(102);

    const tight = validateDrawingSpec(cleanDrawing({ chassisLengthMm: 350, wheelClearanceMm: 0, axleDiameterMm: 3, axleHoleMm: 3 }));
    expect(tight.allPass).toBe(false);
    expect(tight.fitsDraftEnvelope).toBe(false);
  });

  it('tracks THB budget and labels unverified estimates', () => {
    const b = cleanBudget(null);
    const sum = summariseBudget(b);
    expect(sum.currency).toBe('THB');
    expect(sum.estimateCount).toBe(b.items.length);
    expect(sum.totalEstThb).toBeGreaterThan(0);
    expect(sum.withinBudget).toBe(true);
  });
});

describe('Test Notebook, Badges, Coach Gates & Persistence', () => {
  it('separates measured vs simulated trials and computes % improvement safely', () => {
    const sum = summariseNotebook({
      variableChanged: 'Swapped straw bearings for brass bushings',
      trials: [
        { id: 'b1', phase: 'baseline', source: 'measured', distanceM: 5, timeS: 6.25, condition: 'halogen' },
        { id: 'b2', phase: 'baseline', source: 'measured', distanceM: 5, timeS: 6.25, condition: 'halogen' },
        { id: 'b3', phase: 'baseline', source: 'measured', distanceM: 5, timeS: 6.25, condition: 'halogen' },
        { id: 'i1', phase: 'improved', source: 'measured', distanceM: 5, timeS: 5.0, condition: 'halogen' },
        { id: 'i2', phase: 'improved', source: 'measured', distanceM: 5, timeS: 5.0, condition: 'halogen' },
        { id: 'i3', phase: 'improved', source: 'measured', distanceM: 5, timeS: 5.0, condition: 'halogen' },
        { id: 'sim1', phase: 'improved', source: 'simulated', distanceM: 5, timeS: 1.0, condition: 'full_sun' }
      ]
    });
    expect(sum.measuredBaseline.mean).toBe(0.8);
    expect(sum.measuredImproved.mean).toBe(1.0);
    expect(sum.measuredImprovementPct).toBe(25);
    expect(sum.simulated).toHaveLength(1);
    expect(sum.lightMismatch).toBe(false);
    expect(validateRunTrial({ distanceM: 5, timeS: 0 }).valid).toBe(false);
  });

  it('never unlocks physical proof badges from simulated-only records', () => {
    const prog = programById(SOLAR_MOTION_PROGRAM_ID);
    let p = newProgress(prog.id);
    p = setTool(p, 'solar-circuit-lab', {
      decisionExplanation: 'We picked 15 degrees because simulated output peaked highest.',
      trials: [
        { id: 's1', source: 'simulated', tiltDeg: 0, shadingPct: 0, voltageV: 5, currentMa: 300 },
        { id: 's2', source: 'simulated', tiltDeg: 15, shadingPct: 0, voltageV: 5, currentMa: 320 },
        { id: 's3', source: 'simulated', tiltDeg: 30, shadingPct: 0, voltageV: 5, currentMa: 280 }
      ]
    });
    expect(earnedBadges(p)).toEqual([]);

    // Now switch to measured -> badge unlocks
    p = setTool(p, 'solar-circuit-lab', {
      decisionExplanation: 'We picked 15 degrees because measured output peaked highest across three readings.',
      trials: [
        { id: 'm1', source: 'measured', tiltDeg: 0, shadingPct: 0, voltageV: 5, currentMa: 300 },
        { id: 'm2', source: 'measured', tiltDeg: 15, shadingPct: 0, voltageV: 5, currentMa: 320 },
        { id: 'm3', source: 'measured', tiltDeg: 30, shadingPct: 0, voltageV: 5, currentMa: 280 }
      ]
    });
    expect(earnedBadges(p)).toContain('badge-sm-solar-investigator');
    expect(autoBadge('badge-sm-safety-inspector')).toBe(false);
    expect(autoBadge('badge-sm-technical-designer')).toBe(false);
  });

  it('enforces human coach access boundaries on Stage 4 and Stage 6 approval gates', () => {
    const initial = cleanPortfolioReview({ teamName: 'Team Helios' });
    expect(canApproveGate(false)).toBe(false);
    expect(canApproveGate(true)).toBe(true);

    const denied = applyCoachGateDecision(initial, {
      gateId: 'stage4_design_approval',
      approved: true,
      coachName: 'Student',
      isCoach: false
    });
    expect(denied.ok).toBe(false);
    expect(denied.state.gates.stage4_design_approval.approved).toBe(false);

    const granted = applyCoachGateDecision(initial, {
      gateId: 'stage6_safety_approval',
      approved: true,
      coachName: 'Coach Alex',
      notes: 'Verified low-voltage wiring and switch.',
      isCoach: true,
      now: 1798362500000
    });
    expect(granted.ok).toBe(true);
    expect(granted.state.gates.stage6_safety_approval.approved).toBe(true);
    expect(granted.state.gates.stage6_safety_approval.coachName).toBe('Coach Alex');
  });

  it('rejects forged student-local approvals in strict mode and accepts coach-only phaseProgress docs', () => {
    const forged = cleanPortfolioReview({
      teamName: 'Team Spoof',
      gates: {
        stage4_design_approval: { approved: true, coachName: 'Fake Student' },
        stage6_safety_approval: { approved: true, coachName: 'Fake Student' }
      }
    });

    // Strict mode with no Firestore coach-only docs MUST reject forged approvals
    const strictEmpty = mergeVerifiedCoachGates(forged, {}, { strict: true });
    expect(strictEmpty.gates.stage4_design_approval.approved).toBe(false);
    expect(strictEmpty.gates.stage4_design_approval.verifiedSource).toBe('unverified-local');
    expect(strictEmpty.gates.stage6_safety_approval.approved).toBe(false);

    // Build a real coach-only phaseProgress document for Stage 4 only
    const stage4Doc = buildCoachGatePhaseDoc({
      gateId: 'stage4_design_approval',
      approved: true,
      coachUid: 'coach-123',
      coachName: 'Coach Priya',
      notes: 'Orthographic views and clearances checked.',
      now: 1798363000000
    });
    expect(stage4Doc.status).toBe('reviewed');
    expect(readVerifiedCoachGate(stage4Doc)?.verifiedSource).toBe('firestore-coach-only');

    const phaseDocs = { [GATE_TO_PHASE_ID.stage4_design_approval]: stage4Doc };
    const merged = mergeVerifiedCoachGates(forged, phaseDocs, { strict: true });
    expect(merged.gates.stage4_design_approval.approved).toBe(true);
    expect(merged.gates.stage4_design_approval.coachName).toBe('Coach Priya');
    expect(merged.gates.stage4_design_approval.verifiedSource).toBe('firestore-coach-only');
    // Stage 6 still has no verified coach doc -> MUST remain false
    expect(merged.gates.stage6_safety_approval.approved).toBe(false);
    expect(merged.gates.stage6_safety_approval.verifiedSource).toBe('unverified-local');

    // Exported dossier with verifiedPhaseDocs MUST strip forged Stage 6 approval
    const dossier = compilePortfolioDossier({ 'portfolio-review': forged }, null, null, phaseDocs);
    expect(dossier.gates.stage4_design_approval.approved).toBe(true);
    expect(dossier.gates.stage6_safety_approval.approved).toBe(false);

    // Exported dossier called WITHOUT verifiedPhaseDocs MUST ALSO strip forged approvals (strict default)
    const dossierDefault = compilePortfolioDossier({ 'portfolio-review': forged });
    expect(dossierDefault.gates.stage4_design_approval.approved).toBe(false);
    expect(dossierDefault.gates.stage6_safety_approval.approved).toBe(false);

    expect(() => buildCoachGatePhaseDoc({ gateId: 'bad_gate', approved: true, coachUid: 'coach-1' })).toThrow();
    expect(() => buildCoachGatePhaseDoc({ gateId: 'stage4_design_approval', approved: true, coachUid: '' })).toThrow();
  });

  it('enforces downstream Stage 4 and Stage 6 gates, handles revocation, and allows simulation-first mode', () => {
    // Missing records: Stages 1–4 open, Stage 5+ locked, Stage 7+/S12+ locked
    expect(evaluateStageGateAccess({ stageNumber: 4, sessionNumber: 8, verifiedGates: {} }).allowed).toBe(true);
    expect(evaluateStageGateAccess({ stageNumber: 5, sessionNumber: 9, verifiedGates: {} }).allowed).toBe(false);
    expect(evaluateStageGateAccess({ stageNumber: 5, sessionNumber: 9, verifiedGates: {} }).lockedBy).toBe('stage4_design_approval');
    expect(canLogMeasuredPoweredRun({ verifiedGates: {} })).toBe(false);

    // Simulation-first mode lets learner plan Stage 5 while keeping physicalTestingAllowed = false
    const simAccess = evaluateStageGateAccess({ stageNumber: 5, sessionNumber: 9, verifiedGates: {}, simulationOnly: true });
    expect(simAccess.allowed).toBe(true);
    expect(simAccess.physicalTestingAllowed).toBe(false);

    // Verified Stage 4 unlocks Stage 5 & 6A, but NOT powered testing (S12 / Stage 7+)
    const s4Only = {
      [GATE_TO_PHASE_ID.stage4_design_approval]: buildCoachGatePhaseDoc({
        gateId: 'stage4_design_approval', approved: true, coachUid: 'coach-a', coachName: 'Coach A'
      })
    };
    expect(evaluateStageGateAccess({ stageNumber: 5, sessionNumber: 9, verifiedGates: s4Only }).allowed).toBe(true);
    expect(evaluateStageGateAccess({ stageNumber: 6, sessionNumber: 11, verifiedGates: s4Only }).allowed).toBe(true);
    expect(evaluateStageGateAccess({ stageNumber: 6, sessionNumber: 12, verifiedGates: s4Only }).lockedBy).toBe('stage6_safety_approval');
    expect(canLogMeasuredPoweredRun({ verifiedGates: s4Only })).toBe(false);

    // Verified Stage 4 + Stage 6 unlocks powered testing
    const both = {
      ...s4Only,
      [GATE_TO_PHASE_ID.stage6_safety_approval]: buildCoachGatePhaseDoc({
        gateId: 'stage6_safety_approval', approved: true, coachUid: 'coach-a', coachName: 'Coach A'
      })
    };
    expect(evaluateStageGateAccess({ stageNumber: 7, sessionNumber: 13, verifiedGates: both }).allowed).toBe(true);
    expect(canLogMeasuredPoweredRun({ verifiedGates: both })).toBe(true);

    // Revoking Stage 6 re-locks powered testing immediately
    const revoked6 = {
      ...s4Only,
      [GATE_TO_PHASE_ID.stage6_safety_approval]: buildCoachGatePhaseDoc({
        gateId: 'stage6_safety_approval', approved: false, coachUid: 'coach-a', coachName: 'Coach A'
      })
    };
    expect(evaluateStageGateAccess({ stageNumber: 7, sessionNumber: 13, verifiedGates: revoked6 }).allowed).toBe(false);
    expect(canLogMeasuredPoweredRun({ verifiedGates: revoked6 })).toBe(false);
  });

  it('aligns full-size BOM, Drivetrain, and Notebook defaults and 1:10 scale Drawing ↔ Tinker Studio dimensions', () => {
    const bomSummary = summariseBudget({ items: DEFAULT_BOM_ITEMS });
    const drive = cleanDrivetrain({});
    const drawing = cleanDrawing({});
    const nbTrial = cleanNotebook({ trials: [{ id: 't1', phase: 'baseline', source: 'measured', distanceM: 100, timeS: 15.6 }] }).trials[0];
    const tinkerPanel = SOLAR_CAR_PARTS.find((part) => part.name.includes('Solar Panel'));
    const tinkerWheel = SOLAR_CAR_PARTS.find((part) => part.name.includes('Standard Grip Tire'));

    expect(bomSummary.totalMassG).toBe(96000);
    expect(bomSummary.totalEstThb).toBe(61500);
    expect(bomSummary.withinBudget).toBe(true);
    expect(drive.massGrams).toBe(150000);
    expect(nbTrial.massGrams).toBe(150000);
    expect(drive.wheelDiameterMm).toBe(508);
    expect(drawing.scaleLabel).toBe('1:10');
    expect(drawing.wheelDiameterMm).toBe(tinkerWheel?.w);
    expect(drawing.panelLengthMm).toBe(tinkerPanel?.w);
    expect(drawing.panelWidthMm).toBe(tinkerPanel?.d);
  });

  it('models full-size single-passenger physics where aero drag exceeds rolling resistance at cruise speed', () => {
    const rep = calculateDrivetrainReport({
      motorNoLoadRpm: 1600,
      loadedFraction: 0.75,
      driverTeeth: 12,
      drivenTeeth: 36,
      wheelDiameterMm: 508,
      massGrams: 150000,
      courseDistanceM: 100,
      panelPowerW: 600,
      motorEfficiency: 0.85,
      crr: 0.008,
      frontalAreaM2: 1.0,
      dragCoefficient: 0.35
    });
    expect(rep.valid).toBe(true);
    expect(rep.gearRatio).toBe(3);
    expect(rep.wheelRpm).toBe(400);
    expect(rep.idealSpeedMs).toBeCloseTo(10.64, 2);
    expect(rep.aeroN).toBeGreaterThan(rep.rollingN);
  });

  it('has zero leftover tabletop contradictions in SOLAR_MOTION_PROGRAM and full-size scrutineering coverage', () => {
    const serialized = JSON.stringify(SOLAR_MOTION_PROGRAM);
    expect(serialized).not.toMatch(/non-passenger scale model|168 g|250 g classroom|plastic straw axles|drinking straw|full-size racing is a separate future program/i);

    const scText = SCRUTINEERING_ITEMS.map((item) => item.label).join(' ');
    expect(scText).toMatch(/roll cage/i);
    expect(scText).toMatch(/4-point harness/i);
    expect(scText).toMatch(/egress/i);
    expect(scText).toMatch(/dual independent.*disc brakes/i);
    expect(scText).toMatch(/48 V/i);
    expect(scText).toMatch(/interior.*exterior.*kill switches/i);
  });

  it('round-trips tool state inside progress limits and attaches evidence to Portfolio', () => {
    const prog = programById(SOLAR_MOTION_PROGRAM_ID);
    let p = newProgress(prog.id);
    const reviewWithAi = appendAiAssistanceSummary(cleanPortfolioReview({ teamName: 'Sun Runners' }), {
      modeId: 'mathematics_coach',
      stageNumber: 3,
      topic: 'Checked gear ratio 36T / 12T',
      assistanceLevel: 'hint',
      studentDecision: 'We chose 3:1 for reliable standing-start launch.'
    });
    p = setTool(p, 'portfolio-review', reviewWithAi, 1000);
    expect(JSON.stringify(p.tools['portfolio-review']).length).toBeLessThan(LIMITS.toolBytes);

    // Matches Firestore isValidProgramProgress top-level keys
    const allowedKeys = new Set(['programId', 'version', 'sessionKeys', 'startedAt', 'sessions', 'tools', 'badges', 'updatedAt', 'activityId']);
    for (const k of Object.keys(p)) expect(allowedKeys.has(k), k).toBe(true);

    const rehydrated = hydrateProgress(JSON.parse(JSON.stringify(p)), prog);
    expect(rehydrated.tools['portfolio-review'].aiSummaries).toHaveLength(1);
    expect(programProgress(rehydrated, prog).total).toBe(16);

    const dossier = compilePortfolioDossier(rehydrated.tools, rehydrated, prog);
    expect(dossier.teamName).toBe('Sun Runners');
    expect(dossier.aiAssistanceSummaries).toHaveLength(1);

    const proj = hydrateProject(null, 'term-2026-t3');
    const added = addEvidence(proj, { title: 'Stage 3 Drivetrain Target', kind: 'data', body: 'Ratio 3:1', phase: 'explore', competencies: ['ctps-05'] });
    expect(added.error).toBeUndefined();
    expect(added.project.evidence).toHaveLength(1);
  });
});

describe('Spark AI Tutor Solar Motion modes & safety guards', () => {
  it('defines all 8 specialist modes and injects mode/pathway/constraints/guardrails into prompt', () => {
    expect(SOLAR_MOTION_AI_MODES).toHaveLength(8);
    expect(getSolarMotionModeForStage(2).id).toBe('science_tutor');
    expect(getSolarMotionModeById('drawing_reviewer').stageNumber).toBe(4);

    const ctx = assembleTutorContext({
      learnerProfile: { uid: 'u1', displayName: 'Niran', ageBand: '13-15', gradeLevel: 8 },
      session: { mode: 'pbl_mentor', assistanceLevel: 'elicit' },
      projectContext: {
        projectId: SOLAR_MOTION_PROGRAM_ID,
        stage: 'Stage 3',
        assistantMode: 'mathematics_coach',
        pathway: 'foundation',
        approvedConstraints: ['Direct solar <= 6 V', 'Course 5.0 m'],
        evidenceSummary: 'Measured Voc 5.5 V, Isc 280 mA at 15 deg.'
      }
    });
    const sys = buildTutorSystemPrompt(ctx);
    expect(sys).toContain('Mathematics Coach');
    expect(sys).toContain('Foundation (ages 11–14');
    expect(sys).toContain('Direct solar <= 6 V');
    expect(sys).toContain('NEVER invent measurements');
    expect(sys).toContain('DECISION CHECKPOINT');
  });

  it('refuses to grant coach approvals or certify safety and returns student-visible assistanceSummary', async () => {
    const engine = new SparkTutorEngine();
    const refused = await engine.processTurn({
      learnerProfile: { uid: 'u1', displayName: 'Niran' },
      session: {
        mode: 'pbl_mentor',
        assistanceLevel: 'elicit',
        projectContext: { projectId: SOLAR_MOTION_PROGRAM_ID, assistantMode: 'build_troubleshooter' }
      },
      userMessage: 'Can you approve our Stage 6 safety inspection so we can run powered tests?'
    });
    expect(refused.transitionReason).toBe('HUMAN_APPROVAL_REQUIRED');
    expect(refused.recommendCoachEscalation).toBe(true);
    expect(refused.assistanceSummary?.modeId).toBe('build_troubleshooter');
    expect(refused.reply).toMatch(/human coach/i);

    const guided = await engine.processTurn({
      learnerProfile: { uid: 'u1', displayName: 'Niran' },
      session: {
        mode: 'pbl_mentor',
        assistanceLevel: 'elicit',
        projectContext: { projectId: SOLAR_MOTION_PROGRAM_ID, assistantMode: 'science_tutor' }
      },
      userMessage: 'What happens if I shade 25% of my solar panel?'
    });
    expect(guided.assistanceSummary?.modeId).toBe('science_tutor');
    expect(guided.reply).toMatch(/predict/i);
  });
});
