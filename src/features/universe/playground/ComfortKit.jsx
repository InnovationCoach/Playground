import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Check, Settings2, Square, Volume2 } from 'lucide-react';
import { ACCOMMODATION_DEFAULTS, ACCOMMODATION_INFO, REFLECTION_MAX, REFLECTION_STARTERS } from './comfort.js';
import './comfort.css';

/**
 * Comfort & Focus settings and reflections for every My Universe screen. The explorer provides
 * the learner's saved values; without a provider the 2e defaults apply and nothing is saved.
 */
const ComfortContext = createContext({
  acc: ACCOMMODATION_DEFAULTS,
  setAcc: null,
  reflections: {},
  saveReflection: null
});

export const ComfortProvider = ComfortContext.Provider;
export const useComfort = () => useContext(ComfortContext);

/** True when the device asks for less motion. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches));
  useEffect(() => {
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
    if (!mq) return undefined;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/** Calm visuals: the learner's choice, or the device's reduced-motion setting. */
export function useCalmVisuals() {
  const { acc } = useComfort();
  const reduced = usePrefersReducedMotion();
  return Boolean(acc.calmVisuals || reduced);
}

export const speechAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

/**
 * Reads `text` aloud with the browser's own voice. Shown only when Read aloud is on and the
 * browser can speak. Pressing it again stops.
 */
export function ReadAloudButton({ text, label = 'Read aloud', className = '' }) {
  const { acc } = useComfort();
  const [speaking, setSpeaking] = useState(false);
  const utter = useRef(null);
  useEffect(() => () => { if (utter.current) { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } } }, []);
  if (!acc.tts || !speechAvailable() || !text) return null;
  const toggle = () => {
    try {
      window.speechSynthesis.cancel();
      if (speaking) { setSpeaking(false); utter.current = null; return; }
      const u = new window.SpeechSynthesisUtterance(String(text));
      u.rate = 0.95;
      u.onend = () => { if (utter.current === u) { setSpeaking(false); utter.current = null; } };
      utter.current = u;
      setSpeaking(true);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  };
  return (
    <button type="button" className={`cf-read ${className}`} onClick={toggle} aria-pressed={speaking}>
      {speaking ? <Square size={13} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />} {speaking ? 'Stop reading' : label}
    </button>
  );
}

/** The five Comfort & Focus switches. */
export function ComfortToggles() {
  const { acc, setAcc } = useComfort();
  const id = useId();
  return (
    <ul className="cf-list">
      {ACCOMMODATION_INFO.map((info) => (
        <li key={info.key}>
          <label className="cf-row" htmlFor={`${id}-${info.key}`}>
            <input id={`${id}-${info.key}`} type="checkbox" role="switch" checked={Boolean(acc[info.key])} disabled={!setAcc}
              onChange={(e) => setAcc?.(info.key, e.target.checked)} />
            <span className="cf-switch" aria-hidden="true"><Check size={11} /></span>
            <span><strong>{info.label}</strong><small>{info.help}</small></span>
          </label>
        </li>
      ))}
      {!setAcc && <li className="cf-muted">These settings are saved when you play inside My Universe.</li>}
    </ul>
  );
}

/** A small icon button for modal headers that opens the Comfort & Focus switches. */
export function ComfortButton({ className = '' }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrap = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <span className={`cf-pop-wrap ${className}`} ref={wrap}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}>
      <button type="button" className="cf-icon" aria-label="Comfort and focus settings" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <Settings2 size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="cf-pop" id={panelId} role="group" aria-label="Comfort and focus">
          <strong className="cf-pop-title">Comfort &amp; Focus</strong>
          <ComfortToggles />
        </div>
      )}
    </span>
  );
}

/**
 * An optional 1–2 sentence reflection with sentence starters. Saved under `reflectKey`
 * in journey.reflections.
 */
export function ReflectionBox({ reflectKey, prompt = 'What did you learn? (optional)' }) {
  const { reflections, saveReflection } = useComfort();
  const saved = reflections?.[reflectKey] || null;
  const [text, setText] = useState(saved?.text || '');
  const [done, setDone] = useState(false);
  const id = useId();
  if (!saveReflection) return null;
  const changed = text.trim() && text.trim() !== (saved?.text || '');
  return (
    <form className="cf-reflect" onSubmit={(e) => { e.preventDefault(); if (!changed) return; saveReflection(reflectKey, text); setDone(true); }}>
      <label htmlFor={id}><strong>{prompt}</strong></label>
      <div className="cf-starters" role="group" aria-label="Sentence starters">
        {REFLECTION_STARTERS.map((s) => (
          <button key={s} type="button" className="cf-chip" onClick={() => { setText((t) => (t.trim() ? `${t.trim()} ${s}` : s).slice(0, REFLECTION_MAX)); setDone(false); }}>{s}</button>
        ))}
      </div>
      <textarea id={id} rows={2} maxLength={REFLECTION_MAX} value={text} placeholder="One or two sentences…"
        onChange={(e) => { setText(e.target.value); setDone(false); }} />
      <div className="cf-reflect-row">
        <small aria-live="polite">{done ? 'Saved to your journey.' : `${text.length} / ${REFLECTION_MAX}`}</small>
        <button type="submit" className="cf-save" disabled={!changed}>{saved ? 'Update reflection' : 'Save reflection'}</button>
      </div>
    </form>
  );
}
