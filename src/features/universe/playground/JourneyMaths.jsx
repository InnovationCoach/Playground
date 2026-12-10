import { useRef, useState } from 'react';
import { Check, ChevronRight, Eye, Hammer, Lightbulb, RefreshCw, Sigma, X } from 'lucide-react';
import { checkAnswer } from './mathsChallenges.js';
import { freshVersionOf } from './mathsFresh.js';
import { stepFacts } from './planetMissions.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { ComfortButton, ReadAloudButton, useComfort } from './ComfortKit.jsx';
import { MathsDiagram } from './MathsDiagram.jsx';
import { Scratchpad } from './Scratchpad.jsx';
import './journey.css';

/** The strategy name, hidden behind a button when the learner wants to find the method first. */
export function StrategyClue({ heuristic, className = 'jm-tag' }) {
  const { acc } = useComfort();
  const [shown, setShown] = useState(false);
  if (!heuristic) return null;
  if (acc.hideStrategySpoilers === false || shown) return <span className={className}>Strategy: {heuristic}</span>;
  return <button type="button" className="jm-clue" onClick={() => setShown(true)}><Eye size={13} aria-hidden="true" /> Show strategy clue</button>;
}

/** Wrong tries (with every hint shown) before the worked solution is offered. */
export const STUCK_TRIES = 3;
/** Wrong tries on the fresh version before its own worked solution shows. */
export const FRESH_TRIES = 2;

/**
 * One maths problem: strategy clue, picture, question, answer box, hints one at a time, and the
 * worked solution once it is solved. If the learner is stuck (3 wrong tries after every hint) they
 * can see the worked solution and then solve a fresh version with new numbers, which clears the
 * step. If the fresh version is hard too, its solution shows and the original opens again, so
 * there is no dead end. Used by the checkpoint window and by planet missions.
 */
