// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React, { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { PblMilestoneSchema } from '../shared/pblUnitSchema.js';
import {
  resolveInteractiveStagePack,
  getInteractiveProgramPack,
  hasInteractiveExperience,
  INTERACTIVE_PROGRAM_PACKS,
  CREATIVE_TOOL_CATALOG
} from '../src/features/pbl/programs/ecocoolInteractive.js';
import { PROGRAMS } from '../src/features/pbl/programs/catalog.js';
import {
  PROGRAM_ID as BRAIN_PROGRAM_ID,
  evaluateDopamineLab,
  evaluateSensoryLab,
  evaluateGadgetSpec,
  evaluateFlowTracker,
  earnedBadges as brainEarnedBadges
} from '../src/features/pbl/programs/tools/focusSuperpower.js';
import {
  PROGRAM_ID as NEO_BANGKOK_ID,
  evaluateCityPulse,
  evaluateCitizenDilemmas,
  evaluatePodBuilder,
  evaluateBossGauntlet,
  earnedBadges as neoBangkokEarnedBadges
} from '../src/features/pbl/programs/tools/neoBangkok.js';
import { LIBRARY_PROGRAMS } from '../src/features/pbl/programs/libraryProgramsData.js';
import { competencyById } from '../src/features/pbl/content/competencies.js';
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

describe('All built-in PBL programs share the EcoCool Mission Cockpit structure', () => {
  it('registers complete 7-phase interactive packs and phaseTools for all 12 DonPBL programs + Level Up Your Brain', () => {
    const allBuiltIn = [
      ...PROGRAMS,
      {
        id: BRAIN_PROGRAM_ID,
        title: 'Level Up Your Brain',
        phases: ['explore', 'empathise', 'define', 'ideate', 'prototype', 'test', 'showcase'].map((id) => ({ id, title: id }))
      }
    ];
    expect(allBuiltIn).toHaveLength(13);

    const seenQuizIds = new Set();
    for (const p of allBuiltIn) {
      expect(getInteractiveProgramPack(p.id), `pack for ${p.id}`).toBeTruthy();
      expect(hasInteractiveExperience(p), `interactive flag for ${p.id}`).toBe(true);

      const kit = toolkitFor(p.id);
      if (kit) {
        expect(kit.phaseTools, `phaseTools for ${p.id}`).toBeTruthy();
      }

      for (const ph of p.phases) {
        const phId = ph.id || ph.phaseId;
        const resolved = resolveInteractiveStagePack(p, ph);
        expect(resolved, `resolved ${p.id}:${phId}`).toBeTruthy();
        expect(resolved.introHook.length, `introHook ${p.id}:${phId}`).toBeGreaterThan(10);
        expect(resolved.selfPacedSteps?.guided?.length, `guided ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        expect(resolved.selfPacedSteps?.standard?.length, `standard ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        expect(resolved.selfPacedSteps?.stretch?.length, `stretch ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        expect(resolved.academicConnections?.length, `academicConnections ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        expect(resolved.creativeTools?.length, `creativeTools ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        expect(resolved.aiCoachPrompts?.length, `aiCoachPrompts ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        if (!['ecocool-smart-garden-2026', 'hex-city-thailand-2026', BRAIN_PROGRAM_ID].includes(p.id)) {
          expect(resolved.videoSpotlight?.keyTakeaways?.length, `videoSpotlight ${p.id}:${phId}`).toBeGreaterThanOrEqual(3);
          expect(resolved.selfPacedSteps?.guided?.length, `guided ${p.id}:${phId}`).toBeGreaterThanOrEqual(3);
          expect(resolved.selfPacedSteps?.standard?.length, `standard ${p.id}:${phId}`).toBeGreaterThanOrEqual(3);
          expect(resolved.selfPacedSteps?.stretch?.length, `stretch ${p.id}:${phId}`).toBeGreaterThanOrEqual(3);
          expect(resolved.creativeTools?.length, `creativeTools ${p.id}:${phId}`).toBeGreaterThanOrEqual(2);
          expect(resolved.rubricCriteria?.length, `rubricCriteria ${p.id}:${phId}`).toBeGreaterThanOrEqual(2);
          expect(resolved.aiCoachPrompts?.length, `aiCoachPrompts ${p.id}:${phId}`).toBeGreaterThanOrEqual(2);
        }

        for (const q of resolved.conceptCheck || []) {
          expect(seenQuizIds.has(q.id), `duplicate quiz id ${q.id}`).toBe(false);
          seenQuizIds.add(q.id);
        }

        if (kit) {
          expect(kit.phaseTools[phId]?.length, `kit.phaseTools ${p.id}:${phId}`).toBeGreaterThanOrEqual(1);
        }
      }
    }
    expect(Object.keys(INTERACTIVE_PROGRAM_PACKS).length).toBeGreaterThanOrEqual(14);
  });

  it('renders InteractiveStagePanel for newly upgraded programs without leaking EcoCool diagrams', () => {
    globalThis.React = React;
    const cases = [
      { id: 'robo-buddy-companion-2026', title: 'Robo-Buddy Companion', phase: { id: 'explore', title: 'Explore: Bipedal Balance' }, expectText: '90° Centered' },
      { id: 'entrepreneurship-product-creation-2026', title: 'Entrepreneurship: Creating a Product', phase: { id: 'test', title: 'Test: Unit Economics' }, expectText: 'Break-Even' },
      { id: 'interstellar-ark-horizon-2026', title: 'Project Exodus', phase: { id: 'define', title: 'Define: Closed-Loop Farming' }, expectText: 'ECLSS' },
      { id: 'storytelling-genesis-2026', title: 'Project Genesis Engine', phase: { id: 'prototype', title: 'Prototype: Storyboards' }, expectText: '30+ Frames' }
    ];
    for (const c of cases) {
      const html = renderToString(
        createElement(InteractiveStagePanel, {
          program: { id: c.id, title: c.title },
          phase: c.phase,
          uid: 'learner-test-1',
          kit: toolkitFor(c.id),
          tools: { data: () => null, save: () => {}, readOnly: false }
        })
      );
      expect(html, `cockpit for ${c.id}`).toContain('Discover &amp; Check');
      expect(html, `cockpit for ${c.id}`).toContain('Hands-On Lab');
      expect(html, `cockpit for ${c.id}`).toContain('SPARK Quest Tools');
      expect(html, `cockpit for ${c.id}`).toContain('Submit &amp; Level Up');
      expect(html, `diagram for ${c.id}`).toContain(c.expectText);
      expect(html, `no EcoCool bleed for ${c.id}`).not.toContain('Bare Asphalt');
    }
  });

  it('synthesizes a valid Mission Cockpit pack for custom programs with no phase.interactive', () => {
    const customProgram = { id: 'custom-solar-boat-99', title: 'Solar Boat Challenge', theme: 'Clean Marine Tech', phases: [{ id: 'explore', title: 'Explore: Hull Buoyancy' }] };
    const resolved = resolveInteractiveStagePack(customProgram, customProgram.phases[0]);
    expect(resolved).toBeTruthy();
    expect(resolved.selfPacedSteps.guided.length).toBeGreaterThanOrEqual(3);
    expect(resolved.creativeTools.length).toBeGreaterThanOrEqual(2);
    expect(hasInteractiveExperience(customProgram)).toBe(true);

    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: customProgram,
        phase: customProgram.phases[0],
        uid: 'learner-custom-1'
      })
    );
    expect(html).toContain('4-Step Mission Flow');
    expect(html).not.toContain('Bare Asphalt');
  });
});

