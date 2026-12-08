import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CloudLightning, Hammer, Map as MapIcon, RotateCw, Timer, Trash2, Undo2, Users, X, Zap } from 'lucide-react';
import { BUILD_PARTS, GRID_SIZE, PAD_CELL, getLayout, partAllowance, partById } from './buildBay.js';
import { STORM_SITES, WIND_DIRS, damageBand } from './stormModel.js';
import { StormResults } from './StormResults.jsx';
import { ShareToGallery, StormGallery } from './StormGallery.jsx';
import { PREDICT_BANDS, compareLayouts, predictChoices, predictionReady, stormStory } from './stormLessons.js';
import {
  WARNING_SECONDS, countdownLabel, forecastWind, saveSurfaceLayout, secondsLeft, surfacePick, surfaceStorm
} from './surfaceStorm.js';
import './surfaceStorm.css';

const KIT_FIRST = (p) => (p.source.type === 'crewkit' && p.source.id === 'crew-storm-shelter' ? 0 : p.source.type === 'starter' ? 2 : 1);

/**
 * State for a storm test on the planet surface. Phases:
 * build (place parts on the ground) → warning (countdown, building still allowed)
 * → storm (replay where the base stands) → done (results; build again for a new forecast).
 * The storm uses the layout as it is when the countdown ends.
 * Before the warning the learner predicts the score (and, if they like, the hardest-hit part).
 * After a storm they can keep the layout as Layout A; later storms then rerun Layout A
 * in the same storm so the two layouts are a fair test. None of this is saved.
 */
const FRESH = { phase: 'build', armed: null, rot: 0, remove: false, stormsRun: 0, endsAt: null, runId: 0, result: null, prediction: null, stormItems: null, layoutA: null, compare: null, story: 0, message: 'Choose a part, then click a plot on the ground.' };

