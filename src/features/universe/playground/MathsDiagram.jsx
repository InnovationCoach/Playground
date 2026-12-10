import { diagramFor } from './mathsDiagrams.js';

/**
 * A small SVG picture of a maths problem (see mathsDiagrams.js). Givens are labelled and the
 * unknown is marked "?". Decorative for screen readers except for its caption.
 */
const W = 360;
const C = { ink: '#e2e8f0', dim: '#94a3b8', bar: '#38bdf8', add: '#f59e0b', unknown: '#a3e635', muted: '#475569', line: '#64748b' };
const fmt = (n) => (Math.abs(n) >= 1000 ? Math.round(n).toLocaleString('en-GB') : String(Math.round(n * 100) / 100));

function Model({ rows }) {
  const longest = Math.max(...rows.map((r) => r.parts.reduce((s, p) => s + p.u, 0)));
  const left = 92, span = W - left - 8, rowH = 34;
  const scale = span / longest;
  return <svg viewBox={`0 0 ${W} ${rows.length * rowH + 6}`} aria-hidden="true">
    {rows.map((r, i) => {
      let x = left;
      const y = 4 + i * rowH;
      return <g key={i}>
        <text x={left - 8} y={y + 17} textAnchor="end" fill={C.dim} fontSize="11">{r.label}</text>
        {r.parts.map((p, k) => {
          const w = p.u * scale, x0 = x;
          x += w;
          const fill = p.tone === 'unknown' ? 'rgba(163,230,53,0.16)' : p.tone === 'add' ? 'rgba(245,158,11,0.25)' : p.tone === 'muted' ? 'rgba(71,85,105,0.55)' : 'rgba(56,189,248,0.22)';
          const stroke = p.tone === 'unknown' ? C.unknown : p.tone === 'add' ? C.add : p.tone === 'muted' ? C.muted : C.bar;
          return <g key={k}>
            <rect x={x0 + 1} y={y + 2} width={Math.max(4, w - 2)} height={24} rx="4" fill={fill} stroke={stroke} strokeDasharray={p.tone === 'unknown' ? '4 3' : undefined} />
            {w > 14 && <text x={x0 + w / 2} y={y + 18} textAnchor="middle" fill={p.tone === 'unknown' ? C.unknown : C.ink} fontSize={w < 40 ? 10 : 11} fontWeight="700">{p.t}</text>}
          </g>;
        })}
      </g>;
    })}
  </svg>;
}

function Bars({ rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0)) * 1.15;
  const left = 74, span = W - left - 44, rowH = 26;
  return <svg viewBox={`0 0 ${W} ${rows.length * rowH + 6}`} aria-hidden="true">
    {rows.map((r, i) => {
      const y = 4 + i * rowH, known = r.value != null;
      const w = known ? (r.value / max) * span : span * 0.6;
      return <g key={i}>
        <text x={left - 8} y={y + 15} textAnchor="end" fill={C.dim} fontSize="11">{r.label}</text>
        <rect x={left} y={y + 3} width={Math.max(2, w)} height={17} rx="4" fill={known ? (r.tone === 'muted' ? 'rgba(148,163,184,0.35)' : 'rgba(56,189,248,0.35)') : 'rgba(163,230,53,0.14)'}
          stroke={known ? (r.tone === 'muted' ? C.dim : C.bar) : C.unknown} strokeDasharray={known ? undefined : '4 3'} />
        <text x={left + Math.max(2, w) + 5} y={y + 16} fill={known ? C.ink : C.unknown} fontSize="11" fontWeight="700">{known ? `${fmt(r.value)} ${unit || ''}` : '?'}</text>
      </g>;
    })}
  </svg>;
}

