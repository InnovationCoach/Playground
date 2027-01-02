/** Stage 1 of the moving floor: seven short screens, one action each. */
import { useEffect, useRef, useState } from 'react';
import { Check, CircleHelp, Play } from 'lucide-react';
import { FROM, Question, SaveWork, StageShell } from './StageShell.jsx';
import { EnergyChain, FloorScene } from './EnergyChain.jsx';
import { MethodDemos, PiezoModel, ThermalModel } from './MethodDemos.jsx';
import { FloorLab } from './FloorLab.jsx';
import { BIG_QUESTION, DONE_WHEN, HINTS, METHOD_INFO, NEXT_STAGE, QUESTIONS, REASONS, SCENARIO, SCREENS, STARTERS, WORDS } from './content.js';
import { LIMITS } from './assumptions.js';
import { METHODS, cleanSetup, fairTests, matchesTest, show, simulate, stepEnergyJ } from './model.js';
import { STOP_MESSAGE, checkExplanation, needsAdult } from './coach.js';
import { WORK_ID, allDone, cleanWork, doneMap, readingsText, summary, tableOk } from './work.js';

const LEFT = {
  predict: 'choose one method and one reason', see: 'try all three methods', test: 'run one fair test for each method',
  compare: 'fill the table with your own numbers', explain: 'write all three parts', build: 'run 10, 20 and 50 steps'
};
function Predict({ work, set }) {
  const { method, reason } = work.predict;
  return (<>
    <p className="mf-scenario">{SCENARIO}</p>
    <EnergyChain active="panel" />
    <div className="mf-cards" role="group" aria-label="Choose one method">
      {METHODS.map((m) => <button key={m} type="button" aria-pressed={method === m} onClick={() => set({ predict: { ...work.predict, method: m } })}><b>{METHOD_INFO[m].name}</b>{METHOD_INFO[m].line}</button>)}
    </div>
    {method && <div className="mf-question" role="group" aria-label="Why do you think so?"><p className="mf-legend">Why do you think so?</p>
      {REASONS.map((r) => <button key={r.id} type="button" aria-pressed={reason === r.id} onClick={() => set({ predict: { ...work.predict, reason: r.id } })}>{r.text}</button>)}
    </div>}
    {method && reason && <p className="mf-note" role="status">Good. Keep your guess. Now find out if it is right.</p>}
  </>);
}

function ResultCard({ test, title }) {
  const r = simulate(test);
  return (
    <div className="mf-result">{title && <h4>{title}</h4>}
      <dl>
        <div><dt>Energy in <span className="mf-tag">calculated</span></dt><dd>{show(r.inJ)} J</dd></div>
        <div><dt>Energy stored <span className="mf-tag">simulated</span></dt><dd>{show(r.storedJ * 1000)} mJ</dd></div>
        <div><dt>Efficiency <span className="mf-tag">simulated</span></dt><dd>{show(r.efficiencyPct)}%</dd></div>
        <div><dt>What could it light?</dt><dd>{r.ledSeconds > 0.05 ? `A small red LED for about ${show(Math.round(r.ledSeconds * 10) / 10)} s` : 'Nothing yet'}</dd></div>
      </dl>
    </div>
  );
}

