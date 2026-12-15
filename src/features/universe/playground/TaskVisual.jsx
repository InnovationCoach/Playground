import { useId, useMemo, useState } from 'react';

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
 *  healthGauge  – Human Health: move an exposure input and see the safe / caution zone
 *  physicsCurve – Maths & Physics: a curve (v², 1/d, v³ with cut-in and cut-out) with a slider
 *  dataTable    – Planetary Science: sortable mini table with a fair-test variable highlighter
 *  logicTester  – Systems: test IF rules on boundary readings, or step a WHILE loop
 * Sliders move in steps that skip the exact answer, so the learner still works it out.
 */
export function TaskVisual({ visual, task, value, onPick, disabled }) {
  if (!visual) return null;
  const Comp = { compass: Compass, bar: BarModel, groups: Groups, triangle: Triangle, ruler: Ruler, healthGauge: HealthGauge, physicsCurve: PhysicsCurve, dataTable: DataTable, logicTester: LogicTester }[visual.type];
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

/* ---------- shared maths for the new widgets (pure, exported for tests) ---------- */

/** Health gauges: what the body or habitat reading is for an exposure input. */
export const GAUGES = {
  carryLoad: (kg) => kg * 2.06, // Kepler-22 b at its highest possible gravity (NASA upper limit)
  identity: (x) => x,
  coreTemp: (min) => 37 - 0.05 * min, // −0.5 °C every 10 minutes
  radiation: (h) => h * 0.02, // mSv per hour behind aluminium
  co2: (h) => 800 + 450 * h // ppm
};

/** The zone a reading falls in. Zones are in rising order of `upTo`; `below` zones need the value under it. */
export function zoneFor(zones, value) {
  return zones.find((z) => (z.below ? value < z.upTo : value <= z.upTo)) || zones[zones.length - 1];
}

/** Physics curves: y for an x, in the units the visual shows. */
export const CURVES = {
  windForce: (v) => 200 * (v / 30) ** 2,
  insulation: (d) => (0.03 * 40 * 87) / d,
  turbine: (v) => (v < 3 || v >= 25 ? 0 : Math.min(20, (0.5 * 1.2 * 20 * v ** 3 * 0.4) / 1000))
};

/** IF rules and WHILE loops the logic tester can run. */
export const RULES = {
  gt60: { label: 'IF wind > 60 THEN ring alarm', test: (x) => x > 60 },
  gte60: { label: 'IF wind >= 60 THEN ring alarm', test: (x) => x >= 60 },
  lt60: { label: 'IF wind < 60 THEN ring alarm', test: (x) => x < 60 },
  soilLt30: { label: 'if soil < 30%: water_on() else: water_off()', test: (x) => x < 30 },
  shedWorks: { label: 'shed_load() switches off 2 kW each time', step: (s) => ({ ...s, demand: s.demand - 2 }) },
  shedBroken: { label: 'shed_load() has a bug and changes nothing', step: (s) => s }
};

/** Runs a WHILE demand > supply loop for at most `cap` passes. */
export function runWhile(rule, start, cap = 10) {
  let s = { ...start }, passes = 0;
  while (s.demand > s.supply && passes < cap) { s = RULES[rule].step(s); passes += 1; }
  return { passes, state: s, ended: !(s.demand > s.supply) };
}

const fmtNum = (x, digits = 1) => (Number.isInteger(x) ? x.toLocaleString('en') : Number(x.toFixed(digits)).toLocaleString('en'));

function Slider({ input, value, onChange, id }) {
  return <label className="tv-slider" htmlFor={id}>
    <span>{input.label}: <strong>{fmtNum(value, 2)} {input.unit}</strong></span>
    <input id={id} type="range" min={input.min} max={input.max} step={input.step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </label>;
}

/* ---------- health gauge ---------- */
function HealthGauge({ v }) {
  const id = useId();
  const [x, setX] = useState(v.input.start ?? v.input.min);
  const value = (GAUGES[v.gauge] || GAUGES.identity)(x);
  const zone = zoneFor(v.zones, value);
  const idx = v.zones.indexOf(zone);
  // Colour by meaning, not position: the last zone is good for "rising is good" gauges (water), else bad.
  const good = v.zones.findIndex((z) => /safe|healthy/i.test(z.label));
  const tone = idx === good ? 'is-safe' : /caution/i.test(zone.label) ? 'is-caution' : 'is-danger';
  return <figure className="tv-gauge">
    <strong className="tv-title">{v.title}</strong>
    <Slider input={v.input} value={x} onChange={setX} id={id} />
    <div className={`tv-gauge-read ${tone}`} role="status">
      {v.reading.label}: <strong>{fmtNum(value, v.reading.digits ?? 1)} {v.reading.unit}</strong> · {zone.label}
    </div>
    <ol className="tv-zones" aria-label="Zones">{v.zones.map((z, i) => <li key={z.label} className={i === idx ? 'is-on' : ''}>{z.label}{Number.isFinite(z.upTo) ? ` (${z.below ? 'below' : 'up to'} ${fmtNum(z.upTo)} ${v.reading.unit})` : ''}</li>)}</ol>
    <figcaption>{v.caption || 'Move the slider to test safe and unsafe levels. The answer lies between the steps.'}</figcaption>
  </figure>;
}

/* ---------- physics curve ---------- */
function PhysicsCurve({ v }) {
  const id = useId();
  const [x, setX] = useState(v.x.start ?? v.x.min);
  const f = CURVES[v.curve];
  const W = 280, H = 140, pad = 26;
  const xMin = v.x.min, xMax = v.x.max, yMax = v.y.max;
  const px = (xx) => pad + ((xx - xMin) / (xMax - xMin)) * (W - pad - 8);
  const py = (yy) => H - pad - (Math.min(yy, yMax) / yMax) * (H - pad - 8);
  const path = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 80; i += 1) { const xx = xMin + ((xMax - xMin) * i) / 80; pts.push(`${i ? 'L' : 'M'}${px(xx).toFixed(1)},${py(f(xx)).toFixed(1)}`); }
    return pts.join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.curve, xMin, xMax, yMax]);
  const y = f(x);
  const band = (v.bands || []).find((b) => (b.to !== undefined ? x < b.to : x >= b.from));
  return <figure className="tv-curve">
    <strong className="tv-title">{v.title}</strong>
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      {(v.bands || []).map((b, i) => { const a = px(b.to !== undefined ? xMin : b.from), z = px(b.to !== undefined ? b.to : xMax); return <rect key={i} x={a} y={8} width={Math.max(0, z - a)} height={H - pad - 8} className="tv-band" />; })}
      <line x1={pad} y1={H - pad} x2={W - 8} y2={H - pad} className="tv-axis" />
      <line x1={pad} y1={8} x2={pad} y2={H - pad} className="tv-axis" />
      <path d={path} className="tv-curve-line" />
      <line x1={px(x)} y1={H - pad} x2={px(x)} y2={py(y)} className="tv-comp" />
      <circle cx={px(x)} cy={py(y)} r="5" className="tv-needle-dot" />
      <text x={W - 8} y={H - 8} textAnchor="end" className="tv-mark-label">{v.x.label} ({v.x.unit})</text>
      <text x={pad + 4} y={16} className="tv-mark-label">{v.y.label} ({v.y.unit})</text>
    </svg>
    <Slider input={v.x} value={x} onChange={setX} id={id} />
    <p className="tv-check" role="status">{v.y.label} at {fmtNum(x, 2)} {v.x.unit}: <strong>{fmtNum(y, 1)} {v.y.unit}</strong>{band ? ` · ${band.label}` : ''}</p>
    <figcaption>{v.caption}</figcaption>
  </figure>;
}

