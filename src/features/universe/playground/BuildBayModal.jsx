import { LivingBase } from './LivingBase.jsx';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import {
  Check, Circle, CloudLightning, Eye, Sun, Flag, Hammer, HelpCircle, Move, PartyPopper, Play, Redo2, RotateCw, Save, Trash2, Undo2, X
} from 'lucide-react';
import {
  BUILD_PARTS, CELL, CLICK_JITTER, GRID_SIZE, PAD_CELL, analyseLayout, buildChecklist, cellToWorld, getLayout,
  kitHasNoGenerator, partAllowance, partById, placePart, removeAt, rotateAt, saveLayout, unlockReason
} from './buildBay.js';
import { LENS_MODES, blueprintState, justCompleted, motionPlan, nextLens } from './buildVisuals.js';
import { BlueprintOutline, CoverageLens, PowerLens, PowerRipple, SelectionRing, WindLens } from './buildLenses3d.jsx';
import { PlanetBackdrop, backdropFor } from './planetBackdrop3d.jsx';
import { PartThumb } from './partThumbs.jsx';
import { surfaceOrFlat } from './textures3d.js';
import { BaseLayout3D, HomePad, StudioLook } from './buildParts3d.jsx';
import { CellTint, CompassRing, GhostPart, JoinLinks, PlotOutline } from './buildGuides3d.jsx';
import {
  BADGE_GROUPS, COACH_STEPS, armedGuide, coachStep, emptyHistory, facing, joinedLinks, moveItem, partBadge, partPills,
  pushHistory, redoHistory, turnDegrees, undoHistory, windShadow
} from './buildGuide.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { buildForMission, checkMissionBuild, isLabBuild, kitBalance, roleGoalIds } from './missionBuilds.js';
import { Celebration, GoalMarker } from './missionStage3d.jsx';
import { BAY_SITES, STORM_FRAME_TIP, STORM_SITES, WIND_DIRS, damageBand, runStorm } from './stormModel.js';
import { DamageRing, StormReplay, WindArrow } from './stormReplay3d.jsx';
import { StormResults } from './StormResults.jsx';
import { ComfortButton, useCalmVisuals } from './ComfortKit.jsx';
import { NasaSurfaceCard } from './NasaSurfaceCard.jsx';
import './buildBay.css';

const COACH_KEY = 'spark-build-bay-coach-v1';

const REASON_TEXT = {
  occupied: 'That plot is taken. Pick an empty plot, or click the part to move or remove it.',
  pad: 'The landing pad stays in the middle.',
  limit: 'You have placed all the copies of that part you have unlocked.',
  locked: 'That part is still locked.',
  outside: 'That plot is off the map.',
  same: 'Pick a different plot to move it to.',
  empty: 'There is nothing on that plot to move.'
};

const SHADOW_PARTS = new Set(['storm-frame']);

const LENS_HINTS = {
  normal: 'Normal view.',
  power: 'Power flow: gold makes power, cyan stores it, blue uses it. Amber parts are not joined or the base is short of power.',
  wind: 'Wind & hazard: ribbons show the wind. Blue plots are calm behind a storm frame; amber outlines are parts the wind hits.',
  coverage: 'Coverage & clearance: the rain gauge needs clear sky (amber if a tall building is next to it); wind sensors need 3 plots of space.'
};

const LENS_KEYS = {
  power: [['#facc15', 'Makes power'], ['#22d3ee', 'Stores power'], ['#60a5fa', 'Uses power'], ['#f59e0b', 'Not joined or short']],
  wind: [['#bae6fd', 'Wind'], ['#3b82f6', 'Calm pocket'], ['#f59e0b', 'Exposed']],
  coverage: [['#22d3ee', 'Clear'], ['#f59e0b', 'Blocked or too close'], ['#f472b6', 'Alarm range'], ['#facc15', 'Lightning rod range']]
};

function LensKey({ lens }) {
  return <ul className="bb-lens-key" aria-label="Lens key">
    {(LENS_KEYS[lens] || []).map(([c, t]) => <li key={t}><span className="bb-sw" style={{ background: c }} aria-hidden="true" /> {t}</li>)}
  </ul>;
}
const keyOf = (c) => `${c[0]},${c[1]}`;

function Plot({ x, z, color, hover, selected, onPick, onHover }) {
  const [wx, wz] = cellToWorld(x, z);
  const tint = selected ? '#96d700' : hover ? '#7dd3fc' : color;
  return <mesh position={[wx, 0.01, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }}
    onClick={(e) => { if (e.delta < CLICK_JITTER) { e.stopPropagation(); onPick(x, z, e.pointerType === 'touch' ? 'touch' : 'mouse'); } }}
    onPointerOver={(e) => { e.stopPropagation(); onHover([x, z]); document.body.style.cursor = 'pointer'; }}
    onPointerOut={() => { onHover(null); document.body.style.cursor = ''; }}>
    <planeGeometry args={[CELL * 0.94, CELL * 0.94]} />
    <meshStandardMaterial color={tint} transparent opacity={selected || hover ? 0.55 : 0.16} roughness={1} depthWrite={false} />
  </mesh>;
}

/** Sky view: drops the camera low and lifts the target so the host star(s) come into view; off restores the build view. */
function SkyView({ on }) {
  const { camera, controls, invalidate } = useThree();
  useEffect(() => {
    if (!controls?.target || !camera?.position) return;
    if (on) {
      controls.maxPolarAngle = 1.5;
      controls.target.set(0, 6, 0);
      const d = 34, p = 1.5, az = (53 * Math.PI) / 180;
      camera.position.set(Math.sin(p) * Math.cos(az) * d, 6 + Math.cos(p) * d, Math.sin(p) * Math.sin(az) * d);
    } else {
      controls.maxPolarAngle = 1.35;
      controls.target.set(0, 0, 0);
      camera.position.set(26, 30, 34);
    }
    controls.update?.();
    invalidate?.();
  }, [on, camera, controls, invalidate]);
  return null;
}

