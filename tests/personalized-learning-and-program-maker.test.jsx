// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React, { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { PblMilestoneSchema } from '../shared/pblUnitSchema.js';
import {
  resolveInteractiveStagePack,
  getInteractiveProgramPack,
  CREATIVE_TOOL_CATALOG
} from '../src/features/pbl/programs/ecocoolInteractive.js';
import {
  PROGRAM_ID as BRAIN_PROGRAM_ID,
  evaluateDopamineLab,
  evaluateSensoryLab,
  evaluateGadgetSpec,
  evaluateFlowTracker,
  earnedBadges as brainEarnedBadges
} from '../src/features/pbl/programs/tools/focusSuperpower.js';
import { toolkitFor } from '../src/features/pbl/programs/tools/index.js';
import { InteractiveStagePanel } from '../src/features/pbl/programs/InteractiveStagePanel.jsx';
import { buildPersonalizedLearningMap } from '../src/features/dashboard/personalizedLearningMap.js';
import { PersonalizedMissionCard } from '../src/features/dashboard/PersonalizedMissionCard.jsx';
import { newProject, addEvidence } from '../src/features/pbl/engine/pblProject.js';

describe('Reusable Interactive PBL Architecture & Program Maker Schema', () => {
  it('validates coach-authored interactive stage blocks in PblMilestoneSchema while staying backwards-compatible', () => {
    const legacy = PblMilestoneSchema.parse({ stageNumber: 1, title: 'Legacy Stage' });
    expect(legacy.interactive).toBeUndefined();

    const rich = PblMilestoneSchema.parse({
      stageNumber: 2,
      title: 'Prototype Solar Filter',
      interactive: {
        introHook: 'Build a low-cost Bangkok water filter.',
        selfPacedSteps: {
          guided: ['Step 1: Sketch', 'Step 2: Model in TinkerStudio'],
          standard: ['Model and test filter flow rate'],
          stretch: ['Optimize multi-layer biochar pressure drop']
        },
        academicConnections: [
          { subject: 'Mathematics', topic: 'Flow Rate Ratios', edmentumKeywords: ['math', 'ratio'], coachFallbackGuide: 'Compute L/min.' }
        ],
        creativeTools: [CREATIVE_TOOL_CATALOG[0]],
        rubricCriteria: [{ pillar: 'project', criterion: 'Watertight Seal', target: 'Zero leaks over 10 min' }],
        aiCoachPrompts: ['Give me a hint on calculating flow rate per minute.']
      }
    });
    expect(rich.interactive.creativeTools[0].toolKind).toBe('tinker');
    expect(rich.interactive.rubricCriteria[0].pillar).toBe('project');
  });

  it('supports a 2nd existing Bangkok PBL program (Hex-City Thailand) across all 7 stages', () => {
    const pack = getInteractiveProgramPack('hex-city-thailand-2026');
    expect(pack).toBeTruthy();
    for (const ph of ['explore', 'empathise', 'define', 'ideate', 'prototype', 'test', 'share']) {
      const resolved = resolveInteractiveStagePack({ id: 'hex-city-thailand-2026', title: 'Hex-City Thailand' }, { id: ph, title: ph });
      expect(resolved, `Hex-City phase ${ph}`).toBeTruthy();
      expect(resolved.selfPacedSteps.guided.length).toBeGreaterThan(0);
    }

    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: { id: 'hex-city-thailand-2026', title: 'Hex-City Thailand: Modular Resilient Floating City' },
        phase: { id: 'explore', title: 'Explore: Buoyancy & Modular Hexagons' },
        uid: 'learner-bkk-2'
      })
    );
    expect(html).toContain('Open Hex-Grid Floating City Lab');
    expect(html).toContain('Model Hex Connector in 3D TinkerStudio');
    expect(html).toContain('1:2500');
  });

  it('resolves custom coach-authored Program Maker stages with zero hardcoded program IDs', () => {
    const customStage = {
      id: 'stage-custom-1',
      title: 'Custom Bioplastics Lab',
      interactive: {
        introHook: 'Turn tapioca starch into biodegradable packaging in Bangkok.',
        selfPacedSteps: { guided: ['Measure 30g starch'], standard: ['Compare 3 ratios'], stretch: ['Measure tensile strength'] },
        academicConnections: [{ subject: 'Chemistry', topic: 'Polymer Cross-linking', edmentumKeywords: ['chemistry'], coachFallbackGuide: 'Compare glycerin ratios.' }],
        creativeTools: [CREATIVE_TOOL_CATALOG[1]],
        rubricCriteria: [{ pillar: 'knowledge', criterion: 'Ratio Accuracy', target: 'Exact mass logging' }],
        aiCoachPrompts: ['Why does glycerin make bioplastic more flexible?']
      }
    };
    const resolved = resolveInteractiveStagePack({ id: 'custom-coach-unit-99', title: 'Bioplastics' }, customStage);
    expect(resolved.introHook).toContain('tapioca starch');
    expect(resolved.creativeTools[0].toolKind).toBe('canva');
    expect(resolved.rubricCriteria[0].criterion).toBe('Ratio Accuracy');
  });

  it('deduplicates Mastery Portfolio evidence by sourceKey instead of creating duplicate entries', () => {
    let proj = newProject('term-1');
    const first = addEvidence(proj, {
      sourceKey: 'ecocool-smart-garden-2026:prototype:tinker:box1',
      phase: 'prototype',
      kind: 'media',
      title: 'EcoCool Box v1',
      body: 'Initial mesh'
    });
    expect(first.error).toBeUndefined();
    proj = first.project;
    expect(proj.evidence).toHaveLength(1);

    const second = addEvidence(proj, {
      sourceKey: 'ecocool-smart-garden-2026:prototype:tinker:box1',
      phase: 'prototype',
      kind: 'media',
      title: 'EcoCool Box v2 (Drip Lip Added)',
      body: 'Mesh score 98/100'
    });
    expect(second.error).toBeUndefined();
    expect(second.project.evidence).toHaveLength(1);
    expect(second.project.evidence[0].title).toBe('EcoCool Box v2 (Drip Lip Added)');
  });
});

