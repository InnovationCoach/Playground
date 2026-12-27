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
  submissions = [],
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

  const revision = submissions.find(s => s.status === 'revision_requested' && courses.some(c => (c.program?.id || c.programId) === s.programId));
  const revisionCourse = revision && courses.find(c => (c.program?.id || c.programId) === revision.programId);
  if (revision) {
    focusProgramId = revision.programId;
    focusProgramTitle = revision.projectTitle || revisionCourse?.program?.title || revision.programId;
  }
  // The stage of the project on show. A learner's own project starts at its own first stage;
  // the term project's stage belongs to PBL Studio, so it is never borrowed for another project.
  const course = revision ? revisionCourse : courses?.[0];
  const phases = course?.program?.phases || [];
  const ownPhase = course?.summary ? phases.at(-1) : phases[0]; // no next session: finished, or not started
  const stageUnknown = Boolean(course?.progressUnavailable || course?.needsRecheck);
  const currentPhase = revision?.milestoneStage || course?.summary?.next?.phaseId
    || ownPhase?.id || ownPhase?.phaseId || 'explore';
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
    ? 'Start with a picture and one small step. Pause after 15 minutes if you like.'
    : safeMode === 'stretch'
      ? 'Extended inquiry target with quantitative trade-off analysis and peer critique.'
      : 'Balanced independent pace with hands-on labs and Socratic AI hints.';

  const weeklyMission = {
    title: `${focusProgramTitle.split(':')[0]}${stageUnknown ? '' : ` · Stage: ${currentPhase.charAt(0).toUpperCase() + currentPhase.slice(1)}`}`,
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
        href: hrefFor.program(focusProgramId, 'plan') + '/' + encodeURIComponent(currentPhase),
        cta: 'Open Project Stage'
      },
      {
        id: 'wm-creative',
        pillar: 'Creative Space',
        title: primaryCreative.label,
        detail: `Create and save your ${EVIDENCE_MODES.find((m) => m.id === safeEvidence)?.label} artifact straight back to your project.`,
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

  const reviewed = submissions.filter(s => s.programId === focusProgramId && s.status === 'approved');
  const next = weeklyMission.steps[1];
  if (revision) {
    next.title = 'Revise ' + (revision.milestoneTitle || currentPhase);
    next.detail = revision.coachFeedback || 'Compare your work with the coach’s feedback and explain one change.';
    next.cta = 'Review feedback';
  } else if (reviewed.length || verifiedSet.size) {
    next.title = 'Test your idea in a new situation';
    next.detail = focusProgramId.includes('hex-city') ? 'Save your city, change one module and compare the load readings. What changed?' :
      focusProgramId.includes('passion-project') ? 'Try your prototype with a second audience. What would you change for them?' :
      focusProgramId.includes('ecocool') ? 'Keep the soil the same and change the shade. How much did the temperature change?' :
      'Use a skill your coach verified. Change one constraint and compare the results with your earlier design.';
  } else if (focusProgramId.includes('passion-project') && currentPhase === 'explore') {
    next.title = 'Turn an interest into a first prototype';
    next.detail = 'Open step 2 and plan a 15-minute build for someone you want to help.';
  } else if (universeCompletedCount > 0) {
    next.title = 'Bring a Universe result into your project';
    next.detail = 'Choose one reviewed mission. Predict whether the same pattern holds here, then test it.';
  } else {
    next.title = focusProgramId.includes('hex-city') ? 'Design a city that can support its residents' : focusProgramId.includes('ecocool') ? 'Cool a Bangkok neighbourhood' : next.title;
  }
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