function Scene({ kind, planetId, profile = null, flare = false, skyView = false, items, armed, armedRot, armedLeft = 1, selectedCell, moving, preview, guide, focusCells, shadow, onPick, motion, calm = false, marker, celebrate, storm, replay, onReplayDone, windFrom,
  powered = true, lens = 'normal', layoutVersion = 0, blueprint = null, ripple = 0, chip = null }) {
  const [hover, setHover] = useState(null);
  const plots = useMemo(() => {
    const out = [];
    for (let x = 0; x < GRID_SIZE; x += 1) for (let z = 0; z < GRID_SIZE; z += 1) out.push([x, z]);
    return out;
  }, []);
  const occupied = new Set(items.map((it) => keyOf([it.x, it.z])));
  const links = useMemo(() => joinedLinks(items), [items]);
  const target = preview || hover;
  const targetPad = target && target[0] === PAD_CELL.x && target[1] === PAD_CELL.z;
  const targetOk = Boolean(target && !targetPad && !occupied.has(keyOf(target)) && (moving || armedLeft > 0));
  const movingItem = moving ? items.find((it) => it.x === moving[0] && it.z === moving[1]) : null;
  // A storm frame in hand shows its wind shadow where it would go; a selected one shows its own.
  const shadowCells = armed && SHADOW_PARTS.has(armed) && target && targetOk ? windShadow(target, armedRot, windFrom).cells : shadow;
  const half = (GRID_SIZE * CELL) / 2;
  const look = backdropFor(planetId, kind, profile);
  const anim = motionPlan({ motion, calm });
  const selectedItem = chip && selectedCell ? items.find((it) => it.x === selectedCell[0] && it.z === selectedCell[1]) : null;
  return <>
    <PlanetBackdrop planetId={planetId} kind={kind} profile={profile} flare={flare} motion={anim.motes} />
    <SkyView on={skyView} />
    {/* planetary three-point light: warm key sun, cool sky / ground fill, planet-tinted rim */}
    <hemisphereLight args={look.hemi} />
    <directionalLight position={[30, 42, 22]} intensity={look.key[1]} color={look.key[0]} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-radius={4}
      shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-near={1} shadow-camera-far={110} />
    <directionalLight position={[-28, 16, -30]} intensity={look.rim[1]} color={look.rim[0]} />
    <StudioLook envIntensity={0.4} version={items} />
    <mesh position={[0, -0.25, 0]} receiveShadow><boxGeometry args={[GRID_SIZE * CELL + 6, 0.5, GRID_SIZE * CELL + 6]} /><meshStandardMaterial color={look.ground} roughness={1} /></mesh>
    <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ noShadow: true }} raycast={() => null}>
      <planeGeometry args={[GRID_SIZE * CELL, GRID_SIZE * CELL]} /><meshStandardMaterial {...surfaceOrFlat('padGrid')} />
    </mesh>
    <gridHelper args={[GRID_SIZE * CELL, GRID_SIZE, '#94a3b8', '#475569']} position={[0, 0.02, 0]} />
    {/* baked contact shadows: drawn once per layout change, no per-frame cost */}
    <ContactShadows key={`cs-${layoutVersion}`} frames={1} resolution={256} scale={48} blur={1.8} opacity={0.48} far={12} position={[0, 0.1, 0]} />
    <CompassRing />
    {plots.map(([x, z]) => <Plot key={`${x},${z}`} x={x} z={z} color={x === PAD_CELL.x && z === PAD_CELL.z ? '#96d700' : occupied.has(`${x},${z}`) ? '#64748b' : '#cbd5e1'}
      hover={hover && hover[0] === x && hover[1] === z} selected={selectedCell && selectedCell[0] === x && selectedCell[1] === z}
      onPick={onPick} onHover={setHover} />)}
    {!replay && <>
      <CellTint cells={guide?.good} color="#22c55e" opacity={0.42} />
      <CellTint cells={guide?.avoid} color="#f59e0b" opacity={0.42} />
      <CellTint cells={shadowCells} color="#60a5fa" opacity={0.5} lift={0.06} />
      <CellTint cells={focusCells} color="#facc15" opacity={0.6} lift={0.07} />
      {moving && <PlotOutline cell={moving} ok />}
    </>}
    {storm && replay ? <StormReplay storm={storm} items={items} motion={motion} calm={calm} runId={replay.runId} onDone={onReplayDone} /> : <>
      <BaseLayout3D items={items} motion={anim.spin} powered={powered} windFrom={windFrom} wind={storm ? (storm.gust || 60) / 60 : 1} dropIn={anim.dropIn} />
      {lens === 'normal' && <JoinLinks links={links} />}
      {lens === 'power' && <PowerLens items={items} powered={powered} motion={anim.flow} />}
      {lens === 'wind' && <WindLens items={items} windFrom={windFrom} motion={anim.windRibbons} />}
      {lens === 'coverage' && <CoverageLens items={items} />}
      {blueprint?.visible && <BlueprintOutline cells={blueprint.cells} />}
      {ripple > 0 && <PowerRipple items={items} run={ripple} motion={anim.ripple} />}
      {selectedItem && !moving && <SelectionRing item={selectedItem} motion={anim.corridorPulse} {...chip} />}
      {storm && storm.parts.map((p) => <DamageRing key={`${p.x},${p.z}`} x={p.x} z={p.z} damage={p.damage} />)}
      {(storm || shadowCells?.length > 0) && <WindArrow windFrom={storm?.windFrom || windFrom} />}
    </>}
    {marker && <GoalMarker position={(() => { const [mx, mz] = cellToWorld(marker.x, marker.z); return [mx, 0, mz]; })()} motion={motion} />}
    {celebrate && <Celebration motion={motion} />}
    {(armed || movingItem) && !replay && target && <GhostPart partId={movingItem ? movingItem.partId : armed} cell={target} rot={movingItem ? movingItem.rot : armedRot} ok={targetOk} />}
    <OrbitControls makeDefault enablePan={false} minDistance={18} maxDistance={half * 4} maxPolarAngle={1.35} target={[0, 0, 0]} />
  </>;
}

