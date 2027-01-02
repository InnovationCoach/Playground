/** Stages 2 to 7 of the moving floor: one project for the new campus. Every screen uses the learner's own earlier results. */
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Footprints, Minus, Play, Plus, ShieldAlert, Square, Wrench } from 'lucide-react';
import { FloorScene } from './EnergyChain.jsx';
import { Model } from './Model.jsx';
import { Question, SaveWork, StageShell } from './StageShell.jsx';
import { SAFETY, METHOD_INFO } from './content.js';
import { ASK, CAMPUS_HINTS, CAMPUS_STAGES, CAMPUS_WORDS, CHANGES, CODE_LINES, DEMO, GUESSES, IDEAS, JOBS, PANEL_QUESTIONS, PARTS_LIST, PART_QUESTIONS, PYTHON, ROLES, SAFE_CHECKS, SCORE, STORY, TIMES, WHO } from './campusContent.js';
import { DESIGN_KG, LIMITS, TEST_STEPS } from './assumptions.js';
import { METHODS, show, simulate, stepEnergyJ } from './model.js';
import { WORK_ID, cleanWork } from './work.js';
import {
  CAMPUS_ID, COUNT_MINUTES, average, campusDone, campusSummary, carriedIn, chosenIdea, cleanCampus, codeRight, countOf, countOk, improvement, isSafe, jobSteps, placeTotals, practised, problemStart,
  readingFor, realCount, ruleResults, scoreOf, simReadings, specCheck, stagesDone, stepsFor, storyFacts, workingPrototype
} from './campusWork.js';

const many = (n) => (n >= 10000 ? Number(n.toPrecision(2)) : Math.round(n)).toLocaleString('en-US'); // big estimates are not exact
const Note = ({ warn, children }) => <p className={`mf-note${warn ? ' is-warn' : ''}`} role="status">{children}</p>;
const Choice = ({ label, options, value, onPick }) => <div className="mf-question" role="group" aria-label={label}><p className="mf-legend">{label}</p><div className="mf-tabs">{options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>{o.text}</button>)}</div></div>;
function Write({ id, label, value, start, onChange, rows = 2, max = 300 }) {
  return <div className="mf-write"><label htmlFor={`mf-${id}`}>{label}</label>
    {start && !value && <button type="button" className="mf-plain" onClick={() => { onChange(start); document.getElementById(`mf-${id}`)?.focus(); }}>Start with: “{start.trim()} …”</button>}
    <textarea id={`mf-${id}`} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}
const NumberBox = ({ label, unit, value, onChange, message, state }) => <label className="mf-number"><span>{label}</span><span><input inputMode="decimal" value={value} aria-invalid={Boolean(message)} onChange={(e) => onChange(e.target.value)} /> {unit}</span>{message && <small role={state === 'stop' ? 'alert' : 'status'}>{message}</small>}</label>;

/** What this stage needs from the earlier ones. A missing piece has a button that goes there. */
function FromBefore({ facts, onStage }) {
  return <section className="mf-before" aria-label="From your earlier work"><h4>From your earlier work</h4><dl>{facts.map((f) => <div key={f.id}><dt>{f.label}</dt>
    <dd>{f.value || (onStage ? <button type="button" className="mf-plain" onClick={() => onStage(f.from)}>Not ready yet. Go to stage {f.from}</button> : `Not ready yet. Do this in stage ${f.from}.`)}</dd></div>)}</dl></section>;
}

/* ---------------- Stage 2 */
function People({ work, set }) {
  const put = (i, patch, key) => set((w) => ({ people: w.people.map((p, n) => (n === i ? { ...p, ...patch } : p)) }), key);
  return (<>
    <div className="mf-ask"><h4>Good questions to ask</h4><ul>{ASK.map((q) => <li key={q}>{q}</li>)}</ul></div>
    {work.people.map((p, i) => <section key={i} className="mf-person" aria-label={`Person ${i + 1}`}><h4>Person {i + 1}</h4>
      <label className="mf-select">Who is this person? <select value={p.who || ''} onChange={(e) => put(i, { who: e.target.value || null })}><option value="">Choose</option>{WHO.map((x) => <option key={x}>{x}</option>)}</select></label>
      <Write id={`need-${i}`} label="What do they need or worry about?" value={p.need} max={240} onChange={(v) => put(i, { need: v }, `need${i}`)} /></section>)}
    <p className="mf-small">Ask first if it is OK to write. Do not write names.</p>
  </>);
}