function Test({ work, set }) {
  const { setup, tests } = work;
  const [running, setRunning] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (patch, key) => set({ setup: cleanSetup({ ...setup, ...patch }) }, key);
  const last = tests[tests.length - 1];
  const same = last && ['method', 'massKg', 'travelMm', 'steps'].every((k) => last[k] === setup[k]);
  const run = () => { setRunning(true); timer.current = setTimeout(() => { setRunning(false); set((w) => ({ tests: [...w.tests, w.setup].slice(-12) })); }, 900); };
  const slider = (key, label, unit, step = 1) => <label className="mf-range">{label}: <b>{setup[key]} {unit}</b><input type="range" min={LIMITS[key].min} max={LIMITS[key].max} step={step} value={setup[key]} disabled={running} onChange={(e) => change({ [key]: Number(e.target.value) }, key)} /></label>;
  const covered = METHODS.filter((m) => tests.some((t) => t.method === m));
  const fair = fairTests(tests);
  return (<>
    <div className="mf-tabs" role="group" aria-label="Method">{METHODS.map((m) => <button key={m} type="button" disabled={running} aria-pressed={setup.method === m} onClick={() => change({ method: m })}>{METHOD_INFO[m].name}{covered.includes(m) && <span> ✓<span className="gs-sr"> tested</span></span>}</button>)}</div>
    <div className="mf-work">
      <div>{slider('massKg', 'Body mass', 'kg')}{slider('travelMm', 'Panel moves down', 'mm', 0.5)}{slider('steps', 'Steps', 'steps')}
        <button type="button" className="mf-big" onClick={run} disabled={running}><Play size={20} aria-hidden="true" /> {running ? 'Testing…' : 'Run test'}</button></div>
      <div>{setup.method === 'piezo' ? <PiezoModel bend={running ? 90 : 0} /> : setup.method === 'thermal' ? <ThermalModel hot={30} cold={30} /> : <FloorScene down={running} charge={same && !running ? simulate(setup).volts / 5.1 : 0} />}
        <div aria-live="polite">{running ? <p>Walking on the floor…</p> : same ? <ResultCard test={last} /> : <p className="mf-empty">{last ? 'You changed the floor. Run the test again.' : 'Your results show here after you run a test.'}</p>}</div></div>
    </div>
    <p className="mf-sum">One step gives at most: {setup.massKg} × 9.81 × {setup.travelMm / 1000} m = <b>{show(stepEnergyJ(setup.massKg, setup.travelMm))} J</b> <span className="mf-tag">calculated</span></p>
    <details className="gs-more"><summary>Is this a real floor?</summary><p>No. This is a simple model. The losses are our best guess. Your real build will give different numbers.</p></details>
    {covered.length === METHODS.length && !fair && <p className="mf-note is-warn" role="status">Your tests used different settings. For a fair test, keep mass, travel and steps the same for all three.</p>}
    {fair && <p className="mf-note" role="status">Fair test done. You changed only the method.</p>}
    {fair && <Question q={QUESTIONS.test} picked={work.answers.test} onPick={(i) => set({ answers: { ...work.answers, test: i } })} />}
  </>);
}

const CELL = { wrong: 'Look at your test again.', 'no-test': 'Test this method first.' };
function Compare({ work, set }) {
  const { tests, table } = work;
  const ok = tableOk(work);
  const cell = (m, f) => {
    const state = matchesTest(tests, m, f, table[m][f]);
    return <td><label><span className="gs-sr">{METHOD_INFO[m].name}, {f === 'in' ? 'energy in, joules' : 'energy stored, millijoules'}</span>
      <input inputMode="decimal" value={table[m][f]} data-ok={state === 'ok' || undefined} aria-invalid={state === 'wrong'} onChange={(e) => set({ table: { ...table, [m]: { ...table[m], [f]: e.target.value } } }, `${m}${f}`)} /></label>
      {state === 'ok' ? <Check size={18} aria-label="matches your test" /> : CELL[state] && table[m][f] !== '' && <small data-state="wrong">{CELL[state]}</small>}</td>;
  };
  if (!tests.length) return <p className="mf-empty">You have no tests yet. Go back to Test and run one for each method.</p>;
  const latest = METHODS.map((m) => [...tests].reverse().find((t) => t.method === m)).filter(Boolean);
  const best = Math.max(...latest.map((t) => simulate(t).storedJ), 1e-9);
  return (<>
    <div className="mf-results">{latest.map((t) => <ResultCard key={t.method} test={t} title={`${METHOD_INFO[t.method].name} · ${t.steps} steps`} />)}</div>
    <div className="mf-table-wrap"><table className="mf-table"><caption>My results table</caption>
      <thead><tr><th scope="col">Method</th><th scope="col">Energy in (J)</th><th scope="col">Energy stored (mJ)</th></tr></thead>
      <tbody>{METHODS.map((m) => <tr key={m}><th scope="row">{METHOD_INFO[m].name}</th>{cell(m, 'in')}{cell(m, 'out')}</tr>)}</tbody></table></div>
    {ok && <>
      <figure className="mf-bars"><figcaption>Energy stored <span className="mf-tag">simulated</span></figcaption>
        {latest.map((t) => { const s = simulate(t).storedJ; return <div key={t.method}><span>{METHOD_INFO[t.method].name}</span><span className="mf-bar"><i style={{ width: `${(s / best) * 100}%` }} /></span><b>{show(s * 1000)} mJ</b></div>; })}
      </figure>
      <Question q={QUESTIONS.compare} picked={work.answers.compare} onPick={(i) => set({ answers: { ...work.answers, compare: i } })} />
    </>}
  </>);
}

