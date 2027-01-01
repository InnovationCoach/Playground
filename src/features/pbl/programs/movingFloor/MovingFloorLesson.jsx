/**
 * Stage 1 of the moving floor: seven short screens, one action each.
 * The work is saved with the learner's other program tools after every change.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, Play, Undo2, Volume2, VolumeX } from 'lucide-react';
import { MediaEmbed } from '../../MediaEmbed.jsx';
import { Vocab } from '../tools/ToolBits.jsx';
import { EnergyChain, FloorScene } from './EnergyChain.jsx';
import { MethodDemos } from './MethodDemos.jsx';
import { FloorLab } from './FloorLab.jsx';
import { BIG_QUESTION, DONE_WHEN, METHOD_INFO, NEXT_STAGE, QUESTIONS, REASONS, SCENARIO, SCREENS, STARTERS, WORDS } from './content.js';
import { LIMITS } from './assumptions.js';
import { METHODS, cleanSetup, fairTests, matchesTest, show, simulate, stepEnergyJ } from './model.js';
import { STOP_MESSAGE, checkExplanation, getHint, needsAdult } from './coach.js';
import { WORK_ID, allDone, cleanWork, doneMap, readingsText, summary, tableOk } from './work.js';
import '../guidedStage.css';
import './movingFloor.css';

const LEFT = {
  predict: 'choose one method and one reason', see: 'try all three methods', test: 'run one fair test for each method',
  compare: 'fill the table with your own numbers', explain: 'write all three parts', build: 'run 10, 20 and 50 steps'
};
const FROM = { ai: 'AI coach', spark: 'SPARK hint', safety: 'Important' };

function Question({ q, picked, onPick }) {
  const chosen = q.options[picked];
  return (
    <fieldset className="mf-question"><legend>Quick check: {q.prompt}</legend>
      {q.options.map((o, i) => <button key={o.text} type="button" aria-pressed={picked === i} data-right={(picked === i && o.right) || undefined} onClick={() => onPick(i)}>{o.text}</button>)}
      {chosen && <p role="status" data-right={chosen.right || undefined}>{chosen.why}{!chosen.right && ' Try again.'}</p>}
    </fieldset>
  );
}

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
      <div><FloorScene down={running} charge={same && !running ? simulate(setup).volts / 5.1 : 0} />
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

function Save({ work, send, fillNotes, isCoach }) {
  const done = doneMap(work);
  const text = summary(work);
  const filled = useRef(false);
  useEffect(() => { if (!filled.current && text && !isCoach) { filled.current = true; fillNotes?.(text, true); } }, [text, fillNotes, isCoach]);
  return (<>
    <h4>I am done when…</h4>
    <ul className="mf-done">{DONE_WHEN.map((d) => <li key={d.id} data-done={done[d.id] || undefined}><Check size={18} aria-hidden="true" /> {d.text}<span className="gs-sr">{done[d.id] ? ' (done)' : ' (not done yet)'}</span></li>)}</ul>
    {text ? <div className="mf-summary"><h4>My work</h4><p>{text}</p>{!isCoach && <button type="button" className="mf-plain" onClick={() => fillNotes?.(text, false)}>Put this in the form below</button>}</div>
      : <p className="mf-empty">You have no work to save yet. Start with Predict.</p>}
    <div className="mc-stage-stack">{send}</div>
    {allDone(work) && <p className="mf-note" role="status">You finished stage 1. {NEXT_STAGE}</p>}
  </>);
}

function Help({ work, displayName }) {
  const [hints, setHints] = useState([]);
  const [asked, setAsked] = useState('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const level = hints.filter((h) => h.source !== 'safety').length;
  const ask = async () => {
    if (busy) return;
    if (needsAdult(asked, work.screen)) { setHints((h) => [...h, { text: STOP_MESSAGE, source: 'safety' }]); setAsked(''); return; }
    setBusy(true);
    const answer = asked.trim() || (work.screen === 'explain' ? Object.values(work.explain).join(' ') : '');
    const hint = await getHint({ screen: work.screen, level, answer, readings: readingsText(work), displayName });
    if (alive.current) { setHints((h) => [...h, hint]); setBusy(false); setAsked(''); }
  };
  return (
    <details className="mf-help"><summary><CircleHelp size={20} aria-hidden="true" /> I need a hint</summary>
      <div aria-live="polite">{hints.map((h, i) => <p key={i} className={h.source === 'safety' ? 'mf-note is-warn' : 'mf-note'}><span className="mf-tag">{FROM[h.source]}</span> {h.text}</p>)}</div>
      {level < 3 ? <>
        <label htmlFor="mf-ask">What is hard? You can leave this empty.</label>
        <input id="mf-ask" value={asked} maxLength={200} disabled={busy} onChange={(e) => setAsked(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ask(); } }} />
        <button type="button" className="mf-plain" onClick={ask} disabled={busy}>{busy ? 'Thinking…' : ['Give me a question', 'Give me a clue', 'Show me an example'][level]}</button>
      </> : <p>You have all three hints. Still stuck? Ask your coach in the room.</p>}
      <p className="mf-small">Do not write names here. For anything that worries you, talk to an adult you trust.</p>
    </details>
  );
}

export function MovingFloorLesson({
  tools, easyRead = false, isCoach = false, displayName = '', stageCount = 7, videos = [], notices = [], supports = null, send = null, more = null,
  fillNotes = null, speaking = false, onReadAloud = null, onNextStage = null
}) {
  const work = cleanWork(tools?.data?.(WORK_ID));
  const now = useRef(work); now.current = work;
  const past = useRef([]);
  const lastKey = useRef(null);
  const [, redraw] = useState(0);
  const [nudge, setNudge] = useState(false);
  const top = useRef(null), heading = useRef(null);

  const store = (next) => { now.current = next; tools?.save?.(WORK_ID, next); };
  /** `key` groups typing or dragging in one field into one undo step. */
  const set = (patch, key = null) => {
    const before = now.current;
    const next = cleanWork({ ...before, ...(typeof patch === 'function' ? patch(before) : patch) });
    if (!key || key !== lastKey.current) past.current = [...past.current.slice(-19), before];
    lastKey.current = key;
    store(next);
  };
  const undo = () => {
    const before = past.current.pop();
    lastKey.current = null;
    if (before) store({ ...before, screen: now.current.screen });
    redraw((n) => n + 1);
  };
  const at = SCREENS.findIndex((s) => s.id === work.screen);
  const screen = SCREENS[at];
  const done = doneMap(work);
  const go = (id) => {
    past.current = []; lastKey.current = null; setNudge(false);
    if (speaking) onReadAloud?.();
    store({ ...now.current, screen: id });
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); top.current?.scrollIntoView?.({ block: 'start' }); });
  };
  const next = SCREENS[at + 1];
  const forward = () => { if (LEFT[screen.id] && !done[screen.id] && !nudge) setNudge(true); else go(next.id); };
  const finished = DONE_WHEN.filter((d) => done[d.id]).length;
  const aloud = `${screen.title}. ${screen.task} ${at === 0 ? `${BIG_QUESTION} ${SCENARIO}` : ''}`;

  return (
    <section ref={top} className={`mc-cockpit gs mf${easyRead ? ' mc-easy-read' : ''}`} aria-label="Stage 1: the moving floor">
      {notices.map(([role, text]) => <p key={text} role={role} className="gs-notice">{text}</p>)}
      {videos.length > 0 && <details key={at === 0 ? 'watch' : 'watch-again'} id="mc-stage-videos" className="mf-intro" open={at === 0}><summary>Watch first: {videos[0].title}</summary>
        {videos.map((v) => <section key={v.id || v.url} aria-label={`Video: ${v.title}`}>{v.description && <p>{v.description}</p>}<MediaEmbed url={v.url || v.embedUrl} title={v.title} /></section>)}
      </details>}
      <p className="mf-stage">Stage 1 of {stageCount} · about 30 minutes, then the build</p>
      <p className="mf-question-big">{BIG_QUESTION}</p>
      <nav aria-label="Steps in this stage"><ol className="mf-path">
        {SCREENS.map((s, i) => <li key={s.id}><button type="button" aria-current={i === at ? 'step' : undefined} data-done={done[s.id] || undefined} onClick={() => go(s.id)}><span className="mf-dot">{done[s.id] ? <Check size={18} aria-label="Done" /> : i + 1}</span><span className="mf-path-word">{s.label}</span></button></li>)}
      </ol></nav>
      <p className="gs-sr" role="status">{finished} of {DONE_WHEN.length} parts done</p>

      <div className="mf-head"><h3 className="gs-title" ref={heading} tabIndex={-1}>{screen.title}</h3>
        <div className="mf-row">
          {onReadAloud && <button type="button" className="mf-plain" aria-pressed={speaking} onClick={() => onReadAloud(aloud)}>{speaking ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />} {speaking ? 'Stop' : 'Read aloud'}</button>}
          <button type="button" className="mf-plain" onClick={undo} disabled={!past.current.length}><Undo2 size={18} aria-hidden="true" /> Undo</button>
        </div></div>
      <p className="gs-lead">{screen.task}</p>
      <div className="mf-body" key={`body-${screen.id}`}>
        {screen.id === 'predict' && <Predict work={work} set={set} />}
        {screen.id === 'see' && <><MethodDemos seen={work.seen} onSeen={(m) => { if (!now.current.seen.includes(m)) set((w) => ({ seen: [...w.seen, m] })); }} />{done.see && <Question q={QUESTIONS.see} picked={work.answers.see} onPick={(i) => set({ answers: { ...work.answers, see: i } })} />}</>}
        {screen.id === 'test' && <Test work={work} set={set} />}
        {screen.id === 'compare' && <Compare work={work} set={set} />}
        {screen.id === 'explain' && <Explain work={work} set={set} displayName={displayName} />}
        {screen.id === 'build' && <FloorLab work={work} set={set} />}
        {screen.id === 'save' && <Save work={work} send={send} fillNotes={fillNotes} isCoach={isCoach} />}
      </div>

      {screen.id !== 'save' && <Help key={`help-${screen.id}`} work={work} displayName={displayName} />}
      <Vocab terms={WORDS} />
      {nudge && !done[screen.id] && <p className="mf-note is-warn" role="status">Before you go: {LEFT[screen.id]}. You can also come back later.</p>}
      <div className="gs-nav">
        {at > 0 ? <button type="button" className="gs-back" onClick={() => go(SCREENS[at - 1].id)}><ArrowLeft size={18} aria-hidden="true" /> Back</button> : <span />}
        {next ? <button type="button" className="gs-next" onClick={forward}>{nudge && !done[screen.id] ? 'Go on anyway' : 'Next'} <ArrowRight size={18} aria-hidden="true" /></button>
          : onNextStage && <button type="button" className="gs-next" onClick={onNextStage}>Go to stage 2 <ArrowRight size={18} aria-hidden="true" /></button>}
      </div>
      {supports && <details className="gs-more"><summary>Reading and focus tools</summary>{supports}</details>}
      {more && <details className="gs-more"><summary>More for this stage</summary><div className="mc-stage-stack">{more}</div></details>}
    </section>
  );
}
