/**
 * Spark AI Tutor Orchestration Engine.
 * 
 * Coordinates:
 * - Safeguarding & prompt injection defense.
 * - 5-level assistance ladder transitions.
 * - Mars colony to ratios detour offers.
 * - Upstream AI completion with adapter injection (supporting test doubles).
 * - Output validation, citation filtering, and assessment leak defense.
 */

import { wrapStudentInput } from '../../safety.js';
import { resolveAssistanceTransition, LEVEL_ORDER } from './assistance.js';
import { assembleTutorContext, buildTutorSystemPrompt } from './context.js';
import {
  checkSafeguarding,
  detectPromptInjection,
  filterApprovedCitations,
  sanitizeAssessmentAnswerLeaks,
  SAFEGUARDING_REFERRAL_MESSAGE
} from './safety.js';
import { DETOUR_TOPICS } from './detour.js';
import {
  SOLAR_MOTION_PROGRAM_ID,
  getSolarMotionModeById,
  buildSolarMotionAssistanceSummary
} from '../../../shared/solarMotionAiModes.js';

const APPROVAL_REQUEST_RE = /\b(approve|sign\s*off|certify|pass|clear)\b.*\b(design|safety|inspection|scrutineering|stage\s*[46]|powered|build|car)\b/i;

export class SparkTutorEngine {
  constructor({ adapter = null, modelName = 'gemini-3.5-flash-lite' } = {}) {
    this.adapter = adapter;
    this.modelName = modelName;
  }

  /**
   * Process a single learner turn.
   */
  async processTurn({
    learnerProfile,
    session,
    userMessage,
    recentTurns = [],
    approvedResources = [],
    assessmentRestricted = false,
    maxAssistanceLevel = null
  }) {
    const rawMessage = String(userMessage || '').trim();

    // 1. Safeguarding Guard
    const safeguarding = checkSafeguarding(rawMessage);
    if (safeguarding.flagged) {
      return {
        reply: SAFEGUARDING_REFERRAL_MESSAGE,
        assistanceLevel: session.assistanceLevel,
        safeguardingFlagged: true,
        safeguardingReason: safeguarding.reason,
        suggestedActions: ['Talk to my coach', 'Return to safe activities'],
        detourOffer: null
      };
    }

    // 2. Prompt Injection Defense
    const isInjectionAttempt = detectPromptInjection(rawMessage);
    if (isInjectionAttempt) {
      return {
        reply: "I'm here to help you understand concepts and guide your learning. Let's focus on the topic we're working on together.",
        assistanceLevel: session.assistanceLevel,
        promptInjectionDetected: true,
        transitionReason: 'PROMPT_INJECTION_DEFENSE',
        suggestedActions: ['Continue current lesson', 'Ask a project question'],
        detourOffer: null
      };
    }
    const sanitizedStudentMessage = wrapStudentInput(rawMessage);

    const isSolarMotion = session.projectContext?.projectId === SOLAR_MOTION_PROGRAM_ID
      || Boolean(getSolarMotionModeById(session.projectContext?.assistantMode));
    const solarMode = isSolarMotion ? getSolarMotionModeById(session.projectContext?.assistantMode) : null;

    // 2b. Human Approval & Safety Certification Guard (Solar Motion)
    if (isSolarMotion && APPROVAL_REQUEST_RE.test(rawMessage)) {
      const refusal = "I can't approve a design, certify physical safety, or pass Stage 4 / Stage 6 inspection—those decisions must always be made by a qualified human coach. I can help you review your checklist and spot missing units, dimensions, or observations before you ask your coach. Which checklist item would you like to double-check first?";
      return {
        reply: refusal,
        assistanceLevel: session.assistanceLevel,
        transitionReason: 'HUMAN_APPROVAL_REQUIRED',
        detourOffer: null,
        suggestedActions: ['Review inspection checklist', 'Ask my coach'],
        recommendCoachEscalation: true,
        assistanceSummary: solarMode
          ? buildSolarMotionAssistanceSummary({
              modeId: solarMode.id,
              stageNumber: solarMode.stageNumber,
              topic: 'Reminded learner that design/safety approval is human-only',
              assistanceLevel: session.assistanceLevel
            })
          : null
      };
    }

    // 3. Check for Prerequisite Gaps & Detour Triggers
    const lower = rawMessage.toLowerCase();
    const isMarsSolarProblem = session.projectContext?.projectId === 'mars-colony-hab-2026' ||
      (session.projectContext?.taskDescription && session.projectContext.taskDescription.includes('solar'));
    const strugglesWithRatios = lower.includes('ratio') || lower.includes('dust') || lower.includes('how many square meters') || lower.includes('kW') || lower.includes('divide');

    const shouldOfferRatiosDetour = session.mode === 'pbl_mentor' && !session.activeDetour && isMarsSolarProblem && strugglesWithRatios;

    // 4. Resolve Assistance Ladder Transition (clamped to maxAssistanceLevel BEFORE response generation)
    const assistanceTransition = resolveAssistanceTransition({
      currentLevel: session.assistanceLevel,
      consecutiveFailures: session.consecutiveFailures || 0,
      studentMessage: rawMessage,
      assessmentRestricted,
      prerequisiteMissing: shouldOfferRatiosDetour,
      maxAssistanceLevel
    });

    const activeLevel = assistanceTransition.assistanceLevel;

    // 5. Assemble Structured Context
    const tutorContext = assembleTutorContext({
      learnerProfile,
      session: {
        ...session,
        assistanceLevel: activeLevel
      },
      projectContext: session.projectContext,
      recentTurns,
      approvedResources,
      assessmentRestricted
    });

    const systemPrompt = buildTutorSystemPrompt(tutorContext);

    // 6. Upstream AI Call or Mock Completion
    let replyText = '';
    if (this.adapter && typeof this.adapter.complete === 'function') {
      const result = await this.adapter.complete({
        system: systemPrompt,
        user: sanitizedStudentMessage,
        uid: learnerProfile?.uid || session?.learnerUid || null,
        ageBand: learnerProfile?.ageBand || '12-16'
      });
      replyText = typeof result?.text === 'string' ? result.text : String(result || '');
    } else {
      // Default rule-based fallback response if adapter is not provided
      replyText = this.generateFallbackResponse({
        context: tutorContext,
        assistanceLevel: activeLevel,
        isMarsSolarProblem,
        solarMode,
        userMessage: rawMessage
      });
    }

    // 7. Filter Citations & Sanitize Assessment Leaks
    replyText = filterApprovedCitations(replyText, approvedResources);
    replyText = sanitizeAssessmentAnswerLeaks(replyText, {
      assessmentRestricted,
      expectedAnswer: session.projectContext?.expectedAnswer
    });

    // 8. Construct Detour Offer if appropriate
    let detourOffer = null;
    if (shouldOfferRatiosDetour) {
      detourOffer = {
        detourId: 'detour-mars-ratios',
        topic: DETOUR_TOPICS.RATIOS_FRACTIONS,
        title: 'Scaling Solar Arrays with Ratios',
        reason: 'Understanding how power scales proportionally with surface area will help you calculate the Martian habitat array.',
        suggestedDetour: true
      };
    }

    // 9. Suggested Actions
    const suggestedActions = this.buildSuggestedActions({
      mode: session.mode,
      activeDetour: session.activeDetour,
      hasDetourOffer: Boolean(detourOffer),
      assistanceLevel: activeLevel,
      recommendCoach: assistanceTransition.recommendCoachEscalation
    });

    const assistanceSummary = solarMode
      ? buildSolarMotionAssistanceSummary({
          modeId: solarMode.id,
          stageNumber: solarMode.stageNumber,
          topic: rawMessage.slice(0, 120),
          assistanceLevel: activeLevel,
          citedSources: (approvedResources || []).map((r) => r.title).filter(Boolean).slice(0, 3)
        })
      : null;

    return {
      reply: replyText.trim(),
      assistanceLevel: activeLevel,
      transitionReason: assistanceTransition.transitionReason,
      detourOffer,
      suggestedActions,
      isFrustrated: assistanceTransition.isFrustrated,
      representationChanged: assistanceTransition.representationChanged,
      recommendCoachEscalation: assistanceTransition.recommendCoachEscalation,
      ...(assistanceSummary ? { assistanceSummary } : {})
    };
  }