/* ---------- data table ---------- */
function DataTable({ v }) {
  const [sort, setSort] = useState(null); // { key, dir }
  const [fair, setFair] = useState(false);
  const [compare, setCompare] = useState(false);
  const constant = useMemo(() => new Set(v.columns.filter((col, i) => i > 0 && v.rows.every((r) => r[col.key] === v.rows[0][col.key])).map((col) => col.key)), [v]);
  const rows = useMemo(() => {
    if (!sort) return v.rows;
    return [...v.rows].sort((a, b) => {
      const x = a[sort.key], y = b[sort.key];
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.dir * d;
    });
  }, [v.rows, sort]);
  const short = (r) => v.compare && r[v.compare[0]] < r[v.compare[1]];
  return <figure className="tv-table">
    <strong className="tv-title">{v.title}</strong>
    <div className="tv-table-scroll">
      <table>
        <thead><tr>{v.columns.map((col) => {
          const on = sort?.key === col.key;
          return <th key={col.key} scope="col" aria-sort={on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'} className={fair ? (constant.has(col.key) ? 'is-same' : col === v.columns[0] ? '' : 'is-varies') : ''}>
            <button type="button" onClick={() => setSort((s) => (s?.key === col.key ? { key: col.key, dir: -s.dir } : { key: col.key, dir: 1 }))}>
              {col.label}{col.unit ? ` (${col.unit})` : ''} {on ? (sort.dir > 0 ? '▲' : '▼') : '↕'}
            </button>
            {fair && col !== v.columns[0] && <span className="tv-fair-tag">{constant.has(col.key) ? 'kept the same' : 'changes'}</span>}
          </th>;
        })}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className={compare && short(r) ? 'is-short' : ''}>{v.columns.map((col) => <td key={col.key}>{typeof r[col.key] === 'number' ? fmtNum(r[col.key], 2) : r[col.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <div className="tv-row">
      <button type="button" className={`tv-chip${fair ? ' is-on' : ''}`} aria-pressed={fair} onClick={() => setFair((f) => !f)}>Fair test: what changes?</button>
      {v.compare && <button type="button" className={`tv-chip${compare ? ' is-on' : ''}`} aria-pressed={compare} onClick={() => setCompare((x) => !x)}>Mark what falls short</button>}
    </div>
    {v.limit && <p className="tv-note">{v.limit.label}</p>}
    <figcaption>{v.note || 'Tap a column heading to sort. A fair test changes one thing and keeps the rest the same.'}</figcaption>
  </figure>;
}

/* ---------- logic tester ---------- */
function LogicTester({ v }) {
  const [reading, setReading] = useState(null);
  const [custom, setCustom] = useState('');
  const [runs, setRuns] = useState({});
  if (v.mode === 'while') {
    return <figure className="tv-logic">
      <strong className="tv-title">WHILE {v.variable} &gt; supply: {v.action}</strong>
      <p className="tv-note">Start: demand {v.start.demand} {v.unit}, supply {v.start.supply} {v.unit}.</p>
      <ul className="tv-rules">{v.rules.map((r) => {
        const out = runs[r];
        return <li key={r}>
          <code>{RULES[r].label}</code>
          <button type="button" className="tv-chip" onClick={() => setRuns((x) => ({ ...x, [r]: runWhile(r, v.start) }))}>Run it</button>
          {out && <span role="status" className={out.ended ? 'tv-ok' : 'tv-bad'}>{out.ended ? `Stops after ${out.passes} passes (demand ${out.state.demand} kW).` : `Still looping after ${out.passes} passes… demand is still ${out.state.demand} kW.`}</span>}
        </li>;
      })}</ul>
      <figcaption>Run each version. A loop must change something its condition checks, or it never ends.</figcaption>
    </figure>;
  }
  const x = reading ?? (custom !== '' && Number.isFinite(Number(custom)) ? Number(custom) : null);
  return <figure className="tv-logic">
    <strong className="tv-title">Test the rule{v.rules.length > 1 ? 's' : ''} with boundary readings</strong>
    <div className="tv-row" role="group" aria-label={`Pick a ${v.variable} reading`}>
      {v.readings.map((r) => <button key={r} type="button" className={`tv-chip${reading === r ? ' is-on' : ''}`} aria-pressed={reading === r} onClick={() => { setReading(r); setCustom(''); }}>{r} {v.unit}</button>)}
      <label className="tv-try">or type: <input className="cd-input tv-input" inputMode="decimal" value={custom} onChange={(e) => { setCustom(e.target.value); setReading(null); }} aria-label={`Your own ${v.variable} reading`} /></label>
    </div>
    <ul className="tv-rules">{v.rules.map((r) => <li key={r}>
      <code>{RULES[r].label}</code>
      {x !== null && <span role="status" className={RULES[r].test(x) ? 'tv-ok' : 'tv-muted'}>{v.variable} = {x} {v.unit} → {RULES[r].test(x) ? `${v.action} ✓` : v.elseAction || 'nothing happens'}</span>}
    </li>)}</ul>
    <figcaption>Try the value just below, exactly on, and just above the limit.</figcaption>
  </figure>;
}
