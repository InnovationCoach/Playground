import { Info } from 'lucide-react';
import { ReadAloudButton } from '../playground/ComfortKit.jsx';
import { archiveUrl, dataBadge, telemetryChips, telemetrySpeech } from './realAstronomy.js';
import './nasaTelemetry.css';

/**
 * "Real NASA Data" strip for a planet's `astronomy` block. Renders nothing when
 * the catalog has no astronomy data for this planet.
 *
 * Honesty rule: Milky Way worlds say "Confirmed NASA Exoplanet"; worlds in the
 * other three galaxies say "NASA Physical Analog" and explain why (analogNote).
 */
export function NasaTelemetryStrip({ astronomy, compact = false, headingLevel = 3 }) {
  const badge = dataBadge(astronomy);
  if (!badge) return null;
  const chips = telemetryChips(astronomy);
  const url = archiveUrl(astronomy);
  const Heading = `h${Math.min(6, Math.max(2, headingLevel))}`;
  return (
    <section className={`nasa-strip${compact ? ' is-compact' : ''}${badge.analog ? ' is-analog' : ' is-confirmed'}`} aria-label="Real NASA data">
      <div className="nasa-head">
        <Heading className="nasa-title">Real NASA Data</Heading>
        <span className="nasa-pill" data-mode={badge.mode}>{compact ? badge.short : badge.label}</span>
        {astronomy.nasaPlanet && <span className="nasa-name"><strong>{astronomy.nasaPlanet}</strong>{astronomy.nasaHost && <> · star {astronomy.nasaHost}</>}</span>}
        <ReadAloudButton text={telemetrySpeech(astronomy)} label="Read the data" className="nasa-read" />
      </div>
      {badge.analog && (
        <details className="nasa-why">
          <summary><Info size={13} aria-hidden="true" /> Why an analog?</summary>
          <p>{badge.note || 'No telescope can yet see single planets in other galaxies, so this world borrows the measurements of a confirmed Milky Way exoplanet.'}</p>
        </details>
      )}
      {chips.length > 0 && (
        <ul className="nasa-chips">
          {chips.map((c) => (
            <li key={c.id} className="nasa-chip" data-chip={c.id}>
              <span className="nasa-chip-label">{c.label}</span>
              <span className="nasa-chip-value">{c.value}</span>
              {c.detail && <span className="nasa-chip-detail">{c.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {url && (
        <a className="nasa-cite" href={url} target="_blank" rel="noopener noreferrer">
          Verify on NASA Exoplanet Archive ↗<span className="nasa-sr"> (opens in a new tab)</span>
        </a>
      )}
    </section>
  );
}
