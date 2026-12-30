import { useEffect, useId, useRef, useState } from 'react';
import {
  Volume2, VolumeX, Plus, Trash2, Copy, CheckCircle2, AlertTriangle, ShieldCheck,
  ExternalLink, Printer, Download, NotebookPen, Bot, Box
} from 'lucide-react';
import {
  BADGES, MAX_SOLAR_TRIALS, SUN_CONDITIONS, SURFACES, DRIVE_TYPES, SCRUTINEERING_ITEMS,
  cleanSolarLab, validateSolarTrial, summariseSolarLab,
  cleanDrivetrain, calculateDrivetrainReport,
  cleanDrawing, validateDrawingSpec,
  cleanNotebook, validateRunTrial, summariseNotebook,
  cleanBudget, summariseBudget,
  cleanPortfolioReview, canApproveGate, applyCoachGateDecision, appendAiAssistanceSummary, compilePortfolioDossier,
  GATE_TO_PHASE_ID, mergeVerifiedCoachGates, canLogMeasuredPoweredRun
} from './solarMotion.js';
import {
  SOLAR_MOTION_TEAM_ROLES, SOLAR_MOTION_APPROVAL_GATES, SOLAR_MOTION_RUBRIC
} from '../solarMotionProgram.js';
import { getSolarMotionModeForStage } from '../../../../../shared/solarMotionAiModes.js';
import { Seg, Tile, Check, Vocab, BadgeLine, ModelNote } from './ToolBits.jsx';
import { VOCAB } from './solarMotion.js';
import { hrefFor } from '../../../../app/routes.js';
import { SolarMotion3DViewer } from './SolarMotion3DViewer.jsx';
import { ShadeExperiment } from './ShadeExperiment.jsx';

const TONE = 'amber';
const badge = (id) => BADGES.find((b) => b.id === id);
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/**
 * Shared accessible header bar for every Solar Motion tool:
 * - Optional Read-Aloud audio instructions (text-to-speech only)
 * - Pathway switcher (Foundation 11–14 / Advanced 15–18)
 * - Attach Snapshot to Portfolio button
 */
function ToolChrome({ title, instructions, pathway, onPathway, onAttach, statusMsg, vocabs = true }) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => {
    if (canSpeak()) window.speechSynthesis.cancel();
  }, []);

  const toggleReadAloud = () => {
    if (!canSpeak()) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(`${title}. ${instructions}`);
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '0.75rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <p className="pt-hint" style={{ margin: 0, flex: '1 1 240px' }}>{instructions}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          {canSpeak() && (
            <button type="button" className="pt-chip" aria-pressed={speaking} onClick={toggleReadAloud}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              {speaking ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
              {speaking ? 'Stop audio' : 'Read aloud'}
            </button>
          )}
          {onPathway && (
            <Seg label="Learning pathway" value={pathway} onChange={onPathway}
              options={[
                { id: 'foundation', label: 'Foundation (11–14)' },
                { id: 'advanced', label: 'Advanced (15–18)' }
              ]} />
          )}
          {onAttach && (
            <button type="button" className="gh-btn gh-btn-sm gh-btn-secondary" onClick={onAttach}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <NotebookPen size={14} aria-hidden="true" /> Attach to Stage Evidence
            </button>
          )}
        </div>
      </div>
      {statusMsg && (
        <p role="status" aria-live="polite" className="pt-ok" style={{ margin: 0, fontSize: '0.84rem' }}>
          {statusMsg}
        </p>
      )}
      {vocabs && <Vocab terms={VOCAB} />}
    </div>
  );
}

/**
 * Embedded Stage AI Assistant card + mandatory "Explain your decision" checkpoint.
 * Logs ONLY a concise student-visible assistance summary into `portfolio-review`.
 */
