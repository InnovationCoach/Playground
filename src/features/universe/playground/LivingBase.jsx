import { useCallback, useEffect, useRef, useState } from 'react';
import { livingRequest } from './playgroundClient.js';

export function useLivingBase(uid, auth, baseUrl, refresh, planetId, viewerKey) {
  const scope = uid && JSON.stringify([viewerKey, planetId]);
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const seenCompletion = useRef(null);
  const world = scope && snapshot?.scope === scope ? snapshot.world : null;
  const activeScope = useRef(scope);
  useEffect(() => { activeScope.current = scope; setError(''); }, [scope]);
  const accept = useCallback(next => {
    if (activeScope.current !== scope) return;
    setSnapshot(old => old?.scope === scope && old.world.version >= next.version ? old : { scope, world: next });
  }, [scope]);
  useEffect(() => {
    if (world?.mission?.status === 'completed' && seenCompletion.current !== world.mission.id) {
      seenCompletion.current = world.mission.id;
      refresh();
    }
  }, [world, refresh]);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    let timer;
    async function pull() {
      try {
        if (!pending.current && !document.hidden) {
          const next = await livingRequest({ uid, auth, baseUrl, planetId });
          if (live) {
            accept(next);
            setError(e => e === 'Connection lost. Retrying…' ? '' : e);
          }
        }
      } catch (e) {
        if (!live) return;
        if ([403, 404].includes(e.status)) setSnapshot(null);
        setError('Connection lost. Retrying…');
      }
      if (live) timer = setTimeout(pull, 15000);
    }
    pull();
    return () => { live = false; clearTimeout(timer); };
  }, [uid, auth, baseUrl, accept, planetId]);

  async function commit(action, data, version) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const next = await livingRequest({ uid, auth, baseUrl, planetId }, action, { ...data, version });
      if (activeScope.current !== scope) return false;
      accept(next);
      return true;
    } catch (e) {
      if (activeScope.current === scope) setError(e.status ? e.message : 'Save unconfirmed. Check your connection and retry.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return world ? { world, commit, busy, error } : null;
}

export function LivingBase({ living, dirty }) {
  const { world, error, busy, commit } = living;
  const { grid, mission, history, version } = world;
  const name = (world.planetId || 'thalassa').split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  const local = grid?.condition;
  const ready = (!local || local.reading >= local.target) && !dirty && grid?.balance >= 0 && grid.used > 0 && grid.modules.every(m => m.status === 'online');
  return <section className="bb-card bb-living" aria-label="Living base">
    <h3>{name} grid <small>Simulation · v{version}</small></h3>
    <div role="status">{busy ? 'Saving…' : dirty ? 'Unsaved design · showing last confirmed readings' : 'Server confirmed'}</div>
    {error && <p role="alert">{error}</p>}
    {!grid ? <p>Save a connected Field Lab or Crew Pod to test the base.</p> : <>
      <strong>{grid.produced} kW in − {grid.used} kW used = {grid.balance} kW</strong>
      <p>{grid.balance < 0 ? 'Demand exceeds supply. Consumers are paused. A Solar Array adds power. Unlock it with the Orbital Solar Array blueprint.' : 'Connected modules have power.'} Only paths to the landing pad carry power.</p>
      <p>{grid.beds} {grid.beds === 1 ? 'bed' : 'beds'} · food for {grid.mealsFor} · {grid.storage} kWh capacity</p>
      {local && <article>
        <small>{local.trait}</small>
        <h3>{local.label} · {local.reading} / {local.target} {local.unit}</h3>
        <p>{local.rule} Only connected parts count. Neighbours share a side.</p>
        <strong>{local.reading >= local.target ? 'Local target met' : 'Still needed · ' + (local.target - local.reading) + ' ' + local.unit}</strong>
      </article>}
      <details><summary>Module status and recent changes</summary>
        {grid.modules.map(m => <div key={m.x + ',' + m.z}>{m.name} (row {m.z + 1}, column {m.x + 1}) · {m.power} kW · {m.status}</div>)}
        <ol>{history.slice(0, 5).map(e => <li key={e.version}>{new Date(e.at).toLocaleDateString()} · {e.type === 'completed' ? 'Evidence recorded' : e.type + ' · ' + e.before + ' → ' + e.after + ' kW' + (local && e.reading != null ? ' · ' + e.reading + ' ' + local.unit : '')}</li>)}</ol>
      </details>
    </>}
    {mission && <article>
      <h3>{mission.title}</h3>
      <small>{mission.source === 'gemini' ? 'AI mission · Gemini' : 'SPARK field mission'}</small>
      {mission.status === 'completed' ? <p>Investigation complete · {local ? 'Design' : 'Energy systems'} evidence recorded</p> : <>
        <p>{mission.challenge}</p>
        {world.canPersonalise && !dirty && <button type="button" className="bb-btn" disabled={busy}
          onClick={() => commit('/personalise', { missionId: mission.id }, version)}>
          Personalise with Gemini
        </button>}
        <details><summary>Hint</summary>{mission.hint}</details>
        {ready && <form onSubmit={async e => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          await commit('/evidence', { ...fields, gap: Number(fields.gap), missionId: mission.id }, version);
        }}>
          <label>Original shortfall ({local?.unit || 'kW'})<input name="gap" type="number" step="0.1" min="0" required /></label>
          <label>Explain your change<textarea name="explanation" required minLength={10} maxLength={600} /></label>
          <label>What would you try next?<textarea name="reflection" required minLength={10} maxLength={600} /></label>
          <button className="bb-btn bb-btn-primary" disabled={busy}>Submit evidence</button>
        </form>}
      </>}
    </article>}
  </section>;
}
