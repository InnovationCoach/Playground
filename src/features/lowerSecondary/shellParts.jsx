import { useEffect, useRef, useState } from 'react';

/** A disclosure menu: Escape or a click outside closes it, and focus returns to its button. */
export function Disclosure({ id, className = '', button, label, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null), trigger = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const onPointer = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [open]);
  const onBlur = (e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); };
  return <div className={`ls-disclosure ${className}`} ref={root} onBlur={onBlur}>
    <button type="button" ref={trigger} className="ls-disclosure-button" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen((v) => !v)}>{button}</button>
    {open && <div id={id} className="ls-menu" onClick={(e) => { if (e.target.closest('a, button')) setOpen(false); }}>{children}</div>}
  </div>;
}

export function Avatar({ url, name, size = 40 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  const style = { width: size, height: size };
  if (url && !broken) return <img className="ls-avatar" style={style} src={url} alt="" onError={() => setBroken(true)} />;
  return <span className="ls-avatar ls-avatar-initial" style={style} aria-hidden="true">{(name || 'L').slice(0, 1).toUpperCase()}</span>;
}
