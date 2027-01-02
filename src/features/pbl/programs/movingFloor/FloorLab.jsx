/** The hands-on lab: practise in the simulator, then build it for real. One instruction at a time. */
import { useEffect, useRef, useState } from 'react';
import { Check, Footprints, ShieldAlert, Wrench } from 'lucide-react';
import { FloorScene } from './EnergyChain.jsx';
import { LAB_STEPS, PARTS, SAFETY } from './content.js';
import { CLAMP_V } from './assumptions.js';
import { LAB_RUNS, show } from './model.js';
import { labReading, realReading } from './work.js';

/** Which parts are on the bench after each step. */
const ADDS = { frame: ['step', 'panel'], spring: ['spring'], motor: ['gear', 'motor'], rectifier: ['rectifier'], capacitor: ['capacitor'], led: ['led'] };
/** The LED is unplugged for the runs, so it cannot use the energy we are measuring. */
const NO_LED = Object.values(ADDS).flat().filter((id) => id !== 'led');
const NO_LED_LABEL = 'A foot presses the floor panel. The gear and motor fill the capacitor. The LED is unplugged.';

function StepRuns({ work, onRun }) {
  const [run, setRun] = useState(null); // { steps, at }
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  const start = (steps) => {
    clearInterval(timer.current);
    let at = 0;
    setRun({ steps, at });
    timer.current = setInterval(() => {
      at += steps / 10;
      setRun({ steps, at });
      if (at >= steps) { clearInterval(timer.current); onRun(steps); }
    }, 180);
  };
  const walking = run && run.at < run.steps;
  const volts = run ? labReading(work, Math.max(1, run.at)).volts * (run.at ? 1 : 0) : 0;
  return (
    <div className="mf-runs">
      <FloorScene down={Boolean(walking) && Math.round((run.at / run.steps) * 10) % 2 === 1} charge={volts / CLAMP_V} built={NO_LED} label={NO_LED_LABEL} />
      <div className="mf-row">{LAB_RUNS.map((n) => <button key={n} type="button" className="mf-plain" disabled={Boolean(walking)} onClick={() => start(n)}><Footprints size={18} aria-hidden="true" /> {n} steps{work.lab.simRuns.includes(n) && <Check size={18} aria-label="done" />}</button>)}</div>
      <p role="status">{walking ? `${Math.round(run.at)} of ${run.steps} steps` : run ? <>After {run.steps} steps: <b>{show(volts)} V</b> <span className="mf-tag">simulated</span></> : 'Choose a run. The capacitor starts at 0 V each time.'}</p>
    </div>
  );
}

function Results({ work, real, onReal }) {
  return (
    <div className="mf-table-wrap"><table className="mf-table">
      <caption>Voltage on the capacitor after each run</caption>
      <thead><tr><th scope="col">Steps</th><th scope="col">Practice floor <span className="mf-tag">simulated</span></th>{real && <th scope="col">Real floor <span className="mf-tag is-measured">measured</span></th>}</tr></thead>
      <tbody>{LAB_RUNS.map((n) => {
        const check = realReading(work, n);
        return <tr key={n}><th scope="row">{n}</th><td>{work.lab.simRuns.includes(n) ? `${show(labReading(work, n).volts)} V` : 'not run yet'}</td>
          {real && <td><label><span className="gs-sr">Measured volts after {n} steps</span><input inputMode="decimal" value={work.lab.real[n]} onChange={(e) => onReal(n, e.target.value)} aria-invalid={work.lab.real[n] !== '' && !check.ok} aria-describedby={`mf-real-${n}`} /> V</label>
            <small id={`mf-real-${n}`} role={check.state === 'stop' ? 'alert' : undefined} data-state={check.state}>{check.ok ? `Stores ${show(check.storedJ * 1000)} mJ (calculated)` : work.lab.real[n] === '' ? '' : check.message}</small></td>}</tr>;
      })}</tbody>
    </table></div>
  );
}