function StageAiCheckpoint({ stageNumber, onSaveSummary, decisionValue = '', onDecisionChange = null, decisionLabel = 'Explain your decision' }) {
  const ai = getSolarMotionModeForStage(stageNumber);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [topic, setTopic] = useState('');
  const [localDecision, setLocalDecision] = useState(decisionValue);
  const [savedNotice, setSavedNotice] = useState('');
  const decisionId = useId();
  const topicId = useId();

  const currentDecision = onDecisionChange ? decisionValue : localDecision;
  const setDecision = onDecisionChange || setLocalDecision;

  const copyPrompt = (text, idx) => {
    try { navigator.clipboard?.writeText(text); } catch { /* clipboard optional */ }
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const logSummary = () => {
    if (!onSaveSummary) return;
    if (!currentDecision.trim()) {
      setSavedNotice('Write your own decision explanation first before logging the summary.');
      return;
    }
    onSaveSummary({
      modeId: ai.id,
      stageNumber,
      topic: topic.trim() || ai.focus,
      assistanceLevel: 'guided',
      studentDecision: currentDecision.trim(),
      citedSources: ['Solar Motion Stage ' + stageNumber]
    });
    setTopic('');
    setSavedNotice('Assistance summary saved to your Design Review & Portfolio (no hidden reasoning stored).');
  };

  return (
    <fieldset className="pt-fieldset" style={{ marginTop: '0.75rem' }}>
      <legend style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
        <Bot size={15} aria-hidden="true" /> {ai.label} · Stage {stageNumber} AI Checkpoint
      </legend>
      <p className="pt-hint" style={{ marginTop: 0 }}>
        <strong>{ai.focus}</strong> Predict first, check units, and ask for progressive hints. AI never invents measurements, inspects unseen builds, certifies safety, or grants coach approval.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '0.6rem' }}>
        {ai.starterPrompts.map((p, idx) => (
          <div key={p} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', flex: '1 1 240px' }}>“{p}”</span>
            <button type="button" className="pt-chip" onClick={() => copyPrompt(p, idx)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem' }}>
              <Copy size={12} aria-hidden="true" /> {copiedIdx === idx ? 'Copied!' : 'Copy prompt'}
            </button>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gap: '0.5rem' }}>
        <label className="pt-field" htmlFor={topicId}>
          <span>What did you ask Spark AI about? (optional)</span>
          <input id={topicId} className="gh-input" value={topic} onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Checked gear ratio units and shading prediction" maxLength={160} />
        </label>
        <label className="pt-field" htmlFor={decisionId}>
          <span>{decisionLabel}: <small style={{ fontWeight: 400 }}>{ai.decisionCheckpointPrompt}</small></span>
          <textarea id={decisionId} className="gh-input" rows={2} value={currentDecision}
            onChange={(e) => setDecision(e.target.value)} maxLength={400}
            placeholder="Write your choice and evidence in your own words…" />
        </label>
        {onSaveSummary && (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="gh-btn gh-btn-sm gh-btn-secondary" onClick={logSummary}>
              Log AI summary to Portfolio
            </button>
            {savedNotice && <span role="status" aria-live="polite" style={{ fontSize: '0.8rem' }}>{savedNotice}</span>}
          </div>
        )}
      </div>
    </fieldset>
  );
}

/** Main dispatcher compatible with ToolHost.jsx */
export function ToolFor({
  id, data, save, peek, saveOther = null, isCoach = false,
  onAttachPortfolio = null, program = null, session = null,
  verifiedGates = null, onPersistCoachGate = null
}) {
  const saveAiSummary = (payload) => {
    const existing = peek?.('portfolio-review');
    const updated = appendAiAssistanceSummary(existing, payload);
    if (saveOther) {
      saveOther('portfolio-review', updated);
    } else if (id === 'portfolio-review') {
      save(updated);
    }
  };

  if (id === 'solar-circuit-lab') return <SolarCircuitLab data={data} save={save} onAttachPortfolio={onAttachPortfolio} onSaveAiSummary={saveOther ? saveAiSummary : null} />;
  if (id === 'drivetrain-calc') return <DrivetrainCalc data={data} save={save} onAttachPortfolio={onAttachPortfolio} onSaveAiSummary={saveOther ? saveAiSummary : null} />;
  if (id === 'drawing-workspace') return <DrawingWorkspace data={data} save={save} onAttachPortfolio={onAttachPortfolio} onSaveAiSummary={saveOther ? saveAiSummary : null} />;
  if (id === 'parts-budget') return <PartsBudget data={data} save={save} onAttachPortfolio={onAttachPortfolio} onSaveAiSummary={saveOther ? saveAiSummary : null} />;
  if (id === 'test-notebook') return <TestNotebook data={data} save={save} isCoach={isCoach} verifiedGates={verifiedGates} onAttachPortfolio={onAttachPortfolio} onSaveAiSummary={saveOther ? saveAiSummary : null} />;
  if (id === 'portfolio-review') {
    return (
      <PortfolioReview
        data={data}
        save={save}
        peek={peek}
        isCoach={isCoach}
        program={program}
        session={session}
        onAttachPortfolio={onAttachPortfolio}
        verifiedGates={verifiedGates}
        onPersistCoachGate={onPersistCoachGate}
      />
    );
  }
  return null;
}

/* ============================================================================
 * A. Solar & Circuit Lab
 * ========================================================================== */

function SolarCircuitLab({ data, save, onAttachPortfolio, onSaveAiSummary }) {
  const s = cleanSolarLab(data);
  const sum = summariseSolarLab(s);
  const [statusMsg, setStatusMsg] = useState('');
  const [draft, setDraft] = useState({
    source: 'measured', readingType: 'loaded', tiltDeg: '0', shadingPct: '0', voltageV: '', currentMa: '', condition: 'full_sun', note: ''
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const formId = useId();
  const records = useRef(null);

  const patch = (p) => save({ ...s, ...p });
  const openRecords = () => {
    records.current.open = true;
    const first = document.getElementById(`${formId}-v`);
    first?.focus({ preventScroll: true });
    first?.scrollIntoView?.({ block: 'center' });
  };

  const addTrial = (e) => {
    e.preventDefault();
    const check = validateSolarTrial(draft);
    if (!check.valid) {
      setFieldErrors(check.errors);
      setStatusMsg('Please fix the highlighted solar measurement fields.');
      return;
    }
    setFieldErrors({});
    if (s.trials.length >= MAX_SOLAR_TRIALS) {
      setStatusMsg(`This lab keeps ${MAX_SOLAR_TRIALS} readings. Remove one before you add another.`);
      return;
    }
    const nextRow = {
      id: `pv-${Date.now().toString(36)}`,
      source: draft.source,
      readingType: draft.readingType,
      tiltDeg: Number(draft.tiltDeg),
      shadingPct: Number(draft.shadingPct),
      voltageV: Number(draft.voltageV),
      currentMa: Number(draft.currentMa),
      condition: draft.condition,
      note: draft.note.trim()
    };
    patch({ trials: [...s.trials, nextRow] });
    // Every reading starts empty, so a number can only come from the learner's own meter.
    setDraft((prev) => ({ ...prev, voltageV: '', currentMa: '', note: '' }));
    setStatusMsg(`Added ${nextRow.source === 'measured' ? 'Measured' : 'Simulated (Model)'} reading at ${nextRow.tiltDeg}° / ${nextRow.shadingPct}% shade.`);
  };

  const removeTrial = (trialId) => {
    patch({ trials: s.trials.filter((t) => t.id !== trialId) });
    setStatusMsg('Removed trial row.');
  };

  const attachSnapshot = () => {
    if (!onAttachPortfolio) return;
    onAttachPortfolio({
      title: 'Solar & Circuit Lab Snapshot',
      kind: 'data',
      body: `Measured trials: ${sum.measuredStats.count} (peak ${sum.measuredStats.peakW} W, best tilt ${sum.measuredStats.bestAngleDeg ?? '—'}°, shading loss ${sum.measuredStats.shadingLossPct ?? '—'}%). Simulated rows: ${sum.simulatedStats.count}. Constants held: ${s.constantsHeld || 'not listed'}. Decision: ${s.decisionExplanation || 'pending'}.`
    });
    setStatusMsg('Attached Solar & Circuit Lab snapshot to Stage Evidence & Portfolio.');
  };

  const allRows = [...sum.measured, ...sum.simulated];
  const maxBarW = Math.max(0.5, ...allRows.map((r) => r.effectiveW));

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ShadeExperiment lab={s} patch={patch} trials={allRows} onRealTest={openRecords} />

      <details className="sx-deep" ref={records}>
      <summary>Record real readings and do the full calculations</summary>
      <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Solar and Circuit Lab"
        instructions="Enter voltage (V) and current (mA) to compute steady electrical power (W) and energy (J and Wh). Keep Measured and Simulated (Model) entries strictly separate."
        pathway={s.pathway}
        onPathway={(v) => patch({ pathway: v })}
        onAttach={onAttachPortfolio ? attachSnapshot : null}
        statusMsg={statusMsg}
      />

      <ModelNote>
        Voc × Isc readings are scaled by fill factor FF = {s.fillFactor} to estimate loaded power. The optimal tilt guide ({sum.optimalTiltDeg}°) assumes clear-sky direct rays at {s.sunAltitudeDeg}° sun altitude; real reflection and haze differ.
      </ModelNote>

      <div className="pt-tiles" style={{ marginTop: '0.6rem' }}>
        <Tile label="Measured trials" value={sum.measuredStats.count} tone={sum.measuredStats.count >= 3 ? 'ok' : undefined} />
        <Tile label="Measured peak power" value={`${sum.measuredStats.peakW} W`} strong />
        <Tile label="Shading loss (measured)" value={sum.measuredStats.shadingLossPct != null ? `${sum.measuredStats.shadingLossPct}%` : '—'} />
        <Tile label="Simulated (Model) rows" value={sum.simulatedStats.count} />
      </div>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.75rem' }}>
        <legend>Controlled test setup</legend>
        <div className="pt-split">
          <label className="pt-field" htmlFor={`${formId}-dur`}>
            <span>Run duration for energy calc (s)</span>
            <input id={`${formId}-dur`} type="number" min="1" max="3600" step="0.5" className="gh-input"
              value={s.durationSec} onChange={(e) => patch({ durationSec: Number(e.target.value) || 6 })} />
          </label>
          <label className="pt-field" htmlFor={`${formId}-alt`}>
            <span>Sun altitude estimate (°)</span>
            <input id={`${formId}-alt`} type="number" min="10" max="90" className="gh-input"
              value={s.sunAltitudeDeg} onChange={(e) => patch({ sunAltitudeDeg: Number(e.target.value) || 75 })} />
          </label>
        </div>
        <label className="pt-field" htmlFor={`${formId}-const`} style={{ marginTop: '0.4rem' }}>
          <span>Variables held constant (fair test)</span>
          <input id={`${formId}-const`} className="gh-input" value={s.constantsHeld}
            onChange={(e) => patch({ constantsHeld: e.target.value })}
            placeholder="e.g. Same lamp distance (40 cm), same meter range, same panel" />
        </label>
      </fieldset>

      <form onSubmit={addTrial} aria-labelledby={`${formId}-add-h`} noValidate style={{ marginTop: '0.75rem' }}>
        <fieldset className="pt-fieldset">
          <legend id={`${formId}-add-h`}>Add solar reading</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 135px), 1fr))', gap: '0.55rem' }}>
            <label className="pt-field" htmlFor={`${formId}-src`}>
              <span>Evidence type</span>
              <select id={`${formId}-src`} className="gh-select" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })}>
                <option value="measured">Measured (real meter)</option>
                <option value="simulated">Simulated (model only)</option>
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-rt`}>
              <span>Reading type</span>
              <select id={`${formId}-rt`} className="gh-select" value={draft.readingType} onChange={(e) => setDraft({ ...draft, readingType: e.target.value })}>
                <option value="loaded">Loaded (V × I)</option>
                <option value="voc_isc">Voc × Isc × FF ({s.fillFactor})</option>
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-tilt`}>
              <span>Tilt angle (°)</span>
              <input id={`${formId}-tilt`} type="number" min="0" max="90" className="gh-input"
                aria-invalid={Boolean(fieldErrors.tiltDeg)} aria-describedby={fieldErrors.tiltDeg ? `${formId}-tilt-err` : undefined}
                value={draft.tiltDeg} onChange={(e) => { setDraft({ ...draft, tiltDeg: e.target.value }); setFieldErrors((er) => ({ ...er, tiltDeg: undefined })); }} />
              {fieldErrors.tiltDeg && <small id={`${formId}-tilt-err`} className="pt-warn">{fieldErrors.tiltDeg}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-shade`}>
              <span>Shading (%)</span>
              <input id={`${formId}-shade`} type="number" min="0" max="100" className="gh-input"
                aria-invalid={Boolean(fieldErrors.shadingPct)} aria-describedby={fieldErrors.shadingPct ? `${formId}-shade-err` : undefined}
                value={draft.shadingPct} onChange={(e) => { setDraft({ ...draft, shadingPct: e.target.value }); setFieldErrors((er) => ({ ...er, shadingPct: undefined })); }} />
              {fieldErrors.shadingPct && <small id={`${formId}-shade-err`} className="pt-warn">{fieldErrors.shadingPct}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-v`}>
              <span>Voltage (V)</span>
              <input id={`${formId}-v`} type="number" step="0.01" min="0.01" max="100" className="gh-input"
                aria-invalid={Boolean(fieldErrors.voltageV)} aria-describedby={fieldErrors.voltageV ? `${formId}-v-err` : undefined}
                value={draft.voltageV} onChange={(e) => { setDraft({ ...draft, voltageV: e.target.value }); setFieldErrors((er) => ({ ...er, voltageV: undefined })); }} />
              {fieldErrors.voltageV && <small id={`${formId}-v-err`} className="pt-warn">{fieldErrors.voltageV}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-ma`}>
              <span>Current (mA)</span>
              <input id={`${formId}-ma`} type="number" step="1" min="0" max="50000" className="gh-input"
                aria-invalid={Boolean(fieldErrors.currentMa)} aria-describedby={fieldErrors.currentMa ? `${formId}-ma-err` : undefined}
                value={draft.currentMa} onChange={(e) => { setDraft({ ...draft, currentMa: e.target.value }); setFieldErrors((er) => ({ ...er, currentMa: undefined })); }} />
              {fieldErrors.currentMa && <small id={`${formId}-ma-err`} className="pt-warn">{fieldErrors.currentMa}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-cond`}>
              <span>Light condition</span>
              <select id={`${formId}-cond`} className="gh-select" value={draft.condition} onChange={(e) => setDraft({ ...draft, condition: e.target.value })}>
                {Object.values(SUN_CONDITIONS).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="pt-field" htmlFor={`${formId}-note`} style={{ flex: '1 1 220px' }}>
              <span>Observation note (optional)</span>
              <input id={`${formId}-note`} className="gh-input" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} maxLength={140} />
            </label>
            <button type="submit" className="gh-btn gh-btn-primary gh-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Plus size={14} aria-hidden="true" /> Add reading
            </button>
          </div>
        </fieldset>
      </form>

      {allRows.length > 0 && (
        <figure className="pt-chart" style={{ marginTop: '0.75rem' }}>
          <svg viewBox={`0 0 420 ${Math.max(90, allRows.length * 26 + 30)}`} role="img" aria-label="Power comparison bar chart for measured and simulated solar readings">
            <title>Solar panel power comparison in Watts (Measured vs Simulated)</title>
            {allRows.map((r, i) => {
              const y = 18 + i * 26;
              const barW = Math.max(4, (r.effectiveW / maxBarW) * 230);
              return (
                <g key={r.id}>
                  <text x="4" y={y + 13} fontSize="10" fill="currentColor">{r.source === 'measured' ? 'M' : 'S'} {r.tiltDeg}° / {r.shadingPct}%</text>
                  <rect x="92" y={y + 2} width={barW} height="15" rx="3" fill={r.source === 'measured' ? '#d97706' : '#64748b'} opacity={r.source === 'measured' ? 0.92 : 0.6} />
                  <text x={98 + barW} y={y + 13} fontSize="10" fill="currentColor">{r.effectiveW.toFixed(2)} W</text>
                </g>
              );
            })}
          </svg>
          <figcaption>Amber = Measured meter readings · Grey = Simulated (Model). Data table below provides exact values.</figcaption>
        </figure>
      )}

      <div tabIndex={0} role="region" aria-label="Solar readings data table" style={{ overflowX: 'auto', marginTop: '0.6rem' }}>
        <table className="gh-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <caption>Recorded solar panel experiments ({s.trials.length} total; {sum.measured.length} measured, {sum.simulated.length} simulated)</caption>
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">Tilt / Shade</th>
              <th scope="col">V</th>
              <th scope="col">mA</th>
              <th scope="col">Power (W)</th>
              <th scope="col">Energy ({s.durationSec} s)</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {allRows.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '0.8rem' }}>No readings logged yet. Add your first controlled reading above.</td></tr>
            ) : allRows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.source === 'measured' ? 'Measured' : 'Simulated (Model)'}</th>
                <td>{r.tiltDeg}° / {r.shadingPct}%</td>
                <td>{r.voltageV.toFixed(2)}</td>
                <td>{r.currentMa}</td>
                <td><strong>{r.effectiveW.toFixed(3)} W</strong>{r.readingType === 'voc_isc' ? ' (est)' : ''}</td>
                <td>{r.energyJ.toFixed(2)} J ({r.energyWh.toFixed(5)} Wh)</td>
                <td>
                  <button type="button" className="pt-chip" onClick={() => removeTrial(r.id)} aria-label={`Remove ${r.tiltDeg} degree reading`}>
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {s.pathway === 'advanced' && (
        <p className="pt-hint" style={{ marginTop: '0.5rem' }}>
          <strong>Advanced check:</strong> Panel area is {sum.panelAreaCm2} cm². Plausibility check: <code>{sum.plausibility}</code>. Typical classroom silicon cells achieve 10–22% efficiency under 1000 W/m².
        </p>
      )}

      <StageAiCheckpoint
        stageNumber={2}
        decisionValue={s.decisionExplanation}
        onDecisionChange={(val) => patch({ decisionExplanation: val })}
        onSaveSummary={onSaveAiSummary}
        decisionLabel="Explain your panel angle & shading decision"
      />

      <BadgeLine badge={badge('badge-sm-solar-investigator')}
        earned={sum.measuredStats.count >= 3 && (sum.measuredStats.distinctAngles >= 2 || sum.measuredStats.distinctShading >= 2) && s.decisionExplanation.trim().length >= 15}
        auto>
        Log ≥ 3 Measured readings across ≥ 2 angles or shading values and explain your decision
      </BadgeLine>
      </div>
      </details>
    </div>
  );
}

