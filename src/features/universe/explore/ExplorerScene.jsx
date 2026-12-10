import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { glowTexture, nebulaTexture, planetTextures, ringTexture, seeded, disposeAll } from './proceduralTextures.js';
import { childrenOf } from './explorerModel.js';
import { morphologyFor, planetCues, systemStarColor } from './realAstronomy.js';

/**
 * Space levels of the exploration spike. Each level is its own presentation
 * scale with a local origin (staged scales, UNIVERSE.md §6): nothing here uses
 * astronomical coordinates, and orbits are drawn "not to scale".
 */

// Textures are created once per mount and released on unmount (three.js does not free GPU memory on its own).
function useOwnedTextures(make, deps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const textures = useMemo(make, deps);
  useEffect(() => () => disposeAll(textures), [textures]);
  return textures;
}

const pick = (handler) => (e) => { if (e.delta < 6) { e.stopPropagation(); handler(); } };
const hoverOn = () => { document.body.style.cursor = 'pointer'; };
const hoverOff = () => { document.body.style.cursor = ''; };

export function Starfield({ low, ultra = false }) {
  const tex = useOwnedTextures(() => ({ dot: glowTexture() }), []);
  const k = ultra ? 2.2 : 1;
  const layers = useMemo(() => [[low ? 900 : 1600 * k, 180, 1.1, '#cfe0ff'], [low ? 500 : 800 * k, 150, 1.8, '#ffffff'], [low ? 120 : 220 * k, 120, 2.8, '#ffe9c9'], ...(ultra ? [[60, 110, 4.2, '#ffd2a1'], [40, 115, 3.6, '#a9c8ff']] : [])].map(([rawCount, radius, size, color], li) => {
    const count = Math.round(rawCount), rnd = seeded(31 + li * 17), p = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = radius * (0.85 + rnd() * 0.15);
      p.set([r * s * Math.cos(t), r * u, r * s * Math.sin(t)], i * 3);
    }
    return { p, size, color, count };
  }), [low, k, ultra]);
  return <group>{layers.map((l, i) => <points key={`${i}-${l.count}`} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" count={l.count} array={l.p} itemSize={3} /></bufferGeometry>
    <pointsMaterial map={tex.dot} color={l.color} size={l.size} sizeAttenuation={false} transparent depthWrite={false} opacity={0.9} fog={false} />
  </points>)}</group>;
}

export function Nebulae({ low }) {
  const tex = useOwnedTextures(() => ({ a: nebulaTexture('#8250a0', 5), b: nebulaTexture('#2a8fa8', 11), c: nebulaTexture('#ae266c', 19) }), []);
  const items = [[tex.a, [-60, 20, -110], 120, 0.55], [tex.b, [70, -10, -120], 100, 0.4], [tex.c, [10, 45, -140], 90, 0.35]];
  return <group>{items.slice(0, low ? 2 : 3).map(([map, pos, scale, opacity], i) => <sprite key={i} position={pos} scale={[scale, scale, 1]}>
    <spriteMaterial map={map} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
  </sprite>)}</group>;
}

/**
 * A faint band of dense stars and dust across the sky, like our own galaxy seen from
 * inside. Static (no per-frame work): it costs one draw call plus two sprites.
 */
export function MilkyWay({ ultra = false }) {
  const tex = useOwnedTextures(() => ({ dot: glowTexture(), dust: nebulaTexture('#7c6aa8', 29), glow: nebulaTexture('#c9a46b', 41) }), []);
  const { positions, colors, count } = useMemo(() => {
    const n = ultra ? 9000 : 4000, rnd = seeded(907), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const warm = new THREE.Color('#ffe4c4'), cool = new THREE.Color('#c7d7ff'), c = new THREE.Color();
    const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.55, 0.3, 0.9)), v = new THREE.Vector3();
    for (let i = 0; i < n; i += 1) {
      const a = rnd() * Math.PI * 2, spread = ((rnd() + rnd() + rnd()) / 3 - 0.5) * 0.36, r = 165 + rnd() * 10;
      v.set(Math.cos(a) * r, Math.sin(spread) * r, Math.sin(a) * r).applyMatrix4(tilt);
      pos.set([v.x, v.y, v.z], i * 3);
      c.copy(cool).lerp(warm, rnd() * 0.8 + Math.max(0, Math.cos(a - 1.2)) * 0.3).multiplyScalar(0.45 + rnd() * 0.55);
      col.set([c.r, c.g, c.b], i * 3);
    }
    return { positions: pos, colors: col, count: n };
  }, [ultra]);
  return <group>
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial map={tex.dot} vertexColors size={ultra ? 1.3 : 1.5} sizeAttenuation={false} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </points>
    <sprite position={[-90, 70, -110]} scale={[170, 60, 1]}><spriteMaterial map={tex.glow} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} rotation={0.6} /></sprite>
    <sprite position={[100, -40, -120]} scale={[150, 50, 1]}><spriteMaterial map={tex.dust} transparent opacity={0.18} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} rotation={0.6} /></sprite>
  </group>;
}

