import { useEffect, useId, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  FlaskConical,
  HeartPulse,
  Palette,
  Power,
  Rocket,
  Sparkles,
  Users,
  Wrench,
  X
} from 'lucide-react';
import {
  ORIGIN_COMIC_SCENES,
  ORIGIN_ROLE_GUIDES,
  ORIGIN_SHIP_CHECKS,
  roleGuideById
} from './originComic.js';
import { ReadAloudButton, useCalmVisuals } from '../ComfortKit.jsx';
import { useDialogFocus } from '../../pilot/dialogFocus.js';
import './originComic.css';

const ROLE_ICONS = {
  engineer: Wrench,
  scientist: FlaskConical,
  medic: HeartPulse,
  technologist: Cpu,
  designer: Palette,
  navigator: Compass,
  envoy: Users
};

const STAGES = [
  { id: 1, label: '1. The 2060 Story' },
  { id: 2, label: '2. Choose Your Role' },
  { id: 3, label: '3. Operate Ship & Land' }
];

/**
 * Custom illustrated comic-book SVG panels for the 2060 Origin Story & Pathfinder Flight Deck.
 * Crisp at every screen resolution, instant load, zero external asset risk,
 * and completely still when Calm Visuals / reduced motion is active.
 */
function OriginSceneArt({ art, motion, roleName = null }) {
  const uid = useId().replace(/:/g, '');
  const g = (name) => `${name}-${uid}`;
  const anim = motion ? ' oc-anim' : '';

  return (
    <svg
      className={`oc-svg oc-svg-${art}${anim}`}
      viewBox="0 0 640 260"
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

      <rect width="640" height="260" fill={`url(#${g('space')})`} />

      {[
        [34, 24, 1.4], [88, 50, 1.1], [150, 20, 1.6], [220, 40, 1.0], [312, 18, 1.5],
        [410, 34, 1.3], [492, 22, 1.7], [566, 48, 1.2], [612, 26, 1.4], [64, 110, 1.1],
        [540, 104, 1.3], [596, 136, 1.2], [28, 198, 1.2], [608, 214, 1.5]
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e2e8f0" opacity="0.85" className="oc-star" />
      ))}

      {/* SCENE 1: EARTH 2025-2045 ORBITAL SHIPYARD */}
      {art === 'earth-shipyard' && (
        <>
          <circle cx="215" cy="176" r="148" fill={`url(#${g('earthGlow')})`} />
          <circle cx="215" cy="198" r="128" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2.5" />
          <path d="M128 152 Q160 132 194 146 Q216 158 202 184 Q178 204 150 198 Q128 182 128 152Z" fill="#22c55e" opacity="0.82" />
          <path d="M236 120 Q274 112 306 140 Q314 168 286 186 Q256 184 240 158Z" fill="#34d399" opacity="0.78" />
          <path d="M180 220 Q226 206 274 226 Q284 252 242 258 Q190 256 180 220Z" fill="#16a34a" opacity="0.72" />
          <path d="M104 166 Q180 148 266 166" stroke="#f8fafc" strokeWidth="7" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M148 200 Q220 186 312 204" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" opacity="0.45" fill="none" />
          <text x="150" y="242" className="oc-map-tag">EARTH · 2025</text>

          <g className="oc-float">
            <ellipse cx="448" cy="112" rx="124" ry="32" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="10 6" opacity="0.85" />
            <ellipse cx="448" cy="112" rx="92" ry="22" fill="none" stroke="#a3e635" strokeWidth="2" opacity="0.65" />
            <g transform="translate(448 108)">
              <polygon points="-58,8 26,-16 74,-2 26,18 -58,14" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
              <polygon points="-24,-4 22,-11 46,-2 20,7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-46" y="-22" width="38" height="10" rx="2" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-46" y="18" width="38" height="10" rx="2" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.5" />
              <circle cx="34" cy="-2" r="5" fill="#a3e635" />
            </g>
            {[
              [344, 94, '#22c55e', 'SCIENCE'],
              [446, 68, '#f472b6', 'DESIGN'],
              [552, 96, '#f43f5e', 'HEALTH'],
              [450, 158, '#22d3ee', 'ETHICAL AI']
            ].map(([bx, by, col, lbl]) => (
              <g key={lbl}>
                <circle cx={bx} cy={by} r="6" fill={col} stroke="#ffffff" strokeWidth="1.5" />
                <text x={bx} y={by - 10} textAnchor="middle" className="oc-chip-lbl">{lbl}</text>
              </g>
            ))}
          </g>
        </>
      )}

      {/* SCENE 2: YEAR 2060 — 15 YEARS BEYOND EARTH */}
      {art === 'bridge-2060' && (
        <>
          <g stroke="#38bdf8" strokeOpacity="0.16" strokeWidth="1">
            {[40, 86, 132, 178, 224].map((y) => <line key={y} x1="0" y1={y} x2="640" y2={y} />)}
            {[80, 160, 240, 320, 400, 480, 560].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="260" />)}
          </g>
          <path d="M58 200 Q230 160 340 124 T548 82" stroke="#a78bfa" strokeWidth="36" strokeOpacity="0.16" fill="none" />
          <path d="M96 188 Q265 104 518 98" stroke="#a3e635" strokeWidth="3.5" strokeDasharray="9 6" fill="none" className="oc-route" />

          <circle cx="96" cy="188" r="15" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2" />
          <text x="96" y="218" textAnchor="middle" className="oc-map-tag">EARTH (2045)</text>

          <g transform="translate(298 112)">
            <rect x="-88" y="-22" width="176" height="44" rx="10" fill="#0f172a" fillOpacity="0.92" stroke="#a3e635" strokeWidth="2" />
            <text x="0" y="-2" textAnchor="middle" className="oc-year-big">YEAR 2060</text>
            <text x="0" y="14" textAnchor="middle" className="oc-year-sub">15 YEARS SINCE EARTH</text>
          </g>

          <g transform="translate(520 98)">
            <circle r="42" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" className="oc-pulse" />
            <circle r="27" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="2.5" />
            <path d="M-19 -6 Q0 -15 19 -2" stroke="#bae6fd" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />
            <path d="M-15 9 Q4 2 21 9" stroke="#5eead4" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.8" />
            <text x="0" y="52" textAnchor="middle" className="oc-map-tag">KEPLER-22 b · 635 LY</text>
            <text x="0" y="66" textAnchor="middle" className="oc-chip-lbl">2.06 g OCEAN WORLD</text>
          </g>
        </>
      )}

      {/* SCENE 3: SPARK PATHFINDER FLIGHT DECK */}
      {art === 'flight-deck' && (
        <>
          {/* Exoplanet Thalassa glowing outside the cockpit window */}
          <circle cx="320" cy="116" r="76" fill={`url(#${g('earthGlow')})`} />
          <circle cx="320" cy="116" r="56" fill="#0ea5e9" stroke="#7dd3fc" strokeWidth="2.5" />
          <path d="M276 102 Q320 84 364 106" stroke="#e0f2fe" strokeWidth="5" strokeLinecap="round" opacity="0.65" fill="none" />
          <path d="M282 128 Q322 118 360 134" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" opacity="0.7" fill="none" />
          <circle cx="320" cy="116" r="70" fill="none" stroke="#a3e635" strokeWidth="1.6" strokeDasharray="8 6" className="oc-pulse" />

          {/* Cockpit canopy frame */}
          <path d="M0 0 H640 V260 H0 Z M62 24 L118 188 H522 L578 24 Z" fill="#0b132b" fillRule="evenodd" opacity="0.88" />
          <path d="M62 24 L118 188 H522 L578 24 Z" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.8" />

          {/* Forward flight consoles */}
          <polygon points="48,188 592,188 624,260 16,260" fill="#111d3a" stroke="#38bdf8" strokeWidth="2" />
          {/* Left HUD readout */}
          <rect x="78" y="200" width="142" height="44" rx="6" fill="#061229" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="149" y="217" textAnchor="middle" className="oc-chip-lbl">SHIP: SPARK PATHFINDER</text>
          <text x="149" y="233" textAnchor="middle" className="oc-year-sub">CREW: 7 STATIONS</text>
          {/* Center target HUD */}
          <rect x="242" y="198" width="156" height="48" rx="6" fill="#061229" stroke="#a3e635" strokeWidth="1.8" />
          <text x="320" y="216" textAnchor="middle" className="oc-year-big" style={{ fontSize: '11px' }}>FIRST GOAL</text>
          <text x="320" y="234" textAnchor="middle" className="oc-chip-lbl">LAND ON THALASSA</text>
          {/* Right HUD readout */}
          <rect x="420" y="200" width="142" height="44" rx="6" fill="#061229" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="491" y="217" textAnchor="middle" className="oc-chip-lbl">GRAVITY: 2.06 g</text>
          <text x="491" y="233" textAnchor="middle" className="oc-year-sub">STORM INCOMING</text>
        </>
      )}

      {/* SCENE 4: EARTH DEPARTURE & 7 STATIONS */}
      {art === 'earth-departure' && (
        <>
          <path d="M-20 232 Q260 140 660 36" stroke="#818cf8" strokeWidth="64" strokeOpacity="0.16" fill="none" />
          <circle cx="112" cy="170" r="70" fill={`url(#${g('earthGlow')})`} />
          <circle cx="112" cy="170" r="48" fill={`url(#${g('earth')})`} stroke="#7dd3fc" strokeWidth="2" />
          <path d="M88 152 Q106 144 124 156 Q128 172 110 182 Q92 178 88 152Z" fill="#22c55e" opacity="0.82" />
          <circle cx="186" cy="126" r="10" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
          <text x="112" y="238" textAnchor="middle" className="oc-map-tag">EARTH · 2045</text>

          <g className="oc-fly">
            <polygon points="178,154 406,92 416,114 178,164" fill={`url(#${g('plume')})`} opacity="0.9" />
            <g transform="translate(446 98) rotate(-14)">
              <polygon points="-66,-12 32,-20 82,0 32,20 -66,12" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
              <polygon points="-22,-9 28,-13 54,0 28,13 -22,9" fill="#0284c7" stroke="#0f172a" strokeWidth="1.5" />
              <polygon points="-54,-13 -22,-34 -6,-13" fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
              <polygon points="-54,13 -22,34 -6,13" fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
              <circle cx="22" cy="0" r="6" fill="#a3e635" />
              <text x="-8" y="4" textAnchor="middle" className="oc-ship-mark">SPARK</text>
            </g>
          </g>
          {roleName && (
            <g transform="translate(456 218)">
              <rect x="-120" y="-18" width="240" height="32" rx="8" fill="#0f172a" fillOpacity="0.9" stroke="#a3e635" strokeWidth="1.8" />
              <text x="0" y="2" textAnchor="middle" className="oc-chip-lbl">SELECTED STATION: {roleName.toUpperCase()}</text>
            </g>
          )}
        </>
      )}

      {/* SCENE 5: THALASSA APPROACH — LANDING */}
      {art === 'thalassa-approach' && (
        <>
          <rect width="640" height="260" fill={`url(#${g('stormSky')})`} />
          <circle cx="516" cy="72" r="32" fill="#fef08a" opacity="0.92" />
          <circle cx="516" cy="72" r="48" fill="#fde047" opacity="0.22" />
          <g fill="#0f172a" opacity="0.78">
            <ellipse cx="110" cy="58" rx="115" ry="32" />
            <ellipse cx="258" cy="48" rx="108" ry="34" />
            <ellipse cx="386" cy="66" rx="92" ry="26" />
          </g>
          <path d="M188 78 L172 122 L188 122 L174 162" stroke="#fde047" strokeWidth="4" fill="none" strokeLinecap="round" className="oc-bolt" />
          <path d="M0 174 Q80 160 160 174 T320 172 T480 176 T640 170 V260 H0Z" fill="#0e7490" />
          <path d="M0 198 Q90 186 180 198 T360 196 T540 200 T640 194 V260 H0Z" fill="#083344" />
          <g transform="translate(420 184)">
            <ellipse cx="0" cy="14" rx="84" ry="18" fill="#1e293b" stroke="#a3e635" strokeWidth="2.5" />
            <ellipse cx="0" cy="14" rx="50" ry="10" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x="0" y="18" textAnchor="middle" className="oc-chip-lbl">THALASSA LANDING PAD</text>
          </g>
          <g transform="translate(362 106) rotate(12)" className="oc-float">
            <polygon points="-44,-8 22,-14 54,0 22,14 -44,8" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.2" />
            <polygon points="-14,-6 18,-9 36,0 18,9 -14,6" fill="#38bdf8" />
            <circle cx="14" cy="0" r="4" fill="#a3e635" />
          </g>
        </>
      )}

      <rect width="640" height="260" fill={`url(#${g('halftone')})`} />
    </svg>
  );
}

