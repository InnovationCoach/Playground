/**
 * Activity 2: Bunker Survival (3D builder).
 *
 * 1 Mission   - pick the hazard and the hull, from 3D icons.
 * 2 Build     - place modules on the underground floor plan in a live 3D
 *               bunker (or a 2D plan where WebGL is unavailable).
 * 3 Simulate  - seal the door and watch 90 days play out, day by day.
 * 4 Debrief   - what failed and why, advice from the model, leaderboard.
 *
 * The model lives in bunkerModel.js and is pure and tested; this file only
 * draws it.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, db, getDocs, serverTimestamp } from '../../../firebase.js';
import {
  AIR_LIMIT_AQI, BUDGET, COLS, CREW, FLOOD_LIMIT_L, HAZARDS, HEAT_LIMIT_C, HULLS, KINDS, MISSION_DAYS, MODULES,
  WATER_L_PER_PERSON_DAY, adviceFor, canPlace, countModules, designCost, simulate, validateDesign
} from './bunkerModel.js';
import { buildHazard, buildHull, buildModule, hasWebGL, renderIcons } from './bunker3D.js';
import { useBunkerDesign } from './useBunkerDesign.js';
import './bunker.css';

const BunkerScene3D = lazy(() => import('./BunkerScene3D.jsx'));

const STAGES = [
  { id: 'mission', n: 1, icon: '🎯', t: 'Mission' },
  { id: 'build', n: 2, icon: '🏗️', t: 'Build' },
  { id: 'simulate', n: 3, icon: '⏱️', t: 'Run 90 days' },
  { id: 'debrief', n: 4, icon: '🏆', t: 'Debrief' }
];

const money = (n) => `$${Math.round(n).toLocaleString()}`;

// ---------------------------------------------------------------------------
// 3D icons: rendered once off-screen from the same models the scene uses.
// ---------------------------------------------------------------------------
function useIcons() {
  const [icons, setIcons] = useState({});
  useEffect(() => {
    const t = setTimeout(() => {
      setIcons(renderIcons([
        ...Object.values(HAZARDS).map((h) => [`hazard:${h.id}`, () => buildHazard(h.id)]),
        ...Object.values(HULLS).map((h) => [`hull:${h.id}`, () => buildHull(h)]),
        ...Object.keys(MODULES).map((id) => [`module:${id}`, () => buildModule(id)])
      ]));
    }, 30);
    return () => clearTimeout(t);
  }, []);
  return icons;
}

function Icon3D({ src, emoji, label, size = 'md' }) {
  return (
    <span className={`bk-icon bk-icon-${size}`} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : <span className="bk-icon-emoji">{emoji}</span>}
      <span className="sr-only">{label}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Stage 1: Mission
// ---------------------------------------------------------------------------
function MissionStage({ state, set, icons, goTo }) {
  const ready = state.hazardId && state.hullId;
  return (
    <section className="bk-card" aria-labelledby="bk-mission-title">
      <h3 id="bk-mission-title">🎯 Choose your disaster</h3>
      <p className="bk-muted">Your crew of {CREW} must survive {MISSION_DAYS} days underground. Each hazard attacks a different weakness.</p>
      <div className="bk-choice-grid" role="radiogroup" aria-label="Hazard">
        {Object.values(HAZARDS).map((h) => (
          <button key={h.id} type="button" role="radio" aria-checked={state.hazardId === h.id}
            className={`bk-choice ${state.hazardId === h.id ? 'is-on' : ''}`} style={{ '--c': h.colour }}
            onClick={() => set({ hazardId: h.id })}>
            <Icon3D src={icons[`hazard:${h.id}`]} emoji={h.emoji} label={h.name} size="lg" />
            <strong>{h.name}</strong>
            <span className="bk-small">{h.brief}</span>
            <span className="bk-threat">⚠️ {h.threat}</span>
          </button>
        ))}
      </div>

      <h3 className="bk-gap">🧱 Choose your hull</h3>
      <div className="bk-choice-grid bk-hulls" role="radiogroup" aria-label="Hull">
        {Object.values(HULLS).map((h) => (
          <button key={h.id} type="button" role="radio" aria-checked={state.hullId === h.id}
            className={`bk-choice ${state.hullId === h.id ? 'is-on' : ''}`} style={{ '--c': '#38bdf8' }}
            onClick={() => set({ hullId: h.id })}>
            <Icon3D src={icons[`hull:${h.id}`]} emoji="🧱" label={h.name} size="lg" />
            <strong>{h.name}</strong>
            <span className="bk-price">{money(h.cost)}</span>
            <span className="bk-small">{h.note}</span>
            <span className="bk-bars">
              <Bar label="Strength" v={h.strength} />
              <Bar label="Insulation" v={h.insulation * 100} />
              <Bar label="Waterproof" v={h.waterproof * 100} />
            </span>
          </button>
        ))}
      </div>

      <label className="bk-field">
        <span>Name your bunker</span>
        <input type="text" maxLength={40} value={state.bunkerName} placeholder="e.g. Vault Alpha"
          onChange={(e) => set({ bunkerName: e.target.value })} />
      </label>
      <button type="button" className="bk-btn" disabled={!ready} onClick={() => goTo('build')}>Start building →</button>
    </section>
  );
}

function Bar({ label, v }) {
  return (
    <span className="bk-bar">
      <span className="bk-bar-label">{label}</span>
      <span className="bk-bar-track"><span className="bk-bar-fill" style={{ width: `${Math.round(v)}%` }} /></span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Stage 2: Build
// ---------------------------------------------------------------------------
function buildStats(state) {
  const counts = countModules(state.grid);
  const n = (id) => counts[id] || 0;
  const cost = designCost(state);
  const beds = n('bunks') * MODULES.bunks.sleeps;
  const waterDays = Math.floor((n('tank') * MODULES.tank.water) / (CREW * WATER_L_PER_PERSON_DAY));
  const foodDays = Math.floor((n('food') * MODULES.food.food) / CREW);
  const supply = n('solar') * MODULES.solar.solar + n('geo') * MODULES.geo.output + n('diesel') * MODULES.diesel.output;
  const demand = CREW * 2 + n('watergen') * 8 + (n('scrubber') ? 6 : n('nbc') ? 3 : n('hepa') ? 1 : 0) + n('cooler') * 10 + n('pump') * 2;
  return { counts, cost, beds, waterDays, foodDays, makesWater: n('watergen') > 0, supply, demand };
}

function Plan2D({ grid, tool, onCellClick }) {
  return (
    <div className="bk-plan" role="grid" aria-label="Bunker floor plan" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
      {grid.map((id, i) => {
        const m = MODULES[id];
        const ok = !tool || tool === 'erase' || canPlace(tool, i);
        return (
          <button key={i} type="button" role="gridcell" className={`bk-plan-cell ${i < COLS ? 'is-top' : ''} ${ok ? '' : 'is-blocked'}`}
            aria-label={`Cell ${i + 1}${i < COLS ? ', surface row' : ''}: ${m ? m.name : 'empty'}`}
            onClick={() => onCellClick(i)}>
            {m ? <><span className="bk-plan-emoji">{m.emoji}</span><span className="bk-plan-name">{m.name}</span></> : <span className="bk-plan-empty">+</span>}
          </button>
        );
      })}
    </div>
  );
}

function BuildStage({ state, set, setCell, update, icons, goTo, webgl }) {
  const [tool, setTool] = useState('bunks');
  const [view, setView] = useState(webgl ? '3d' : '2d');
  const [notice, setNotice] = useState('');
  const stats = buildStats(state);
  const problems = validateDesign(state);
  const over = stats.cost > BUDGET;

  const onCellClick = (i) => {
    if (tool === 'erase') { setCell(i, ''); return; }
    if (!canPlace(tool, i)) { setNotice(`${MODULES[tool].name} must go in the top row, next to the surface.`); return; }
    setNotice('');
    setCell(i, state.grid[i] === tool ? '' : tool);
  };

  return (
    <section className="bk-build" aria-labelledby="bk-build-title">
      <div className="bk-card bk-palette">
        <h3 id="bk-build-title">🧰 Build tools</h3>
        <p className="bk-small bk-muted">Pick a module, then click a cell to place it. Click it again to remove it.</p>
        {KINDS.map((k) => (
          <div key={k.id} className="bk-kind">
            <span className="bk-kind-label">{k.label}</span>
            <div className="bk-tools">
              {Object.values(MODULES).filter((m) => m.kind === k.id).map((m) => (
                <button key={m.id} type="button" className={`bk-tool ${tool === m.id ? 'is-on' : ''}`} aria-pressed={tool === m.id}
                  title={m.note} onClick={() => setTool(m.id)}>
                  <Icon3D src={icons[`module:${m.id}`]} emoji={m.emoji} label={m.name} />
                  <span className="bk-tool-name">{m.name}</span>
                  <span className="bk-tool-price">{money(m.cost)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="bk-tools bk-tools-row">
          <button type="button" className={`bk-tool bk-tool-erase ${tool === 'erase' ? 'is-on' : ''}`} aria-pressed={tool === 'erase'} onClick={() => setTool('erase')}>
            <span className="bk-icon bk-icon-md"><span className="bk-icon-emoji">🧽</span></span><span className="bk-tool-name">Eraser</span>
          </button>
          <button type="button" className="bk-btn ghost" onClick={() => update((s) => ({ ...s, grid: s.grid.map(() => '') }))}>Clear all</button>
        </div>
        {tool !== 'erase' && <p className="bk-tool-note">{MODULES[tool].emoji} <strong>{MODULES[tool].name}:</strong> {MODULES[tool].note}</p>}
      </div>

      <div className="bk-stagecol">
        <div className="bk-view-head">
          <div>
            <strong>{state.bunkerName || 'Your bunker'}</strong>
            <span className="bk-small bk-muted"> · {HULLS[state.hullId]?.name} vs {HAZARDS[state.hazardId]?.emoji} {HAZARDS[state.hazardId]?.name}</span>
          </div>
          <div className="bk-seg" role="group" aria-label="View">
            <button type="button" className={view === '3d' ? 'is-on' : ''} disabled={!webgl} onClick={() => setView('3d')}>🧊 3D</button>
            <button type="button" className={view === '2d' ? 'is-on' : ''} onClick={() => setView('2d')}>🗺️ Plan</button>
          </div>
        </div>
        {view === '3d' ? (
          <Suspense fallback={<div className="bk-scene bk-loading">Loading 3D bunker…</div>}>
            <BunkerScene3D hullId={state.hullId} grid={state.grid} tool={tool} onCellClick={onCellClick} building />
          </Suspense>
        ) : <Plan2D grid={state.grid} tool={tool} onCellClick={onCellClick} />}
        <p className="bk-small bk-muted bk-hint">{view === '3d' ? 'Click a floor tile to build · drag to orbit · scroll to zoom. The top row (darker) touches the surface: doors go there.' : 'The top row touches the surface: doors go there.'}</p>
        {notice && <p className="bk-notice" role="status">{notice}</p>}

        <div className="bk-stats" aria-label="Design check">
          <div className={`bk-stat ${over ? 'is-bad' : ''}`}>
            <span>Budget</span><b>{money(stats.cost)}</b>
            <span className="bk-bar-track"><span className="bk-bar-fill" style={{ width: `${Math.min(100, (stats.cost / BUDGET) * 100)}%` }} /></span>
            <small>of {money(BUDGET)}</small>
          </div>
          <div className={`bk-stat ${stats.beds < CREW ? 'is-bad' : 'is-good'}`}><span>Beds</span><b>{stats.beds} / {CREW}</b><small>one each</small></div>
          <div className={`bk-stat ${stats.waterDays < MISSION_DAYS && !stats.makesWater ? 'is-warn' : 'is-good'}`}><span>Water</span><b>{stats.waterDays} days</b><small>{stats.makesWater ? '+ water maker' : 'stored only'}</small></div>
          <div className={`bk-stat ${stats.foodDays < MISSION_DAYS ? 'is-warn' : 'is-good'}`}><span>Food</span><b>{stats.foodDays} days</b><small>need {MISSION_DAYS}</small></div>
          <div className={`bk-stat ${stats.supply < stats.demand ? 'is-warn' : 'is-good'}`}><span>Power</span><b>{stats.supply} / {stats.demand} kWh</b><small>best day vs need</small></div>
        </div>

        {problems.length > 0 && (
          <ul className="bk-problems" aria-label="Fix before sealing the door">
            {problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        <div className="bk-actions">
          <button type="button" className="bk-btn ghost" onClick={() => goTo('mission')}>← Mission</button>
          <button type="button" className="bk-btn big" disabled={problems.length > 0} onClick={() => goTo('simulate')}>🔒 Seal the door &amp; run {MISSION_DAYS} days</button>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Stage 3: Simulate
// ---------------------------------------------------------------------------
function Gauge({ label, value, max, unit, limit, danger, display }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={`bk-gauge ${danger ? 'is-bad' : ''}`}>
      <div className="bk-gauge-head"><span>{label}</span><b>{display ?? `${Math.round(value).toLocaleString()}${unit}`}</b></div>
      <div className="bk-bar-track"><span className="bk-bar-fill" style={{ width: `${pct}%` }} />{limit != null && <span className="bk-limit" style={{ left: `${(limit / max) * 100}%` }} />}</div>
    </div>
  );
}

function SimulateStage({ state, update, result, goTo, webgl }) {
  const [dayIndex, setDayIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const last = result.days.length;
  const recorded = useRef(false);

  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setDayIndex((d) => {
      if (d >= last) { setPlaying(false); return d; }
      return d + 1;
    }), 1000 / speed);
    return () => clearInterval(t);
  }, [playing, speed, last]);

  const finished = dayIndex >= last;
  useEffect(() => {
    if (!finished || recorded.current) return;
    recorded.current = true;
    update((s) => ({
      ...s,
      runs: [...(s.runs || []), { hazardId: s.hazardId, hullId: s.hullId, survivedDays: result.survivedDays, score: result.score, cost: result.cost, success: result.success, at: Date.now() }].slice(-10)
    }));
  }, [finished, result, update]);

  const day = dayIndex > 0 ? result.days[dayIndex - 1] : null;
  const first = result.days[0];
  const startWater = first ? first.water + CREW * WATER_L_PER_PERSON_DAY : 1;
  const startFood = first ? first.food + CREW : 1;
  const events = result.events.filter((e) => e.day <= dayIndex).slice().reverse();
  const out = day?.outside;

  return (
    <section className="bk-sim" aria-labelledby="bk-sim-title">
      <div className="bk-stagecol">
        <div className="bk-view-head">
          <h3 id="bk-sim-title">⏱️ Day <span className="bk-daynum">{dayIndex}</span> <span className="bk-muted">/ {MISSION_DAYS}</span></h3>
          {out && <span className="bk-outside">{HAZARDS[state.hazardId].emoji} {out.label} · {out.temp} °C · AQI {out.aqi}{out.wind >= 40 ? ` · wind ${out.wind}` : ''}{out.flood > 0 ? ` · flood ${Math.round(out.flood * 100)}%` : ''}</span>}
        </div>
        {webgl ? (
          <Suspense fallback={<div className="bk-scene bk-loading">Loading 3D bunker…</div>}>
            <BunkerScene3D hullId={state.hullId} grid={state.grid} building={false} day={day} height={420} />
          </Suspense>
        ) : <Plan2D grid={state.grid} tool={null} onCellClick={() => {}} />}

        <div className="bk-player">
          <button type="button" className="bk-btn" onClick={() => { if (finished) setDayIndex(0); setPlaying((p) => !p); }}>
            {playing ? '⏸ Pause' : finished ? '↺ Replay' : dayIndex ? '▶ Resume' : '▶ Start the clock'}
          </button>
          <input type="range" min={0} max={last} value={dayIndex} aria-label="Day"
            onChange={(e) => { setPlaying(false); setDayIndex(Number(e.target.value)); }} />
          <div className="bk-seg" role="group" aria-label="Speed">
            {[1, 3, 8].map((s) => <button key={s} type="button" className={speed === s ? 'is-on' : ''} onClick={() => setSpeed(s)}>{s}×</button>)}
          </div>
        </div>

        {finished && (
          <div className={`bk-outcome ${result.success ? 'is-win' : 'is-lose'}`} role="status">
            <strong>{result.success ? `✅ Your crew survived all ${MISSION_DAYS} days!` : `🚨 Evacuate! Day ${result.survivedDays + 1}: ${result.failure.text}`}</strong>
            <button type="button" className="bk-btn" onClick={() => goTo('debrief')}>See the debrief →</button>
          </div>
        )}
      </div>

      <aside className="bk-card bk-dash" aria-label="Life support">
        <h3>🫀 Life support</h3>
        <Gauge label="💧 Water" value={day ? day.water : startWater} max={Math.max(startWater, 1)} unit=" L" danger={day && day.water < CREW * WATER_L_PER_PERSON_DAY * 5} />
        <Gauge label="🥫 Food" value={day ? day.food : startFood} max={Math.max(startFood, 1)} unit=" meals" danger={day && day.food < CREW * 5} />
        <Gauge label="🔋 Battery" value={day ? day.battery : 1} max={day ? day.batteryCap : 1} unit=" kWh" danger={day && day.powered < 1} display={day ? `${day.battery} kWh${day.powered < 1 ? ` · ${Math.round(day.powered * 100)}% load` : day.battery === 0 && day.fuel > 0 ? ' · on diesel' : ''}` : 'full'} />
        <Gauge label="🌡️ Inside" value={day ? day.insideTemp : 25} max={45} unit=" °C" limit={HEAT_LIMIT_C} danger={day && day.insideTemp > HEAT_LIMIT_C} display={`${day ? day.insideTemp : 25} °C`} />
        <Gauge label="🌬️ Air" value={day ? day.insideAqi : 15} max={300} unit=" AQI" limit={AIR_LIMIT_AQI} danger={day && day.insideAqi > AIR_LIMIT_AQI} />
        <Gauge label="🧱 Hull" value={day ? day.integrity : 100} max={100} unit="%" danger={day && day.integrity < 50} />
        <Gauge label="🌊 Water inside" value={day ? day.floodInside : 0} max={FLOOD_LIMIT_L} unit=" L" danger={day && day.floodInside > FLOOD_LIMIT_L * 0.5} />
        <h4>📜 Log</h4>
        <ol className="bk-log" aria-live="polite">
          {events.slice(0, 8).map((e, i) => <li key={`${e.day}-${i}`} className={`is-${e.type}`}><span>Day {e.day}</span>{e.text}</li>)}
        </ol>
      </aside>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Stage 4: Debrief
// ---------------------------------------------------------------------------
function Spark({ values, max, colour, limit, label }) {
  const w = 260; const h = 60;
  const pts = values.map((v, i) => `${(i / Math.max(1, MISSION_DAYS - 1)) * w},${h - (Math.min(v, max) / max) * h}`).join(' ');
  return (
    <figure className="bk-spark">
      <figcaption>{label}</figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} preserveAspectRatio="none">
        {limit != null && <line x1="0" x2={w} y1={h - (limit / max) * h} y2={h - (limit / max) * h} className="bk-spark-limit" />}
        <polyline points={pts} fill="none" stroke={colour} strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </figure>
  );
}

function Leaderboard({ uid, state, result }) {
  const [rows, setRows] = useState(null);
  const [commander, setCommander] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    try {
      const snap = await getDocs(collection(db, 'bunker_leaderboard'));
      const list = [];
      snap.forEach?.((d) => list.push({ id: d.id, ...d.data() }));
      setRows(list.sort((a, b) => (b.survivalScore || 0) - (a.survivalScore || 0)).slice(0, 10));
    } catch {
      setRows([]);
    }
  };
  useEffect(() => { load(); }, []);

  const publish = async () => {
    if (!uid || !commander.trim()) { setStatus('Add your commander name first.'); return; }
    setStatus('Publishing…');
    try {
      await addDoc(collection(db, 'bunker_leaderboard'), {
        userId: uid,
        commanderName: commander.trim().slice(0, 30),
        bunkerName: (state.bunkerName || 'Vault Alpha').slice(0, 40),
        survivalDays: result.survivedDays,
        survivalScore: result.score,
        efficiency: Math.round((result.survivedDays / (result.cost / 10000)) * 100) / 100,
        totalCost: result.cost,
        hazard: state.hazardId,
        hull: state.hullId,
        createdAt: serverTimestamp()
      });
      setStatus('Published! 🏆');
      load();
    } catch (err) {
      setStatus(`Could not publish: ${err?.message || 'try again'}`);
    }
  };

  return (
    <div className="bk-card">
      <h3>🏆 Leaderboard</h3>
      <div className="bk-publish">
        <input type="text" maxLength={30} placeholder="Commander name" value={commander} onChange={(e) => setCommander(e.target.value)} aria-label="Commander name" />
        <button type="button" className="bk-btn" onClick={publish}>Record this run</button>
      </div>
      {status && <p className="bk-small" role="status">{status}</p>}
      {rows === null ? <p className="bk-muted bk-small">Loading…</p> : rows.length === 0 ? <p className="bk-muted bk-small">No runs recorded yet. Be the first!</p> : (
        <table className="bk-table">
          <thead><tr><th>#</th><th>Bunker</th><th>Hazard</th><th>Days</th><th>Score</th><th>Cost</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>{['🥇', '🥈', '🥉'][i] || i + 1}</td>
                <td><strong>{r.bunkerName}</strong><br /><span className="bk-muted bk-small">Cmdr. {r.commanderName}</span></td>
                <td>{HAZARDS[r.hazard]?.emoji || ''} {HAZARDS[r.hazard]?.name || r.hazard}</td>
                <td>{r.survivalDays}</td><td>{r.survivalScore}</td><td>{money(r.totalCost || 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function DebriefStage({ uid, state, set, result, goTo }) {
  const tips = adviceFor(state, result);
  const temps = result.days.map((d) => d.insideTemp);
  const water = result.days.map((d) => d.water);
  const air = result.days.map((d) => d.insideAqi);
  return (
    <section className="bk-debrief">
      <div className={`bk-card bk-verdict ${result.success ? 'is-win' : 'is-lose'}`}>
        <div className="bk-score" style={{ '--p': result.score }}><b>{result.score}</b><span>/ 100</span></div>
        <div>
          <h3>{result.success ? '✅ Mission complete' : '🚨 Mission failed'}</h3>
          <p>{result.success ? `All ${CREW} crew walked out after ${MISSION_DAYS} days.` : `The crew held out ${result.survivedDays} days. ${result.failure.text}`}</p>
          <p className="bk-small bk-muted">Cost {money(result.cost)} of {money(BUDGET)} · Peak inside {result.margins.peakTemp} °C · Worst air {result.margins.peakAqi} AQI · Lowest hull {result.margins.minIntegrity}%</p>
        </div>
      </div>
      <div className="bk-card">
        <h3>📈 What happened inside</h3>
        <div className="bk-sparks">
          <Spark values={temps} max={45} colour="#f97316" limit={HEAT_LIMIT_C} label="Inside temperature (limit 35 °C)" />
          <Spark values={water} max={Math.max(...water, 1)} colour="#38bdf8" label="Water stored" />
          <Spark values={air} max={300} colour="#a8a29e" limit={AIR_LIMIT_AQI} label="Inside air (limit 150 AQI)" />
        </div>
        <h3 className="bk-gap">🧠 Engineer's notes</h3>
        <ul className="bk-tips">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
        <div className="bk-actions">
          <button type="button" className="bk-btn" onClick={() => goTo('build')}>🔧 Improve the design</button>
          <button type="button" className="bk-btn ghost" onClick={() => { set({ stage: 'mission' }); }}>🎯 Try another hazard</button>
        </div>
      </div>
      <Leaderboard uid={uid} state={state} result={result} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// The activity
// ---------------------------------------------------------------------------
export function BunkerSurvival({ uid }) {
  const { state, set, setCell, update, syncState } = useBunkerDesign(uid);
  const icons = useIcons();
  const webgl = useMemo(() => hasWebGL(), []);
  const valid = validateDesign(state).length === 0;
  const result = useMemo(() => (valid ? simulate(state) : null), [valid, state.hazardId, state.hullId, state.grid]); // eslint-disable-line react-hooks/exhaustive-deps

  let stage = state.stage;
  if (stage !== 'mission' && !(state.hazardId && state.hullId)) stage = 'mission';
  if ((stage === 'simulate' || stage === 'debrief') && !result) stage = 'build';

  const goTo = (s) => { set({ stage: s }); window.scrollTo?.({ top: 0, behavior: 'smooth' }); };
  const canOpen = (id) => id === 'mission' || (id === 'build' && state.hazardId && state.hullId) || ((id === 'simulate' || id === 'debrief') && Boolean(result));

  return (
    <div className="container bk" data-testid="bunker-survival">
      <header className="bk-hero">
        <div>
          <h2>Bunker Survival: Build &amp; Endure</h2>
          <p>Design an underground shelter module by module, seal the door, and watch {MISSION_DAYS} days of disaster unfold. Every litre, kilowatt and wall matters.</p>
        </div>
        <span className={`bk-sync ${syncState}`}>{syncState === 'saved' ? '☁️ Saved' : syncState === 'saving' ? 'Saving…' : syncState === 'local-only' ? '💾 Saved on this device' : ''}</span>
      </header>

      <nav className="bk-stages" aria-label="Activity steps">
        {STAGES.map((s) => (
          <button key={s.id} type="button" className={`bk-stage ${stage === s.id ? 'is-active' : ''}`} disabled={!canOpen(s.id)}
            aria-current={stage === s.id ? 'step' : undefined} onClick={() => goTo(s.id)}>
            <span className="bk-stage-n">{s.icon} Step {s.n}</span>
            <span className="bk-stage-t">{s.t}</span>
          </button>
        ))}
      </nav>

      {stage === 'mission' && <MissionStage state={state} set={set} icons={icons} goTo={goTo} />}
      {stage === 'build' && <BuildStage state={state} set={set} setCell={setCell} update={update} icons={icons} goTo={goTo} webgl={webgl} />}
      {stage === 'simulate' && result && <SimulateStage key={`${state.hazardId}-${state.hullId}-${state.grid.join(',')}`} state={state} update={update} result={result} goTo={goTo} webgl={webgl} />}
      {stage === 'debrief' && result && <DebriefStage uid={uid} state={state} set={set} result={result} goTo={goTo} />}

      <footer className="bk-small bk-muted bk-foot">A simplified teaching model: water need from the Sphere Handbook (15 L per person per day), air limit from the US EPA AQI. Everything else is a labelled estimate or assumption in bunkerModel.js.</footer>
    </div>
  );
}

export default BunkerSurvival;
