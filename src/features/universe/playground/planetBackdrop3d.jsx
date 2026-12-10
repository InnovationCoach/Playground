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

/* ---------- NASA surface profiles (catalog 2.5: planet.astronomy.surfaceProfile) ---------- */

export const TERRAIN_FEATURES = { magma: 'magma', 'twilight-basalt': 'twilight', ocean: 'sea', 'hycean-storm': 'hycean', 'cryo-ice': 'ice' };
const PRECIP = new Set(['rain', 'snow', 'embers', 'dust', 'mist']);
const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v, d) => (typeof v === 'string' && HEX.test(v) ? v : d);
const num = (v, d, lo = -Infinity, hi = Infinity) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Number(v))) : d);

/** Base apparent radius of a Sun-like star on the sky dome, in degrees (drawn larger than life so it reads). */
export const STAR_BASE_DEG = 2.2;
/** The camera looks towards the north-west, so the host star sits there, in view. */
export const STAR_AZIMUTH_DEG = 233;
export const TWIN_OFFSET_DEG = 12;
/**
 * The bay's camera never looks far up, so star heights are squeezed into a low band of the dome
 * (4°–16°) where Sky view can see them. Order is kept: tidally locked stars stay lowest.
 */
export const domeElevation = (deg) => 4 + (Math.min(80, Math.max(4, deg)) - 4) * 0.4;

/**
 * Build Bay look from a NASA surface profile. Returns null when the profile is missing or has
 * no known terrain, so callers fall back to the four hand-made backdrops.
 */
export function surfaceLook(planetId, profile) {
  const feature = TERRAIN_FEATURES[profile?.terrainType];
  if (!feature) return null;
  const base = BACKDROPS[planetId] || BACKDROPS[BY_KIND[{ ocean: 'ocean', 'cryo-ice': 'ice', 'hycean-storm': 'basalt' }[profile.terrainType]]] || BACKDROPS.aurelia;
  const sky = profile.sky || {}, li = profile.lighting || {}, gr = profile.ground || {}, sb = profile.skyBodies || {}, we = profile.weather || {};
  const starCount = num(sb.starCount, 1, 1, 2) >= 2 ? 2 : 1;
  const scale = num(sb.renderStarRadiusScale, 1, 0.3, 9);
  const elevation = num(sb.starElevationDeg, 30, 4, 80);
  const starHex = hex(sky.starHex, '#fff1d6');
  const stars = [{ hex: starHex, elevationDeg: elevation, domeDeg: domeElevation(elevation), azimuthDeg: STAR_AZIMUTH_DEG, radiusDeg: STAR_BASE_DEG * scale }];
  if (starCount === 2) stars.push({ hex: hex(sky.secondaryStarHex, '#ffb07a'), elevationDeg: Math.max(4, elevation - 3), domeDeg: domeElevation(Math.max(4, elevation - 3)), azimuthDeg: STAR_AZIMUTH_DEG + TWIN_OFFSET_DEG, radiusDeg: STAR_BASE_DEG * scale * 0.7 });
  const precipitation = PRECIP.has(we.precipitationType) ? we.precipitationType : null;
  return {
    label: typeof profile.terrainLabel === 'string' ? profile.terrainLabel.slice(0, 80) : base.label,
    terrainType: profile.terrainType,
    feature: feature === 'sea' && planetId === 'aurelia' ? 'terraces' : feature, // Aurelia keeps its golden terraces
    skyTop: hex(sky.top, base.skyTop), skyHorizon: hex(sky.horizon, base.skyHorizon),
    fog: hex(sky.fog, base.fog), fogNear: num(sky.fogNear, base.fogNear, 10, 300), fogFar: num(sky.fogFar, base.fogFar, 40, 400),
    hemi: [hex(li.hemiSky, base.hemi[0]), hex(li.hemiGround, base.hemi[1]), num(li.hemiIntensity, base.hemi[2], 0, 3)],
    key: [hex(li.keyColor, base.key[0]), num(li.keyIntensity, base.key[1], 0, 6)],
    rim: [hex(li.rimColor, base.rim[0]), num(li.rimIntensity, base.rim[1], 0, 4)],
    ground: hex(gr.baseHex, base.ground), rock: hex(gr.rockHex, base.rock), accent: hex(gr.accentHex, '#1a8fa8'),
    lavaGlow: num(gr.lavaGlowIntensity, 0, 0, 3), iceReflectivity: num(gr.iceReflectivity, 0, 0, 1), waveIntensity: num(gr.waveIntensity, 0, 0, 2),
    stars, starCount, tidallyLocked: sb.tidallyLocked === true,
    aurora: num(sb.auroraIntensity, 0, 0, 1),
    precipitation, fallSpeed: num(we.gravityFallMultiplier, 1, 0.3, 3),
    windShear: ['moderate', 'high', 'extreme'].includes(we.windShearLevel) ? we.windShearLevel : 'moderate',
    fromNasa: true
  };
}