function Tapper({ work, set }) {
  const [where, setWhere] = useState(0);
  const [when, setWhen] = useState(TIMES[0].id);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const [n, setN] = useState(0);
  const count = useRef(0); count.current = n;
  useEffect(() => {
    if (!end) return undefined;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s);
      if (!s) { clearInterval(t); setEnd(0); set((w) => ({ places: w.places.map((p, i) => (i === where ? { ...p, counts: { ...p.counts, [when]: String(count.current) } } : p)) })); }
    }, 250);
    return () => clearInterval(t);
  }, [end]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = end > 0;
  return <details className="gs-more"><summary>Count with a tap counter</summary><div className="mf-tapper">
    <label className="mf-select">Place <select disabled={on} value={where} onChange={(e) => setWhere(Number(e.target.value))}>{work.places.map((p, i) => <option key={p.id} value={i}>{p.name || `Place ${i + 1}`}</option>)}</select></label>
    <label className="mf-select">Time <select disabled={on} value={when} onChange={(e) => setWhen(e.target.value)}>{TIMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
    {on ? <><button type="button" className="mf-big mf-tap" onClick={() => setN((x) => x + 1)}><Plus size={22} aria-hidden="true" /> One person: {n}</button>
      <div className="mf-row"><b role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left</b><button type="button" className="mf-plain" onClick={() => setN((x) => Math.max(0, x - 1))}><Minus size={18} aria-hidden="true" /> Take one away</button><button type="button" className="mf-plain" onClick={() => { setEnd(0); setN(0); }}><Square size={16} aria-hidden="true" /> Stop, do not save</button></div></>
      : <button type="button" className="mf-big" onClick={() => { setN(0); setLeft(COUNT_MINUTES * 60); setEnd(Date.now() + COUNT_MINUTES * 60000); }}><Play size={20} aria-hidden="true" /> Start {COUNT_MINUTES} minutes</button>}
    <p className="mf-small">When the time is up, your count goes into the table.</p></div></details>;
}

function Count({ work, set }) {
  const put = (i, patch, key) => set((w) => ({ places: w.places.map((p, n) => (n === i ? { ...p, ...patch } : p)) }), key);
  const campus = (k) => (v) => set((w) => ({ campus: { ...w.campus, [k]: v } }), k);
  const ready = placeTotals(work).filter((p) => p.times >= 2).length;
  return (<>
    <p>Stand in a safe spot, out of the way. Draw a line in your mind. Count each person who crosses it.</p>
    <Tapper work={work} set={set} />
    <div className="mf-table-wrap"><table className="mf-table mf-counts"><caption>People in {COUNT_MINUTES} minutes <span className="mf-tag is-measured">measured by you</span></caption>
      <thead><tr><th scope="col">Place (you can change the name)</th>{TIMES.map((t) => <th key={t.id} scope="col">{t.label}</th>)}</tr></thead>
      <tbody>{work.places.map((p, i) => <tr key={p.id}><th scope="row"><label><span className="gs-sr">Name of place {i + 1}</span><input className="mf-place" maxLength={30} value={p.name} onChange={(e) => put(i, { name: e.target.value }, `name${i}`)} /></label></th>
        {TIMES.map((t) => { const v = p.counts[t.id], bad = v !== '' && countOf(v) === null; return <td key={t.id}><label><span className="gs-sr">{p.name}, {t.label}</span><input inputMode="numeric" value={v} aria-invalid={bad} onChange={(e) => put(i, { counts: { ...p.counts, [t.id]: e.target.value.trim() } }, `c${i}${t.id}`)} /></label>{bad && <small data-state="wrong">Use a whole number.</small>}</td>; })}</tr>)}</tbody></table></div>
    {ready >= 3 ? <Note>You counted at {ready} places. Now look at the map.</Note> : <p role="status">{ready} of 3 places have two counts or more.</p>}
    <section className="mf-fields" aria-label="From this campus to the new one"><h4>From this campus to the new one</h4>
      <NumberBox label="Students here now" unit="students" value={work.campus.now} onChange={campus('now')} /><NumberBox label="Students planned for the new campus" unit="students" value={work.campus.next} onChange={campus('next')} />
      <NumberBox label="Busy minutes in one school day" unit="minutes" value={work.campus.busy} onChange={campus('busy')} /><p className="mf-small">Ask your coach for these numbers. If you leave the students empty, we use today’s size.</p></section>
  </>);
}

function Place({ work, set }) {
  const totals = placeTotals(work), most = Math.max(...totals.map((p) => p.perMin), 0), at = totals.findIndex((p) => p.id === work.place), place = totals[at];
  const label = `A small model of the campus. Taller columns mean more footsteps. ${totals.map((p, i) => `${i + 1}: ${p.name}, ${show(p.perMin)} people each minute`).join('. ')}`;
  const no = place && SAFE_CHECKS.find((c) => work.safe[place.id][c.id] === false);
  if (!most) return <p className="mf-empty">You have no counts yet. Go back to Count and write your numbers.</p>;
  return (<>
    <Model kind="campus" label={label} levels={totals.map((p) => p.perMin / most)} chosen={at} fallback={null} />
    <div className="mf-places" role="group" aria-label="Choose a place">{totals.map((p, i) => <button key={p.id} type="button" aria-pressed={p.id === work.place} onClick={() => set({ place: p.id })}><b>{i + 1}. {p.name}</b>
      <span className="mf-bar"><i style={{ width: `${(p.perMin / most) * 100}%` }} /></span><span>{p.times ? `${show(p.perMin)} people a minute` : 'not counted'}</span></button>)}</div>
    {place && <><p>At the new campus: about <b>{many(place.perDay)} steps a day</b> <span className="mf-tag">estimate</span></p>
      <details className="gs-more"><summary>How did we get this number?</summary><p>{show(place.perMin)} people a minute × {work.campus.busy || 0} busy minutes{place.grow !== 1 && ` × ${show(place.grow)} (the new campus is a different size)`}. We say one person makes one step on our floor.</p></details>
      <section className="mf-safe" aria-label="Is it safe?"><h4><ShieldAlert size={20} aria-hidden="true" /> Is {place.name} safe?</h4>
        {SAFE_CHECKS.map((c) => <div key={c.id} className="mf-yesno" role="group" aria-label={c.text}><span>{c.text}</span>{[true, false].map((v) => <button key={String(v)} type="button" className="mf-plain" aria-pressed={work.safe[place.id][c.id] === v} onClick={() => set((w) => ({ safe: { ...w.safe, [place.id]: { ...w.safe[place.id], [c.id]: v } } }))}>{v ? 'Yes' : 'No'}</button>)}</div>)}</section>
      {no && <Note warn>{no.no}</Note>}
      {isSafe(work, place.id) && <Write id="why" label="Why is this the best place? Use a number and a need." start="We chose this place because " value={work.placeWhy} onChange={(v) => set({ placeWhy: v }, 'why')} />}</>}
  </>);
}