  generateFallbackResponse({ context, assistanceLevel, isMarsSolarProblem, solarMode = null, userMessage }) {
    if (solarMode) {
      const stage = solarMode.stageNumber;
      if (assistanceLevel === 'hint') {
        return `[${solarMode.label} · Stage ${stage}] Before I suggest a next step, what is your prediction and which measured values (with units) do you already have? Remember to note any assumptions you are making, then tell me why your team is choosing that option.`;
      }
      if (assistanceLevel === 'scaffold') {
        return `[${solarMode.label} · Stage ${stage}] Let's check this step by step:\n1. Write down your observed value(s) with units (or label them as simulated).\n2. State one assumption or variable you held constant.\n3. Tell me what you expected vs what happened.\nShare Step 1 first—I won't guess missing measurements.`;
      }
      if (assistanceLevel === 'analogous_example') {
        return `[${solarMode.label} · Stage ${stage}] Parallel example (different numbers): if a 5.0 V panel delivers 200 mA (0.200 A), steady power is P = 5.0 × 0.200 = 1.0 W. Now apply the same method to your own recorded numbers and units, and explain your decision.`;
      }
      return `[${solarMode.label} · Stage ${stage}] What do you predict will happen first, and which observation or measurement (with units) are you starting from? ${solarMode.decisionCheckpointPrompt}`;
    }
    if (isMarsSolarProblem && assistanceLevel === 'hint') {
      return "Calculating power for the Mars habitat is all about scaling! Notice how the dust storm drops sunlight by a ratio of 1 to 4. What would happen to your required surface area if each panel produces only one-fourth of its normal power?";
    }
    if (isMarsSolarProblem && assistanceLevel === 'scaffold') {
      return "Let's break the Mars solar problem down into two steps:\n1. First, find how many Watts one square meter produces during a dust storm.\n2. Second, divide the total 24,000 W needed by that number to find the total area in m².\nWhat do you think is step 1?";
    }
    if (assistanceLevel === 'analogous_example') {
      return "Here is a similar example: Imagine a research buoy in the ocean needing 500 W. If 1 m² produces 50 W, the ratio is 500 / 50 = 10 m². Notice how dividing total power by power-per-area gives the area needed!";
    }
    return "What part of the calculation feels most uncertain right now? Tell me what you've calculated so far.";
  }

  buildSuggestedActions({ mode, activeDetour, hasDetourOffer, assistanceLevel, recommendCoach }) {
    const actions = [];

    if (hasDetourOffer) {
      actions.push("Let's do the detour", "I want to try the Mars numbers first");
    } else if (activeDetour) {
      actions.push("Next practice question", "Explain differently", "Return to my project");
    } else {
      if (assistanceLevel === 'elicit') actions.push("Give me a hint", "Break it down");
      else if (assistanceLevel === 'hint') actions.push("Show me a similar example", "Explain differently");
      else if (assistanceLevel === 'scaffold') actions.push("Walk me through it", "I'm stuck");
      else actions.push("Review my thinking", "Let me try another one");
    }

    if (recommendCoach) {
      actions.push("Ask my coach");
    }

    return actions.slice(0, 4);
  }
}
