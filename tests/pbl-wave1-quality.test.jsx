// @vitest-environment jsdom
import React, { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { getAllPrograms, programById } from '../src/features/pbl/programs/catalog.js';
import { resolveInteractiveStagePack } from '../src/features/pbl/programs/ecocoolInteractive.js';
import { InteractiveStagePanel } from '../src/features/pbl/programs/InteractiveStagePanel.jsx';

vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()),
  auth: { currentUser: { uid: 'synthetic-wave1-learner' } }
}));

const HARDWARE_SAFETY_IDS = [
  'robo-buddy-companion-2026',
  'project-voyager-rc-solar-2026',
  'project-vital-flow-2026',
  'kinetic-smart-energy-2026',
  'biomechanics-robotics-2026'
];

describe('PBL Wave 1 quality, quiz wiring, and hardware safety checks', () => {
  const allPrograms = getAllPrograms();
  const activePrograms = allPrograms.filter((p) => p.status !== 'draft');

  it('gives every active built-in PBL program complete visual briefs, concept checks, rubrics, and AI hints on every stage', () => {
    expect(activePrograms.length).toBeGreaterThanOrEqual(15);

    for (const program of activePrograms) {
      expect(program.phases.length, `${program.id} phases`).toBeGreaterThan(0);

      for (const phase of program.phases) {
        const phaseId = phase.id || phase.phaseId;
        const pack = resolveInteractiveStagePack(program, phase);
        expect(pack, `${program.id}:${phaseId} pack`).toBeTruthy();

        expect(pack.videoSpotlight?.title?.trim(), `${program.id}:${phaseId} videoSpotlight.title`).toBeTruthy();
        expect(pack.videoSpotlight?.keyTakeaways?.length, `${program.id}:${phaseId} keyTakeaways`).toBeGreaterThanOrEqual(2);

        expect(pack.conceptCheck?.length, `${program.id}:${phaseId} conceptCheck`).toBeGreaterThanOrEqual(1);
        for (const q of pack.conceptCheck) {
          expect(q.prompt?.trim(), `${program.id}:${phaseId}:${q.id} prompt`).toBeTruthy();
          expect(Array.isArray(q.options) && q.options.length >= 2, `${program.id}:${phaseId}:${q.id} options`).toBe(true);
          expect(q.correctIndex, `${program.id}:${phaseId}:${q.id} correctIndex`).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex, `${program.id}:${phaseId}:${q.id} correctIndex upper`).toBeLessThan(q.options.length);
          expect(q.explanation?.trim(), `${program.id}:${phaseId}:${q.id} explanation`).toBeTruthy();
        }

        expect(pack.rubricCriteria?.length, `${program.id}:${phaseId} rubricCriteria`).toBeGreaterThanOrEqual(1);
        for (const rc of pack.rubricCriteria) {
          expect(rc.pillar?.trim(), `${program.id}:${phaseId} rubric pillar`).toBeTruthy();
          expect(rc.criterion?.trim(), `${program.id}:${phaseId} rubric criterion`).toBeTruthy();
          expect(rc.target?.trim(), `${program.id}:${phaseId} rubric target`).toBeTruthy();
        }

        expect(pack.aiCoachPrompts?.length, `${program.id}:${phaseId} aiCoachPrompts`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('wires all 20 authored Solar Motion quiz questions through resolveInteractiveStagePack even without phase.interactive', () => {
    const solar = programById('solar-motion-solar-car-2026');
    expect(solar).toBeTruthy();
    expect(solar.phases).toHaveLength(8);

    let totalQuestions = 0;
    for (const phase of solar.phases) {
      const pack = resolveInteractiveStagePack(solar, phase);
      expect(pack.conceptCheck.length, `solar:${phase.id}`).toBe(phase.quiz.length);
      expect(pack.conceptCheck.length, `solar:${phase.id} >= 1`).toBeGreaterThanOrEqual(1);
      totalQuestions += pack.conceptCheck.length;
    }
    expect(totalQuestions).toBe(20);
  });

  it('completes Hex-City Thailand Stages 1–7 with visual briefs, concept checks, 2+ rubrics, and prototype safety check', () => {
    const hex = programById('hex-city-thailand-2026');
    expect(hex).toBeTruthy();
    for (const phase of hex.phases) {
      const pack = resolveInteractiveStagePack(hex, phase);
      expect(pack.videoSpotlight?.title).toBeTruthy();
      expect(pack.conceptCheck.length).toBeGreaterThanOrEqual(1);
      expect(pack.rubricCriteria.length).toBeGreaterThanOrEqual(2);
    }
    const proto = resolveInteractiveStagePack(hex, hex.phases.find((p) => p.id === 'prototype'));
    expect(proto.safetyCheck?.coachRequired).toBe(true);
    expect(proto.safetyCheck?.items?.length).toBeGreaterThanOrEqual(3);
  });

  it('completes EcoCool Smart Garden rubrics across all 7 stages and prototype safety check', () => {
    const eco = programById('ecocool-smart-garden-2026');
    expect(eco).toBeTruthy();
    for (const phase of eco.phases) {
      const pack = resolveInteractiveStagePack(eco, phase);
      expect(pack.rubricCriteria.length).toBeGreaterThanOrEqual(2);
    }
    const proto = resolveInteractiveStagePack(eco, eco.phases.find((p) => p.id === 'prototype'));
    expect(proto.safetyCheck?.coachRequired).toBe(true);
    expect(proto.safetyCheck?.items?.length).toBeGreaterThanOrEqual(3);
  });

  it('completes Level Up Your Brain Stage 7 showcase concept check', () => {
    const brain = programById('level-up-your-brain-2026');
    expect(brain).toBeTruthy();
    const showcase = brain.phases[brain.phases.length - 1];
    expect(showcase).toBeTruthy();
    const pack = resolveInteractiveStagePack(brain, showcase);
    expect(pack.conceptCheck.length).toBeGreaterThanOrEqual(1);
    expect(pack.conceptCheck.some((q) => q.id === 'brain-shw-q1')).toBe(true);
  });

  it('adds coach-required safetyCheck checklists to prototype and test stages of all 5 hardware programs', () => {
    for (const id of HARDWARE_SAFETY_IDS) {
      const program = programById(id);
      expect(program, id).toBeTruthy();
      for (const phaseId of ['prototype', 'test']) {
        const phase = program.phases.find((p) => p.id === phaseId);
        expect(phase, `${id}:${phaseId}`).toBeTruthy();
        const pack = resolveInteractiveStagePack(program, phase);
        expect(pack.safetyCheck?.title?.trim(), `${id}:${phaseId} title`).toBeTruthy();
        expect(pack.safetyCheck?.coachRequired, `${id}:${phaseId} coachRequired`).toBe(true);
        expect(pack.safetyCheck?.items?.length, `${id}:${phaseId} items`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('renders Solar Motion Stage 1 quiz questions inside InteractiveStagePanel', () => {
    const solar = programById('solar-motion-solar-car-2026');
    const phase = solar.phases[0];
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: solar,
        phase,
        phases: solar.phases,
        uid: 'synthetic-wave1-learner',
        role: 'student',
        isCoach: false
      })
    );
    expect(html).toContain('Interactive Concept Check');
    expect(html).toContain(phase.quiz[0].prompt.slice(0, 32));
  });

  it('renders hardware safety checklist with coach check badge on Project Voyager prototype stage', () => {
    const voyager = programById('project-voyager-rc-solar-2026');
    const phase = voyager.phases.find((p) => p.id === 'prototype');
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: voyager,
        phase,
        phases: voyager.phases,
        uid: 'synthetic-wave1-learner',
        role: 'student',
        isCoach: false
      })
    );
    expect(html).toContain('Pre-Build RC Battery &amp; Solar Wiring Safety Check');
    expect(html).toContain('Coach check before power-on');
  });

  it('accepts and preserves safetyCheck when rendering Biomechanics GuidedStage', () => {
    const bio = programById('biomechanics-robotics-2026');
    const phase = bio.phases.find((p) => p.id === 'prototype');
    const pack = resolveInteractiveStagePack(bio, phase);
    expect(pack.guided).toBeTruthy();
    expect(pack.safetyCheck?.title).toBe('Pre-Build Motor & Gearbox Safety Check');
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: bio,
        phase,
        phases: bio.phases,
        uid: 'synthetic-wave1-learner',
        role: 'student',
        isCoach: false
      })
    );
    expect(html.replace(/<!--\s*-->/g, '')).toContain('Stage 5 of 7');
  });
});