function Triangle({ rise, run, unit, hyp, angle }) {
  const k = Math.min(250 / run, 110 / rise);
  const w = run * k, h = Math.max(24, rise * k); // very flat ramps are drawn a little steeper so they can be read
  const x0 = 50, y0 = 140, top = y0 - h;
  return <svg viewBox={`0 0 ${W} 170`} aria-hidden="true">
    <polygon points={`${x0},${y0} ${x0 + w},${y0} ${x0 + w},${top}`} fill="rgba(56,189,248,0.12)" stroke={C.bar} strokeWidth="2" />
    <rect x={x0 + w - 10} y={y0 - 10} width="10" height="10" fill="none" stroke={C.dim} />
    <text x={x0 + w / 2} y={y0 + 16} textAnchor="middle" fill={C.ink} fontSize="12" fontWeight="700">{fmt(run)} {unit}</text>
    <text x={x0 + w + 6} y={(y0 + top) / 2 + 4} fill={C.ink} fontSize="12" fontWeight="700">{fmt(rise)} {unit}</text>
    {hyp && <text x={x0 + w / 2 - 18} y={(y0 + top) / 2 - 6} textAnchor="end" fill={C.unknown} fontSize="14" fontWeight="800">{hyp}</text>}
    {angle && <text x={x0 + 34} y={y0 - 5} fill={C.unknown} fontSize="13" fontWeight="800">θ = {angle}</text>}
  </svg>;
}

function Tank({ capacity, start, out: outText, in: inText, unit, target }) {
  const h = 110, fill = Math.max(0.04, Math.min(1, start / capacity));
  return <svg viewBox={`0 0 ${W} 150`} aria-hidden="true">
    <rect x="140" y="20" width="80" height={h} rx="8" fill="none" stroke={C.dim} strokeWidth="2" />
    <rect x="142" y={20 + h * (1 - fill)} width="76" height={h * fill - 2} rx="6" fill="rgba(56,189,248,0.35)" />
    {target != null && <line x1="134" x2="226" y1={20 + h * (1 - target / capacity)} y2={20 + h * (1 - target / capacity)} stroke={C.unknown} strokeDasharray="5 3" strokeWidth="2" />}
    {target != null && <text x="230" y={24 + h * (1 - target / capacity)} fill={C.unknown} fontSize="11" fontWeight="700">{fmt(target)} {unit} · ?</text>}
    <text x="180" y="14" textAnchor="middle" fill={C.dim} fontSize="11">holds {fmt(capacity)} {unit}</text>
    <text x="180" y={20 + h * (1 - fill) + 16} textAnchor="middle" fill={C.ink} fontSize="12" fontWeight="700">start {fmt(start)} {unit}</text>
    <path d="M60 40 H130" stroke={C.unknown} strokeWidth="2" markerEnd="url(#mdArrow)" /><text x="8" y="36" fill={C.ink} fontSize="11">in: {inText}</text>
    <path d="M230 120 H310" stroke={C.add} strokeWidth="2" markerEnd="url(#mdArrow)" /><text x="232" y="142" fill={C.ink} fontSize="11">out: {outText}</text>
    <defs><marker id="mdArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={C.dim} /></marker></defs>
  </svg>;
}

function Decay({ start, factor, steps, threshold, unit, xLabel }) {
  const pts = Array.from({ length: steps + 1 }, (_, i) => start * factor ** i);
  const max = Math.max(...pts, threshold || 0) * 1.08, min = Math.min(0, ...pts);
  const x = (i) => 46 + (i / steps) * (W - 66), y = (v) => 14 + (1 - (v - min) / (max - min)) * 110;
  return <svg viewBox={`0 0 ${W} 150`} aria-hidden="true">
    <line x1="46" x2={W - 14} y1="124" y2="124" stroke={C.line} /><line x1="46" x2="46" y1="10" y2="124" stroke={C.line} />
    {threshold != null && <><line x1="46" x2={W - 14} y1={y(threshold)} y2={y(threshold)} stroke={C.unknown} strokeDasharray="5 3" /><text x={W - 14} y={y(threshold) - 4} textAnchor="end" fill={C.unknown} fontSize="11" fontWeight="700">{fmt(threshold)} {unit}</text></>}
    <polyline points={pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={C.bar} strokeWidth="2" />
    {pts.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === 0 ? 4 : 3} fill={i === 0 ? C.ink : C.bar} />)}
    <text x="40" y={y(start) + 4} textAnchor="end" fill={C.ink} fontSize="11" fontWeight="700">{fmt(start)}</text>
    <text x={x(steps)} y={y(pts[steps]) - 8} textAnchor="middle" fill={C.unknown} fontSize="13" fontWeight="800">?</text>
    <text x={(46 + W - 14) / 2} y="142" textAnchor="middle" fill={C.dim} fontSize="11">{xLabel}: 0 to {steps} · × {factor} each step</text>
  </svg>;
}