/* ============================================================================
 * B. Drivetrain Calculator
 * ========================================================================== */

function DrivetrainCalc({ data, save, onAttachPortfolio, onSaveAiSummary }) {
  const s = cleanDrivetrain(data);
  const rep = calculateDrivetrainReport(s);
  const [statusMsg, setStatusMsg] = useState('');
  const formId = useId();
  const patch = (p) => save({ ...s, ...p });

  const attachSnapshot = () => {
    if (!onAttachPortfolio || !rep.valid) return;
    onAttachPortfolio({
      title: 'Drivetrain Calculator Target',
      kind: 'data',
      body: `Gear ratio ${rep.gearRatio}:1 (${s.driverTeeth}T driver → ${s.drivenTeeth}T driven), wheel Ø${s.wheelDiameterMm} mm (C = ${rep.wheelCircumferenceM} m), ideal speed ${rep.idealSpeedMs} m/s (${rep.idealSpeedKmh} km/h). Rolling ${rep.rollingN} N vs aero ${rep.aeroN} N. Notes: ${s.comparisonNotes || 'pending'}.`
    });
    setStatusMsg('Attached Drivetrain calculation to Stage Evidence & Portfolio.');
  };

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Drivetrain Calculator"
        instructions="Define your driver (motor pinion) and driven (axle) gear teeth, wheel diameter, and motor RPM to calculate ideal speed and compare rolling vs aerodynamic resistance."
        pathway={s.pathway}
        onPathway={(v) => patch({ pathway: v })}
        onAttach={onAttachPortfolio && rep.valid ? attachSnapshot : null}
        statusMsg={statusMsg}
      />

      <ModelNote>
        Ideal geometric speed assumes steady pack voltage, constant loaded RPM ({s.loadedFraction * 100}% of no-load), and zero tire slip. Real standing-start runs on a 100 m closed track are slower because of 150 kg inertia, controller current limits, chain friction, and air drag. High-pressure pneumatic tires typically have C_rr ≈ 0.008–0.015.
      </ModelNote>

      <SolarMotion3DViewer
        mode="drivetrain"
        driverTeeth={s.driverTeeth}
        drivenTeeth={s.drivenTeeth}
        driveType={s.driveType}
        wheelDiameterMm={s.wheelDiameterMm}
        readout={rep.valid ? s.driveType === 'direct' ? `Direct drive · Ideal ${rep.idealSpeedMs} m/s` : `${s.driverTeeth}T → ${s.drivenTeeth}T · Ratio ${rep.gearRatio}:1 · Ideal ${rep.idealSpeedMs} m/s` : 'Adjust gear inputs to preview ratio'}
      />

      <div className="pt-split" style={{ marginTop: '0.6rem' }}>
        <fieldset className="pt-fieldset">
          <legend>Drivetrain & wheel inputs</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '0.5rem' }}>
            <label className="pt-field" htmlFor={`${formId}-type`}>
              <span>Drive type</span>
              <select id={`${formId}-type`} className="gh-select" value={s.driveType} onChange={(e) => patch({ driveType: e.target.value })}>
                {Object.values(DRIVE_TYPES).map((dt) => <option key={dt.id} value={dt.id}>{dt.label}</option>)}
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-rpm`}>
              <span>Motor no-load RPM</span>
              <input id={`${formId}-rpm`} type="number" min="100" max="30000" className="gh-input"
                value={s.motorNoLoadRpm} onChange={(e) => patch({ motorNoLoadRpm: Number(e.target.value) })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-driver`}>
              <span>Driver gear teeth (motor)</span>
              <input id={`${formId}-driver`} type="number" min="1" max="200" className="gh-input"
                value={s.driverTeeth} onChange={(e) => patch({ driverTeeth: Number(e.target.value) })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-driven`}>
              <span>Driven gear teeth (axle)</span>
              <input id={`${formId}-driven`} type="number" min="1" max="200" className="gh-input"
                value={s.drivenTeeth} onChange={(e) => patch({ drivenTeeth: Number(e.target.value) })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-dia`}>
              <span>Wheel diameter (mm)</span>
              <input id={`${formId}-dia`} type="number" min="5" max="800" className="gh-input"
                value={s.wheelDiameterMm} onChange={(e) => patch({ wheelDiameterMm: Number(e.target.value) })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-mass`}>
              <span>Vehicle + driver mass (g)</span>
              <input id={`${formId}-mass`} type="number" min="20" max="400000" className="gh-input"
                value={s.massGrams} onChange={(e) => patch({ massGrams: Number(e.target.value) })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-surf`}>
              <span>Track surface</span>
              <select id={`${formId}-surf`} className="gh-select" value={s.surface} onChange={(e) => patch({ surface: e.target.value, crr: null })}>
                {Object.values(SURFACES).map((sf) => <option key={sf.id} value={sf.id}>{sf.label} (Crr {sf.crr})</option>)}
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-dist`}>
              <span>Course distance (m)</span>
              <input id={`${formId}-dist`} type="number" min="1" max="1000" step="0.5" className="gh-input"
                value={s.courseDistanceM} onChange={(e) => patch({ courseDistanceM: Number(e.target.value) })} />
            </label>
          </div>
          {s.pathway === 'advanced' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '0.5rem', marginTop: '0.55rem' }}>
              <label className="pt-field" htmlFor={`${formId}-pw`}>
                <span>Solar input power (W)</span>
                <input id={`${formId}-pw`} type="number" min="0" max="3000" step="0.1" className="gh-input"
                  value={s.panelPowerW} onChange={(e) => patch({ panelPowerW: Number(e.target.value) })} />
              </label>
              <label className="pt-field" htmlFor={`${formId}-eff`}>
                <span>Motor efficiency (0.1–0.98)</span>
                <input id={`${formId}-eff`} type="number" min="0.1" max="0.98" step="0.05" className="gh-input"
                  value={s.motorEfficiency} onChange={(e) => patch({ motorEfficiency: Number(e.target.value) })} />
              </label>
              <label className="pt-field" htmlFor={`${formId}-rpmu`}>
                <span>RPM uncertainty (±%)</span>
                <input id={`${formId}-rpmu`} type="number" min="0" max="30" className="gh-input"
                  value={s.rpmUncertaintyPct} onChange={(e) => patch({ rpmUncertaintyPct: Number(e.target.value) })} />
              </label>
              <label className="pt-field" htmlFor={`${formId}-du`}>
                <span>Wheel Ø uncertainty (±mm)</span>
                <input id={`${formId}-du`} type="number" min="0" max="5" step="0.1" className="gh-input"
                  value={s.diaUncertaintyMm} onChange={(e) => patch({ diaUncertaintyMm: Number(e.target.value) })} />
              </label>
            </div>
          )}
        </fieldset>

        <fieldset className="pt-fieldset">
          <legend>Deterministic outputs</legend>
          {!rep.valid ? (
            <div role="alert" className="pt-warn">
              {rep.errors.map((err) => <p key={err} style={{ margin: '0.2rem 0' }}>{err}</p>)}
            </div>
          ) : (
            <>
              <div className="pt-tiles">
                <Tile label="Gear ratio (driven ÷ driver)" value={`${rep.gearRatio}:1`} strong />
                <Tile label="Wheel circumference" value={`${rep.wheelCircumferenceMm} mm`} />
                <Tile label="Wheel RPM (loaded)" value={`${rep.wheelRpm} RPM`} />
                <Tile label="Ideal steady speed" value={`${rep.idealSpeedMs} m/s`} strong />
                <Tile label="Ideal steady time" value={rep.idealTimeS != null ? `${rep.idealTimeS} s` : '—'} />
                <Tile label="Torque multiplier" value={`×${rep.torqueMultiplier}`} />
              </div>
              <p className="pt-hint" style={{ marginTop: '0.5rem' }}>
                <strong>{rep.gearingLabel}</strong> · {rep.driveLabel} efficiency: {Math.round(rep.driveEfficiency * 100)}%.
              </p>
              <p className="pt-hint">
                <strong>Rolling vs Aero at {rep.idealSpeedMs} m/s (Crr {rep.surfaceCrr}):</strong> Rolling = <strong>{rep.rollingN} N</strong>, Aero = <strong>{rep.aeroN} N</strong>
                {rep.aeroN > rep.rollingN && rep.rollingN > 0
                  ? ` (aero drag is ${(rep.aeroN / rep.rollingN).toFixed(1)}× larger than rolling resistance).`
                  : rep.rollingToAeroRatio != null
                    ? ` (rolling is ${rep.rollingToAeroRatio}× larger than air drag).`
                    : '.'}
              </p>
              {s.pathway === 'advanced' && (
                <div className="pt-tiles" style={{ marginTop: '0.45rem' }}>
                  <Tile label="Overall efficiency η" value={`${Math.round(rep.totalEfficiency * 100)}%`} />
                  <Tile label="Mech power at wheels" value={`${rep.mechanicalPowerW} W`} />
                  <Tile label="Est. wheel torque" value={`${rep.wheelTorqueNm} N·m`} />
                  <Tile label="Net force @ ideal v" value={`${rep.netForceN} N`} />
                  <Tile label="Speed uncertainty" value={`±${rep.speedUncertaintyMs} m/s (±${rep.speedUncertaintyPct}%)`} />
                </div>
              )}
            </>
          )}
        </fieldset>
      </div>

      <StageAiCheckpoint
        stageNumber={3}
        decisionValue={s.comparisonNotes}
        onDecisionChange={(val) => patch({ comparisonNotes: val })}
        onSaveSummary={onSaveAiSummary}
        decisionLabel="Explain why real speed differs from ideal speed & your gear choice"
      />

      <BadgeLine badge={badge('badge-sm-math-modeller')} earned={rep.valid && s.comparisonNotes.trim().length >= 15} auto>
        Compute a valid drivetrain and write at least one sentence explaining ideal vs real speed
      </BadgeLine>
    </div>
  );
}

/* ============================================================================
 * C. Engineering Drawing Workspace (2D Educational Aid + 3D Tinker Studio link)
 * ========================================================================== */

function DrawingWorkspace({ data, save, onAttachPortfolio, onSaveAiSummary }) {
  const s = cleanDrawing(data);
  const check = validateDrawingSpec(s);
  const [statusMsg, setStatusMsg] = useState('');
  const [newRev, setNewRev] = useState({ rev: `Rev ${String.fromCharCode(65 + s.revisions.length)}`, change: '', reason: '' });
  const formId = useId();
  const patch = (p) => save({ ...s, ...p });

  const addRevision = (e) => {
    e.preventDefault();
    if (!newRev.change.trim()) return;
    patch({
      revisions: [...s.revisions, { rev: newRev.rev.trim() || `Rev ${s.revisions.length + 1}`, date: new Date().toISOString().slice(0, 10), change: newRev.change.trim(), reason: newRev.reason.trim() }]
    });
    setNewRev({ rev: `Rev ${String.fromCharCode(65 + s.revisions.length + 1)}`, change: '', reason: '' });
    setStatusMsg('Added revision log entry.');
  };

  const attachSnapshot = () => {
    if (!onAttachPortfolio) return;
    onAttachPortfolio({
      title: `Engineering Drawing: ${s.title}`,
      kind: 'prototype',
      link: s.externalDrawingUrl || '',
      body: `Overall L×W×H: ${check.overallLengthMm} × ${check.overallWidthMm} × ${check.overallHeightMm} mm (scale ${s.scaleLabel}). Wheel clearance: ${s.wheelClearanceMm} mm. Axle fit gap: ${check.axleFitGapMm} mm (tol ±${s.toleranceMm} mm). Revisions: ${s.revisions.length}. ${s.decisionNote}`
    });
    setStatusMsg('Attached Drawing Workspace summary to Stage Evidence & Portfolio.');
  };

  const wScale = 0.72;
  const deckW = Math.min(180, s.chassisLengthMm * wScale);
  const deckD = Math.min(80, s.chassisWidthMm * wScale);
  const whW = Math.max(6, s.wheelDiameterMm * wScale);
  const whT = Math.max(4, s.wheelWidthMm * wScale);
  const clr = Math.max(2, s.wheelClearanceMm * wScale);

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Engineering Drawing Workspace"
        instructions="Check Top, Side, and Front orthographic dimensions in millimetres, clearances, tolerances, and revision history."
        onAttach={onAttachPortfolio ? attachSnapshot : null}
        statusMsg={statusMsg}
      />

      <p className="pt-model" role="note">
        <b>Educational 2D drawing workspace — not production CAD.</b> For full 3D assembly and printable orthographic views, open SPARK’s existing <strong>3D Tinker Studio</strong> with built-in Solar Car Kits.
        {' '}
        <a href={hrefFor.tinker()} style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <Box size={14} aria-hidden="true" /> Open 3D Tinker Studio <ExternalLink size={12} aria-hidden="true" />
        </a>
      </p>

      <SolarMotion3DViewer
        mode="assembly"
        chassisLengthMm={s.chassisLengthMm}
        chassisWidthMm={s.chassisWidthMm}
        chassisThicknessMm={s.chassisThicknessMm}
        panelLengthMm={s.panelLengthMm}
        panelWidthMm={s.panelWidthMm}
        tiltDeg={s.panelTiltDeg}
        overallHeightMm={s.overallHeightMm}
        wheelDiameterMm={s.wheelDiameterMm}
        wheelWidthMm={s.wheelWidthMm}
        wheelClearanceMm={s.wheelClearanceMm}
        axleDiameterMm={s.axleDiameterMm}
        exceedsEnvelope={check.overallLengthMm > 300 || check.overallWidthMm > 200 || check.overallHeightMm > 150}
        readout={`${check.overallLengthMm}×${check.overallWidthMm}×${check.overallHeightMm} mm · 1:10 scale sheet (≤ 300×200×150 mm = ≤ 3.0×2.0×1.5 m full-size)`}
      />

      <div className="pt-split" style={{ marginTop: '0.6rem' }}>
        <fieldset className="pt-fieldset">
          <legend>Dimensions & tolerances (mm)</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: '0.5rem' }}>
            <label className="pt-field" htmlFor={`${formId}-title`}><span>Sheet title</span><input id={`${formId}-title`} className="gh-input" value={s.title} onChange={(e) => patch({ title: e.target.value })} /></label>
            <label className="pt-field" htmlFor={`${formId}-scale`}><span>Scale</span>
              <select id={`${formId}-scale`} className="gh-select" value={s.scaleLabel} onChange={(e) => patch({ scaleLabel: e.target.value })}>
                {['1:10', '1:1', '1:2', '2:1', 'NTS'].map((sc) => <option key={sc} value={sc}>{sc}</option>)}
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-cl`}><span>Deck length (mm)</span><input id={`${formId}-cl`} type="number" min="40" max="500" className="gh-input" value={s.chassisLengthMm} onChange={(e) => patch({ chassisLengthMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-cw`}><span>Deck width (mm)</span><input id={`${formId}-cw`} type="number" min="25" max="300" className="gh-input" value={s.chassisWidthMm} onChange={(e) => patch({ chassisWidthMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-oh`}><span>Overall height (mm)</span><input id={`${formId}-oh`} type="number" min="15" max="250" className="gh-input" value={s.overallHeightMm} onChange={(e) => patch({ overallHeightMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-wd`}><span>Wheel Ø (mm)</span><input id={`${formId}-wd`} type="number" min="10" max="150" className="gh-input" value={s.wheelDiameterMm} onChange={(e) => patch({ wheelDiameterMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-ww`}><span>Wheel width (mm)</span><input id={`${formId}-ww`} type="number" min="3" max="50" className="gh-input" value={s.wheelWidthMm} onChange={(e) => patch({ wheelWidthMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-wc`}><span>Wheel clearance (mm)</span><input id={`${formId}-wc`} type="number" min="0" max="40" step="0.5" className="gh-input" value={s.wheelClearanceMm} onChange={(e) => patch({ wheelClearanceMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-ax`}><span>Axle Ø (mm)</span><input id={`${formId}-ax`} type="number" min="1" max="15" step="0.1" className="gh-input" value={s.axleDiameterMm} onChange={(e) => patch({ axleDiameterMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-ah`}><span>Bearing hole Ø (mm)</span><input id={`${formId}-ah`} type="number" min="1" max="16" step="0.1" className="gh-input" value={s.axleHoleMm} onChange={(e) => patch({ axleHoleMm: Number(e.target.value) })} /></label>
            <label className="pt-field" htmlFor={`${formId}-tol`}><span>General tol. (±mm)</span><input id={`${formId}-tol`} type="number" min="0.05" max="5" step="0.05" className="gh-input" value={s.toleranceMm} onChange={(e) => patch({ toleranceMm: Number(e.target.value) })} /></label>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.55rem', flexWrap: 'wrap' }}>
            <label className="pt-field" htmlFor={`${formId}-ext`} style={{ flex: '1 1 220px' }}>
              <span>Annotated sketch / CAD upload link (fallback)</span>
              <input id={`${formId}-ext`} type="url" className="gh-input" placeholder="https://..." value={s.externalDrawingUrl} onChange={(e) => patch({ externalDrawingUrl: e.target.value })} />
            </label>
            <button type="button" className="pt-chip" onClick={() => window.print()} style={{ alignSelf: 'flex-end', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <Printer size={14} aria-hidden="true" /> Print sheet
            </button>
          </div>
        </fieldset>

        <fieldset className="pt-fieldset">
          <legend>Orthographic 3-view preview (units: mm · scale {s.scaleLabel})</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '0.5rem' }}>
            <figure style={{ margin: 0 }}>
              <svg viewBox="-120 -65 240 130" role="img" aria-label={`Top view ${check.overallLengthMm} by ${check.overallWidthMm} millimetres`}
                style={{ width: '100%', background: '#0b192e', borderRadius: 6, border: '1px solid #38bdf8' }}>
                <title>Top View (Plan)</title>
                <rect x={-deckW / 2} y={-deckD / 2} width={deckW} height={deckD} fill="rgba(56,189,248,0.18)" stroke="#e0f2fe" strokeWidth="1.2" />
                {[-1, 1].map((sx) => [-1, 1].map((sz) => (
                  <rect key={`${sx}-${sz}`} x={sx * (deckW * 0.32) - whW / 2} y={sz > 0 ? deckD / 2 + clr : -deckD / 2 - clr - whT}
                    width={whW} height={whT} fill="rgba(251,191,36,0.35)" stroke="#fde68a" strokeWidth="1" />
                )))}
                <text x="-112" y="-50" fontSize="9" fill="#7dd3fc">TOP · {check.overallLengthMm}×{check.overallWidthMm} mm</text>
              </svg>
            </figure>
            <figure style={{ margin: 0 }}>
              <svg viewBox="-120 -65 240 130" role="img" aria-label={`Side view ${check.overallLengthMm} by ${check.overallHeightMm} millimetres`}
                style={{ width: '100%', background: '#0b192e', borderRadius: 6, border: '1px solid #38bdf8' }}>
                <title>Side View (Elevation)</title>
                <line x1="-110" y1="38" x2="110" y2="38" stroke="#64748b" strokeDasharray="3 2" />
                <rect x={-deckW / 2} y={38 - whW / 2 - 4} width={deckW} height="8" fill="rgba(56,189,248,0.22)" stroke="#e0f2fe" strokeWidth="1.2" />
                {[-1, 1].map((sx) => (
                  <circle key={sx} cx={sx * (deckW * 0.32)} cy={38 - whW / 2} r={whW / 2} fill="rgba(251,191,36,0.3)" stroke="#fde68a" strokeWidth="1.2" />
                ))}
                <text x="-112" y="-50" fontSize="9" fill="#7dd3fc">SIDE · {check.overallLengthMm}×{check.overallHeightMm} mm</text>
              </svg>
            </figure>
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 0', fontSize: '0.82rem', display: 'grid', gap: '0.25rem' }}>
            {check.checks.map((c) => (
              <li key={c.id} className={c.ok ? 'pt-ok' : 'pt-warn'} style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                {c.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
                <span>{c.label}</span>
              </li>
            ))}
          </ul>
        </fieldset>
      </div>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend>Revision history & construction deviations</legend>
        <div tabIndex={0} role="region" aria-label="Drawing revision log" style={{ overflowX: 'auto' }}>
          <table className="gh-table" style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
            <caption>Revision history (Stage 4 → Stage 7)</caption>
            <thead><tr><th scope="col">Rev</th><th scope="col">Date</th><th scope="col">Change / deviation</th><th scope="col">Reason</th></tr></thead>
            <tbody>
              {s.revisions.map((r, i) => (
                <tr key={`${r.rev}-${i}`}><th scope="row">{r.rev}</th><td>{r.date || '—'}</td><td>{r.change}</td><td>{r.reason || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <form onSubmit={addRevision} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '0.45rem', marginTop: '0.5rem', alignItems: 'end' }}>
          <label className="pt-field" htmlFor={`${formId}-rv`}><span>Rev</span><input id={`${formId}-rv`} className="gh-input" value={newRev.rev} onChange={(e) => setNewRev({ ...newRev, rev: e.target.value })} /></label>
          <label className="pt-field" htmlFor={`${formId}-rc`}><span>Change made</span><input id={`${formId}-rc`} className="gh-input" value={newRev.change} onChange={(e) => setNewRev({ ...newRev, change: e.target.value })} placeholder="e.g. Shifted axle slot +2 mm" /></label>
          <label className="pt-field" htmlFor={`${formId}-rr`}><span>Reason</span><input id={`${formId}-rr`} className="gh-input" value={newRev.reason} onChange={(e) => setNewRev({ ...newRev, reason: e.target.value })} placeholder="e.g. Wheel cleared frame" /></label>
          <button type="submit" className="gh-btn gh-btn-sm gh-btn-secondary">Log Rev</button>
        </form>
      </fieldset>

      <StageAiCheckpoint
        stageNumber={4}
        decisionValue={s.decisionNote}
        onDecisionChange={(val) => patch({ decisionNote: val })}
        onSaveSummary={onSaveAiSummary}
        decisionLabel="Explain your selected concept & key revision"
      />
    </div>
  );
}

/* ============================================================================
 * D. Test & Data Notebook
 * ========================================================================== */

function TestNotebook({ data, save, isCoach = false, verifiedGates = null, onAttachPortfolio, onSaveAiSummary }) {
  const s = cleanNotebook(data);
  const sum = summariseNotebook(s);
  const poweredAllowed = canLogMeasuredPoweredRun({ verifiedGates, isCoach });
  const [statusMsg, setStatusMsg] = useState('');
  const [gateAlert, setGateAlert] = useState('');
  const [draft, setDraft] = useState({
    phase: 'baseline', source: poweredAllowed ? 'measured' : 'simulated', distanceM: '', timeS: '', massGrams: '150000', condition: 'full_sun', surface: 'smooth_floor', note: ''
  });
  const [errors, setErrors] = useState({});
  const formId = useId();
  const patch = (p) => save({ ...s, ...p });

  const addRun = (e) => {
    e.preventDefault();
    if (draft.source === 'measured' && !poweredAllowed) {
      setGateAlert('Stage 6 Human Safety Approval is required before logging measured powered runs. You may still log clearly labelled Simulated (Model) runs.');
      setStatusMsg('');
      return;
    }
    setGateAlert('');
    const check = validateRunTrial(draft);
    if (!check.valid) {
      setErrors(check.errors);
      setStatusMsg('Fix the highlighted trial values before adding.');
      return;
    }
    setErrors({});
    patch({
      trials: [...s.trials, {
        id: `run-${Date.now().toString(36)}`,
        phase: draft.phase,
        source: draft.source,
        distanceM: Number(draft.distanceM),
        timeS: Number(draft.timeS),
        massGrams: Number(draft.massGrams) || 150000,
        condition: draft.condition,
        surface: draft.surface,
        note: draft.note.trim()
      }]
    });
    setDraft((prev) => ({ ...prev, timeS: '', note: '' }));
    setStatusMsg(`Logged ${draft.source === 'measured' ? 'Measured' : 'Simulated (Model)'} ${draft.phase} trial.`);
  };

  const attachSnapshot = () => {
    if (!onAttachPortfolio) return;
    onAttachPortfolio({
      title: 'Test & Data Notebook Summary',
      kind: 'data',
      body: `Measured baseline mean: ${sum.measuredBaseline.mean ?? '—'} m/s (n=${sum.measuredBaseline.count}). Measured improved mean: ${sum.measuredImproved.mean ?? '—'} m/s (n=${sum.measuredImproved.count}). Improvement: ${sum.measuredImprovementPct != null ? `${sum.measuredImprovementPct}%` : '—'}. Variable changed: ${s.variableChanged || 'none'}. Simulated rows kept separate: ${sum.simulated.length}.`
    });
    setStatusMsg('Attached Test & Data Notebook summary to Stage Evidence & Portfolio.');
  };

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Test and Data Notebook"
        instructions="Record standing-start baseline and improved runs. Measured and Simulated (Model) runs are calculated separately—simulated runs never count as physical proof."
        pathway={s.pathway}
        onPathway={(v) => patch({ pathway: v })}
        onAttach={onAttachPortfolio ? attachSnapshot : null}
        statusMsg={statusMsg}
      />

      <div className="pt-tiles">
        <Tile label="Measured Baseline mean" value={sum.measuredBaseline.mean != null ? `${sum.measuredBaseline.mean} m/s` : '—'} />
        <Tile label="Measured Improved mean" value={sum.measuredImproved.mean != null ? `${sum.measuredImproved.mean} m/s` : '—'} />
        <Tile label="Measured % change" value={sum.measuredImprovementPct != null ? `${sum.measuredImprovementPct > 0 ? '+' : ''}${sum.measuredImprovementPct}%` : '—'}
          strong tone={sum.measuredImprovementPct > 0 && sum.exceedsSpread ? 'ok' : undefined} />
        <Tile label="Simulated rows (separate)" value={sum.simulated.length} />
      </div>

      {!poweredAllowed && (
        <p role="note" className="pt-model" style={{ marginTop: '0.5rem' }}>
          <b>Stage 6 Safety Gate Pending:</b> Physical powered runs are locked until a qualified human coach signs off Full Scrutineering Safety Approval. You can still record clearly labelled <strong>Simulated (Model)</strong> trials.
        </p>
      )}
      {gateAlert && (
        <p role="alert" className="pt-warn" style={{ marginTop: '0.5rem' }}>
          <AlertTriangle size={14} aria-hidden="true" /> {gateAlert}
        </p>
      )}

      {sum.lightMismatch && (
        <p role="alert" className="pt-warn" style={{ marginTop: '0.5rem' }}>
          <AlertTriangle size={14} aria-hidden="true" /> Sunlight/light condition differs across your measured runs. Note reference panel readings or run paired back-to-back heats for a fair comparison.
        </p>
      )}

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend>Single-variable iteration plan</legend>
        <label className="pt-field" htmlFor={`${formId}-var`}>
          <span>ONE independent variable changed between Baseline and Improved</span>
          <input id={`${formId}-var`} className="gh-input" value={s.variableChanged} onChange={(e) => patch({ variableChanged: e.target.value })}
            placeholder="e.g. Aligned front Ackermann toe-in to 0° and set tires to 5.5 bar" />
        </label>
      </fieldset>

      <form onSubmit={addRun} noValidate style={{ marginTop: '0.65rem' }}>
        <fieldset className="pt-fieldset">
          <legend>Add run trial</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 125px), 1fr))', gap: '0.5rem' }}>
            <label className="pt-field" htmlFor={`${formId}-ph`}><span>Phase</span>
              <select id={`${formId}-ph`} className="gh-select" value={draft.phase} onChange={(e) => setDraft({ ...draft, phase: e.target.value })}>
                <option value="baseline">Baseline</option>
                <option value="improved">Improved</option>
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-src`}><span>Evidence type</span>
              <select id={`${formId}-src`} className="gh-select" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })}>
                <option value="measured">Measured (stopwatch)</option>
                <option value="simulated">Simulated (model only)</option>
              </select>
            </label>
            <label className="pt-field" htmlFor={`${formId}-d`}><span>Distance (m)</span>
              <input id={`${formId}-d`} type="number" step="0.1" min="0.1" max="1000" className="gh-input" aria-invalid={Boolean(errors.distanceM)}
                value={draft.distanceM} onChange={(e) => setDraft({ ...draft, distanceM: e.target.value })} />
              {errors.distanceM && <small className="pt-warn">{errors.distanceM}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-t`}><span>Time (s)</span>
              <input id={`${formId}-t`} type="number" step="0.01" min="0.05" max="600" className="gh-input" aria-invalid={Boolean(errors.timeS)}
                value={draft.timeS} onChange={(e) => setDraft({ ...draft, timeS: e.target.value })} />
              {errors.timeS && <small className="pt-warn">{errors.timeS}</small>}
            </label>
            <label className="pt-field" htmlFor={`${formId}-m`}><span>Mass (g)</span>
              <input id={`${formId}-m`} type="number" min="10" max="400000" className="gh-input" value={draft.massGrams} onChange={(e) => setDraft({ ...draft, massGrams: e.target.value })} />
            </label>
            <label className="pt-field" htmlFor={`${formId}-cond`}><span>Light</span>
              <select id={`${formId}-cond`} className="gh-select" value={draft.condition} onChange={(e) => setDraft({ ...draft, condition: e.target.value })}>
                {Object.values(SUN_CONDITIONS).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="pt-field" htmlFor={`${formId}-note`} style={{ flex: '1 1 200px' }}><span>Note / observation</span>
              <input id={`${formId}-note`} className="gh-input" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </label>
            <button type="submit" className="gh-btn gh-btn-primary gh-btn-sm"><Plus size={14} aria-hidden="true" /> Log trial</button>
          </div>
        </fieldset>
      </form>

      <div tabIndex={0} role="region" aria-label="Measured run trials table" style={{ overflowX: 'auto', marginTop: '0.65rem' }}>
        <table className="gh-table" style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
          <caption>Measured physical trials ({sum.measured.length}) — Baseline range: {sum.measuredBaseline.range ?? '—'} m/s · Improved range: {sum.measuredImproved.range ?? '—'} m/s</caption>
          <thead><tr><th scope="col">Phase</th><th scope="col">Dist (m)</th><th scope="col">Time (s)</th><th scope="col">Speed (m/s)</th><th scope="col">Power (W)</th><th scope="col">Light</th><th scope="col">Action</th></tr></thead>
          <tbody>
            {sum.measured.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '0.6rem' }}>No measured physical trials recorded yet.</td></tr>
            ) : sum.measured.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.phase}</th><td>{r.distanceM}</td><td>{r.timeS}</td>
                <td><strong>{r.speedMs}</strong>{s.pathway === 'advanced' ? ` ±${r.speedUncMs}` : ''}</td>
                <td>{r.powerW ?? '—'}</td><td>{SUN_CONDITIONS[r.condition]?.label || r.condition}</td>
                <td><button type="button" className="pt-chip" onClick={() => patch({ trials: s.trials.filter((t) => t.id !== r.id) })} aria-label="Remove trial"><Trash2 size={12} aria-hidden="true" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sum.simulated.length > 0 && (
        <div tabIndex={0} role="region" aria-label="Simulated model trials table" style={{ overflowX: 'auto', marginTop: '0.65rem' }}>
          <table className="gh-table" style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse', opacity: 0.88 }}>
            <caption>Simulated (Model) trials ({sum.simulated.length}) — NOT proof of physical construction</caption>
            <thead><tr><th scope="col">Phase</th><th scope="col">Dist (m)</th><th scope="col">Time (s)</th><th scope="col">Model Speed (m/s)</th><th scope="col">Action</th></tr></thead>
            <tbody>
              {sum.simulated.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.phase} (sim)</th><td>{r.distanceM}</td><td>{r.timeS}</td><td>{r.speedMs}</td>
                  <td><button type="button" className="pt-chip" onClick={() => patch({ trials: s.trials.filter((t) => t.id !== r.id) })} aria-label="Remove simulated trial"><Trash2 size={12} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <StageAiCheckpoint
        stageNumber={7}
        decisionValue={s.tradeOffExplanation}
        onDecisionChange={(val) => patch({ tradeOffExplanation: val })}
        onSaveSummary={onSaveAiSummary}
        decisionLabel="Explain your evidence & trade-off"
      />

      <BadgeLine badge={badge('badge-sm-test-engineer')}
        earned={sum.measuredBaseline.count >= 3 && sum.measuredImproved.count >= 3 && s.variableChanged.trim().length >= 3 && s.tradeOffExplanation.trim().length >= 15}
        auto>
        Log ≥ 3 measured baseline runs, ≥ 3 measured improved runs, name ONE variable changed, and explain trade-offs
      </BadgeLine>
    </div>
  );
}

/* ============================================================================
 * E. Parts & Budget Planner (THB default; estimates labelled clearly)
 * ========================================================================== */

function PartsBudget({ data, save, onAttachPortfolio }) {
  const s = cleanBudget(data);
  const sum = summariseBudget(s);
  const [statusMsg, setStatusMsg] = useState('');
  const [newItem, setNewItem] = useState({ name: '', spec: '', qty: '1', massG: '10', estCostThb: '0', priceStatus: 'estimate', alternative: '' });
  const formId = useId();
  const patch = (p) => save({ ...s, ...p });

  const updateItem = (itemId, p) => {
    patch({ items: s.items.map((it) => (it.id === itemId ? { ...it, ...p } : it)) });
  };

  const addItem = (e) => {
    e.preventDefault();
    if (!newItem.name.trim()) return;
    patch({
      items: [...s.items, {
        id: `bom-${Date.now().toString(36)}`,
        name: newItem.name.trim(),
        spec: newItem.spec.trim(),
        qty: Math.max(1, Number(newItem.qty) || 1),
        massG: Math.max(0, Number(newItem.massG) || 0),
        estCostThb: Math.max(0, Number(newItem.estCostThb) || 0),
        actualCostThb: null,
        priceStatus: newItem.priceStatus,
        supplierUrl: '',
        alternative: newItem.alternative.trim()
      }]
    });
    setNewItem({ name: '', spec: '', qty: '1', massG: '10', estCostThb: '0', priceStatus: 'estimate', alternative: '' });
    setStatusMsg('Added part to THB Bill of Materials.');
  };

  const attachSnapshot = () => {
    if (!onAttachPortfolio) return;
    onAttachPortfolio({
      title: 'THB Parts & Budget Planner',
      kind: 'data',
      body: `Estimated total: ฿${sum.totalEstThb} / cap ฿${sum.budgetCapThb}. Total mass: ${sum.totalMassG} g. Unverified estimates: ${sum.estimateCount} of ${s.items.length} line items.`
    });
    setStatusMsg('Attached THB Bill of Materials snapshot to Stage Evidence & Portfolio.');
  };

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Parts and Budget Planner (THB)"
        instructions="Track quantities, mass (g), supplier links, alternatives, and estimated vs actual Thai Baht (฿) costs. Default prices are unverified estimates."
        onAttach={onAttachPortfolio ? attachSnapshot : null}
        statusMsg={statusMsg}
        vocabs={false}
      />

      <div className="pt-tiles">
        <Tile label="Estimated total" value={`฿${sum.totalEstThb}`} tone={sum.withinBudget ? 'ok' : 'bad'} strong />
        <Tile label="Actual / projected" value={`฿${sum.totalActualThb}`} />
        <Tile label="Total vehicle mass" value={`${(sum.totalMassG / 1000).toFixed(1)} kg (${sum.totalMassG} g)`} />
        <Tile label="Unverified estimates" value={`${sum.estimateCount} / ${s.items.length}`} tone={sum.estimateCount > 0 ? 'warn' : 'ok'} />
      </div>

      <label className="pt-field" htmlFor={`${formId}-cap`} style={{ maxWidth: 220, marginTop: '0.6rem' }}>
        <span>Budget cap (THB ฿)</span>
        <input id={`${formId}-cap`} type="number" min="0" max="500000" className="gh-input" value={s.budgetCapThb} onChange={(e) => patch({ budgetCapThb: Number(e.target.value) })} />
      </label>

      <div tabIndex={0} role="region" aria-label="Bill of Materials table" style={{ overflowX: 'auto', marginTop: '0.6rem' }}>
        <table className="gh-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
          <caption>Bill of Materials (Currency: THB ฿ · unverified prices labelled Estimate)</caption>
          <thead><tr><th scope="col">Part</th><th scope="col">Qty</th><th scope="col">Mass/ea (g)</th><th scope="col">Est. ฿/ea</th><th scope="col">Actual ฿/ea</th><th scope="col">Price status</th><th scope="col">Alternative</th><th scope="col">Remove</th></tr></thead>
          <tbody>
            {s.items.map((it) => (
              <tr key={it.id}>
                <th scope="row">{it.name}<br /><small style={{ fontWeight: 400 }}>{it.spec}</small></th>
                <td><input type="number" min="0" max="100" aria-label={`Quantity for ${it.name}`} className="gh-input" style={{ width: 58 }} value={it.qty} onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })} /></td>
                <td>{it.massG}</td>
                <td><input type="number" min="0" aria-label={`Estimated THB for ${it.name}`} className="gh-input" style={{ width: 72 }} value={it.estCostThb} onChange={(e) => updateItem(it.id, { estCostThb: Number(e.target.value) })} /></td>
                <td><input type="number" min="0" aria-label={`Actual THB for ${it.name}`} className="gh-input" style={{ width: 72 }} placeholder="—" value={it.actualCostThb ?? ''} onChange={(e) => updateItem(it.id, { actualCostThb: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                <td>
                  <select aria-label={`Price status for ${it.name}`} className="gh-select" value={it.priceStatus} onChange={(e) => updateItem(it.id, { priceStatus: e.target.value })}>
                    <option value="estimate">Estimate</option>
                    <option value="verified">Verified</option>
                  </select>
                </td>
                <td>{it.alternative || '—'}</td>
                <td><button type="button" className="pt-chip" onClick={() => patch({ items: s.items.filter((x) => x.id !== it.id) })} aria-label={`Remove ${it.name}`}><Trash2 size={12} aria-hidden="true" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={addItem} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))', gap: '0.45rem', marginTop: '0.6rem', alignItems: 'end' }}>
        <label className="pt-field" htmlFor={`${formId}-n`}><span>Part name</span><input id={`${formId}-n`} className="gh-input" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} /></label>
        <label className="pt-field" htmlFor={`${formId}-s`}><span>Spec</span><input id={`${formId}-s`} className="gh-input" value={newItem.spec} onChange={(e) => setNewItem({ ...newItem, spec: e.target.value })} /></label>
        <label className="pt-field" htmlFor={`${formId}-e`}><span>Est. ฿</span><input id={`${formId}-e`} type="number" min="0" className="gh-input" value={newItem.estCostThb} onChange={(e) => setNewItem({ ...newItem, estCostThb: e.target.value })} /></label>
        <label className="pt-field" htmlFor={`${formId}-m`}><span>Mass (g)</span><input id={`${formId}-m`} type="number" min="0" className="gh-input" value={newItem.massG} onChange={(e) => setNewItem({ ...newItem, massG: e.target.value })} /></label>
        <button type="submit" className="gh-btn gh-btn-sm gh-btn-secondary">Add part</button>
      </form>
    </div>
  );
}

/* ============================================================================
 * F. Design Review, Inspection, Human Coach Gates & Portfolio Dossier
 * ========================================================================== */

function PortfolioReview({ data, save, peek, isCoach, program, onAttachPortfolio, verifiedGates = null, onPersistCoachGate = null }) {
  const rawState = cleanPortfolioReview(data);
  const s = verifiedGates !== null
    ? mergeVerifiedCoachGates(rawState, verifiedGates, { strict: !isCoach })
    : rawState;
  const [statusMsg, setStatusMsg] = useState('');
  const [errorAlert, setErrorAlert] = useState('');
  const [coachName, setCoachName] = useState('Coach');
  const [gateNotes, setGateNotes] = useState({});
  const formId = useId();
  const patch = (p) => save({ ...rawState, ...p });

  const allTools = {
    'solar-circuit-lab': peek?.('solar-circuit-lab'),
    'drivetrain-calc': peek?.('drivetrain-calc'),
    'drawing-workspace': peek?.('drawing-workspace'),
    'parts-budget': peek?.('parts-budget'),
    'test-notebook': peek?.('test-notebook'),
    'portfolio-review': s
  };
  const dossier = compilePortfolioDossier(allTools, null, program, verifiedGates);

  const requestGate = (gateId) => {
    patch({
      gates: {
        ...rawState.gates,
        [gateId]: { ...rawState.gates[gateId], requested: true, requestedAt: Date.now() }
      }
    });
    setStatusMsg('Approval request recorded. Show your work to a human coach for sign-off.');
  };

  const decideGate = async (gateId, approved) => {
    setErrorAlert('');
    const res = applyCoachGateDecision(rawState, {
      gateId,
      approved,
      coachName: coachName.trim() || 'Coach',
      notes: gateNotes[gateId] || '',
      isCoach
    });
    if (!res.ok) {
      setErrorAlert(res.error);
      setStatusMsg('');
      return;
    }
    if (onPersistCoachGate) {
      const phaseId = GATE_TO_PHASE_ID[gateId];
      try {
        // Persist to coach-only Firestore phaseProgress FIRST.
        // Never mutate local state on a failed Firestore write.
        const persisted = await onPersistCoachGate({
          gateId,
          phaseId,
          approved,
          coachName: coachName.trim() || 'Coach',
          notes: gateNotes[gateId] || ''
        });
        save(res.state);
        if (persisted?.verified) {
          setStatusMsg(`${approved ? 'Approved' : 'Returned for revision'} and saved to coach-only Firestore record (${phaseId}).`);
          return;
        }
        setStatusMsg(`${approved ? 'Approved' : 'Returned for revision'} in local preview mode (${persisted?.reason || 'no learner selected'}).`);
        return;
      } catch (err) {
        setStatusMsg('');
        setErrorAlert(`Firestore write failed — gate NOT changed. ${err?.message || 'Permission or network error.'}`);
        return;
      }
    }
    save(res.state);
    setStatusMsg(`${approved ? 'Approved' : 'Returned for revision'}: ${gateId} (local preview only).`);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solar-motion-portfolio-${(s.teamName || 'team').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported Portfolio Dossier JSON.');
  };

  const attachDossier = () => {
    if (!onAttachPortfolio) return;
    onAttachPortfolio({
      title: `Solar Motion Portfolio Dossier (${s.teamName || 'Team'})`,
      kind: 'reflection',
      body: `Inspection: ${dossier.inspection.done}/${dossier.inspection.total}. Stage 4 Gate: ${s.gates.stage4_design_approval.approved ? 'Approved' : 'Pending'}. Stage 6 Gate: ${s.gates.stage6_safety_approval.approved ? 'Approved' : 'Pending'}. Measured improvement: ${dossier.testSummary.measuredImprovementPct ?? '—'}%. Oral defence: ${s.oralDefenceNote || 'pending'}.`
    });
    setStatusMsg('Attached Portfolio Dossier summary to your term portfolio.');
  };

  return (
    <div className="pt-tool" data-tone={TONE}>
      <ToolChrome
        title="Design Review and Portfolio"
        instructions="Manage your team/solo role, Full Scrutineering Checklist (Single-Passenger), human coach approval gates, AI assistance summaries, and exportable portfolio dossier."
        pathway={s.pathway}
        onPathway={(v) => patch({ pathway: v })}
        onAttach={onAttachPortfolio ? attachDossier : null}
        statusMsg={statusMsg}
        vocabs={false}
      />

      {errorAlert && (
        <p role="alert" className="pt-warn" style={{ marginTop: '0.4rem' }}>
          <AlertTriangle size={14} aria-hidden="true" /> {errorAlert}
        </p>
      )}

      <fieldset className="pt-fieldset">
        <legend>Team & project brief</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '0.5rem' }}>
          <label className="pt-field" htmlFor={`${formId}-tn`}><span>Team / learner name</span><input id={`${formId}-tn`} className="gh-input" value={s.teamName} onChange={(e) => patch({ teamName: e.target.value })} /></label>
          <label className="pt-field" htmlFor={`${formId}-mode`}><span>Working mode</span>
            <select id={`${formId}-mode`} className="gh-select" value={s.mode} onChange={(e) => patch({ mode: e.target.value })}>
              <option value="team">Team (4–5, rotating roles)</option>
              <option value="solo">Solo (with AI role assistants)</option>
            </select>
          </label>
          <label className="pt-field" htmlFor={`${formId}-role`}><span>Current rotating role</span>
            <select id={`${formId}-role`} className="gh-select" value={s.activeRole} onChange={(e) => patch({ activeRole: e.target.value })}>
              {SOLAR_MOTION_TEAM_ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
        </div>
        <label className="pt-field" htmlFor={`${formId}-brief`} style={{ marginTop: '0.5rem' }}><span>Project brief & constraints</span>
          <textarea id={`${formId}-brief`} className="gh-input" rows={2} value={s.projectBrief} onChange={(e) => patch({ projectBrief: e.target.value })} />
        </label>
        <label className="pt-field" htmlFor={`${formId}-crit`} style={{ marginTop: '0.4rem' }}><span>Measurable success criteria (with units)</span>
          <textarea id={`${formId}-crit`} className="gh-input" rows={2} value={s.successCriteria} onChange={(e) => patch({ successCriteria: e.target.value })} />
        </label>
      </fieldset>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend><ShieldCheck size={15} aria-hidden="true" /> Full Scrutineering Checklist (Single-Passenger) ({dossier.inspection.done}/{dossier.inspection.total})</legend>
        {SCRUTINEERING_ITEMS.map((it) => (
          <Check key={it.id} checked={s.inspection[it.id]} onChange={(on) => patch({ inspection: { ...s.inspection, [it.id]: on } })}>
            {it.label}
          </Check>
        ))}
      </fieldset>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend>Mandatory Human Coach Approval Gates</legend>
        {isCoach && (
          <label className="pt-field" htmlFor={`${formId}-cn`} style={{ maxWidth: 240, marginBottom: '0.5rem' }}>
            <span>Signing coach name</span>
            <input id={`${formId}-cn`} className="gh-input" value={coachName} onChange={(e) => setCoachName(e.target.value)} />
          </label>
        )}
        <div style={{ display: 'grid', gap: '0.6rem' }}>
          {SOLAR_MOTION_APPROVAL_GATES.map((gate) => {
            const gs = s.gates[gate.id];
            return (
              <div key={gate.id} className="gh-card" style={{ padding: '0.75rem', borderLeft: `4px solid ${gs.approved ? '#10b981' : '#f59e0b'}` }}>
                <strong>{gate.title}</strong>
                <p className="pt-hint" style={{ margin: '0.2rem 0' }}>{gate.requirement}</p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.84rem' }}>
                  Status: <strong>{gs.approved ? `✓ Approved by ${gs.coachName || 'Coach'}` : gs.requested ? 'Pending Coach Review' : 'Not yet requested'}</strong>
                  {gs.notes ? ` — ${gs.notes}` : ''}
                </p>
                <p style={{ margin: '0.15rem 0 0.25rem', fontSize: '0.76rem' }}>
                  {gs.verifiedSource === 'firestore-coach-only'
                    ? <span className="pt-ok">🛡️ Verified Coach Record (tamper-proof Firestore phaseProgress)</span>
                    : <span className="pt-hint">Local preview — requires coach Firestore sign-off for verified record</span>}
                </p>
                {canApproveGate(isCoach) ? (
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                    <input className="gh-input" style={{ flex: '1 1 200px' }} aria-label={`Coach note for ${gate.title}`}
                      placeholder="Coach inspection note…" value={gateNotes[gate.id] || ''}
                      onChange={(e) => setGateNotes((n) => ({ ...n, [gate.id]: e.target.value }))} />
                    <button type="button" className="gh-btn gh-btn-sm gh-btn-primary" onClick={() => decideGate(gate.id, true)}>Approve Gate</button>
                    <button type="button" className="gh-btn gh-btn-sm gh-btn-secondary" onClick={() => decideGate(gate.id, false)}>Needs Revision</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    <button type="button" className="gh-btn gh-btn-sm gh-btn-secondary" onClick={() => requestGate(gate.id)} disabled={gs.approved}>
                      {gs.approved ? 'Approved by Coach' : gs.requested ? 'Request Sent' : 'Request Coach Review'}
                    </button>
                    <small className="pt-hint">{gate.aiRule}</small>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend>Student-visible AI assistance summaries ({s.aiSummaries.length})</legend>
        {s.aiSummaries.length === 0 ? (
          <p className="pt-hint">No AI assistance summaries logged yet. Use the AI Checkpoint inside any Solar Motion tool to record your decision and summary.</p>
        ) : (
          <ul className="pb-bullets">
            {s.aiSummaries.map((a) => <li key={a.id}>{a.summary}</li>)}
          </ul>
        )}
      </fieldset>

      <fieldset className="pt-fieldset" style={{ marginTop: '0.65rem' }}>
        <legend>Oral defence & dossier export</legend>
        <label className="pt-field" htmlFor={`${formId}-od`}><span>Individual oral defence notes (1 science, 1 math, 1 mechanical decision)</span>
          <textarea id={`${formId}-od`} className="gh-input" rows={3} value={s.oralDefenceNote} onChange={(e) => patch({ oralDefenceNote: e.target.value })} />
        </label>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
          <button type="button" className="gh-btn gh-btn-sm gh-btn-primary" onClick={exportJson} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Download size={14} aria-hidden="true" /> Export Portfolio JSON
          </button>
          <button type="button" className="gh-btn gh-btn-sm gh-btn-secondary" onClick={() => window.print()} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Printer size={14} aria-hidden="true" /> Print Dossier
          </button>
        </div>
        <details style={{ marginTop: '0.6rem' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.86rem' }}>View 4-level Solar Motion rubric (speed does not dominate)</summary>
          <div tabIndex={0} role="region" aria-label="Solar Motion rubric table" style={{ overflowX: 'auto', marginTop: '0.4rem' }}>
            <table className="gh-table" style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse' }}>
              <caption>{SOLAR_MOTION_RUBRIC.scoringNote}</caption>
              <thead><tr><th scope="col">Criterion</th>{SOLAR_MOTION_RUBRIC.scale.map((sc) => <th key={sc.score} scope="col">{sc.score} · {sc.label}</th>)}</tr></thead>
              <tbody>
                {SOLAR_MOTION_RUBRIC.criteria.map((c) => (
                  <tr key={c.id}><th scope="row">{c.name}</th>{c.levels.map((lvl, i) => <td key={i}>{lvl}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </fieldset>
    </div>
  );
}
