/**
 * One stage, one step at a time: Learn, Try, Check, Make, Send.
 * It only arranges the pieces InteractiveStagePanel already builds, so saving and
 * sending work the same way as in every other program. Nothing is locked: every
 * step can be opened at any time.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, Hammer, Joystick, Send, SlidersHorizontal } from 'lucide-react';
import { MediaEmbed } from '../MediaEmbed.jsx';
import { embedFor } from '../engine/mediaEmbed.js';
import { GUIDED_PICTURES } from './guidedPictures.jsx';
import './guidedStage.css';

const STEPS = [
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'try', label: 'Try', icon: Joystick },
  { id: 'check', label: 'Check', icon: CircleHelp },
  { id: 'make', label: 'Make', icon: Hammer },
  { id: 'send', label: 'Send', icon: Send }
];

function load(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key)) || {};
    return {
      step: STEPS.some((s) => s.id === raw.step) ? raw.step : 'learn',
      done: Array.isArray(raw.done) ? raw.done.filter((id) => ['learn', 'try', 'check'].includes(id)) : [],
      moves: Array.isArray(raw.moves) ? raw.moves.filter(Number.isInteger) : []
    };
  } catch { return { step: 'learn', done: [], moves: [] }; }
}

export function GuidedStage({
  storageKey, phase, videos = [], stageNumber, stageCount, pack, easyRead, notices, supports, lesson, help, safety = null, lab, questions, tools,
  savedTrials, send, coachHelp, isCoach, labDone, sent, nextStage, onNextStage
}) {
  const [saved, setSaved] = useState(() => ({ ...load(storageKey), ...(lesson?.openMission ? { step: 'make' } : {}) }));
  const [question, setQuestion] = useState(0);
  const missions = lesson?.missions || [];
  const upNext = missions.find((m) => !m.done);
  const [mission, setMission] = useState(() => lesson?.openMission || (upNext || missions[0])?.number);
  const [opened, setOpened] = useState(() => new Set([saved.step]));
  const heading = useRef(null), moved = useRef(false);

  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* private window */ } }, [storageKey, saved]);
  useEffect(() => {
    if (!lesson?.openMission) return;
    setMission(lesson.openMission); go('make');
  }, [lesson?.openMission]);

  const allRight = questions.length > 0 && questions.every((q) => q.right);
  const finish = (id) => setSaved((s) => (s.done.includes(id) ? s : { ...s, done: [...s.done, id] }));
  useEffect(() => { if (labDone) finish('try'); }, [labDone]);
  useEffect(() => { if (allRight) finish('check'); }, [allRight]);

  function go(id) {
    moved.current = true;
    setOpened((o) => new Set(o).add(id));
    setSaved((s) => ({ ...s, step: id }));
  }
  // Take keyboard and screen reader users to the new step, and bring its top into view.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    heading.current?.closest('.gs')?.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [saved.step]);

  const isDone = { learn: saved.done.includes('learn'), try: saved.done.includes('try'), check: saved.done.includes('check'), make: missions.length > 0 && !upNext, send: sent };
  const at = STEPS.findIndex((s) => s.id === saved.step);
  const after = STEPS[at + 1];
  const Picture = GUIDED_PICTURES[pack.guided.picture];
  const titles = {
    learn: pack.guided.title || pack.videoSpotlight.title, try: pack.guided.tryTitle, check: 'Quick check',
    make: 'Make it real', send: 'Send it to your coach'
  };
  const toKeep = phase.evidence?.length ? phase.evidence : phase.deliverables || [];
  const short = (title) => pack.guided.missionNames?.[title] || title;
  const panel = (id, children) => <div key={id} hidden={saved.step !== id}>{opened.has(id) && children}</div>;

  return (
    <section className={`mc-cockpit gs${easyRead ? ' mc-easy-read' : ''}`} aria-label={`Stage ${stageNumber}: ${phase.title}`}>
      {notices.map(([role, text]) => <p key={role} role={role} className="gs-notice">{text}</p>)}
      <div className="gs-top">
        <p className="gs-stage-name">Stage {stageNumber} of {stageCount} · {phase.title}</p>
        <details className="gs-tools"><summary><SlidersHorizontal size={16} aria-hidden="true" /> Reading and focus tools</summary>{supports}</details>
      </div>

      <nav aria-label="Steps in this stage">
        <ol className="gs-path">
          {STEPS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button type="button" aria-current={id === saved.step ? 'step' : undefined} data-done={isDone[id] || undefined} onClick={() => go(id)}>
                <span className="gs-dot">{isDone[id] ? <Check size={20} aria-hidden="true" /> : <Icon size={20} aria-hidden="true" />}</span>
                {label}{isDone[id] && <span className="gs-sr"> (done)</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <h3 className="gs-title" ref={heading} tabIndex={-1}>{titles[saved.step]}</h3>

      {panel('learn', <>
        <p className="gs-lead">{pack.guided.lead || pack.introHook}</p>
        <figure className="gs-idea">{Picture && <Picture />}<figcaption>{pack.guided.idea}</figcaption></figure>
        {videos.map((v) => <section key={v.id || v.url} className="gs-video" aria-label={`Video: ${v.title}`}>
          <h4>Watch: {v.title}</h4>
          {v.description && <p>{v.description}</p>}
          {embedFor(v.url)?.src ? <MediaEmbed url={v.url} title={v.title} /> : <a href={v.url || v.embedUrl} target="_blank" rel="noopener noreferrer">Open the video</a>}
        </section>)}
        {lesson?.reading && <details className="gs-more"><summary>Read the full lesson</summary>{lesson.reading}</details>}
        {!lesson?.reading && <details className="gs-more"><summary>Go deeper</summary>
          <p>{phase.goal || phase.learningGoal}</p>
          <ul>{pack.videoSpotlight.keyTakeaways.map((t) => <li key={t}>{t}</li>)}</ul>
          {toKeep.length > 0 && <><p><strong>Work to keep from this stage</strong></p><ul>{toKeep.map((t) => <li key={t}>{t}</li>)}</ul></>}
        </details>}
        {isCoach && <p>The full lesson and every mission are listed below this panel.</p>}
        <details className="gs-more"><summary>Practise the school subject behind it</summary>{help}</details>
      </>)}

      {panel('try', <>
        <p className="gs-lead">{pack.guided.tryNote}</p>
        {pack.embeddedSteamLab ? lab : tools}
      </>)}

      {panel('check', <>
        {questions.length > 1 && <div className="gs-dots" role="group" aria-label="Questions">
          {questions.map((q, i) => <button key={q.id} type="button" aria-pressed={i === question} aria-label={`Question ${i + 1}${q.right ? ', correct' : ''}`} onClick={() => setQuestion(i)}>{q.right ? <Check size={18} aria-hidden="true" /> : i + 1}</button>)}
        </div>}
        <div className="gs-question">{questions[question]?.node}</div>
        {allRight ? <p role="status" className="gs-win">{questions.length > 1 ? 'All correct.' : 'Correct.'} You are ready to make something.</p>
          : questions[question]?.right && question < questions.length - 1 && <button type="button" className="gs-next is-small" onClick={() => setQuestion(question + 1)}>Next question <ArrowRight size={18} aria-hidden="true" /></button>}
      </>)}

      {panel('make', <>
        <p className="gs-lead">This stage has {phase.sessions.length === 1 ? '1 mission' : `${phase.sessions.length} missions`}. {pack.guided.makeNote || (phase.sessions.length === 1 ? 'It takes about' : 'Each takes about') + ` ${phase.sessions[0]?.minutes || phase.sessions[0]?.durationMin || 90} minutes. Stop whenever you need to and come back.`}</p>
        {safety}
        {missions.length > 0 ? <>
          <div className="gs-missions" role="group" aria-label="Missions">
            {missions.map((m) => <button key={m.number} type="button" aria-pressed={m.number === mission} onClick={() => setMission(m.number)}>
              <span className="gs-num">{m.done ? <Check size={16} aria-label="Done" /> : m.number}</span>{short(m.title)}
            </button>)}
          </div>
          {missions.map((m) => <div key={m.number} hidden={m.number !== mission}>{m.node}</div>)}
          {upNext && upNext.number !== mission && missions.find((m) => m.number === mission)?.done && <button type="button" className="gs-next is-small" onClick={() => setMission(upNext.number)}>Next mission: {short(upNext.title)} <ArrowRight size={18} aria-hidden="true" /></button>}
        </> : <ol className="gs-list">{phase.sessions.map((s) => <li key={s.sessionNumber}>{s.title}</li>)}</ol>}
        <details className="gs-more"><summary>Short on time? Three quick moves</summary>
          <ul className="gs-moves">{lesson?.quickMoves.map((text, i) => <li key={text}><label>
            <input type="checkbox" checked={saved.moves.includes(i)} onChange={() => setSaved((s) => ({ ...s, moves: s.moves.includes(i) ? s.moves.filter((n) => n !== i) : [...s.moves, i] }))} /> {text}
          </label></li>)}</ul>
        </details>
        {pack.embeddedSteamLab && <details className="gs-more"><summary>Creative tools for this stage</summary>{tools}</details>}
        {lesson?.checkpoint}
      </>)}

      {panel('send', <>
        <p className="gs-lead">Choose your best piece of evidence and say what it shows. Your coach will read it and reply here.</p>
        {savedTrials && <div className="mc-card">{savedTrials}</div>}
        <div className="mc-stage-stack">{send}</div>
      </>)}

      <div className="gs-nav">
        {at > 0 ? <button type="button" className="gs-back" onClick={() => go(STEPS[at - 1].id)}><ArrowLeft size={18} aria-hidden="true" /> Back</button> : <span />}
        {after ? <button type="button" className="gs-next" onClick={() => { if (saved.step === 'learn') finish('learn'); go(after.id); }}>Next: {after.label} <ArrowRight size={18} aria-hidden="true" /></button>
          : onNextStage && <button type="button" className="gs-next" onClick={onNextStage}>Go to stage {stageNumber + 1}: {nextStage.title} <ArrowRight size={18} aria-hidden="true" /></button>}
      </div>
      {coachHelp}
    </section>
  );
}