/**
 * The look for a planet: its NASA surface profile when the catalog has one, otherwise one of the
 * four hand-made backdrops (by planet, then by kind).
 */
export const backdropFor = (planetId, kind, surfaceProfile = null) =>
  surfaceLook(planetId, surfaceProfile) || BACKDROPS[planetId] || BACKDROPS[BY_KIND[kind]] || BACKDROPS.aurelia;

/** World position of a star on the sky dome. */
export function starPosition({ elevationDeg, domeDeg, azimuthDeg }, r = 200) {
  const el = ((domeDeg ?? elevationDeg) * Math.PI) / 180, az = (azimuthDeg * Math.PI) / 180;
  return [Math.cos(el) * Math.cos(az) * r, Math.sin(el) * r, Math.cos(el) * Math.sin(az) * r];
}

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
    if (!m?.setMatrixAt) return;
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
  const waves = look.waveIntensity ?? 0.65;
  useFrame(({ clock }) => { if (motion && sea.current) sea.current.material.emissiveIntensity = 0.18 + Math.sin(clock.elapsedTime * (0.5 + waves * 0.6)) * 0.09 * waves; });
  const place = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 1.5 + r() * 4, i, 70, r() * 0.05); const s = 1.4 + r() * 2.4; return [x, -0.6 + r() * 0.8, z, s, s * (0.6 + r() * 0.7), s, a]; }, []);
  return <group>
    <mesh position={[0, -4, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 2, RIM + 6, 7.5, 40, 1, true]} /><meshStandardMaterial color={look.rock} roughness={1} flatShading side={THREE.DoubleSide} /></mesh>
    <Scatter count={70} seed={3} place={place} color={look.rock}><dodecahedronGeometry args={[1, 0]} /></Scatter>
    <mesh ref={sea} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <circleGeometry args={[210, 48]} /><meshStandardMaterial color={look.accent || '#1a8fa8'} emissive={look.accent || '#0ea5b7'} emissiveIntensity={0.18} metalness={0.15} roughness={0.4} envMapIntensity={0.3} />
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
    <mesh position={[0, -2.2, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 1, RIM + 3, 4.4, 40, 1, true]} /><meshPhysicalMaterial color={look.fromNasa ? look.rock : '#a9c6ea'} roughness={0.5 - (look.iceReflectivity ?? 0.5) * 0.4} clearcoat={0.3 + (look.iceReflectivity ?? 0.5) * 0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[RIM, 200, 48]} /><meshStandardMaterial color={look.fromNasa ? look.ground : '#8fa9c9'} roughness={0.55 - (look.iceReflectivity ?? 0.4) * 0.4} metalness={0.1} /></mesh>
    <Scatter count={60} seed={5} place={place} color={look.rock} metal={0.1} rough={0.15} opacity={0.92}><coneGeometry args={[0.6, 1.6, 5]} /></Scatter>
    {!look.fromNasa && <group ref={aurora}>
      {bands.map((b, i) => <mesh key={i} geometry={b.g} position={[0, b.y, 0]} raycast={() => null} userData={{ noShadow: true }}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} fog={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>)}
    </group>}
    {look.fromNasa && <GlacialCracks look={look} />}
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


