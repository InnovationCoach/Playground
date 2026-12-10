import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CELL, GRID_SIZE, PAD_CELL, cellToWorld } from './buildBay.js';
import { HomePad, PartModel } from './buildParts3d.jsx';
import { WIND_DIRS, damageBand, frameAcross } from './stormModel.js';
import { layoutStatus } from './buildVisuals.js';
import {
  REPLAY_SECONDS, crestAt, downwind, floodLevel, puddleFill, pulseArrival, waterHeight, leanRotation, lightning, partTilt, replayPlan, ringShown, stormIntensity
} from './stormReplay.js';

const BAND_COLOR = { low: '#22c55e', mid: '#f59e0b', high: '#ef4444' };
const HALF = (GRID_SIZE * CELL) / 2;

/** Coloured ring under a part: green light, amber some, red heavy damage. */
export function DamageRing({ x, z, damage, ringRef, y = 0 }) {
  const [wx, wz] = cellToWorld(x, z);
  return <mesh ref={ringRef} position={[wx, y + 0.05, wz]} rotation={[-Math.PI / 2, 0, 0]}>
    <ringGeometry args={[CELL * 0.36, CELL * 0.47, 40]} />
    <meshBasicMaterial color={BAND_COLOR[damageBand(damage)]} transparent opacity={0.9} toneMapped={false} />
  </mesh>;
}

/** Arrow on the ground at the upwind edge, pointing the way the wind blows. */
export function WindArrow({ windFrom }) {
  const half = HALF + 2.2;
  const [sx, sz] = WIND_DIRS[windFrom].step;
  const angle = Math.atan2(-sx, -sz);
  return <group position={[sx * half, 0.08, sz * half]} rotation={[0, angle, 0]}>
    <mesh position={[0, 0.3, -1.2]}><boxGeometry args={[1.1, 0.3, 4]} /><meshBasicMaterial color="#7dd3fc" toneMapped={false} /></mesh>
    <mesh position={[0, 0.3, 1.8]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[1.8, 2.2, 24]} /><meshBasicMaterial color="#7dd3fc" toneMapped={false} /></mesh>
  </group>;
}

/** Deterministic pseudo-random numbers so the replay looks the same every time. */
function seeded(n, seed) {
  let s = seed;
  return Array.from({ length: n }, () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; });
}

