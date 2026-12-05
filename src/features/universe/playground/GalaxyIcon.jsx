/**
 * Small illustrated icons for the four crew galaxies, drawn as SVG so they stay sharp at any size
 * and need no image files. Each galaxy has its own shape and colour:
 *  - Lyra Spiral: a two-armed spiral galaxy (violet)
 *  - Aurora Elliptical: a glowing elliptical galaxy with halo rings (gold)
 *  - Cygnus Vortex: a swirling nebula (teal)
 *  - Helix Rift: a double helix of stars across a bright rift (rose)
 * Purely decorative: the card around it carries the galaxy's name.
 */

export const GALAXY_COLORS = {
  'lyra-spiral': { main: '#b98ee0', light: '#efe2ff', deep: '#4c1d95' },
  'aurora-elliptical': { main: '#e8c37a', light: '#fff4d6', deep: '#7c4a03' },
  'cygnus-nebula': { main: '#5cc8d7', light: '#dcfbff', deep: '#0e5163' },
  'helix-rift': { main: '#ff6f91', light: '#ffe1e8', deep: '#7f1d3a' }
};

// Two logarithmic-ish spiral arms around (50, 50).
function spiralArm(offset) {
  const pts = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = (i / 40) * Math.PI * 2.4;
    const r = 4 + t * 5.2;
    pts.push(`${(50 + Math.cos(t + offset) * r).toFixed(1)},${(50 + Math.sin(t + offset) * r * 0.62).toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
}
const LYRA_ARMS = [spiralArm(0), spiralArm(Math.PI)];

// A helix strand: a sine wave across the icon, phase-shifted for the second strand.
function helixStrand(phase) {
  const pts = [];
  for (let i = 0; i <= 40; i += 1) {
    const x = 12 + (i / 40) * 76;
    pts.push(`${x.toFixed(1)},${(50 + Math.sin((i / 40) * Math.PI * 3 + phase) * 15).toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
}
const HELIX = [helixStrand(0), helixStrand(Math.PI)];
const HELIX_RUNGS = Array.from({ length: 9 }, (_, i) => {
  const t = (i + 0.5) / 9;
  const x = 12 + t * 76;
  const y = Math.sin(t * Math.PI * 3) * 15;
  return [x, 50 - y, 50 + y];
});

const STARS = [[16, 20, 1.1], [82, 16, 1.4], [88, 74, 1], [12, 80, 1.3], [70, 88, 0.9], [30, 10, 0.8], [92, 44, 0.8]];

function Stars({ color }) {
  return <g fill={color}>{STARS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}</g>;
}

export function GalaxyIcon({ galaxyId, size = 72, spin = false }) {
  const c = GALAXY_COLORS[galaxyId] || GALAXY_COLORS['lyra-spiral'];
  const id = `gx-${galaxyId}`;
  return (
    <svg className={`cd-gx-icon${spin ? ' is-spin' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-core`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor={c.light} />
          <stop offset="100%" stopColor={c.main} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.main} stopOpacity="0.55" />
          <stop offset="100%" stopColor={c.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id}-halo)`} />
      <Stars color={c.light} />
      <g className="cd-gx-body">
        {galaxyId === 'lyra-spiral' && <g transform="rotate(-18 50 50)">
          {LYRA_ARMS.map((d) => <path key={d} d={d} fill="none" stroke={c.main} strokeWidth="5" strokeLinecap="round" opacity="0.45" />)}
          {LYRA_ARMS.map((d) => <path key={`${d}-in`} d={d} fill="none" stroke={c.light} strokeWidth="1.8" strokeLinecap="round" />)}
          <ellipse cx="50" cy="50" rx="13" ry="9" fill={`url(#${id}-core)`} />
        </g>}
        {galaxyId === 'aurora-elliptical' && <g transform="rotate(-24 50 50)">
          {[36, 27, 18].map((rx, i) => <ellipse key={rx} cx="50" cy="50" rx={rx} ry={rx * 0.58} fill="none" stroke={i === 0 ? c.main : c.light} strokeWidth={i === 0 ? 1.4 : 1} opacity={0.35 + i * 0.2} strokeDasharray={i === 0 ? '2 3' : undefined} />)}
          <ellipse cx="50" cy="50" rx="24" ry="14" fill={`url(#${id}-core)`} />
        </g>}
        {galaxyId === 'cygnus-nebula' && <g>
          {[[34, 0], [26, 120], [18, 240]].map(([r, rot]) => <path key={rot} transform={`rotate(${rot} 50 50)`}
            d={`M${50 - r},50 A${r},${r} 0 0,1 50,${50 - r} A${r * 0.7},${r * 0.7} 0 0,1 ${50 + r * 0.55},${50 - r * 0.2}`}
            fill="none" stroke={c.main} strokeWidth="4" strokeLinecap="round" opacity="0.75" />)}
          <circle cx="36" cy="62" r="11" fill={c.main} opacity="0.18" />
          <circle cx="64" cy="38" r="13" fill={c.light} opacity="0.14" />
          <circle cx="50" cy="50" r="10" fill={`url(#${id}-core)`} />
        </g>}
        {galaxyId === 'helix-rift' && <g>
          <path d="M50 8 L54 34 L47 52 L55 70 L50 92" fill="none" stroke={c.light} strokeWidth="2.5" strokeLinejoin="round" opacity="0.9" />
          <path d="M50 8 L54 34 L47 52 L55 70 L50 92" fill="none" stroke={c.main} strokeWidth="8" strokeLinejoin="round" opacity="0.25" />
          {HELIX_RUNGS.map(([x, y1, y2]) => <line key={x} x1={x} y1={y1} x2={x} y2={y2} stroke={c.light} strokeWidth="1" opacity="0.45" />)}
          {HELIX.map((d, i) => <path key={d} d={d} fill="none" stroke={i ? c.light : c.main} strokeWidth="3" strokeLinecap="round" />)}
          <circle cx="50" cy="50" r="7" fill={`url(#${id}-core)`} />
        </g>}
      </g>
    </svg>
  );
}
