import { useEffect, useState } from 'react';
import {
  Sparkles, BookOpen, Wrench, Bot, HelpCircle, CheckCircle2, XCircle,
  RotateCcw, ExternalLink, Compass, Layers, Send, Trash2, Award, SlidersHorizontal,
  ArrowRight, ArrowLeft, FlaskConical, Rocket, LayoutList
} from 'lucide-react';
import {
  LEARNING_MODES,
  EVIDENCE_MODES,
  resolveInteractiveStagePack,
  matchEdmentumCoursesForStage
} from './ecocoolInteractive.js';
import {
  startCreativeLaunch,
  getCreativeArtifacts,
  removeCreativeArtifact,
  artifactToPortfolioEvidence
} from '../creativeBridge.js';
import { KitTool } from './tools/ToolHost.jsx';
import { apiRequest } from '../../../services/api/apiClient.js';
import { hrefFor } from '../../../app/routes.js';
import { fetchMySubmissions, createSubmission } from '../../coach/evaluation/evaluationsStore.js';
import { confettiFrom, buzz } from '../../goals/celebrate.js';

const MODE_STORAGE_KEY = 'spark.pbl.learningMode.v1';
const EVIDENCE_STORAGE_KEY = 'spark.pbl.evidenceMode.v1';

const REFLECTION_STARTERS = [
  'I discovered that ',
  'My simulation test showed that ',
  'The biggest challenge was ',
  'Next I want to improve '
];

const CONFIDENCE_LEVELS = [
  { n: 1, face: '😵', label: 'Need help' },
  { n: 2, face: '🤔', label: 'Getting it' },
  { n: 3, face: '🙂', label: 'Solid' },
  { n: 4, face: '😎', label: 'Confident' },
  { n: 5, face: '🚀', label: 'Ready to teach' }
];

function readStored(key, fallback) {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}

/** Strip leading "1. ", "2) " numbering so <ol> never double-numbers ("1. 1."). */
function stripLeadingNumber(text) {
  return String(text || '').replace(/^\s*\d+[.)]\s+/, '');
}

/** Stage-specific Socratic fallback hint when Gemini API key is not configured locally. */
function buildSocraticFallbackHint(stagePack, phaseTitle, question) {
  const q = String(question || '').toLowerCase();
  const primaryConn = stagePack?.academicConnections?.[0];
  const rubric = stagePack?.rubricCriteria?.[0];

  if (q.includes('heat') || q.includes('asphalt') || q.includes('shade') || q.includes('cool') || q.includes('temp')) {
    return 'Socratic Hint: Compare the surface peak temperature of dark asphalt vs. shaded mulched soil in the simulator. What happens to root-zone temperature when you add a reflective canopy at a 15°–25° tilt, and why does blocking solar radiation before it hits the soil work better than watering at noon?';
  }
  if (q.includes('moisture') || q.includes('hysteresis') || q.includes('chatter') || q.includes('pump') || q.includes('sensor')) {
    return 'Socratic Hint: Imagine your pump turns ON at 35% moisture and OFF at 36%. What would happen every 10 seconds? Try widening the gap between Pump ON and Pump OFF to 15–20% in the Moisture Lab and check how much water you save.';
  }
  if (q.includes('enclosure') || q.includes('ip54') || q.includes('3d') || q.includes('print') || q.includes('tinker')) {
    return 'Socratic Hint: Water always travels downward with gravity. If rain splashes your outdoor sensor box, where should the cable exit sit, how thick should your walls be (>=2.2 mm), and how will you separate the wet soil probe from the dry micro:bit?';
  }
  if (q.includes('budget') || q.includes('ratio') || q.includes('scale') || q.includes('water') || q.includes('thb')) {
    return 'Socratic Hint: Start with one single unit (1 garden bed or 1 hex tile) for 1 day, then scale up by multiplying by days and units. Check whether your percentage savings hits at least 40% before scaling to the whole Bangkok community.';
  }
  if (q.includes('buoyancy') || q.includes('hex') || q.includes('float') || q.includes('flood')) {
    return 'Socratic Hint: Compare the downward weight of your deck (kg) against the upward buoyant force of the water displaced by your pontoons. What happens to stability if one corner holds a heavy solar battery?';
  }
  if (primaryConn) {
    return `Socratic Hint (${primaryConn.subject} · ${primaryConn.topic}): Before jumping to an answer, test one variable at a time. ${primaryConn.coachFallbackGuide}${rubric ? ` Keep your target in mind: ${rubric.criterion} (${rubric.target}).` : ''}`;
  }
  return `Socratic Hint for ${phaseTitle}: Pick one small test you can run right now in the simulator or Creative Space, record the before-and-after numbers, and explain what caused the difference.`;
}

