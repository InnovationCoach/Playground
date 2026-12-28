import { LearnerBadge } from '../LearnerBadge.jsx';
import { competencyById } from '../../pbl/content/competencies.js';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Video, GitBranch, Box, FileText, CheckCircle2, Clock, Sparkles,
  ExternalLink, Award, AlertCircle, MessageSquare, Send, Check, Play
} from 'lucide-react';
import { fetchSubmissions, approveSubmission, requestRevisionSubmission, createSubmission, STUDENT_SUBMISSIONS_CONNECTED } from './evaluationsStore.js';
import { confettiFrom, buzz } from '../../goals/celebrate.js';
import { checkCompetencyMapping, recordToMasteryTranscript } from './masteryIntegration.js';

function MasteryTranscriptPreview({ onSeedSample }) {
  const [showSample, setShowSample] = useState(false);
  const [recordToMastery, setRecordToMastery] = useState(false);
  const [result, setResult] = useState(null);

  function toggleSample() {
    setShowSample(!showSample);
    setRecordToMastery(false);
    setResult(null);
  }

  return (
    <section className="cp-eval-card" aria-label="Mastery transcript preview">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button type="button" className="cp-btn-secondary" aria-expanded={showSample} onClick={toggleSample}>
          {showSample ? 'Hide sample' : 'Preview Mastery transcript'}
        </button>
        {onSeedSample && (
          <button type="button" className="cp-btn-secondary" onClick={onSeedSample} title="Create a synthetic submission in Firestore through the normal evaluation entry point">
            ✨ Seed sample deliverable to queue
          </button>
        )}
      </div>
      {showSample && (
        <>
          <h3>Sample PBL evaluation</h3>
          <p>Sparky Tester · Product Creation · Prototype testing log and reflection</p>
          <p>This preview uses a fictional submission and saves nothing.</p>
          {result ? (
            <p role="status">{result}</p>
          ) : (
            <>
              <label>
                <input type="checkbox" checked={recordToMastery} onChange={(event) => setRecordToMastery(event.target.checked)} />
                {' '}Record to Mastery Transcript
              </label>
              {recordToMastery && <p>1.1.1 Goal Setting · MCA 1372 · EARNED</p>}
              <div>
                <button type="button" className="cp-btn-approve" onClick={() => setResult(
                  recordToMastery ? 'Simulated approval and Mastery credit.' : 'Simulated approval.'
                )}>
                  {recordToMastery ? 'Simulate approval and Mastery credit' : 'Simulate approval'}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function EvaluationDeskView({ coachUser, onOpenStudioWithLearner, learnerId = '', onClearLearner }) {
  const [allEvaluations, setEvaluations] = useState([]);
  const evaluations = learnerId ? allEvaluations.filter(item => item.studentId === learnerId) : allEvaluations;
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'pending' | 'approved' | 'video' | 'github' | 'prototype' | 'reflection'
  const [feedbackTexts, setFeedbackTexts] = useState({});
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [recordToMastery, setRecordToMastery] = useState({});
  const [competencyMappings, setCompetencyMappings] = useState({});
  const [masteryStatus, setMasteryStatus] = useState({});
  const [submittingIds, setSubmittingIds] = useState({});
  const idempotencyKeysRef = useRef({});

  const getAttemptIdempotencyKey = (item, decision, text) => {
    const scope = `${item.id}:${item.updatedAt ?? ''}:${decision}:${text}`;
    if (!idempotencyKeysRef.current[scope]) {
      const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      idempotencyKeysRef.current[scope] = `eval-${rand}`.replace(/[^A-Za-z0-9:_-]/g, '_').slice(0, 128);
    }
    return idempotencyKeysRef.current[scope];
  };

  const loadLiveSubmissions = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const classIds = Array.isArray(coachUser?.classIds) ? coachUser.classIds : [];
      const list = await fetchSubmissions({ classIds });
      setEvaluations(list);

      // Asynchronously resolve competency mappings for loaded submissions
      list.forEach((sub) => {
        const comp = sub.competencies?.[0];
        if (comp && !competencyMappings[sub.id]) {
          checkCompetencyMapping(comp).then((res) => {
            setCompetencyMappings((prev) => ({ ...prev, [sub.id]: res }));
          });
        }
      });
    } catch (err) {
      console.warn('[EvaluationDeskView] Error loading submissions:', err);
      setEvaluations([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [coachUser?.classIds]);

  useEffect(() => {
    loadLiveSubmissions();
    const handleUpdate = () => {
      loadLiveSubmissions();
    };
    window.addEventListener('hearisland-evaluations-updated', handleUpdate);
    return () => window.removeEventListener('hearisland-evaluations-updated', handleUpdate);
  }, [loadLiveSubmissions]);

  const handleFeedbackChange = (id, text) => {
    setFeedbackTexts((prev) => ({ ...prev, [id]: text }));
  };

  const handleApprove = async (item, e) => {
    const triggerEl = e.currentTarget;
    const text = feedbackTexts[item.id] || item.coachCue || '';
    const hasMappedCompetencies = Boolean(item.competencies && item.competencies.length > 0);
    const idempotencyKey = getAttemptIdempotencyKey(item, 'approved', text);
    setActionError(null);
    setSubmittingIds((prev) => ({ ...prev, [item.id]: true }));

    try {
      await approveSubmission(item.id, {
        feedback: text,
        xp: 100,
        expectedUpdatedAt: item.updatedAt,
        coachUid: coachUser?.uid || '',
        coachName: coachUser?.displayName || 'Coach',
        idempotencyKey
      });
      confettiFrom(triggerEl, { big: true });
      buzz([25, 50, 25]);
    } catch (err) {
      console.warn('[EvaluationDeskView] Approve failed:', err);
      setActionError(`${item.studentName}'s work was not approved. Check your connection and try again.`);
      setSubmittingIds((prev) => ({ ...prev, [item.id]: false }));
      return;
    }

    // Explicit Mastery Transcript Recording (only if competencies exist and coach opted in)
    if (hasMappedCompetencies && recordToMastery[item.id]) {
      try {
        const res = await recordToMasteryTranscript(item.id, {
          feedback: text,
          competency: item.competencies?.[0]
        });
        setMasteryStatus((prev) => ({
          ...prev,
          [item.id]: {
            status: 'recorded',
            creditId: res.mastery?.creditId,
            creditTitle: res.mastery?.creditTitle,
            learnerId: res.mastery?.learnerId,
            evidenceId: res.mastery?.evidenceId
          }
        }));
      } catch (err) {
        console.warn('[EvaluationDeskView] Mastery recording failed:', err);
        setMasteryStatus((prev) => ({
          ...prev,
          [item.id]: {
            status: 'failed',
            error: err.message || 'Mastery transcript recording failed.',
            canRetry: true,
            evidenceId: err.evidenceId
          }
        }));
      }
    }

    setSubmittingIds((prev) => ({ ...prev, [item.id]: false }));
    loadLiveSubmissions();
  };

  const handleRetryMastery = async (item) => {
    const text = feedbackTexts[item.id] || item.coachFeedback || item.coachCue || '';
    setSubmittingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const res = await recordToMasteryTranscript(item.id, {
        feedback: text,
        competency: item.competencies?.[0]
      });
      setMasteryStatus((prev) => ({
        ...prev,
        [item.id]: {
          status: 'recorded',
          creditId: res.mastery?.creditId,
          creditTitle: res.mastery?.creditTitle,
          learnerId: res.mastery?.learnerId,
          evidenceId: res.mastery?.evidenceId
        }
      }));
      loadLiveSubmissions();
    } catch (err) {
      console.warn('[EvaluationDeskView] Retry Mastery failed:', err);
      setMasteryStatus((prev) => ({
        ...prev,
        [item.id]: {
          status: 'failed',
          error: err.message || 'Retry failed. Check your connection.',
          canRetry: true
        }
      }));
    } finally {
      setSubmittingIds((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleSeedSynthetic = async () => {
    setActionError(null);
    try {
      const classId = (Array.isArray(coachUser?.classIds) && coachUser.classIds[0]) || 'class-wls-pbl';
      await createSubmission({
        studentId: 'synthetic-sparky',
        studentName: 'Sparky Tester',
        classId,
        schoolId: '15',
        projectTitle: 'Product Creation',
        milestoneTitle: 'Prototype Testing Log & Reflection',
        milestoneStage: 'Prototyping',
        sessionNumber: 1,
        competencies: ['1.1.1 Goal Setting'],
        evidence: {
          video: { url: 'https://example.com/demo.mp4', title: 'Prototype Walkthrough' },
          github: { url: 'https://github.com/welearn/mars-rover', repo: 'mars-rover', branch: 'main' },
          prototype: { station: 'MakerSpace Bench 3', assetTag: 'TAG-9021', verifiedSafety: true },
          reflection: 'I set measurable milestones, tested telemetry, and adjusted the design based on user feedback.'
        }
      });
      loadLiveSubmissions();
    } catch (err) {
      console.warn('[EvaluationDeskView] Seed failed:', err);
      setActionError('Could not seed synthetic submission: ' + err.message);
    }
  };

  const handleRequestRevision = async (item) => {
    const text = feedbackTexts[item.id] || 'Please refine telemetry or add brief notes.';
    const idempotencyKey = getAttemptIdempotencyKey(item, 'revision_requested', text);
    setActionError(null);
    try {
      await requestRevisionSubmission(item.id, {
        guidance: text,
        expectedUpdatedAt: item.updatedAt,
        coachUid: coachUser?.uid || '',
        coachName: coachUser?.displayName || 'Coach',
        idempotencyKey
      });
      buzz(30);
      loadLiveSubmissions();
    } catch (err) {
      console.warn('[EvaluationDeskView] Revision request failed:', err);
      setActionError(`The revision request for ${item.studentName} was not sent. Check your connection and try again.`);
    }
  };

  const filtered = evaluations.filter((item) => {
    if (filterType === 'pending') return item.status === 'pending';
    if (filterType === 'approved') return item.status === 'approved';
    if (filterType === 'video') return Boolean(item.submissions?.video?.url);
    if (filterType === 'github') return Boolean(item.submissions?.github?.url);
    if (filterType === 'prototype') return Boolean(item.submissions?.prototype?.assetTag || item.submissions?.prototype?.station);
    if (filterType === 'reflection') return Boolean(item.submissions?.reflection);
    return true;
  });

  const pendingCount = evaluations.filter((e) => e.status === 'pending').length;

  return (
    <div className="cp-eval-desk">
      {import.meta.env.DEV && new URLSearchParams(window.location.search).get('emulators') === '1' && (
        <MasteryTranscriptPreview onSeedSample={handleSeedSynthetic} />
      )}
      {/* Desk Subheader / Filter Bar */}
      {!STUDENT_SUBMISSIONS_CONNECTED && (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: 8, padding: '0.75rem 1rem', marginBottom: '1rem', color: 'var(--gh-text-1, #e0f2fe)', fontSize: '0.85rem' }}>
          <strong>Pipeline Notice:</strong> Student submission flow is not connected yet (Contract 9). Once learners submit deliverables through their daily tasks, reviews will appear here.
        </div>
      )}
      <div className="cp-eval-header">
        <div>
          <h2 className="cp-section-title">Evaluation Desk</h2>
          {learnerId && <p>Showing the selected learner only. <button type="button" className="cp-btn-secondary" onClick={onClearLearner}>Show all learners</button></p>}
          <p className="cp-section-desc">
            Review multi-modal deliverables, verify MakerSpace hardware tests, and award milestone XP.
          </p>
        </div>

        <div className="cp-filter-tabs">
          <button
            className={`cp-filter-tab ${filterType === 'all' ? 'active' : ''}`}
            onClick={() => setFilterType('all')}
          >
            All Submissions ({evaluations.length})
          </button>
          <button
            className={`cp-filter-tab ${filterType === 'pending' ? 'active' : ''}`}
            onClick={() => setFilterType('pending')}
          >
            Pending Review ({pendingCount})
          </button>
          <button
            className={`cp-filter-tab ${filterType === 'video' ? 'active' : ''}`}
            onClick={() => setFilterType('video')}
          >
            <Video size={13} /> Video Demos
          </button>
          <button
            className={`cp-filter-tab ${filterType === 'github' ? 'active' : ''}`}
            onClick={() => setFilterType('github')}
          >
            <GitBranch size={13} /> GitHub Code
          </button>
          <button
            className={`cp-filter-tab ${filterType === 'prototype' ? 'active' : ''}`}
            onClick={() => setFilterType('prototype')}
          >
            <Box size={13} /> MakerSpace Bench
          </button>
          <button
            className={`cp-filter-tab ${filterType === 'reflection' ? 'active' : ''}`}
            onClick={() => setFilterType('reflection')}
          >
            <FileText size={13} /> Reflections
          </button>
        </div>
      </div>

      {!STUDENT_SUBMISSIONS_CONNECTED && (
        <p className="cp-eval-notice" role="status">
          <strong>Not yet connected.</strong> Students can't send milestone work to this desk yet, so it stays empty.
          Submissions will appear here once milestone submission is switched on.
        </p>
      )}

      {/* Submissions Feed */}
      {actionError && <p className="cw-warning" role="alert">{actionError}</p>}
      <div className="cp-eval-feed">
        {loading ? (
          <div className="cp-eval-empty">
            <Clock size={32} />
            <p>Loading real student submissions...</p>
          </div>
        ) : loadError ? (
          <div className="cp-eval-empty" role="alert">
            <AlertCircle size={32} />
            <p>Submissions couldn't be loaded, so this isn't an empty queue.</p>
            <button type="button" className="cp-btn-secondary" onClick={loadLiveSubmissions}>Try again</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="cp-eval-empty">
            <CheckCircle2 size={32} />
            <p>{evaluations.length === 0 ? 'No submissions yet.' : 'No submissions found for the selected filter.'}</p>
          </div>
        ) : (
          filtered.map((item) => {
            const isApproved = item.status === 'approved';
            const subs = item.submissions || {};

            return (
              <article key={item.id} className={`cp-eval-card ${isApproved ? 'approved' : 'pending'}`}>
                {/* Header: Student Profile & Milestone Context */}
                <div className="cp-eval-card-header">
                  <div className="cp-eval-student-info">
                    <span className="cp-avatar-badge"><LearnerBadge avatar={item.avatar} name={item.studentName} /></span>
                    <div>
                      <div className="cp-eval-name-line">
                        <span className="cp-eval-student-name">{item.studentName}</span>
                        {item.traits && <span className="cp-eval-trait-pill">{item.traits}</span>}
                        <span className="cp-eval-stage-pill">
                          Milestone {item.sessionNumber}: {item.milestoneStage}
                        </span>
                      </div>
                      <h3 className="cp-eval-project-title">
                        {item.projectTitle} — <span className="cp-eval-milestone-title">{item.milestoneTitle}</span>
                      </h3>
                    </div>
                  </div>

                  <div className="cp-eval-status-group">
                    {isApproved ? (
                      <span className="cp-eval-approved-badge">
                        <CheckCircle2 size={14} /> Approved (+{item.xpAwarded} XP)
                      </span>
                    ) : (
                      <span className="cp-eval-pending-badge">
                        <Clock size={14} /> {item.status === 'revision_requested' ? 'Revision requested' : 'Awaiting Review'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Multi-Modal Evidence Body */}
                <div className="cp-eval-evidence-grid">
                  {/* 1. Video Evidence */}
                  {subs.video?.url && (
                    <div className="cp-evidence-box video-box">
                      <div className="cp-evidence-head">
                        <Video size={15} /> <strong>Video Walkthrough</strong>
                        {subs.video.duration && <span className="cp-evidence-meta">{subs.video.duration}</span>}
                      </div>
                      <p className="cp-evidence-title">{subs.video.title || 'Video Demo'}</p>
                      <a
                        href={subs.video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cp-evidence-link"
                      >
                        Watch Video Demo <ExternalLink size={12} />
                      </a>
                    </div>
                  )}

                  {/* 2. GitHub / Code Evidence */}
                  {subs.github?.url && (
                    <div className="cp-evidence-box github-box">
                      <div className="cp-evidence-head">
                        <GitBranch size={15} /> <strong>GitHub Repository</strong>
                        {subs.github.branch && <span className="cp-evidence-meta">{subs.github.branch}</span>}
                      </div>
                      <p className="cp-evidence-title">{subs.github.commit || subs.github.repo || 'Code Repository'}</p>
                      <a
                        href={subs.github.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cp-evidence-link"
                      >
                        Inspect Code Repository <ExternalLink size={12} />
                      </a>
                    </div>
                  )}

                  {/* 3. Physical MakerSpace Prototype Evidence */}
                    {typeof subs.experiment?.summary === 'string' && <details className="cp-evidence-box">
                      <summary>Experiment results</summary><p>{subs.experiment.summary}</p>
                      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(subs.experiment, null, 2)}</pre>
                    </details>}
                  {(subs.prototype?.assetTag || subs.prototype?.station) && (
                    <div className="cp-evidence-box bench-box">
                      <div className="cp-evidence-head">
                        <Box size={15} /> <strong>MakerSpace Bench Register</strong>
                        {subs.prototype.assetTag && <span className="cp-evidence-meta">{subs.prototype.assetTag}</span>}
                      </div>
                      <p className="cp-evidence-title">{subs.prototype.station || 'MakerSpace'}</p>
                      {subs.prototype.spec && <p className="cp-evidence-desc">{subs.prototype.spec}</p>}
                      {subs.prototype.verifiedSafety && (
                        <span className="cp-safety-badge">
                          <Check size={11} /> Lab Safety Checklist Verified
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. Student Reflection Journal */}
                {subs.reflection && (
                  <div className="cp-reflection-quote">
                    <div className="cp-reflection-label">
                      <FileText size={13} /> <strong>Learner Reflection Journal:</strong>
                    </div>
                    <blockquote className="cp-reflection-text">"{subs.reflection}"</blockquote>
                  </div>
                )}

                {/* Targeted Competencies */}
                {item.competencies && item.competencies.length > 0 && (
                  <div className="cp-competencies-row">
                    <span className="cp-comp-label">Target Competencies:</span>
                    {item.competencies.map((c) => (
                      <span key={c} className="cp-comp-pill">{competencyById(c)?.title || c}</span>
                    ))}
                  </div>
                )}

                {/* Formative Assessment & Grading Desk */}
                <div className="cp-grading-action-bar">
                  {item.coachCue && (
                    <div className="cp-coach-cue-box">
                      <div className="cp-cue-header">
                        <Sparkles size={13} /> <strong>AI Grounded Coach Cue:</strong>
                      </div>
                      <p className="cp-cue-text">{item.coachCue}</p>
                    </div>
                  )}

                  {item.status === 'revision_requested' && <p role="status">Waiting for the learner’s revision. {item.coachFeedback}</p>}
                  {item.status === 'pending' && (
                    <div className="cp-eval-feedback-input-wrap">
                      <textarea
                        className="cp-eval-feedback-input"
                        placeholder="Leave formative feedback or technical guidance for the student..."
                        value={feedbackTexts[item.id] !== undefined ? feedbackTexts[item.id] : item.coachFeedback}
                        onChange={(e) => handleFeedbackChange(item.id, e.target.value)}
                        rows={2}
                      />

                      {/* Mastery Transcript recording toggle (unchecked by default) */}
                      {(() => {
                        const targetComp = item.competencies?.[0];
                        const hasMappedCompetencies = Boolean(item.competencies && item.competencies.length > 0);
                        const mapping = competencyMappings[item.id];
                        const isUnavailable = !hasMappedCompetencies || !mapping?.canRecord;

                        if (!hasMappedCompetencies) {
                          return (
                            <div
                              className="cp-mastery-toggle-card"
                              style={{
                                background: 'rgba(148, 163, 184, 0.08)',
                                border: '1px solid rgba(148, 163, 184, 0.25)',
                                borderRadius: 8,
                                padding: '0.65rem 0.85rem',
                                marginTop: '0.6rem',
                                marginBottom: '0.6rem'
                              }}
                            >
                              <p style={{ margin: 0, fontSize: '0.82rem' }}>
                                Stage approval only — no formal Mastery competency mapped.
                              </p>
                            </div>
                          );
                        }

                        return (
                          <div
                            className="cp-mastery-toggle-card"
                            style={{
                              background: 'rgba(56, 189, 248, 0.05)',
                              border: '1px solid rgba(56, 189, 248, 0.2)',
                              borderRadius: 8,
                              padding: '0.65rem 0.85rem',
                              marginTop: '0.6rem',
                              marginBottom: '0.6rem'
                            }}
                          >
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, cursor: isUnavailable ? 'not-allowed' : 'pointer', fontSize: '0.85rem' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(recordToMastery[item.id])}
                                disabled={isUnavailable || submittingIds[item.id]}
                                onChange={(e) => setRecordToMastery((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                              />
                              <span>Record to Mastery Transcript</span>
                            </label>

                            {isUnavailable ? (
                              <p style={{ margin: '0.25rem 0 0 1.4rem', fontSize: '0.78rem', color: 'var(--cp-warning-text, #975300)' }}>
                                ⚠️ {mapping?.reason || 'Competency mapping not available. Ordinary approval is available.'}
                              </p>
                            ) : recordToMastery[item.id] ? (
                              <div style={{ margin: '0.25rem 0 0 1.4rem', fontSize: '0.8rem', color: '#38bdf8' }}>
                                <strong>Competency:</strong> {mapping?.credit?.title || targetComp} · <strong>MCA Credit:</strong> {mapping?.credit?.id || 'Unavailable'} · <span style={{ color: '#4ade80' }}>Pending coach approval</span>
                                <p style={{ margin: '0.15rem 0 0', fontSize: '0.74rem', opacity: 0.85 }}>
                                  Will create an evidence container in Mastery Sandbox and award competency credit to the learner.
                                </p>
                              </div>
                            ) : (
                              <p style={{ margin: '0.25rem 0 0 1.4rem', fontSize: '0.74rem', opacity: 0.75 }}>
                                Explicit coach choice. Check to record an official earned competency in Mastery.
                              </p>
                            )}

                            {masteryStatus[item.id]?.status === 'failed' && (
                              <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 6, padding: '0.4rem 0.6rem', marginTop: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                <span style={{ color: '#f87171', fontSize: '0.78rem' }}>
                                  ⚠️ Mastery recording failed: {masteryStatus[item.id].error}
                                </span>
                                <button
                                  type="button"
                                  className="cp-btn-secondary"
                                  disabled={submittingIds[item.id]}
                                  onClick={() => handleRetryMastery(item)}
                                  style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                                >
                                  {submittingIds[item.id] ? 'Retrying...' : 'Retry Mastery Record'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <div className="cp-eval-buttons">
                        <button
                          type="button"
                          className="cp-btn-revision"
                          disabled={submittingIds[item.id]}
                          onClick={() => handleRequestRevision(item)}
                        >
                          Request Re-draft
                        </button>
                        <button
                          type="button"
                          className="cp-btn-approve"
                          disabled={submittingIds[item.id]}
                          onClick={(e) => handleApprove(item, e)}
                        >
                          <CheckCircle2 size={16} />
                          {submittingIds[item.id]
                            ? 'Processing...'
                            : recordToMastery[item.id]
                              ? 'Approve & Record to Mastery'
                              : 'Approve & Award +100 XP'}
                        </button>
                      </div>
                    </div>
                  )}

                  {isApproved && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                      {item.coachFeedback && (
                        <div className="cp-approved-feedback">
                          <strong>Coach Feedback:</strong> {item.coachFeedback}
                        </div>
                      )}

                      {(item.mastery?.status === 'recorded' || masteryStatus[item.id]?.status === 'recorded') && (
                        <div className="cp-mastery-confirmed-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.3)', color: '#4ade80', borderRadius: 6, padding: '0.35rem 0.65rem', fontSize: '0.8rem', fontWeight: 600 }}>
                          <CheckCircle2 size={14} />
                          <span>Recorded to Mastery Transcript (MCA Credit: {item.mastery?.creditId || masteryStatus[item.id]?.creditId} · EARNED · Sandbox ID: {item.mastery?.learnerId || masteryStatus[item.id]?.learnerId})</span>
                        </div>
                      )}

                      {(['failed','partial'].includes(item.mastery?.status) || masteryStatus[item.id]?.status === 'failed') && (
                        <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 6, padding: '0.5rem 0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: '#f87171', fontSize: '0.8rem' }}>
                            ⚠️ Mastery record failed: {item.mastery?.error || masteryStatus[item.id]?.error || 'Sync incomplete'}
                          </span>
                          <button
                            type="button"
                            className="cp-btn-secondary"
                            disabled={submittingIds[item.id]}
                            onClick={() => handleRetryMastery(item)}
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                          >
                            {submittingIds[item.id] ? 'Retrying...' : 'Retry Mastery Record'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
