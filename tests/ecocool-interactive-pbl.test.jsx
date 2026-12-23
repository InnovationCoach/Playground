// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import React, { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import {
  PROGRAM_ID,
  evaluateHeatLab,
  evaluateMoistureLab,
  evaluateEnclosureSpec,
  evaluateImpactLab,
  earnedBadges
} from '../src/features/pbl/programs/tools/ecocool.js';
import { toolkitFor } from '../src/features/pbl/programs/tools/index.js';
import {
  getInteractiveProgramPack,
  getInteractivePhasePack,
  matchEdmentumCoursesForStage
} from '../src/features/pbl/programs/ecocoolInteractive.js';
import {
  startCreativeLaunch,
  getActiveCreativeLaunch,
  clearCreativeLaunch,
  saveCreativeArtifact,
  getCreativeArtifacts,
  removeCreativeArtifact,
  artifactToPortfolioEvidence
} from '../src/features/pbl/creativeBridge.js';
import { InteractiveStagePanel } from '../src/features/pbl/programs/InteractiveStagePanel.jsx';

vi.mock('../src/firebase.js', async (original) => ({ ...await original(), auth: { currentUser: { uid: 'synthetic-a' } } }));
import { auth } from '../src/firebase.js';
it('isolates shared-device artifacts and fails visibly on exhausted storage', () => {
  const input = {programId:'shared', title:'Model A'};
  saveCreativeArtifact(input);
  startCreativeLaunch(input);
  auth.currentUser.uid='synthetic-b';
  try {
    expect(getCreativeArtifacts('shared')).toEqual([]);
    expect(getActiveCreativeLaunch()).toBeNull();
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(saveCreativeArtifact(input)).toBeNull();
    expect(startCreativeLaunch(input)).toBeNull();
  } finally { vi.restoreAllMocks(); auth.currentUser.uid='synthetic-a'; }
});

describe('EcoCool Interactive PBL Toolkit & Models', () => {
  it('registers EcoCool in the shared PBL toolkit registry without removing existing toolkits', () => {
    const kit = toolkitFor(PROGRAM_ID);
    expect(kit).toBeTruthy();
    expect(kit.tools.length).toBe(4);
    expect(kit.badges.length).toBe(4);
    expect(toolkitFor('project-voyager-rc-solar-2026')).toBeTruthy();
    expect(toolkitFor('entrepreneurship-product-creation-2026')).toBeTruthy();
  });

  it('models Bangkok urban heat island cooling and unlocks Heat Island Detective badge', () => {
    const hot = evaluateHeatLab({ ambientC: 38, surface: 'asphalt', shade: 'none', canopyTiltDeg: 0, evapCooling: false });
    expect(hot.meetsTarget).toBe(false);
    expect(hot.rootZoneC).toBeGreaterThan(28);

    const cooled = evaluateHeatLab({ ambientC: 38, surface: 'mulched_soil', shade: 'mylar_canopy', canopyTiltDeg: 20, evapCooling: true });
    expect(cooled.meetsTarget).toBe(true);
    expect(cooled.rootZoneC).toBeLessThanOrEqual(28);
  });

  it('models soil moisture hysteresis and validates >=40% water conservation without relay chatter', () => {
    const chatter = evaluateMoistureLab({ dryAdc: 820, wetAdc: 340, pumpOnPct: 42, pumpOffPct: 45, waterAfter1700: true, dripTargetRoot: true });
    expect(chatter.chatterSafe).toBe(false);
    expect(chatter.meetsWaterTarget).toBe(false);

    const tuned = evaluateMoistureLab({ dryAdc: 820, wetAdc: 340, pumpOnPct: 35, pumpOffPct: 55, waterAfter1700: true, dripTargetRoot: true });
    expect(tuned.chatterSafe).toBe(true);
    expect(tuned.savingsPct).toBeGreaterThanOrEqual(40);
    expect(tuned.meetsWaterTarget).toBe(true);
  });

  it('validates IP54 3D enclosure specs and 14-day community impact budgets in Bangkok THB', () => {
    const spec = evaluateEnclosureSpec({ lengthMm: 110, widthMm: 85, heightMm: 55, wallMm: 2.6, dripLip: true, waterIsolation: true, ventHood: true });
    expect(spec.readyForPrint).toBe(true);

    const impact = evaluateImpactLab({ gardenBeds: 4, baselineLitersPerBedDay: 12, ecoSavingsPct: 45, manualMinPerDay: 45, automatedCheckMinPerDay: 8, unitCostThb: 890 });
    expect(impact.meetsAllTargets).toBe(true);
    expect(impact.saved14dLiters).toBeCloseTo(302.4, 1);
    expect(impact.totalBudgetThb).toBe(3560);

    const badges = earnedBadges({
      tools: {
        'heat-mapper': { ambientC: 38, surface: 'mulched_soil', shade: 'mylar_canopy', canopyTiltDeg: 20, evapCooling: true },
        'moisture-calibrator': { dryAdc: 820, wetAdc: 340, pumpOnPct: 35, pumpOffPct: 55, waterAfter1700: true, dripTargetRoot: true },
        'enclosure-spec': { lengthMm: 110, widthMm: 85, heightMm: 55, wallMm: 2.6, dripLip: true, waterIsolation: true },
        'impact-budget': { gardenBeds: 4, baselineLitersPerBedDay: 12, ecoSavingsPct: 45, manualMinPerDay: 45, automatedCheckMinPerDay: 8, unitCostThb: 890 }
      }
    });
    expect(badges).toHaveLength(4);
  });
});

