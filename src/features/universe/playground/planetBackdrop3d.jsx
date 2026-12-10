import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CELL, GRID_SIZE } from './buildBay.js';

/**
 * Planet-matched Build Bay surroundings: a sky gradient, lighting and a low ring of scenery
 * just past the plots, so the bay sits on the learner's own world instead of in a grey void.
 * Light on purpose: a few instanced meshes and one sky sphere, no textures to download.
 * Drifting motes and the aurora's sway only run when `motion` is true.
 */

const RIM = (GRID_SIZE * CELL) / 2 + 3; // edge of the bay platform

/** Look and light for each world. Unknown planets fall back by kind (ocean, ice, basalt, other). */
export const BACKDROPS = {
  thalassa: {
    label: 'Coastal cliffs', skyTop: '#2e6fae', skyHorizon: '#cde8f2', ground: '#3d5a48', fog: '#bfe0ec', fogNear: 60, fogFar: 170,
    hemi: ['#e0f2fe', '#2a4a55', 0.85], key: ['#fff1d6', 2.4], rim: ['#5eead4', 0.9], feature: 'sea', rock: '#3b3a3d'
  },
  aurelia: {
    label: 'Golden terraces', skyTop: '#7c3a0e', skyHorizon: '#fde68a', ground: '#3f6b3a', fog: '#f9d77e', fogNear: 55, fogFar: 160,
    hemi: ['#fef3c7', '#5a3b12', 0.85], key: ['#ffd89a', 2.5], rim: ['#fbbf24', 1.0], feature: 'terraces', rock: '#4d7c3f'
  },
  nyxara: {
    label: 'Ice shelf', skyTop: '#0b1a3a', skyHorizon: '#5f86b8', ground: '#6d8bb0', fog: '#3f5f8a', fogNear: 50, fogFar: 135,
    hemi: ['#dbeafe', '#334a6b', 0.9], key: ['#c7dcff', 2.1], rim: ['#a78bfa', 1.1], feature: 'ice', rock: '#a5c8ec'
  },
  tempestra: {
    label: 'Basalt deck', skyTop: '#160c20', skyHorizon: '#a35a3a', ground: '#2a2426', fog: '#4a2a2e', fogNear: 50, fogFar: 140,
    hemi: ['#f5d0c5', '#1c1416', 0.7], key: ['#ffd2b0', 2.3], rim: ['#c084fc', 1.5], feature: 'basalt', rock: '#29252a'
  }
};
const BY_KIND = { ocean: 'thalassa', ice: 'nyxara', basalt: 'tempestra' };
export const backdropFor = (planetId, kind) => BACKDROPS[planetId] || BACKDROPS[BY_KIND[kind]] || BACKDROPS.aurelia;

/** A deterministic random for scenery placement (the same every visit). */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Sky sphere with a vertical colour gradient from horizon to zenith. */
function Sky({ top, horizon }) {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(220, 32, 16);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const a = new THREE.Color(horizon), b = new THREE.Color(top), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const t = Math.max(0, Math.min(1, pos.getY(i) / 140));
      c.copy(a).lerp(b, Math.pow(t, 0.7));
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  }, [top, horizon]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} userData={{ noShadow: true }} raycast={() => null} renderOrder={-10}>
    <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}

/** Many copies of one mesh around the rim, placed by `place(i, r)` → [x, y, z, sx, sy, sz, rotY]. */
function Scatter({ count, place, seed, children, color, flat = true, metal = 0.05, rough = 0.9, opacity = 1 }) {
  const ref = useRef();
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(seed);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const [x, y, z, sx, sy, sz, ry = 0] = place(i, r);
      o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(0, ry, 0);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [count, place, seed]);
  return <instancedMesh ref={ref} args={[null, null, count]} raycast={() => null} receiveShadow>
    {children}
    <meshStandardMaterial color={color} flatShading={flat} metalness={metal} roughness={rough} transparent={opacity < 1} opacity={opacity} />
  </instancedMesh>;
}

const ring = (r, i, n, jitter = 0) => {
  const a = (i / n) * Math.PI * 2 + jitter;
  return [Math.cos(a) * r, Math.sin(a) * r, a];
};

/** Thalassa: rocky cliff rim, the sea beyond it, warm tropical light. */
function SeaCliffs({ look, motion }) {
  const sea = useRef();
  useFrame(({ clock }) => { if (motion && sea.current) sea.current.material.emissiveIntensity = 0.18 + Math.sin(clock.elapsedTime * 0.8) * 0.06; });
  const place = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 1.5 + r() * 4, i, 70, r() * 0.05); const s = 1.4 + r() * 2.4; return [x, -0.6 + r() * 0.8, z, s, s * (0.6 + r() * 0.7), s, a]; }, []);
  return <group>
    <mesh position={[0, -4, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 2, RIM + 6, 7.5, 40, 1, true]} /><meshStandardMaterial color={look.rock} roughness={1} flatShading side={THREE.DoubleSide} /></mesh>
    <Scatter count={70} seed={3} place={place} color={look.rock}><dodecahedronGeometry args={[1, 0]} /></Scatter>
    <mesh ref={sea} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <circleGeometry args={[210, 48]} /><meshStandardMaterial color="#1a8fa8" emissive="#0ea5b7" emissiveIntensity={0.18} metalness={0.15} roughness={0.4} envMapIntensity={0.3} />
    </mesh>
  </group>;
}