/**
 * Particle disc: two-armed spiral or a soft elliptical cloud. One draw call plus a core glow.
 * Charted galaxies also get the look of the real galaxy they stand for (Real Cosmos):
 * a central bar (Milky Way), a jet and globular clusters (M87), star-forming rings and a
 * companion (M31), or a dust lane and radio lobes (Centaurus A).
 */
function GalaxyDisc({ galaxy, radius = 6, low, motion = true }) {
  const k = radius / 6; // close-up views are larger: more, finer stars and proportionally wider arms
  const morph = morphologyFor(galaxy.id);
  const tex = useOwnedTextures(() => ({ dot: glowTexture(), core: glowTexture('rgba(255,244,220,1)', 'rgba(255,200,150,0)') }), []);
  const { positions, colors, count } = useMemo(() => {
    const n = (low ? 2200 : 4200) * (galaxy.type === 'spiral' ? 1 : 0.8) * (k > 1.5 ? 1.8 : 1) | 0, rnd = seeded(galaxy.id.length * 131);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const core = new THREE.Color(galaxy.colors.core), arm = new THREE.Color(galaxy.colors.arm), dust = new THREE.Color(galaxy.colors.dust);
    const gold = new THREE.Color('#ffd58a');
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const bar = morph === 'barred-spiral' ? 0.3 : 0; // bar half-length as a share of the radius
    for (let i = 0; i < n; i += 1) {
      let x, y, z, t, c;
      if (galaxy.type === 'spiral' && bar && i % 7 === 0) { // every 7th star: both arms keep an even share
        // Barred spiral (SBbc): an old, warm stellar bar through the core, ending where the arms start.
        const u = gauss() * 1.05; t = Math.abs(u) * bar;
        x = u * bar * radius; z = gauss() * 0.06 * radius; y = gauss() * 0.05 * radius;
        c = gold.clone().lerp(core, 0.35 + rnd() * 0.3);
      } else if (galaxy.type === 'spiral') {
        t = rnd() ** 0.7;
        // With a bar the arms begin at its ends (angle 0 and π) instead of at the very centre.
        const r = bar ? (bar + t * (1 - bar)) * radius : t * radius, a = (i % 2) * Math.PI + t * (bar ? 4.4 : 5.2) + gauss() * 0.35;
        x = Math.cos(a) * r + gauss() * 0.35 * k; z = Math.sin(a) * r + gauss() * 0.35 * k; y = gauss() * 0.35 * k * (1 - t);
      } else {
        // Light falls off steeply from the core: many stars near the centre, a thin golden halo outside.
        const u = rnd() ** 2.2, th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), r = u * radius * 0.85;
        t = u; x = r * Math.sin(ph) * Math.cos(th) * 1.25; z = r * Math.sin(ph) * Math.sin(th) * 0.85; y = r * Math.cos(ph) * 0.6;
      }
      if (!c) c = core.clone().lerp(rnd() < 0.08 ? dust : arm, Math.min(1, galaxy.type === 'spiral' ? t * 1.4 : 0.6 + t * 1.4));
      pos.set([x, y, z], i * 3); col.set([c.r, c.g, c.b], i * 3);
    }
    return { positions: pos, colors: col, count: n };
  }, [galaxy, radius, low, morph]);
  // M31 is seen strongly inclined; the extra tilt makes its rings read as ellipses.
  const tiltX = galaxy.tilt + (morph === 'm31-rings' ? 0.38 : 0);
  return <group rotation={[tiltX, 0, 0.15]}>
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial map={tex.dot} vertexColors size={radius * (galaxy.type === 'spiral' ? (k > 1.5 ? 0.026 : 0.05) : 0.03)} sizeAttenuation transparent
        opacity={galaxy.type === 'spiral' ? (k > 1.5 ? 0.8 : 1) : 0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
    <sprite scale={[radius * 1.1, radius * 1.1, 1]}><spriteMaterial map={tex.core} color={galaxy.type === 'spiral' ? '#ffffff' : galaxy.colors.arm} opacity={galaxy.type === 'spiral' ? 1 : 0.7} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    {morph && <GalaxyFeatures morph={morph} radius={radius} low={low} motion={motion} seed={galaxy.id.length * 977} dot={tex.dot} glow={tex.core} tiltX={tiltX} />}
  </group>;
}

