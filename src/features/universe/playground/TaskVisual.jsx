import { useState } from 'react';

/**
 * Interactive visuals for crew tasks, in the Singapore maths style: make the problem
 * concrete, then pictorial, then abstract. They support thinking; none of them shows
 * the final answer on its own.
 *
 *  compass  – tap a direction (or a point on the dial) to answer direction/bearing tasks
 *  bar      – bar model: try a value for one unit and see if the bars add up
 *  groups   – add equal groups to a bar until it is full (division as grouping)
 *  triangle – right triangle; show the squares on the two short sides
 *  ruler    – scale drawing; tap ticks to convert them to real distance
 */
export function TaskVisual({ visual, task, value, onPick, disabled }) {
  if (!visual) return null;
  const Comp = { compass: Compass, bar: BarModel, groups: Groups, triangle: Triangle, ruler: Ruler }[visual.type];
  return Comp ? <div className="tv-wrap"><Comp v={visual} task={task} value={value} onPick={onPick} disabled={disabled} /></div> : null;
}

/* ---------- compass ---------- */
const DIRS = [['North', 0], ['East', 90], ['South', 180], ['West', 270]];
const polar = (deg, r, c = 90) => [c + Math.sin((deg * Math.PI) / 180) * r, c - Math.cos((deg * Math.PI) / 180) * r];

