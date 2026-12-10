import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { CELL, GRID_SIZE, PAD_CELL, cellToWorld, partById } from './buildBay.js';
import { joinedLinks, partBadge } from './buildGuide.js';
import { CellTint } from './buildGuides3d.jsx';
import { POWER_COLORS, coverageLens, padDistances, powerLens, windLens } from './buildVisuals.js';

/**
 * Build Bay overlays that explain the base without words: the three engineering lenses
 * (power flow, wind & hazard, coverage & clearance), the selection ring with its action chip,
 * the mission-complete power-up ripple and the starter blueprint outline.
 * Every animation here runs only when `motion` is true; the static picture says the same thing.
 */

const noRay = () => null;
const BASIC = { transparent: true, depthWrite: false, toneMapped: false };

const stripCache = new Map();
/**
 * A flat square frame made of quads (WebGL lines are 1 px wide on most devices, too thin to read).
 * Dashed frames are cut into 0.5-unit dashes. Cached by size, so every plot shares one geometry.
 */
function frameGeometry(half, width, dashed) {
  const k = `${half}|${width}|${dashed}`;
  if (stripCache.has(k)) return stripCache.get(k);
  const pos = [];
  const quad = (x0, z0, x1, z1) => pos.push(x0, 0, z0, x1, 0, z1, x1, 0, z0, x0, 0, z0, x0, 0, z1, x1, 0, z1);
  const edge = (a, b, along) => {
    const len = b - a;
    const step = dashed ? 0.8 : len;
    const dash = dashed ? 0.5 : len;
    for (let t = a; t < b - 0.01; t += step) {
      const e = Math.min(b, t + dash);
      if (along === 'x+') quad(t, -half, e, -half + width);
      else if (along === 'x-') quad(t, half - width, e, half);
      else if (along === 'z+') quad(-half, t, -half + width, e);
      else quad(half - width, t, half, e);
    }
  };
  edge(-half, half, 'x+'); edge(-half, half, 'x-'); edge(-half, half, 'z+'); edge(-half, half, 'z-');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  stripCache.set(k, g);
  return g;
}

/** A square frame around a plot (or a block of plots) on the ground. */
function SquareOutline({ x, z, half = CELL / 2 - 0.1, color, y = 0.13, dashed = false, opacity = 0.95, width = 0.22 }) {
  const [wx, wz] = cellToWorld(x, z);
  return <mesh position={[wx, y, wz]} geometry={frameGeometry(half, width, dashed)} userData={{ noShadow: true }} raycast={noRay}>
    <meshBasicMaterial color={color} {...BASIC} opacity={opacity} side={THREE.DoubleSide} />
  </mesh>;
}