describe('Neo-Bangkok 2040: 14-Week Gamified Future City Architects (ages 12–16)', () => {
  it('registers the 14-week, 14-challenge course at the end of LIBRARY_PROGRAMS with valid competencies', () => {
    const prog = LIBRARY_PROGRAMS.find((p) => p.id === NEO_BANGKOK_ID);
    expect(prog).toBeTruthy();
    expect(LIBRARY_PROGRAMS[0].id).toBe(BRAIN_PROGRAM_ID);
    expect(prog.durationWeeks).toBe(14);
    expect(prog.ageBand).toBe('12-16');
    expect(prog.phases).toHaveLength(7);
    expect(prog.sessions).toHaveLength(14);
    for (const ph of prog.phases) {
      for (const cid of ph.competencies || []) {
        expect(competencyById(cid), `competency ${cid}`).not.toBeNull();
      }
    }
  });

  it('evaluates all 4 gamified simulators and unlocks all 4 auto-earned badges', () => {
    const kit = toolkitFor(NEO_BANGKOK_ID);
    expect(kit).toBeTruthy();
    expect(kit.tools).toHaveLength(4);
    expect(kit.badges).toHaveLength(4);
    expect(kit.levels).toHaveLength(5);

    const pulseState = { shadeTreePct: 45, solarRoofPct: 60, spongeParkPct: 30, urbanFarmPct: 20, nightCooling: true };
    const pulse = evaluateCityPulse(pulseState);
    expect(pulse.meetsTarget).toBe(true);
    expect(pulse.districtTempC).toBeLessThanOrEqual(30);
    expect(pulse.budgetUsedPct).toBeLessThanOrEqual(100);

    const dilemmaState = { choices: { 'night-vendor': 'b', 'commuter-teen': 'b', 'elder-canal': 'a', 'gamer-maker': 'a' } };
    const dilemma = evaluateCitizenDilemmas(dilemmaState);
    expect(dilemma.meetsTarget).toBe(true);
    expect(dilemma.trustScore).toBeGreaterThanOrEqual(70);
    expect(dilemma.budgetUsedPct).toBeLessThanOrEqual(100);

    const podState = { footprintMm: 150, stiltHeightMm: 30, wallMm: 2.6, coolRoof: true, rainCatcher: true, solarCanopy: true, wheelchairRamp: true };
    expect(evaluatePodBuilder(podState).readyFor3d).toBe(true);

    const bossState = { heatDefense: 'smart', floodDefense: 'smart', gridDefense: 'smart', backupBatteryPct: 65, emergencySpongePct: 60 };
    const boss = evaluateBossGauntlet(bossState);
    expect(boss.roundsWon).toBe(3);
    expect(boss.meetsTarget).toBe(true);

    const badges = neoBangkokEarnedBadges({
      tools: {
        'city-pulse': pulseState,
        'citizen-dilemma': dilemmaState,
        'pod-builder': podState,
        'boss-gauntlet': bossState
      }
    });
    expect(badges).toHaveLength(4);
  });

  it('wires all 7 Mission Cockpit stages, embedded 3D labs, and Neo-Bangkok SVG with zero EcoCool bleed', () => {
    const pack = getInteractiveProgramPack(NEO_BANGKOK_ID);
    expect(pack).toBeTruthy();
    const prog = LIBRARY_PROGRAMS.find((p) => p.id === NEO_BANGKOK_ID);
    const kit = toolkitFor(NEO_BANGKOK_ID);
    const seen = new Set();

    for (const ph of prog.phases) {
      const resolved = resolveInteractiveStagePack(prog, ph);
      expect(resolved, `stage ${ph.phaseId}`).toBeTruthy();
      expect(kit.phaseTools[ph.phaseId]?.length, `phaseTools ${ph.phaseId}`).toBeGreaterThanOrEqual(1);
      for (const q of resolved.conceptCheck || []) {
        expect(seen.has(q.id)).toBe(false);
        seen.add(q.id);
      }
    }
    expect(resolveInteractiveStagePack(prog, prog.phases[0]).embeddedSteamLab?.id).toBe('phase1');
    expect(resolveInteractiveStagePack(prog, prog.phases[2]).embeddedSteamLab?.id).toBe('hexgrid');
    expect(resolveInteractiveStagePack(prog, prog.phases[4]).embeddedSteamLab?.id).toBe('coding');

    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: prog,
        phase: prog.phases[0],
        uid: 'learner-nb-1',
        kit,
        tools: { data: () => null, save: () => {}, readOnly: false }
      })
    );
    expect(html).toContain('14 Weeks · 14 Challenges · 4 Badges · 5 XP Levels');
    expect(html).toContain('3D Urban Heat Island Designer');
    expect(html).not.toContain('Bare Asphalt');
  });
});

