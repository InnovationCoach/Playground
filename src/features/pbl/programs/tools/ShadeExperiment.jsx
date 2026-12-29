/**
 * The first thing a learner does in the Solar & Circuit Lab: predict what shade
 * will do, change it on the car, see the power respond, and compare trials.
 * Every number here comes from a model. Trials are saved as "simulated" so they
 * can never be mistaken for meter readings.
 */
import { useId, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { SolarMotion3DViewer } from './SolarMotion3DViewer.jsx';
import { MAX_SOLAR_TRIALS, MODEL_PANEL, SHADE_PREDICTIONS, modelPanel, readShadeTest } from './solarMotion.js';
import './shadeExperiment.css';

const watts = (w) => `${w.toFixed(2)} W`;

export function ShadeExperiment({ lab, patch, trials, onRealTest }) {
  const [tilt, setTilt] = useState(15);
  const [shade, setShade] = useState(0);
  const [note, setNote] = useState('');
  const id = useId();
  const now = modelPanel({ tiltDeg: tilt, shadingPct: shade, sunAltitudeDeg: lab.sunAltitudeDeg });
  const modelTrials = trials.filter((t) => t.source === 'simulated' && t.condition === 'full_sun' && t.readingType === 'loaded');
  const result = readShadeTest(modelTrials);
  const guess = SHADE_PREDICTIONS.find((p) => p.id === lab.shadePrediction);
  const saved = modelTrials.some((t) => t.tiltDeg === tilt && t.shadingPct === shade);
  const full = lab.trials.length >= MAX_SOLAR_TRIALS;

  const save = () => {
    patch({ trials: [...lab.trials, {
      id: `pv-${Date.now().toString(36)}`, source: 'simulated', readingType: 'loaded', tiltDeg: tilt, shadingPct: shade,
      voltageV: MODEL_PANEL.voltageV, currentMa: now.currentMa, condition: 'full_sun', note: 'Shade experiment (model)'
    }] });
    setNote(`Trial saved: ${tilt}° tilt, ${shade}% shade, ${watts(now.powerW)}.`);
  };

  const step = !guess ? 1 : !result ? 2 : !lab.decisionExplanation.trim() ? 3 : 4;
  return (
    <section className="sx" aria-labelledby={`${id}-h`}>
      <h4 id={`${id}-h`} className="sx-title">What does a little shade do to a solar car?</h4>
      <ol className="sx-steps" aria-label="Experiment steps">
        {['Predict', 'Test', 'Explain', 'Check for real'].map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? 'step' : undefined} data-done={step > i + 1 || undefined}>
            <span>{step > i + 1 ? <Check size={14} aria-label="Done" /> : i + 1}</span>{label}
          </li>
        ))}
      </ol>

      <div className="sx-work">
        <div className="sx-model">
          <SolarMotion3DViewer mode="solar" large tiltDeg={tilt} shadingPct={shade} sunAltitudeDeg={lab.sunAltitudeDeg} condition="full_sun"
            panelLengthMm={lab.panelLengthMm} panelWidthMm={lab.panelWidthMm} powerShare={now.share} />
        </div>

        <div className="sx-side">
          {!guess ? (
            <fieldset className="sx-predict">
              <legend>A card is about to cover <strong>one quarter</strong> of the panel. How much power will be left?</legend>
              {SHADE_PREDICTIONS.map((p) => <button key={p.id} type="button" onClick={() => patch({ shadePrediction: p.id })}>{p.label}</button>)}
              <p>A wrong guess is fine. It makes the result easier to remember.</p>
            </fieldset>
          ) : (
            <>
              <div className="sx-power">
                <span>Power from the panel</span>
                <output htmlFor={`${id}-shade ${id}-tilt`}>{watts(now.powerW)}</output>
                <div className="sx-bar" aria-hidden="true"><i style={{ width: `${now.share * 100}%` }} /></div>
                <small>{Math.round(now.share * 100)}% of this panel’s best</small>
              </div>
              <label htmlFor={`${id}-shade`}>Shade <b>{shade}%</b></label>
              <input id={`${id}-shade`} type="range" min="0" max="100" step="5" value={shade} aria-valuetext={`${shade} percent of the panel shaded`} onChange={(e) => { setShade(Number(e.target.value)); setNote(''); }} />
              <label htmlFor={`${id}-tilt`}>Panel tilt <b>{tilt}°</b></label>
              <input id={`${id}-tilt`} type="range" min="0" max="60" step="5" value={tilt} aria-valuetext={`${tilt} degrees`} onChange={(e) => { setTilt(Number(e.target.value)); setNote(''); }} />
              <button type="button" className="sx-main" onClick={save} disabled={saved || full}>{saved ? 'Trial saved' : 'Save this trial'}</button>
              {full && <p className="sx-note">You have {MAX_SOLAR_TRIALS} readings, which is the most this lab keeps. Remove one below to save another.</p>}
              <p role="status" className="sx-note">{note || (!result && nextHint(modelTrials, tilt, shade))}</p>
            </>
          )}
        </div>
      </div>

      {guess && modelTrials.length > 0 && (
        <div className="sx-compare">
          <h5>Your trials (model)</h5>
          <ul>
            {modelTrials.slice(-6).map((t) => (
              <li key={t.id}>
                <span>{t.shadingPct}% shade, {t.tiltDeg}° tilt</span>
                <span className="sx-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (t.effectiveW / MODEL_PANEL.powerW) * 100)}%` }} /></span>
                <b>{watts(t.effectiveW)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result && (
        <div className="sx-result">
          <p className="sx-big">{result.shadePct}% shade removed <strong>{result.lostPct}%</strong> of the power.</p>
          <p>You predicted that {guess.said} would be left with one quarter shaded. {result.shadePct === 25 ? `The model left ${100 - result.lostPct}%.` : 'Set the shade to 25% to check it exactly.'}</p>
          <p>The cells in this panel are joined in a line and share one current. One shaded cell slows them all, like a kink in a hose.</p>
          <label htmlFor={`${id}-why`}>What rule will you follow when you place the panel on your car, and why?</label>
          <textarea id={`${id}-why`} className="gh-input" rows={3} maxLength={400} value={lab.decisionExplanation} onChange={(e) => patch({ decisionExplanation: e.target.value })} placeholder="I will keep the panel… because my trials showed…" />
          <div className="sx-real">
            <p><strong>Now check it for real.</strong> Keep the light, distance and tilt the same. Measure with no card, then with a card over a quarter of the panel. Ask your coach before you use a lamp.</p>
            <button type="button" className="sx-main" onClick={onRealTest}>Record a real reading <ArrowRight size={17} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      <details className="sx-more">
        <summary>How this model works</summary>
        <p>The example panel gives {watts(MODEL_PANEL.powerW)} ({MODEL_PANEL.voltageV} V and {MODEL_PANEL.currentMa} mA) when it faces a clear sun that is {lab.sunAltitudeDeg}° above the horizon. It has {MODEL_PANEL.columns} columns of cells joined in series, with no bypass diode. A shaded cell still gets a little light from the sky. The card slides on from the front end. Wheel speed in the picture only shows more or less power: a real motor can stop completely when power is low.</p>
        {guess && <button type="button" className="sx-quiet" onClick={() => patch({ shadePrediction: '' })}><RotateCcw size={15} aria-hidden="true" /> Change my prediction</button>}
      </details>
    </section>
  );
}

function nextHint(rows, tilt, shade) {
  if (shade > 0 && rows.some((t) => t.shadingPct === 0 && t.tiltDeg === tilt)) return 'Same tilt, more shade: a fair test. Save this trial to compare them.';
  if (!rows.length) return 'Start with 0% shade. Save that trial first so you have something to compare.';
  if (!rows.some((t) => t.shadingPct === 0)) return 'Now save one with 0% shade at the same tilt.';
  if (!rows.some((t) => t.shadingPct > 0)) return 'Keep the tilt the same. Move the shade to 25% and save again.';
  return 'The tilt changed too, so you cannot tell which change mattered. Save both trials at the same tilt.';
}
