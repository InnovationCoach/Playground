// @vitest-environment jsdom
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllPrograms, programById } from '../src/features/pbl/programs/catalog.js';
import {
  PORTFOLIO_PHASE_IDS,
  resolvePortfolioPhase,
  resolveStageCompetencies,
  buildPortfolioEntry,
  cleanDeliverableLabels
} from '../src/features/pbl/programs/portfolioBridge.js';
import { addEvidence, newProject } from '../src/features/pbl/engine/pblProject.js';
import { groupJourney } from '../src/features/journey/journeyModel.js';
import { competencyById } from '../src/features/pbl/content/competencies.js';
import { InteractiveStagePanel } from '../src/features/pbl/programs/InteractiveStagePanel.jsx';
import { ProgramDetail } from '../src/features/pbl/programs/ProgramDetail.jsx';
import { SOLAR_MOTION_PROGRAM, SOLAR_MOTION_DRIVING_QUESTION, SOLAR_MOTION_APPROVAL_GATES } from '../src/features/pbl/programs/solarMotionProgram.js';

vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()),
  auth: { currentUser: { uid: 'synthetic-ux-learner' } },
  db: {}
}));
vi.mock('../src/services/pblService.js', async (original) => ({
  ...(await original()),
  getProgram: vi.fn(async () => ({ status: 'not_found' }))
}));
vi.mock('../src/features/pbl/programs/useClassPrograms.js', () => ({
  useClassPrograms: () => ({ classes: [], classCovers: {}, reload: vi.fn() })
}));
vi.mock('../src/features/pbl/programs/useProgramProgress.js', () => ({
  useProgramProgress: () => ({ progress: { startedAt: null, sessions: {}, tools: {}, badges: [] }, apply: vi.fn(), syncState: null, loading: false })
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe('Portfolio Maker bridge & competency attachment', () => {
  it('maps every stage across all built-in programs to a canonical Portfolio Maker stage with >= 1 valid competency', () => {
    const programs = getAllPrograms();
    expect(programs.length).toBeGreaterThanOrEqual(15);

    for (const prog of programs) {
      for (const phase of prog.phases || []) {
        const mappedPhase = resolvePortfolioPhase(phase);
        expect(PORTFOLIO_PHASE_IDS, `${prog.id}:${phase.id}`).toContain(mappedPhase);

        const comps = resolveStageCompetencies({ phase });
        expect(comps.length, `${prog.id}:${phase.id} competencies`).toBeGreaterThanOrEqual(1);
        for (const id of comps) {
          expect(competencyById(id), `${prog.id}:${phase.id}:${id}`).not.toBeNull();
        }

        const entry = buildPortfolioEntry({ program: prog, phase, title: 'Test Entry', kind: 'reflection', body: 'Learned a lot.' });
        expect(PORTFOLIO_PHASE_IDS).toContain(entry.phase);
        expect(entry.competencies.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('normalizes showcase and Solar Motion stage ids inside groupJourney so no entries are dropped', () => {
    const groups = groupJourney([], {
      evidence: [
        { id: 'e1', phase: 'showcase', title: 'Expo Deck', competencies: ['ec-05'] },
        { id: 'e2', phase: 'stage-1-discover-define', title: 'Solar Criteria', competencies: ['ctps-01'] },
        { id: 'e3', phase: 'stage-8-reflection-portfolio', title: 'Final Solar Defense', competencies: ['sdl-05'] }
      ]
    });
    expect(groups.share.studio.map((e) => e.id)).toEqual(['e1', 'e3']);
    expect(groups.explore.studio.map((e) => e.id)).toEqual(['e2']);
  });
});

describe('2e calm InteractiveStagePanel, inline stage videos & Portfolio Maker link', () => {
  it('tucks focus tools in a collapsed disclosure, labels Step 4 Save to Portfolio, links to #/journey, and shows competencies', () => {
    const voyager = programById('project-voyager-rc-solar-2026');
    const phase = voyager.phases.find((p) => p.id === 'prototype');
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: voyager,
        phase,
        phases: voyager.phases,
        uid: 'synthetic-ux-learner',
        role: 'student',
        isCoach: false,
        deliveryReady: false,
        onQuickSaveToPortfolio: vi.fn()
      })
    );
    expect(html).toContain('mc-fold mc-tools');
    expect(html).toContain('Reading &amp; focus tools');
    expect(html).toContain('Save to Portfolio');
    expect(html).toContain('Competencies attached to Portfolio Maker');
    expect(html).toContain('href="#/journey"');
    expect(html).toContain('Open Portfolio Maker');

    // Safety check card appears once (Step 2 only), not duplicated in Step 1.
    const matches = html.match(/role="note" aria-label="Pre-Build RC Battery &amp; Solar Wiring Safety Check"/g) || [];
    expect(matches).toHaveLength(1);
  });

  it('renders stage videos inline inside Step 1 when a stage includes videos', () => {
    const voyager = programById('project-voyager-rc-solar-2026');
    const phaseWithVideo = {
      ...voyager.phases[0],
      videos: [{ id: 'v-test', title: 'RC Chassis Walkthrough', url: 'https://youtu.be/RuLAn3XpYAU', description: 'Quick tour' }]
    };
    const html = renderToString(
      createElement(InteractiveStagePanel, {
        program: voyager,
        phase: phaseWithVideo,
        phases: voyager.phases,
        uid: 'synthetic-ux-learner',
        role: 'student',
        isCoach: false
      })
    );
    expect(html).toContain('mc-stage-videos');
    expect(html).toContain('RC Chassis Walkthrough');
    expect(html).toContain('https://www.youtube-nocookie.com/embed/RuLAn3XpYAU');
  });
});

describe('Mockup-aligned ProgramDetail & Video Library navigation', () => {
  it('gives coaches a named button for each stage and for Edit, never one inside the other', async () => {
    await act(async () => {
      root.render(<ProgramDetail programId="biomechanics-robotics-2026" section="overview" uid="synthetic-coach" isCoach />);
    });
    const cards = [...host.querySelectorAll('.pg-stage-timeline-card')];
    expect(cards.length).toBeGreaterThan(1);
    for (const card of cards) {
      expect(card.getAttribute('role')).toBeNull();
      expect(card.querySelector('button button, [role="button"] button')).toBeNull();
      expect(card.querySelector('[aria-label^="Edit stage "]')).toBeTruthy();
    }
    await act(async () => { cards[1].querySelector('.pg-stage-card-open').click(); });
    expect(host.querySelectorAll('.pg-stage-timeline-card')[1].className).toContain('is-active');
  });

  it('shows the calm challenge stepper and What you will make card to learners, hiding the Video library tab', async () => {
    await act(async () => {
      root.render(<ProgramDetail programId="project-voyager-rc-solar-2026" section="plan" uid="synthetic-ux-learner" isCoach={false} />);
    });
    expect(host.querySelector('.pg-chal-head')).not.toBeNull();
    expect(host.querySelector('.pg-stepper')).not.toBeNull();
    expect(host.querySelector('.pg-chal-grid')).not.toBeNull();
    expect(host.querySelector('.pg-chal-cta')).not.toBeNull();
    expect(host.querySelector('.pg-make-card')?.textContent).toContain('What you will make');
    expect(host.textContent).not.toContain('Video library');
  });

  it('opens Overview for learners from the mission page and from the tabs', async () => {
    const id = 'kinetic-smart-energy-2026', show = (section) => act(async () => { root.render(<ProgramDetail programId={id} section={section} uid="synthetic-ux-learner" isCoach={false} />); });
    const link = (css) => [...host.querySelectorAll(css)].find((a) => a.textContent.trim() === 'Overview').getAttribute('href');
    await show('plan');
    expect(link('.pg-chal-link')).toBe(`#/pbl/programs/${id}/overview`);
    await show('tools');
    expect(link('.gh-tab')).toBe(`#/pbl/programs/${id}/overview`);
    await show('overview');
    expect(host.querySelector('.pg-chal-head')).toBeNull();
    expect(host.querySelector('.gh-tab[aria-current=page]').textContent).toBe('Overview');
  });

  it('calls only the build stage a build, and keeps the top cards on the stage chosen below', async () => {
    const id = 'kinetic-smart-energy-2026';
    const show = (isCoach) => act(async () => { root.render(<ProgramDetail key={String(isCoach)} programId={id} section="plan" uid="synthetic-ux-learner" isCoach={isCoach} />); });
    await show(false);
    const button = (name) => [...host.querySelectorAll('.pg-stepper-btn')].find((b) => b.textContent.includes(name));
    await act(async () => { button('Pitch').click(); });
    expect(host.querySelector('.pg-chal-cta').textContent).not.toContain('Start building');
    await act(async () => { button('Prototype').click(); });
    expect(host.querySelector('.pg-chal-cta').textContent).toContain('Start building');
    await show(true);
    await act(async () => { host.querySelectorAll('.pb-step')[3].click(); });
    expect(host.querySelector('.pg-stage-card-open[aria-current=true]').textContent).toContain('Ideate');
  });

  it('provides a Back to My Mission link when the videos route is opened directly, and keeps Video library visible to coaches', async () => {
    await act(async () => {
      root.render(<ProgramDetail programId="biomechanics-robotics-2026" section="videos" uid="synthetic-ux-learner" isCoach={false} />);
    });
    expect(host.textContent).toContain('Back to My Mission');
    expect(host.textContent).toContain('Open Stage 1');

    await act(async () => {
      root.render(<ProgramDetail programId="biomechanics-robotics-2026" section="plan" uid="synthetic-coach" isCoach />);
    });
    expect(host.textContent).toContain('Video library');
  });
});

describe('Solar Motion full-size single-passenger solar car framing', () => {
  it('clearly states the real full-size single-passenger solar car goal while keeping both mandatory human approval gates', () => {
    expect(SOLAR_MOTION_DRIVING_QUESTION).toMatch(/full-size, single-passenger solar car/i);
    expect(SOLAR_MOTION_PROGRAM.subtitle).toMatch(/single-passenger solar car/i);
    expect(SOLAR_MOTION_PROGRAM.referenceSources.fullSizeVehicleNote).toMatch(/full-size, single-passenger solar car/i);
    expect(SOLAR_MOTION_APPROVAL_GATES.map((g) => g.id)).toEqual(['stage4_design_approval', 'stage6_safety_approval']);
    expect(SOLAR_MOTION_APPROVAL_GATES[1].requirement).toMatch(/roll protection|brakes|harness|kill switches/i);
  });
});

describe('Playtest polish items 1–3 regression checks', () => {
  it('strips raw bracket/pipe placeholders from deliverable labels', () => {
    const cleaned = cleanDeliverableLabels([
      'Brief: [Problem & Driving Question] | Official vs Classroom note: [2 bullets] | Criteria (3) & Constraints (4)',
      'Variable Changed (ONE only): [e.g. gear ratio]'
    ]);
    expect(cleaned).toEqual(['Brief', 'Official vs Classroom note', 'Criteria (3) & Constraints (4)', 'Variable Changed']);
    expect(cleaned.join(' ')).not.toMatch(/[\[\]|]/);
  });

  it('deduplicates Challenge 1 title, hides duplicate cockpit heading, and collapses contentBlocks for learners', async () => {
    await act(async () => {
      root.render(<ProgramDetail programId="solar-motion-solar-car-2026" section="plan" uid="synthetic-ux-learner" isCoach={false} />);
    });
    const heading = host.querySelector('#pg-phase-title')?.textContent;
    expect(heading).toBe('Challenge 1: Discover and define');
    expect(host.querySelector('.mc-title')).toBeNull();
    expect(host.textContent).toContain('Next · Step 4: Save to Portfolio');
    expect(host.textContent).not.toContain('Submit & Level Up');
    expect(host.textContent).not.toContain('neuroscience');
    const makeList = host.querySelector('.pg-make-list')?.textContent || '';
    expect(makeList).not.toMatch(/[\[\]|]/);
    const fullPlan = [...host.querySelectorAll('details')].find((d) => d.textContent.includes('Full instructions, materials and success criteria'));
    expect(fullPlan).toBeTruthy();
    expect(fullPlan.open).toBe(false);
  });

  it('preserves programId and programTitle on saved evidence inside pblProject', () => {
    const solar = programById('solar-motion-solar-car-2026');
    const entry = buildPortfolioEntry({
      program: solar,
      phase: solar.phases[0],
      title: 'Solar Criteria',
      kind: 'note',
      body: 'Three timed runs.'
    });
    const res = addEvidence(newProject('term-2026-t3'), entry);
    expect(res.error).toBeUndefined();
    expect(res.project.evidence[0].programId).toBe('solar-motion-solar-car-2026');
    expect(res.project.evidence[0].programTitle).toBe(solar.title);
    expect(res.project.evidence[0].competencies.length).toBeGreaterThanOrEqual(1);
  });
});
