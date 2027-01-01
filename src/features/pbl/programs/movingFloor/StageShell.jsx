/**
 * The page every moving-floor stage uses: progress, one screen at a time, undo, hints, word cards and saving.
 * Work is saved after every change, beside the learner's other program tools.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, Undo2, Volume2, VolumeX } from 'lucide-react';
import { MediaEmbed } from '../../MediaEmbed.jsx';
import { Vocab } from '../tools/ToolBits.jsx';
import { STOP_MESSAGE, getHint, needsAdult } from './coach.js';
import '../guidedStage.css';
import './movingFloor.css';

export const FROM = { ai: 'AI coach', spark: 'SPARK hint', safety: 'Important' };

export function Question({ q, picked, onPick }) {
  const chosen = q.options[picked];
  return (
    <fieldset className="mf-question"><legend>Quick check: {q.prompt}</legend>
      {q.options.map((o, i) => <button key={o.text} type="button" aria-pressed={picked === i} data-right={(picked === i && o.right) || undefined} onClick={() => onPick(i)}>{o.text}</button>)}
      {chosen && <p role="status" data-right={chosen.right || undefined}>{chosen.why}{!chosen.right && ' Try again.'}</p>}
    </fieldset>
  );
}

export function SaveWork({ stage, done, text, send, fillNotes, isCoach, extra = null, practised = {} }) {
  const all = stage.doneWhen.every((d) => done[d.id]);
  const filled = useRef(false);
  useEffect(() => { if (!filled.current && text && !isCoach) { filled.current = true; fillNotes?.(text, true); } }, [text, fillNotes, isCoach]);
  return (<>
    {extra}
    <h4>I am done when…</h4>
    <ul className="mf-done">{stage.doneWhen.map((d) => <li key={d.id} data-done={done[d.id] || undefined}><Check size={18} aria-hidden="true" /> <span>{d.text}{!done[d.id] && practised[d.id] && <small>Practised on screen. The real one is still to do.</small>}</span><span className="gs-sr">{done[d.id] ? ' (done)' : ' (not done yet)'}</span></li>)}</ul>
    {text ? <div className="mf-summary"><h4>My work</h4><p>{text}</p>{!isCoach && <button type="button" className="mf-plain" onClick={() => fillNotes?.(text, false)}>Put this in the form below</button>}</div>
      : <p className="mf-empty">You have no work to save yet. Start with the first step.</p>}
    <div className="mc-stage-stack">{send}</div>
    {all && <p className="mf-note" role="status">You finished stage {stage.no}. {stage.next}</p>}
  </>);
}

function Help({ stage, screen, answer, readings, displayName }) {
  const strict = stage.strict?.includes(screen);
  const [hints, setHints] = useState([]);
  const [asked, setAsked] = useState('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const level = hints.filter((h) => h.source !== 'safety').length;
  const ask = async () => {
    if (busy) return;
    if (needsAdult(asked, strict ? 'build' : screen === 'build' ? 'practice' : screen)) { setHints((h) => [...h, { text: STOP_MESSAGE, source: 'safety' }]); setAsked(''); return; }
    setBusy(true);
    const hint = await getHint({ stage: stage.no, question: stage.question, hints: stage.hints[screen], screen, level, answer: asked.trim() || answer, readings, displayName });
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

export function StageShell({
  stage, saved, clean, done, onSave, children, readings = () => '', answerFor = () => '', displayName = '', easyRead = false, stageCount = 7, videos = [], notices = [],
  supports = null, more = null, speaking = false, onReadAloud = null, onNextStage = null
}) {
  const work = clean(saved);
  const now = useRef(work); now.current = work;
  const past = useRef([]);
  const lastKey = useRef(null);
  const [, redraw] = useState(0);
  const [nudge, setNudge] = useState(false);
  const top = useRef(null), heading = useRef(null);

  const store = (next) => { now.current = next; onSave(next); };
  /** `key` groups typing or dragging in one field into one undo step. */
  const set = (patch, key = null) => {
    const before = now.current;
    const change = typeof patch === 'function' ? patch(before) : patch;
    if (!change) return;
    const next = clean({ ...before, ...change });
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
  const at = stage.screens.findIndex((s) => s.id === work.screen);
  const screen = stage.screens[at];
  const did = done(work);
  const go = (id) => {
    past.current = []; lastKey.current = null; setNudge(false);
    if (speaking) onReadAloud?.();
    store({ ...now.current, screen: id });
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); top.current?.scrollIntoView?.({ block: 'start' }); });
  };
  const next = stage.screens[at + 1];
  const forward = () => { if (left && !did[screen.id] && !nudge) setNudge(true); else go(next.id); };
  const finished = stage.doneWhen.filter((d) => did[d.id]).length;
  const left = stage.left[screen.id];
  const aloud = `${screen.title}. ${screen.task} ${at === 0 ? stage.intro : ''}`;

  return (
    <section ref={top} className={`mc-cockpit gs mf${easyRead ? ' mc-easy-read' : ''}`} aria-label={`Stage ${stage.no}: the moving floor`}>
      {notices.map(([role, text]) => <p key={text} role={role} className="gs-notice">{text}</p>)}
      {videos.length > 0 && <details key={at === 0 ? 'watch' : 'watch-again'} id="mc-stage-videos" className="mf-intro" open={at === 0}><summary>Watch first: {videos[0].title}</summary>
        {videos.map((v) => <section key={v.id || v.url} aria-label={`Video: ${v.title}`}>{v.description && <p>{v.description}</p>}<MediaEmbed url={v.url || v.embedUrl} title={v.title} /></section>)}
      </details>}
      <p className="mf-stage">Stage {stage.no} of {stageCount} · {stage.time}</p>
      <p className="mf-question-big">{stage.question}</p>
      <nav aria-label="Steps in this stage"><ol className="mf-path" style={{ '--mf-steps': stage.screens.length }}>
        {stage.screens.map((s, i) => <li key={s.id}><button type="button" aria-current={i === at ? 'step' : undefined} data-done={did[s.id] || undefined} onClick={() => go(s.id)}><span className="mf-dot">{did[s.id] ? <Check size={18} aria-label="Done" /> : i + 1}</span><span className="mf-path-word">{s.label}</span></button></li>)}
      </ol></nav>
      <p className="gs-sr" role="status">{finished} of {stage.doneWhen.length} parts done</p>

      <div className="mf-head"><h3 className="gs-title" ref={heading} tabIndex={-1}>{screen.title}</h3>
        <div className="mf-row">
          {onReadAloud && <button type="button" className="mf-plain" aria-pressed={speaking} onClick={() => onReadAloud(aloud)}>{speaking ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />} {speaking ? 'Stop' : 'Read aloud'}</button>}
          <button type="button" className="mf-plain" onClick={undo} disabled={!past.current.length}><Undo2 size={18} aria-hidden="true" /> Undo</button>
        </div></div>
      <p className="gs-lead">{screen.task}</p>
      <div className="mf-body" key={`body-${screen.id}`}>
        {children({ work, set, done: did, go })}
      </div>

      {screen.id !== 'save' && <Help key={`help-${screen.id}`} stage={stage} screen={screen.id} answer={answerFor(work)} readings={readings(work)} displayName={displayName} />}
      <Vocab terms={stage.words} />
      {nudge && !did[screen.id] && <p className="mf-note is-warn" role="status">Before you go: {left}. You can also come back later.</p>}
      <div className="gs-nav">
        {at > 0 ? <button type="button" className="gs-back" onClick={() => go(stage.screens[at - 1].id)}><ArrowLeft size={18} aria-hidden="true" /> Back</button> : <span />}
        {next ? <button type="button" className="gs-next" onClick={forward}>{nudge && !did[screen.id] ? 'Go on anyway' : 'Next'} <ArrowRight size={18} aria-hidden="true" /></button>
          : onNextStage && <button type="button" className="gs-next" onClick={onNextStage}>Go to stage {stage.no + 1} <ArrowRight size={18} aria-hidden="true" /></button>}
      </div>
      {supports && <details className="gs-more"><summary>Reading and focus tools</summary>{supports}</details>}
      {more && <details className="gs-more"><summary>More for this stage</summary><div className="mc-stage-stack">{more}</div></details>}
    </section>
  );
}