function Compass({ v, task, value, onPick, disabled }) {
  const choice = task.kind === 'choice';
  const current = choice ? (value !== undefined && value !== '' ? DIRS.find(([n]) => n === task.options[Number(value)])?.[1] : null) : (value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null);
  const pickBearing = (e) => {
    if (disabled || choice || v.mode === 'view') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 260 - 130, y = ((e.clientY - r.top) / r.height) * 180 - 90; // viewBox -40..220
    let deg = (Math.atan2(x, -y) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    onPick?.(String((Math.round(deg / 15) * 15) % 360));
  };
  return <figure className="tv-compass">
    <svg viewBox="-40 0 260 180" width="260" height="180" onClick={pickBearing} className={!choice && v.mode !== 'view' && !disabled ? 'is-pickable' : ''} aria-hidden="true">
      <circle cx="90" cy="90" r="80" className="tv-dial" />
      {Array.from({ length: 24 }, (_, i) => { const [x1, y1] = polar(i * 15, 80); const [x2, y2] = polar(i * 15, i % 6 === 0 ? 66 : 73); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="tv-tick" />; })}
      {DIRS.map(([n, d]) => { const [x, y] = polar(d, 54); return <text key={n} x={x} y={y + 5} className={`tv-dir${n === 'North' ? ' is-n' : ''}`}>{n[0]}</text>; })}
      {(v.marks || []).map((m) => {
        const [x, y] = polar(m.bearing, 70);
        const [ex, ey] = polar(m.bearing, 70); const ewX = ex; // east component end
        return <g key={m.label}>
          <line x1="90" y1="90" x2={x} y2={y} className="tv-mark" />
          <circle cx={x} cy={y} r="5" className="tv-mark-dot" />
          <text x={x + (x > 90 ? 8 : -8)} y={y - 8} className="tv-mark-label" textAnchor={x > 90 ? 'start' : 'end'}>{m.label}</text>
          {v.showComponents && <><line x1="90" y1="90" x2={ewX} y2="90" className="tv-comp" /><line x1={ewX} y1="90" x2={ewX} y2={ey} className="tv-comp" /><text x={(90 + ewX) / 2} y="104" className="tv-mark-label" textAnchor="middle">east = ?</text></>}
        </g>;
      })}
      {current !== null && current !== undefined && (() => { const [x, y] = polar(current, 62); return <g><line x1="90" y1="90" x2={x} y2={y} className="tv-needle" /><circle cx={x} cy={y} r="6" className="tv-needle-dot" /></g>; })()}
      <circle cx="90" cy="90" r="5" className="tv-hub" />
      <text x="90" y="120" className="tv-mark-label" textAnchor="middle">{v.centre || 'You'}</text>
    </svg>
    {choice && <div className="tv-dirbtns" role="group" aria-label="Tap a direction">
      {DIRS.map(([n]) => { const idx = task.options.indexOf(n); return idx < 0 ? null : <button key={n} type="button" disabled={disabled} className={`tv-chip${String(value) === String(idx) ? ' is-on' : ''}`} onClick={() => onPick?.(String(idx))}>{n}</button>; })}
    </div>}
    <figcaption>{choice ? 'Tap a direction to answer.' : v.mode === 'view' ? v.caption || 'Use the dial to picture it.' : 'Tap the dial to set a bearing (to 15°), or type it.'}{!choice && current !== null && current !== undefined && v.mode !== 'view' ? ` Now: ${String(current).padStart(3, '0')}°` : ''}</figcaption>
  </figure>;
}

/* ---------- bar model ---------- */
function BarModel({ v }) {
  const [unit, setUnit] = useState('');
  const n = Number(unit);
  const ok = unit !== '' && Number.isFinite(n) && n > 0;
  const totalUnits = v.rows.reduce((s, r) => s + r.units, 0);
  const sum = ok ? n * totalUnits : null;
  const fmt = (x) => Number.isInteger(x) ? x.toLocaleString('en') : x.toFixed(2);
  return <figure className="tv-bar">
    {v.rows.map((r) => <div key={r.label} className="tv-bar-row">
      <span className="tv-bar-label">{r.label}</span>
      <span className="tv-bar-units">{Array.from({ length: r.units }, (_, i) => <span key={i} className="tv-unit" style={{ background: r.color }}>{ok ? fmt(n) : ''}</span>)}</span>
    </div>)}
    <div className="tv-bar-total"><span className="tv-brace" /> Total: <strong>{v.total.toLocaleString('en')}</strong>{v.unitName ? ` ${v.unitName}` : ''} = {totalUnits} units</div>
    <label className="tv-try">Try a value for 1 unit: <input inputMode="decimal" value={unit} onChange={(e) => setUnit(e.target.value)} className="cd-input tv-input" aria-label="Value of one unit" /></label>
    {ok && <p className={`tv-check ${Math.abs(sum - v.total) < 1e-6 ? 'is-ok' : 'is-no'}`} role="status">{totalUnits} × {fmt(n)} = {fmt(sum)} {Math.abs(sum - v.total) < 1e-6 ? '✓ matches the total. Now use it to answer the question.' : sum > v.total ? '— too big. Try a smaller unit.' : '— too small. Try a bigger unit.'}</p>}
    <figcaption>{v.caption || 'Bar model: equal boxes are equal amounts.'}</figcaption>
  </figure>;
}

/* ---------- equal groups ---------- */
function Groups({ v }) {
  const [k, setK] = useState(0);
  const filled = k * v.size;
  const full = filled === v.total;
  return <figure className="tv-groups">
    <div className="tv-groups-bar" aria-hidden="true">
      {Array.from({ length: Math.ceil(v.total / v.size) + 1 }, (_, i) => i < k ? <span key={i} className="tv-group" style={{ flex: v.size }}>{v.size}</span> : null)}
      {filled < v.total && <span className="tv-group-left" style={{ flex: v.total - filled }}>{v.total - filled} left</span>}
    </div>
    <div className="tv-row">
      <button type="button" className="tv-chip" onClick={() => setK((x) => (x * v.size < v.total ? x + 1 : x))} disabled={full || filled > v.total}>+ one {v.item} ({v.size}{v.unit ? ` ${v.unit}` : ''})</button>
      <button type="button" className="tv-chip" onClick={() => setK((x) => Math.max(0, x - 1))} disabled={k === 0}>− remove</button>
      <span role="status" className={full ? 'tv-ok' : ''}>{k} {v.item}{k === 1 ? '' : 's'} · {filled} of {v.total}{v.unit ? ` ${v.unit}` : ''}{full ? ' ✓ full' : ''}</span>
    </div>
    <figcaption>{v.caption || 'Fill the bar with equal groups.'}</figcaption>
  </figure>;
}

/* ---------- right triangle ---------- */
function Triangle({ v }) {
  const [sq, setSq] = useState(false);
  const s = 120 / Math.max(v.a, v.b);
  const A = v.a * s, B = v.b * s;
  const ox = sq ? 20 + A : 30, oy = sq ? 20 + 0 : 20;
  const W = ox + B + 30, H = oy + A + (sq ? B : 0) + 30;
  return <figure className="tv-tri">
    <svg viewBox={`0 0 ${W} ${H}`} width={Math.min(320, W * 1.4)} aria-hidden="true">
      {sq && <>
        <rect x={ox - A} y={oy} width={A} height={A} className="tv-sq a" /><text x={ox - A / 2} y={oy + A / 2 + 4} textAnchor="middle" className="tv-sq-label">{v.a}² = {v.a * v.a}</text>
        <rect x={ox} y={oy + A} width={B} height={B} className="tv-sq b" /><text x={ox + B / 2} y={oy + A + B / 2 + 4} textAnchor="middle" className="tv-sq-label">{v.b}² = {v.b * v.b}</text>
      </>}
      <polygon points={`${ox},${oy} ${ox},${oy + A} ${ox + B},${oy + A}`} className="tv-tri-shape" />
      <rect x={ox} y={oy + A - 8} width="8" height="8" className="tv-right" />
      <text x={ox - 6} y={oy + A / 2} textAnchor="end" className="tv-side">{sq ? '' : `${v.a} ${v.unit}`}</text>
      <text x={ox + B / 2} y={oy + A + 16} textAnchor="middle" className="tv-side">{sq ? '' : `${v.b} ${v.unit}`}</text>
      <text x={ox + B / 2 + 8} y={oy + A / 2 - 4} className="tv-side is-q">? {v.unit}</text>
    </svg>
    <div className="tv-row"><button type="button" className={`tv-chip${sq ? ' is-on' : ''}`} aria-pressed={sq} onClick={() => setSq((x) => !x)}>{sq ? 'Hide the squares' : 'Show the squares on the short sides'}</button></div>
    <figcaption>{sq ? 'The square on the long side has the same area as these two squares together.' : v.caption || 'A right angle: think Pythagoras.'}</figcaption>
  </figure>;
}

/* ---------- scale ruler ---------- */
function Ruler({ v }) {
  const [shown, setShown] = useState([]);
  const max = Math.ceil(v.length);
  const px = 300 / max;
  return <figure className="tv-ruler">
    <svg viewBox="0 0 330 70" width="330" aria-hidden="true">
      <rect x="15" y="10" width={v.length * px} height="14" rx="3" className="tv-ruler-bar" />
      <line x1="15" y1="34" x2={15 + max * px} y2="34" className="tv-tick" />
      {Array.from({ length: max * 2 + 1 }, (_, i) => { const x = 15 + (i / 2) * px; return <line key={i} x1={x} y1="34" x2={x} y2={i % 2 ? 40 : 46} className="tv-tick" />; })}
      {Array.from({ length: max + 1 }, (_, i) => <text key={i} x={15 + i * px} y="60" textAnchor="middle" className="tv-mark-label">{shown.includes(i) ? `${i * v.perCm} ${v.unit}` : `${i}`}</text>)}
    </svg>
    <div className="tv-row tv-ticks" role="group" aria-label="Convert a tick to real distance">
      {Array.from({ length: Math.min(max, 4) }, (_, i) => i + 1).map((i) => <button key={i} type="button" className={`tv-chip${shown.includes(i) ? ' is-on' : ''}`} onClick={() => setShown((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))}>{i} cm → ?</button>)}
    </div>
    <figcaption>Scale 1 cm : {v.perCm} {v.unit}. The bar is the plan length. Convert a few ticks, then find the pattern.</figcaption>
  </figure>;
}
