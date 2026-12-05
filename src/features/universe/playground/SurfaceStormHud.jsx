import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudLightning, Hammer, Map as MapIcon, RotateCw, Timer, Trash2, X, Zap } from 'lucide-react';
import { BUILD_PARTS, getLayout, partAllowance } from './buildBay.js';
import { STORM_SITES, WIND_DIRS, damageBand } from './stormModel.js';
import { StormResults } from './StormResults.jsx';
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
 */
const FRESH = { phase: 'build', armed: null, rot: 0, remove: false, stormsRun: 0, endsAt: null, runId: 0, result: null, message: 'Choose a part, then click a plot on the ground.' };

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
    setSession((s) => ({
      ...s, phase: 'storm', endsAt: null, runId: s.runId + 1,
      result: surfaceStorm(live.current.items, base, forecastWind(s.stormsRun), live.current.heights),
      message: `The storm is here, from the ${WIND_DIRS[forecastWind(s.stormsRun)].word}!`
    }));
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
      setNow(Date.now());
      set({ phase: 'warning', endsAt: Date.now() + WARNING_SECONDS * 1000, message: 'Storm warning! Keep building until it arrives.' });
    },
    stormNow: hitNow,
    rebuild: () => set((s) => ({ phase: 'build', result: null, message: 'Fix your shelter, then face the next storm.' })),
    replayDone: () => set((s) => (s.phase === 'storm' ? { phase: 'done', stormsRun: s.stormsRun + 1, message: 'The storm has passed.' } : {}))
  };

  const building = active && (session.phase === 'build' || session.phase === 'warning');
  const sceneBuild = useMemo(() => (building ? { armed: session.armed, rot: session.rot, remove: session.remove, onPick, windFrom: forecast } : null),
    [building, session.armed, session.rot, session.remove, onPick, forecast]);
  const sceneStorm = useMemo(() => (active && !building && session.result ? { result: session.result, runId: session.runId, onDone: actions.replayDone } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, building, session.result, session.runId]);

  return { session, items, allowance, forecast, secondsLeft: secondsLeft(session.endsAt, now), heights, setHeights, sceneBuild, sceneStorm, actions };
}

/** Panel over the planet view for building and storm testing on the surface. */
export function SurfaceStormHud({ planetName, base, run, onOpenPlotMap, onClose }) {
  const { session, items, allowance, forecast, secondsLeft: left, actions } = run;
  const site = STORM_SITES[base.site];
  const wind = WIND_DIRS[forecast];
  const parts = BUILD_PARTS.filter((p) => allowance[p.id] > 0).sort((a, b) => KIT_FIRST(a) - KIT_FIRST(b));
  const used = (id) => items.filter((it) => it.partId === id).length;
  const building = session.phase === 'build' || session.phase === 'warning';
  const result = session.phase === 'done' ? session.result : null;

  return <section className="su-hud" aria-labelledby="su-title">
    <header className="su-head">
      <h2 id="su-title"><CloudLightning size={16} aria-hidden="true" /> Storm test on {planetName}</h2>
      <button type="button" className="su-icon" onClick={onClose} aria-label="Close storm test"><X size={16} aria-hidden="true" /></button>
    </header>
    <p className="su-site"><strong>{site.name}.</strong> {site.blurb}</p>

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
        {onOpenPlotMap && <button type="button" className="su-btn" onClick={onOpenPlotMap}><MapIcon size={14} aria-hidden="true" /> Plot map</button>}
      </div>
      {session.phase === 'build' && <button type="button" className="su-btn su-primary" onClick={actions.startWarning}><CloudLightning size={15} aria-hidden="true" /> Start the storm warning ({WARNING_SECONDS} s)</button>}
    </>}

    <p className="su-message" role="status">{session.message}</p>

    {session.phase === 'storm' && <p className="su-running">Watch which parts shake the most…</p>}
    {result && <div className="su-results">
      <h3>{result.scoreLabel}: <span className={`is-${damageBand(100 - (result.score ?? 0))}`}>{result.score}</span> <small>· storm from the {result.windWord}</small></h3>
      <StormResults storm={result} note="Build again to face the next forecast." />
      <button type="button" className="su-btn su-primary" onClick={actions.rebuild}><Hammer size={15} aria-hidden="true" /> Build again</button>
    </div>}
  </section>;
}