/* ---------- NASA surface engine: stars, terrains, aurora and weather ---------- */

/** Host star(s) on the sky dome: a bright disc and a soft halo, sized from the real angular width. */
function HostStars({ stars }) {
  return <group>
    {stars.map((st, i) => {
      const pos = starPosition(st, 200);
      const r = Math.tan((st.radiusDeg * Math.PI) / 180) * 200;
      return <group key={i} position={pos} userData={{ noShadow: true, star: true }}>
        <Billboard><mesh raycast={() => null} renderOrder={-9}><circleGeometry args={[r, 48]} /><meshBasicMaterial color={st.hex} fog={false} depthWrite={false} toneMapped={false} /></mesh>
          <mesh raycast={() => null} renderOrder={-9}><circleGeometry args={[r * 2.2, 48]} /><meshBasicMaterial color={st.hex} transparent opacity={0.22} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh></Billboard>
      </group>;
    })}
  </group>;
}

/** Turns its children to face the camera (cheap stand-in for drei's Billboard). */
function Billboard({ children }) {
  const ref = useRef();
  useFrame(({ camera }) => { if (ref.current?.quaternion && camera?.quaternion) ref.current.quaternion.copy(camera.quaternion); });
  return <group ref={ref}>{children}</group>;
}

/** Magma worlds (Ignis, Pyros, Vulcara): fractured basalt plates and glowing lava fissures. */
function MagmaField({ look, motion }) {
  const lava = useRef();
  const glow = look.lavaGlow || 1;
  useFrame(({ clock }) => { if (motion && lava.current) lava.current.material.emissiveIntensity = glow * (0.9 + Math.sin(clock.elapsedTime * 1.3) * 0.25); });
  const plates = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 1.2 + r() * 9, i, 90, r() * 0.07); const s = 1.6 + r() * 2.2; return [x, -0.35 + r() * 0.3, z, s, 0.25 + r() * 0.5, s * (0.6 + r() * 0.6), a + r()]; }, []);
  return <group>
    <mesh position={[0, -3.4, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 1, RIM + 4, 6, 40, 1, true]} /><meshStandardMaterial color={look.rock} roughness={0.95} flatShading side={THREE.DoubleSide} /></mesh>
    <mesh ref={lava} position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <ringGeometry args={[RIM, 200, 48]} /><meshStandardMaterial color="#1a0a05" emissive={look.accent} emissiveIntensity={glow} roughness={0.8} />
    </mesh>
    <Scatter count={90} seed={11} place={plates} color={look.ground} metal={0.1} rough={0.95}><boxGeometry args={[1, 1, 1]} /></Scatter>
  </group>;
}