/** A soft cloud of points: one draw call. `place(rnd, i)` returns [x, y, z]. */
function PointCloud({ count, seed, place, color, size, opacity = 0.9, map }) {
  const positions = useMemo(() => {
    const rnd = seeded(seed), p = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) p.set(place(rnd, i), i * 3);
    return p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, seed]);
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} /></bufferGeometry>
    <pointsMaterial map={map} color={color} size={size} sizeAttenuation transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
  </points>;
}

const gaussOf = (rnd) => (rnd() + rnd() + rnd() - 1.5) / 1.5;

/** Relativistic jet: a narrow blue-white beam with bright knots. Knots drift outward only with motion on. */
function PlasmaJet({ length, width, motion, map }) {
  const knots = useRef([]);
  const spots = [0.22, 0.45, 0.66, 0.86];
  useFrame((state) => {
    if (!motion) return;
    const t = state.clock.elapsedTime * 0.06;
    knots.current.forEach((k, i) => {
      if (!k) return;
      const f = (spots[i] + t) % 1;
      k.position.y = f * length;
      k.material.opacity = 0.6 * Math.sin(Math.PI * f);
    });
  });
  return <group>
    <mesh position={[0, length / 2, 0]}>
      <cylinderGeometry args={[width * 0.55, width * 0.18, length, 12, 1, true]} />
      <meshBasicMaterial color="#cfe8ff" transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, length / 2, 0]}>
      <cylinderGeometry args={[width * 1.8, width * 0.6, length, 12, 1, true]} />
      <meshBasicMaterial color="#7fb8ff" transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
    {spots.map((f, i) => <sprite key={i} ref={(el) => { knots.current[i] = el; }} position={[0, f * length, 0]} scale={[width * 5, width * 5, 1]}>
      <spriteMaterial map={map} color="#e6f3ff" transparent opacity={0.6 * Math.sin(Math.PI * f)} depthWrite={false} blending={THREE.AdditiveBlending} />
    </sprite>)}
  </group>;
}

/** Real-galaxy details layered onto the particle disc, in the disc's own frame. */
function GalaxyFeatures({ morph, radius: R, low, motion, seed, dot, glow, tiltX = 0 }) {
  const tex = useOwnedTextures(() => (morph === 'cen-a-dustlane' ? { lobe: nebulaTexture('#c03a8a', 23) } : {}), [morph]);
  if (morph === 'barred-spiral') {
    // Warm gold glow along the bar and core (old, cool stars).
    return <sprite scale={[R * 0.95, R * 0.42, 1]}><spriteMaterial map={glow} color="#ffc768" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>;
  }
  if (morph === 'm87-jet') {
    const n = low ? 70 : 150;
    return <group>
      {/* Thousands of globular clusters swarm around M87: a golden halo of bright points. */}
      <PointCloud count={n} seed={seed} map={dot} color="#ffd27a" size={R * 0.055} opacity={0.9}
        place={(rnd) => { const u = 2 * rnd() - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = R * (0.45 + rnd() ** 0.6 * 0.75); return [r * s * Math.cos(a) * 1.2, r * u * 0.75, r * s * Math.sin(a)]; }} />
      <group rotation={[0.35, 0, -1.05]}><PlasmaJet length={R * 0.9} width={R * 0.011} motion={motion} map={dot} /></group>
    </group>;
  }
  if (morph === 'm31-rings') {
    const n = low ? 260 : 560;
    const ring = (rnd, r, w) => { const a = rnd() * Math.PI * 2, rr = r + gaussOf(rnd) * w; return [Math.cos(a) * rr, gaussOf(rnd) * 0.015 * R, Math.sin(a) * rr]; };
    return <group>
      {/* Star-forming dust rings (the famous 10 kpc ring and an inner one). */}
      <PointCloud count={n} seed={seed} map={dot} color="#2fb4ff" size={R * 0.042} opacity={0.9} place={(rnd) => ring(rnd, R * 0.62, R * 0.03)} />
      <PointCloud count={(n / 3) | 0} seed={seed + 7} map={dot} color="#6fd8ff" size={R * 0.032} opacity={0.75} place={(rnd) => ring(rnd, R * 0.3, R * 0.018)} />
      {/* Companions: a compact M32 and a fainter, elongated M110. */}
      <sprite position={[R * 0.5, R * 0.12, R * 0.42]} scale={[R * 0.14, R * 0.14, 1]}><spriteMaterial map={glow} color="#ffe9c4" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <sprite position={[-R * 0.55, R * 0.32, -R * 0.75]} scale={[R * 0.3, R * 0.18, 1]}><spriteMaterial map={glow} color="#f4dcc0" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>;
  }
  if (morph === 'cen-a-dustlane') {
    return <group>
      {/* A dark, warped dust lane cuts across the bright core (normal blending so it hides the light behind it).
          The disc's tilt is undone, then the lane is pitched ~29° so the default cameras (which look down
          19–32°) see it almost edge-on, as Centaurus A is seen from Earth. */}
      <group rotation={[-tiltX, 0, -0.15, 'ZYX']}><group rotation={[-0.5, 0, 0.42]}>
        <mesh scale={[1, 0.07, 1]} renderOrder={2}>
          <sphereGeometry args={[R * 0.34, 40, 12]} />
          <meshBasicMaterial color="#1a0e0a" transparent opacity={0.88} depthWrite={false} />
        </mesh>
        <mesh scale={[1.18, 0.12, 1.18]} renderOrder={1}>
          <sphereGeometry args={[R * 0.34, 40, 12]} />
          <meshBasicMaterial color="#4a2414" transparent opacity={0.35} depthWrite={false} />
        </mesh>
        {/* Radio lobes far above and below the lane, at right angles to it, fed by faint jets. */}
        {[1, -1].map((sgn) => <group key={sgn}>
          <sprite position={[0, sgn * R * 0.72, 0]} scale={[R * 0.62, R * 0.78, 1]}><spriteMaterial map={tex.lobe} color="#ffb3f0" transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
          <mesh position={[0, sgn * R * 0.26, 0]}><cylinderGeometry args={[R * 0.004, R * 0.01, R * 0.36, 8, 1, true]} /><meshBasicMaterial color="#e48ad6" transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
        </group>)}
      </group></group>
    </group>;
  }
  return null;
}