/* ---------------- Stage 3 */
function Power({ work, set }) {
  const place = placeTotals(work).find((p) => p.id === work.place), perStep = jobSteps('flash').perStepJ;
  const job = work.job && jobSteps(work.job);
  return (<>
    <p>One step from a {DESIGN_KG} kg person gives at most <b>{show(stepEnergyJ(DESIGN_KG, LIMITS.travelMm.max))} J</b> <span className="mf-tag">calculated</span>. Our floor keeps about <b>{show(perStep * 1000)} mJ</b> of it <span className="mf-tag">simulated</span>.</p>
    <div className="mf-cards is-four" role="group" aria-label="Choose a job">{JOBS.map((j) => <button key={j.id} type="button" aria-pressed={work.job === j.id} onClick={() => set({ job: j.id })}><b>{j.name}</b>{j.detail}</button>)}</div>
    {job && <div className="mf-result"><dl>
      <div><dt>Energy this job needs <span className="mf-tag">estimate</span></dt><dd>{job.needJ >= 1 ? `${many(job.needJ)} J` : `${show(job.needJ * 1000)} mJ`}</dd></div>
      <div><dt>Steps needed <span className="mf-tag">simulated</span></dt><dd>{many(job.steps)}</dd></div>
      {place?.perDay > 0 && <div><dt>Time at {place.name} <span className="mf-tag">estimate</span></dt><dd>{job.steps <= place.perDay ? `${many(place.perDay / job.steps)} times a day` : `about ${many(job.steps / place.perDay / 365)} years`}</dd></div>}</dl></div>}
    {job && (job.possible ? <Note>Yes, footsteps can do this job. Small and honest is good engineering.</Note> : <Note warn>This needs far too many steps for one tile. Choose a smaller job for your floor.</Note>)}
    <p className="mf-small">The steps include the first energy the capacitor needs before an LED can light.</p>
  </>);
}
function Spec({ work, set }) {
  const put = (k) => (v) => set((w) => ({ spec: { ...w.spec, [k]: v } }), k), c = specCheck(work);
  return (<>
    <Write id="problem" label="The problem: who needs what, and why?" start={problemStart(work)} value={work.spec.problem} onChange={put('problem')} />
    <section className="mf-fields" aria-label="Design rules"><h4>Our design rules</h4>
      <NumberBox label="The panel moves no more than" unit="mm" value={work.spec.travel} onChange={put('travel')} message={c.travelMsg} />
      <NumberBox label="It holds a person of" unit="kg" value={work.spec.kg} onChange={put('kg')} message={c.kgMsg} />
      <NumberBox label="The LED lights within" unit="steps" value={work.spec.steps} onChange={put('steps')} message={c.stepsMsg} />
      <p className="mf-fixed"><Check size={18} aria-hidden="true" /> The voltage always stays below 12 V.</p><p className="mf-fixed"><Check size={18} aria-hidden="true" /> People can go around the floor.</p></section>
    {!work.job && <Note warn>Choose a job on the Energy screen first. Then you will know how many steps to allow.</Note>}
    {c.need && !c.stepsMsg && <p className="mf-small">Your job needs about {c.need} steps (simulated). Real floors are often weaker, so allow more.</p>}
  </>);
}