const tmp = new THREE.Object3D();
const SPAN = HALF * 2 + 8;
const wrap = (v) => ((((v + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;

/** Wind streaks blowing downwind; speed and opacity follow the storm. */
/** Calm visuals keep a quarter of the particles. */
const CALM_SHARE = 0.25;

function WindStreaks({ clock, windFrom, gust, calm = false }) {
  const COUNT = calm ? Math.round(90 * CALM_SHARE) : 90;
  const ref = useRef();
  const matRef = useRef();
  const seeds = useMemo(() => ({ a: seeded(COUNT, 11), b: seeded(COUNT, 29), c: seeded(COUNT, 47) }), []);
  const [dx, dz] = downwind(windFrom);
  const yaw = Math.atan2(dx, dz);
  useFrame(() => {
    const t = clock.current.t;
    const k = stormIntensity(t);
    const travel = t * (gust / 6);
    for (let i = 0; i < COUNT; i += 1) {
      const along = wrap(seeds.a[i] * SPAN + travel * (0.7 + 0.6 * seeds.c[i]));
      const across = (seeds.b[i] - 0.5) * SPAN;
      tmp.position.set(dx * along + dz * across, 0.8 + seeds.c[i] * 6, dz * along - dx * across);
      tmp.rotation.set(0, yaw, 0);
      tmp.scale.set(1, 1, 0.6 + k * 1.6);
      tmp.updateMatrix();
      ref.current.setMatrixAt(i, tmp.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    matRef.current.opacity = 0.55 * k;
  });
  return <instancedMesh ref={ref} args={[null, null, COUNT]} frustumCulled={false}>
    <boxGeometry args={[0.07, 0.07, 2.4]} />
    <meshBasicMaterial ref={matRef} color="#e0f2fe" transparent opacity={0} depthWrite={false} toneMapped={false} />
  </instancedMesh>;
}

/** Slanted rain; heavier at the quarry. */
function Rain({ clock, windFrom, heavy, calm = false, kind = 'rain' }) {
  const COUNT = calm ? Math.round(260 * CALM_SHARE) : 260;
  const ref = useRef();
  const matRef = useRef();
  const seeds = useMemo(() => ({ x: seeded(COUNT, 5), z: seeded(COUNT, 17), y: seeded(COUNT, 31) }), []);
  const [dx, dz] = downwind(windFrom);
  useFrame(() => {
    const t = clock.current.t;
    const k = stormIntensity(t);
    const shown = Math.round(COUNT * (heavy ? 1 : 0.45) * k);
    ref.current.count = shown;
    const slant = 0.35 * k;
    for (let i = 0; i < shown; i += 1) {
      const fall = (seeds.y[i] * 18 - t * (kind === 'snow' ? 7 : kind === 'hail' ? 30 : 26)) % 18;
      const y = fall < 0 ? fall + 18 : fall;
      const drift = (18 - y) * slant;
      tmp.position.set(wrap((seeds.x[i] - 0.5) * SPAN + dx * drift), y, wrap((seeds.z[i] - 0.5) * SPAN + dz * drift));
      tmp.rotation.set(slant * dz, 0, -slant * dx);
      if (kind === 'rain') tmp.scale.set(1, 1, 1); else tmp.scale.set(kind === 'hail' ? 2.4 : 2, kind === 'hail' ? 0.22 : 0.12, kind === 'hail' ? 2.4 : 2);
      tmp.updateMatrix();
      ref.current.setMatrixAt(i, tmp.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    matRef.current.opacity = (kind === 'rain' ? 0.6 : 0.85) * Math.min(1, k * 1.5);
  });
  return <instancedMesh ref={ref} args={[null, null, COUNT]} frustumCulled={false}>
    <boxGeometry args={[0.05, 0.9, 0.05]} />
    <meshBasicMaterial ref={matRef} color={kind === 'rain' ? '#bae6fd' : '#f8fafc'} transparent opacity={0} depthWrite={false} toneMapped={false} />
  </instancedMesh>;
}

/** Flood water rising over the cells the model flooded (quarry corner, sea surge or low ground). */
function Flood({ clock, cells, groundY }) {
  const ref = useRef();
  useFrame(() => {
    const k = floodLevel(clock.current.t);
    ref.current.children.forEach((m, i) => {
      const h = 0.05 + 1.2 * cells[i].level * k;
      m.scale.y = h;
      m.position.y = groundY(cells[i].x, cells[i].z) + h / 2;
    });
  });
  return <group ref={ref}>
    {cells.map((c) => { const [wx, wz] = cellToWorld(c.x, c.z); return <mesh key={`${c.x},${c.z}`} position={[wx, 0, wz]}>
      <boxGeometry args={[CELL, 1, CELL]} />
      <meshStandardMaterial color="#38bdf8" transparent opacity={0.45} roughness={0.15} metalness={0.1} depthWrite={false} />
    </mesh>; })}
  </group>;
}

const SIZE = GRID_SIZE * CELL;
const SEG = 64;
const DEEP = new THREE.Color('#0d4a66');
const SHALLOW = new THREE.Color('#3d9fbf');
const FOAM = new THREE.Color('#eef8fc');

/** Model depth (0 to 1) at a point, blended between cell centres. */
function sampleDepth(grid, x, z) {
  const fx = Math.max(0, Math.min(GRID_SIZE - 1, x / CELL + PAD_CELL.x));
  const fz = Math.max(0, Math.min(GRID_SIZE - 1, z / CELL + PAD_CELL.z));
  const x0 = Math.floor(fx), z0 = Math.floor(fz), x1 = Math.min(GRID_SIZE - 1, x0 + 1), z1 = Math.min(GRID_SIZE - 1, z0 + 1);
  const tx = fx - x0, tz = fz - z0;
  const a = grid[z0][x0] * (1 - tx) + grid[z0][x1] * tx;
  const b = grid[z1][x0] * (1 - tx) + grid[z1][x1] * tx;
  return a * (1 - tz) + b * tz;
}

/**
 * Sea surge over the platform: one water surface whose depth comes from the model, so
 * walls and parts the learner built keep areas dry. Waves roll in from the windward edge
 * in pulses with white foam on the crests; ripples move with the wind.
 */
function SeaSurge({ clock, depth, windFrom, groundY }) {
  const ref = useRef();
  const [dx, dz] = downwind(windFrom);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); // RGBA: shallow edges see-through
    return g;
  }, []);
  const info = useMemo(() => {
    const pos = geo.attributes.position;
    return Array.from({ length: pos.count }, (_, i) => {
      const x = pos.getX(i), z = pos.getZ(i);
      const cx = Math.round(Math.max(0, Math.min(GRID_SIZE - 1, x / CELL + PAD_CELL.x)));
      const cz = Math.round(Math.max(0, Math.min(GRID_SIZE - 1, z / CELL + PAD_CELL.z)));
      return { x, z, d: sampleDepth(depth, x, z), along: x * dx + z * dz + SIZE / 2, gy: groundY(cx, cz) };
    });
  }, [geo, depth, dx, dz, groundY]);
  useEffect(() => () => geo.dispose(), [geo]);
  const col = new THREE.Color();

  useFrame(() => {
    const t = clock.current.t;
    const k = stormIntensity(t);
    const pos = geo.attributes.position, color = geo.attributes.color;
    for (let i = 0; i < info.length; i += 1) {
      const v = info[i];
      // Soft shoreline: water thins out where the model says the deck stays dry.
      const wet = Math.max(0, Math.min(1, (v.d - 0.06) / 0.12));
      const h = wet * waterHeight(v.d, v.along, t);
      const swell = h > 0.01 ? (0.16 * Math.sin(v.along * 0.7 - t * 3.2) + 0.08 * Math.sin(v.along * 1.9 + v.x * 0.6 - t * 5.1)) * Math.min(1, h * 1.5) * k : 0;
      pos.setY(i, v.gy + h + swell - 0.08);
      // Foam on the breaking part of a crest and along the waterline; tops of swells catch the light.
      const crest = crestAt(v.along, t) * (0.3 + v.d) * wet;
      const foam = Math.max(0, Math.min(1, (crest - 0.3) * 1.6)) + (h > 0.03 && h < 0.12 ? 0.35 : 0);
      col.copy(SHALLOW).lerp(DEEP, Math.min(1, h / 1.2)).lerp(FOAM, Math.min(1, foam + Math.max(0, swell) * 0.8));
      const alpha = h < 0.01 ? 0 : 0.3 + 0.62 * Math.min(1, h / 0.6) + foam * 0.2;
      color.setXYZW(i, col.r, col.g, col.b, Math.min(0.95, alpha));
    }
    pos.needsUpdate = true;
    color.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return <mesh ref={ref} geometry={geo} renderOrder={2}>
    <meshStandardMaterial vertexColors transparent roughness={0.06} metalness={0.1} depthWrite={false} />
  </mesh>;
}

const PUDDLE_DEEP = new THREE.Color('#1c2a33');
const PUDDLE_SHALLOW = new THREE.Color('#5d6d75');
const PUDDLE_SHINE = new THREE.Color('#d3e1e7');
/** Puddle depth is shown about 8 times deeper than the model's centimetres so it can be seen. */
const PUDDLE_SCALE = 8;

/**
 * Rain runoff on the lava plain: water follows the real ground, fills the dips into flat
 * dark puddles and dams up behind storm frames, exactly where the model put it. Streaks
 * move the way the water flows and raindrops dimple the surface.
 */
function RainPuddles({ clock, runoff, groundY, groundAtLocal }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
    return g;
  }, []);
  const info = useMemo(() => {
    const pos = geo.attributes.position;
    return Array.from({ length: pos.count }, (_, i) => {
      const x = pos.getX(i), z = pos.getZ(i);
      const cx = Math.round(Math.max(0, Math.min(GRID_SIZE - 1, x / CELL + PAD_CELL.x)));
      const cz = Math.round(Math.max(0, Math.min(GRID_SIZE - 1, z / CELL + PAD_CELL.z)));
      const [fx, fz] = runoff.flow[cz][cx];
      return { x, z, d: sampleDepth(runoff.depth, x, z), fx, fz, gy: groundAtLocal ? groundAtLocal(x, z) : groundY(cx, cz) };
    });
  }, [geo, runoff, groundY, groundAtLocal]);
  useEffect(() => () => geo.dispose(), [geo]);
  const col = new THREE.Color();

  useFrame(() => {
    const t = clock.current.t;
    const fill = puddleFill(t), k = stormIntensity(t);
    const pos = geo.attributes.position, color = geo.attributes.color;
    for (let i = 0; i < info.length; i += 1) {
      const v = info[i];
      const depth = v.d * fill;
      const wet = Math.max(0, Math.min(1, (depth - 0.004) / 0.01));
      const moving = v.fx || v.fz ? 1 : 0;
      const streak = moving ? 0.5 + 0.5 * Math.sin((v.x * v.fx + v.z * v.fz) * 1.6 - t * 4) : 0;
      const drops = 0.02 * Math.sin(v.x * 7.1 + t * 17) * Math.sin(v.z * 6.3 - t * 13) * k;
      const h = depth * PUDDLE_SCALE * wet;
      pos.setY(i, wet > 0 ? v.gy + h + drops - 0.03 : v.gy - 0.2);
      const shine = moving ? streak * 0.35 * Math.max(0, 1 - depth / 0.05) : 0;
      col.copy(PUDDLE_SHALLOW).lerp(PUDDLE_DEEP, Math.min(1, depth / 0.05)).lerp(PUDDLE_SHINE, shine);
      color.setXYZW(i, col.r, col.g, col.b, wet * Math.min(0.92, 0.35 + depth * 11 + shine * 0.3));
    }
    pos.needsUpdate = true;
    color.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return <mesh geometry={geo} renderOrder={2}>
    <meshStandardMaterial vertexColors transparent roughness={0.05} metalness={0.2} depthWrite={false} />
  </mesh>;
}

/**
 * Spray where waves hit: along the windward edge and higher where a storm frame across
 * the wind stands in their way.
 */
function SurgeSpray({ clock, depth, items, windFrom, groundY, calm = false }) {
  const COUNT = calm ? Math.round(160 * CALM_SHARE) : 160;
  const ref = useRef();
  const [dx, dz] = downwind(windFrom);
  const sources = useMemo(() => {
    const out = [];
    const edge = WIND_DIRS[windFrom].step; // points upwind
    for (let l = 0; l < GRID_SIZE; l += 1) {
      const x = edge[0] !== 0 ? (edge[0] > 0 ? GRID_SIZE - 1 : 0) : l;
      const z = edge[1] !== 0 ? (edge[1] > 0 ? GRID_SIZE - 1 : 0) : l;
      out.push({ x, z, power: 0.8 });
    }
    for (const it of items) {
      if (it.partId === 'storm-frame' && frameAcross(it.rot, windFrom)) out.push({ x: it.x, z: it.z, power: 1.7 * Math.max(0.2, depth[it.z][it.x]) });
    }
    return out.map((src) => {
      const [wx, wz] = cellToWorld(src.x, src.z);
      return { ...src, wx, wz, along: wx * dx + wz * dz + SIZE / 2 - CELL / 2, gy: groundY(src.x, src.z) };
    });
  }, [items, depth, windFrom, dx, dz, groundY]);
  const seeds = useMemo(() => ({ a: seeded(COUNT, 61), b: seeded(COUNT, 83), c: seeded(COUNT, 97) }), []);

  useFrame(() => {
    const t = clock.current.t;
    for (let i = 0; i < COUNT; i += 1) {
      const src = sources[i % sources.length];
      const at = pulseArrival(src.along, t - seeds.c[i] * 0.25);
      const tau = at == null ? -1 : t - at - seeds.c[i] * 0.25;
      if (tau < 0 || tau > 1.1) { tmp.scale.setScalar(0); }
      else {
        const v = (4 + 6 * seeds.a[i]) * src.power * stormIntensity(t);
        const side = (seeds.b[i] - 0.5) * CELL;
        const drift = (1.5 + 3 * seeds.a[i]) * tau;
        tmp.position.set(src.wx + dz * side + dx * drift, src.gy + 0.3 + v * tau - 7 * tau * tau, src.wz - dx * side + dz * drift);
        tmp.scale.setScalar(Math.max(0, (0.22 + 0.2 * seeds.b[i]) * (1 - tau / 1.1)));
      }
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      ref.current.setMatrixAt(i, tmp.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[null, null, COUNT]} frustumCulled={false}>
    <icosahedronGeometry args={[0.5, 0]} />
    <meshStandardMaterial color="#f4fbff" transparent opacity={0.85} roughness={0.4} depthWrite={false} />
  </instancedMesh>;
}

/** Brief lightning light above the base (ridge only). */
function Lightning({ clock, site }) {
  const ref = useRef();
  useFrame(() => { ref.current.intensity = 6 * lightning(clock.current.t, site); });
  return <pointLight ref={ref} position={[-10, 30, -14]} distance={120} decay={0} color="#e0e7ff" intensity={0} />;
}

/** One part that sways and leans downwind during the replay. */
function SwayingPart({ item, entry, clock, windFrom, y = 0, damp = 1, status = null, wind = 1, motion = false }) {
  const ref = useRef();
  const [wx, wz] = cellToWorld(item.x, item.z);
  useFrame(() => {
    const [rx, rz] = leanRotation(entry ? partTilt(entry, clock.current.t) * damp : 0, windFrom);
    ref.current.rotation.set(rx, 0, rz);
  });
  return <group ref={ref} position={[wx, y, wz]}>
    <group rotation={[0, (item.rot || 0) * (Math.PI / 2), 0]}><PartModel partId={item.partId} status={status} rot={item.rot || 0} windFrom={windFrom} wind={wind} motion={motion && damp >= 1} /></group>
  </group>;
}

/** Ring that appears once the gust front has passed its part. */
function TimedRing({ entry, clock, y = 0 }) {
  const ref = useRef();
  useFrame(() => { ref.current.visible = ringShown(entry, clock.current.t); });
  return <DamageRing x={entry.x} z={entry.z} y={y} damage={entry.damage} ringRef={ref} />;
}

/**
 * Storm replay: acts out a storm result in 3D. Parts sway and lean downwind by how much
 * damage the model gave them, wind streaks and rain follow the storm strength, the quarry
 * floods, and damage rings appear as the gust front passes. With motion off it jumps to
 * the end so learners still see the outcome.
 */
const FLAT = () => 0;

/**
 * `groundY(x, z)` gives the ground height of a cell in this group's units, so the replay
 * can stand on uneven planet ground; the Build Bay leaves it flat. `showPad` is off on
 * planets that draw their own pad.
 */
/** Step C hazards: falling snow in a blizzard, hail in a frost night, rain otherwise. */
const PRECIP = { blizzard: 'snow', frost: 'hail', supercell: 'rain' };

/** `calm` (Calm visuals or reduced motion): no lightning flash, a quarter of the particles, gentler sway. */
export function StormReplay({ storm, items, motion = true, calm = false, runId, onDone, groundY = FLAT, groundAtLocal = null, showPad = true }) {
  const clock = useRef({ t: motion ? 0 : REPLAY_SECONDS, done: false });
  const plan = useMemo(() => replayPlan(storm), [storm]);
  const byKey = useMemo(() => new Map(plan.map((e) => [e.key, e])), [plan]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const layout = useMemo(() => layoutStatus(items), [items]);

  useEffect(() => {
    clock.current = { t: motion ? 0 : REPLAY_SECONDS, done: false };
    if (!motion) { clock.current.done = true; doneRef.current?.(); }
  }, [runId, motion]);

  useFrame((_, delta) => {
    const c = clock.current;
    if (c.t < REPLAY_SECONDS) c.t = Math.min(REPLAY_SECONDS, c.t + Math.min(delta, 1));
    else if (!c.done) { c.done = true; doneRef.current?.(); }
  });

  const [px, pz] = cellToWorld(PAD_CELL.x, PAD_CELL.z);
  return <group>
    {showPad && <group position={[px, groundY(PAD_CELL.x, PAD_CELL.z), pz]}><HomePad /></group>}
    {items.map((it) => <SwayingPart key={`${it.x},${it.z}`} item={it} entry={byKey.get(`${it.x},${it.z}`)} clock={clock} windFrom={storm.windFrom} y={groundY(it.x, it.z)} damp={calm ? 0.4 : 1} status={layout.statusAt(it)} wind={(storm.gust || 60) / 60} motion={motion} />)}
    {plan.map((e) => <TimedRing key={e.key} entry={e} clock={clock} y={groundY(e.x, e.z)} />)}
    <WindArrow windFrom={storm.windFrom} />
    {motion && <WindStreaks key={calm ? 'wind-calm' : 'wind-full'} clock={clock} windFrom={storm.windFrom} gust={storm.gust} calm={calm} />}
    {motion && <Rain key={`${PRECIP[storm.hazardMode] || 'rain'}-${calm ? 'calm' : 'full'}`} clock={clock} windFrom={storm.windFrom} heavy={storm.site !== 'ridge'} calm={calm} kind={PRECIP[storm.hazardMode] || 'rain'} />}
    {storm.surge ? <SeaSurge clock={clock} depth={storm.surge} windFrom={storm.windFrom} groundY={groundY} />
      : storm.runoff ? <RainPuddles clock={clock} runoff={storm.runoff} groundY={groundY} groundAtLocal={groundAtLocal} />
      : storm.floodCells?.length > 0 && <Flood clock={clock} cells={storm.floodCells} groundY={groundY} />}
    {storm.surge && motion && <SurgeSpray key={calm ? 'surge-calm' : 'surge-full'} clock={clock} depth={storm.surge} items={items} windFrom={storm.windFrom} groundY={groundY} calm={calm} />}
    {motion && !calm && (!storm.hazardMode || storm.hazardMode === 'supercell') && <Lightning clock={clock} site={storm.site} />}
  </group>;
}