function Label({ position, children, dim }) {
  return <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
    <span className={`mx-label${dim ? ' is-dim' : ''}`} aria-hidden="true">{children}</span>
  </Html>;
}

function Halo({ radius, color = '#96d700' }) {
  return <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[radius, radius * 1.06, 64]} /><meshBasicMaterial color={color} transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} /></mesh>;
}

function HitSphere({ radius, onPick }) {
  return <mesh onClick={pick(onPick)} onPointerOver={hoverOn} onPointerOut={hoverOff}>
    <sphereGeometry args={[radius, 12, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>;
}

function UniverseLevel({ cosmos, selected, onSelect, low, motion = true }) {
  const tex = useOwnedTextures(() => ({ far: glowTexture('rgba(190,205,235,1)', 'rgba(190,205,235,0)') }), []);
  return <group>{childrenOf({ level: 'universe' }, cosmos).map(({ item: g }) => <group key={g.id} position={g.position}>
    <GalaxyDisc galaxy={g} low={low} motion={motion} />
    <HitSphere radius={6.5} onPick={() => onSelect(g.id)} />
    {selected === g.id && <Halo radius={7.4} />}
    <Label position={[0, -4.6, 0]}>{g.name}</Label>
  </group>)}
  {/* Uncharted galaxies: background only, deliberately not interactive. */}
  {[[-38, 14, -60], [44, -12, -70], [4, 26, -90]].map((p, i) => <sprite key={i} position={p} scale={[7, 3.5, 1]}><spriteMaterial map={tex.far} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>)}
  </group>;
}

function GalaxyLevel({ cosmos, galaxyId, selected, onSelect, low, motion = true }) {
  const galaxy = cosmos.galaxyById(galaxyId);
  const markers = useMemo(() => {
    const rnd = seeded(galaxyId.length * 7), n = galaxy.uncharted;
    return Array.from({ length: n }, (_, i) => {
      // Spread across the outer halo on the open (left) side of the view, clear of the bright core and the panel.
      const a = THREE.MathUtils.degToRad(115 + (n > 1 ? (i * 130) / (n - 1) : 65)) + (rnd() - 0.5) * 0.15, d = 10 + rnd() * 2.5;
      return [Math.cos(a) * d * 1.15, (rnd() - 0.5) * 1.5, Math.sin(a) * d * 0.8];
    });
  }, [galaxyId, galaxy.uncharted]);
  const sys = childrenOf({ level: 'galaxy', id: galaxyId }, cosmos);
  return <group>
    <GalaxyDisc galaxy={galaxy} radius={14} low={low} motion={motion} />
    {sys.map(({ item: s }, i) => { const p = [5 + i * 3, 1.2, 3]; return <group key={s.id} position={p}>
      <mesh><sphereGeometry args={[0.35, 16, 16]} /><meshBasicMaterial color={systemStarColor(s, cosmos.planets)} /></mesh>
      <HitSphere radius={1.4} onPick={() => onSelect(s.id)} />
      {selected === s.id && <group rotation={[Math.PI / 2 - galaxy.tilt, 0, 0]}><Halo radius={1} /></group>}
      {/* Neighbouring systems alternate their labels below and above so longer names never overlap. */}
      <Label position={[0, i % 2 ? 1.1 : -1.1, 0]}>{s.name}</Label>
    </group>; })}
    {markers.map((p, i) => <group key={i} position={p}><mesh><sphereGeometry args={[0.18, 8, 8]} /><meshBasicMaterial color="#7f8fb0" /></mesh><Label position={[0, -0.8, 0]} dim>Not charted</Label></group>)}
  </group>;
}

// Rim glow that is strongest on the sunlit side and fades across the terminator, with a
// warmer tint right at the day–night edge (a look, not a radiative-transfer model).
// Real Cosmos cues from NASA data: `tidal` (tidally locked: sharper day/night and a glowing
// terminator band), `heat` (extreme starlight: a hot thermal rim) and `ice` (very little
// starlight: a pale, cool rim). All three are 0 for planets without astronomy data.
const ATMOSPHERE_VERT = 'varying vec3 vN; varying vec3 vP; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }';
const ATMOSPHERE_FRAG = 'uniform vec3 color; uniform float strength; uniform vec3 sunPos; uniform float tidal; uniform float heat; uniform float ice; varying vec3 vN; varying vec3 vP; void main(){ vec3 V = normalize(cameraPosition - vP); vec3 L = normalize(sunPos - vP); float rim = pow(1.0 - max(dot(vN, V), 0.0), 2.6); float ndl = dot(vN, L); float lit = smoothstep(-0.35 + 0.25 * tidal, 0.55 - 0.4 * tidal, ndl); float edge = 1.0 - smoothstep(0.0, 0.35, abs(ndl)); vec3 c = mix(color, vec3(1.0, 0.62, 0.38), edge * 0.45); c = mix(c, vec3(0.82, 0.93, 1.0), ice * 0.55); float a = rim * strength * (0.12 + 0.88 * lit) * (1.0 + ice * 0.35); float band = tidal * (1.0 - smoothstep(0.0, 0.1, abs(ndl))) * 0.3; float thermal = heat * pow(rim, 1.4) * 0.85 * (1.0 - lit * 0.45); gl_FragColor = vec4(c * a + vec3(1.0, 0.55, 0.25) * band + vec3(1.0, 0.3, 0.08) * thermal, 1.0); }';

/** A lit sphere with its own surface map, atmosphere rim, optional clouds and rings. */
export function PlanetBody({ planet, size = 1, detail = false, low, ultra = false, motion = true, sunPos = [-800, 300, 600] }) {
  // Ultra close-ups start with the 1024 map so the arrival is instant, then swap in the
  // 2048 map with relief a moment later (it takes a noticeable moment to draw on the CPU).
  const [hiRes, setHiRes] = useState(false);
  useEffect(() => {
    if (!(ultra && detail)) { setHiRes(false); return undefined; }
    const id = setTimeout(() => setHiRes(true), 900);
    return () => clearTimeout(id);
  }, [ultra, detail, planet]);
  const texSize = detail ? (low ? 256 : ultra && hiRes ? 2048 : 1024) : (ultra ? 512 : 256);
  const tex = useOwnedTextures(() => ({ ...planetTextures(planet, texSize, { bump: ultra && detail && hiRes }), ...(planet.rings ? { ring: ringTexture(planet.colors.ring) } : {}) }), [planet, texSize, ultra, detail, hiRes]);
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [tex, invalidate]); // on-demand rendering: show new maps right away
  const [sx, sy, sz] = sunPos;
  const cues = useMemo(() => planetCues(planet.astronomy), [planet]);
  const atmosphere = useMemo(() => new THREE.ShaderMaterial({ vertexShader: ATMOSPHERE_VERT, fragmentShader: ATMOSPHERE_FRAG, uniforms: { color: { value: new THREE.Color(planet.colors.atmosphere) }, strength: { value: 1.15 }, sunPos: { value: new THREE.Vector3(sx, sy, sz) }, tidal: { value: cues.tidal ? 1 : 0 }, heat: { value: cues.hot ? 1 : 0 }, ice: { value: cues.cryo ? 1 : 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [planet, cues, sx, sy, sz]);
  useEffect(() => () => atmosphere.dispose(), [atmosphere]);
  const ringGeo = useMemo(() => {
    if (!planet.rings) return null;
    const g = new THREE.RingGeometry(size * 1.45, size * 2.3, 96, 1), pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - size * 1.45) / (size * 0.85), 0.5); }
    return g;
  }, [planet, size]);
  useEffect(() => () => ringGeo?.dispose(), [ringGeo]);
  const clouds = useRef();
  useFrame((_, dt) => { if (motion && clouds.current) clouds.current.rotation.y += dt * 0.01; });
  const seg = detail && !low ? (ultra ? 160 : 96) : (ultra ? 64 : 40);
  return <group>
    <mesh rotation={[0, planet.angle, 0.12]}>
      <sphereGeometry args={[size, seg, seg / 2]} />
      <meshStandardMaterial map={tex.map} roughness={cues.cryo ? (tex.rough ? 0.6 : 0.38) : tex.rough ? 1 : planet.kind === 'ocean' ? 0.55 : 0.95} roughnessMap={tex.rough || null} metalness={0}
        bumpMap={tex.bump || null} bumpScale={tex.bump ? (planet.kind === 'basalt' ? 6 : 3) : 1}
        emissiveMap={tex.emissive || null} emissive={tex.emissive ? '#ffffff' : '#000000'} emissiveIntensity={tex.emissive ? 1.2 : 0} />
    </mesh>
    {tex.clouds && <mesh ref={clouds} scale={1.015}><sphereGeometry args={[size, seg, seg / 2]} /><meshStandardMaterial map={tex.clouds} transparent depthWrite={false} roughness={1} /></mesh>}
    <mesh scale={1.06} material={atmosphere}><sphereGeometry args={[size, ultra ? 96 : 48, ultra ? 48 : 24]} /></mesh>
    {ringGeo && <mesh geometry={ringGeo} rotation={[Math.PI / 2 - 0.35, 0, 0.1]}><meshStandardMaterial map={tex.ring} transparent side={THREE.DoubleSide} depthWrite={false} roughness={1} /></mesh>}
  </group>;
}

/** The star at the centre of a system. `color` is its blackbody colour when NASA data gives a temperature. */
function StarBody({ color, radius = 1.6 }) {
  const tex = useOwnedTextures(() => ({ corona: glowTexture('rgba(255,236,190,1)', 'rgba(255,190,120,0)') }), []);
  // The corona and the light take the star's colour, lifted towards white so planets stay readable.
  const tint = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), [color]);
  return <group>
    <mesh><sphereGeometry args={[radius, 32, 32]} /><meshBasicMaterial color={color} /></mesh>
    <sprite scale={[radius * 7, radius * 7, 1]}><spriteMaterial map={tex.corona} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    <pointLight intensity={420} distance={0} decay={2} color={tint} />
  </group>;
}