describe('Personalized Learning Map & Weekly Learning Mission', () => {
  it('connects evidence, competency gaps, interests, pace, Edmentum fallback, and My Universe', () => {
    const proj = newProject('term-1');
    const mapCity = buildPersonalizedLearningMap({
      project: proj,
      interests: ['floating city', 'water engineering'],
      learningMode: 'guided',
      evidenceMode: 'visual_poster',
      edmentum: { providerStatus: 'not_connected', enrolledClasses: [] }
    });
    expect(mapCity.focusProgramId).toBe('hex-city-thailand-2026');
    expect(mapCity.competencyGaps).toHaveLength(3);
    expect(mapCity.weeklyMission.steps).toHaveLength(4);
    expect(mapCity.weeklyMission.steps[0].detail).toContain('Coach-managed study fallback');

    const mapConnected = buildPersonalizedLearningMap({
      project: proj,
      interests: ['gardens'],
      learningMode: 'stretch',
      edmentum: {
        providerStatus: 'connected',
        enrolledClasses: [{ classId: 77, courseName: 'Grade 8 Integrated Science' }]
      }
    });
    expect(mapConnected.focusProgramId).toBe('ecocool-smart-garden-2026');
    expect(mapConnected.weeklyMission.steps[0].title).toContain('Grade 8 Integrated Science');

    globalThis.React = React;
    const html = renderToString(
      createElement(PersonalizedMissionCard, { project: proj, interests: ['gardens'] })
    );
    expect(html).toContain('Personalized Learning Map');
    expect(html).toContain('Priority Competency Growth');
    expect(html).toContain('Explore My Universe STEM Challenges');
  });
});

