import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Check, Circle, Flag, Hammer, PartyPopper, RotateCw, Save, Trash2, X } from 'lucide-react';
import {
  BUILD_PARTS, CELL, GRID_SIZE, PAD_CELL, analyseLayout, buildChecklist, cellToWorld, getLayout,
  partAllowance, partById, placePart, removeAt, rotateAt, saveLayout, unlockReason
} from './buildBay.js';
import { BaseLayout3D, HomePad, PartModel, StudioLook } from './buildParts3d.jsx';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { buildForMission, checkMissionBuild } from './missionBuilds.js';
import { Celebration, GoalMarker } from './missionStage3d.jsx';
import './buildBay.css';

const GROUND = { ocean: '#2f4a3a', basalt: '#2b2523', ice: '#5b7591' };
const SKY = { ocean: '#0c2a45', basalt: '#2a1714', ice: '#10233d' };

const REASON_TEXT = {
  occupied: 'That plot is taken. Pick an empty plot or remove the part first.',
  pad: 'The landing pad stays in the middle.',
  limit: 'You have placed all the copies of that part you have unlocked.',
  locked: 'That part is still locked.',
  outside: 'That plot is off the map.'
};

function Plot({ x, z, color, hover, selected, onPick, onHover }) {
  const [wx, wz] = cellToWorld(x, z);
  return <mesh position={[wx, 0.01, wz]} rotation={[-Math.PI / 2, 0, 0]}
    onClick={(e) => { if (e.delta < 6) { e.stopPropagation(); onPick(x, z); } }}
    onPointerOver={(e) => { e.stopPropagation(); onHover([x, z]); document.body.style.cursor = 'pointer'; }}
    onPointerOut={() => { onHover(null); document.body.style.cursor = ''; }}>
    <planeGeometry args={[CELL * 0.94, CELL * 0.94]} />
    <meshStandardMaterial color={selected ? '#96d700' : hover ? '#7dd3fc' : color} transparent opacity={selected || hover ? 0.55 : 0.32} roughness={1} />
  </mesh>;
}

function Ghost({ partId, cell, rot }) {
  if (!partId || !cell) return null;
  const [wx, wz] = cellToWorld(cell[0], cell[1]);
  return <group position={[wx, 0, wz]} rotation={[0, rot * (Math.PI / 2), 0]}>
    <group scale={0.98}><PartModel partId={partId} /></group>
  </group>;
}