const planetPosition = (p) => [Math.cos(p.angle) * p.orbit, 0, Math.sin(p.angle) * p.orbit];
export { planetPosition };

function SystemLevel({ cosmos, systemId, selected, onSelect, low, ultra = false, motion = true, playgroundPlanets = null }) {
  const system = cosmos.systemById(systemId);
  const planets = childrenOf({ level: 'system', id: systemId }, cosmos).map((c) => c.item);
  return <group>
    <StarBody color={systemStarColor(system, cosmos.planets)} />
    <ambientLight intensity={0.05} />
    {planets.map((p) => {
      const pg = playgroundPlanets?.[p.id];
      const hasHazard = !!pg?.activeHazard;
      const hasFeatures = (pg?.features?.length || 0) > 0;
      return <group key={p.id}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[p.orbit - 0.02, p.orbit + 0.02, 128]} /><meshBasicMaterial color="#5c7aa8" transparent opacity={0.35} depthWrite={false} /></mesh>
        <group position={planetPosition(p)}>
          <PlanetBody planet={p} size={p.radius} low={low} ultra={ultra} motion={motion} sunPos={[0, 0, 0]} />
          <HitSphere radius={p.radius * 1.8} onPick={() => onSelect(p.id)} />
          {selected === p.id && <Halo radius={p.radius * (p.rings ? 2.5 : 1.6)} />}
          {hasHazard && <Halo radius={p.radius * (p.rings ? 2.75 : 1.9)} color="#ff5c5c" />}
          {!hasHazard && hasFeatures && <Halo radius={p.radius * (p.rings ? 2.65 : 1.78)} color="#5cc8d7" />}
          <Label position={[0, -p.radius - 0.9, 0]}>{p.name}</Label>
        </group>
      </group>;
    })}
  </group>;
}