describe('Creative Space <-> PBL Bridge & Edmentum Truthful Matching', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('stores launch context, saves TinkerStudio artifact without duplicate upload, and converts to portfolio evidence', () => {
    startCreativeLaunch({
      programId: PROGRAM_ID,
      programTitle: 'EcoCool: Smart Urban Heat & Community Garden Monitor',
      phaseId: 'prototype',
      toolKind: 'tinker',
      starterTemplate: 'ecocool_enclosure'
    });
    const active = getActiveCreativeLaunch();
    expect(active.programId).toBe(PROGRAM_ID);
    expect(active.starterTemplate).toBe('ecocool_enclosure');

    const saved = saveCreativeArtifact({
      programId: PROGRAM_ID,
      phaseId: 'prototype',
      toolKind: 'tinker',
      title: '3D Prototype: EcoCool Sensor Enclosure',
      summary: '2 solid parts, 2 cutouts · Mesh Diagnostics 96/100',
      link: '#/tinker'
    });
    expect(getCreativeArtifacts(PROGRAM_ID)).toHaveLength(1);

    const ev = artifactToPortfolioEvidence(saved);
    expect(ev).toMatchObject({
      title: '3D Prototype: EcoCool Sensor Enclosure',
      kind: 'media',
      phase: 'prototype'
    });

    clearCreativeLaunch();
    expect(getActiveCreativeLaunch()).toBeNull();

    removeCreativeArtifact(PROGRAM_ID, saved.id);
    expect(getCreativeArtifacts(PROGRAM_ID)).toHaveLength(0);
  });

  it('matches live Edmentum enrolled courses truthfully and never fabricates courses when offline', () => {
    const pack = getInteractiveProgramPack(PROGRAM_ID);
    expect(pack).toBeTruthy();
    const explore = getInteractivePhasePack(PROGRAM_ID, 'explore');
    expect(explore.academicConnections.length).toBeGreaterThanOrEqual(2);

    // Offline -> empty matches (zero fabricated IDs)
    expect(matchEdmentumCoursesForStage([], explore.academicConnections)).toEqual([]);

    // Live courses -> matches relevant Math & Science courses only
    const matched = matchEdmentumCoursesForStage([
      { classId: 101, title: 'Grade 7 Earth & Environmental Science', subject: 'Science' },
      { classId: 102, title: 'World History Ancient Civilizations', subject: 'History' },
      { classId: 103, title: 'Pre-Algebra: Ratios & Percentages', subject: 'Mathematics' }
    ], explore.academicConnections);
    expect(matched.map((c) => c.classId)).toEqual([101, 103]);
  });

  it('renders InteractiveStagePanel cleanly for EcoCool explore and prototype stages', () => {
    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: { id: PROGRAM_ID, title: 'EcoCool: Smart Urban Heat & Community Garden Monitor' },
        phase: { id: 'ideate', title: 'Ideate: Architecture & Shading Mechanics' },
        uid: 'learner-bkk-1',
        isCoach: false,
        onSaveArtifactToPortfolio: vi.fn()
      })
    );
    expect(html).toContain('WeLearn Academy Bangkok');
    expect(html).toContain('Visual &amp; Guided');
    expect(html).toContain('Creative Space Launchpad');
    expect(html).toContain('Design IP54 Enclosure in 3D TinkerStudio');
    expect(html).toContain('Edmentum Academic Connections');
    expect(html).toContain('Context-Aware AI Coach');
    expect(html).toContain('Interactive Concept Check');
  });

  it('registers live embedded 3D STEAM labs for EcoCool and Hex-City Thailand and renders safely in SSR', () => {
    const ecoExplore = getInteractivePhasePack(PROGRAM_ID, 'explore');
    expect(ecoExplore.embeddedSteamLab?.id).toBe('phase1');
    const hexExplore = getInteractivePhasePack('hex-city-thailand-2026', 'explore');
    expect(hexExplore.embeddedSteamLab?.id).toBe('hexgrid');

    globalThis.React = React;
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: { id: PROGRAM_ID, title: 'EcoCool: Smart Urban Heat & Community Garden Monitor' },
        phase: { id: 'explore', title: 'Explore: Microclimates & Soil Physics' },
        uid: 'learner-bkk-1',
        kit: toolkitFor(PROGRAM_ID),
        tools: { data: () => null, save: vi.fn(), readOnly: false }
      })
    );
    expect(html).toContain('3D Urban Heat Island Designer');
    expect(html).toContain('Save trial to review');
    expect(html).toContain('Open Full Screen');
  });
});