function Tree({ probs, event }) {
  const gap = (W - 40) / probs.length;
  return <svg viewBox={`0 0 ${W} 130`} aria-hidden="true">
    {probs.map((p, i) => {
      const x = 20 + i * gap;
      return <g key={i}>
        <circle cx={x + 10} cy="64" r="6" fill={C.ink} />
        <line x1={x + 16} y1="62" x2={x + gap - 6} y2="26" stroke={C.bar} strokeWidth="2" />
        <text x={x + gap / 2 + 4} y="30" fill={C.bar} fontSize="11" fontWeight="700">{event} {p}</text>
        <line x1={x + 16} y1="66" x2={x + gap - 6} y2="64" stroke={C.unknown} strokeWidth="3" />
        <text x={x + gap / 2 + 2} y="84" fill={C.unknown} fontSize="11" fontWeight="700">miss 1 − {p}</text>
        <text x={x + 10} y="112" textAnchor="middle" fill={C.dim} fontSize="10">sensor {i + 1}</text>
      </g>;
    })}
    <text x={W - 12} y="68" textAnchor="end" fill={C.unknown} fontSize="12" fontWeight="800">all miss = ?</text>
  </svg>;
}

function NumberLine({ from, to, marks = [], unit }) {
  const lo = Math.min(from.at, to.at), hi = Math.max(from.at, to.at, ...marks.map((m) => m.at));
  const x = (v) => 24 + ((v - lo) / (hi - lo || 1)) * (W - 48);
  const all = [{ ...from, end: true }, ...(to.label || to.at !== hi ? [{ ...to, end: true }] : []), ...marks];
  return <svg viewBox={`0 0 ${W} 92`} aria-hidden="true">
    <line x1="24" x2={W - 24} y1="44" y2="44" stroke={C.line} strokeWidth="2" />
    {all.map((m, i) => <g key={i}>
      <line x1={x(m.at)} x2={x(m.at)} y1="36" y2="52" stroke={m.tone === 'unknown' ? C.unknown : C.ink} strokeWidth="2" />
      <text x={x(m.at)} y={i % 2 ? 72 : 26} textAnchor="middle" fill={m.tone === 'unknown' ? C.unknown : C.ink} fontSize="11" fontWeight="700">{fmt(m.at)} {unit}</text>
      {m.label && <text x={x(m.at)} y={i % 2 ? 86 : 12} textAnchor="middle" fill={m.tone === 'unknown' ? C.unknown : C.dim} fontSize="10">{m.label}</text>}
    </g>)}
  </svg>;
}

function Trip({ legs }) {
  return <svg viewBox={`0 0 ${W} ${legs.length * 40 + 8}`} aria-hidden="true">
    <defs><marker id="mdTrip" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={C.bar} /></marker></defs>
    {legs.map((l, i) => {
      const y = 22 + i * 40, back = i === 1;
      return <g key={i}>
        <line x1={back ? W - 30 : 30} x2={back ? 30 : W - 30} y1={y} y2={y} stroke={C.bar} strokeWidth="2" markerEnd="url(#mdTrip)" />
        <text x={W / 2} y={y - 6} textAnchor="middle" fill={C.ink} fontSize="11" fontWeight="700">{l.label}</text>
        <text x={W / 2} y={y + 15} textAnchor="middle" fill={C.unknown} fontSize="11" fontWeight="800">{l.time}</text>
      </g>;
    })}
  </svg>;
}