describe('2e Flagship PBL Program: Level Up Your Brain (ADHD, Dyslexia & Gaming Superpower)', () => {
  it('registers all 4 deterministic 2e interactive labs and auto-earned badges', () => {
    const kit = toolkitFor(BRAIN_PROGRAM_ID);
    expect(kit).toBeTruthy();
    expect(kit.tools).toHaveLength(4);
    expect(kit.badges).toHaveLength(4);

    const balanced = evaluateDopamineLab({ sleepHours: 8.5, scrollMinutes: 15, gamingMinutes: 90, sprintMinutes: 10, lootBoxTriggers: false, windDownBreak: true });
    expect(balanced.meetsTarget).toBe(true);
    expect(balanced.crashRisk).toBe('Low');

    const calmRead = evaluateSensoryLab({ letterSpacingEm: 0.06, lineHeight: 1.8, chunkChars: 55, tint: 'warm_cream', audioAssist: true });
    expect(calmRead.meetsComfortTarget).toBe(true);

    const totem = evaluateGadgetSpec({ baseMm: 78, heightMm: 65, tactileGrip: true, visualTimerSlot: true, zeroPhoneScreen: true, microbitDock: true });
    expect(totem.readyFor3d).toBe(true);

    const flow = evaluateFlowTracker({ sleepHoursNight: 8.5, gamingHoursWeek: 20, targetGamingHoursWeek: 12, sprintsPerWeek: 10, avgFocusMinPerSprint: 15 });
    expect(flow.reclaimedHoursWeek).toBe(8);
    expect(flow.reclaimedHoursYear).toBe(416);
    expect(flow.meetsBalanceTarget).toBe(true);

    const badges = brainEarnedBadges({
      tools: {
        'dopamine-lab': { sleepHours: 8.5, scrollMinutes: 15, gamingMinutes: 90, sprintMinutes: 10, lootBoxTriggers: false, windDownBreak: true },
        'sensory-lab': { letterSpacingEm: 0.06, lineHeight: 1.8, chunkChars: 55, tint: 'warm_cream', audioAssist: true },
        'gadget-spec': { baseMm: 78, heightMm: 65, tactileGrip: true, visualTimerSlot: true, zeroPhoneScreen: true, microbitDock: true },
        'flow-tracker': { sleepHoursNight: 8.5, gamingHoursWeek: 20, targetGamingHoursWeek: 12, sprintsPerWeek: 10, avgFocusMinPerSprint: 15 }
      }
    });
    expect(badges).toHaveLength(4);
  });

  it('links all 7 stages across My Universe, Maths Lab, Edmentum, 3D TinkerStudio, Micro:bit, Canva & STEAM Labs with 2e Calm UI', () => {
    const pack = getInteractiveProgramPack(BRAIN_PROGRAM_ID);
    expect(pack).toBeTruthy();

    const expectedTools = {
      explore: 'universe',
      empathise: 'canva',
      define: 'edmentum',
      ideate: 'tinker',
      prototype: 'microbit',
      test: 'plantLab',
      showcase: 'canva'
    };
    for (const [phaseId, expectedToolKind] of Object.entries(expectedTools)) {
      const stage = resolveInteractiveStagePack({ id: BRAIN_PROGRAM_ID, title: 'Level Up Your Brain' }, { id: phaseId, title: phaseId });
      expect(stage, `phase ${phaseId}`).toBeTruthy();
      expect(stage.creativeTools.some((t) => t.toolKind === expectedToolKind)).toBe(true);
    }

    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: { id: BRAIN_PROGRAM_ID, title: 'Level Up Your Brain: Focus, Dyslexia & Gaming Superpower' },
        phase: { id: 'explore', title: 'Explore: Hack the Dopamine Loop' },
        uid: 'learner-2e-1'
      })
    );
    expect(html).toContain('Read Aloud');
    expect(html).toContain('Easy-Read');
    expect(html).toContain('5-Min Sprint');
    expect(html).toContain('Play a Mission in My Universe');
  });
});

it('prioritizes revision over transfer, and changes the investigation after review', () => {
  const programId = 'hex-city-thailand-2026';
  const base = {courses:[{programId}], learningMode:'guided'};
  const next = data => buildPersonalizedLearningMap({...base,...data}).weeklyMission.steps[1];
  expect(next({universeCompletedCount:2}).title).toMatch(/Universe/);
  expect(next({verifiedCompetencies:['ctps-01']}).title).toMatch(/new situation/);
  const revision = next({verifiedCompetencies:['ctps-01'], submissions:[{programId, status:'revision_requested', milestoneTitle:'Hull',coachFeedback:'Compare both loads'}]});
  expect(revision.detail).toBe('Compare both loads');
  expect(revision.href).toContain(programId);
});
