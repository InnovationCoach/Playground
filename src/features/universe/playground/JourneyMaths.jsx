import { useRef, useState } from 'react';
import { Check, ChevronRight, Hammer, Lightbulb, Sigma, X } from 'lucide-react';
import { checkAnswer } from './mathsChallenges.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import './journey.css';

/**
 * One maths problem: strategy, question, answer box, hints one at a time, and the worked
 * solution once it is solved. Used by the checkpoint window and by planet missions.
 */
export function MathsProblem({ problem, solved = false, onSolve, okText = 'Correct! Checkpoint cleared.' }) {
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(solved ? { kind: 'ok', text: 'Solved.' } : null);
  const [hints, setHints] = useState(0);
  const [tries, setTries] = useState(0);
  const done = solved || feedback?.kind === 'ok';

  const submit = (e) => {
    e.preventDefault();
    const res = checkAnswer(problem, answer);
    if (res.reason === 'not-a-number') { setFeedback({ kind: 'warn', text: 'Type a number, for example 42.' }); return; }
    if (res.correct) { setFeedback({ kind: 'ok', text: okText }); onSolve?.(problem.id); return; }
    setTries((t) => t + 1);
    // A targeted nudge (a known slip, or the right number in the wrong units) beats a generic "not yet".
    setFeedback({ kind: 'no', text: res.nudge ? `Not yet. ${res.nudge}` : hints < problem.hints.length ? 'Not yet. Try a hint.' : 'Not yet. Check each step again.' });
  };

  return (
    <>
      {problem.heuristic && <span className="jm-tag">Strategy: {problem.heuristic}</span>}
      {problem.story && <p>{problem.story}</p>}
      <p className="jm-question"><strong>{problem.question}</strong></p>
      <form className="jm-answer" onSubmit={submit}>
        <label htmlFor="jm-input">Your answer{problem.unit ? ` (${problem.unit})` : ''}</label>
        <div className="jm-row">
          <input id="jm-input" inputMode="decimal" autoComplete="off" value={answer} disabled={done}
            onChange={(e) => { setAnswer(e.target.value); if (feedback?.kind !== 'ok') setFeedback(null); }} />
          <button type="submit" className="jy-go" disabled={done || !answer.trim()}>Check</button>
        </div>
      </form>
      {feedback && <p className={`jm-feedback is-${feedback.kind}`} role="status">{feedback.kind === 'ok' && <Check size={14} aria-hidden="true" />} {feedback.text}</p>}
      {!done && (
        <div className="jm-hints">
          {problem.hints.slice(0, hints).map((h, i) => <p key={i} className="jm-hint"><Lightbulb size={14} aria-hidden="true" /> <span><strong>Step {i + 1}.</strong> {h}</span></p>)}
          {hints < problem.hints.length && (
            <button type="button" className="jy-link" onClick={() => setHints((n) => n + 1)}>{hints === 0 ? 'Show a hint' : 'Next hint'} <ChevronRight size={14} aria-hidden="true" /></button>
          )}
          {tries >= 3 && hints >= problem.hints.length && <p className="jm-muted">Stuck? Ask a crewmate or your coach to talk it through with you.</p>}
        </div>
      )}
      {done && (
        <details className="jm-solution" open>
          <summary>Worked solution</summary>
          <ol>{problem.solution.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </details>
      )}
    </>
  );
}

/** Mission maths checkpoint window: one olympiad-style problem for a journey step. */
export function JourneyMaths({ challenge, solved = false, stepTitle, onSolve, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onKey = useDialogFocus(dialogRef, onClose, closeRef);
  const [cleared, setCleared] = useState(solved);
  return (
    <div className="jm-overlay" role="dialog" aria-modal="true" aria-labelledby="jm-title" ref={dialogRef} onKeyDown={onKey}>
      <div className="jm-card">
        <header className="jm-head">
          <div>
            <span className="jy-eyebrow"><Sigma size={13} aria-hidden="true" /> Mission maths · {challenge.grade}{stepTitle ? ` · ${stepTitle}` : ''}</span>
            <h2 id="jm-title">{challenge.title}</h2>
          </div>
          <button type="button" className="jy-icon" ref={closeRef} onClick={onClose} aria-label="Close mission maths"><X size={16} aria-hidden="true" /></button>
        </header>
        <MathsProblem problem={challenge} solved={solved} onSolve={(id) => { setCleared(true); onSolve?.(id); }} />
        {cleared && <button type="button" className="jy-go" onClick={onClose}>Back to the mission <ChevronRight size={14} aria-hidden="true" /></button>}
      </div>
    </div>
  );
}

/**
 * A planet mission: the brief and the facts, then its maths steps one at a time. A step opens when
 * the one before is solved. If the mission has a build, the last screen sends the crew to the Build Bay.
 */
export function PlanetMissionSheet({ mission, solvedIds = [], built = false, onSolve, onBuild, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onKey = useDialogFocus(dialogRef, onClose, closeRef);
  const [solved, setSolved] = useState(() => new Set(solvedIds));
  const firstOpen = mission.steps.findIndex((s) => !solved.has(s.id));
  const [at, setAt] = useState(firstOpen === -1 ? mission.steps.length - 1 : firstOpen);
  const step = mission.steps[at];
  const allSolved = mission.steps.every((s) => solved.has(s.id));
  const markSolved = (id) => { setSolved((prev) => new Set([...prev, id])); onSolve?.(id); };

  return (
    <div className="jm-overlay" role="dialog" aria-modal="true" aria-labelledby="pm-title" ref={dialogRef} onKeyDown={onKey}>
      <div className="jm-card pm-card">
        <header className="jm-head">
          <div>
            <span className="jy-eyebrow"><Sigma size={13} aria-hidden="true" /> Planet mission · {mission.place} · {mission.grade}</span>
            <h2 id="pm-title">{mission.title}</h2>
          </div>
          <button type="button" className="jy-icon" ref={closeRef} onClick={onClose} aria-label="Close planet mission"><X size={16} aria-hidden="true" /></button>
        </header>
        <p>{mission.brief}</p>
        <ul className="pm-facts" aria-label="Mission data">{mission.facts.map((f) => <li key={f}>{f}</li>)}</ul>
        <ol className="pm-steps" aria-label="Maths steps">
          {mission.steps.map((s, i) => {
            const locked = i > 0 && !solved.has(mission.steps[i - 1].id) && !solved.has(s.id);
            return (
              <li key={s.id}>
                <button type="button" className={`pm-step${i === at ? ' is-current' : ''}${solved.has(s.id) ? ' is-done' : ''}`} disabled={locked}
                  aria-current={i === at ? 'step' : undefined} onClick={() => setAt(i)}>
                  {solved.has(s.id) ? <Check size={12} aria-hidden="true" /> : <span>{i + 1}</span>} {s.title}
                </button>
              </li>
            );
          })}
        </ol>
        <h3 className="pm-step-title">Step {at + 1} of {mission.steps.length}: {step.title}</h3>
        <MathsProblem key={step.id} problem={step} solved={solved.has(step.id)} onSolve={markSolved} okText="Correct!" />
        <div className="pm-actions">
          {solved.has(step.id) && at < mission.steps.length - 1 && (
            <button type="button" className="jy-go" onClick={() => setAt(at + 1)}>Next step <ChevronRight size={14} aria-hidden="true" /></button>
          )}
          {allSolved && mission.build && !built && (
            <button type="button" className="jy-go" onClick={() => onBuild?.(mission.build)}><Hammer size={14} aria-hidden="true" /> Build it on your base</button>
          )}
          {allSolved && (!mission.build || built) && (
            <>
              <p className="jm-feedback is-ok" role="status"><Check size={14} aria-hidden="true" /> Mission complete!</p>
              <button type="button" className="jy-go" onClick={onClose}>Back to the planet <ChevronRight size={14} aria-hidden="true" /></button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