function Circle({ radius, unit }) {
  return <svg viewBox={`0 0 ${W} 140`} aria-hidden="true">
    <circle cx={W / 2} cy="70" r="58" fill="rgba(56,189,248,0.14)" stroke={C.bar} strokeWidth="2" />
    <line x1={W / 2} y1="70" x2={W / 2 + 58} y2="70" stroke={C.ink} strokeWidth="2" /><circle cx={W / 2} cy="70" r="3" fill={C.ink} />
    <text x={W / 2 + 29} y="64" textAnchor="middle" fill={C.ink} fontSize="12" fontWeight="700">r = {fmt(radius)} {unit}</text>
    <text x={W / 2} y="98" textAnchor="middle" fill={C.unknown} fontSize="13" fontWeight="800">area = ?</text>
  </svg>;
}

function PathDiagram({ moves, unit }) {
  const pts = [[0, 0]];
  for (const [d, n] of moves) { const [px, py] = pts[pts.length - 1]; pts.push(d === 'N' ? [px, py + n] : [px + n, py]); }
  const maxX = Math.max(...pts.map((p) => p[0])), maxY = Math.max(...pts.map((p) => p[1]));
  const s = Math.min(240 / (maxX || 1), 120 / (maxY || 1));
  const P = ([px, py]) => [60 + px * s, 136 - py * s];
  const end = P(pts[pts.length - 1]);
  return <svg viewBox={`0 0 ${W} 150`} aria-hidden="true">
    <polyline points={pts.map((p) => P(p).join(',')).join(' ')} fill="none" stroke={C.bar} strokeWidth="2.5" />
    {moves.map(([d, n], i) => { const [a, b] = [P(pts[i]), P(pts[i + 1])]; return <text key={i} x={(a[0] + b[0]) / 2 + (d === 'N' ? -6 : 0)} y={(a[1] + b[1]) / 2 + (d === 'N' ? 4 : -6)} textAnchor={d === 'N' ? 'end' : 'middle'} fill={C.ink} fontSize="11" fontWeight="700">{d} {n}</text>; })}
    <line x1={P([0, 0])[0]} y1={P([0, 0])[1]} x2={end[0]} y2={end[1]} stroke={C.unknown} strokeDasharray="6 4" strokeWidth="2" />
    <text x={(P([0, 0])[0] + end[0]) / 2 + 14} y={(P([0, 0])[1] + end[1]) / 2 + 14} fill={C.unknown} fontSize="13" fontWeight="800">? {unit}</text>
    <text x="300" y="20" fill={C.dim} fontSize="11">N ↑</text>
  </svg>;
}

function Squares({ n, label }) {
  const s = Math.min(14, 120 / n);
  return <svg viewBox={`0 0 ${W} ${n * s + 30}`} aria-hidden="true">
    {Array.from({ length: n * n }, (_, i) => <rect key={i} x={W / 2 - (n * s) / 2 + (i % n) * s} y={6 + Math.floor(i / n) * s} width={s - 2} height={s - 2} rx="2" fill="rgba(56,189,248,0.35)" />)}
    <text x={W / 2} y={n * s + 24} textAnchor="middle" fill={C.unknown} fontSize="12" fontWeight="800">{label}</text>
  </svg>;
}

const KINDS = { model: Model, bars: Bars, triangle: Triangle, tank: Tank, decay: Decay, tree: Tree, line: NumberLine, trip: Trip, circle: Circle, path: PathDiagram, squares: Squares };

export function MathsDiagram({ problemId }) {
  const spec = diagramFor(problemId);
  const Kind = spec ? KINDS[spec.kind] : null;
  if (!Kind) return null;
  return (
    <figure className="md-figure" data-kind={spec.kind}>
      <Kind {...spec} />
      {spec.caption && <figcaption>{spec.caption}</figcaption>}
    </figure>
  );
}