export function OriginComicModal({ motion = true, initialRoleId = null, onLaunchMission, onSkip }) {
  const calm = useCalmVisuals();
  const effectiveMotion = motion && !calm;
  const [index, setIndex] = useState(0);
  const [selectedRole, setSelectedRole] = useState(
    ORIGIN_ROLE_GUIDES.some((r) => r.id === initialRoleId) ? initialRoleId : 'engineer'
  );
  const [armedChecks, setArmedChecks] = useState({ 'nav-lock': true, 'station-ready': false, thrusters: false });
  const dialogRef = useRef(null);
  const headingRef = useRef(null);

  const scene = ORIGIN_COMIC_SCENES[index];
  const activeRole = roleGuideById(selectedRole);
  const isFirst = index === 0;
  const isLast = index === ORIGIN_COMIC_SCENES.length - 1;
  const armedCount = ORIGIN_SHIP_CHECKS.filter((c) => armedChecks[c.id]).length;
  const readyPct = Math.round((armedCount / ORIGIN_SHIP_CHECKS.length) * 100);

  const onDialogKeyDown = useDialogFocus(dialogRef, () => onSkip?.(selectedRole), headingRef);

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

  const toggleCheck = (id) => {
    setArmedChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const readText = [
    `${scene.era}. ${scene.title}.`,
    scene.narrator,
    scene.purposeNote || '',
    scene.interactiveRolePicker
      ? `Selected role: ${activeRole.name}, ${activeRole.subjects}. On the ship: ${activeRole.shipJob} On the exoplanet: ${activeRole.planetJob}`
      : '',
    ...(scene.dialogue || []).map((d) => `${d.who}, ${d.role}, says: ${d.line}`)
  ].filter(Boolean).join(' ');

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
              Step {index + 1} of {ORIGIN_COMIC_SCENES.length}
            </span>
          </div>
          <div className="oc-head-actions">
            <ReadAloudButton text={readText} label="Read aloud" />
            <button
              type="button"
              className="oc-close"
              onClick={() => onSkip?.(selectedRole)}
              aria-label="Skip story and explore freely"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Clear 3-stage onboarding roadmap */}
        <ol className="oc-stage-rail" aria-label="Onboarding progress">
          {STAGES.map((st) => {
            const stateCls = scene.stage === st.id ? 'is-current' : scene.stage > st.id ? 'is-done' : '';
            return (
              <li key={st.id} className={`oc-stage-step ${stateCls}`}>
                {st.label}
              </li>
            );
          })}
        </ol>

        <h2 id="oc-title" className="oc-title" ref={headingRef} tabIndex={-1}>
          {scene.title}
        </h2>

        <figure className={`oc-panel${scene.interactiveRolePicker ? ' is-compact' : ''}`}>
          <span className="oc-sr">{scene.alt}</span>
          <OriginSceneArt art={scene.art} motion={effectiveMotion} roleName={scene.interactiveRolePicker ? activeRole.name : null} />
          {scene.sfx && (
            <span className="oc-sfx" aria-hidden="true">
              {scene.sfx}
            </span>
          )}
          <figcaption className="oc-narrator">{scene.narrator}</figcaption>
        </figure>

        {scene.purposeNote && (
          <div className="oc-purpose-box">
            <strong>What is My Universe?</strong> {scene.purposeNote}
          </div>
        )}

        {scene.roadmapSteps?.length > 0 && (
          <ol className="oc-goal-list">
            {scene.roadmapSteps.map((stepText, idx) => (
              <li key={stepText}>
                <span className="oc-goal-num">{idx + 1}</span>
                <span>{stepText}</span>
              </li>
            ))}
          </ol>
        )}

        {/* PANEL 4: Interactive 7-Role Job Guide & Role Picker */}
        {scene.interactiveRolePicker && (
          <div className="oc-role-explorer">
            <div className="oc-role-grid" role="radiogroup" aria-label="Choose your Pathfinder crew role">
              {ORIGIN_ROLE_GUIDES.map((r) => {
                const Icon = ROLE_ICONS[r.id] || Sparkles;
                const active = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`oc-role-btn${active ? ' is-selected' : ''}`}
                    style={{ '--role-c': r.color }}
                    onClick={() => setSelectedRole(r.id)}
                  >
                    <span className="oc-role-icon" aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span className="oc-role-btn-copy">
                      <strong>{r.name}</strong>
                      <span>{r.subjects}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <section className="oc-role-brief" style={{ '--role-c': activeRole.color }} aria-live="polite">
              <div className="oc-role-brief-head">
                <strong>{activeRole.name}</strong>
                <span className="oc-role-subj">{activeRole.subjects}</span>
              </div>
              <p className="oc-role-tagline">{activeRole.tagline}</p>
              <dl className="oc-role-jobs">
                <div>
                  <dt>On the spaceship</dt>
                  <dd>{activeRole.shipJob}</dd>
                </div>
                <div>
                  <dt>On the exoplanet</dt>
                  <dd>{activeRole.planetJob}</dd>
                </div>
                <div>
                  <dt>Your first task on Thalassa</dt>
                  <dd>{activeRole.firstAction}</dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        {/* PANEL 5: Interactive Pathfinder Pre-Flight Ship Console */}
        {scene.interactiveShipConsole && (
          <div className="oc-ship-console">
            <div className="oc-ship-meter">
              <span>
                <strong>SPARK Pathfinder Pre-Flight</strong> · Role: <em>{activeRole.name}</em>
              </span>
              <span className="oc-ship-pct">{readyPct}% Armed</span>
            </div>
            <div className="oc-ship-bar" aria-hidden="true">
              <span style={{ width: `${readyPct}%` }} />
            </div>
            <div className="oc-ship-checks">
              {ORIGIN_SHIP_CHECKS.map((chk) => {
                const on = Boolean(armedChecks[chk.id]);
                const detail = chk.id === 'station-ready'
                  ? `${activeRole.name} (${activeRole.subjects}) console synced with crew & AI`
                  : chk.detail;
                return (
                  <button
                    key={chk.id}
                    type="button"
                    aria-pressed={on}
                    className={`oc-ship-switch${on ? ' is-armed' : ''}`}
                    onClick={() => toggleCheck(chk.id)}
                  >
                    <span className="oc-ship-switch-ico" aria-hidden="true">
                      {on ? <CheckCircle2 size={18} /> : <Power size={18} />}
                    </span>
                    <span className="oc-ship-switch-copy">
                      <strong>{chk.label}</strong>
                      <span>{detail}</span>
                    </span>
                    <span className="oc-ship-badge">{on ? 'ARMED' : 'TAP'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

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

        <footer className="oc-foot">
          <div className="oc-dots" role="tablist" aria-label="Origin comic steps">
            {ORIGIN_COMIC_SCENES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Step ${i + 1}: ${s.title}`}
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
                {scene.interactiveRolePicker ? `Continue as ${activeRole.name}` : 'Next'}
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="oc-btn oc-btn-launch"
                onClick={() => {
                  setArmedChecks({ 'nav-lock': true, 'station-ready': true, thrusters: true });
                  onLaunchMission?.(selectedRole);
                }}
              >
                <Rocket size={16} aria-hidden="true" />
                Launch Pathfinder &amp; Land on Thalassa
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