/** Aurelia: warm emerald terraces stepping up away from the bay, with golden motes in the air. */
function Terraces({ look, motion }) {
  const motes = useRef();
  const pts = useMemo(() => {
    const r = rng(9);
    const arr = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i += 1) { const a = r() * Math.PI * 2, d = 8 + r() * 40; arr.set([Math.cos(a) * d, 1 + r() * 12, Math.sin(a) * d], i * 3); }
    return arr;
  }, []);
  useFrame(({ clock }) => { if (motion && motes.current) { motes.current.rotation.y = clock.elapsedTime * 0.02; motes.current.position.y = Math.sin(clock.elapsedTime * 0.4) * 0.4; } });
  const steps = [0, 1, 2, 3];
  return <group>
    {steps.map((i) => {
      const r0 = RIM + i * 6, h = 0.4 + i * 1.5;
      return <group key={i}>
        <mesh position={[0, h, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[r0, r0 + 6.2, 64]} /><meshStandardMaterial color={i % 2 ? '#4d7c3f' : '#3f6b3a'} roughness={1} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, h / 2 - 0.2, 0]} raycast={() => null}><cylinderGeometry args={[r0, r0, h + 0.4, 64, 1, true]} /><meshStandardMaterial color="#8a6a3c" roughness={1} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, h + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[r0 + 0.2, r0 + 0.6, 64]} /><meshStandardMaterial color="#ca8a04" roughness={0.8} side={THREE.DoubleSide} /></mesh>
      </group>;
    })}
    {motion && <points ref={motes} raycast={() => null}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry>
      <pointsMaterial color="#fde68a" size={0.35} transparent opacity={0.8} depthWrite={false} />
    </points>}
  </group>;
}

/** Nyxara: an ice shelf with crystal shards, cool light and aurora bands in the sky. */
function IceShelf({ look, motion }) {
  const aurora = useRef();
  useFrame(({ clock }) => { if (motion && aurora.current) aurora.current.rotation.y = Math.sin(clock.elapsedTime * 0.05) * 0.15; });
  const place = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 1 + r() * 7, i, 60, r() * 0.06); const s = 0.6 + r() * 1.2; return [x, 0, z, s, s * (2 + r() * 3), s, a]; }, []);
  const bands = useMemo(() => [['#34d399', 0, 34], ['#22d3ee', 0.9, 44], ['#a78bfa', -0.8, 30]].map(([col, a0, y]) => {
    const g = new THREE.CylinderGeometry(150, 150, 34, 48, 6, true, a0, 1.6);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 4);
    const c = new THREE.Color(col);
    for (let i = 0; i < pos.count; i += 1) { const t = (pos.getY(i) + 17) / 34; cols.set([c.r, c.g, c.b, Math.sin(t * Math.PI) * 0.45], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 4));
    return { g, y };
  }), []);
  useEffect(() => () => bands.forEach((b) => b.g.dispose()), [bands]);
  return <group>
    <mesh position={[0, -2.2, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 1, RIM + 3, 4.4, 40, 1, true]} /><meshPhysicalMaterial color="#a9c6ea" roughness={0.25} clearcoat={0.8} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[RIM, 200, 48]} /><meshStandardMaterial color="#8fa9c9" roughness={0.35} metalness={0.1} /></mesh>
    <Scatter count={60} seed={5} place={place} color={look.rock} metal={0.1} rough={0.15} opacity={0.92}><coneGeometry args={[0.6, 1.6, 5]} /></Scatter>
    <group ref={aurora}>
      {bands.map((b, i) => <mesh key={i} geometry={b.g} position={[0, b.y, 0]} raycast={() => null} userData={{ noShadow: true }}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} fog={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>)}
    </group>
  </group>;
}

/** Tempestra: a dark basalt-column deck under a copper-violet supercell glow. */
function BasaltDeck({ look, motion }) {
  const glow = useRef();
  useFrame(({ clock }) => { if (motion && glow.current) glow.current.material.opacity = 0.42 + Math.sin(clock.elapsedTime * 0.6) * 0.08; });
  const place = useMemo(() => (i, r) => { const [x, z] = ring(RIM + 0.8 + (i % 3) * 1.6 + r() * 0.6, i, 120, r() * 0.03); const h = 0.6 + r() * 3.2 + (i % 3) * 0.8; return [x, h / 2 - 0.6, z, 1, h, 1, r() * 1]; }, []);
  return <group>
    <mesh position={[0, -3.4, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 1, RIM + 4, 6, 40, 1, true]} /><meshStandardMaterial color={look.rock} roughness={0.95} flatShading side={THREE.DoubleSide} /></mesh>
    <Scatter count={120} seed={7} place={place} color="#2f2a30" metal={0.2} rough={0.7}><cylinderGeometry args={[0.9, 0.95, 1, 6]} /></Scatter>
    <mesh ref={glow} position={[0, 14, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <cylinderGeometry args={[170, 170, 34, 48, 1, true, -0.6, 2.4]} />
      <meshBasicMaterial color="#c2410c" transparent opacity={0.45} side={THREE.BackSide} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  </group>;
}

const FEATURES = { sea: SeaCliffs, terraces: Terraces, ice: IceShelf, basalt: BasaltDeck };

/** Sky, fog and scenery for the Build Bay. Lights come from backdropFor() in the Build Bay scene. */
export function PlanetBackdrop({ planetId, kind, motion = false }) {
  const look = backdropFor(planetId, kind);
  const Feature = FEATURES[look.feature];
  // A fragment, so the background colour and fog attach to the scene itself.
  return <>
    <color attach="background" args={[look.skyHorizon]} />
    <fog attach="fog" args={[look.fog, look.fogNear, look.fogFar]} />
    <Sky top={look.skyTop} horizon={look.skyHorizon} />
    {Feature && <Feature look={look} motion={motion} />}
  </>;
}