function readCoachSeen() {
  try { return globalThis.localStorage?.getItem(COACH_KEY) === '1'; } catch { return false; }
}
function writeCoachSeen() {
  try { globalThis.localStorage?.setItem(COACH_KEY, '1'); } catch { /* private mode: the coach shows again next time */ }
}

/** A part card: the swatch, the numbers and the one-line description are on the card, not in a tooltip. */
function PartCard({ part, armed, left, isNew, onArm }) {
  const badge = partBadge(part.id);
  return <li>
    <button type="button" className={`bb-part${armed ? ' is-armed' : ''}`} aria-pressed={armed} disabled={left <= 0} onClick={onArm}>
      <span className="bb-part-top">
        <PartThumb partId={part.id} size={48} />
        <span className={`bb-badge is-${badge.group}`} aria-hidden="true">{badge.code}</span>
        <span className="bb-part-name">{part.name}{isNew && <span className="bb-new">New</span>}</span>
        <span className="bb-part-left">{left} left</span>
      </span>
      <span className="bb-pills">{partPills(part).map((p) => <span key={p.id} className={`bb-pill${p.tone ? ` is-${p.tone}` : ''}`}>{p.text}</span>)}</span>
      <span className="bb-part-sum">{part.id === 'storm-frame' ? STORM_FRAME_TIP : part.summary}</span>
      <span className="bb-part-why">{unlockReason(part)}</span>
    </button>
  </li>;
}

/**
 * Build Bay: place unlocked parts on a 9 × 9 plot map around the landing pad, check
 * power / food / connections, and save. The saved base appears on the planet surface.
 * `controlRef` (optional) is kept up to date with { dirty, save } so the host can ask
 * before it closes the Build Bay with unsaved changes.
 */