/** Twilight worlds (Cinder, Umbrion, Obsidian Reach): layered basalt mesas and a warm terminator haze. */
function TwilightMesas({ look, motion }) {
  const haze = useRef();
  useFrame(({ clock }) => { if (motion && haze.current) haze.current.material.opacity = 0.3 + Math.sin(clock.elapsedTime * 0.3) * 0.05; });
  const mesas = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 6 + r() * 26, i, 34, r() * 0.15); const w = 2.5 + r() * 5, h = 2 + r() * 9; return [x, h / 2 - 0.4, z, w, h, w * (0.7 + r() * 0.5), a]; }, []);
  return <group>
    <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[RIM, 200, 48]} /><meshStandardMaterial color={look.ground} roughness={1} /></mesh>
    <Scatter count={34} seed={13} place={mesas} color={look.rock} metal={0.05} rough={1}><cylinderGeometry args={[0.5, 0.62, 1, 7]} /></Scatter>
    <mesh ref={haze} position={[0, 8, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <cylinderGeometry args={[175, 175, 22, 48, 1, true, 3.3, 2.6]} />
      <meshBasicMaterial color={look.accent} transparent opacity={0.3} side={THREE.BackSide} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  </group>;
}

/** Hycean storm world (Tempestra): a dark storm-surge ocean deck under a violet-amber storm wall. */
function HyceanStorm({ look, motion }) {
  const sea = useRef();
  useFrame(({ clock }) => { if (motion && sea.current) sea.current.position.y = -5.5 + Math.sin(clock.elapsedTime * 0.9) * 0.35 * (look.waveIntensity || 1); });
  const place = useMemo(() => (i, r) => { const [x, z] = ring(RIM + 0.8 + (i % 3) * 1.6 + r() * 0.6, i, 120, r() * 0.03); const h = 0.6 + r() * 3.2 + (i % 3) * 0.8; return [x, h / 2 - 0.6, z, 1, h, 1, r() * 1]; }, []);
  return <group>
    <mesh position={[0, -3.4, 0]} raycast={() => null}><cylinderGeometry args={[RIM + 1, RIM + 4, 6, 40, 1, true]} /><meshStandardMaterial color={look.rock} roughness={0.95} flatShading side={THREE.DoubleSide} /></mesh>
    <Scatter count={120} seed={7} place={place} color={look.ground} metal={0.2} rough={0.7}><cylinderGeometry args={[0.9, 0.95, 1, 6]} /></Scatter>
    <mesh ref={sea} position={[0, -5.5, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <circleGeometry args={[210, 48]} /><meshStandardMaterial color="#10202c" emissive={look.accent} emissiveIntensity={0.12} metalness={0.3} roughness={0.35} />
    </mesh>
    <mesh position={[0, 22, 0]} raycast={() => null} userData={{ noShadow: true }}>
      <cylinderGeometry args={[170, 150, 60, 48, 1, true]} />
      <meshBasicMaterial color={look.rim[0]} transparent opacity={0.22} side={THREE.BackSide} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  </group>;
}

/** Glacial shelf cracks on NASA ice worlds. */
function GlacialCracks({ look }) {
  const place = useMemo(() => (i, r) => { const [x, z, a] = ring(RIM + 2 + r() * 14, i, 40, r() * 0.2); return [x, -0.27, z, 0.12, 0.02, 3 + r() * 6, a + r() * 0.8]; }, []);
  return <Scatter count={40} seed={17} place={place} color={look.accent} metal={0} rough={0.3} opacity={0.85}><boxGeometry args={[1, 1, 1]} /></Scatter>;
}

/** Aurora curtain; stronger on M-dwarf worlds and after a real solar flare. Sways only with motion. */
function Aurora({ intensity, color, motion }) {
  const ref = useRef();
  useFrame(({ clock }) => { if (motion && ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.05) * 0.15; });
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(150, 150, 40, 64, 6, true, 2.6, 2.6);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 4);
    const c = new THREE.Color(color);
    for (let i = 0; i < pos.count; i += 1) { const t = (pos.getY(i) + 20) / 40; cols.set([c.r, c.g, c.b, Math.sin(t * Math.PI) * 0.55 * intensity], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 4));
    return g;
  }, [intensity, color]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <group ref={ref}><mesh geometry={geo} position={[0, 40, 0]} raycast={() => null} userData={{ noShadow: true }}>
    <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} fog={false} blending={THREE.AdditiveBlending} toneMapped={false} />
  </mesh></group>;
}

const PRECIP_LOOK = {
  rain: { color: '#bae6fd', size: 0.18, fall: 22, drift: 0, rise: false },
  snow: { color: '#f8fafc', size: 0.32, fall: 3.2, drift: 0.6, rise: false },
  embers: { color: '#fb923c', size: 0.3, fall: 2.4, drift: 0.3, rise: true },
  dust: { color: '#d6b38a', size: 0.22, fall: 0.25, drift: 3, rise: false },
  mist: { color: '#e2e8f0', size: 0.6, fall: 0.2, drift: 0.6, rise: false }
};
export const precipSpeed = (type, gravityFall = 1) => (PRECIP_LOOK[type]?.fall || 0) * gravityFall;