/** Crisp inline SVG visual concept card so students see an actual visual brief, not a fake video icon over text. */
function VisualBriefDiagram({ programId, phaseId }) {
  const isHex = programId === 'hex-city-thailand-2026';
  if (isHex) {
    return (
      <svg viewBox="0 0 320 110" role="img" aria-label="Floating hex module buoyancy diagram" style={{ width: '100%', maxWidth: '340px', height: 'auto', borderRadius: '8px', background: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 58%, #0284c7 58%, #0369a1 100%)', border: '1px solid var(--gh-border)' }}>
        <polygon points="110,48 135,34 185,34 210,48 185,62 135,62" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        <rect x="128" y="60" width="16" height="14" rx="3" fill="#0f766e" />
        <rect x="176" y="60" width="16" height="14" rx="3" fill="#0f766e" />
        <text x="160" y="51" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#003c69">HEX DECK</text>
        <text x="24" y="24" fontSize="9" fontWeight="700" fill="#003c69">Solar + Food Zone</text>
        <text x="24" y="88" fontSize="9" fontWeight="700" fill="#ffffff">Chao Phraya Buoyant Force ↑</text>
        <text x="218" y="24" fontSize="9" fontWeight="700" fill="#003c69">Downward Load ↓</text>
      </svg>
    );
  }
  const showMoisture = phaseId === 'define' || phaseId === 'prototype' || phaseId === 'test';
  if (showMoisture) {
    return (
      <svg viewBox="0 0 320 110" role="img" aria-label="Smart drip hysteresis loop diagram" style={{ width: '100%', maxWidth: '340px', height: 'auto', borderRadius: '8px', background: 'linear-gradient(180deg, #ecfeff 0%, #cffafe 52%, #78350f 52%, #451a03 100%)', border: '1px solid var(--gh-border)' }}>
        <rect x="24" y="20" width="84" height="28" rx="6" fill="#003c69" />
        <text x="66" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Sensor &lt; 35%</text>
        <path d="M108 34 L134 34" stroke="#0284c7" strokeWidth="2.5" />
        <rect x="134" y="20" width="82" height="28" rx="6" fill="#059669" />
        <text x="175" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Drip ON 17:00</text>
        <path d="M216 34 L240 34" stroke="#0284c7" strokeWidth="2.5" />
        <rect x="240" y="20" width="64" height="28" rx="6" fill="#7c3aed" />
        <text x="272" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">OFF ≥ 55%</text>
        <text x="160" y="82" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fef3c7">Root-Zone Soil · Hysteresis stops pump chatter (-40%+ water)</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 110" role="img" aria-label="Bangkok microclimate heat shielding diagram" style={{ width: '100%', maxWidth: '340px', height: 'auto', borderRadius: '8px', background: 'linear-gradient(180deg, #fef9c3 0%, #fde68a 58%, #334155 58%, #1e293b 100%)', border: '1px solid var(--gh-border)' }}>
      <circle cx="40" cy="24" r="12" fill="#f59e0b" />
      <text x="62" y="27" fontSize="9.5" fontWeight="700" fill="#92400e">Bangkok Sun: 38°C Air</text>
      <rect x="22" y="64" width="118" height="32" rx="5" fill="#dc2626" opacity="0.88" />
      <text x="81" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Bare Asphalt: 52°C</text>
      <text x="81" y="91" textAnchor="middle" fontSize="8.5" fill="#fee2e2">High heat stress</text>
      <polygon points="172,44 294,36 298,44 176,52" fill="#0ea5e9" stroke="#003c69" strokeWidth="1.5" />
      <rect x="174" y="64" width="124" height="32" rx="5" fill="#15803d" />
      <text x="236" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Shaded Mulch: ≤28°C</text>
      <text x="236" y="91" textAnchor="middle" fontSize="8.5" fill="#dcfce7">Target met (-12°C+)</text>
    </svg>
  );
}

/**
 * 4-Step Interactive Student Mission Cockpit for PBL Studio.
 * Replaces passive vertical lesson-plan checklists with a focused, action-first
 * self-paced workflow:
 *   Step 1: Discover & Quick Check
 *   Step 2: Run Interactive Lab & Study Boost
 *   Step 3: Build in Creative Space
 *   Step 4: Reflect, Submit Evidence & Level Up
 */
export function InteractiveStagePanel({
  program,
  phase,
  uid,
  isCoach = false,
  kit = null,
  tools = null,
  phases = [],
  onSelectPhase = null,
  onSaveArtifactToPortfolio = null,
  say = null
}) {
  const phaseId = phase?.id || phase?.phaseId || 'explore';
  const stagePack = resolveInteractiveStagePack(program, phase);

  const [activeStep, setActiveStep] = useState(1);
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [learningMode, setLearningMode] = useState(() => readStored(MODE_STORAGE_KEY, 'standard'));
  const [evidenceMode, setEvidenceMode] = useState(() => readStored(EVIDENCE_STORAGE_KEY, 'prototype'));
  const [artifacts, setArtifacts] = useState(() => getCreativeArtifacts(program?.id));

  // Embedded Lab selector (Step 2)
  const phaseToolIds = (kit?.phaseTools?.[phaseId] || []).filter((tid) => kit?.tools?.some((t) => t.id === tid));
  const fallbackToolIds = !phaseToolIds.length && kit?.tools?.length ? [kit.tools[0].id] : [];
  const availableToolIds = phaseToolIds.length ? phaseToolIds : fallbackToolIds;
  const [selectedToolId, setSelectedToolId] = useState(availableToolIds[0] || null);

  // Formative concept quiz state (Step 1)
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState({});

  // Truthful Edmentum links state (Step 2)
  const [edmentumState, setEdmentumState] = useState({ loading: false, providerStatus: 'unknown', enrolledCourses: [] });

  // Direct Stage Evidence submission state (Step 4)
  const [evTitle, setEvTitle] = useState(() => `${phase?.title || 'Stage'} Evidence`);
  const [evNotes, setEvNotes] = useState('');
  const [evLink, setEvLink] = useState('');
  const [confidence, setConfidence] = useState(3);
  const [submittingEv, setSubmittingEv] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');

  // Contextual Socratic AI Coach state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);

  // Live coach evaluation feedback & revision resubmission state
  const [mySubmissions, setMySubmissions] = useState([]);
  const [revisionDrafts, setRevisionDrafts] = useState({});
  const [resubmittingId, setResubmittingId] = useState(null);

  useEffect(() => {
    setActiveStep(1);
    setArtifacts(getCreativeArtifacts(program?.id));
    setQuizAnswers({});
    setQuizSubmitted({});
    setAiMessages([]);
    setEvTitle(`${phase?.title || 'Stage'} Evidence`);
    setEvNotes('');
    setEvLink('');
    setSubmittedNotice('');
    setSelectedToolId(availableToolIds[0] || null);
  }, [program?.id, phaseId]);

  useEffect(() => {
    if (!uid || isCoach || !program?.id) return undefined;
    let cancelled = false;
    fetchMySubmissions({ programId: program.id })
      .then((items) => { if (!cancelled && Array.isArray(items)) setMySubmissions(items); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [uid, isCoach, program?.id, phaseId]);

  useEffect(() => {
    if (!uid || !stagePack) return undefined;
    let cancelled = false;
    setEdmentumState((prev) => ({ ...prev, loading: true }));
    apiRequest('GET', `/api/edmentum/pbl-links?programId=${encodeURIComponent(program.id)}`)
      .then((res) => {
        if (!cancelled && res) {
          setEdmentumState({
            loading: false,
            providerStatus: res.providerStatus || 'not_connected',
            enrolledCourses: Array.isArray(res.enrolledCourses) ? res.enrolledCourses : []
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEdmentumState({ loading: false, providerStatus: 'not_connected', enrolledCourses: [] });
        }
      });
    return () => { cancelled = true; };
  }, [uid, program?.id, Boolean(stagePack)]);

  if (!stagePack) return null;

  const chooseLearningMode = (modeId) => {
    setLearningMode(modeId);
    try { window.localStorage.setItem(MODE_STORAGE_KEY, modeId); } catch { /* ignore */ }
  };

  const chooseEvidenceMode = (modeId) => {
    setEvidenceMode(modeId);
    try { window.localStorage.setItem(EVIDENCE_STORAGE_KEY, modeId); } catch { /* ignore */ }
  };

  const handleLaunchCreativeTool = (tool) => {
    startCreativeLaunch({
      programId: program.id,
      programTitle: program.title,
      phaseId,
      sessionTitle: phase.title,
      toolKind: tool.toolKind,
      starterTemplate: tool.starterTemplate || null,
      returnHash: hrefFor.program(program.id, 'plan')
    });
    if (tool.actionType === 'phase' && typeof window.switchPhase === 'function') {
      // Call switchPhase directly — App.jsx clears the hash internally and renders the STEAM lab
      window.switchPhase(tool.phaseTarget);
    } else if (tool.routeHash) {
      window.location.hash = tool.routeHash;
    }
  };

  const handleAttachArtifact = (artifact) => {
    const ev = artifactToPortfolioEvidence(artifact);
    if (onSaveArtifactToPortfolio) {
      onSaveArtifactToPortfolio(ev, artifact);
      say?.(`Submitted "${artifact.title}" directly to your Mastery Portfolio!`);
      setSubmittedNotice(`Submitted "${artifact.title}" to Mastery Portfolio & Coach Evaluation Desk.`);
    }
  };

  const handleDeleteArtifact = (artifactId) => {
    setArtifacts(removeCreativeArtifact(program.id, artifactId));
  };

  const handleDirectStageSubmit = async (e) => {
    e.preventDefault();
    if (submittingEv) return;
    const cleanNotes = evNotes.trim();
    const cleanTitle = evTitle.trim() || `${phase.title} Evidence`;
    if (!cleanNotes && !evLink.trim()) {
      say?.('Add a short reflection or link before submitting.');
      return;
    }
    setSubmittingEv(true);
    try {
      const kindMap = { prototype: 'media', video: 'media', data_code: 'data', visual_poster: 'media' };
      const evItem = {
        sourceKey: `${program.id}:${phaseId}:stage-evidence`,
        phase: phaseId,
        kind: kindMap[evidenceMode] || 'note',
        title: cleanTitle,
        body: `${cleanNotes}${confidence ? ` (Self-confidence: ${confidence}/5)` : ''}`.trim(),
        link: evLink.trim(),
        competencies: phase.competencies || []
      };
      if (onSaveArtifactToPortfolio) {
        onSaveArtifactToPortfolio(evItem, { toolKind: evidenceMode, title: cleanTitle });
      }
      if (uid && !isCoach) {
        const refreshed = await fetchMySubmissions({ programId: program.id }).catch(() => null);
        if (Array.isArray(refreshed)) setMySubmissions(refreshed);
      }
      confettiFrom(e.currentTarget, { big: true });
      buzz([20, 40, 20]);
      setSubmittedNotice(`"${cleanTitle}" saved to your Mastery Portfolio & sent to your coach!`);
      say?.('Stage evidence submitted to your Mastery Portfolio & Coach!');
    } finally {
      setSubmittingEv(false);
    }
  };

  const askAiCoach = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean || aiBusy) return;
    setAiOpen(true);
    setAiQuestion('');
    setAiMessages((prev) => [...prev, { role: 'learner', text: clean }]);
    setAiBusy(true);
    try {
      const contextualPrompt = [
        `Project: ${program.title}`,
        `Current Stage: ${phase.title} (${phaseId})`,
        `Learning Mode: ${learningMode}`,
        `Student Question: ${clean}`,
        'Coach using Socratic questions and short age-appropriate hints. Never give away final answers or write complete assignments.'
      ].join('\n');

      const res = await apiRequest('POST', '/api/chat', {
        message: contextualPrompt,
        context: `pbl:${program.id}:${phaseId}`,
        ageBand: '12-14'
      });
      const reply = res?.reply || res?.response || res?.text;
      setAiMessages((prev) => [
        ...prev,
        { role: 'coach', text: reply || buildSocraticFallbackHint(stagePack, phase.title, clean) }
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: 'coach', text: buildSocraticFallbackHint(stagePack, phase.title, clean) }
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  const handleResubmitRevision = async (sub) => {
    const note = String(revisionDrafts[sub.id] || '').trim();
    if (!note || resubmittingId) return;
    setResubmittingId(sub.id);
    try {
      await createSubmission({
        studentId: uid,
        classId: sub.classId,
        programId: program.id,
        projectTitle: program.title,
        milestoneStage: sub.milestoneStage || phaseId,
        milestoneTitle: sub.milestoneTitle,
        sessionNumber: sub.sessionNumber || 1,
        sourceKey: sub.sourceKey || `${program.id}:${sub.milestoneStage || phaseId}:${sub.milestoneTitle}`,
        competencies: sub.competencies || [],
        reflection: note,
        evidence: { ...(sub.evidence || {}), reflection: note }
      });
      setRevisionDrafts((prev) => ({ ...prev, [sub.id]: '' }));
      const refreshed = await fetchMySubmissions({ programId: program.id });
      setMySubmissions(refreshed);
      say?.('Revision resubmitted to your coach!');
    } finally {
      setResubmittingId(null);
    }
  };

  const steps = (stagePack.selfPacedSteps?.[learningMode] || stagePack.selfPacedSteps?.standard || []).map(stripLeadingNumber);
  const matchedEdmentum = matchEdmentumCoursesForStage(edmentumState.enrolledCourses, stagePack.academicConnections);
  const stageArtifacts = artifacts.filter((a) => !a.phaseId || a.phaseId === phaseId);
  const stageSubmissions = mySubmissions.filter((s) => !s.milestoneStage || s.milestoneStage === phaseId);
  const conceptQuiz = Array.isArray(stagePack.conceptCheck) ? stagePack.conceptCheck : [];
  const quizDoneCount = conceptQuiz.filter((q) => quizSubmitted[q.id]).length;
  const step1Done = conceptQuiz.length > 0 && quizDoneCount === conceptQuiz.length;
  const step2Done = Boolean(availableToolIds.some((tid) => tools?.data?.(tid)));
  const step3Done = stageArtifacts.length > 0;
  const step4Done = stageSubmissions.length > 0 || Boolean(submittedNotice);

  const currentPhaseIdx = phases.findIndex((ph) => (ph.id || ph.phaseId) === phaseId);
  const nextPhase = currentPhaseIdx >= 0 && currentPhaseIdx < phases.length - 1 ? phases[currentPhaseIdx + 1] : null;

  const cockpitSteps = [
    { n: 1, label: 'Discover & Check', icon: Compass, done: step1Done },
    { n: 2, label: 'Interactive Lab', icon: FlaskConical, done: step2Done },
    { n: 3, label: 'Creative Space', icon: Wrench, done: step3Done },
    { n: 4, label: 'Submit & Level Up', icon: Rocket, done: step4Done }
  ];

  const isStepVisible = (n) => showAllSteps || activeStep === n;

  return (
    <section
      className="gh-card"
      aria-label="Interactive Self-Paced Stage Experience"
      style={{
        marginBottom: '1.1rem',
        border: '1px solid var(--gh-border)',
        borderTop: '4px solid var(--gh-purple, #8250a0)',
        padding: '1.15rem'
      }}
    >
      {/* Compact Mission Cockpit Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.9rem' }}>
        <div style={{ flex: '1 1 320px' }}>
          <span className="pb-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={13} aria-hidden="true" />
            {currentPhaseIdx >= 0 ? `Stage ${currentPhaseIdx + 1} of ${phases.length} · ` : ''}Interactive Mission · WeLearn Academy Bangkok
          </span>
          <h3 className="pb-h3" style={{ margin: '0.2rem 0 0.3rem', fontSize: '1.22rem' }}>{phase.title}</h3>
          <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.5, color: 'var(--gh-text-2)' }}>
            {stagePack.introHook}
          </p>
        </div>

        {/* Pace & Format Picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: '240px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--gh-text-3)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <SlidersHorizontal size={12} aria-hidden="true" /> Choose your pace
            </span>
            <button
              type="button"
              className="gh-btn gh-btn-ghost gh-btn-sm"
              style={{ fontSize: '0.72rem', padding: '0.12rem 0.45rem' }}
              onClick={() => setShowAllSteps((v) => !v)}
            >
              <LayoutList size={12} aria-hidden="true" /> {showAllSteps ? 'Focus 1 Step' : 'Show All'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }} role="group" aria-label="Learning support mode">
            {LEARNING_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`gh-btn gh-btn-sm ${learningMode === m.id ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                aria-pressed={learningMode === m.id}
                onClick={() => chooseLearningMode(m.id)}
                title={m.shortDesc}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', alignItems: 'center' }} role="group" aria-label="Preferred evidence format">
            <span style={{ fontSize: '0.72rem', color: 'var(--gh-text-3)' }}>Format:</span>
            {EVIDENCE_MODES.map((em) => (
              <button
                key={em.id}
                type="button"
                className={`gh-btn gh-btn-sm ${evidenceMode === em.id ? 'gh-btn-primary' : 'gh-btn-ghost'}`}
                style={{ fontSize: '0.72rem', padding: '0.15rem 0.45rem' }}
                aria-pressed={evidenceMode === em.id}
                onClick={() => chooseEvidenceMode(em.id)}
              >
                {em.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Step Mission Stepper Bar */}
      <nav
        aria-label="Mission steps"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.45rem',
          marginBottom: '1rem'
        }}
      >
        {cockpitSteps.map(({ n, label, icon: Icon, done }) => {
          const isCurrent = !showAllSteps && activeStep === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => { setShowAllSteps(false); setActiveStep(n); }}
              aria-current={isCurrent ? 'step' : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 0.75rem',
                borderRadius: '10px',
                cursor: 'pointer',
                textAlign: 'left',
                font: 'inherit',
                fontSize: '0.83rem',
                fontWeight: isCurrent ? 700 : 600,
                border: isCurrent ? '2px solid var(--gh-purple, #8250a0)' : '1px solid var(--gh-border)',
                background: isCurrent ? 'rgba(130, 80, 160, 0.1)' : done ? 'rgba(22, 163, 74, 0.08)' : 'var(--gh-surface-2, #f8fafc)',
                color: 'var(--gh-text-1)'
              }}
            >
              <span
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  flexShrink: 0,
                  background: done ? '#16a34a' : isCurrent ? 'var(--gh-purple, #8250a0)' : 'var(--gh-border)',
                  color: done || isCurrent ? '#fff' : 'var(--gh-text-2)'
                }}
              >
                {done ? '✓' : n}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Icon size={14} aria-hidden="true" /> {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ==================== STEP 1: DISCOVER & QUICK CHECK ==================== */}
      <div hidden={!isStepVisible(1)} style={{ marginBottom: showAllSteps ? '1.1rem' : 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.9rem' }}>
          {/* Visual Concept Diagram + Self-Paced Mission Steps */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {stagePack.videoSpotlight && (
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', gap: '0.5rem' }}>
                  <strong style={{ fontSize: '0.9rem' }}>{stagePack.videoSpotlight.title}</strong>
                  <span className="gh-badge" style={{ fontSize: '0.7rem' }}>Visual Guide</span>
                </div>
                <div style={{ marginBottom: '0.55rem' }}>
                  <VisualBriefDiagram programId={program.id} phaseId={phaseId} />
                </div>
                <ul className="pb-bullets" style={{ margin: 0, fontSize: '0.83rem' }}>
                  {stagePack.videoSpotlight.keyTakeaways.map((kt) => <li key={kt}>{kt}</li>)}
                </ul>
              </div>
            )}

            <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
                <Compass size={14} aria-hidden="true" /> Your Mission Steps ({LEARNING_MODES.find((m) => m.id === learningMode)?.label})
              </strong>
              <ol style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', fontSize: '0.85rem', lineHeight: 1.55 }}>
                {steps.map((st, idx) => <li key={idx} style={{ marginBottom: '0.3rem' }}>{st}</li>)}
              </ol>
            </div>
          </div>

          {/* Interactive Concept Check */}
          {conceptQuiz.length > 0 && (
            <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <HelpCircle size={14} aria-hidden="true" /> Interactive Concept Check
                </strong>
                <span className="gh-badge" style={{ fontSize: '0.72rem' }}>{quizDoneCount}/{conceptQuiz.length} checked</span>
              </div>
              {conceptQuiz.map((q, idx) => {
                const picked = quizAnswers[q.id];
                const submitted = Boolean(quizSubmitted[q.id]);
                const correct = picked === q.correctIndex;
                return (
                  <div key={q.id} style={{ marginBottom: idx < conceptQuiz.length - 1 ? '0.8rem' : 0 }}>
                    <p style={{ margin: '0 0 0.45rem', fontSize: '0.84rem', fontWeight: 600 }}>{idx + 1}. {q.prompt}</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                      {q.options.map((opt, optIdx) => (
                        <button
                          key={opt}
                          type="button"
                          className={`gh-btn gh-btn-sm ${submitted && optIdx === q.correctIndex ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                          style={{ textAlign: 'left', justifyContent: 'flex-start', whiteSpace: 'normal', fontSize: '0.81rem' }}
                          disabled={submitted}
                          onClick={() => {
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                            setQuizSubmitted((prev) => ({ ...prev, [q.id]: true }));
                          }}
                        >
                          <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                        </button>
                      ))}
                    </div>
                    {submitted && (
                      <div style={{ marginTop: '0.4rem', fontSize: '0.8rem', padding: '0.5rem 0.65rem', borderRadius: '6px', background: correct ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.1)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}>
                          {correct ? <CheckCircle2 size={14} aria-hidden="true" /> : <XCircle size={14} aria-hidden="true" />}
                          {correct ? 'Spot on!' : 'Try thinking about this again:'}
                        </span>{' '}
                        {q.explanation}
                        {!correct && (
                          <button
                            type="button"
                            className="gh-btn gh-btn-ghost gh-btn-sm"
                            style={{ marginLeft: '0.5rem', fontSize: '0.74rem' }}
                            onClick={() => {
                              setQuizAnswers((prev) => { const n = { ...prev }; delete n[q.id]; return n; });
                              setQuizSubmitted((prev) => { const n = { ...prev }; delete n[q.id]; return n; });
                            }}
                          >
                            <RotateCcw size={12} aria-hidden="true" /> Retry
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <p style={{ margin: '0.55rem 0 0', fontSize: '0.74rem', color: 'var(--gh-text-3)' }}>
                Instant practice check — your coach reviews your final project evidence for mastery.
              </p>
            </div>
          )}
        </div>

        {!showAllSteps && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.9rem' }}>
            <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(2)}>
              Step 2: Try the Interactive Lab <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== STEP 2: INTERACTIVE LAB & ACADEMICS ==================== */}
      <div hidden={!isStepVisible(2)} style={{ marginBottom: showAllSteps ? '1.1rem' : 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0.9rem', alignItems: 'start' }}>
          {/* Embedded Interactive Simulator right inside Step 2 */}
          {kit && tools && availableToolIds.length > 0 ? (
            <div style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.6rem' }}>
                <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <FlaskConical size={15} aria-hidden="true" /> Hands-On Simulator
                </strong>
                {availableToolIds.length > 1 && (
                  <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                    {availableToolIds.map((tid) => {
                      const meta = kit.tools.find((t) => t.id === tid);
                      return (
                        <button
                          key={tid}
                          type="button"
                          className={`gh-btn gh-btn-sm ${selectedToolId === tid ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                          onClick={() => setSelectedToolId(tid)}
                        >
                          {meta?.emoji} {meta?.title?.split('&')[0]?.trim() || tid}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {selectedToolId && (
                <KitTool
                  programId={program.id}
                  id={selectedToolId}
                  data={tools.data(selectedToolId)}
                  save={(d) => tools.save(selectedToolId, d)}
                  peek={tools.data}
                />
              )}
            </div>
          ) : (
            <div style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem' }}>
                <FlaskConical size={15} aria-hidden="true" /> Interactive Investigation
              </strong>
              <p style={{ margin: '0 0 0.65rem', fontSize: '0.84rem', color: 'var(--gh-text-2)' }}>
                Launch the interactive simulation lab in Step 3 to test your design hypotheses and collect real measurements.
              </p>
              <button type="button" className="gh-btn gh-btn-primary gh-btn-sm" onClick={() => setActiveStep(3)}>
                Jump to Creative Space Labs <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Edmentum Academic Connections */}
          <div style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <BookOpen size={14} aria-hidden="true" /> Edmentum Academic Connections
              </strong>
              <span className="gh-badge" style={{ fontSize: '0.7rem' }}>
                {edmentumState.providerStatus === 'connected' ? 'Edmentum Live' : 'Study Guide'}
              </span>
            </div>

            {matchedEdmentum.length > 0 && (
              <div style={{ marginBottom: '0.55rem', padding: '0.5rem 0.6rem', borderRadius: '6px', background: 'rgba(22,163,74,0.1)', fontSize: '0.8rem' }}>
                <strong>Matched Edmentum Courses:</strong>
                <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1rem' }}>
                  {matchedEdmentum.map((c) => (
                    <li key={c.classId}>
                      <a href={hrefFor.edmentum()} style={{ fontWeight: 600 }}>{c.title}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {(stagePack.academicConnections || []).map((conn) => (
                <li key={`${conn.subject}-${conn.topic}`} style={{ fontSize: '0.82rem', padding: '0.5rem 0.65rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                  <strong style={{ color: 'var(--gh-purple, #8250a0)' }}>{conn.subject}:</strong> <span>{conn.topic}</span>
                  <p style={{ margin: '0.25rem 0 0', color: 'var(--gh-text-2)', fontSize: '0.79rem', lineHeight: 1.45 }}>{conn.coachFallbackGuide}</p>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: '0.55rem' }}>
              <a href={hrefFor.edmentum()} className="pb-link" style={{ fontSize: '0.8rem' }}>
                Open Edmentum Learning Hub <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {!showAllSteps && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.9rem' }}>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(1)}>
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
            <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(3)}>
              Step 3: Build in Creative Space <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== STEP 3: CREATIVE SPACE LAUNCHPAD ==================== */}
      <div hidden={!isStepVisible(3)} style={{ marginBottom: showAllSteps ? '1.1rem' : 0 }}>
        <div style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
          <strong style={{ fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
            <Wrench size={15} aria-hidden="true" /> Creative Space Launchpad
          </strong>
          <p style={{ margin: '0 0 0.65rem', fontSize: '0.82rem', color: 'var(--gh-text-2)' }}>
            Open a tool to build your prototype, run a simulation, or design a visual. Click <strong>Save &amp; Return to Project</strong> when finished and your work appears right here.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.55rem' }}>
            {(stagePack.creativeTools || []).map((tool) => (
              <button
                key={`${tool.toolKind}-${tool.label}`}
                type="button"
                className="gh-btn gh-btn-secondary"
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.7rem 0.85rem', height: 'auto', whiteSpace: 'normal', width: '100%' }}
                onClick={() => handleLaunchCreativeTool(tool)}
              >
                <span>
                  <strong style={{ display: 'block', fontSize: '0.86rem', marginBottom: '0.15rem' }}>{tool.label}</strong>
                  <small style={{ color: 'var(--gh-text-3)', fontWeight: 400, display: 'block', lineHeight: 1.35 }}>{tool.description}</small>
                </span>
                <ExternalLink size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
              </button>
            ))}
          </div>

          {stageArtifacts.length > 0 && (
            <div style={{ marginTop: '0.8rem', paddingTop: '0.7rem', borderTop: '1px dashed var(--gh-border)' }}>
              <strong style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.45rem' }}>
                <Layers size={14} aria-hidden="true" /> Saved from Creative Space ({stageArtifacts.length})
              </strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.5rem' }}>
                {stageArtifacts.map((art) => (
                  <li key={art.id} style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                      <strong>{art.title}</strong>
                      <span className="gh-badge">{art.toolKind}</span>
                    </div>
                    {art.summary && <p style={{ margin: '0.25rem 0 0.45rem', color: 'var(--gh-text-2)' }}>{art.summary}</p>}
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {!isCoach && onSaveArtifactToPortfolio && (
                        <button type="button" className="gh-btn gh-btn-primary gh-btn-sm" onClick={() => handleAttachArtifact(art)}>
                          <Award size={12} aria-hidden="true" /> Submit to Mastery Portfolio
                        </button>
                      )}
                      <button type="button" className="gh-btn gh-btn-ghost gh-btn-sm" onClick={() => handleDeleteArtifact(art.id)} aria-label={`Remove ${art.title}`}>
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {!showAllSteps && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.9rem' }}>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(2)}>
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
            <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(4)}>
              Step 4: Submit Evidence &amp; Level Up <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== STEP 4: SUBMIT EVIDENCE & LEVEL UP ==================== */}
      <div hidden={!isStepVisible(4)}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.9rem', alignItems: 'start' }}>
          {/* Direct Inline Stage Evidence Form */}
          <form
            onSubmit={handleDirectStageSubmit}
            style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}
          >
            <strong style={{ fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
              <Rocket size={15} aria-hidden="true" /> Submit Stage Evidence to Portfolio &amp; Coach
            </strong>
            <p style={{ margin: '0 0 0.6rem', fontSize: '0.8rem', color: 'var(--gh-text-2)' }}>
              Share what you built, measured, or discovered. Your coach reviews your work to unlock verified competencies.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                Evidence Title
                <input
                  type="text"
                  className="gh-input"
                  style={{ marginTop: '0.2rem', fontSize: '0.84rem' }}
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  required
                />
              </label>

              <div>
                <span style={{ fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>Quick reflection starters:</span>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                  {REFLECTION_STARTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="gh-btn gh-btn-ghost gh-btn-sm"
                      style={{ fontSize: '0.74rem', border: '1px solid var(--gh-border)' }}
                      onClick={() => setEvNotes((cur) => `${cur}${cur ? ' ' : ''}${st}`)}
                    >
                      + {st.trim()}
                    </button>
                  ))}
                </div>
                <textarea
                  className="gh-input"
                  rows={3}
                  style={{ fontSize: '0.84rem', width: '100%' }}
                  placeholder="What did your test or prototype show? Include numbers or key decisions..."
                  value={evNotes}
                  onChange={(e) => setEvNotes(e.target.value)}
                />
              </div>

              <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                Optional Link (Canva, photo, video, or GitHub URL)
                <input
                  type="url"
                  className="gh-input"
                  style={{ marginTop: '0.2rem', fontSize: '0.84rem' }}
                  placeholder="https://"
                  value={evLink}
                  onChange={(e) => setEvLink(e.target.value)}
                />
              </label>

              <div>
                <span style={{ fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>How confident do you feel about this stage?</span>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                  {CONFIDENCE_LEVELS.map((c) => (
                    <button
                      key={c.n}
                      type="button"
                      className={`gh-btn gh-btn-sm ${confidence === c.n ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                      onClick={() => setConfidence(c.n)}
                    >
                      {c.face} {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {submittedNotice && (
                <div role="status" style={{ padding: '0.5rem 0.65rem', borderRadius: '8px', background: 'rgba(22,163,74,0.12)', fontSize: '0.81rem', fontWeight: 600, color: '#166534' }}>
                  ✓ {submittedNotice}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.2rem' }}>
                {!isCoach && (
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ whiteSpace: 'normal', maxWidth: '100%' }} disabled={submittingEv}>
                    <Award size={15} aria-hidden="true" /> {submittingEv ? 'Submitting…' : 'Submit Stage Evidence to Portfolio & Coach'}
                  </button>
                )}
                <a href={hrefFor.pbl('portfolio')} className="pb-link" style={{ fontSize: '0.82rem' }}>
                  View Mastery Portfolio <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            </div>
          </form>

          {/* Right: Coach Feedback / Revision Loop + Rubric + My Universe */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {stageSubmissions.length > 0 && (
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
                <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.45rem' }}>
                  <Award size={14} aria-hidden="true" /> Coach Evaluation &amp; Mastery Status ({stageSubmissions.length})
                </strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {stageSubmissions.map((sub) => (
                    <li key={sub.id} style={{ padding: '0.55rem 0.65rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <strong>{sub.milestoneTitle}</strong>
                        <span className="gh-badge">
                          {sub.status === 'approved' ? 'Approved ✓' : sub.status === 'revision_requested' ? 'Revision Requested' : 'Pending Coach Review'}
                        </span>
                      </div>
                      {sub.coachFeedback && (
                        <p style={{ margin: '0.25rem 0 0.35rem', color: 'var(--gh-text-2)' }}>
                          <strong>Coach feedback:</strong> {sub.coachFeedback}
                        </p>
                      )}
                      {sub.status === 'revision_requested' && (
                        <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
                          <input
                            type="text"
                            className="gh-input"
                            style={{ fontSize: '0.78rem', padding: '0.32rem 0.5rem' }}
                            placeholder="Describe what you improved and resubmit..."
                            value={revisionDrafts[sub.id] || ''}
                            onChange={(e) => setRevisionDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                          />
                          <button
                            type="button"
                            className="gh-btn gh-btn-primary gh-btn-sm"
                            disabled={resubmittingId === sub.id || !String(revisionDrafts[sub.id] || '').trim()}
                            onClick={() => handleResubmitRevision(sub)}
                          >
                            Resubmit
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {Array.isArray(stagePack.rubricCriteria) && stagePack.rubricCriteria.length > 0 && (
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
                <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: '0.4rem' }}>What Great Work Looks Like (Rubric)</strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {stagePack.rubricCriteria.map((rc, idx) => (
                    <li key={idx} style={{ fontSize: '0.8rem', color: 'var(--gh-text-2)' }}>
                      <strong style={{ textTransform: 'capitalize', color: 'var(--gh-text-1)' }}>{rc.pillar}:</strong> {rc.criterion}{rc.target ? ` — ${rc.target}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stagePack.universeLink && (
              <div style={{ padding: '0.75rem 0.85rem', borderRadius: '10px', background: 'linear-gradient(135deg, rgba(0,60,105,0.08), rgba(130,80,160,0.12))', border: '1px solid var(--gh-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '0.8rem' }}>
                  <strong style={{ display: 'block' }}>{stagePack.universeLink.title}</strong>
                  <span style={{ color: 'var(--gh-text-2)' }}>{stagePack.universeLink.description}</span>
                </div>
                <a href="#/dashboard/universe" className="gh-btn gh-btn-secondary gh-btn-sm">
                  Explore My Universe <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </div>

        {!showAllSteps && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.9rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(3)}>
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
            {nextPhase && onSelectPhase && (
              <button
                type="button"
                className="gh-btn gh-btn-primary"
                onClick={() => onSelectPhase(nextPhase.id || nextPhase.phaseId)}
              >
                Next Stage: {nextPhase.title} <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ==================== COMPACT SOCRATIC AI COACH BAR ==================== */}
      <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--gh-border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
          <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Bot size={15} aria-hidden="true" /> Context-Aware AI Coach (Hints, Not Answers)
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
            {(stagePack.aiCoachPrompts || []).map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="gh-btn gh-btn-ghost gh-btn-sm"
                style={{ fontSize: '0.74rem', border: '1px solid var(--gh-border)', textAlign: 'left', whiteSpace: 'normal' }}
                onClick={() => askAiCoach(prompt)}
                disabled={aiBusy}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); askAiCoach(aiQuestion); }} style={{ display: 'flex', gap: '0.4rem' }}>
          <input
            type="text"
            className="gh-input"
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.6rem' }}
            placeholder={`Stuck on ${phase.title}? Ask for a Socratic hint…`}
            value={aiQuestion}
            onChange={(e) => setAiQuestion(e.target.value)}
            disabled={aiBusy}
          />
          <button type="submit" className="gh-btn gh-btn-primary gh-btn-sm" disabled={aiBusy || !aiQuestion.trim()}>
            <Send size={13} aria-hidden="true" /> Get Hint
          </button>
        </form>
        {aiOpen && aiMessages.length > 0 && (
          <div style={{ marginTop: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '210px', overflowY: 'auto' }}>
            {aiMessages.map((msg, i) => (
              <div
                key={i}
                style={{
                  padding: '0.5rem 0.65rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  background: msg.role === 'learner' ? 'rgba(130,80,160,0.12)' : 'var(--gh-surface-2, #f8fafc)',
                  border: '1px solid var(--gh-border)'
                }}
              >
                <strong>{msg.role === 'learner' ? 'You' : 'SPARK AI Coach'}:</strong> {msg.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