export function MathsProblem({ problem, solved = false, onSolve, okText = 'Correct! Checkpoint cleared.' }) {
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(solved ? { kind: 'ok', text: 'Solved.' } : null);
  const [hints, setHints] = useState(0);
  const [tries, setTries] = useState(0);
  const [revealed, setRevealed] = useState(false); // worked solution of the original shown
  const [retryMain, setRetryMain] = useState(false); // original open again after the fresh version
  const fresh = freshVersionOf(problem);
  const [freshOn, setFreshOn] = useState(false);
  const [freshAnswer, setFreshAnswer] = useState('');
  const [freshTries, setFreshTries] = useState(0);
  const [freshFeedback, setFreshFeedback] = useState(null);
  const done = solved || feedback?.kind === 'ok' || freshFeedback?.kind === 'ok';
  const stuck = !done && !revealed && tries >= STUCK_TRIES && hints >= problem.hints.length;
  const mainLocked = done || (revealed && !retryMain);
  const freshRevealed = freshOn && freshTries >= FRESH_TRIES && freshFeedback?.kind !== 'ok';

  const submit = (e) => {
    e.preventDefault();
    const res = checkAnswer(problem, answer);
    if (res.reason === 'not-a-number') { setFeedback({ kind: 'warn', text: 'Type a number, for example 42.' }); return; }
    if (res.correct) { setFeedback({ kind: 'ok', text: okText }); onSolve?.(problem.id); return; }
    setTries((t) => t + 1);
    // A targeted nudge (a known slip, or the right number in the wrong units) beats a generic "not yet".
    setFeedback({ kind: 'no', text: res.nudge ? `Not yet. ${res.nudge}` : hints < problem.hints.length ? 'Not yet. Try a hint.' : 'Not yet. Check each step again.' });
  };
  const submitFresh = (e) => {
    e.preventDefault();
    const res = checkAnswer(fresh, freshAnswer);
    if (res.reason === 'not-a-number') { setFreshFeedback({ kind: 'warn', text: 'Type a number, for example 42.' }); return; }
    if (res.correct) { setFreshFeedback({ kind: 'ok', text: `${okText} You used the method on new numbers.` }); onSolve?.(problem.id); return; }
    setFreshTries((t) => t + 1);
    setFreshFeedback({ kind: 'no', text: res.nudge ? `Not yet. ${res.nudge}` : 'Not yet. Follow the same steps as the worked solution, with the new numbers.' });
  };
  const reveal = () => { setRevealed(true); setFeedback(null); if (!fresh) setRetryMain(true); };
  const backToOriginal = () => { setFreshOn(false); setRetryMain(true); setAnswer(''); setFeedback(null); };

  return (
    <>
      <div className="jm-top-tools">
        <StrategyClue heuristic={problem.heuristic} />
        <ReadAloudButton text={[problem.story, problem.question].filter(Boolean).join(' ')} />
      </div>
      {problem.story && <p>{problem.story}</p>}
      <MathsDiagram problemId={problem.id} />
      <p className="jm-question"><strong>{problem.question}</strong></p>
      <form className="jm-answer" onSubmit={submit}>
        <label htmlFor="jm-input">Your answer{problem.unit ? ` (${problem.unit})` : ''}</label>
        <div className="jm-row">
          <input id="jm-input" inputMode="decimal" autoComplete="off" value={answer} disabled={mainLocked}
            onChange={(e) => { setAnswer(e.target.value); if (feedback?.kind !== 'ok') setFeedback(null); }} />
          <button type="submit" className="jy-go" disabled={mainLocked || !answer.trim()}>Check</button>
        </div>
      </form>
      {feedback && <p className={`jm-feedback is-${feedback.kind}`} role="status">{feedback.kind === 'ok' && <Check size={14} aria-hidden="true" />} {feedback.text}</p>}
      {!done && !revealed && (
        <div className="jm-hints">
          {problem.hints.slice(0, hints).map((h, i) => <p key={i} className="jm-hint"><Lightbulb size={14} aria-hidden="true" /> <span><strong>Step {i + 1}.</strong> {h}</span></p>)}
          {hints < problem.hints.length && (
            <button type="button" className="jy-link" onClick={() => setHints((n) => n + 1)}>{hints === 0 ? 'Show a hint' : 'Next hint'} <ChevronRight size={14} aria-hidden="true" /></button>
          )}
          {stuck && (
            <button type="button" className="jy-go jm-recover" onClick={reveal}>
              <Eye size={14} aria-hidden="true" /> {fresh ? 'See worked solution & try a fresh version' : 'See the worked solution'}
            </button>
          )}
        </div>
      )}
      {!done && <Scratchpad />}
      {(done || revealed) && (
        <details className="jm-solution" open>
          <summary>Worked solution</summary>
          <ol>{problem.solution.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </details>
      )}
      {revealed && !done && !freshOn && fresh && !retryMain && (
        <div className="jm-fresh-cta">
          <p>Read each step. Then show you can do it with new numbers.</p>
          <button type="button" className="jy-go" onClick={() => setFreshOn(true)}><RefreshCw size={14} aria-hidden="true" /> Try a fresh version</button>
        </div>
      )}
      {revealed && retryMain && !done && <p className="jm-muted">Now solve it yourself, step by step. Your answer box is open again.</p>}
      {freshOn && (
        <section className="jm-fresh" aria-labelledby="jm-fresh-h">
          <h3 id="jm-fresh-h"><RefreshCw size={14} aria-hidden="true" /> Fresh version: same method, new numbers</h3>
          {fresh.story && <p>{fresh.story}</p>}
          <p className="jm-question"><strong>{fresh.question}</strong></p>
          <ReadAloudButton text={[fresh.story, fresh.question].filter(Boolean).join(' ')} />
          <form className="jm-answer" onSubmit={submitFresh}>
            <label htmlFor="jm-fresh-input">Your answer{fresh.unit ? ` (${fresh.unit})` : ''}</label>
            <div className="jm-row">
              <input id="jm-fresh-input" inputMode="decimal" autoComplete="off" value={freshAnswer} disabled={done || freshRevealed}
                onChange={(e) => { setFreshAnswer(e.target.value); if (freshFeedback?.kind !== 'ok') setFreshFeedback(null); }} />
              <button type="submit" className="jy-go" disabled={done || freshRevealed || !freshAnswer.trim()}>Check</button>
            </div>
          </form>
          {freshFeedback && <p className={`jm-feedback is-${freshFeedback.kind}`} role="status">{freshFeedback.kind === 'ok' && <Check size={14} aria-hidden="true" />} {freshFeedback.text}</p>}
          {freshRevealed && (
            <>
              <details className="jm-solution" open>
                <summary>Worked solution for the fresh version</summary>
                <ol>{fresh.solution.map((s, i) => <li key={i}>{s}</li>)}</ol>
              </details>
              <button type="button" className="jy-go" onClick={backToOriginal}>Try the original again <ChevronRight size={14} aria-hidden="true" /></button>
            </>
          )}
        </section>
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
          <ComfortButton />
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
  const needed = stepFacts(step.id);

  return (
    <div className="jm-overlay" role="dialog" aria-modal="true" aria-labelledby="pm-title" ref={dialogRef} onKeyDown={onKey}>
      <div className="jm-card pm-card">
        <header className="jm-head">
          <div>
            <span className="jy-eyebrow"><Sigma size={13} aria-hidden="true" /> Planet mission · {mission.place} · {mission.grade}</span>
            <h2 id="pm-title">{mission.title}</h2>
          </div>
          <ComfortButton />
          <button type="button" className="jy-icon" ref={closeRef} onClick={onClose} aria-label="Close planet mission"><X size={16} aria-hidden="true" /></button>
        </header>
        <p>{mission.brief} <ReadAloudButton text={`${mission.brief} ${mission.facts.join(' ')}`} label="Read the brief" /></p>
        <ul className={`pm-facts${needed.length ? ' has-focus' : ''}`} aria-label="Mission data">
          {mission.facts.map((f, i) => {
            const use = needed.includes(i);
            return <li key={f} className={needed.length ? (use ? 'is-needed' : 'is-dim') : undefined}>{use && <span className="cd-sr">Needed for this step: </span>}{f}</li>;
          })}
        </ul>
        {needed.length > 0 && <p className="pm-facts-note">Highlighted: the facts you need for step {at + 1}.</p>}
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