function Scene({ kind, items, armed, armedRot, selectedCell, onPick, motion, marker, celebrate }) {
  const [hover, setHover] = useState(null);
  const plots = useMemo(() => {
    const out = [];
    for (let x = 0; x < GRID_SIZE; x += 1) for (let z = 0; z < GRID_SIZE; z += 1) if (!(x === PAD_CELL.x && z === PAD_CELL.z)) out.push([x, z]);
    return out;
  }, []);
  const occupied = new Set(items.map((it) => `${it.x},${it.z}`));
  const half = (GRID_SIZE * CELL) / 2;
  return <>
    <color attach="background" args={[SKY[kind] || SKY.ocean]} />
    <fog attach="fog" args={[SKY[kind] || SKY.ocean, 70, 140]} />
    <hemisphereLight args={['#e0f2fe', '#1e293b', 0.9]} />
    <directionalLight position={[30, 40, 20]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
      shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-near={1} shadow-camera-far={110} />
    <StudioLook envIntensity={0.4} />
    <mesh position={[0, -0.25, 0]} receiveShadow><boxGeometry args={[GRID_SIZE * CELL + 6, 0.5, GRID_SIZE * CELL + 6]} /><meshStandardMaterial color={GROUND[kind] || GROUND.ocean} roughness={1} /></mesh>
    <gridHelper args={[GRID_SIZE * CELL, GRID_SIZE, '#94a3b8', '#475569']} position={[0, 0.02, 0]} />
    {plots.map(([x, z]) => <Plot key={`${x},${z}`} x={x} z={z} color={occupied.has(`${x},${z}`) ? '#64748b' : '#cbd5e1'}
      hover={hover && hover[0] === x && hover[1] === z} selected={selectedCell && selectedCell[0] === x && selectedCell[1] === z}
      onPick={onPick} onHover={setHover} />)}
    <BaseLayout3D items={items} motion={motion} />
    {marker && <GoalMarker position={(() => { const [mx, mz] = cellToWorld(marker.x, marker.z); return [mx, 0, mz]; })()} motion={motion} />}
    {celebrate && <Celebration motion={motion} />}
    {armed && hover && !occupied.has(`${hover[0]},${hover[1]}`) && <Ghost partId={armed} cell={hover} rot={armedRot} />}
    <OrbitControls makeDefault enablePan={false} minDistance={18} maxDistance={half * 4} maxPolarAngle={1.35} target={[0, 0, 0]} />
  </>;
}

/**
 * Build Bay: place unlocked parts on a 9 × 9 plot map around the landing pad, check
 * power / food / connections, and save. The saved base appears on the planet surface.
 */
export function BuildBayModal({ state, planet, solarFactor = 1, newPartIds: newIds = [], motion = true, onSave, onClose, onViewOnPlanet, challengeId = null, onChallengeDone = null }) {
  const planetId = planet?.id;
  const challenge = challengeId ? buildForMission(challengeId) : null;
  const newPartIds = challenge ? challenge.kit : newIds;
  const allowance = useMemo(() => partAllowance(state, planetId), [state, planetId]);
  const [items, setItems] = useState(() => getLayout(state, planetId));
  const [armed, setArmed] = useState(() => newPartIds[0] || null);
  const [armedRot, setArmedRot] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null);
  const [message, setMessage] = useState(newPartIds.length ? `New: ${newPartIds.map((id) => partById(id)?.name).filter(Boolean).join(', ')}. Pick a plot to place it.` : 'Pick a part, then pick a plot.');
  const [dirty, setDirty] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  const onDialogKey = useDialogFocus(dialogRef, onClose, closeRef);
  useEffect(() => { closeRef.current?.focus(); }, []);

  const analysis = useMemo(() => analyseLayout(items, { solarFactor }), [items, solarFactor]);
  const checklist = useMemo(() => buildChecklist(items, analysis, newPartIds), [items, analysis, newPartIds]);
  const doneCount = checklist.filter((c) => c.done).length;
  const goalState = useMemo(() => (challenge ? checkMissionBuild(challengeId, items, analysis) : null), [challenge, challengeId, items, analysis]);
  const alreadyBuilt = Boolean(challengeId && state.crewMissions?.[challengeId]?.built);
  const [celebrate, setCelebrate] = useState(false);
  const used = (id) => items.filter((it) => it.partId === id).length;
  const available = BUILD_PARTS.filter((p) => allowance[p.id] > 0);
  const locked = BUILD_PARTS.filter((p) => !(allowance[p.id] > 0));
  const itemAt = (x, z) => items.find((it) => it.x === x && it.z === z);

  const pick = (x, z) => {
    const existing = itemAt(x, z);
    if (existing) { setSelectedCell([x, z]); setMessage(`${partById(existing.partId)?.name}: rotate it or remove it.`); return; }
    if (!armed) { setSelectedCell(null); setMessage('Pick a part on the left first.'); return; }
    const res = placePart(items, allowance, armed, x, z, armedRot);
    if (!res.ok) { setMessage(REASON_TEXT[res.reason] || 'That did not work.'); return; }
    setItems(res.items); setDirty(true); setSelectedCell(null);
    const left = allowance[armed] - used(armed) - 1;
    setMessage(`Placed ${partById(armed)?.name}.${left > 0 ? ` ${left} more available.` : ''}`);
    if (left <= 0) setArmed(null);
  };

  const selectedItem = selectedCell && itemAt(selectedCell[0], selectedCell[1]);
  const save = () => {
    const next = saveLayout(state, planetId, items);
    if (goalState?.done && !alreadyBuilt && onChallengeDone) {
      onChallengeDone(next);
      setCelebrate(true);
      setMessage(`Mission build complete! Your ${challenge.thing} now stands on ${planet?.name}.`);
    } else {
      onSave?.(next);
      setMessage(goalState && !goalState.done ? `Saved. ${goalState.goals.length - goalState.doneCount} mission goal${goalState.goals.length - goalState.doneCount === 1 ? '' : 's'} to go.` : `Saved. Your base now stands on ${planet?.name} in 3D.`);
    }
    setDirty(false);
  };

  return (
    <div className="bb-overlay" role="dialog" aria-modal="true" aria-labelledby="bb-title" ref={dialogRef} onKeyDown={onDialogKey}>
      <header className="bb-head">
        <div>
          <span className="bb-eyebrow"><Hammer size={14} aria-hidden="true" /> Build Bay · {planet?.name}</span>
          <h2 id="bb-title">{challenge ? challenge.title : 'Build your base with what you unlocked'}</h2>
        </div>
        <div className="bb-head-actions">
          <button type="button" className="bb-btn bb-btn-primary" onClick={save} disabled={!dirty}><Save size={15} aria-hidden="true" /> {dirty ? (goalState?.done && !alreadyBuilt ? 'Save and finish' : 'Save base') : 'Saved'}</button>
          {onViewOnPlanet && <button type="button" className="bb-btn" onClick={() => { if (dirty) save(); onViewOnPlanet(); }}>See it on {planet?.name}</button>}
          <button type="button" className="bb-btn bb-icon" ref={closeRef} onClick={onClose} aria-label="Close Build Bay"><X size={16} aria-hidden="true" /></button>
        </div>
      </header>

      <div className="bb-body">
        <aside className="bb-side" aria-label="Parts and plan">
          {challenge && goalState && (
            <section className={`bb-card bb-challenge${goalState.done ? ' is-done' : ''}`} aria-labelledby="bb-ch">
              <h3 id="bb-ch"><span><Flag size={14} aria-hidden="true" /> Mission build</span> <span className="bb-count">{goalState.doneCount}/{goalState.goals.length}</span></h3>
              <p className="bb-note">{challenge.intro}</p>
              <div className="bb-progress" aria-hidden="true"><span style={{ width: `${(goalState.doneCount / goalState.goals.length) * 100}%` }} /></div>
              <ol className="bb-checklist">
                {goalState.goals.map((g) => <li key={g.id} className={g.done ? 'is-done' : ''}>
                  {g.done ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                  <span>{g.label}</span><span className="sr-only">{g.done ? ' (done)' : ' (to do)'}</span>
                </li>)}
              </ol>
              {goalState.done && <p className="bb-win" role="status"><PartyPopper size={15} aria-hidden="true" /> {alreadyBuilt || celebrate ? 'Built! It stands on your base.' : 'All goals met. Save to finish the mission build.'}</p>}
            </section>
          )}
          <section className="bb-card">
            <h3>Your build checklist <span className="bb-count">{doneCount}/{checklist.length}</span></h3>
            <ol className="bb-checklist">
              {checklist.map((c) => <li key={c.id} className={c.done ? 'is-done' : ''}>
                {c.done ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                <span>{c.label}</span><span className="sr-only">{c.done ? ' (done)' : ' (to do)'}</span>
              </li>)}
            </ol>
          </section>

          <section className="bb-card">
            <h3>Parts you can place</h3>
            <ul className="bb-parts">
              {available.map((p) => {
                const left = allowance[p.id] - used(p.id);
                const isNew = newPartIds.includes(p.id);
                return <li key={p.id}>
                  <button type="button" className={`bb-part${armed === p.id ? ' is-armed' : ''}`} aria-pressed={armed === p.id} disabled={left <= 0}
                    onClick={() => { setArmed(p.id); setSelectedCell(null); setMessage(`${p.name} selected. Pick an empty plot.`); }}>
                    <span className="bb-part-name">{p.name}{isNew && <span className="bb-new">New</span>}</span>
                    <span className="bb-part-meta">{p.power > 0 ? `+${p.power} kW` : p.power < 0 ? `${p.power} kW` : '0 kW'} · {left} left</span>
                    <span className="bb-part-why">{unlockReason(p)}</span>
                  </button>
                </li>;
              })}
            </ul>
            {locked.length > 0 && <details className="bb-locked">
              <summary>{locked.length} parts still locked</summary>
              <ul>{locked.map((p) => <li key={p.id}><strong>{p.name}</strong>: {p.source.type === 'maths' ? 'solve a Maths Lab challenge' : p.source.type === 'feature' ? 'build it in the Feature Forge' : p.source.type === 'facility' ? 'complete STEM missions' : p.source.type === 'species' ? 'cultivate a species' : 'complete a STEM mission'}</li>)}</ul>
            </details>}
          </section>
        </aside>

        <div className="bb-stage">
          <div className="bb-canvas">
            <Canvas shadows dpr={[1, 2]} camera={{ position: [26, 30, 34], fov: 42 }} frameloop={motion ? 'always' : 'demand'}>
              <Suspense fallback={null}>
                <Scene kind={planet?.kind} items={items} armed={armed} armedRot={armedRot} selectedCell={selectedCell} onPick={pick} motion={motion} marker={challenge?.marker} celebrate={celebrate} />
              </Suspense>
            </Canvas>
          </div>
          <p className="bb-message" role="status">{message}</p>
          <div className="bb-tools">
            <button type="button" className="bb-btn" onClick={() => setArmedRot((r) => (r + 1) % 4)} disabled={!armed}><RotateCw size={14} aria-hidden="true" /> Turn new part</button>
            <button type="button" className="bb-btn" disabled={!selectedItem} onClick={() => { setItems(rotateAt(items, selectedCell[0], selectedCell[1])); setDirty(true); }}><RotateCw size={14} aria-hidden="true" /> Turn selected</button>
            <button type="button" className="bb-btn bb-danger" disabled={!selectedItem} onClick={() => { setItems(removeAt(items, selectedCell[0], selectedCell[1])); setSelectedCell(null); setDirty(true); setMessage('Removed.'); }}><Trash2 size={14} aria-hidden="true" /> Remove selected</button>
          </div>
        </div>

        <aside className="bb-side bb-right" aria-label="Base numbers and plot map">
          <section className="bb-card">
            <h3>Base numbers</h3>
            <dl className="bb-stats">
              <div><dt>Power made</dt><dd>{analysis.produced} kW</dd></div>
              <div><dt>Power used</dt><dd>{analysis.used} kW</dd></div>
              <div className={analysis.balance < 0 ? 'is-warn' : 'is-ok'}><dt>Balance</dt><dd>{analysis.balance > 0 ? '+' : ''}{analysis.balance} kW</dd></div>
              <div><dt>Crew beds</dt><dd>{analysis.crew}</dd></div>
              <div className={analysis.crew > analysis.food ? 'is-warn' : ''}><dt>Food for</dt><dd>{analysis.food} crew</dd></div>
              <div><dt>Not joined</dt><dd>{analysis.disconnected.length}</dd></div>
            </dl>
            {solarFactor !== 1 && <p className="bb-note">Solar here works at ×{solarFactor} because of this star.</p>}
          </section>
          <section className="bb-card">
            <h3>Plot map</h3>
            <p className="bb-note">Same plots as the 3D view. Works with the keyboard.</p>
            <div className="bb-map" role="grid" aria-label="Plot map, 9 by 9">
              {Array.from({ length: GRID_SIZE }, (_, z) => <div role="row" key={z} className="bb-map-row">
                {Array.from({ length: GRID_SIZE }, (_, x) => {
                  const it = itemAt(x, z), pad = x === PAD_CELL.x && z === PAD_CELL.z;
                  const goal = challenge?.marker && challenge.marker.x === x && challenge.marker.z === z;
                  const name = `${pad ? 'Landing pad' : it ? partById(it.partId)?.name : 'Empty'}${goal ? ` (${challenge.marker.label})` : ''}`;
                  const off = analysis.disconnected.some((d) => d.x === x && d.z === z);
                  return <button key={x} type="button" role="gridcell" disabled={pad}
                    className={`bb-cell${pad ? ' is-pad' : ''}${it ? ' is-filled' : ''}${goal ? ' is-goal' : ''}${off ? ' is-off' : ''}${selectedCell && selectedCell[0] === x && selectedCell[1] === z ? ' is-sel' : ''}`}
                    aria-label={`Row ${z + 1}, column ${x + 1}: ${name}${off ? ', not joined to the pad' : ''}`}
                    title={name} onClick={() => pick(x, z)}>{pad ? '★' : it ? (partById(it.partId)?.name || '?').charAt(0) : goal ? '⚑' : ''}</button>;
                })}
              </div>)}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export { HomePad };
