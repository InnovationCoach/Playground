/**
 * Personalized Learning Map & Weekly Learning Mission Engine
 *
 * Synthesizes real learner records — PBL portfolio evidence, competency gaps,
 * interests, preferred learning pace/format, Edmentum status, and My Universe
 * milestones — into an actionable Personalized Learning Map and Weekly Mission.
 *
 * Pure and deterministic: adapts format, scaffolding, and pacing WITHOUT reducing
 * academic expectations.
 */

import { COMPETENCIES, COMPETENCY_DOMAINS } from '../pbl/content/competencies.js';
import { competencyCoverage } from '../pbl/engine/pblProject.js';
import { LEARNING_MODES, EVIDENCE_MODES, getInteractivePhasePack } from '../pbl/programs/ecocoolInteractive.js';
import { hrefFor } from '../../app/routes.js';

const DEFAULT_PROGRAM_ID = 'ecocool-smart-garden-2026';

export function buildPersonalizedLearningMap({
  project = null,
  courses = [],
  interests = [],
  learningMode = 'standard',
  evidenceMode = 'prototype',
  edmentum = null,
  verifiedCompetencies = [],
  universeCompletedCount = 0
} = {}) {
  const safeMode = LEARNING_MODES.some((m) => m.id === learningMode) ? learningMode : 'standard';
  const safeEvidence = EVIDENCE_MODES.some((m) => m.id === evidenceMode) ? evidenceMode : 'prototype';
  const normalizedInterests = (Array.isArray(interests) ? interests : []).map((i) => String(i || '').toLowerCase());

  // 1. Identify active PBL program (prefer enrolled/started program, else match interest to EcoCool / Hex-City)
  let focusProgramId = courses?.[0]?.program?.id || courses?.[0]?.programId || null;
  let focusProgramTitle = courses?.[0]?.program?.title || null;
  if (!focusProgramId) {
    const prefersCity = normalizedInterests.some((i) => i.includes('city') || i.includes('water') || i.includes('architect') || i.includes('flood'));
    focusProgramId = prefersCity ? 'hex-city-thailand-2026' : DEFAULT_PROGRAM_ID;
    focusProgramTitle = prefersCity
      ? 'Hex-City Thailand: Modular Resilient Floating City'
      : 'EcoCool: Smart Urban Heat & Community Garden Monitor';
  }
  focusProgramTitle = String(focusProgramTitle || focusProgramId || 'EcoCool: Smart Urban Heat & Community Garden Monitor');

  const currentPhase = project?.currentPhase || 'explore';
  const stagePack = getInteractivePhasePack(focusProgramId, currentPhase);

  // 2. Compute real competency coverage & highest-leverage competency gaps
  const coverage = Array.isArray(project?.evidence) ? competencyCoverage(project) : {};
  const verifiedSet = new Set(Array.isArray(verifiedCompetencies) ? verifiedCompetencies : []);
  const domainSummaries = COMPETENCY_DOMAINS.map((domain) => {
    const domainComps = COMPETENCIES.filter((c) => c.domain === domain.id);
    const shownCount = domainComps.filter((c) => coverage[c.id] > 0 || verifiedSet.has(c.id)).length;
    const verifiedCount = domainComps.filter((c) => verifiedSet.has(c.id)).length;
    return {
      id: domain.id,
      title: domain.title,
      shownCount,
      verifiedCount,
      total: domainComps.length,
      pct: domainComps.length > 0 ? Math.round((shownCount / domainComps.length) * 100) : 0
    };
  });

  const competencyGaps = [...domainSummaries]
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 3);

  // 3. Truthful Edmentum academic connection (never fabricates courses)
  const edmentumConnected = edmentum?.providerStatus === 'connected';
  const enrolledEdmentum = Array.isArray(edmentum?.enrolledClasses) ? edmentum.enrolledClasses : [];
  const primaryAcademic = stagePack?.academicConnections?.[0] || {
    subject: 'Mathematics & Science',
    topic: 'Ratios, Measurements & Environmental Systems',
    coachFallbackGuide: 'Apply quantitative measurements and check your reasoning with your coach.'
  };

  // 4. Build Weekly Learning Mission connecting all 5 SPARK pillars
  const primaryCreative = stagePack?.creativeTools?.[0] || {
    toolKind: 'tinker',
    label: 'Build Prototype in 3D TinkerStudio',
    routeHash: '#/tinker'
  };

  const paceNote = safeMode === 'guided'
    ? 'Short 15-minute visual checkpoints with starter frames (full academic rigour kept).'
    : safeMode === 'stretch'
      ? 'Extended inquiry target with quantitative trade-off analysis and peer critique.'
      : 'Balanced independent pace with hands-on checkpoints and Socratic AI hints.';

  const weeklyMission = {
    title: `${focusProgramTitle.split(':')[0]} · Stage: ${currentPhase.charAt(0).toUpperCase() + currentPhase.slice(1)}`,
    paceLabel: LEARNING_MODES.find((m) => m.id === safeMode)?.label || 'Independent Builder',
    paceNote,
    evidenceLabel: EVIDENCE_MODES.find((m) => m.id === safeEvidence)?.label || '3D / Physical Prototype',
    steps: [
      {
        id: 'wm-academic',
        pillar: 'Edmentum Academics',
        title: edmentumConnected && enrolledEdmentum[0]
          ? `Continue ${enrolledEdmentum[0].courseName || enrolledEdmentum[0].name}`
          : `${primaryAcademic.subject}: ${primaryAcademic.topic}`,
        detail: edmentumConnected && enrolledEdmentum[0]
          ? 'Connected to live Edmentum courseware.'
          : `${primaryAcademic.coachFallbackGuide} (Coach-managed study fallback while Edmentum is offline)`,
        href: hrefFor.edmentum(),
        cta: edmentumConnected ? 'Open Edmentum' : 'View Academic Guide'
      },
      {
        id: 'wm-pbl',
        pillar: 'Interactive PBL Studio',
        title: `Complete ${currentPhase} interactive lab & Concept Check`,
        detail: `Work independently in ${focusProgramTitle} using your ${LEARNING_MODES.find((m) => m.id === safeMode)?.label} guide.`,
        href: hrefFor.program(focusProgramId, 'plan'),
        cta: 'Open Project Stage'
      },
      {
        id: 'wm-creative',
        pillar: 'Creative Space',
        title: primaryCreative.label,
        detail: `Create and save your artifact in ${EVIDENCE_MODES.find((m) => m.id === safeEvidence)?.label} format with zero duplicate upload.`,
        href: primaryCreative.routeHash || hrefFor.tinker(),
        cta: 'Launch Creative Space'
      },
      {
        id: 'wm-portfolio',
        pillar: 'Mastery Portfolio & Coach Review',
        title: 'Submit evidence for human coach mastery validation',
        detail: `Target gap focus: ${competencyGaps[0]?.title || 'Critical Thinking'}. (${Array.isArray(project?.evidence) ? project.evidence.length : 0} portfolio entries saved)`,
        href: hrefFor.pbl('portfolio'),
        cta: 'Open Portfolio'
      }
    ]
  };

  return {
    focusProgramId,
    focusProgramTitle,
    currentPhase,
    learningMode: safeMode,
    evidenceMode: safeEvidence,
    competencyGaps,
    domainSummaries,
    edmentumConnected,
    universeContribution: {
      completedMissions: Number(universeCompletedCount) || 0,
      href: '#/dashboard/universe',
      label: 'Explore My Universe STEM Challenges'
    },
    weeklyMission
  };
}
