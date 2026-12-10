import { useMemo, useState } from 'react';
import { Check, ChevronRight, Hammer, Lightbulb, RotateCcw } from 'lucide-react';
import { MATHS_BANDS, MATHS_CHALLENGES, MATHS_CREDITS, checkAnswer, setMathsBand, solveChallenge } from './mathsChallenges.js';
import { partById } from './buildBay.js';
import { StrategyClue } from './JourneyMaths.jsx';
import { MathsDiagram } from './MathsDiagram.jsx';
import { Scratchpad } from './Scratchpad.jsx';
import { ReadAloudButton } from './ComfortKit.jsx';

/**
 * Maths Lab tab: one challenge at a time (learners told us the playground can feel like
 * too much at once). Hints open one step at a time; the worked solution appears after a
 * correct answer or after all hints and two tries. A first correct answer adds practice
 * credits and unlocks a Build Bay part.
 */
export function MathsLab({ state, onChange, onBuild, notify }) {
  const band = state.mathsBand || null;
  const solved = useMemo(() => new Set(state.mathsSolved || []), [state.mathsSolved]);
  const list = MATHS_CHALLENGES.filter((c) => c.band === band);
  const firstOpen = list.find((c) => !solved.has(c.id))?.id || list[0]?.id;
  const [activeId, setActiveId] = useState(firstOpen);
  const active = list.find((c) => c.id === activeId) || list.find((c) => c.id === firstOpen);
  const [answer, setAnswer] = useState('');
  const [hintsShown, setHintsShown] = useState(0);
  const [tries, setTries] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [practice, setPractice] = useState(false); // working an already-solved problem again

  const open = (id) => { setActiveId(id); setAnswer(''); setHintsShown(0); setTries(0); setFeedback(null); setPractice(false); };

  if (!band) {
    return (
      <section className="upg-card" aria-labelledby="ml-pick">
        <h3 id="ml-pick"><span>Maths Lab: choose your level</span></h3>
        <p className="upg-muted">Short base-building problems that use Singapore maths strategies. Pick the grade you are in. You can change it later.</p>
        <div className="ml-grades" role="group" aria-label="Your grade">
          {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => {
            const b = MATHS_BANDS.find((x) => x.grades.includes(g));
            return <button key={g} type="button" className="upg-btn" onClick={() => onChange(setMathsBand(state, b.id))}>Grade {g}</button>;
          })}
        </div>
      </section>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    if (!active) return;
    const res = checkAnswer(active, answer);
    if (res.reason === 'not-a-number') { setFeedback({ kind: 'warn', text: 'Type a number, for example 42 or 8.5.' }); return; }
    if (!res.correct) {
      setTries((t) => t + 1);
      setFeedback({ kind: 'warn', text: res.nudge ? `Not yet. ${res.nudge}` : hintsShown < active.hints.length ? 'Not yet. Open the next hint and try again.' : 'Not yet. Check each step of your working.' });
      return;
    }
    const out = solveChallenge(state, active.id);
    if (out.ok) {
      onChange(out.state);
      const part = partById(active.reward);
      notify?.(`Correct! +${MATHS_CREDITS} Cr and a new part: ${part?.name}.`);
      setFeedback({ kind: 'ok', text: `Correct! You unlocked the ${part?.name} for your base.`, reward: active.reward });
    } else {
      setFeedback({ kind: 'ok', text: 'Correct again. You already have this part.' });
    }
  };

  const isSolved = active && solved.has(active.id);
  const locked = isSolved && !practice;
  const showSolution = locked || feedback?.kind === 'ok' || (tries >= 2 && hintsShown >= (active?.hints.length || 0));
  const bandLabel = MATHS_BANDS.find((b) => b.id === band)?.label;

  return (
    <>
      <section className="upg-card">
        <h3>
          <span>Maths Lab · {bandLabel}</span>
          <span className="upg-tag">{list.filter((c) => solved.has(c.id)).length}/{list.length} solved</span>
        </h3>
        <ol className="ml-list">
          {list.map((c, i) => (
            <li key={c.id}>
              <button type="button" className={`ml-item${c.id === active?.id ? ' is-active' : ''}`} aria-current={c.id === active?.id ? 'step' : undefined} onClick={() => open(c.id)}>
                <span className="ml-num" aria-hidden="true">{solved.has(c.id) ? <Check size={13} /> : i + 1}</span>
                <span className="ml-title">{c.title}</span>
                <span className="ml-reward">{partById(c.reward)?.name}</span>
              </button>
            </li>
          ))}
        </ol>
        <label className="upg-muted ml-band">
          Level:{' '}
          <select className="upg-select ml-band-select" value={band} onChange={(e) => { onChange(setMathsBand(state, e.target.value)); open(null); }}>
            {MATHS_BANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        </label>
      </section>

      {active && (
        <section className="upg-card ml-problem" aria-labelledby="ml-q">
          <div className="jm-top-tools">
            <StrategyClue key={active.id} heuristic={active.heuristic} className="upg-tag upg-tag-focus" />
            <ReadAloudButton text={`${active.story} ${active.question}`} />
            {isSolved && (
              <button type="button" className="upg-btn ml-practice" aria-pressed={practice}
                onClick={() => { setPractice((p) => !p); setAnswer(''); setHintsShown(0); setTries(0); setFeedback(null); }}>
                <RotateCcw size={13} aria-hidden="true" /> {practice ? 'Stop practising' : 'Try again / Practice'}
              </button>
            )}
          </div>
          <h3 id="ml-q"><span>{active.title}</span></h3>
          <p>{active.story}</p>
          <MathsDiagram problemId={active.id} />
          <p className="ml-question"><strong>{active.question}</strong></p>

          <form className="ml-answer" onSubmit={submit}>
            <label htmlFor="ml-input" className="upg-muted">Your answer{active.unit ? ` (${active.unit})` : ''}</label>
            <div className="ml-answer-row">
              <input id="ml-input" className="upg-select" inputMode="decimal" autoComplete="off" value={answer}
                onChange={(e) => { setAnswer(e.target.value); setFeedback(null); }} disabled={locked} />
              <button type="submit" className="upg-btn upg-btn-primary" disabled={locked || !answer.trim()}>Check</button>
            </div>
          </form>
          {feedback && <p className={`ml-feedback is-${feedback.kind}`} role="status">{feedback.text}</p>}
          {feedback?.reward && onBuild && (
            <button type="button" className="upg-btn upg-btn-primary" onClick={() => onBuild([feedback.reward])}>
              <Hammer size={14} aria-hidden="true" /> Build it in 3D now
            </button>
          )}

          {!locked && <Scratchpad key={active.id} />}
          {!locked && (
            <div className="ml-hints">
              {active.hints.slice(0, hintsShown).map((h, i) => <p key={i} className="ml-hint"><Lightbulb size={14} aria-hidden="true" /> <span><strong>Step {i + 1}.</strong> {h}</span></p>)}
              {hintsShown < active.hints.length && (
                <button type="button" className="upg-btn" onClick={() => setHintsShown((n) => n + 1)}>
                  {hintsShown === 0 ? 'Show a hint' : 'Next hint'} <ChevronRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          {showSolution && (
            <details className="ml-solution" open={feedback?.kind === 'ok'}>
              <summary>Worked solution</summary>
              <ol>{active.solution.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </details>
          )}
        </section>
      )}
    </>
  );
}
