import { useId, useRef, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react';
import { UNIT_HELP, calculate } from './calc.js';

const KEYS = [
  { k: '+', label: '+' }, { k: '−', label: '−' }, { k: '×', label: '×' }, { k: '÷', label: '÷' },
  { k: '√', label: '√' }, { k: '^', label: 'xʸ' }, { k: '(', label: '(' }, { k: ')', label: ')' }
];

/**
 * Collapsible scratchpad: a small calculator (safe parser, no eval), a notes line for working,
 * and unit-conversion reminders. Nothing here is checked or saved.
 */
export function Scratchpad() {
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState(null);
  const [notes, setNotes] = useState('');
  const [unit, setUnit] = useState(null);
  const id = useId();
  const input = useRef(null);
  const insert = (k) => { setExpr((e) => `${e}${k}`); setResult(null); input.current?.focus(); };
  const run = (e) => { e.preventDefault(); setResult(calculate(expr)); };
  return (
    <div className="sk-wrap">
      <button type="button" className="sk-toggle" aria-expanded={open} aria-controls={`${id}-pad`} onClick={() => setOpen((o) => !o)}>
        <Calculator size={14} aria-hidden="true" /> Scratchpad &amp; units {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
      </button>
      {open && (
        <div className="sk-pad" id={`${id}-pad`}>
          <form className="sk-calc" onSubmit={run}>
            <label htmlFor={`${id}-expr`} className="cd-sr">Calculation</label>
            <input id={`${id}-expr`} ref={input} value={expr} autoComplete="off" placeholder="e.g. 36 ÷ 2.5" onChange={(e) => { setExpr(e.target.value); setResult(null); }} />
            <button type="submit" className="sk-eq">=</button>
          </form>
          <div className="sk-keys" role="group" aria-label="Calculator keys">
            {KEYS.map((key) => <button key={key.k} type="button" onClick={() => insert(key.k)} aria-label={key.k === '^' ? 'to the power of' : key.k === '√' ? 'square root' : undefined}>{key.label}</button>)}
            <button type="button" onClick={() => { setExpr(''); setResult(null); }}>Clear</button>
          </div>
          <p className="sk-result" role="status">{result ? (result.error ? result.error : <>= <strong>{result.value}</strong></>) : ' '}</p>
          <label htmlFor={`${id}-notes`} className="sk-notes-label">My working (not checked)</label>
          <textarea id={`${id}-notes`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Write the steps you try…" />
          <div className="sk-units" role="group" aria-label="Unit helper">
            {UNIT_HELP.map((u) => <button key={u.id} type="button" className={unit === u.id ? 'is-on' : ''} aria-pressed={unit === u.id} onClick={() => setUnit((cur) => (cur === u.id ? null : u.id))}>{u.label}</button>)}
          </div>
          {unit && <p className="sk-unit-text">{UNIT_HELP.find((u) => u.id === unit)?.text}</p>}
        </div>
      )}
    </div>
  );
}
