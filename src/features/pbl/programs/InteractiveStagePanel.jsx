import { useEffect, useState } from 'react';
import {
  Sparkles, BookOpen, Wrench, Bot, HelpCircle, CheckCircle2, XCircle,
  RotateCcw, ExternalLink, Compass, Layers, Send, Trash2, Award, Video, SlidersHorizontal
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
import { apiRequest } from '../../../services/api/apiClient.js';
import { hrefFor } from '../../../app/routes.js';
import { fetchMySubmissions, createSubmission } from '../../coach/evaluation/evaluationsStore.js';

const MODE_STORAGE_KEY = 'spark.pbl.learningMode.v1';
const EVIDENCE_STORAGE_KEY = 'spark.pbl.evidenceMode.v1';

function readStored(key, fallback) {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}

/**
 * Reusable Interactive Self-Paced Stage Experience for PBL Studio.
 * Transforms checklist stages into an independent, adaptive learning environment
 * connecting Academic Learning (Edmentum + Coach Fallback), Creative Space
 * (3D TinkerStudio, Canva, STEAM Labs), Contextual AI Coaching, Formative Checks,
 * and 1-click Mastery Portfolio Evidence Submission.
 */
export function InteractiveStagePanel({
  program,
  phase,
  uid,
  isCoach = false,
  onSaveArtifactToPortfolio = null,
  say = null
}) {
  const phaseId = phase?.id || phase?.phaseId || 'explore';
  const stagePack = resolveInteractiveStagePack(program, phase);

  const [learningMode, setLearningMode] = useState(() => readStored(MODE_STORAGE_KEY, 'standard'));
  const [evidenceMode, setEvidenceMode] = useState(() => readStored(EVIDENCE_STORAGE_KEY, 'prototype'));
  const [artifacts, setArtifacts] = useState(() => getCreativeArtifacts(program?.id));

  // Formative concept quiz state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState({});

  // Truthful Edmentum links state
  const [edmentumState, setEdmentumState] = useState({ loading: false, providerStatus: 'unknown', enrolledCourses: [] });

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
    setArtifacts(getCreativeArtifacts(program?.id));
    setQuizAnswers({});
    setQuizSubmitted({});
    setAiMessages([]);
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
      window.location.hash = '#/';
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
    }
  };

  const handleDeleteArtifact = (artifactId) => {
    setArtifacts(removeCreativeArtifact(program.id, artifactId));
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
      const reply = res?.reply || res?.response || res?.text || 'Great question! Tell me what you have observed or calculated so far, and we will take the next step together.';
      setAiMessages((prev) => [...prev, { role: 'coach', text: reply }]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'coach',
          text: 'SPARK AI Coach offline hint: Break this task into one small measurable check first—what variable are you testing, and what measurement will prove it works? Bring your result to your human coach for mastery validation!'
        }
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  const steps = stagePack.selfPacedSteps?.[learningMode] || stagePack.selfPacedSteps?.standard || [];
  const matchedEdmentum = matchEdmentumCoursesForStage(edmentumState.enrolledCourses, stagePack.academicConnections);
  const stageArtifacts = artifacts.filter((a) => !a.phaseId || a.phaseId === phaseId);
  const stageSubmissions = mySubmissions.filter((s) => !s.milestoneStage || s.milestoneStage === phaseId);
  const conceptQuiz = Array.isArray(stagePack.conceptCheck) ? stagePack.conceptCheck : [];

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

  return (
    <section className="gh-card" aria-label="Interactive Self-Paced Stage Experience" style={{ marginBottom: '1.25rem', borderLeft: '4px solid var(--gh-purple, #8250a0)' }}>
      {/* Adaptive Learning Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
        <div>
          <span className="pb-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={13} aria-hidden="true" /> Self-Paced Interactive Mission · WeLearn Academy Bangkok
          </span>
          <h3 className="pb-h3" style={{ margin: '0.2rem 0 0.25rem' }}>{phase.title}</h3>
          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5, color: 'var(--gh-text-2)' }}>
            {stagePack.introHook}
          </p>
        </div>

        {/* Adaptive Mode Picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: '240px' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--gh-text-3)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <SlidersHorizontal size={12} aria-hidden="true" /> Personalize your pace &amp; format
          </span>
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
            <span style={{ fontSize: '0.72rem', color: 'var(--gh-text-3)' }}>Evidence:</span>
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

      {/* 2-Column Interactive Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.9rem' }}>
        {/* Left: Visual Brief + Self-Paced Guide + Concept Check */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {stagePack.videoSpotlight && (
            <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Video size={14} aria-hidden="true" /> {stagePack.videoSpotlight.title}
                </strong>
                <span style={{ fontSize: '0.74rem', color: 'var(--gh-text-3)' }}>{stagePack.videoSpotlight.duration}</span>
              </div>
              <ul className="pb-bullets" style={{ margin: '0.25rem 0 0', fontSize: '0.83rem' }}>
                {stagePack.videoSpotlight.keyTakeaways.map((kt) => <li key={kt}>{kt}</li>)}
              </ul>
            </div>
          )}

          <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
            <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
              <Compass size={14} aria-hidden="true" /> Your Self-Paced Steps ({LEARNING_MODES.find((m) => m.id === learningMode)?.label})
            </strong>
            <ol style={{ margin: '0.35rem 0 0', paddingLeft: '1.15rem', fontSize: '0.84rem', lineHeight: 1.55 }}>
              {steps.map((st) => <li key={st} style={{ marginBottom: '0.25rem' }}>{st}</li>)}
            </ol>
          </div>

          {conceptQuiz.length > 0 && (
            <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
              <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.45rem' }}>
                <HelpCircle size={14} aria-hidden="true" /> Interactive Concept Check (Self-Paced)
              </strong>
              {conceptQuiz.map((q, idx) => {
                const picked = quizAnswers[q.id];
                const submitted = Boolean(quizSubmitted[q.id]);
                const correct = picked === q.correctIndex;
                return (
                  <div key={q.id} style={{ marginBottom: idx < conceptQuiz.length - 1 ? '0.75rem' : 0 }}>
                    <p style={{ margin: '0 0 0.4rem', fontSize: '0.83rem', fontWeight: 600 }}>{idx + 1}. {q.prompt}</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      {q.options.map((opt, optIdx) => (
                        <button
                          key={opt}
                          type="button"
                          className={`gh-btn gh-btn-sm ${submitted && optIdx === q.correctIndex ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                          style={{ textAlign: 'left', justifyContent: 'flex-start', whiteSpace: 'normal', fontSize: '0.8rem' }}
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
                      <div style={{ marginTop: '0.4rem', fontSize: '0.79rem', padding: '0.45rem 0.6rem', borderRadius: '6px', background: correct ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.1)' }}>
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
              <p style={{ margin: '0.5rem 0 0', fontSize: '0.73rem', color: 'var(--gh-text-3)' }}>
                Formative self-check only — final competency mastery is always validated by your human coach.
              </p>
            </div>
          )}
        </div>

        {/* Right: Creative Space + Edmentum Academic Bridge + Contextual AI Coach */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Creative Space Launchpad */}
          <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
            <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem' }}>
              <Wrench size={14} aria-hidden="true" /> Creative Space Launchpad
            </strong>
            <p style={{ margin: '0 0 0.5rem', fontSize: '0.78rem', color: 'var(--gh-text-3)' }}>
              Launch directly into Creative Space, save your artifact, and return here with zero duplicate upload.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {(stagePack.creativeTools || []).map((tool) => (
                <button
                  key={`${tool.toolKind}-${tool.label}`}
                  type="button"
                  className="gh-btn gh-btn-secondary gh-btn-sm"
                  style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.55rem 0.7rem' }}
                  onClick={() => handleLaunchCreativeTool(tool)}
                >
                  <span>
                    <strong style={{ display: 'block', fontSize: '0.82rem' }}>{tool.label}</strong>
                    <small style={{ color: 'var(--gh-text-3)', fontWeight: 400 }}>{tool.description}</small>
                  </span>
                  <ExternalLink size={14} aria-hidden="true" />
                </button>
              ))}
            </div>

            {/* Returned Creative Space Artifacts ready for 1-click Portfolio Submission */}
            {stageArtifacts.length > 0 && (
              <div style={{ marginTop: '0.65rem', paddingTop: '0.6rem', borderTop: '1px dashed var(--gh-border)' }}>
                <strong style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.35rem' }}>
                  <Layers size={13} aria-hidden="true" /> Saved from Creative Space ({stageArtifacts.length})
                </strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {stageArtifacts.map((art) => (
                    <li key={art.id} style={{ padding: '0.45rem 0.55rem', borderRadius: '6px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)', fontSize: '0.79rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                        <strong>{art.title}</strong>
                        <span className="gh-badge">{art.toolKind}</span>
                      </div>
                      {art.summary && <p style={{ margin: '0.2rem 0 0.35rem', color: 'var(--gh-text-2)' }}>{art.summary}</p>}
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
            {Array.isArray(stagePack.rubricCriteria) && stagePack.rubricCriteria.length > 0 && (
              <div style={{ marginTop: '0.65rem', paddingTop: '0.55rem', borderTop: '1px dashed var(--gh-border)' }}>
                <strong style={{ fontSize: '0.78rem', display: 'block', marginBottom: '0.3rem' }}>Mastery Evaluation Rubric</strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  {stagePack.rubricCriteria.map((rc, idx) => (
                    <li key={idx} style={{ fontSize: '0.77rem', color: 'var(--gh-text-2)' }}>
                      <strong style={{ textTransform: 'capitalize' }}>{rc.pillar}:</strong> {rc.criterion}{rc.target ? ` — ${rc.target}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Coach Feedback & Revision Loop for this Stage */}
            {stageSubmissions.length > 0 && (
              <div style={{ marginTop: '0.65rem', paddingTop: '0.6rem', borderTop: '1px dashed var(--gh-border)' }}>
                <strong style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.35rem' }}>
                  <Award size={13} aria-hidden="true" /> Coach Evaluation &amp; Mastery Status ({stageSubmissions.length})
                </strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {stageSubmissions.map((sub) => (
                    <li key={sub.id} style={{ padding: '0.5rem 0.6rem', borderRadius: '6px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)', fontSize: '0.79rem' }}>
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
          </div>

          {/* Edmentum Academic Connections (Truthful Live + Coach-Managed Fallback) */}
          <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <BookOpen size={14} aria-hidden="true" /> Edmentum Academic Connections
              </strong>
              <span className="gh-badge" style={{ fontSize: '0.7rem' }}>
                {edmentumState.providerStatus === 'connected' ? 'Edmentum Live' : 'Coach-Managed Study Fallback'}
              </span>
            </div>

            {matchedEdmentum.length > 0 && (
              <div style={{ marginBottom: '0.5rem', padding: '0.45rem 0.55rem', borderRadius: '6px', background: 'rgba(22,163,74,0.1)', fontSize: '0.79rem' }}>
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

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {(stagePack.academicConnections || []).map((conn) => (
                <li key={`${conn.subject}-${conn.topic}`} style={{ fontSize: '0.8rem', padding: '0.4rem 0.55rem', borderRadius: '6px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                  <strong style={{ color: 'var(--gh-purple, #8250a0)' }}>{conn.subject}:</strong> <span>{conn.topic}</span>
                  <p style={{ margin: '0.2rem 0 0', color: 'var(--gh-text-2)', fontSize: '0.77rem' }}>{conn.coachFallbackGuide}</p>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: '0.45rem' }}>
              <a href={hrefFor.edmentum()} className="pb-link" style={{ fontSize: '0.78rem' }}>
                Open Edmentum Learning Hub <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Contextual Socratic AI Coach */}
          <div style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--gh-surface-2, #f8fafc)', border: '1px solid var(--gh-border)' }}>
            <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
              <Bot size={14} aria-hidden="true" /> Context-Aware AI Coach (Hints, Not Answers)
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.5rem' }}>
              {(stagePack.aiCoachPrompts || []).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="gh-btn gh-btn-ghost gh-btn-sm"
                  style={{ fontSize: '0.75rem', border: '1px solid var(--gh-border)', textAlign: 'left', whiteSpace: 'normal' }}
                  onClick={() => askAiCoach(prompt)}
                  disabled={aiBusy}
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); askAiCoach(aiQuestion); }}
              style={{ display: 'flex', gap: '0.35rem' }}
            >
              <input
                type="text"
                className="gh-input"
                style={{ fontSize: '0.8rem', padding: '0.38rem 0.55rem' }}
                placeholder={`Ask for a hint on ${phase.title}…`}
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                disabled={aiBusy}
              />
              <button type="submit" className="gh-btn gh-btn-primary gh-btn-sm" disabled={aiBusy || !aiQuestion.trim()}>
                <Send size={13} aria-hidden="true" /> Ask
              </button>
            </form>
            {aiOpen && aiMessages.length > 0 && (
              <div style={{ marginTop: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '220px', overflowY: 'auto' }}>
                {aiMessages.map((msg, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      fontSize: '0.79rem',
                      background: msg.role === 'learner' ? 'rgba(130,80,160,0.12)' : 'var(--gh-surface)',
                      border: '1px solid var(--gh-border)'
                    }}
                  >
                    <strong>{msg.role === 'learner' ? 'You' : 'SPARK AI Coach'}:</strong> {msg.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Independent My Universe STEM Bridge */}
          {stagePack.universeLink && (
            <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', background: 'linear-gradient(135deg, rgba(0,60,105,0.08), rgba(130,80,160,0.12))', border: '1px solid var(--gh-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.79rem' }}>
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
    </section>
  );
}
