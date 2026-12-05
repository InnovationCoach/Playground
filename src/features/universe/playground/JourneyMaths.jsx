import { useRef, useState } from 'react';
import { Check, ChevronRight, Lightbulb, Sigma, X } from 'lucide-react';
import { checkAnswer } from './mathsChallenges.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import './journey.css';

/**
 * Mission maths checkpoint: one olympiad-style problem for a journey step.
 * Hints open one at a time; the worked solution shows once it is solved.
 */
export function JourneyMaths({ challenge, solved = false, stepTitle, onSolve, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onKey = useDialogFocus(dialogRef, onClose, closeRef);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(solved ? { kind: 'ok', text: 'Solved.' } : null);
  const [hints, setHints] = useState(0);
  const [tries, setTries] = useState(0);
  const done = solved || feedback?.kind === 'ok';

  const submit = (e) => {
    e.preventDefault();
    const res = checkAnswer(challenge, answer);
    if (res.reason === 'not-a-number') { setFeedback({ kind: 'warn', text: 'Type a number, for example 42.' }); return; }
    if (res.correct) { setFeedback({ kind: 'ok', text: 'Correct! Checkpoint cleared.' }); onSolve?.(challenge.id); return; }
    setTries((t) => t + 1);
    setFeedback({ kind: 'no', text: hints < challenge.hints.length ? 'Not yet. Try a hint.' : 'Not yet. Check each step again.' });
  };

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
        <span className="jm-tag">Strategy: {challenge.heuristic}</span>
        <p>{challenge.story}</p>
        <p className="jm-question"><strong>{challenge.question}</strong></p>
        <form className="jm-answer" onSubmit={submit}>
          <label htmlFor="jm-input">Your answer{challenge.unit ? ` (${challenge.unit})` : ''}</label>
          <div className="jm-row">
            <input id="jm-input" inputMode="decimal" autoComplete="off" value={answer} disabled={done}
              onChange={(e) => { setAnswer(e.target.value); if (feedback?.kind !== 'ok') setFeedback(null); }} />
            <button type="submit" className="jy-go" disabled={done || !answer.trim()}>Check</button>
          </div>
        </form>
        {feedback && <p className={`jm-feedback is-${feedback.kind}`} role="status">{feedback.kind === 'ok' && <Check size={14} aria-hidden="true" />} {feedback.text}</p>}
        {!done && (
          <div className="jm-hints">
            {challenge.hints.slice(0, hints).map((h, i) => <p key={i} className="jm-hint"><Lightbulb size={14} aria-hidden="true" /> <span><strong>Step {i + 1}.</strong> {h}</span></p>)}
            {hints < challenge.hints.length && (
              <button type="button" className="jy-link" onClick={() => setHints((n) => n + 1)}>{hints === 0 ? 'Show a hint' : 'Next hint'} <ChevronRight size={14} aria-hidden="true" /></button>
            )}
            {tries >= 3 && hints >= challenge.hints.length && <p className="jm-muted">Stuck? Ask a crewmate or your coach to talk it through with you.</p>}
          </div>
        )}
        {done && (
          <details className="jm-solution" open>
            <summary>Worked solution</summary>
            <ol>{challenge.solution.map((s, i) => <li key={i}>{s}</li>)}</ol>
          </details>
        )}
        {done && <button type="button" className="jy-go" onClick={onClose}>Back to the mission <ChevronRight size={14} aria-hidden="true" /></button>}
      </div>
    </div>
  );
}