/**
 * One frame of falling (or rising) particles, in place. Does nothing without motion, so Calm
 * Visuals freezes the weather where it is. `xyz` is a flat [x, y, z, …] array.
 */
export function stepParticles(xyz, { type, fallSpeed = 1, dt = 0, motion = false, height = 26 }) {
  const lk = PRECIP_LOOK[type];
  if (!motion || !lk || !xyz) return false;
  const step = Math.min(Math.max(dt, 0), 0.1), v = precipSpeed(type, fallSpeed) * (lk.rise ? 1 : -1);
  for (let i = 0; i < xyz.length; i += 3) {
    let y = xyz[i + 1] + v * step;
    if (y < 0) y += height; else if (y > height) y -= height;
    xyz[i + 1] = y;
    if (lk.drift) xyz[i] = ((xyz[i] + lk.drift * step + 40) % 80) - 40;
  }
  return true;
}

/** Rain, snow, embers, dust or mist around the bay. Fall speed scales with surface gravity; frozen in Calm Visuals. */
function Weather({ type, fallSpeed, motion }) {
  const ref = useRef();
  const lk = PRECIP_LOOK[type];
  const COUNT = 320, H = 26;
  const pts = useMemo(() => {
    const r = rng(23);
    const arr = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i += 1) { const a = r() * Math.PI * 2, d = 4 + r() * 36; arr.set([Math.cos(a) * d, r() * H, Math.sin(a) * d], i * 3); }
    return arr;
  }, []);
  useFrame((_, dt) => {
    const pos = ref.current?.geometry?.attributes?.position;
    if (pos && stepParticles(pos.array, { type, fallSpeed, dt, motion, height: H })) pos.needsUpdate = true;
  });
  return <points ref={ref} raycast={() => null} userData={{ noShadow: true }}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry>
    <pointsMaterial color={lk.color} size={lk.size} transparent opacity={type === 'mist' ? 0.35 : 0.8} depthWrite={false} />
  </points>;
}

const FEATURES = { sea: SeaCliffs, terraces: Terraces, ice: IceShelf, basalt: BasaltDeck, magma: MagmaField, twilight: TwilightMesas, hycean: HyceanStorm };
/** Aurora colour by terrain: crimson-violet over M-dwarf worlds, green-cyan elsewhere. */
const AURORA_COLOR = { 'hycean-storm': '#c084fc', 'twilight-basalt': '#f472b6', 'cryo-ice': '#34d399' };

/** Sky, fog and scenery for the Build Bay. Lights come from backdropFor() in the Build Bay scene. */
/**
 * Sky, fog and scenery for the Build Bay. Lights come from backdropFor() in the Build Bay scene.
 * With a NASA surface profile it also draws the host star(s), an aurora and the weather.
 * `flare` (a real NASA DONKI flare from the astronomy bulletin) brightens the aurora on M-dwarf worlds.
 * `motion` false (Calm Visuals or reduced motion) freezes drift, sway and pulses; the scene stays.
 */
export function PlanetBackdrop({ planetId, kind, motion = false, profile = null, flare = false }) {
  const look = backdropFor(planetId, kind, profile);
  const Feature = FEATURES[look.feature];
  const aurora = look.fromNasa ? Math.min(1, look.aurora + (flare && look.aurora >= 0.8 ? 0.2 : 0)) : 0;
  // A fragment, so the background colour and fog attach to the scene itself.
  return <>
    <color attach="background" args={[look.skyHorizon]} />
    <fog attach="fog" args={[look.fog, look.fogNear, look.fogFar]} />
    <Sky top={look.skyTop} horizon={look.skyHorizon} />
    {look.stars && <HostStars stars={look.stars} />}
    {Feature && <Feature look={look} motion={motion} />}
    {aurora >= 0.3 && <Aurora intensity={aurora} color={AURORA_COLOR[look.terrainType] || '#34d399'} motion={motion} />}
    {look.precipitation && <Weather type={look.precipitation} fallSpeed={look.fallSpeed} motion={motion} />}
  </>;
}