export function useSurfaceStormSession({ active = true, state, planetId, base, onChange }) {
  const [session, setSession] = useState(FRESH);
  useEffect(() => { if (!active) setSession(FRESH); }, [active]);
  const [heights, setHeights] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const items = useMemo(() => getLayout(state, planetId), [state, planetId]);
  const allowance = useMemo(() => partAllowance(state, planetId), [state, planetId]);
  const forecast = forecastWind(session.stormsRun);
  const live = useRef({ items, heights });
  live.current = { items, heights };

  const set = (patch) => setSession((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const onPick = useCallback((x, z) => {
    const s = sessionRef.current;
    const res = surfacePick(state, planetId, live.current.items, { armed: s.armed, rot: s.rot, remove: s.remove }, x, z);
    if (res.changed) onChange(saveSurfaceLayout(state, planetId, res.items));
    setSession((cur) => ({ ...cur, message: res.message, armed: res.armedLeft === 0 ? null : cur.armed }));
  }, [state, planetId, onChange]);

  const hitNow = useCallback(() => {
    setSession((s) => {
      const windFrom = forecastWind(s.stormsRun);
      const { items: now, heights } = live.current;
      return {
        ...s, phase: 'storm', endsAt: null, runId: s.runId + 1, story: 0, stormItems: now,
        result: surfaceStorm(now, base, windFrom, heights),
        compare: s.layoutA ? { ...compareLayouts(s.layoutA.items, now, { site: base.site, windFrom, heights }), from: s.layoutA.from || null } : null,
        message: `The storm is here, from the ${WIND_DIRS[windFrom].word}!`
      };
    });
  }, [base]);

  useEffect(() => {
    if (!active || session.phase !== 'warning') return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active, session.phase]);
  useEffect(() => {
    if (active && session.phase === 'warning' && secondsLeft(session.endsAt, now) === 0) hitNow();
  }, [active, session.phase, session.endsAt, now, hitNow]);

  const actions = {
    arm: (id) => set({ armed: id, remove: false, message: 'Click a plot on the ground to place it.' }),
    turn: () => set((s) => ({ rot: (s.rot + 1) % 4, message: 'The next part will face the new way. Click a placed part to turn it.' })),
    toggleRemove: () => set((s) => ({ remove: !s.remove, message: s.remove ? 'Remove mode off.' : 'Remove mode on: click a part to remove it.' })),
    startWarning: () => {
      if (!live.current.items.length) { set({ message: 'Place some parts before the storm comes.' }); return; }
      if (!predictionReady(sessionRef.current.prediction)) { set({ message: 'Make your prediction first: how well will the base hold up?' }); return; }
      setNow(Date.now());
      set({ phase: 'warning', endsAt: Date.now() + WARNING_SECONDS * 1000, message: 'Storm warning! Keep building until it arrives.' });
    },
    stormNow: hitNow,
    rebuild: () => set({ phase: 'build', result: null, compare: null, prediction: null, message: 'Fix your shelter, predict again, then face the next storm.' }),
    predict: (patch) => set((s) => ({ prediction: { ...(s.prediction || {}), ...patch } })),
    story: (i) => set({ story: i }),
    keepA: () => set((s) => (s.stormItems ? { layoutA: { items: s.stormItems, score: s.result?.score ?? null, windWord: s.result?.windWord }, message: 'Saved as Layout A. Change the layout and the next storm compares the two.' } : {})),
    useAsA: (entry) => set({ layoutA: { items: entry.items, score: null, windWord: null, from: entry.authorName }, message: `${entry.authorName}'s layout is now Layout A. Your next storm compares it with yours.` }),
    clearA: () => set({ layoutA: null, compare: null, message: 'Layout A cleared.' }),
    restoreA: () => {
      const a = sessionRef.current.layoutA;
      if (!a) return;
      const counts = {};
      for (const it of a.items) counts[it.partId] = (counts[it.partId] || 0) + 1;
      if (Object.entries(counts).some(([id, n]) => n > (allowance[id] || 0))) { set({ message: 'Layout A uses parts you no longer have, so it cannot be put back.' }); return; }
      onChange(saveSurfaceLayout(state, planetId, a.items));
      set({ message: 'Layout A is back on the ground.' });
    },
    replayDone: () => set((s) => (s.phase === 'storm' ? { phase: 'done', stormsRun: s.stormsRun + 1, message: 'The storm has passed.' } : {}))
  };

  const building = active && (session.phase === 'build' || session.phase === 'warning');
  const sceneBuild = useMemo(() => (building ? { armed: session.armed, rot: session.rot, remove: session.remove, onPick, windFrom: forecast } : null),
    [building, session.armed, session.rot, session.remove, onPick, forecast]);
  const sceneStorm = useMemo(() => (active && !building && session.result ? { result: session.result, runId: session.runId, onDone: actions.replayDone } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, building, session.result, session.runId]);

  return { session, planetId, items, allowance, forecast, secondsLeft: secondsLeft(session.endsAt, now), heights, setHeights, sceneBuild, sceneStorm, actions };
}

/** Panel over the planet view for building and storm testing on the surface. */
export function SurfaceStormHud({ planetName, base, run, gallery = null, meId = null, onClose }) {
  const { session, planetId, items, allowance, forecast, heights, secondsLeft: left, actions, sceneBuild } = run;
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const site = STORM_SITES[base.site];
  const wind = WIND_DIRS[forecast];
  const parts = BUILD_PARTS.filter((p) => allowance[p.id] > 0).sort((a, b) => KIT_FIRST(a) - KIT_FIRST(b));
  const used = (id) => items.filter((it) => it.partId === id).length;
  const building = session.phase === 'build' || session.phase === 'warning';
  const result = session.phase === 'done' ? session.result : null;
  const story = useMemo(() => (result ? stormStory(result, { prediction: session.prediction, compare: session.compare, nextWind: forecast }) : []),
    [result, session.prediction, session.compare, forecast]);
  const choices = useMemo(() => predictChoices(items), [items]);
  const ready = predictionReady(session.prediction);

  return <section className="su-hud" aria-labelledby="su-title">
    <header className="su-head">
      <h2 id="su-title"><CloudLightning size={16} aria-hidden="true" /> Storm test on {planetName}</h2>
      <button type="button" className="su-icon" onClick={onClose} aria-label="Close storm test"><X size={16} aria-hidden="true" /></button>
    </header>
    <p className="su-site"><strong>{site.name}.</strong> {site.blurb}</p>
    {base.note && <p className="su-site su-note">{base.note}</p>}

    {session.phase === 'warning' && <div className="su-warning" role="timer" aria-live="off">
      <Timer size={18} aria-hidden="true" />
      <div><strong>Storm in {countdownLabel(left)}</strong><span>From the {wind.word} · gusts of {site.gust} km/h</span></div>
      <button type="button" className="su-btn" onClick={actions.stormNow}><Zap size={14} aria-hidden="true" /> Bring it now</button>
    </div>}
    {session.phase === 'build' && <p className="su-forecast">Forecast: storm from the <strong>{wind.word}</strong> (see the blue arrow), gusts of {site.gust} km/h.</p>}

    {building && <>
      <div className="su-parts" role="group" aria-label="Parts you can place">
        {parts.map((p) => {
          const leftN = allowance[p.id] - used(p.id);
          return <button key={p.id} type="button" className={`su-part${session.armed === p.id ? ' is-armed' : ''}`} aria-pressed={session.armed === p.id} disabled={leftN <= 0} onClick={() => actions.arm(p.id)}>
            <span>{p.name}</span><small>{leftN} left</small>
          </button>;
        })}
      </div>
      <div className="su-tools">
        <button type="button" className="su-btn" onClick={actions.turn}><RotateCw size={14} aria-hidden="true" /> Turn ({session.rot * 90}°)</button>
        <button type="button" className={`su-btn${session.remove ? ' is-on' : ''}`} aria-pressed={session.remove} onClick={actions.toggleRemove}><Trash2 size={14} aria-hidden="true" /> Remove</button>
        <button type="button" className={`su-btn${mapOpen ? ' is-open' : ''}`} aria-expanded={mapOpen} onClick={() => setMapOpen((o) => !o)}><MapIcon size={14} aria-hidden="true" /> Plot map</button>
        {gallery && <button type="button" className={`su-btn${galleryOpen ? ' is-open' : ''}`} aria-expanded={galleryOpen} onClick={() => setGalleryOpen((o) => !o)}><Users size={14} aria-hidden="true" /> Class gallery</button>}
      </div>
      {mapOpen && <SurfacePlotMap items={items} onPick={sceneBuild?.onPick || null} />}
      {gallery && galleryOpen && <StormGallery store={gallery} site={base.site} windFrom={forecast} heights={heights} meId={meId}
        onUseAsA={(entry) => { actions.useAsA(entry); setGalleryOpen(false); }} />}
      {session.layoutA && <LayoutANote layoutA={session.layoutA} actions={actions} />}
      {session.phase === 'build' && <PredictStep prediction={session.prediction} choices={choices} onPredict={actions.predict} />}
      {session.phase === 'build' && <button type="button" className="su-btn su-primary" onClick={actions.startWarning} aria-disabled={!ready}><CloudLightning size={15} aria-hidden="true" /> {ready ? `Start the storm warning (${WARNING_SECONDS} s)` : 'Predict first, then start the storm'}</button>}
    </>}

    <p className="su-message" role="status">{session.message}</p>

    {session.phase === 'storm' && <p className="su-running">Watch which parts shake the most…</p>}
    {result && <div className="su-results">
      <h3>{result.scoreLabel}: <span className={`is-${damageBand(100 - (result.score ?? 0))}`}>{result.score}</span> <small>· storm from the {result.windWord}</small></h3>
      <StoryPanels panels={story} index={Math.min(session.story, story.length - 1)} onIndex={actions.story} />
      {session.compare && <CompareTable compare={session.compare} />}
      <div className="su-tools">
        <button type="button" className="su-btn su-primary" onClick={actions.rebuild}><Hammer size={15} aria-hidden="true" /> Build again</button>
        <button type="button" className="su-btn" onClick={actions.keepA}>{session.layoutA ? 'Make this Layout A' : 'Keep as Layout A'}</button>
      </div>
      {gallery && <ShareToGallery key={session.runId} store={gallery} planetId={planetId} site={base.site} items={session.stormItems} storm={result} />}
      <details className="su-every">
        <summary>Every part, with reasons</summary>
        <StormResults storm={result} note="Build again to face the next forecast." />
      </details>
    </div>}
  </section>;
}

/** The same 9 × 9 plots as the ground, as buttons: works with the keyboard and on small screens. */
function SurfacePlotMap({ items, onPick }) {
  const at = (x, z) => items.find((it) => it.x === x && it.z === z);
  return <div className="su-map" role="grid" aria-label="Plot map, 9 by 9. Row 1 is north.">
    {Array.from({ length: GRID_SIZE }, (_, z) => <div role="row" key={z} className="su-map-row">
      {Array.from({ length: GRID_SIZE }, (_, x) => {
        const it = at(x, z), pad = x === PAD_CELL.x && z === PAD_CELL.z;
        const name = pad ? 'Landing pad' : it ? partById(it.partId)?.name : 'Empty';
        return <button key={x} type="button" role="gridcell" disabled={pad || !onPick}
          className={`su-cell${pad ? ' is-pad' : ''}${it ? ' is-filled' : ''}`}
          aria-label={`Row ${z + 1}, column ${x + 1}: ${name}`} title={name}
          onClick={() => onPick?.(x, z)}>{pad ? '★' : it ? (name || '?').charAt(0) : ''}</button>;
      })}
    </div>)}
  </div>;
}

/** Before the storm: the learner commits to a prediction, then checks it after. */
function PredictStep({ prediction, choices, onPredict }) {
  return <fieldset className="su-predict">
    <legend>Predict first</legend>
    <p>How well will your base hold up in this storm?</p>
    <div className="su-bands">
      {PREDICT_BANDS.map((b) => <button key={b.id} type="button" className={`su-band${prediction?.band === b.id ? ' is-on' : ''}`} aria-pressed={prediction?.band === b.id} onClick={() => onPredict({ band: b.id })}>
        <span>{b.label}</span><small>score {b.range}</small>
      </button>)}
    </div>
    {choices.length > 0 && <label className="su-worst">Which part will be hit hardest? <small>(optional)</small>
      <select value={prediction?.worstKey || ''} onChange={(e) => onPredict({ worstKey: e.target.value || null })}>
        <option value="">Not sure</option>
        {choices.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
    </label>}
  </fieldset>;
}

function LayoutANote({ layoutA, actions }) {
  return <div className="su-layout-a">
    {layoutA.from
      ? <p><strong>Layout A: {layoutA.from}'s layout</strong> from the class gallery. The next storm tests it next to yours, in the same wind.</p>
      : <p><strong>Layout A saved</strong> (score {layoutA.score ?? '–'} in the storm from the {layoutA.windWord}). The next storm tests it again next to your new layout, in the same wind.</p>}
    <div className="su-tools">
      {!layoutA.from && <button type="button" className="su-btn" onClick={actions.restoreA}><Undo2 size={14} aria-hidden="true" /> Put Layout A back</button>}
      <button type="button" className="su-btn" onClick={actions.clearA}><X size={14} aria-hidden="true" /> Forget Layout A</button>
    </div>
  </div>;
}

/** The storm told as a short story, one panel at a time. */
function StoryPanels({ panels, index, onIndex }) {
  if (!panels.length) return null;
  const p = panels[index];
  return <section className={`su-story is-${p.tone}`} aria-roledescription="story" aria-label="What happened in the storm">
    <div className="su-story-head"><h4>{p.title}</h4><span>{index + 1} of {panels.length}</span></div>
    <p aria-live="polite">{p.text}</p>
    <div className="su-story-nav">
      <button type="button" className="su-btn" onClick={() => onIndex(index - 1)} disabled={index === 0} aria-label="Previous panel"><ChevronLeft size={14} aria-hidden="true" /> Back</button>
      <div className="su-dots" aria-hidden="true">{panels.map((q, i) => <span key={q.id} className={i === index ? 'is-on' : ''} />)}</div>
      <button type="button" className="su-btn" onClick={() => onIndex(index + 1)} disabled={index === panels.length - 1} aria-label="Next panel">Next <ChevronRight size={14} aria-hidden="true" /></button>
    </div>
  </section>;
}

/** Layout A and this layout side by side in the same storm. */
function CompareTable({ compare }) {
  const { a, b, changes } = compare;
  const rowFor = (label, r) => <tr><th scope="row">{label}</th><td>{r.score ?? '–'}</td><td>{r.worst ? `${r.worst.name} ${r.worst.damage}%` : '–'}</td><td>{r.parts.length}</td></tr>;
  return <section className="su-compare" aria-label="Layout A compared with this layout">
    <h4>Fair test: same storm from the {compare.windWord}</h4>
    <table>
      <thead><tr><th scope="col">Layout</th><th scope="col">Score</th><th scope="col">Hardest hit</th><th scope="col">Parts</th></tr></thead>
      <tbody>{rowFor(compare.from ? `A (${compare.from})` : 'A', a)}{rowFor('This one', b)}</tbody>
    </table>
    <p className={compare.delta > 0 ? 'is-low' : compare.delta < 0 ? 'is-high' : ''}>{compare.verdict}</p>
    {!changes.same && <ul className="su-changes">{changes.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
  </section>;
}
