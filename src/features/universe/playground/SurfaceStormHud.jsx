import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, CloudLightning, Hammer, Map as MapIcon, Move, Pause, Play, RotateCw, Timer, Trash2, Undo2, Users, X, Zap } from 'lucide-react';
import { BUILD_PARTS, GRID_SIZE, PAD_CELL, getLayout, partAllowance, partById } from './buildBay.js';
import { HISTORY_LIMIT, facing, partBadge, turnDegrees } from './buildGuide.js';
import { STORM_PASS_SCORE } from './journey.js';
import { STORM_SITES, WIND_DIRS, damageBand } from './stormModel.js';
import { HAZARD_MODES, hazardWord } from './hazardModel.js';
import { StormResults } from './StormResults.jsx';
import { ShareToGallery, StormGallery } from './StormGallery.jsx';
import { PREDICT_BANDS, compareLayouts, predictChoices, predictionReady, stormStory } from './stormLessons.js';
import {
  WARNING_SECONDS, countdownLabel, forecastWind, saveSurfaceLayout, secondsLeft, surfaceEdit, surfacePick, surfaceStorm
} from './surfaceStorm.js';
import { ComfortButton, ReadAloudButton, ReflectionBox } from './ComfortKit.jsx';
import './surfaceStorm.css';

const HAZARD_KIT = { frost: 'crew-greenhouse-colony', blizzard: 'crew-ice-rescue', supercell: 'crew-storm-grid' };
const kitFirst = (hazard) => (p) => (p.source.type === 'crewkit' && p.source.id === (HAZARD_KIT[hazard] || 'crew-storm-shelter') ? 0 : p.source.type === 'starter' ? 2 : 1);

/**
 * State for a storm test on the planet surface. Phases:
 * build (place parts on the ground) → warning (countdown, building still allowed)
 * → storm (replay where the base stands) → done (results; build again for a new forecast).
 * The storm uses the layout as it is when the countdown ends.
 * Before the warning the learner predicts the score (and, if they like, the hardest-hit part).
 * After a storm they can keep the layout as Layout A; later storms then rerun Layout A
 * in the same storm so the two layouts are a fair test. None of this is saved.
 */
const FRESH = {
  phase: 'build', armed: null, rot: 0, selected: null, moving: null, history: [], timed: true, pausedLeft: null,
  stormsRun: 0, endsAt: null, runId: 0, result: null, prediction: null, stormItems: null, layoutA: null, compare: null, story: 0,
  message: 'Choose a part, then click a plot on the ground. Click a placed part to turn, move or remove it.'
};

/**
 * `untimed` (the learner's Comfort & Focus setting, on by default) starts each session with no
 * countdown; the learner can pick the 60 s Timed Challenge. `calm` tones the storm replay down.
 */