/* ---------------- Stage 4 */
const IdeaModel = ({ idea, down }) => <Model kind="idea" idea={idea} down={down} label={`${IDEAS[idea].name}. ${IDEAS[idea].line}`} fallback={<p className="mf-empty">{IDEAS[idea].line}</p>} />;
function Ideas({ work, set }) {
  const [idea, setIdea] = useState('gear');
  const [down, setDown] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const step = () => { clearTimeout(timer.current); setDown(true); timer.current = setTimeout(() => setDown(false), 700); set((w) => (w.tried.includes(idea) ? null : { tried: [...w.tried, idea] })); };
  return (<>
    <div className="mf-tabs" role="group" aria-label="Idea">{Object.entries(IDEAS).map(([id, x]) => <button key={id} type="button" aria-pressed={idea === id} onClick={() => { clearTimeout(timer.current); setDown(false); setIdea(id); }}>{x.name}{work.tried.includes(id) && <span> ✓<span className="gs-sr"> tried</span></span>}</button>)}</div>
    <div className="mf-lab"><IdeaModel key={idea} idea={idea} down={down} /></div>
    <button type="button" className="mf-big mf-start" onClick={step} disabled={down}><Footprints size={20} aria-hidden="true" /> Step on it</button>
    <p>{IDEAS[idea].line}</p><dl className="mf-see"><div><dt>Good</dt><dd>{IDEAS[idea].good}</dd></div><div data-fix><dt>Hard</dt><dd>{IDEAS[idea].hard}</dd></div></dl>
    {work.tried.length === 3 && <Note>You tried all three. Which two do you like best?</Note>}
  </>);
}
function Sketch({ work, set }) {
  const put = (i, patch, key) => set((w) => ({ sketches: w.sketches.map((s, n) => (n === i ? { ...s, ...patch } : s)) }), key);
  const same = work.sketches[0].idea && work.sketches[0].idea === work.sketches[1].idea;
  return (<>{work.sketches.map((s, i) => <section key={i} className="mf-person" aria-label={`Design ${i + 1}`}><h4>Design {i + 1}</h4>
    <Choice label="Which idea does it use?" value={s.idea} options={Object.entries(IDEAS).map(([id, x]) => ({ id, text: x.name }))} onPick={(id) => put(i, { idea: id })} />
    <Write id={`how-${i}`} label="How does it work?" start="When you step on the panel, " value={s.how} onChange={(v) => put(i, { how: v }, `how${i}`)} />
    <label className="mf-check"><input type="checkbox" checked={s.drawn} onChange={(e) => put(i, { drawn: e.target.checked })} /> I drew it on paper and named the panel, spring, moving part and wires.</label></section>)}
    {same && <Note warn>Both designs use the same idea. Choose a different one for design 2, so you can compare.</Note>}
    <p className="mf-small">Keep your drawings. You can add a photo link when you save.</p></>);
}
function Pick({ work, set }) {
  const ready = work.sketches.every((s) => s.idea), name = (i) => `${i + 1}. ${IDEAS[work.sketches[i].idea].name}`;
  if (!ready) return <p className="mf-empty">You need two designs first. Go back to Sketch.</p>;
  const rate = (i, c, v) => set((w) => ({ sketches: w.sketches.map((s, n) => (n === i ? { ...s, score: { ...s.score, [c]: v } } : s)) }));
  const totals = work.sketches.map(scoreOf);
  return (<>
    <p>1 = not really, 2 = a little, 3 = yes.</p>
    <div className="mf-table-wrap"><table className="mf-table"><caption>My comparison table</caption><thead><tr><th scope="col">Question</th>{[0, 1].map((i) => <th key={i} scope="col">{name(i)}</th>)}</tr></thead>
      <tbody>{SCORE.map((c) => <tr key={c.id}><th scope="row">{c.text}</th>{[0, 1].map((i) => <td key={i}><select aria-label={`${c.text}, ${name(i)}`} value={work.sketches[i].score[c.id] || ''} onChange={(e) => rate(i, c.id, Number(e.target.value))}><option value="" disabled>–</option>{[1, 2, 3].map((v) => <option key={v}>{v}</option>)}</select></td>)}</tr>)}
        <tr><th scope="row">Total</th>{totals.map((t, i) => <td key={i}><b>{t === null ? '–' : `${t} of 12`}</b></td>)}</tr></tbody></table></div>
    {totals.every((t) => t !== null) && <Choice label="Which design will you build?" value={work.pick} options={[0, 1].map((i) => ({ id: i, text: name(i) }))} onPick={(i) => set({ pick: i })} />}
    {work.pick !== null && work.sketches[work.pick].score.safe === 1 && <Note warn>You said this design is not safe enough. Change it so the panel moves 5 mm or less.</Note>}
    {work.pick !== null && totals[work.pick] !== null && totals[work.pick] < totals[1 - work.pick] && <Note>The other design scored higher. That is OK if you can say why.</Note>}
  </>);
}
function Plan({ work, set }) {
  return (<>
    <h4>Parts</h4><ul className="mf-list">{PARTS_LIST.map((p) => <li key={p.id}><span>{p.name}</span><span className="mf-row" role="group" aria-label={p.name}>{[['have', 'We have it'], ['need', 'We need it']].map(([v, t]) => <button key={v} type="button" className="mf-plain" aria-pressed={work.have[p.id] === v} onClick={() => set((w) => ({ have: { ...w.have, [p.id]: v } }))}>{t}</button>)}</span></li>)}</ul>
    {Object.values(work.have).includes('need') && <Note warn>Give your coach the list of parts you need today.</Note>}
    <h4>Jobs in your team</h4><p className="mf-small">Tick each job when someone agrees to do it. One person can do two jobs.</p>
    <div>{ROLES.map((r) => <label key={r.id} className="mf-check"><input type="checkbox" checked={work.roles.includes(r.id)} onChange={(e) => set((w) => ({ roles: e.target.checked ? [...w.roles, r.id] : w.roles.filter((x) => x !== r.id) }))} /><span><b>{r.name}</b>: {r.line}</span></label>)}</div>
  </>);
}

