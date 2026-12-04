import { useId, useState } from 'react';
import { moodArtSrcFor } from './storyArt.js';

/**
 * Comic-book scene art: a panel illustration when one exists, else one widescreen illustration per mood.
 * Falls back cleanly to inline SVG art if an illustration is unavailable or fails to load.
 * Decorative only: the parent ComicPanel carries the accessible alt text.
 */
const ROLE = ['#f59e0b', '#22c55e', '#22d3ee', '#f472b6', '#60a5fa', '#a78bfa'];

function FallbackSvgScene({ mood, motion }) {
  const uid = useId().replace(/:/g, '');
  const g = (n) => `${n}-${uid}`;
  const anim = motion ? ' sa-anim' : '';
  return (
    <svg className={`sa sa-${mood}${anim}`} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
          {mood === 'dawn' ? <><stop offset="0" stopColor="#fb923c" /><stop offset="0.55" stopColor="#fde68a" /><stop offset="1" stopColor="#fef3c7" /></>
            : mood === 'storm' ? <><stop offset="0" stopColor="#111827" /><stop offset="1" stopColor="#334155" /></>
              : mood === 'map' ? <><stop offset="0" stopColor="#0f3b4a" /><stop offset="1" stopColor="#0b2a36" /></>
                : mood === 'base' ? <><stop offset="0" stopColor="#1e1b4b" /><stop offset="1" stopColor="#0f172a" /></>
                  : <><stop offset="0" stopColor="#020617" /><stop offset="1" stopColor="#1e3a5f" /></>}
        </linearGradient>
        <radialGradient id={g('glow')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#96d700" stopOpacity="0.7" /><stop offset="1" stopColor="#96d700" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${g('sky')})`} />

      {mood === 'radio' && <>
        {[[30, 20], [80, 40], [140, 15], [200, 35], [260, 22], [300, 50], [110, 60], [240, 70]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#e2e8f0" className="sa-twinkle" />)}
        <path d="M0 130 Q80 122 160 130 T320 128 V180 H0Z" fill="#0e4a5c" />
        <path d="M0 142 Q60 136 120 142 T240 140 T320 142" stroke="#38bdf8" strokeOpacity="0.4" fill="none" className="sa-wave" />
        <ellipse cx="90" cy="150" rx="46" ry="9" fill="#334155" stroke="#96d700" strokeOpacity="0.7" />
        <rect x="150" y="104" width="34" height="22" rx="4" fill="#1f2937" /><rect x="186" y="110" width="26" height="16" rx="4" fill="#1f2937" />
        <path d="M250 150 L262 62 L274 150" stroke="#94a3b8" strokeWidth="3" fill="none" /><circle cx="262" cy="60" r="4" fill="#f87171" />
        {[16, 28, 40].map((r) => <path key={r} d={`M${262 - r * 0.7} ${60 - r * 0.7} A ${r} ${r} 0 0 1 ${262 + r * 0.7} ${60 - r * 0.7}`} stroke="#96d700" strokeWidth="2" fill="none" className="sa-signal" style={{ animationDelay: `${r * 15}ms` }} />)}
      </>}

      {mood === 'storm' && <>
        <g className="sa-clouds" fill="#1f2937">
          <ellipse cx="60" cy="38" rx="60" ry="22" /><ellipse cx="130" cy="28" rx="56" ry="24" /><ellipse cx="220" cy="36" rx="70" ry="24" /><ellipse cx="300" cy="30" rx="50" ry="20" />
        </g>
        <path d="M204 44 L192 78 L204 78 L194 110" stroke="#fde047" strokeWidth="3" fill="none" className="sa-bolt" />
        <g className="sa-rain" stroke="#93c5fd" strokeOpacity="0.55" strokeWidth="1.4">
          {Array.from({ length: 34 }, (_, i) => { const x = (i * 37) % 330; const y = 50 + ((i * 53) % 90); return <line key={i} x1={x} y1={y} x2={x - 6} y2={y + 14} />; })}
        </g>
        <path d="M0 140 Q30 126 60 140 T120 140 T180 140 T240 140 T320 138 V180 H0Z" fill="#0c4a6e" className="sa-wave" />
        <path d="M0 152 Q40 142 80 152 T160 152 T240 152 T320 150 V180 H0Z" fill="#075985" />
      </>}

      {mood === 'map' && <>
        <path d="M0 0 H110 Q90 60 120 100 Q100 150 70 180 H0Z" fill="#0e7490" opacity="0.55" />
        {[0, 10, 20, 30].map((d) => <ellipse key={d} cx="190" cy="62" rx={58 - d} ry={30 - d * 0.6} fill="none" stroke="#a3e635" strokeOpacity={0.35 + d / 80} />)}
        <text x="190" y="66" textAnchor="middle" className="sa-label">RIDGE</text>
        <ellipse cx="240" cy="136" rx="44" ry="22" fill="#1c1917" opacity="0.55" stroke="#fbbf24" strokeDasharray="4 3" />
        <text x="240" y="140" textAnchor="middle" className="sa-label">QUARRY</text>
        <circle cx="140" cy="126" r="6" fill="#96d700" /><text x="140" y="146" textAnchor="middle" className="sa-label sa-small">YOU</text>
        <path d="M146 122 Q170 96 178 76" stroke="#e2e8f0" strokeDasharray="3 4" fill="none" />
        <path d="M146 130 Q190 146 204 140" stroke="#e2e8f0" strokeDasharray="3 4" fill="none" />
        <g transform="translate(292 24)"><circle r="12" fill="none" stroke="#e2e8f0" strokeOpacity="0.6" /><path d="M0 -10 L4 0 L0 -2 L-4 0Z" fill="#f87171" /><text y="-15" textAnchor="middle" className="sa-label sa-small">N</text></g>
      </>}

      {mood === 'base' && <>
        <circle cx="160" cy="100" r="70" fill={`url(#${g('glow')})`} className="sa-pulse" />
        <ellipse cx="160" cy="108" rx="120" ry="40" fill="#0f172a" stroke="#96d700" strokeOpacity="0.35" />
        {ROLE.map((c, i) => { const a = (i / 6) * Math.PI * 2; const x = 160 + Math.cos(a) * 96; const y = 106 + Math.sin(a) * 30; return <g key={c}><line x1="160" y1="100" x2={x} y2={y - 10} stroke={c} strokeOpacity="0.5" /><rect x={x - 9} y={y - 12} width="18" height="14" rx="3" fill={c} /><circle cx={x} cy={y - 18} r="4" fill={c} className="sa-twinkle" /></g>; })}
        <path d="M140 104 L160 82 L180 104Z" fill="#e2e8f0" opacity="0.85" />
      </>}

      {mood === 'dawn' && <>
        <circle cx="160" cy="124" r="40" fill="#fbbf24" className="sa-sun" />
        <path d="M0 122 H320 V180 H0Z" fill="#0ea5e9" opacity="0.85" />
        {[132, 144, 158].map((y) => <path key={y} d={`M10 ${y} H120 M170 ${y + 4} H300`} stroke="#e0f2fe" strokeOpacity="0.6" />)}
        <path d="M40 122 L60 100 L80 122Z M70 122 L90 96 L110 122Z" fill="#78350f" />
        <path d="M232 70 q8 -6 16 0 q8 -6 16 0" stroke="#7c2d12" fill="none" strokeWidth="1.6" />
      </>}
      <rect width="320" height="180" className="sa-halftone" />
    </svg>
  );
}

/**
 * `src` is an optional panel illustration (already checked for approval by panelArtFor). If it is
 * missing or fails, the approved mood background is used, and if there is none, the inline SVG scene.
 */
export function SceneArt({ mood = 'base', motion = true, priority = false, src = null }) {
  const moodSrc = moodArtSrcFor(mood);
  const sources = [src, moodSrc].filter(Boolean);
  const key = sources.join('|');
  // The failure count belongs to one set of sources; a new set starts again at 0 in the same render.
  const [fail, setFail] = useState({ key, count: 0 });
  const failed = fail.key === key ? fail.count : 0;

  const current = sources[failed];
  if (!current) {
    return <FallbackSvgScene mood={mood} motion={motion} />;
  }

  return (
    <div className={`sa sa-illustrated sa-${mood}${motion ? ' sa-anim' : ''}`} aria-hidden="true" data-art={current === src ? 'panel' : 'mood'}>
      <img
        key={current}
        className="sa-img"
        src={current}
        alt=""
        width="960"
        height="540"
        decoding="async"
        fetchpriority={priority ? 'high' : undefined}
        onError={() => setFail({ key, count: failed + 1 })}
      />
      <span className="sa-fx" />
      <span className="sa-scrim" />
    </div>
  );
}