export function useSurfaceStormSession({ active = true, state, planetId, base, onChange, untimed = true, calm = false }) {
  const W = hazardWord(base);
  const fresh = useMemo(() => ({ ...FRESH, timed: !untimed }), [untimed]);
  const [session, setSession] = useState(fresh);
  useEffect(() => { if (!active) setSession(fresh); }, [active, fresh]);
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
  /** Saves a change and remembers the layout before it, so Undo can put it back. */
  const applyItems = useCallback((next) => {
    const prev = live.current.items;
    onChange(saveSurfaceLayout(state, planetId, next));
    setSession((cur) => ({ ...cur, history: [...cur.history, prev].slice(-HISTORY_LIMIT) }));
  }, [state, planetId, onChange]);

  const onPick = useCallback((x, z) => {
    const s = sessionRef.current;
    const res = surfacePick(state, planetId, live.current.items, { armed: s.armed, rot: s.rot, moving: s.moving }, x, z);
    if (res.changed) applyItems(res.items);
    setSession((cur) => ({
      ...cur, message: res.message,
      armed: res.armedLeft === 0 ? null : cur.armed,
      selected: res.select || null,
      moving: cur.moving && !res.moved ? cur.moving : null
    }));
  }, [state, planetId, applyItems]);

  const hitNow = useCallback(() => {
    setSession((s) => {
      const windFrom = forecastWind(s.stormsRun);
      const { items: now, heights } = live.current;
      return {
        ...s, phase: 'storm', endsAt: null, runId: s.runId + 1, story: 0, stormItems: now,
        result: surfaceStorm(now, base, windFrom, heights),
        compare: s.layoutA ? { ...compareLayouts(s.layoutA.items, now, { site: base.site, windFrom, heights, hazard: base.hazard || null }), from: s.layoutA.from || null } : null,
        message: `The ${W} is here, from the ${WIND_DIRS[windFrom].word}!`
      };
    });
  }, [base, W]);

  // The countdown only runs while it is timed and not paused (endsAt is set).
  useEffect(() => {
    if (!active || session.phase !== 'warning' || !session.endsAt) return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active, session.phase, session.endsAt]);
  useEffect(() => {
    if (active && session.phase === 'warning' && session.endsAt && secondsLeft(session.endsAt, now) === 0) hitNow();
  }, [active, session.phase, session.endsAt, now, hitNow]);

  const actions = {
    arm: (id) => set({ armed: id, selected: null, moving: null, message: 'Click a plot on the ground to place it.' }),
    turn: () => set((s) => ({ rot: (s.rot + 1) % 4, message: `The next part will face ${turnDegrees(s.rot + 1)}°.` })),
    turnSelected: () => { const r = surfaceEdit(live.current.items, sessionRef.current.selected, 'turn'); if (r.items !== live.current.items) applyItems(r.items); set({ message: r.message }); },
    removeSelected: () => { const r = surfaceEdit(live.current.items, sessionRef.current.selected, 'remove'); if (r.items !== live.current.items) applyItems(r.items); set({ message: r.message, selected: null, moving: null }); },
    moveSelected: () => set((s) => (s.selected ? { moving: s.selected, armed: null, message: 'Pick an empty plot to move it to.' } : {})),
    cancelMove: () => set({ moving: null, message: 'Move cancelled.' }),
    deselect: () => set({ selected: null, moving: null, message: 'Choose a part, or click a placed part.' }),
    undo: () => {
      const s = sessionRef.current;
      if (!s.history.length) { set({ message: 'Nothing to undo.' }); return; }
      onChange(saveSurfaceLayout(state, planetId, s.history[s.history.length - 1]));
      set((cur) => ({ history: cur.history.slice(0, -1), selected: null, moving: null, message: 'Undone.' }));
    },
    setTimed: (timed) => set({ timed, message: timed ? `${WARNING_SECONDS} s Timed Challenge: the ${W} comes ${WARNING_SECONDS} seconds after the warning. You can pause it.` : `No timer: build as long as you need, then bring the ${W} yourself.` }),
    startWarning: () => {
      if (!live.current.items.length) { set({ message: `Place some parts before the ${W} comes.` }); return; }
      if (!predictionReady(sessionRef.current.prediction)) { set({ message: 'Make your prediction first: how well will the base hold up?' }); return; }
      setNow(Date.now());
      if (!sessionRef.current.timed) { set({ phase: 'warning', endsAt: null, pausedLeft: null, message: `${W[0].toUpperCase()}${W.slice(1)} warning, no timer. Keep building, then press “Bring the ${W}”.` }); return; }
      set({ phase: 'warning', endsAt: Date.now() + WARNING_SECONDS * 1000, pausedLeft: null, message: 'Storm warning! Keep building until it arrives. You can pause the countdown.' });
    },
    pause: () => set((s) => (s.endsAt ? { pausedLeft: secondsLeft(s.endsAt, Date.now()), endsAt: null, message: 'Countdown paused. Take your time.' } : {})),
    resume: () => { setNow(Date.now()); set((s) => (s.pausedLeft != null ? { endsAt: Date.now() + s.pausedLeft * 1000, pausedLeft: null, message: 'Countdown running again.' } : {})); },
    stormNow: hitNow,
    rebuild: () => set({ phase: 'build', result: null, compare: null, prediction: null, pausedLeft: null, message: `Fix your base, predict again, then face the next ${W}.` }),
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
    replayDone: () => set((s) => (s.phase === 'storm' ? { phase: 'done', stormsRun: s.stormsRun + 1, message: `The ${W} has passed.` } : {}))
  };

  const building = active && (session.phase === 'build' || session.phase === 'warning');
  const sceneBuild = useMemo(() => (building ? { armed: session.armed, rot: session.rot, selected: session.selected, moving: session.moving, onPick, windFrom: forecast } : null),
    [building, session.armed, session.rot, session.selected, session.moving, onPick, forecast]);
  const sceneStorm = useMemo(() => (active && !building && session.result ? { result: session.result, runId: session.runId, onDone: actions.replayDone, calm } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, building, session.result, session.runId, calm]);

  const left = session.pausedLeft != null ? session.pausedLeft : secondsLeft(session.endsAt, now);
  return { session, planetId, items, allowance, forecast, secondsLeft: left, heights, setHeights, sceneBuild, sceneStorm, actions };
}

