import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Rocket, X, XCircle, Zap } from 'lucide-react';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { READINESS_KINDS, checkReadiness, readinessFor } from './readiness.js';
import { ComfortButton, ReadAloudButton } from './ComfortKit.jsx';
import './journey.css';

/**
 * Galaxy Readiness Challenge: three problems at the galaxy's level. All three right opens the
 * galaxy now (the caller records journey.compacted). A miss shows which problems to look at again,
 * without the answers, so the learner can try again.
 */
export function ReadinessChallenge({ galaxyId, galaxyName, grades, onPass, onClose }) {
  const items = readinessFor(galaxyId) || [];
  const dialogRef = useRef(null);
  const headRef = useRef(null);
  const onKey = useDialogFocus(dialogRef, onClose, headRef);
  useEffect(() => { headRef.current?.focus(); }, []);
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState(null); // { passed, results }
  const [kept, setKept] = useState(() => new Set()); // right on an earlier try
  const passed = marked?.passed;
  const locked = (id) => passed || kept.has(id) || Boolean(marked?.results[id]);
  const ready = items.every((it) => locked(it.id) || String(answers[it.id] ?? '').trim() !== '');

  const submit = (e) => {
    e.preventDefault();
    const res = checkReadiness(galaxyId, answers);
    setMarked(res);
    if (res.passed) onPass?.(galaxyId);
  };
  const again = () => {
    const right = new Set(Object.entries(marked?.results || {}).filter(([, ok]) => ok).map(([id]) => id));
    setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => right.has(id))));
    setKept(right);
    setMarked(null);
  };
  const right = marked ? Object.values(marked.results).filter(Boolean).length : 0;

  return (
    <div className="jm-overlay" role="dialog" aria-modal="true" aria-labelledby="rc-title" ref={dialogRef} onKeyDown={onKey}>
      <form className="jm-card rc-card" onSubmit={submit}>
        <header className="jm-head">
          <div>
            <span className="jy-eyebrow"><Zap size={13} aria-hidden="true" /> Readiness Challenge · {grades}</span>
            <h2 id="rc-title" ref={headRef} tabIndex={-1}>Test out into {galaxyName}</h2>
          </div>
          <ComfortButton />
          <button type="button" className="jy-icon" onClick={onClose} aria-label="Close Readiness Challenge"><X size={16} aria-hidden="true" /></button>
        </header>
        <p>Already confident at this level? Get all three right and {galaxyName} opens now, with a Fast-Track Explorer badge. Earlier galaxies stay open to play any time.</p>
        <ol className="rc-items">
          {items.map((it, i) => {
            const ok = marked ? marked.results[it.id] : kept.has(it.id) || undefined;
            return (
              <li key={it.id} className={`rc-item${ok ? ' is-ok' : marked && ok === false ? ' is-no' : ''}`}>
                <span className="jm-tag">{i + 1}. {READINESS_KINDS[it.kind]}</span>
                <p className="jm-question"><strong>{it.prompt}</strong></p>
                <ReadAloudButton text={it.prompt} />
                {it.type === 'choice' ? (
                  <fieldset className="rc-choices" disabled={locked(it.id)}>
                    <legend className="cd-sr">Choose one</legend>
                    {it.options.map((opt, k) => (
                      <label key={opt} className={`rc-choice${String(answers[it.id]) === String(k) ? ' is-picked' : ''}`}>
                        <input type="radio" name={it.id} value={k} checked={String(answers[it.id]) === String(k)}
                          onChange={() => setAnswers((a) => ({ ...a, [it.id]: String(k) }))} /> {opt}
                      </label>
                    ))}
                  </fieldset>
                ) : (
                  <div className="jm-row">
                    <label className="cd-sr" htmlFor={`rc-${it.id}`}>Your answer{it.unit ? ` (${it.unit})` : ''}</label>
                    <input id={`rc-${it.id}`} inputMode="decimal" autoComplete="off" value={answers[it.id] ?? ''} disabled={locked(it.id)}
                      placeholder={it.unit ? `Answer in ${it.unit}` : 'Your answer'}
                      onChange={(e) => setAnswers((a) => ({ ...a, [it.id]: e.target.value }))} />
                  </div>
                )}
                {ok && <p className="jm-feedback is-ok"><Check size={14} aria-hidden="true" /> Right.{passed ? ` ${it.why}` : ''}</p>}
                {marked && ok === false && <p className="jm-feedback is-no"><XCircle size={14} aria-hidden="true" /> Not this one yet. Check it again.</p>}
              </li>
            );
          })}
        </ol>
        <div className="pm-actions" role="status">
          {passed ? (
            <>
              <p className="jm-feedback is-ok"><Rocket size={14} aria-hidden="true" /> All three right. {galaxyName} is open. Fast-Track Explorer!</p>
              <button type="button" className="jy-go" onClick={onClose}>Go to {galaxyName} <ChevronRight size={14} aria-hidden="true" /></button>
            </>
          ) : marked ? (
            <>
              <p className="jm-feedback is-no">{right} of {items.length} right. {galaxyName} opens when all three are right.</p>
              <button type="button" className="jy-go" onClick={again}>Try the others again</button>
            </>
          ) : (
            <button type="submit" className="jy-go" disabled={!ready}>Check my answers <ChevronRight size={14} aria-hidden="true" /></button>
          )}
        </div>
      </form>
    </div>
  );
}