function Explain({ work, set, displayName }) {
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const write = (k, v) => { setFeedback(null); set({ explain: { ...work.explain, [k]: v } }, k); };
  const check = async () => {
    const all = Object.values(work.explain).join(' ');
    if (!all.trim()) { setFeedback({ message: 'Write something first. One short sentence is a good start.' }); return; }
    if (needsAdult(all, 'explain')) { setFeedback({ message: STOP_MESSAGE, source: 'safety' }); return; }
    setBusy(true);
    const result = await checkExplanation({ answer: work.explain, readings: readingsText(work), starters: STARTERS, displayName });
    if (alive.current) { setFeedback(result); setBusy(false); }
  };
  return (<>
    {work.tests.length > 0 && <details className="gs-more"><summary>Look at my results</summary><div className="mf-results">{METHODS.map((m) => [...work.tests].reverse().find((t) => t.method === m)).filter(Boolean).map((t) => <ResultCard key={t.method} test={t} title={METHOD_INFO[t.method].name} />)}</div></details>}
    {Object.entries(STARTERS).map(([k, s]) => <div key={k} className="mf-write">
      <label htmlFor={`mf-${k}`}>{s.label}</label>
      {!work.explain[k] && <button type="button" className="mf-plain" onClick={() => { write(k, s.start); document.getElementById(`mf-${k}`)?.focus(); }}>Start with: “{s.start.trim()} …”</button>}
      <textarea id={`mf-${k}`} rows={2} maxLength={500} value={work.explain[k]} disabled={busy} onChange={(e) => write(k, e.target.value)} />
    </div>)}
    <button type="button" className="mf-plain" onClick={check} disabled={busy}><CircleHelp size={18} aria-hidden="true" /> {busy ? 'Reading your work…' : 'Check my explanation'}</button>
    <div aria-live="polite">{feedback && (feedback.message ? <p className="mf-note is-warn">{feedback.message}</p> : <div className="mf-feedback">
      <span className="mf-tag">{FROM[feedback.source] || 'SPARK check'}</span>
      <p><strong>Good:</strong> {feedback.strength}</p><p><strong>Next step:</strong> {feedback.next}</p>
      <p><strong>Ready to move on?</strong> {feedback.ready ? 'Yes' : 'Not yet'}</p><p className="mf-small">This is advice. Your teacher gives the badge.</p>
    </div>)}</div>
  </>);
}

const STAGE = {
  no: 1, time: 'about 30 minutes, then the build', question: BIG_QUESTION, screens: SCREENS, doneWhen: DONE_WHEN, left: LEFT, next: NEXT_STAGE, hints: HINTS, words: WORDS,
  strict: ['build'], intro: `${BIG_QUESTION} ${SCENARIO}`
};

export function MovingFloorLesson({ tools, displayName = '', fillNotes = null, send = null, isCoach = false, ...page }) {
  return (
    <StageShell stage={STAGE} saved={tools?.data?.(WORK_ID)} clean={cleanWork} done={doneMap} onSave={(w) => tools?.save?.(WORK_ID, { ...w, stagesDone: allDone(w) ? ['explore'] : [] })}
      displayName={displayName} readings={readingsText} answerFor={(w) => (w.screen === 'explain' ? Object.values(w.explain).join(' ') : '')} {...page}>
      {({ work, set, done }) => <>
        {work.screen === 'predict' && <Predict work={work} set={set} />}
        {work.screen === 'see' && <><MethodDemos seen={work.seen} onSeen={(m) => set((w) => (w.seen.includes(m) ? null : { seen: [...w.seen, m] }))} />{done.see && <Question q={QUESTIONS.see} picked={work.answers.see} onPick={(i) => set({ answers: { ...work.answers, see: i } })} />}</>}
        {work.screen === 'test' && <Test work={work} set={set} />}
        {work.screen === 'compare' && <Compare work={work} set={set} />}
        {work.screen === 'explain' && <Explain work={work} set={set} displayName={displayName} />}
        {work.screen === 'build' && <FloorLab work={work} set={set} />}
        {work.screen === 'save' && <SaveWork stage={STAGE} done={done} text={summary(work)} send={send} fillNotes={fillNotes} isCoach={isCoach} />}
      </>}
    </StageShell>
  );
}