export function BuildBayModal({ stewardshipNotice = null, syncPending = false, living = null, roleId = null, state, planet, solarFactor = 1, newPartIds: newIds = [], motion = true, onSave, onClose, onViewOnPlanet, challengeId = null, onChallengeDone = null, controlRef = null, spaceWeather = null }) {
  const calm = useCalmVisuals();
  const planetId = planet?.id;
  const challenge = challengeId ? buildForMission(challengeId) : null;
  const newPartIds = challenge ? challenge.kit : newIds;
  const labKit = challenge?.journey ? challenge.kit : null;
  const allowance = useMemo(() => partAllowance(state, planetId, labKit), [state, planetId, labKit]);
  const myRole = roleId || state?.crewRole || null;
  const myGoals = useMemo(() => new Set(roleGoalIds(challengeId, myRole)), [challengeId, myRole]);
  const [items, setItems] = useState(() => living?.world.items ?? getLayout(state, planetId));
  const [history, setHistory] = useState(emptyHistory);
  const [armed, setArmed] = useState(() => newPartIds[0] || null);
  const [armedRot, setArmedRot] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null);
  const [moving, setMoving] = useState(null); // cell of the part being moved
  const [preview, setPreview] = useState(null); // tap once to preview, again to place (touch and plot map)
  const [focus, setFocus] = useState(null); // { goalId, cells, why } from "Show me"
  const [message, setMessage] = useState(newPartIds.length ? `New: ${newPartIds.map((id) => partById(id)?.name).filter(Boolean).join(', ')}. Pick a plot to place it.` : 'Pick a part, then pick a plot.');
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [coachOpen, setCoachOpen] = useState(() => !readCoachSeen());
  const [placedSinceOpen, setPlacedSinceOpen] = useState(false);
  const [lens, setLens] = useState('normal');
  const [skyView, setSkyView] = useState(false);
  const hasSky = Boolean(planet?.astronomy?.surfaceProfile?.skyBodies);
  const [blueprintOn, setBlueprintOn] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [ripple, setRipple] = useState(0);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  const analysis = useMemo(() => analyseLayout(items, { solarFactor }), [items, solarFactor]);
  // A mission kit with no generator (storm shelter, greenhouse, rescue route) skips the general power check.
  const skipPower = Boolean(challenge && kitHasNoGenerator(challenge.kit));
  const checklist = useMemo(() => buildChecklist(items, analysis, newPartIds, { skipPower }), [items, analysis, newPartIds, skipPower]);
  const doneCount = checklist.filter((c) => c.done).length;
  const goalState = useMemo(() => (challenge ? checkMissionBuild(challengeId, items, analysis) : null), [challenge, challengeId, items, analysis]);
  const alreadyBuilt = isLabBuild(challengeId)
    ? Boolean(state.journey?.labs?.[planetId])
    : Boolean(challengeId && state.crewMissions?.[challengeId]?.built);
  const kitPower = challenge && !kitHasNoGenerator(challenge.kit) ? kitBalance(items, challenge.kit) : null;
  const powered = skipPower || items.length === 0 || analysis.balance >= 0;
  const blueprint = useMemo(() => blueprintState(challengeId, items, blueprintOn), [challengeId, items, blueprintOn]);
  // Bake the contact shadows again only when the layout changes.
  useEffect(() => { setLayoutVersion((v) => v + 1); }, [items]);
  // All mission goals just met: run the power-up ripple once.
  const wasDone = useRef(Boolean(goalState?.done));
  useEffect(() => {
    if (justCompleted(wasDone.current, goalState?.done)) setRipple((r) => r + 1);
    wasDone.current = Boolean(goalState?.done);
  }, [goalState?.done]);
  const [celebrate, setCelebrate] = useState(false);
  const [stormOpen, setStormOpen] = useState(false);
  const [stormSite, setStormSite] = useState('ridge');
  const [stormWind, setStormWind] = useState('N');
  const storm = useMemo(() => (stormOpen && items.length ? runStorm(items, { site: stormSite, windFrom: stormWind }) : null), [stormOpen, items, stormSite, stormWind]);
  // Storm replay: { runId, done }. Any change to the storm or layout ends the replay.
  const [replay, setReplay] = useState(null);
  useEffect(() => { setReplay(null); }, [storm]);
  const playStorm = () => { setReplay((r) => ({ runId: (r?.runId || 0) + 1, done: false })); setSelectedCell(null); setMessage(`The ${STORM_SITES[stormSite].name.toLowerCase()} storm is coming from the ${WIND_DIRS[stormWind].word}…`); };
  const replayDone = () => { setReplay((r) => (r ? { ...r, done: true } : r)); setMessage('The storm has passed. Check the damage rings and the list.'); };
  const used = (id) => items.filter((it) => it.partId === id).length;
  const available = BUILD_PARTS.filter((p) => allowance[p.id] > 0);
  const locked = BUILD_PARTS.filter((p) => !(allowance[p.id] > 0));
  const kitParts = challenge ? available.filter((p) => challenge.kit.includes(p.id)) : available.filter((p) => newPartIds.includes(p.id));
  const otherParts = available.filter((p) => !kitParts.includes(p));
  const itemAt = (x, z) => items.find((it) => it.x === x && it.z === z);
  const selectedItem = selectedCell && itemAt(selectedCell[0], selectedCell[1]);
  const guide = useMemo(() => (armed && !moving ? armedGuide(items, armed) : null), [items, armed, moving]);
  const guideKeys = useMemo(() => ({ good: new Set((guide?.good || []).map(keyOf)), avoid: new Set((guide?.avoid || []).map(keyOf)) }), [guide]);
  // Wind shadow of a selected storm frame (the one in hand is drawn by the scene where it would go).
  const shadow = useMemo(() => (selectedItem && SHADOW_PARTS.has(selectedItem.partId) ? windShadow([selectedItem.x, selectedItem.z], selectedItem.rot, stormWind).cells : []), [selectedItem, stormWind]);
  const focusKeys = new Set((focus?.cells || []).map(keyOf));

  /** Every change to the layout goes through here, so it can be undone. */
  const commit = (next) => { setHistory((h) => pushHistory(h, items)); setItems(next); setDirty(true); setFocus(null); };
  const clearHand = () => { setArmed(null); setMoving(null); setPreview(null); setSelectedCell(null); setFocus(null); };

  const arm = (id) => {
    setArmed(id); setMoving(null); setPreview(null); setSelectedCell(null);
    const p = partById(id);
    const g = armedGuide(items, id);
    const wind = SHADOW_PARTS.has(id) ? ` The blue plots show its wind shadow for a wind from the ${WIND_DIRS[stormWind].word}: turn it (R) to stand across the wind.` : '';
    setMessage(`${p?.name} picked. ${g.note || 'Pick an empty plot.'}${wind}`);
  };

  const place = (x, z) => {
    const res = placePart(items, allowance, armed, x, z, armedRot);
    if (!res.ok) { setMessage(REASON_TEXT[res.reason] || 'That did not work.'); return; }
    commit(res.items); setSelectedCell(null); setPreview(null); setPlacedSinceOpen(true);
    const left = allowance[armed] - used(armed) - 1;
    const warn = guideKeys.avoid.has(keyOf([x, z])) ? ' Careful: that is an amber plot.' : '';
    setMessage(`Placed ${partById(armed)?.name}.${warn}${left > 0 ? ` ${left} more available.` : ' That was the last one you have unlocked.'}`);
    if (left <= 0) setArmed(null);
  };

  /** source: 'mouse' places at once; 'touch' and 'map' preview first, then place on a second tap. */
  const pick = (x, z, source = 'map') => {
    if (replay) { setReplay(null); setMessage('Back to building. Change your layout and test again.'); return; }
    if (x === PAD_CELL.x && z === PAD_CELL.z) { setSelectedCell(null); setPreview(null); setMessage(REASON_TEXT.pad); return; }
    if (moving) {
      const it = itemAt(moving[0], moving[1]);
      const res = moveItem(items, moving, [x, z]);
      if (!res.ok) { setMessage(REASON_TEXT[res.reason] || 'That did not work.'); return; }
      commit(res.items); setMoving(null); setSelectedCell([x, z]); setPreview(null);
      setMessage(`Moved the ${partById(it?.partId)?.name}. Press Undo to put it back.`);
      return;
    }
    const existing = itemAt(x, z);
    if (existing) {
      setSelectedCell([x, z]); setPreview(null);
      setMessage(`${partById(existing.partId)?.name} selected (facing ${facing(existing.rot).word}). Turn it (R), move it (M) or remove it (Delete)${armed ? `, or pick an empty plot for the ${partById(armed)?.name}` : ''}.`);
      return;
    }
    if (!armed) { setSelectedCell(null); setMessage('Pick a part first: the mission parts are at the top of the list.'); return; }
    if (source !== 'mouse' && !(preview && preview[0] === x && preview[1] === z)) {
      setPreview([x, z]); setSelectedCell(null);
      setMessage(`Preview: ${partById(armed)?.name} on row ${z + 1}, column ${x + 1}. Tap the same plot again to place it.`);
      return;
    }
    place(x, z);
  };

  const rotateSelected = (step = 1) => {
    if (!selectedItem) return;
    commit(rotateAt(items, selectedCell[0], selectedCell[1], step));
    const next = selectedItem.rot + step;
    setMessage(`Turned to ${turnDegrees(next)}° (facing ${facing(next).word}).`);
  };
  const startMove = () => {
    if (!selectedItem) return;
    setMoving(selectedCell); setArmed(null); setPreview(null);
    setMessage(`Moving the ${partById(selectedItem.partId)?.name}: pick an empty plot. Esc to cancel.`);
  };
  const removeSelected = () => {
    if (!selectedItem) return;
    commit(removeAt(items, selectedCell[0], selectedCell[1])); setSelectedCell(null); setMoving(null);
    setMessage(`Removed the ${partById(selectedItem.partId)?.name}. Press Undo to bring it back.`);
  };
  const undo = () => {
    const r = undoHistory(history, items);
    if (!r) { setMessage('Nothing to undo.'); return; }
    setItems(r.items); setHistory(r.history); setDirty(true); setSelectedCell(null); setMoving(null); setMessage('Undone.');
  };
  const redo = () => {
    const r = redoHistory(history, items);
    if (!r) { setMessage('Nothing to redo.'); return; }
    setItems(r.items); setHistory(r.history); setDirty(true); setSelectedCell(null); setMoving(null); setMessage('Redone.');
  };

  // All mission goals met and not finished yet: Save finishes the build even with nothing new to save.
  const canFinish = Boolean(goalState?.done && !alreadyBuilt && !celebrate && onChallengeDone);
  const revision = useRef(living?.world.version ?? 0);
  const serverItems = living?.world.items ?? state.buildLayouts?.[planetId]?.items;
  useEffect(() => {
    if (dirty || !living?.world) return;
    revision.current = living.world.version;
    if (serverItems && serverItems !== items) {
      setItems(serverItems);
      setHistory(emptyHistory());
    }
  }, [dirty, living?.world, serverItems, items]);

  const save = async () => {
    if (syncPending) {
      setMessage('Waiting for the server. Keep the Build Bay open and retry.');
      return false;
    }
    if (living && !await living.commit('/build', { items }, revision.current)) return false;
    const next = saveLayout(state, planetId, items);
    if (canFinish) {
      setCelebrate(true);
      setMessage(`Mission build complete! Your ${challenge.thing} now stands on ${planet?.name}.`);
      onChallengeDone(next); // the host saves, shows the reward and returns to the planet
    } else {
      onSave?.(next);
      setMessage(goalState && !goalState.done ? `Saved. ${goalState.goals.length - goalState.doneCount} mission goal${goalState.goals.length - goalState.doneCount === 1 ? '' : 's'} to go.` : `Saved. Your base now stands on ${planet?.name} in 3D.`);
    }
    setDirty(false);
  };
  useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = { dirty, save };
    return undefined;
  });
  useEffect(() => () => { if (controlRef) controlRef.current = null; }, [controlRef]);

  /** Close (X): ask first when there are changes that are not saved. */
  const requestClose = () => { if (dirty) { setConfirmClose(true); return; } onClose(); };
  /** Escape: first put down what is in hand, then close (asking if unsaved). */
  const escape = () => {
    if (confirmClose) { setConfirmClose(false); return; }
    if (moving || armed || preview || selectedCell || focus) { clearHand(); setMessage('Put down. Pick a part, or click a placed part.'); return; }
    requestClose();
  };
  const onDialogKey = useDialogFocus(dialogRef, escape, closeRef);
  useEffect(() => { closeRef.current?.focus(); }, []);

  const onKeyDown = (e) => {
    const tag = e.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    if (!typing && !confirmClose) {
      const k = e.key;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
      if (!mod && !e.altKey) {
        if (k === 'r' || k === 'R') { e.preventDefault(); if (selectedItem) rotateSelected(); else if (armed) { setArmedRot((r) => (r + 1) % 4); setMessage(`New part turned to ${turnDegrees(armedRot + 1)}°.`); } return; }
        if (k === 'm' || k === 'M') { e.preventDefault(); startMove(); return; }
        if (k === 'l' || k === 'L') { e.preventDefault(); const n = nextLens(lens); setLens(n); setMessage(`Lens: ${LENS_MODES.find((l) => l.id === n).label}.`); return; }
        if ((k === 'Delete' || k === 'Backspace') && selectedItem) { e.preventDefault(); removeSelected(); return; }
      }
    }
    onDialogKey(e);
  };

  const step = coachStep({ armed: armed || moving, placedSinceOpen });
  const closeCoach = () => { setCoachOpen(false); writeCoachSeen(); };
  const groupsShown = BADGE_GROUPS.filter((g) => items.some((it) => partBadge(it.partId).group === g.id));

  return (
    <div className="bb-overlay" inert={living?.busy || undefined} role="dialog" aria-modal="true" aria-labelledby="bb-title" ref={dialogRef} tabIndex={-1} onKeyDown={onKeyDown}>
      <header className="bb-head">
        <div>
          <span className="bb-eyebrow"><Hammer size={14} aria-hidden="true" /> Build Bay · {planet?.name}</span>
          <h2 id="bb-title">{challenge ? challenge.title : 'Build your base with what you unlocked'}</h2>
        </div>
        <div className="bb-head-actions">
          <button type="button" className="bb-btn bb-btn-primary" onClick={save} disabled={syncPending || living?.busy || (!dirty && !canFinish && !(living && !living.world.grid && items.length))}><Save size={15} aria-hidden="true" /> {syncPending ? 'Syncing…' : canFinish ? 'Save and finish' : dirty || (living && !living.world.grid && items.length) ? 'Save base' : 'Saved'}</button>
          {onViewOnPlanet && <button type="button" className="bb-btn" onClick={async () => { if (!dirty || await save() !== false) onViewOnPlanet(); }}>See it on {planet?.name}</button>}
          <ComfortButton />
          <button type="button" className="bb-btn bb-icon" ref={closeRef} onClick={requestClose} aria-label="Close Build Bay"><X size={16} aria-hidden="true" /></button>
        </div>
      </header>

      {confirmClose && (
        <div className="bb-confirm" role="alertdialog" aria-labelledby="bb-confirm-h">
          <p id="bb-confirm-h"><strong>Your base has changes that are not saved.</strong></p>
          <div className="bb-tools">
            <button type="button" className="bb-btn bb-btn-primary" onClick={async () => { setConfirmClose(false); if (await save() !== false && !canFinish) onClose(); }}>Save and leave</button>
            <button type="button" className="bb-btn bb-danger" onClick={() => { setConfirmClose(false); onClose(); }}>Leave without saving</button>
            <button type="button" className="bb-btn" onClick={() => setConfirmClose(false)}>Keep building</button>
          </div>
        </div>
      )}

      <NasaSurfaceCard astronomy={planet?.astronomy} spaceWeather={spaceWeather} className="bb-nsf" />

      <div className="bb-body">
        <aside className="bb-side" aria-label="Parts and plan">
          {challenge && goalState ? (
            <section className={`bb-card bb-challenge${goalState.done ? ' is-done' : ''}`} aria-labelledby="bb-ch">
              <h3 id="bb-ch"><span><Flag size={14} aria-hidden="true" /> Mission build</span> <span className="bb-count">{goalState.doneCount}/{goalState.goals.length}</span></h3>
              <p className="bb-note">{challenge.intro}</p>
              <div className="bb-progress" aria-hidden="true"><span style={{ width: `${(goalState.doneCount / goalState.goals.length) * 100}%` }} /></div>
              <ol className="bb-checklist">
                {goalState.goals.map((g) => <li key={g.id} className={`${g.done ? 'is-done' : ''}${focus?.goalId === g.id ? ' is-focus' : ''}${myGoals.has(g.id) ? ' is-mine' : ''}`}>
                  {g.done ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                  <span className="bb-goal">
                    <span>{g.label}</span><span className="sr-only">{g.done ? ' (done)' : ' (to do)'}</span>
                    {myGoals.has(g.id) && <span className="bb-goal-mine">Your role’s goal</span>}
                    {g.progress && <span className="bb-goal-num">{g.progress}</span>}
                    {focus?.goalId === g.id && <span className="bb-goal-why" role="status">{focus.why}</span>}
                  </span>
                  {!g.done && g.focus && <button type="button" className="bb-btn bb-show" aria-pressed={focus?.goalId === g.id}
                    onClick={() => {
                      if (focus?.goalId === g.id) { setFocus(null); return; }
                      setFocus({ goalId: g.id, cells: g.focus.cells || [], why: g.focus.why });
                      if (g.focus.part && allowance[g.focus.part] > used(g.focus.part)) { setArmed(g.focus.part); setMoving(null); setPreview(null); }
                      setMessage(g.focus.why);
                    }}><Eye size={13} aria-hidden="true" /> {focus?.goalId === g.id ? 'Hide' : 'Show me'}</button>}
                </li>)}
              </ol>
              {blueprint.offered && <div className="bb-blueprint">
                <label className="bb-switch">
                  <input type="checkbox" role="switch" checked={blueprintOn} disabled={!blueprintOn && blueprint.placed >= 2}
                    onChange={(e) => { setBlueprintOn(e.target.checked); setMessage(e.target.checked ? 'Starter blueprint on: the dotted cyan plots show one layout that works. You can build it your own way too.' : 'Starter blueprint off.'); }} />
                  <span>Show starter blueprint</span>
                </label>
                <span className="bb-note">{blueprintOn && !blueprint.visible ? 'Blueprint hidden: you have placed 2 parts, so you are on your way.' : 'Optional: faint outlines of one layout that meets every goal.'}</span>
              </div>}
              {skipPower && <p className="bb-note">This mission kit has no generator, so there is no power goal here.</p>}
              {goalState.done && <p className="bb-win" role="status"><PartyPopper size={15} aria-hidden="true" /> {alreadyBuilt || celebrate ? 'Built! It stands on your base.' : 'All goals met. Press “Save and finish” to complete the mission build.'}</p>}
            </section>
          ) : (
            <section className="bb-card">
              <h3>Your build checklist <span className="bb-count">{doneCount}/{checklist.length}</span></h3>
              <ol className="bb-checklist">
                {checklist.map((c) => <li key={c.id} className={c.done ? 'is-done' : ''}>
                  {c.done ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                  <span>{c.label}</span><span className="sr-only">{c.done ? ' (done)' : ' (to do)'}</span>
                </li>)}
              </ol>
            </section>
          )}

          <section className="bb-card">
            {kitParts.length > 0 && <>
              <h3>{challenge ? 'Needed for this mission' : 'New parts'}</h3>
              <ul className="bb-parts is-kit">
                {kitParts.map((p) => <PartCard key={p.id} part={p} armed={armed === p.id} left={allowance[p.id] - used(p.id)} isNew={newPartIds.includes(p.id)} onArm={() => arm(p.id)} />)}
              </ul>
            </>}
            {otherParts.length > 0 && (kitParts.length > 0
              ? <details className="bb-other">
                <summary>Other base parts ({otherParts.length})</summary>
                <ul className="bb-parts">{otherParts.map((p) => <PartCard key={p.id} part={p} armed={armed === p.id} left={allowance[p.id] - used(p.id)} isNew={false} onArm={() => arm(p.id)} />)}</ul>
              </details>
              : <>
                <h3>Parts you can place</h3>
                <ul className="bb-parts">{otherParts.map((p) => <PartCard key={p.id} part={p} armed={armed === p.id} left={allowance[p.id] - used(p.id)} isNew={false} onArm={() => arm(p.id)} />)}</ul>
              </>)}
            {locked.length > 0 && <details className="bb-locked">
              <summary>{locked.length} parts still locked</summary>
              <ul>{locked.map((p) => <li key={p.id}><strong>{p.name}</strong>: {p.source.type === 'maths' ? 'solve a Maths Lab challenge' : p.source.type === 'feature' ? 'build it in the Feature Forge' : p.source.type === 'facility' ? 'complete STEM missions' : p.source.type === 'species' ? 'cultivate a species' : p.source.type === 'crewkit' ? 'win that crew mission' : p.source.type === 'crew' ? 'win a crew mission' : 'complete a STEM mission'}</li>)}</ul>
            </details>}
          </section>
        </aside>

        <div className="bb-stage">
          {coachOpen && (
            <ol className="bb-coach" aria-label="How to build">
              {COACH_STEPS.map((c, i) => <li key={c.id} className={i === step ? 'is-now' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
                <span className="bb-coach-n">{i < step ? <Check size={12} aria-hidden="true" /> : i + 1}</span> {c.text}
              </li>)}
              <li className="bb-coach-end"><button type="button" className="bb-btn cd-small" onClick={closeCoach}>Got it</button></li>
            </ol>
          )}
          <div className="bb-lens" role="radiogroup" aria-label="Engineering lens (L)">
            {LENS_MODES.map((l) => <button key={l.id} type="button" role="radio" aria-checked={lens === l.id} className={`bb-lens-btn${lens === l.id ? ' is-on' : ''}`}
              onClick={() => { setLens(l.id); setMessage(LENS_HINTS[l.id]); }}>
              {l.icon && <span aria-hidden="true">{l.icon}</span>} {l.label}
            </button>)}
            {hasSky && <button type="button" className={`bb-lens-btn${skyView ? ' is-on' : ''}`} aria-pressed={skyView}
              onClick={() => { setSkyView((v) => !v); setMessage(skyView ? 'Back to the build view.' : `Sky view: ${planet?.name}'s host star, sized from its real angle in NASA data.`); }}>
              <Sun size={13} aria-hidden="true" /> Sky view
            </button>}
          </div>
          {lens !== 'normal' && <LensKey lens={lens} />}
          <div className="bb-canvas">
            <Canvas shadows dpr={[1, 2]} camera={{ position: [26, 30, 34], fov: 42 }} frameloop={motion ? 'always' : 'demand'}
              onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; }}>
              <Suspense fallback={null}>
                <Scene calm={calm} kind={planet?.kind} planetId={planetId} profile={planet?.astronomy?.surfaceProfile || null} skyView={skyView} flare={Boolean(spaceWeather?.recentSolarFlare)} items={items} armed={moving ? null : armed} armedRot={armedRot} armedLeft={armed ? allowance[armed] - used(armed) : 0}
                  selectedCell={selectedCell} moving={moving} preview={preview} guide={guide} focusCells={focus?.cells} shadow={shadow} windFrom={stormWind}
                  onPick={pick} motion={motion} marker={challenge?.marker} celebrate={celebrate} storm={storm} replay={replay} onReplayDone={replayDone}
                  powered={powered} lens={lens} layoutVersion={layoutVersion} blueprint={blueprint} ripple={goalState?.done ? ripple : 0}
                  chip={{ onTurnLeft: () => rotateSelected(1), onTurnRight: () => rotateSelected(3), onMove: () => (moving ? setMoving(null) : startMove()), onRemove: removeSelected, moving: Boolean(moving) }} />
              </Suspense>
            </Canvas>
          </div>
          <p className="bb-controls" aria-label="Controls">Drag: look around · Scroll or pinch: zoom · R: turn · M: move · Delete: remove · L: lens · ⌘Z / Ctrl+Z: undo · Esc: put down</p>
          <p className="bb-message" role="status">{message}</p>
          <div className="bb-tools">
            <button type="button" className="bb-btn" onClick={() => { setArmedRot((r) => (r + 1) % 4); }} disabled={!armed}><RotateCw size={14} aria-hidden="true" /> Turn new part ({turnDegrees(armedRot)}°)</button>
            <button type="button" className="bb-btn" disabled={!selectedItem} onClick={() => rotateSelected()}><RotateCw size={14} aria-hidden="true" /> Turn selected{selectedItem ? ` (${turnDegrees(selectedItem.rot)}°)` : ''}</button>
            <button type="button" className={`bb-btn${moving ? ' bb-btn-primary' : ''}`} disabled={!selectedItem && !moving} aria-pressed={Boolean(moving)} onClick={() => (moving ? (setMoving(null), setMessage('Move cancelled.')) : startMove())}><Move size={14} aria-hidden="true" /> {moving ? 'Cancel move' : 'Move selected'}</button>
            <button type="button" className="bb-btn bb-danger" disabled={!selectedItem} onClick={removeSelected}><Trash2 size={14} aria-hidden="true" /> Remove selected</button>
            <button type="button" className="bb-btn" disabled={!history.past.length} onClick={undo} aria-label="Undo"><Undo2 size={14} aria-hidden="true" /> Undo</button>
            <button type="button" className="bb-btn" disabled={!history.future.length} onClick={redo} aria-label="Redo"><Redo2 size={14} aria-hidden="true" /> Redo</button>
            {(armed || moving || preview) && <button type="button" className="bb-btn" onClick={() => { clearHand(); setMessage('Put down.'); }}>Put down (Esc)</button>}
            <button type="button" className={`bb-btn${stormOpen ? ' bb-btn-primary' : ''}`} aria-pressed={stormOpen} onClick={() => { setStormOpen((o) => !o); setReplay(null); }}><CloudLightning size={14} aria-hidden="true" /> {stormOpen ? 'Hide storm test' : 'Storm test'}</button>
            {!coachOpen && <button type="button" className="bb-btn" onClick={() => setCoachOpen(true)} aria-label="How to build"><HelpCircle size={14} aria-hidden="true" /> Help</button>}
          </div>
        </div>

        <aside className="bb-side bb-right" aria-label="Base numbers and plot map">
          {stewardshipNotice && <p role="status">{stewardshipNotice}</p>}
          {living && <LivingBase living={living} dirty={dirty} />}
          {stormOpen && <StormPanel storm={storm} site={stormSite} wind={stormWind} onSite={setStormSite} onWind={setStormWind} replay={replay} onPlay={playStorm} onStop={() => setReplay(null)} />}
          <section className="bb-card">
            <h3>Base numbers</h3>
            <dl className="bb-stats">
              <div><dt>Power made</dt><dd>{analysis.produced} kW</dd></div>
              <div><dt>Power used</dt><dd>{analysis.used} kW</dd></div>
              <div className={analysis.balance < 0 ? 'is-warn' : 'is-ok'}><dt>Balance</dt><dd>{analysis.balance > 0 ? '+' : ''}{analysis.balance} kW</dd></div>
              <div><dt>Battery storage</dt><dd>{analysis.storage} kWh</dd></div>
              <div><dt>Crew beds</dt><dd>{analysis.crew}</dd></div>
              <div className={analysis.crew > analysis.food ? 'is-warn' : ''}><dt>Food for</dt><dd>{analysis.food} crew</dd></div>
              <div><dt>Water</dt><dd>{analysis.litres ? `${analysis.litres} L` : analysis.tanks ? '' : '0 L'}{analysis.tanks && analysis.litres ? ' · ' : ''}{analysis.tanks ? `${analysis.tanks} tank${analysis.tanks === 1 ? '' : 's'}` : ''}</dd></div>
              <div className={analysis.disconnected.length ? 'is-warn' : ''}><dt>Not joined</dt><dd>{analysis.disconnected.length}</dd></div>
              {kitPower && <div className={`bb-stat-wide ${kitPower.made >= kitPower.used && kitPower.used > 0 ? 'is-ok' : 'is-warn'}`}><dt>Mission kit power (what the goal counts)</dt><dd>{kitPower.made} kW made · {kitPower.used} kW used</dd></div>}
            </dl>
            {solarFactor !== 1 && <p className="bb-note">Solar here works at ×{solarFactor} because of this star.</p>}
          </section>
          <section className="bb-card">
            <h3>Plot map</h3>
            <p className="bb-note">Same plots as the 3D view. Tap a plot to preview, tap again to place. Works with the keyboard.</p>
            <div className="bb-map-wrap">
              <span className="bb-map-n" aria-hidden="true">N</span>
              <span className="bb-map-w" aria-hidden="true">W</span>
              <div className="bb-map" role="grid" aria-label="Plot map, 9 by 9. Row 1 is north.">
                {Array.from({ length: GRID_SIZE }, (_, z) => <div role="row" key={z} className="bb-map-row">
                  {Array.from({ length: GRID_SIZE }, (_, x) => {
                    const it = itemAt(x, z), pad = x === PAD_CELL.x && z === PAD_CELL.z;
                    const k = `${x},${z}`;
                    const goal = challenge?.marker && challenge.marker.x === x && challenge.marker.z === z;
                    const badge = it ? partBadge(it.partId) : null;
                    const face = it ? facing(it.rot) : null;
                    const name = `${pad ? 'Landing pad' : it ? `${partById(it.partId)?.name}, facing ${face.word}` : 'Empty'}${goal ? ` (${challenge.marker.label})` : ''}`;
                    const off = analysis.disconnected.some((d) => d.x === x && d.z === z);
                    const state_ = !it && !pad ? (preview && preview[0] === x && preview[1] === z ? ' is-preview' : guideKeys.good.has(k) ? ' is-good' : guideKeys.avoid.has(k) ? ' is-avoid' : '') : '';
                    const hint = guideKeys.good.has(k) ? ', good plot' : guideKeys.avoid.has(k) ? ', better to avoid' : '';
                    return <button key={x} type="button" role="gridcell"
                      className={`bb-cell${pad ? ' is-pad' : ''}${it ? ` is-filled is-${badge.group}` : ''}${goal ? ' is-goal' : ''}${off ? ' is-off' : ''}${focusKeys.has(k) ? ' is-focus' : ''}${moving && moving[0] === x && moving[1] === z ? ' is-moving' : ''}${selectedCell && selectedCell[0] === x && selectedCell[1] === z ? ' is-sel' : ''}${state_}`}
                      aria-label={`Row ${z + 1}, column ${x + 1}: ${name}${off ? ', not joined to the pad' : ''}${hint}`}
                      onClick={() => pick(x, z, 'map')}>
                      {pad ? '★' : it ? <><span className="bb-cell-code">{badge.code}</span><span className="bb-cell-face" aria-hidden="true">{face.arrow}</span></> : goal ? '⚑' : ''}
                    </button>;
                  })}
                </div>)}
              </div>
              <span className="bb-map-e" aria-hidden="true">E</span>
              <span className="bb-map-s" aria-hidden="true">S</span>
            </div>
            <ul className="bb-legend" aria-label="Plot map key">
              <li><span className="bb-sw is-pad" aria-hidden="true">★</span> Landing pad</li>
              {groupsShown.map((g) => <li key={g.id}><span className={`bb-sw is-${g.id}`} aria-hidden="true" /> {g.label}</li>)}
              {guide?.good?.length > 0 && <li><span className="bb-sw is-good" aria-hidden="true" /> Good plot</li>}
              {guide?.avoid?.length > 0 && <li><span className="bb-sw is-avoid" aria-hidden="true" /> Better to avoid</li>}
              {analysis.disconnected.length > 0 && <li><span className="bb-sw is-off" aria-hidden="true" /> Not joined</li>}
              <li><span aria-hidden="true">↑ ← ↓ →</span> Way a part faces</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function StormPanel({ storm, site, wind, onSite, onWind, replay, onPlay, onStop }) {
  const running = Boolean(replay && !replay.done);
  return <section className="bb-card bb-storm" aria-labelledby="bb-storm-h">
    <h3 id="bb-storm-h"><span><CloudLightning size={14} aria-hidden="true" /> Storm test</span>{storm?.score != null && <span className={`bb-count is-${damageBand(100 - storm.score)}`}>{storm.scoreLabel}: {storm.score}</span>}</h3>
    <div className="bb-storm-pick">
      <label>Site <select className="bb-select" value={site} onChange={(e) => onSite(e.target.value)}>
        {BAY_SITES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>
      <label>Wind from <select className="bb-select" value={wind} onChange={(e) => onWind(e.target.value)}>
        {Object.values(WIND_DIRS).map((d) => <option key={d.id} value={d.id}>{d.word[0].toUpperCase() + d.word.slice(1)}</option>)}
      </select></label>
    </div>
    <p className="bb-note">{STORM_SITES[site].blurb}</p>
    {storm && <div className="bb-storm-play">
      <button type="button" className="bb-btn bb-btn-primary" onClick={onPlay} disabled={running}><Play size={14} aria-hidden="true" /> {replay ? 'Play it again' : 'Play the storm in 3D'}</button>
      {replay && <button type="button" className="bb-btn" onClick={onStop}>Back to building</button>}
    </div>}
    {!storm ? <p className="bb-note">Place some parts, then run the storm over them.</p> : running ? <p className="bb-storm-running" role="status">The storm is hitting your base. Watch which parts shake the most…</p> : <>
      <StormResults storm={storm} />
    </>}
  </section>;
}

export { HomePad };