/** A soft coloured disc under a part (lens halos, ripple glow). */
function Halo({ x, z, color, radius = CELL * 0.42, opacity = 0.5, y = 0.07 }) {
  const [wx, wz] = cellToWorld(x, z);
  return <mesh position={[wx, y, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}>
    <circleGeometry args={[radius, 32]} /><meshBasicMaterial color={color} {...BASIC} opacity={opacity} />
  </mesh>;
}

/* ---------- ⚡ Power flow ---------- */

/**
 * Power lens: gold rings under generators, cyan under batteries, blue under consumers, amber under
 * anything not joined or short of power; gold conduits run out from the pad along joined parts,
 * with pulses flowing outwards (or fixed arrows under Calm visuals).
 */
export function PowerLens({ items, powered = true, motion = false }) {
  const parts = useMemo(() => powerLens(items, { powered }), [items, powered]);
  const links = useMemo(() => joinedLinks(items), [items]);
  const pulses = useRef();
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const segs = useMemo(() => links.map(([[ax, az], [bx, bz]]) => {
    const [wa, za] = cellToWorld(ax, az); const [wb, zb] = cellToWorld(bx, bz);
    return [new THREE.Vector3(wa, 0.32, za), new THREE.Vector3(wb, 0.32, zb)];
  }), [links]);
  useFrame(({ clock }) => {
    const m = pulses.current;
    if (!m || !segs.length) return;
    const t = clock.elapsedTime;
    segs.forEach(([a, b], i) => {
      const f = motion ? (t * 0.9 + i * 0.37) % 1 : 0.5;
      tmp.position.lerpVectors(a, b, f);
      tmp.scale.setScalar(motion ? 0.7 + Math.sin(f * Math.PI) * 0.5 : 1);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <group>
    {parts.map((p) => <group key={`${p.x},${p.z}`}>
      <Halo x={p.x} z={p.z} color={p.color} opacity={p.role === 'none' ? 0.12 : 0.42} />
      {p.role !== 'none' && <SquareOutline x={p.x} z={p.z} color={p.color} />}
    </group>)}
    {segs.map(([a, b], i) => {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const horizontal = Math.abs(a.x - b.x) > 0.1;
      return <mesh key={i} position={mid.toArray()} userData={{ noShadow: true }} raycast={noRay}>
        <boxGeometry args={horizontal ? [CELL, 0.08, 0.22] : [0.22, 0.08, CELL]} />
        <meshBasicMaterial color={POWER_COLORS.source} {...BASIC} opacity={0.75} />
      </mesh>;
    })}
    {segs.length > 0 && <instancedMesh ref={pulses} args={[null, null, segs.length]} userData={{ noShadow: true }} raycast={noRay}>
      {motion ? <sphereGeometry args={[0.24, 10, 8]} /> : <coneGeometry args={[0.3, 0.6, 3]} />}
      <meshBasicMaterial color="#fef08a" toneMapped={false} />
    </instancedMesh>}
  </group>;
}

/* ---------- 💨 Wind & hazard ---------- */

/** A wind ribbon that rises over a storm frame and drops behind it, into the calm pocket. */
function Ribbon({ points, color = '#7dd3fc', radius = 0.12, flowRef = null }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, radius, 6, false), [points, radius]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} userData={{ noShadow: true }} raycast={noRay}>
    <meshBasicMaterial ref={flowRef} color={color} {...BASIC} opacity={0.6} />
  </mesh>;
}

export function WindLens({ items, windFrom = 'N', motion = false }) {
  const lens = useMemo(() => windLens(items, windFrom), [items, windFrom]);
  const [sx, sz] = lens.wind.step; // points upwind
  const half = (GRID_SIZE * CELL) / 2;
  const across = new THREE.Vector3(-sz, 0, sx); // sideways to the wind
  const down = new THREE.Vector3(-sx, 0, -sz); // the way the wind blows
  // Straight ribbons sweeping across the whole bay.
  const lanes = useMemo(() => [-2.5, -1, 0.5, 2].map((k) => {
    const o = across.clone().multiplyScalar(k * CELL * 1.4);
    return [o.clone().addScaledVector(down, -half - 4).setY(1.2), o.clone().setY(1.6), o.clone().addScaledVector(down, half + 4).setY(1.2)];
  }), [windFrom]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ribbons that bend over each frame standing across the wind.
  const over = useMemo(() => lens.frames.filter((f) => f.across).map((f) => {
    const [fx, fz] = cellToWorld(f.x, f.z);
    const c = new THREE.Vector3(fx, 0, fz);
    return [-1, 1].map((k) => {
      const o = c.clone().addScaledVector(across, k * 1.0);
      return [o.clone().addScaledVector(down, -CELL * 1.6).setY(1.0), o.clone().addScaledVector(down, -0.8).setY(2.3), o.clone().setY(3.6), o.clone().addScaledVector(down, CELL * 1.3).setY(3.3), o.clone().addScaledVector(down, CELL * 3).setY(1.2)];
    });
  }).flat(), [lens.frames, windFrom]); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useRef([]);
  useFrame(({ clock }) => {
    if (!motion) return;
    mats.current.forEach((m, i) => { if (m) m.opacity = 0.32 + 0.22 * Math.sin(clock.elapsedTime * 2.4 - i * 0.7); });
  });
  const arrowYaw = Math.atan2(down.x, down.z);
  return <group>
    <CellTint cells={lens.shadow} color="#3b82f6" opacity={0.55} lift={0.06} />
    {lens.exposed.map((e) => <SquareOutline key={`${e.x},${e.z}`} x={e.x} z={e.z} color="#f59e0b" opacity={e.tall ? 1 : 0.7} />)}
    {lens.exposed.filter((e) => e.tall).map((e) => <SquareOutline key={`t${e.x},${e.z}`} x={e.x} z={e.z} half={CELL / 2 - 0.3} color="#f59e0b" />)}
    {lanes.map((pts, i) => <Ribbon key={`l${i}`} points={pts} radius={0.08} color="#bae6fd" flowRef={(m) => { mats.current[i] = m; }} />)}
    {over.map((pts, i) => <Ribbon key={`o${i}`} points={pts} radius={0.18} color="#0ea5e9" flowRef={(m) => { mats.current[lanes.length + i] = m; }} />)}
    {/* wind direction arrows across the pad */}
    {[-1, 0, 1].map((k) => {
      const p = across.clone().multiplyScalar(k * CELL * 2.6).addScaledVector(down, -half + 2.5);
      return <group key={k} position={[p.x, 0.12, p.z]} rotation={[0, arrowYaw, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.6]} userData={{ noShadow: true }} raycast={noRay}><planeGeometry args={[0.5, 2.2]} /><meshBasicMaterial color="#e0f2fe" {...BASIC} opacity={0.85} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0, 0.8]} userData={{ noShadow: true }} raycast={noRay}><circleGeometry args={[0.9, 3]} /><meshBasicMaterial color="#e0f2fe" {...BASIC} opacity={0.85} /></mesh>
      </group>;
    })}
  </group>;
}

/* ---------- 🛡️ Coverage & clearance ---------- */

export function CoverageLens({ items }) {
  const zones = useMemo(() => coverageLens(items), [items]);
  return <group>
    {zones.map((zn) => {
      const [wx, wz] = cellToWorld(zn.x, zn.z);
      const col = zn.ok ? '#22d3ee' : '#f59e0b';
      if (zn.kind === 'cone') {
        return <group key={`c${zn.x},${zn.z}`}>
          <mesh position={[wx, 3.2, wz]} userData={{ noShadow: true }} raycast={noRay}><cylinderGeometry args={[2.4, 0.3, 4.4, 28, 1, true]} /><meshBasicMaterial color={col} {...BASIC} opacity={0.22} side={THREE.DoubleSide} /></mesh>
          <mesh position={[wx, 5.4, wz]} rotation={[Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}><torusGeometry args={[2.4, 0.05, 6, 40]} /><meshBasicMaterial color={col} {...BASIC} opacity={0.8} /></mesh>
          {zn.blockers.map(([bx, bz]) => <SquareOutline key={`${bx},${bz}`} x={bx} z={bz} color="#f59e0b" />)}
        </group>;
      }
      if (zn.kind === 'square') {
        return <group key={`s${zn.x},${zn.z}`}>
          <SquareOutline x={zn.x} z={zn.z} half={(zn.radius + 0.5) * CELL - 0.15} color={col} dashed />
          <mesh position={[wx, 0.06, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}><planeGeometry args={[(zn.radius * 2 + 1) * CELL - 0.3, (zn.radius * 2 + 1) * CELL - 0.3]} /><meshBasicMaterial color={col} {...BASIC} opacity={0.08} /></mesh>
        </group>;
      }
      const r = (zn.radius + 0.5) * CELL;
      return <group key={`r${zn.x},${zn.z}`}>
        <mesh position={[wx, 0.07, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}><ringGeometry args={[r - 0.18, r, 64]} /><meshBasicMaterial color={zn.partId === 'lightning-rod' ? '#facc15' : '#f472b6'} {...BASIC} opacity={0.85} /></mesh>
        <mesh position={[wx, 0, wz]} userData={{ noShadow: true }} raycast={noRay}><sphereGeometry args={[r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color={zn.partId === 'lightning-rod' ? '#facc15' : '#f472b6'} {...BASIC} opacity={0.07} side={THREE.DoubleSide} /></mesh>
      </group>;
    })}
  </group>;
}

/* ---------- selection ring + action chip ---------- */

/**
 * The selected part: a glowing ring on the ground, an arrow showing the way it faces, and a small
 * floating chip with ↺ ↻ Move Remove so the learner does not have to hunt for the toolbar.
 */
export function SelectionRing({ item, onTurnLeft, onTurnRight, onMove, onRemove, moving = false, motion = false }) {
  const ring = useRef();
  useFrame(({ clock }) => { if (motion && ring.current) ring.current.material.opacity = 0.65 + Math.sin(clock.elapsedTime * 3) * 0.25; });
  if (!item) return null;
  const [wx, wz] = cellToWorld(item.x, item.z);
  const name = partById(item.partId)?.name || 'Part';
  const stop = (fn) => (e) => { e.stopPropagation(); fn?.(); };
  return <group position={[wx, 0, wz]}>
    <mesh ref={ring} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}>
      <ringGeometry args={[CELL * 0.47, CELL * 0.53, 48]} /><meshBasicMaterial color="#a3e635" {...BASIC} opacity={0.85} />
    </mesh>
    {/* front arrow: the part's +z face, turned with it */}
    <group rotation={[0, (item.rot || 0) * (Math.PI / 2), 0]}>
      <mesh position={[0, 0.11, CELL * 0.58]} rotation={[-Math.PI / 2, 0, Math.PI]} userData={{ noShadow: true }} raycast={noRay}><circleGeometry args={[0.42, 3]} /><meshBasicMaterial color="#a3e635" {...BASIC} opacity={0.95} /></mesh>
    </group>
    <Html position={[0, 5.2, 0]} center zIndexRange={[30, 10]}>
      <div className="bb-chip" role="toolbar" aria-label={`${name} actions`} onPointerDown={(e) => e.stopPropagation()}>
        <span className="bb-chip-name">{name}</span>
        <button type="button" onClick={stop(onTurnLeft)} aria-label="Turn anticlockwise" title="Turn anticlockwise">↺</button>
        <button type="button" onClick={stop(onTurnRight)} aria-label="Turn clockwise" title="Turn clockwise">↻</button>
        <button type="button" onClick={stop(onMove)} aria-pressed={moving}>{moving ? 'Cancel' : 'Move'}</button>
        <button type="button" className="is-danger" onClick={stop(onRemove)}>Remove</button>
      </div>
    </Html>
  </group>;
}

/* ---------- mission-complete power-up ripple ---------- */

export const RIPPLE_SECONDS = 1.5;

/**
 * When every mission goal is met, a ring of light runs out from the landing pad and each joined
 * part lights up as it passes, in order along the corridors. Under Calm visuals the joined parts
 * simply glow, with no movement.
 */
export function PowerRipple({ items, run, motion = false }) {
  const dist = useMemo(() => padDistances(items), [items]);
  const maxD = Math.max(1, ...dist.values());
  const cells = useMemo(() => [...dist.entries()].map(([k, d]) => { const [x, z] = k.split(',').map(Number); return { x, z, d }; }), [dist]);
  const clock = useRef(motion ? 0 : RIPPLE_SECONDS);
  const ring = useRef();
  const halos = useRef([]);
  useEffect(() => { clock.current = motion ? 0 : RIPPLE_SECONDS; }, [run, motion]);
  useFrame((_, dt) => {
    if (!motion || clock.current >= RIPPLE_SECONDS + 0.6) return;
    clock.current += Math.min(dt, 0.1);
    const f = Math.min(1, clock.current / RIPPLE_SECONDS);
    if (ring.current) {
      ring.current.scale.setScalar(0.2 + f * (maxD + 1));
      ring.current.material.opacity = 0.9 * (1 - f);
    }
    halos.current.forEach((m, i) => {
      if (!m) return;
      const lit = f * maxD - cells[i].d;
      m.opacity = lit < 0 ? 0 : Math.max(0.35, 0.9 - lit * 0.25) * (clock.current > RIPPLE_SECONDS ? Math.max(0, 1 - (clock.current - RIPPLE_SECONDS) / 0.6) + 0.35 : 1);
    });
  });
  if (!run) return null;
  const [px, pz] = cellToWorld(PAD_CELL.x, PAD_CELL.z);
  return <group>
    {motion && <mesh ref={ring} position={[px, 0.14, pz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}>
      <ringGeometry args={[CELL * 0.9, CELL, 64]} /><meshBasicMaterial color="#bef264" {...BASIC} opacity={0} />
    </mesh>}
    {cells.map((c, i) => {
      const [wx, wz] = cellToWorld(c.x, c.z);
      return <mesh key={`${c.x},${c.z}`} position={[wx, 0.11, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={noRay}>
        <planeGeometry args={[CELL * 0.86, CELL * 0.86]} />
        <meshBasicMaterial ref={(m) => { halos.current[i] = m; }} color="#a3e635" {...BASIC} opacity={motion ? 0 : 0.4} />
      </mesh>;
    })}
  </group>;
}

/* ---------- starter blueprint ---------- */

/** Faint dotted cyan outlines of one valid starter arrangement, with each part's short code. */
export function BlueprintOutline({ cells }) {
  if (!cells?.length) return null;
  return <group>
    {cells.map((b) => {
      const [wx, wz] = cellToWorld(b.x, b.z);
      return <group key={`${b.x},${b.z}`}>
        <SquareOutline x={b.x} z={b.z} color="#67e8f9" dashed y={0.12} half={CELL / 2 - 0.35} />
        <Halo x={b.x} z={b.z} color="#22d3ee" opacity={0.1} radius={CELL * 0.36} />
        <Html position={[wx, 0.6, wz]} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
          <span className="bb-blueprint-tag" aria-hidden="true">{partBadge(b.partId).code}</span>
        </Html>
      </group>;
    })}
  </group>;
}
