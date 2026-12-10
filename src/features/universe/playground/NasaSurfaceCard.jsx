import { useId, useState } from 'react';
import { ChevronDown, ExternalLink, Satellite, Zap } from 'lucide-react';
import { ReadAloudButton } from './ComfortKit.jsx';
import { factsSpeech, flareBanner, surfaceFacts } from './surfaceFacts.js';
import './nasaSurface.css';

/**
 * "Why this surface looks like this (NASA Data)": a collapsed button that opens the planet's
 * real measurements, the honesty note and a public-domain NASA Image Library field reference.
 * Renders nothing when the catalog has no surface profile for the planet.
 */
export function NasaSurfaceCard({ astronomy, spaceWeather = null, className = '', defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [thumbOk, setThumbOk] = useState(true);
  const id = useId();
  const sf = surfaceFacts(astronomy);
  if (!sf) return null;
  const flare = flareBanner(sf, spaceWeather);
  const a = sf.analog;
  return (
    <section className={`nsf ${className}`} aria-label="NASA surface model">
      {flare && <p className="nsf-flare" role="status"><Zap size={13} aria-hidden="true" /> {flare}</p>}
      <button type="button" className="nsf-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <Satellite size={14} aria-hidden="true" /> Why this surface looks like this (NASA Data)
        <ChevronDown size={14} aria-hidden="true" className={open ? 'is-open' : ''} />
      </button>
      {open && <div className="nsf-card" id={id}>
        <h3>{sf.label}</h3>
        <ul className="nsf-facts">{sf.facts.map((f) => <li key={f.id}><b>{f.label}</b> {f.text}</li>)}</ul>
        <p className="nsf-note">{sf.note}</p>
        {a && (a.world || a.page) && <figure className="nsf-ref">
          {a.thumb && thumbOk && <img src={a.thumb} alt={a.title ? `NASA image: ${a.title}` : 'NASA field reference image'} loading="lazy" width="120" height="90" onError={() => setThumbOk(false)} />}
          <figcaption>
            <strong>NASA Field Reference: {a.world}</strong>
            {a.reason && <span>{a.reason}</span>}
            <small>Credit: {a.credit}</small>
            {a.page && <a href={a.page} target="_blank" rel="noopener noreferrer">View on NASA Images <ExternalLink size={12} aria-hidden="true" /><span className="nsf-sr"> (opens in a new tab)</span></a>}
          </figcaption>
        </figure>}
        <ReadAloudButton text={factsSpeech(sf)} label="Read these facts aloud" />
      </div>}
    </section>
  );
}