it('opens the Passion planner on the first investigation and adapts after feedback', () => {
  const programId = 'passion-project-blueprint-2026';
  const next = submissions => buildPersonalizedLearningMap({courses:[{programId}], submissions}).weeklyMission.steps[1];
  expect(next([]).detail).toContain('15-minute');
  expect(next([{programId,status:'approved'}]).detail).toContain('second audience');
  globalThis.React = React;
  const html = renderToString(createElement(InteractiveStagePanel, {
    program:{id:programId, title:'Passion Project'}, phase:{id:'explore',title:'Explore'}, uid:'demo'
  }));
  expect(html).toContain('Add plan to my reflection');
  expect(html).toContain('How will I know it helps?');
});

it('keeps the requested revision in its own class when the coach omits a phase', () => {
  const programId = 'hex-city-thailand-2026';
  const courses = [{programId:'ecocool-smart-garden-2026',summary:{next:{phaseId:'define'}}},
    {program:{id:programId,title:'Hex-City'},summary:{next:{phaseId:'test'}}}];
  const map = buildPersonalizedLearningMap({courses,submissions:[{programId,status:'revision_requested'}]});
  expect(map.focusProgramTitle).toBe('Hex-City');
  expect(map.weeklyMission.steps[1].href).toContain('hex-city-thailand-2026/plan/test');
});
