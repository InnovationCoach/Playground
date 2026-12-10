import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Wrench } from 'lucide-react';
import { ComfortToggles } from './ComfortKit.jsx';

/**
 * The explorer's "Tools" menu: everything that is not one of the four main actions.
 * `items`: [{ id, label, icon, onSelect, className?, pressed? }]. A Comfort & Focus section
 * opens inside the menu. Closes on Escape, on a click outside, and after choosing an item.
 */
export function ToolsMenu({ items }) {
  const [open, setOpen] = useState(false);
  const [comfort, setComfort] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (wrap.current && !wrap.current.contains(e.target)) { setOpen(false); setComfort(false); } };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const close = (refocus = true) => { setOpen(false); setComfort(false); if (refocus) btn.current?.focus(); };
  return (
    <div className="mx-tools" ref={wrap} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(); } }}>
      <button type="button" ref={btn} className="mx-tools-btn" aria-expanded={open} aria-controls={id} onClick={() => (open ? close(false) : setOpen(true))}>
        <Wrench size={15} aria-hidden="true" />Tools<ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="mx-tools-panel" id={id} role="group" aria-label="Tools">
          <ul>
            {items.map((it) => {
              const Icon = it.icon;
              if (it.id === 'comfort') {
                return (
                  <li key={it.id}>
                    <button type="button" className="mx-tools-item" aria-expanded={comfort} onClick={() => setComfort((c) => !c)}>
                      {Icon && <Icon size={15} aria-hidden="true" />}{it.label}
                    </button>
                    {comfort && <div className="mx-tools-comfort"><ComfortToggles /></div>}
                  </li>
                );
              }
              return (
                <li key={it.id}>
                  <button type="button" className={`mx-tools-item ${it.className || ''}`} aria-pressed={it.pressed}
                    onClick={() => { close(false); it.onSelect(); }}>
                    {Icon && <Icon size={15} aria-hidden="true" />}{it.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