/** Panel over the planet view for building and storm testing on the surface. */
export function SurfaceStormHud({ planetName, base, run, gallery: galleryStore = null, meId = null, onClose }) {
  // The shared layout gallery replays sea and plain storms only, so hazard tests leave it out.
  const gallery = base.hazard ? null : galleryStore;
  const { session, planetId, items, allowance, forecast, heights, secondsLeft: left, actions, sceneBuild } = run;
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const hz = base.hazard ? HAZARD_MODES[base.hazard] : null;
  const W = hazardWord(base);
  // A hazard reads like a storm site to the rest of the panel: its name, blurb and wind.
  const site = hz ? { name: hz.name, blurb: hz.intro, gust: hz.gust } : STORM_SITES[base.site];
  const wind = WIND_DIRS[forecast];
  const parts = BUILD_PARTS.filter((p) => allowance[p.id] > 0).sort((a, b) => kitFirst(base.hazard)(a) - kitFirst(base.hazard)(b));
  const used = (id) => items.filter((it) => it.partId === id).length;
  const building = session.phase === 'build' || session.phase === 'warning';
  const result = session.phase === 'done' ? session.result : null;
  const story = useMemo(() => (result ? stormStory(result, { prediction: session.prediction, compare: session.compare, nextWind: forecast }) : []),
    [result, session.prediction, session.compare, forecast]);
  const choices = useMemo(() => predictChoices(items), [items]);
  const ready = predictionReady(session.prediction);

  return <section className="su-hud" aria-labelledby="su-title">
    <header className="su-head">
      <h2 id="su-title"><CloudLightning size={16} aria-hidden="true" /> {hz ? `${hz.short}` : 'Storm test'} on {planetName}</h2>
      <ComfortButton />
      <button type="button" className="su-icon" onClick={onClose} aria-label={hz ? `Close ${hz.short.toLowerCase()}` : 'Close storm test'}><X size={16} aria-hidden="true" /></button>
    </header>
    <p className="su-site"><strong>{site.name}.</strong> {site.blurb}</p>
    {base.note && !hz && <p className="su-site su-note">{base.note}</p>}
    {hz && building && <ul className="su-rules" aria-label="How this hazard is scored">{hz.rules.map((r) => <li key={r}>{r}</li>)}</ul>}

    {session.phase === 'warning' && <div className="su-warning" role="timer" aria-live="off">
      <Timer size={18} aria-hidden="true" />
      {session.timed
        ? <div><strong>{session.pausedLeft != null ? `Paused at ${countdownLabel(left)}` : `Storm in ${countdownLabel(left)}`}</strong><span>From the {wind.word} · gusts of {site.gust} km/h</span></div>
        : <div><strong>Storm warning · no timer</strong><span>From the {wind.word} · gusts of {site.gust} km/h. Bring it when you are ready.</span></div>}
      <div className="su-warning-tools">
        {session.timed && (session.pausedLeft != null
          ? <button type="button" className="su-btn" onClick={actions.resume}><Play size={14} aria-hidden="true" /> Resume</button>
          : <button type="button" className="su-btn" onClick={actions.pause}><Pause size={14} aria-hidden="true" /> Pause</button>)}
        <button type="button" className="su-btn" onClick={actions.stormNow}><Zap size={14} aria-hidden="true" /> {session.timed ? 'Bring it now' : `Bring the ${W}`}</button>
      </div>
    </div>}
    {session.phase === 'build' && <p className="su-forecast">Forecast: {hz ? hz.name.toLowerCase() : 'storm'} from the <strong>{wind.word}</strong> (see the blue arrow), gusts of {site.gust} km/h.</p>}
    {building && <p className="su-pass">Pass mark: <strong>{STORM_PASS_SCORE} / 100</strong></p>}

    {building && <>
      <div className="su-parts" role="group" aria-label="Parts you can place">
        {parts.map((p) => {
          const leftN = allowance[p.id] - used(p.id);
          return <button key={p.id} type="button" className={`su-part${session.armed === p.id ? ' is-armed' : ''}`} aria-pressed={session.armed === p.id} disabled={leftN <= 0} onClick={() => actions.arm(p.id)}>
            <span>{p.name}</span><small>{leftN} left</small>
          </button>;
        })}
      </div>
      {session.selected && (() => {
        const it = items.find((i) => i.x === session.selected[0] && i.z === session.selected[1]);
        if (!it) return null;
        return <div className="su-selected" role="group" aria-label={`${partById(it.partId)?.name} selected`}>
          <span><strong>{partById(it.partId)?.name}</strong> · {turnDegrees(it.rot)}°, facing {facing(it.rot).word}</span>
          {session.moving
            ? <button type="button" className="su-btn is-on" onClick={actions.cancelMove}><Move size={14} aria-hidden="true" /> Cancel move</button>
            : <>
              <button type="button" className="su-btn" onClick={actions.turnSelected}><RotateCw size={14} aria-hidden="true" /> Turn 90°</button>
              <button type="button" className="su-btn" onClick={actions.moveSelected}><Move size={14} aria-hidden="true" /> Move</button>
              <button type="button" className="su-btn su-danger" onClick={actions.removeSelected}><Trash2 size={14} aria-hidden="true" /> Remove</button>
            </>}
          <button type="button" className="su-btn" onClick={actions.deselect} aria-label="Done with this part"><Check size={14} aria-hidden="true" /> Done</button>
        </div>;
      })()}
      <div className="su-tools">
        <button type="button" className="su-btn" onClick={actions.turn} disabled={!session.armed}><RotateCw size={14} aria-hidden="true" /> Turn new part ({turnDegrees(session.rot)}°)</button>
        <button type="button" className="su-btn" onClick={actions.undo} disabled={!session.history.length}><Undo2 size={14} aria-hidden="true" /> Undo</button>
        <button type="button" className={`su-btn${mapOpen ? ' is-open' : ''}`} aria-expanded={mapOpen} onClick={() => setMapOpen((o) => !o)}><MapIcon size={14} aria-hidden="true" /> Plot map</button>
        {gallery && <button type="button" className={`su-btn${galleryOpen ? ' is-open' : ''}`} aria-expanded={galleryOpen} onClick={() => setGalleryOpen((o) => !o)}><Users size={14} aria-hidden="true" /> Class gallery</button>}
      </div>
      {mapOpen && <SurfacePlotMap items={items} selected={session.selected} onPick={sceneBuild?.onPick || null} />}
      {gallery && galleryOpen && <StormGallery store={gallery} site={base.site} windFrom={forecast} heights={heights} meId={meId}
        onUseAsA={(entry) => { actions.useAsA(entry); setGalleryOpen(false); }} />}
      {session.layoutA && <LayoutANote layoutA={session.layoutA} actions={actions} />}
      {session.phase === 'build' && <PredictStep prediction={session.prediction} choices={choices} onPredict={actions.predict} />}
      {session.phase === 'build' && <div className="su-timer">
        <button type="button" className={`su-btn${session.timed ? ' is-on' : ''}`} aria-pressed={session.timed} onClick={() => actions.setTimed(!session.timed)}>
          <Timer size={14} aria-hidden="true" /> {WARNING_SECONDS} s Timed Challenge
        </button>
        <small>{session.timed ? `On: the ${W} comes after a countdown. You can pause it.` : `Off: plan with no timer, then bring the ${W} when you are ready.`}</small>
      </div>}
      {session.phase === 'build' && <button type="button" className="su-btn su-primary" onClick={actions.startWarning} aria-disabled={!ready}><CloudLightning size={15} aria-hidden="true" /> {ready ? (session.timed ? `Start the ${W} warning (${WARNING_SECONDS} s)` : `Start the ${W} warning (no timer)`) : `Predict first, then start the ${W}`}</button>}
    </>}

    <p className="su-message" role="status">{session.message}</p>

    {session.phase === 'storm' && <p className="su-running">Watch which parts shake the most…</p>}
    {result && <div className="su-results">
      <h3>{result.scoreLabel}: <span className={`is-${damageBand(100 - (result.score ?? 0))}`}>{result.score}</span> <small>· {W} from the {result.windWord}</small></h3>
      {result.score != null && <p className={`su-pass ${result.score >= STORM_PASS_SCORE ? 'is-pass' : 'is-fail'}`}>{result.score >= STORM_PASS_SCORE ? `Passed: ${result.score} is at least the ${STORM_PASS_SCORE} pass mark.` : `Not yet: ${result.score} is below the ${STORM_PASS_SCORE} pass mark. Build again and face the next ${W}.`}</p>}
      <StoryPanels panels={story} index={Math.min(session.story, story.length - 1)} onIndex={actions.story} />
      {session.compare && <CompareTable compare={session.compare} />}
      <div className="su-tools">
        <button type="button" className="su-btn su-primary" onClick={actions.rebuild}><Hammer size={15} aria-hidden="true" /> Build again</button>
        <button type="button" className="su-btn" onClick={actions.keepA}>{session.layoutA ? 'Make this Layout A' : 'Keep as Layout A'}</button>
      </div>
      {gallery && <ShareToGallery key={session.runId} store={gallery} planetId={planetId} site={base.site} items={session.stormItems} storm={result} />}
      <ReflectionBox key={`storm-${planetId}-${session.runId}`} reflectKey={`storm-${planetId}`} prompt={`Your reflection: what did this ${W} teach you about your base? (optional)`} />
      <details className="su-every">
        <summary>Every part, with reasons</summary>
        <StormResults storm={result} note="Build again to face the next forecast." />
      </details>
    </div>}
  </section>;
}

