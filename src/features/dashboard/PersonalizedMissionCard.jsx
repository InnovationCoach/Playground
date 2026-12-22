import { useMemo, useState } from 'react';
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
export function PersonalizedMissionCard({ project, courses = [], interests = [], edmentum = null }) {
  const [learningMode, setLearningMode] = useState(() => readStored(MODE_STORAGE_KEY, 'standard'));
  const evidenceMode = readStored(EVIDENCE_STORAGE_KEY, 'prototype');

  const map = useMemo(
    () => buildPersonalizedLearningMap({
      project,
      courses,
      interests,
      learningMode,
      evidenceMode,
      edmentum: edmentum?.data || null
    }),
    [project, courses, interests, learningMode, evidenceMode, edmentum?.data]
  );

  const changeMode = (nextMode) => {
    setLearningMode(nextMode);
    try { window.localStorage.setItem(MODE_STORAGE_KEY, nextMode); } catch { /* ignore */ }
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

      {/* 4-Step Connected Weekly Mission */}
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

      {/* Competency Gap Focus + Independent My Universe Bridge */}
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