/* ---------------- Stage 5 */
function Microbit({ value, pressed = false }) {
  return <figure className="mf-microbit" role="img" aria-label={`micro:bit showing ${value}`}><div data-on={pressed || undefined}><i>A</i><b>{value}</b><i>B</i></div><figcaption><span>0</span><span>1</span><span>2</span><span>3V</span><span>GND</span></figcaption></figure>;
}
const SafetyGate = ({ safe, setSafe }) => <section className="mf-safe" aria-label="Safety"><h4><ShieldAlert size={20} aria-hidden="true" /> Before you start</h4><ul>{SAFETY.map((s) => <li key={s}>{s}</li>)}</ul><p><strong>Something hot, smoking or sparking?</strong> Stop. Do not touch it. Call your coach.</p>
  <label className="mf-check"><input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} /> My coach is with me, and I read the safety rules.</label></section>;
const ModeTabs = ({ real, onMode, labels }) => <div className="mf-tabs" role="group" aria-label="Practice or real">{labels.map((t, i) => <button key={t} type="button" aria-pressed={real === Boolean(i)} onClick={() => onMode(Boolean(i))}>{t}</button>)}</div>;

function Build({ work, set, safe, setSafe }) {
  const steps = stepsFor(work), real = work.tile.mode === 'real', key = real ? 'realDone' : 'simDone', done = work.tile[key];
  const first = (list) => { const i = steps.findIndex((s) => !list.includes(s.id)); return i < 0 ? steps.length - 1 : i; };
  const [at, setAt] = useState(() => first(done));
  const [stuck, setStuck] = useState(false);
  const step = steps[at], all = steps.every((s) => done.includes(s.id));
  const go = (n) => { setAt(n); setStuck(false); };
  const pass = () => { set((w) => ({ tile: { ...w.tile, [key]: [...new Set([...w.tile[key], step.id])] } })); if (at < steps.length - 1) go(at + 1); };
  const built = ['panel', 'spring', 'gear', 'motor', 'rectifier', 'capacitor', 'led', 'step'].slice(0, [1, 2, 4, 7, 7, 7, 8, 8][at]);
  return (<>
    {!chosenIdea(work) && <Note warn>You have not chosen a design yet. These steps show the gear. Choose your own design in stage 4.</Note>}
    <ModeTabs real={real} labels={['1. Look at the steps on screen', '2. Build it for real']} onMode={(r) => { set((w) => ({ tile: { ...w.tile, mode: r ? 'real' : 'sim' } })); go(first(r ? work.tile.realDone : work.tile.simDone)); }} />
    {real && <SafetyGate safe={safe} setSafe={setSafe} />}
    {(!real || safe) && <section className="mf-lab" aria-label={`Step ${at + 1} of ${steps.length}`}>
      <div className="gs-dots" role="group" aria-label="Build steps">{steps.map((s, i) => <button key={s.id} type="button" aria-pressed={i === at} aria-label={`Step ${i + 1}: ${s.title}${done.includes(s.id) ? ', done' : ''}`} onClick={() => go(i)}>{done.includes(s.id) ? <Check size={18} aria-hidden="true" /> : i + 1}</button>)}</div>
      <h4>Step {at + 1}: {step.title}</h4><p className="mf-do">{step.do}</p>
      {step.id === 'microbit' ? <Microbit value="0" /> : step.id === 'move' ? <IdeaModel idea={chosenIdea(work) || 'gear'} down={false} /> : <FloorScene active={step.part} built={built} label={`Picture of step ${at + 1}: ${step.title}`} />}
      <dl className="mf-see"><div><dt>What you should see</dt><dd>{step.see}</dd></div>{stuck && <div data-fix><dt>If it does not work</dt><dd>{step.fix}</dd></div>}</dl>
      <div className="mf-row"><button type="button" className="mf-big" onClick={pass}><Check size={20} aria-hidden="true" /> {real ? (step.id === 'coach' ? 'My coach said yes' : 'It works') : 'I understand'}</button>{!stuck && <button type="button" className="mf-plain" onClick={() => setStuck(true)}><Wrench size={18} aria-hidden="true" /> It does not work</button>}</div>
    </section>}
    {all && <Note>{real ? 'Your tile is built and checked. Now make it count.' : 'You know the steps. Now build it for real with your coach.'}</Note>}
  </>);
}
function Code({ work, set }) {
  const ok = codeRight(work);
  const [n, setN] = useState(0);
  const move = (i, by) => set((w) => { const c = [...w.code]; [c[i], c[i + by]] = [c[i + by], c[i]]; return { code: c }; });
  return (<>
    <ol className="mf-code">{work.code.map((id, i) => { const t = CODE_LINES.find((l) => l.id === id).text; return <li key={id}><span>{t}</span><button type="button" className="mf-plain" disabled={i === 0} aria-label={`Move up: ${t}`} onClick={() => move(i, -1)}><ArrowUp size={18} aria-hidden="true" /></button><button type="button" className="mf-plain" disabled={i === work.code.length - 1} aria-label={`Move down: ${t}`} onClick={() => move(i, 1)}><ArrowDown size={18} aria-hidden="true" /></button></li>; })}</ol>
    {ok ? <><Note>Right order. Try it: one press adds only one step.</Note>
      <div className="mf-demo"><Microbit value={n} /><button type="button" className="mf-big" onClick={() => setN((x) => x + 1)}><Footprints size={20} aria-hidden="true" /> Step</button></div>
      <p>Now put it on your micro:bit. Open the micro:bit Python editor, paste this code and send it. Press button A to see the count.</p>
      <pre className="mf-python" tabIndex={0} aria-label="Python code for the step counter">{PYTHON}</pre></>
      : <p role="status">Not in order yet. What must happen only once, at the start?</p>}
  </>);
}
function CountCheck({ work, set }) {
  const [n, setN] = useState(0);
  const real = realCount(work), typed = work.count.real !== '';
  useEffect(() => { if (n === TEST_STEPS) set((w) => ({ count: { ...w.count, sim: true } })); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (<>
    <h4>On your real floor</h4><p>Set the counter to 0: press the reset button. Take {TEST_STEPS} steps. Press A.</p>
    <NumberBox label="The micro:bit shows" unit={`of ${TEST_STEPS}`} value={work.count.real} onChange={(v) => set((w) => ({ count: { ...w.count, real: v.trim() } }), 'count')} message={typed && real === null ? 'Use a whole number.' : ''} />
    {real !== null && (countOk(work) ? <Note>Your counter works. {real === TEST_STEPS ? 'It counted every step.' : 'It is within 2 steps.'}</Note> : <Note warn>{real > TEST_STEPS ? 'It counts too many. The foils may bounce. Make the code wait a little longer.' : 'It misses some steps. Move the foils closer and check the tape.'} Then try again.</Note>)}
    <h4>No parts today? Practise on screen</h4><div className="mf-demo"><Microbit value={n} /><div><button type="button" className="mf-big" disabled={n >= TEST_STEPS} onClick={() => setN((x) => x + 1)}><Footprints size={20} aria-hidden="true" /> Step</button><p role="status">{n} of {TEST_STEPS} <span className="mf-tag">simulated</span></p></div></div>
  </>);
}

/* ---------------- Stage 6 */
function Readings({ work, set, side, safe, setSafe }) {
  const data = work[side], sim = simReadings(work, side === 'again'), avg = average(work, side);
  const [real, setReal] = useState(() => !data.sim || data.real.some(Boolean));
  const put = (i, v) => set((w) => ({ [side]: { ...w[side], real: w[side].real.map((x, n) => (n === i ? v.trim() : x)) } }), `${side}${i}`);
  return (<>
    <ModeTabs real={real} labels={['Practise on screen', 'Measure the real floor']} onMode={setReal} />
    {real ? <><SafetyGate safe={safe} setSafe={setSafe} />{safe && <section className="mf-fields" aria-label="Real readings">{data.real.map((v, i) => { const r = readingFor(v); return <NumberBox key={i} label={`Test ${i + 1}, after ${TEST_STEPS} steps`} unit="V" value={v} onChange={(x) => put(i, x)} state={r.state} message={v !== '' && !r.ok ? r.message : ''} />; })}<p className="mf-small">To get back to 0 V, hold the resistor across the capacitor.</p></section>}</>
      : <><button type="button" className="mf-big mf-start" onClick={() => set((w) => ({ [side]: { ...w[side], sim: true } }))} disabled={data.sim}><Footprints size={20} aria-hidden="true" /> Run three practice tests</button>
        {data.sim && <p>Practice floor: {sim.map((v) => `${show(v)} V`).join(', ')} <span className="mf-tag">simulated</span></p>}</>}
    {avg && <div className="mf-result"><dl><div><dt>Average voltage <span className={`mf-tag${avg.from === 'measured' ? ' is-measured' : ''}`}>{avg.from}</span></dt><dd>{show(avg.volts)} V</dd></div></dl></div>}
  </>);
}
function Improve({ work, set }) {
  return (<><Choice label="What will you change?" value={work.change} options={CHANGES} onPick={(change) => set({ change })} />
    {work.change && <Choice label="What do you predict?" value={work.guess} options={GUESSES} onPick={(guess) => set({ guess })} />}
    {work.change && work.guess && <Note>Make only this change. Keep the same person, the same shoes and 20 steps.</Note>}</>);
}
function Again(props) {
  const b = improvement(props.work), { work } = props;
  const mixed = !b && average(work, 'first') && average(work, 'again');
  const best = b && Math.max(b.before, b.after);
  return (<>{work.change && <p>Your one change: <b>{CHANGES.find((c) => c.id === work.change).text}</b></p>}
    <Readings {...props} side="again" />
    {b && <><figure className="mf-bars"><figcaption>Before and after <span className={`mf-tag${b.from === 'measured' ? ' is-measured' : ''}`}>{b.from}</span></figcaption>{[['Before', b.before], ['After', b.after]].map(([t, v]) => <div key={t}><span>{t}</span><span className="mf-bar"><i style={{ width: `${best ? (v / best) * 100 : 0}%` }} /></span><b>{show(v)} V</b></div>)}</figure>
      <Note>The voltage is {b.word}{b.word !== 'about the same' && ` by ${b.gap} V`}. {{ up: b.change >= 0.05, same: Math.abs(b.change) < 0.05, down: b.change <= -0.05 }[work.guess] ? 'You predicted this.' : work.guess ? 'This is not what you predicted. What did you learn?' : ''}</Note>
      {b.from === 'simulated' && <p className="mf-small">The screen made up this improvement so you can practise. Only your real floor can show what really happens.</p>}</>}
    {mixed && <Note warn>One test is measured and the other is simulated. You cannot compare them. Do both in the same way.</Note>}</>);
}
function Rules({ work, set, safe, setSafe }) {
  const put = (k) => (v) => set((w) => ({ check: { ...w.check, [k]: v.trim() } }), k), rules = ruleResults(work);
  return (<><SafetyGate safe={safe} setSafe={setSafe} />
    {safe && <section className="mf-fields" aria-label="Measure your real floor"><h4>Measure your real floor</h4><NumberBox label="The panel moves" unit="mm" value={work.check.travel} onChange={put('travel')} /><NumberBox label="From 0 V, the LED lights after" unit="steps" value={work.check.led} onChange={put('led')} />
      <h4>Check with your coach</h4><p className="mf-small">Do not test the weight yourselves. Your coach does this check.</p>
      {specCheck(work).kg ? <label className="mf-check"><input type="checkbox" checked={rules.find((r) => r.id === 'kg').ok} onChange={(e) => set((w) => ({ check: { ...w.check, kg: e.target.checked ? w.spec.kg.trim() : '' } }))} /> Our coach checked that it holds {Number(work.spec.kg)} kg.</label> : <p className="mf-small">Write how many kg it must hold in stage 3 first.</p>}
      <label className="mf-check"><input type="checkbox" checked={work.check.around} onChange={(e) => set((w) => ({ check: { ...w.check, around: e.target.checked } }))} /> Our coach checked that people can go around the floor.</label></section>}
    <ul className="mf-rules">{rules.map((r) => <li key={r.id} data-ok={r.got ? r.ok : undefined}><b>{r.got ? (r.ok ? 'Met' : 'Not yet') : 'To check'}</b><span>{r.rule || 'Write this rule in stage 3 first'}{r.got && ` · ${r.got}`}</span></li>)}</ul>
    {workingPrototype(work) && <Note>You have a working prototype. It moves, makes electricity, lights the LED and counts steps.</Note>}
    {rules.every((r) => r.got) && !rules.every((r) => r.ok) && <Note warn>Some rules are not met yet. That is a real result. You can fix the floor and test again, or explain it in your talk.</Note>}</>);
}

/* ---------------- Stage 7 */
function Story({ work, set }) {
  const facts = storyFacts(work);
  return STORY.map((s, i) => <section key={s.id} className="mf-person" aria-label={s.title}><h4>{i + 1}. {s.title} <span className="mf-tag">{s.secs} seconds</span></h4>
    {facts[s.id] ? <p className="mf-fact">Your facts: {facts[s.id]}</p> : <p className="mf-small">Your facts will show here when you finish the earlier stages.</p>}
    <Write id={`story-${s.id}`} label="Say it in one or two sentences" start={s.start} value={work.story[s.id]} onChange={(v) => set((w) => ({ story: { ...w.story, [s.id]: v } }), s.id)} /></section>);
}
const Demo = ({ work, set }) => <>{!workingPrototype(work) && <Note warn>Your floor does not have all its real results yet. Finish stages 5 and 6, or tell people clearly what is still simulated.</Note>}
  <div>{DEMO.map((d) => <label key={d.id} className="mf-check"><input type="checkbox" checked={work.demo.includes(d.id)} onChange={(e) => set((w) => ({ demo: e.target.checked ? [...w.demo, d.id] : w.demo.filter((x) => x !== d.id) }))} /> {d.text}</label>)}</div></>;
function Practise({ work, set }) {
  const [from, setFrom] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => { if (!from) return undefined; const t = setInterval(() => setSecs(Math.round((Date.now() - from) / 1000)), 250); return () => clearInterval(t); }, [from]);
  const part = STORY[Math.min(STORY.length - 1, Math.floor(secs / 30))], clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, t = work.talkSecs;
  return (<>
    {from ? <div className="mf-clock"><b role="timer">{clock(secs)}</b><p>{secs > 180 ? 'Time to finish.' : <>Now: <b>{part.title}</b></>}</p>{secs <= 180 && <p className="mf-say">{work.story[part.id] || part.start}</p>}<button type="button" className="mf-big" onClick={() => { set({ talkSecs: Math.max(1, Math.round((Date.now() - from) / 1000)) }); setFrom(0); }}><Square size={18} aria-hidden="true" /> I finished</button></div>
      : <button type="button" className="mf-big mf-start" onClick={() => { setSecs(0); setFrom(Date.now()); }}><Play size={20} aria-hidden="true" /> {t ? 'Practise again' : 'Start the clock'}</button>}
    {!from && t && <Note warn={t < 110 || t > 200}>{`Your talk took ${clock(t)}. `}{t < 110 ? 'Say more about your tests.' : t > 200 ? 'Cut some words. Keep the demo.' : 'Good timing.'}</Note>}
  </>);
}
const Questions = ({ questions, picked, onPick }) => Object.entries(questions).map(([k, q]) => <Question key={k} q={q} picked={picked[k]} onPick={(i) => onPick(k, i)} />);

/** One picture at the start of a stage whose first step has none of its own. */
function Opening({ stageId, work }) {
  if (stageId === 'define') return <FloorScene charge={0.6} lit />;
  if (stageId === 'test') return <FloorScene down charge={0.5} />;
  if (stageId === 'empathise') return <Model kind="campus" label="A small model of a campus, with buildings, a gate and the paths where people walk" fallback={null} />;
  if (stageId !== 'share') return null;
  const at = placeTotals(work).findIndex((p) => p.id === work.place);
  return <Model kind="campus" chosen={at} label={at < 0 ? 'A small model of the new campus' : 'A small model of the new campus. Your place for the floor is gold.'} fallback={null} />;
}

export function CampusStage({ stageId, tools, onStage = null, fillNotes = null, send = null, isCoach = false, ...page }) {
  const meta = CAMPUS_STAGES[stageId];
  const [safe, setSafe] = useState(false); // asked again on every visit
  const lesson1 = cleanWork(tools?.data?.(WORK_ID));
  const best = METHODS.map((m) => lesson1.tests.filter((t) => t.method === m).pop()).filter(Boolean).map((t) => ({ m: t.method, j: simulate(t).storedJ })).sort((a, b) => b.j - a.j)[0];
  const learned = best ? `${METHOD_INFO[best.m].name} stored the most: ${show(best.j * 1000)} mJ (simulated)` : null;
  const stage = { ...meta, strict: ['build', 'first', 'again', 'rules', 'demo'], intro: `${meta.question} ${meta.scenario}`, words: CAMPUS_WORDS, hints: stageId === 'prototype' ? { ...CAMPUS_HINTS, count: CAMPUS_HINTS.count20 } : CAMPUS_HINTS };
  const clean = (d) => { const w = cleanCampus(d); return { ...w, screen: d?.screen && meta.screens.some((s) => s.id === d.screen) ? d.screen : w.screens[stageId] }; };
  const save = ({ screen, ...w }) => tools?.save?.(CAMPUS_ID, { ...w, screens: { ...w.screens, [stageId]: screen }, stagesDone: stagesDone(w) });
  const text = (w) => campusSummary(w, stageId);
  return (
    <StageShell key={stageId} stage={stage} saved={tools?.data?.(CAMPUS_ID)} clean={clean} done={(w) => campusDone(w)[stageId]} onSave={save} readings={(w) => text(w).replace(/\n/g, ' ')} {...page}>
      {({ work, set, done }) => {
        const p = { work, set, safe, setSafe };
        const pick = (field) => (k, i) => set((w) => ({ [field]: { ...w[field], [k]: i } }));
        return <>
          {work.screen === meta.screens[0].id && <><p className="mf-scenario">{meta.scenario}</p><Opening stageId={stageId} work={work} /><FromBefore facts={carriedIn(work, stageId, learned)} onStage={onStage} /></>}
          {stageId === 'empathise' && { people: <People {...p} />, count: <Count {...p} />, place: <Place {...p} /> }[work.screen]}
          {stageId === 'define' && { power: <Power {...p} />, parts: <><FloorScene numbers active="rectifier" /><Questions questions={PART_QUESTIONS} picked={work.parts} onPick={pick('parts')} /></>, spec: <Spec {...p} /> }[work.screen]}
          {stageId === 'ideate' && { ideas: <Ideas {...p} />, sketch: <Sketch {...p} />, pick: <Pick {...p} />, plan: <Plan {...p} /> }[work.screen]}
          {stageId === 'prototype' && { build: <Build {...p} />, code: <Code {...p} />, count: <CountCheck {...p} /> }[work.screen]}
          {stageId === 'test' && { first: <Readings {...p} side="first" />, improve: <Improve {...p} />, again: <Again {...p} />, rules: <Rules {...p} /> }[work.screen]}
          {stageId === 'share' && { story: <Story {...p} />, demo: <Demo {...p} />, answers: <Questions questions={PANEL_QUESTIONS} picked={work.panel} onPick={pick('panel')} />, practise: <Practise {...p} /> }[work.screen]}
          {work.screen === 'save' && <SaveWork stage={stage} done={done} practised={practised(work)[stageId]} text={text(work)} send={send} fillNotes={fillNotes} isCoach={isCoach}
            extra={stageId === 'share' && <Note warn={!workingPrototype(work)}>{workingPrototype(work) ? 'Your working prototype is proved with real measurements.' : 'Your prototype is not proved yet. It needs the real build, a good count and an LED that lights (stages 5 and 6).'}</Note>} />}
        </>;
      }}
    </StageShell>
  );
}