function PlanetLevel({ cosmos, planetId, low, ultra = false, motion = true }) {
  const planet = cosmos.planetById(planetId);
  return <group>
    <directionalLight position={[-8, 3, 6]} intensity={2.4} color="#fff3d6" />
    <ambientLight intensity={0.04} />
    <PlanetBody planet={planet} size={3} detail low={low} ultra={ultra} motion={motion} sunPos={[-800, 300, 600]} />
  </group>;
}

export function SpaceLevel({ cosmos, entry, selected, onSelect, low, ultra = false, motion = true, playgroundPlanets = null }) {
  if (entry.level === 'universe') return <UniverseLevel cosmos={cosmos} selected={selected} onSelect={onSelect} low={low} motion={motion} />;
  if (entry.level === 'galaxy') return <GalaxyLevel cosmos={cosmos} galaxyId={entry.id} selected={selected} onSelect={onSelect} low={low} motion={motion} />;
  if (entry.level === 'system') return <SystemLevel cosmos={cosmos} systemId={entry.id} selected={selected} onSelect={onSelect} low={low} ultra={ultra} motion={motion} playgroundPlanets={playgroundPlanets} />;
  if (entry.level === 'planet') return <PlanetLevel cosmos={cosmos} planetId={entry.id} low={low} ultra={ultra} motion={motion} />;
  return null;
}

