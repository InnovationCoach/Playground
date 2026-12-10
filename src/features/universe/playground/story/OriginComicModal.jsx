import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Rocket, Sparkles, X } from 'lucide-react';
import { ORIGIN_COMIC_SCENES, ORIGIN_PLEDGES } from './originComic.js';
import { ReadAloudButton, useCalmVisuals } from '../ComfortKit.jsx';
import { useDialogFocus } from '../../pilot/dialogFocus.js';
import './originComic.css';

/**
 * Custom illustrated comic-book SVG panels for the 2060 Origin Story.
 * Crisp at every screen resolution, instant load, zero external asset risk,
 * and completely still when Calm Visuals / reduced motion is active.
 */
function OriginSceneArt({ art, motion }) {
  const uid = useId().replace(/:/g, '');
  const g = (name) => `${name}-${uid}`;
  const anim = motion ? ' oc-anim' : '';

  return (
    <svg
      className={`oc-svg oc-svg-${art}${anim}`}
      viewBox="0 0 640 280"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={g('space')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#04081a" />
          <stop offset="55%" stopColor="#0d1b3e" />
          <stop offset="100%" stopColor="#1b1442" />
        </linearGradient>
        <radialGradient id={g('earth')} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#60d5ff" />
          <stop offset="48%" stopColor="#1d74d8" />
          <stop offset="85%" stopColor="#0c2d6b" />
          <stop offset="100%" stopColor="#041130" />
        </radialGradient>
        <radialGradient id={g('earthGlow')} cx="50%" cy="50%" r="50%">
          <stop offset="68%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('plume')} x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.85" />
          <stop offset="85%" stopColor="#fde047" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id={g('stormSky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#081b2e" />
          <stop offset="52%" stopColor="#164e63" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <pattern id={g('halftone')} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.85" fill="#ffffff" fillOpacity="0.06" />
        </pattern>
      </defs>

      <rect width="640" height="280" fill={`url(#${g('space')})`} />

      {/* Shared starfield */}
      {[
        [34, 28, 1.4], [88, 54, 1.1], [150, 22, 1.6], [220, 44, 1.0], [312, 19, 1.5],
        [410, 38, 1.3], [492, 24, 1.7], [566, 52, 1.2], [612, 30, 1.4], [64, 118, 1.1],
        [540, 112, 1.3], [596, 146, 1.2], [28, 212, 1.2], [608, 232, 1.5]
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e2e8f0" opacity="0.85" className="oc-star" />
      ))}

      {/* SCENE 1: EARTH 2025-2045 ORBITAL SHIPYARD */}
      {art === 'earth-shipyard' && (
        <>
          {/* Sun rim behind Earth */}
          <circle cx="215" cy="186" r="158" fill={`url(#${g('earthGlow')})`} />
          {/* Earth globe */}
          <circle cx="215" cy="210" r="136" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2.5" />
          {/* Stylized continents */}
          <path d="M126 160 Q158 138 194 152 Q218 164 202 192 Q178 214 150 206 Q128 190 126 160Z" fill="#22c55e" opacity="0.82" />
          <path d="M236 126 Q274 118 308 148 Q316 178 286 196 Q256 194 240 166Z" fill="#34d399" opacity="0.78" />
          <path d="M180 232 Q226 218 274 238 Q284 268 242 276 Q190 272 180 232Z" fill="#16a34a" opacity="0.72" />
          {/* Swirling white cloud bands */}
          <path d="M104 176 Q180 156 266 176" stroke="#f8fafc" strokeWidth="7" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M148 212 Q220 198 312 216" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" opacity="0.45" fill="none" />
          <text x="152" y="256" className="oc-map-tag">EARTH · 2025</text>

          {/* Orbital SPARK Shipyard Ring + Pathfinder hull */}
          <g className="oc-float">
            <ellipse cx="448" cy="118" rx="126" ry="34" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="10 6" opacity="0.85" />
            <ellipse cx="448" cy="118" rx="94" ry="24" fill="none" stroke="#a3e635" strokeWidth="2" opacity="0.65" />
            {/* Pathfinder ship silhouette under construction */}
            <g transform="translate(448 114)">
              <polygon points="-58,8 26,-16 74,-2 26,18 -58,14" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
              <polygon points="-24,-4 22,-11 46,-2 20,7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-46" y="-22" width="38" height="10" rx="2" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-46" y="18" width="38" height="10" rx="2" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.5" />
              <circle cx="34" cy="-2" r="5" fill="#a3e635" />
            </g>
            {/* Collaboration beacons around ring (Science, Design, Health, AI) */}
            {[
              [344, 100, '#22c55e', 'SCIENCE'],
              [446, 74, '#f472b6', 'DESIGN'],
              [552, 102, '#f43f5e', 'HEALTH'],
              [450, 166, '#22d3ee', 'ETHICAL AI']
            ].map(([bx, by, col, lbl]) => (
              <g key={lbl}>
                <circle cx={bx} cy={by} r="6" fill={col} stroke="#ffffff" strokeWidth="1.5" />
                <text x={bx} y={by - 10} textAnchor="middle" className="oc-chip-lbl">{lbl}</text>
              </g>
            ))}
          </g>
        </>
      )}

      {/* SCENE 2: 2045 DEPARTURE — EARTH SHRINKING BEHIND PATHFINDER */}
      {art === 'earth-departure' && (
        <>
          {/* Glowing Milky Way diagonal ribbon */}
          <path d="M-20 250 Q260 150 660 40" stroke="#818cf8" strokeWidth="68" strokeOpacity="0.16" fill="none" />
          <path d="M-20 250 Q260 150 660 40" stroke="#38bdf8" strokeWidth="24" strokeOpacity="0.14" fill="none" />

          {/* Earth behind the ship (left side) */}
          <circle cx="116" cy="184" r="76" fill={`url(#${g('earthGlow')})`} />
          <circle cx="116" cy="184" r="54" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2" />
          <path d="M88 164 Q108 154 128 168 Q134 184 114 196 Q94 192 88 164Z" fill="#22c55e" opacity="0.82" />
          <path d="M128 182 Q148 176 156 196 Q142 214 126 206Z" fill="#34d399" opacity="0.75" />
          <path d="M74 182 Q116 170 162 184" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.55" fill="none" />
          {/* Tiny Moon */}
          <circle cx="196" cy="134" r="11" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
          <text x="116" y="256" textAnchor="middle" className="oc-map-tag">EARTH · DEPARTURE 2045</text>

          {/* Fusion exhaust plume + Pathfinder racing outward */}
          <g className="oc-fly">
            <polygon points="184,164 416,96 426,120 184,174" fill={`url(#${g('plume')})`} opacity="0.9" />
            <g transform="translate(454 102) rotate(-14)">
              <polygon points="-70,-12 34,-22 86,0 34,22 -70,12" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
              <polygon points="-24,-10 30,-14 58,0 30,14 -24,10" fill="#0284c7" stroke="#0f172a" strokeWidth="1.5" />
              <polygon points="-58,-14 -24,-38 -6,-14" fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
              <polygon points="-58,14 -24,38 -6,14" fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
              <circle cx="24" cy="0" r="6" fill="#a3e635" />
              <text x="-8" y="4" textAnchor="middle" className="oc-ship-mark">SPARK</text>
            </g>
          </g>
        </>
      )}

      {/* SCENE 3: YEAR 2060 — 15 YEARS BEYOND EARTH (BRIDGE STAR CHART) */}
      {art === 'bridge-2060' && (
        <>
          {/* Bridge holographic grid */}
          <g stroke="#38bdf8" strokeOpacity="0.16" strokeWidth="1">
            {[40, 90, 140, 190, 240].map((y) => <line key={y} x1="0" y1={y} x2="640" y2={y} />)}
            {[80, 160, 240, 320, 400, 480, 560].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="280" />)}
          </g>
          {/* Spiral arm glow */}
          <path d="M58 214 Q230 172 340 132 T548 86" stroke="#a78bfa" strokeWidth="36" strokeOpacity="0.16" fill="none" />
          {/* 15-Year voyage trajectory arc */}
          <path d="M96 202 Q265 110 518 104" stroke="#a3e635" strokeWidth="3.5" strokeDasharray="9 6" fill="none" className="oc-route" />

          {/* Origin: Earth (15 years behind!) */}
          <circle cx="96" cy="202" r="14" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2" />
          <text x="96" y="232" textAnchor="middle" className="oc-map-tag">EARTH (2045)</text>

          {/* Elapsed counter pill in middle */}
          <g transform="translate(298 118)">
            <rect x="-86" y="-22" width="172" height="44" rx="10" fill="#0f172a" fillOpacity="0.9" stroke="#a3e635" strokeWidth="2" />
            <text x="0" y="-2" textAnchor="middle" className="oc-year-big">YEAR 2060</text>
            <text x="0" y="14" textAnchor="middle" className="oc-year-sub">15 YEARS SINCE EARTH</text>
          </g>

          {/* Destination lock: Kepler-22 b (Thalassa) */}
          <g transform="translate(520 104)">
            <circle r="44" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" className="oc-pulse" />
            <circle r="28" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="2.5" />
            <path d="M-20 -6 Q0 -16 20 -2" stroke="#bae6fd" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />
            <path d="M-16 10 Q4 2 22 10" stroke="#5eead4" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.8" />
            <text x="0" y="54" textAnchor="middle" className="oc-map-tag">KEPLER-22 b · 635 LY</text>
            <text x="0" y="68" textAnchor="middle" className="oc-chip-lbl">2.06 g OCEAN WORLD</text>
          </g>
        </>
      )}

      {/* SCENE 4: THALASSA APPROACH — FIRST MISSION */}
      {art === 'thalassa-approach' && (
        <>
          <rect width="640" height="280" fill={`url(#${g('stormSky')})`} />
          {/* Warm Sun-like star Kepler-22 */}
          <circle cx="516" cy="78" r="34" fill="#fef08a" opacity="0.92" />
          <circle cx="516" cy="78" r="52" fill="#fde047" opacity="0.22" />
          {/* Dramatic storm clouds */}
          <g fill="#0f172a" opacity="0.78">
            <ellipse cx="110" cy="64" rx="115" ry="34" />
            <ellipse cx="258" cy="54" rx="108" ry="36" />
            <ellipse cx="386" cy="72" rx="92" ry="28" />
          </g>
          {/* Lightning bolt */}
          <path d="M188 84 L172 130 L188 130 L174 172" stroke="#fde047" strokeWidth="4" fill="none" strokeLinecap="round" className="oc-bolt" />
          {/* Deep turquoise super-Earth ocean */}
          <path d="M0 186 Q80 172 160 186 T320 184 T480 188 T640 182 V280 H0Z" fill="#0e7490" />
          <path d="M0 212 Q90 200 180 212 T360 210 T540 214 T640 208 V280 H0Z" fill="#083344" />
          {/* Coastal landing pad + glowing beacon */}
          <g transform="translate(420 198)">
            <ellipse cx="0" cy="14" rx="84" ry="18" fill="#1e293b" stroke="#a3e635" strokeWidth="2.5" />
            <ellipse cx="0" cy="14" rx="50" ry="10" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x="0" y="18" textAnchor="middle" className="oc-chip-lbl">THALASSA PAD</text>
          </g>
          {/* Pathfinder descending */}
          <g transform="translate(362 114) rotate(12)" className="oc-float">
            <polygon points="-44,-8 22,-14 54,0 22,14 -44,8" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.2" />
            <polygon points="-14,-6 18,-9 36,0 18,9 -14,6" fill="#38bdf8" />
            <circle cx="14" cy="0" r="4" fill="#a3e635" />
          </g>
        </>
      )}

      {/* Subtle graphic-novel halftone overlay */}
      <rect width="640" height="280" fill={`url(#${g('halftone')})`} />
    </svg>
  );
}

export function OriginComicModal({ motion = true, initialPledge = null, onLaunchMission, onSkip }) {
  const calm = useCalmVisuals();
  const effectiveMotion = motion && !calm;
  const [index, setIndex] = useState(0);
  const [pledge, setPledge] = useState(initialPledge || ORIGIN_PLEDGES[0].id);
  const dialogRef = useRef(null);
  const headingRef = useRef(null);

  const scene = ORIGIN_COMIC_SCENES[index];
  const isFirst = index === 0;
  const isLast = index === ORIGIN_COMIC_SCENES.length - 1;

  const onDialogKeyDown = useDialogFocus(dialogRef, () => onSkip?.(pledge), headingRef);

  useEffect(() => {
    headingRef.current?.focus();
  }, [index]);

  const handleKeyDown = (e) => {
    onDialogKeyDown(e);
    if (e.defaultPrevented) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' && !isLast) {
      e.preventDefault();
      setIndex((i) => Math.min(ORIGIN_COMIC_SCENES.length - 1, i + 1));
    } else if (e.key === 'ArrowLeft' && !isFirst) {
      e.preventDefault();
      setIndex((i) => Math.max(0, i - 1));
    }
  };

  const readText = [
    `${scene.era}. ${scene.title}.`,
    scene.narrator,
    ...(scene.dialogue || []).map((d) => `${d.who}, ${d.role}, says: ${d.line}`)
  ].join(' ');

  return (
    <div
      className={`oc-backdrop${effectiveMotion ? '' : ' is-calm'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="oc-title"
      onKeyDown={handleKeyDown}
    >
      <div className="oc-card" ref={dialogRef}>
        <header className="oc-head">
          <div className="oc-head-meta">
            <span className="oc-era-pill">
              <Sparkles size={13} aria-hidden="true" />
              {scene.era}
            </span>
            <span className="oc-page-num" aria-live="polite">
              Panel {index + 1} of {ORIGIN_COMIC_SCENES.length}
            </span>
          </div>
          <div className="oc-head-actions">
            <ReadAloudButton text={readText} label="Read panel" />
            <button
              type="button"
              className="oc-close"
              onClick={() => onSkip?.(pledge)}
              aria-label="Skip origin story"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <h2 id="oc-title" className="oc-title" ref={headingRef} tabIndex={-1}>
          {scene.title}
        </h2>

        <figure className="oc-panel">
          <span className="oc-sr">{scene.alt}</span>
          <OriginSceneArt art={scene.art} motion={effectiveMotion} />
          {scene.sfx && (
            <span className="oc-sfx" aria-hidden="true">
              {scene.sfx}
            </span>
          )}
          <figcaption className="oc-narrator">{scene.narrator}</figcaption>
        </figure>

        {scene.dialogue?.length > 0 && (
          <div className="oc-bubbles">
            {scene.dialogue.map((d) => (
              <div key={`${d.who}-${d.line}`} className="oc-bubble" style={{ '--role-c': d.color }}>
                <span className="oc-speaker">
                  <strong>{d.who}</strong> · <span>{d.role}</span>
                </span>
                <p>“{d.line}”</p>
              </div>
            ))}
          </div>
        )}

        {scene.interactivePledge && (
          <fieldset className="oc-pledge-group">
            <legend>Choose your 2060 crew pledge:</legend>
            <div className="oc-pledge-grid">
              {ORIGIN_PLEDGES.map((p) => {
                const selected = pledge === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    className={`oc-pledge-btn${selected ? ' is-selected' : ''}`}
                    style={{ '--pledge-c': p.color }}
                    onClick={() => setPledge(p.id)}
                  >
                    <strong>{p.label}</strong>
                    <span>{p.roleHint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <footer className="oc-foot">
          <div className="oc-dots" role="tablist" aria-label="Origin comic panels">
            {ORIGIN_COMIC_SCENES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Panel ${i + 1}: ${s.title}`}
                className={`oc-dot${i === index ? ' is-active' : i < index ? ' is-done' : ''}`}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>

          <div className="oc-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="oc-btn oc-btn-ghost"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Back
              </button>
            )}
            {!isLast ? (
              <button
                type="button"
                className="oc-btn oc-btn-primary"
                onClick={() => setIndex((i) => Math.min(ORIGIN_COMIC_SCENES.length - 1, i + 1))}
              >
                Next panel
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="oc-btn oc-btn-launch"
                onClick={() => onLaunchMission?.(pledge)}
              >
                <Rocket size={16} aria-hidden="true" />
                Launch First Mission
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
