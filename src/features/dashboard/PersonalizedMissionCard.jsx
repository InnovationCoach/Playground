import './missionMap.css';
import { apiRequest } from '../../services/api/apiClient.js';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass, Layers, Sparkles, Target, Rocket } from 'lucide-react';
import { buildPersonalizedLearningMap } from './personalizedLearningMap.js';
import { LEARNING_MODES } from '../pbl/programs/ecocoolInteractive.js';

const MODE_STORAGE_KEY = 'spark.pbl.learningMode.v1';
const EVIDENCE_STORAGE_KEY = 'spark.pbl.evidenceMode.v1';

function readStored(key, fallback) {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}

/**
 * Displays the learner's Personalized Learning Map & Weekly Learning Mission
 * on My Dashboard / My Quests, unifying PBL Studio, Creative Space, Edmentum,
 * My Universe, and Mastery Portfolio without reducing academic rigour.
 */
export function PersonalizedMissionCard({ uid, project, courses = [], interests = [], edmentum = null }) {
  const [learningMode, setLearningMode] = useState(() => readStored(MODE_STORAGE_KEY + ':' + uid, 'guided'));
  const evidenceMode = readStored(EVIDENCE_STORAGE_KEY + ':' + uid, 'prototype');

  const [challenge, setChallenge] = useState(false);
  const [history, setHistory] = useState(null);
  useEffect(() => {
    if (!uid) return;
    let active = true;
    Promise.allSettled([
      apiRequest('GET', '/api/submissions/mine'),
      apiRequest('GET', '/api/universe/missions/submissions/mine')
    ]).then(([work, missions]) => {
      if (!active) return;
      const items = work.value?.items || [];
      setHistory({uid, items, error:work.status === 'rejected',
        verified:items.filter(s => s.status === 'approved').flatMap(s => s.verifiedCompetencies || []),
        reviewed:(missions.value?.submissions || []).filter(s => s.reviewedAt).length});
    });
    return () => { active = false; };
  }, [uid]);
  const records = uid && history?.uid === uid ? history : null;
  const map = useMemo(
    () => buildPersonalizedLearningMap({
      project,
      courses,
      interests,
      learningMode,
      evidenceMode,
      submissions: records?.items, verifiedCompetencies: records?.verified, universeCompletedCount: records?.reviewed,
      edmentum: edmentum?.data || null
    }),
    [project, courses, interests, learningMode, evidenceMode, edmentum?.data, records]
  );

  const next = map.weeklyMission.steps[1];
  const city = map.focusProgramId.includes('hex-city');
  const changeMode = (nextMode) => {
    setLearningMode(nextMode);
    try { window.localStorage.setItem(MODE_STORAGE_KEY + ':' + uid, nextMode); } catch { /* ignore */ }
  };

  return (
    <section
      className="gh-card"
      aria-label="Personalized Learning Map and Weekly Mission"
      style={{ marginTop: '1rem', marginBottom: '1rem', borderLeft: '4px solid var(--gh-purple, #8250a0)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '0.7rem' }}>
        <div>
          <span className="sd-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Compass size={13} aria-hidden="true" /> Personalized Learning Map &amp; Weekly Mission
          </span>
          <h3 style={{ margin: '0.2rem 0 0.15rem', fontSize: '1.05rem' }}>{map.weeklyMission.title}</h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--gh-text-2)' }}>{map.weeklyMission.paceNote}</p>
        </div>

        <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }} role="group" aria-label="Adapt learning pace">
          {LEARNING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`gh-btn gh-btn-sm ${learningMode === m.id ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
              aria-pressed={learningMode === m.id}
              onClick={() => changeMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="spark-investigation">
        <div>
          <span className="spark-kicker">Your next investigation</span>
          <h3>{next.title}</h3>
          <p>{next.detail}</p>
          {records?.error && <p role="status">Review history unavailable. These suggestions may be incomplete.</p>}
          {challenge && <p>{map.focusProgramId.includes('passion-project') ? 'Make two quick versions. Ask a peer which works better and use their feedback to revise one.' : 'Keep your current support. Test two alternatives with the same budget and defend your choice using measurements.'}</p>}
          <div className="spark-actions"><a href={next.href}>{next.cta} →</a>
            <button type="button" aria-pressed={challenge} onClick={() => setChallenge(!challenge)}>{challenge ? 'Use original challenge' : 'Add a challenge'}</button></div>
        </div>
        <svg aria-hidden="true" viewBox="0 0 260 160">
          <circle cx="178" cy="43" r="29" fill="#ffcf68"/>
          <path d="M0 104Q54 58 130 97T260 78V160H0Z" fill="#16858a"/>
          <path d="M0 128Q60 98 131 127T260 107" fill="none" stroke="#75e5d0" strokeWidth="3"/>
          {[52,125,194].map((x,i)=><g key={x} transform={`translate(${x} ${i===1?108:86})`}>
            <path d="M-41 0L-20 -14H21L41 0V10L21 23H-20L-41 10Z" fill="#127274"/>
            <path d="M-41 0L-20 -14H21L41 0L21 14H-20Z" fill="#b9eff0"/>
            {city || i===1 ? <g><path d="M-15 0V-39L0 -48L16 -39V0L0 7Z" fill="#fff4d7"/><path d="M0 7V-31L16 -39V0Z" fill="#71bbd0"/><path d="M-15 -39L0 -48L16 -39L0 -31Z" fill="#ffc675"/>{[0,1,2].map(j=><rect key={j} x="-10" y={-29+j*10} width="5" height="5" fill="#166368"/>)}</g> : <g><path d="M0 3V-44" stroke="#833e29" strokeWidth="6"/><circle cy="-39" r="22" fill="#72dfae"/><circle cx="-10" cy="-48" r="12" fill="#b7f6b1"/></g>}
          </g>)}
        </svg>
      </div>
      <details className="spark-plan"><summary>Explore all four paths this week</summary>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.6rem', marginBottom: '0.75rem' }}>
        {map.weeklyMission.steps.map((step, idx) => (
          <div
            key={step.id}
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: '8px',
              background: 'var(--gh-surface-2, #f8fafc)',
              border: '1px solid var(--gh-border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '0.4rem'
            }}
          >
            <div>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--gh-purple, #8250a0)' }}>
                Step {idx + 1} · {step.pillar}
              </span>
              <strong style={{ display: 'block', fontSize: '0.84rem', marginTop: '0.15rem' }}>{step.title}</strong>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.77rem', color: 'var(--gh-text-2)' }}>{step.detail}</p>
            </div>
            <a href={step.href} className="sd-link" style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              {step.cta} <ArrowRight size={13} aria-hidden="true" />
            </a>
          </div>
        ))}
      </div>

      </details>
      {records && <p>{new Set(records.verified).size} skills confirmed by your coach · {records.reviewed} recent Universe reviews</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.55rem', borderTop: '1px dashed var(--gh-border)', fontSize: '0.78rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Target size={14} aria-hidden="true" />
          <strong>Priority Competency Growth:</strong>
          {map.competencyGaps.map((g) => (
            <span key={g.id} className="gh-badge">{g.title} ({g.pct}%)</span>
          ))}
        </div>
        <a href={map.universeContribution.href} className="gh-btn gh-btn-ghost gh-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          <Rocket size={13} aria-hidden="true" /> {map.universeContribution.label}
        </a>
      </div>
    </section>
  );
}