export function FloorLab({ work, set }) {
  const { lab } = work;
  const real = lab.mode === 'real';
  const done = real ? lab.realDone : lab.simDone;
  const [at, setAt] = useState(() => Math.max(0, LAB_STEPS.findIndex((s) => !done.includes(s.id))));
  const [stuck, setStuck] = useState(false);
  const [safe, setSafe] = useState(false);
  const step = LAB_STEPS[at];
  const change = (patch, key) => set({ lab: { ...lab, ...patch } }, key);
  const go = (n) => { setAt(n); setStuck(false); };
  const mode = (m) => { change({ mode: m }); const list = m === 'real' ? lab.realDone : lab.simDone; go(Math.max(0, LAB_STEPS.findIndex((s) => !list.includes(s.id)))); };
  const simOver = LAB_RUNS.every((n) => lab.simRuns.includes(n));
  const runsNeeded = !real && step.id === 'steps' && !simOver;
  const readingsNeeded = real && step.id === 'record' && !LAB_RUNS.every((n) => realReading(work, n).ok);
  const pass = () => {
    const key = real ? 'realDone' : 'simDone';
    change({ [key]: [...new Set([...lab[key], step.id])] });
    if (at < LAB_STEPS.length - 1) go(at + 1);
  };
  const built = step.id === 'steps' ? NO_LED : LAB_STEPS.slice(0, at + 1).flatMap((s) => ADDS[s.id] || []);

  return (<>
    <div className="mf-tabs" role="group" aria-label="Practice or real build">
      <button type="button" aria-pressed={!real} onClick={() => mode('sim')}>1. Practise on screen</button>
      <button type="button" aria-pressed={real} disabled={!simOver} onClick={() => mode('real')}>2. Build it for real</button>
    </div>
    {!simOver && <p className="mf-small">Finish the practice first. Then the real build opens.</p>}
    {real && <section className="mf-safe" aria-label="Safety">
      <h4><ShieldAlert size={20} aria-hidden="true" /> Before you build</h4>
      <ul>{SAFETY.map((s) => <li key={s}>{s}</li>)}</ul>
      <p><strong>Something hot, smoking or sparking?</strong> Stop. Do not touch it. Call your coach.</p>
      <details><summary>What you need</summary><ul>{PARTS.map((p) => <li key={p}>{p}</li>)}</ul></details>
      <label className="mf-check"><input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} /> My coach is with me, and I read the safety rules.</label>
    </section>}
    {(!real || safe) && <section className="mf-lab" aria-label={`Step ${at + 1} of ${LAB_STEPS.length}`}>
      <div className="gs-dots" role="group" aria-label="Build steps">
        {LAB_STEPS.map((s, i) => <button key={s.id} type="button" aria-pressed={i === at} aria-label={`Step ${i + 1}: ${s.title}${done.includes(s.id) ? ', done' : ''}`} onClick={() => go(i)}>{done.includes(s.id) ? <Check size={18} aria-hidden="true" /> : i + 1}</button>)}
      </div>
      <h4>Step {at + 1}: {step.title}</h4>
      <p className="mf-do">{step.do}</p>
      {!real && step.id === 'steps' ? <StepRuns work={work} onRun={(n) => set((w) => ({ lab: { ...w.lab, simRuns: [...new Set([...w.lab.simRuns, n])] } }))} />
        : step.id === 'record' ? <Results work={work} real={real} onReal={(n, v) => change({ real: { ...lab.real, [n]: v } }, `real${n}`)} />
          : <FloorScene active={step.part} built={built} label={`Picture of step ${at + 1}: ${step.title}`} />}
      <dl className="mf-see"><div><dt>What you should see</dt><dd>{step.see}</dd></div>
        {stuck && <div data-fix><dt>If it does not work</dt><dd>{step.fix}</dd></div>}</dl>
      <div className="mf-row">
        <button type="button" className="mf-big" onClick={pass} disabled={runsNeeded || readingsNeeded}><Check size={20} aria-hidden="true" /> {at === LAB_STEPS.length - 1 ? 'My results are ready' : 'It works'}</button>
        {!stuck && <button type="button" className="mf-plain" onClick={() => setStuck(true)}><Wrench size={18} aria-hidden="true" /> It does not work</button>}
      </div>
      {runsNeeded && <p className="mf-small">Run 10, 20 and 50 steps to go on.</p>}
      {readingsNeeded && <p className="mf-small">Write all three voltages to go on.</p>}
    </section>}
    {simOver && !real && <p className="mf-note" role="status">Practice finished. No parts today? You can go on with your simulated results. They are marked as simulated.</p>}
  </>);
}