/* ---------------------------------------------------------------- camera */

export const SPACE_MIN_POLAR = 0.02;
export const SPACE_MAX_POLAR = Math.PI - 0.02;
export const SURFACE_MIN_POLAR = 0.04;
export const SURFACE_MAX_POLAR = 1.53;

/** Framing for each view: where the camera sits, what it looks at and how far it may zoom. */
export function shotFor(entry, selected, environment, cosmos) {
  if (entry.level === 'universe') return { position: [0, 16, 46], target: [0, 0, -3], min: 18, max: 80, minPolar: SPACE_MIN_POLAR, maxPolar: SPACE_MAX_POLAR };
  if (entry.level === 'galaxy') return { position: [0, 17, 27], target: [0, 0, 0], min: 9, max: 48, minPolar: SPACE_MIN_POLAR, maxPolar: SPACE_MAX_POLAR };
  if (entry.level === 'system') {
    const p = selected && cosmos.planetById(selected);
    return { position: [0, 15, 27], target: p ? planetPosition(p).map((v) => v * 0.35) : [0, 0, 0], min: 8, max: 48, minPolar: SPACE_MIN_POLAR, maxPolar: SPACE_MAX_POLAR };
  }
  if (entry.level === 'planet') return { position: [0, 1.6, 10.5], target: [0, 0, 0], min: 5, max: 18, minPolar: SPACE_MIN_POLAR, maxPolar: SPACE_MAX_POLAR };
  if (entry.level === 'environment') {
    const loc = environment?.locations.find((l) => l.id === selected);
    if (loc) return { position: loc.view, target: loc.position, min: 4, max: 60, minPolar: SURFACE_MIN_POLAR, maxPolar: SURFACE_MAX_POLAR };
    return { position: [30, 17, 36], target: [-4, 0, 0], min: 10, max: 90, minPolar: SURFACE_MIN_POLAR, maxPolar: SURFACE_MAX_POLAR };
  }
  return { position: [0, 10, 30], target: [0, 0, 0], min: 5, max: 80, minPolar: SPACE_MIN_POLAR, maxPolar: SPACE_MAX_POLAR };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Moves the camera to each new shot. Travel is interruptible: any pointer or key
 * input completes it at once. With reduced motion or Calm the cut is instant.
 * `api` exposes keyboard orbit/zoom/reset for the HTML controls.
 */
export function CameraRig({ shot: baseShot, travel, motion, onTravel, onDragChange, panelOpen = true, rightRailWidth = null, api }) {
  const { camera, invalidate, size } = useThree();
  // Portrait screens see less sideways, so the same framing needs a longer lens distance.
  const portrait = size.width / size.height < 1.2 ? Math.min(2.1, 1.25 / (size.width / size.height)) : 1;
  const shot = useMemo(() => {
    if (portrait === 1) return baseShot;
    const t = new THREE.Vector3(...baseShot.target), p = new THREE.Vector3(...baseShot.position).sub(t).multiplyScalar(portrait).add(t);
    return { ...baseShot, position: p.toArray(), max: baseShot.max * portrait };
  }, [baseShot, portrait]);

  // When a right-hand panel (Details dock or Playground drawer) is open, centre the 3D view in the uncovered area.
  const activeRailWidth = rightRailWidth !== null ? rightRailWidth : (panelOpen ? 392 : 0);
  useEffect(() => {
    if (!activeRailWidth) {
      camera.clearViewOffset();
    } else if (size.width > 820) {
      const panel = Math.min(activeRailWidth, size.width * 0.42);
      camera.setViewOffset(size.width + panel, size.height, panel, 0, size.width, size.height);
    } else {
      const sheet = Math.min(200, Math.round(size.height * 0.24));
      camera.setViewOffset(size.width, size.height + sheet, 0, sheet, size.width, size.height);
    }
    camera.updateProjectionMatrix(); invalidate();
  }, [camera, size.width, size.height, activeRailWidth, invalidate]);
  const controls = useRef();
  const tween = useRef(null);
  const toVec = (a) => new THREE.Vector3(...a);

  useEffect(() => {
    const target = toVec(shot.target), end = toVec(shot.position);
    if (!motion || !travel) {
      camera.position.copy(end); controls.current?.target.copy(target); controls.current?.update();
      tween.current = null; onTravel(false); invalidate(); return undefined;
    }
    const from = travel.from === 'approach' ? end.clone().sub(target).multiplyScalar(2.6).add(target)
      : travel.from === 'retreat' ? end.clone().sub(target).multiplyScalar(0.45).add(target) : camera.position.clone();
    tween.current = { from, end, t0: null, dur: travel.duration, targetFrom: controls.current ? controls.current.target.clone() : target.clone(), target };
    if (travel.from !== 'current') controls.current?.target.copy(target);
    camera.position.copy(from);
    onTravel(true); invalidate();
    const skip = () => { if (tween.current) tween.current.t0 = -1e9; };
    // Capture phase: the explorer stops key propagation so the dashboard deck never sees it.
    const events = ['pointerdown', 'keydown', 'wheel'];
    events.forEach((n) => window.addEventListener(n, skip, true));
    return () => events.forEach((n) => window.removeEventListener(n, skip, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot, travel, motion]);

  useFrame((state) => {
    const tw = tween.current;
    if (!tw) return;
    if (tw.t0 === null) tw.t0 = state.clock.elapsedTime;
    const k = Math.min(1, (state.clock.elapsedTime - tw.t0) / tw.dur), e = ease(k);
    camera.position.lerpVectors(tw.from, tw.end, e);
    if (controls.current) { controls.current.target.lerpVectors(tw.targetFrom, tw.target, e); controls.current.update(); }
    if (k >= 1) { tween.current = null; onTravel(false); }
  });

  useEffect(() => {
    api.current = {
      orbit(azimDeg = 0, polarDeg = 0) {
        const c = controls.current; if (!c) return;
        const off = camera.position.clone().sub(c.target);
        if (polarDeg) {
          const sph = new THREE.Spherical().setFromVector3(off);
          sph.theta += THREE.MathUtils.degToRad(azimDeg);
          sph.phi = THREE.MathUtils.clamp(sph.phi + THREE.MathUtils.degToRad(polarDeg), c.minPolarAngle, c.maxPolarAngle);
          sph.makeSafe();
          off.setFromSpherical(sph);
        } else {
          off.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(azimDeg));
        }
        camera.position.copy(c.target).add(off); c.update(); invalidate();
      },
      zoom(factor) {
        const c = controls.current; if (!c) return;
        const off = camera.position.clone().sub(c.target), len = THREE.MathUtils.clamp(off.length() * factor, c.minDistance, c.maxDistance);
        camera.position.copy(c.target).add(off.setLength(len)); c.update(); invalidate();
      },
      reset() { camera.position.copy(toVec(shot.position)); controls.current?.target.copy(toVec(shot.target)); controls.current?.update(); invalidate(); }
    };
  });

  return <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping={false}
    minDistance={shot.min} maxDistance={shot.max}
    minPolarAngle={shot.minPolar ?? SPACE_MIN_POLAR} maxPolarAngle={shot.maxPolar ?? SPACE_MAX_POLAR}
    onStart={() => onDragChange?.(true)} onEnd={() => onDragChange?.(false)} />;
}

/** Frame-rate and renderer counters for the device spike (preview only). */
export function SpikeMetrics({ onSample }) {
  const { gl } = useThree();
  const acc = useRef({ frames: 0, t: performance.now(), last: 0, fps: 0, at: 0 });
  // Counts are reported on every rendered frame (so an on-demand render is never stale); fps once a second.
  // A pause between frames restarts the window, so dragging after idling reports its own rate.
  useFrame(() => {
    const a = acc.current, now = performance.now();
    if (now - a.last > 250) { a.frames = 0; a.t = now; }
    a.last = now; a.frames += 1;
    if (now - a.t >= 1000) { a.fps = Math.round((a.frames * 1000) / (now - a.t)); a.at = now; a.frames = 0; a.t = now; }
    onSample({ fps: a.fps, at: a.at, calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures });
  });
  return null;
}