/** The same 9 × 9 plots as the ground, as buttons: works with the keyboard and on small screens. */
function SurfacePlotMap({ items, selected, onPick }) {
  const at = (x, z) => items.find((it) => it.x === x && it.z === z);
  return <div className="su-map-wrap">
    <span className="su-map-n" aria-hidden="true">N</span>
    <div className="su-map" role="grid" aria-label="Plot map, 9 by 9. Row 1 is north.">
      {Array.from({ length: GRID_SIZE }, (_, z) => <div role="row" key={z} className="su-map-row">
        {Array.from({ length: GRID_SIZE }, (_, x) => {
          const it = at(x, z), pad = x === PAD_CELL.x && z === PAD_CELL.z;
          const badge = it ? partBadge(it.partId) : null;
          const name = pad ? 'Landing pad' : it ? `${partById(it.partId)?.name}, facing ${facing(it.rot).word}` : 'Empty';
          const sel = selected && selected[0] === x && selected[1] === z;
          return <button key={x} type="button" role="gridcell" disabled={pad || !onPick}
            className={`su-cell${pad ? ' is-pad' : ''}${it ? ` is-filled is-${badge.group}` : ''}${sel ? ' is-sel' : ''}`}
            aria-label={`Row ${z + 1}, column ${x + 1}: ${name}`}
            onClick={() => onPick?.(x, z)}>{pad ? '★' : it ? <><span className="bb-cell-code">{badge.code}</span><span className="bb-cell-face" aria-hidden="true">{facing(it.rot).arrow}</span></> : ''}</button>;
        })}
      </div>)}
    </div>
    <span className="su-map-s" aria-hidden="true">S</span>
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
    <ReadAloudButton key={p.id} text={`${p.title}. ${p.text}`} />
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
