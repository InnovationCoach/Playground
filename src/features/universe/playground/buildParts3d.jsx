import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILD_PARTS, CELL, cellToWorld, partById } from './buildBay.js';
import { corridorShape, layoutStatus, windwardFace } from './buildVisuals.js';
import { surfaceOrFlat } from './textures3d.js';

/**
 * 3D models for Build Bay parts. One plot is CELL (4.5) units square; every model fits inside
 * about 4 × 4 units and rests on y = 0. Shared by the Build Bay grid, the part picker thumbnails
 * and the planet surface, so what a learner builds is exactly what they see on landing.
 *
 * The front of every part is +z (its door, windows or the face that matters).
 * Parts that show status take `status` = { mask, connected, powered, live } from layoutStatus():
 * lime / cyan lights when joined to the pad and powered, amber when not.
 * Animation (blades, dishes, pulses) runs only when `motion` is true (never under Calm visuals).
 */

const M = {
  hull: { color: '#e2e8f0', metalness: 0.35, roughness: 0.4 },
  dark: { color: '#334155', metalness: 0.4, roughness: 0.5 },
  steel: { color: '#94a3b8', metalness: 0.6, roughness: 0.35 },
  lime: { color: '#96d700', emissive: '#3c5a00', roughness: 0.5 },
  glass: { color: '#b8f0ff', transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.1 },
  panel: { color: '#1e3a8a', metalness: 0.7, roughness: 0.2 },
  glow: (c, i = 1.4) => ({ color: c, emissive: c, emissiveIntensity: i })
};
const Mat = ({ m }) => <meshStandardMaterial {...m} />;
const CONCRETE = { color: '#a8a29e', roughness: 0.95, metalness: 0 };
const GUNMETAL = { color: '#3f4855', metalness: 0.75, roughness: 0.38 };
const SAFETY = { color: '#e2661c', metalness: 0.45, roughness: 0.42 };
const COPPER = { color: '#c2703d', metalness: 0.85, roughness: 0.3 };
const SOIL = { color: '#5b3a1e', roughness: 1, metalness: 0 };

/* ---------- textured surfaces (shared, cached textures; flat colours where unsupported) ---------- */

const sfCache = new Map();
const sf = (name, repeat = null) => {
  const k = repeat ? `${name}@${repeat.join('x')}` : name;
  if (!sfCache.has(k)) sfCache.set(k, surfaceOrFlat(name, repeat));
  return sfCache.get(k);
};
const Hull = ({ repeat }) => <meshStandardMaterial {...sf('hull', repeat)} />;
const Concrete = ({ repeat }) => <meshStandardMaterial {...sf('concrete', repeat)} />;
const Hazard = ({ repeat = [4, 1] }) => <meshStandardMaterial {...sf('hazard', repeat)} />;
const SolarGlass = () => <meshPhysicalMaterial {...sf('solar')} />;
const Glass = ({ repeat }) => <meshPhysicalMaterial {...sf('glass', repeat)} side={THREE.DoubleSide} depthWrite={false} />;

/* ---------- status lights: shared materials, so one pulse lights every corridor ---------- */

export const STATUS_COLORS = { live: '#a3e635', cyan: '#22d3ee', off: '#f59e0b' };
const statusMat = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, toneMapped: false, roughness: 0.4 });
const STATUS_MATS = { live: statusMat(STATUS_COLORS.live, 1.5), cyan: statusMat(STATUS_COLORS.cyan, 1.4), off: statusMat(STATUS_COLORS.off, 1.3) };
const SEG_DARK = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 });
const isLive = (status) => !status || status.live !== false;
const statusMatFor = (status, liveTone = 'live') => (isLive(status) ? STATUS_MATS[liveTone] : STATUS_MATS.off);

/** Gentle breathing of the status lights (corridor crowns, charge bars). Off: steady light. */
function useStatusPulse(motion) {
  useEffect(() => {
    if (motion) return;
    STATUS_MATS.live.emissiveIntensity = 1.5; STATUS_MATS.cyan.emissiveIntensity = 1.4; STATUS_MATS.off.emissiveIntensity = 1.3;
  }, [motion]);
  useFrame(({ clock }) => {
    if (!motion) return;
    const t = clock.elapsedTime;
    STATUS_MATS.live.emissiveIntensity = 1.25 + Math.sin(t * 2.2) * 0.45;
    STATUS_MATS.cyan.emissiveIntensity = 1.2 + Math.sin(t * 2.2 + 1) * 0.4;
    STATUS_MATS.off.emissiveIntensity = 1.05 + Math.abs(Math.sin(t * 3.1)) * 0.7;
  });
}

/** A round bar from one point to another (cables, lattice members, braces). */
function Strut({ from, to, radius = 0.05, sides = 6, m = M.steel }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return <mesh position={a.add(b).multiplyScalar(0.5).toArray()} quaternion={quat}>
    <cylinderGeometry args={[radius, radius, len, sides]} /><Mat m={m} />
  </mesh>;
}

/**
 * Studio lighting for a part scene: soft room reflections on metal and glass, and shadows from
 * every solid mesh. Put it once inside a <Canvas shadows>.
 * Shadows are set up when the scene changes (pass what changes as `version`, e.g. the layout),
 * not on every frame: walking the whole scene 60 times a second was the main cost of the Build Bay.
 */
export function applyStudioShadows(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.noShadow) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const solid = mats.every((m) => m && !m.transparent && !m.isMeshBasicMaterial);
    o.castShadow = solid;
    o.receiveShadow = mats.every((m) => m && !m.isMeshBasicMaterial);
  });
}

export function StudioLook({ envIntensity = 0.45, version = null }) {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    const prev = [scene.environment, scene.environmentIntensity];
    scene.environment = env;
    scene.environmentIntensity = envIntensity;
    invalidate();
    return () => {
      [scene.environment, scene.environmentIntensity] = prev;
      env.dispose(); room.dispose(); pmrem.dispose();
    };
  }, [gl, scene, envIntensity, invalidate]);
  // Run once now and once on the next frame, after new parts have mounted.
  useEffect(() => {
    applyStudioShadows(scene);
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => { applyStudioShadows(scene); invalidate(); }) : null;
    return () => { if (raf !== null) cancelAnimationFrame(raf); };
  }, [scene, version, invalidate]);
  return null;
}

/* ---------- Corridor: joins itself to its neighbours ---------- */

const FULL_MASK = { n: true, e: true, s: true, w: true, connected: true };
/** Yaw that turns a +z arm to point at each side. */
const ARM_YAW = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
const TUBE_R = 0.78, TUBE_Y = 0.98;

/** One tunnel arm from the hub to the plot edge, pointing +z before it is turned. */
function CorridorArm({ side, status }) {
  const len = CELL / 2 - 0.55;
  return <group rotation={[0, ARM_YAW[side], 0]}>
    <mesh position={[0, TUBE_Y, 0.55 + len / 2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[TUBE_R, TUBE_R, len, 18, 1]} /><Hull repeat={[2, 1]} /></mesh>
    {/* bulkhead rings: one mid-way, one at the plot edge where it meets the next part */}
    {[0.55 + len * 0.45, CELL / 2 - 0.08].map((z) => <group key={z} position={[0, TUBE_Y, z]}>
      <mesh><torusGeometry args={[TUBE_R + 0.05, 0.07, 8, 24]} /><Mat m={GUNMETAL} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0.001]} material={statusMatFor(status)}><torusGeometry args={[TUBE_R + 0.11, 0.025, 6, 24, Math.PI / 3]} /></mesh>
    </group>)}
    {/* illuminated status strip along the crown */}
    <mesh position={[0, TUBE_Y + TUBE_R + 0.02, 0.55 + len / 2]} material={statusMatFor(status)}><boxGeometry args={[0.16, 0.05, len]} /></mesh>
    {/* footing under the arm */}
    <mesh position={[0, 0.09, 0.55 + len / 2]}><boxGeometry args={[1.5, 0.18, len]} /><Concrete /></mesh>
    {[0.3, 0.75].map((f) => <mesh key={f} position={[0, 0.17, 0.55 + len * f]}><boxGeometry args={[1.62, 0.34, 0.16]} /><Mat m={GUNMETAL} /></mesh>)}
  </group>;
}

/** A sealed circular bulkhead hatch on the hub, facing +z before it is turned. */
function Hatch({ side }) {
  return <group rotation={[0, ARM_YAW[side], 0]}>
    <group position={[0, TUBE_Y, 1.0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.58, 0.58, 0.08, 24]} /><Mat m={GUNMETAL} /></mesh>
      <mesh position={[0, 0, 0.05]}><torusGeometry args={[0.5, 0.05, 6, 24]} /><Mat m={SAFETY} /></mesh>
      <mesh position={[0, 0, 0.06]}><boxGeometry args={[0.7, 0.08, 0.05]} /><Mat m={M.steel} /></mesh>
      <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.08, 12]} /><Mat m={M.steel} /></mesh>
    </group>
  </group>;
}

/**
 * Corridor: a junction hub plus a tunnel arm towards each neighbouring part or the pad
 * (straight, L-elbow, T or + hub). A dead end shows a sealed hatch. The crown strip is
 * lime when joined to the pad and powered, amber when not.
 */
function Corridor({ status, motion }) {
  useStatusPulse(motion);
  const mask = status?.mask || FULL_MASK;
  const shape = corridorShape(mask);
  const arms = ['n', 'e', 's', 'w'].filter((s) => mask[s]);
  const sealed = shape === 'none' ? ['s', 'n'] : shape === 'end' ? [{ n: 's', s: 'n', e: 'w', w: 'e' }[arms[0]]] : [];
  return <group>
    <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[1.25, 1.3, 0.2, 8]} /><Concrete /></mesh>
    <mesh position={[0, TUBE_Y, 0]}><cylinderGeometry args={[1.02, 1.02, 1.7, 16]} /><Hull /></mesh>
    <mesh position={[0, TUBE_Y + 0.85, 0]}><sphereGeometry args={[1.02, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><Hull /></mesh>
    <mesh position={[0, TUBE_Y + 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.04, 0.06, 6, 28]} /><Mat m={GUNMETAL} /></mesh>
    {/* status beacon on the hub roof */}
    <mesh position={[0, TUBE_Y + 1.88, 0]} material={statusMatFor(status)}><cylinderGeometry args={[0.16, 0.2, 0.14, 12]} /></mesh>
    {arms.map((s) => <CorridorArm key={s} side={s} status={status} />)}
    {sealed.map((s) => <Hatch key={s} side={s} />)}
  </group>;
}

/* ---------- Crew Pod ---------- */

function Pod({ status }) {
  const powered = !status || status.powered !== false;
  const window_ = powered ? M.glow('#fcd34d', 1.2) : M.glow('#b45309', 0.35);
  return <group>
    {/* concrete cradle footings */}
    {[-1.05, 1.05].map((x) => <group key={x} position={[x, 0, 0]}>
      <mesh position={[0, 0.16, 0]}><boxGeometry args={[0.6, 0.32, 2.1]} /><Concrete /></mesh>
      <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.3, 0.3, 1.5]} /><Mat m={GUNMETAL} /></mesh>
    </group>)}
    {/* ribbed cylindrical habitat */}
    <mesh position={[0, 1.38, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[1.05, 1.9, 8, 22]} /><Hull repeat={[2, 1]} /></mesh>
    {[-0.95, -0.32, 0.32, 0.95].map((x) => <mesh key={x} position={[x, 1.38, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[1.07, 0.05, 6, 32]} /><Mat m={GUNMETAL} /></mesh>)}
    {/* recessed front airlock door with an illuminated threshold */}
    <mesh position={[0, 1.1, 0.98]}><boxGeometry args={[0.86, 1.5, 0.24]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 1.1, 1.11]}><boxGeometry args={[0.66, 1.3, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.32} /></mesh>
    <mesh position={[0.2, 1.1, 1.14]}><boxGeometry args={[0.05, 0.22, 0.04]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 0.03, 1.5]} material={statusMatFor(status)}><boxGeometry args={[1, 0.04, 0.6]} /></mesh>
    {/* ringed portholes: warm gold when powered, dim amber on emergency power */}
    {[[-0.78, 1], [0.78, 1], [-0.5, -1], [0.5, -1]].map(([x, side]) => <group key={`${x}${side}`} position={[x, 1.55, side * 1.0]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
      <mesh><torusGeometry args={[0.21, 0.05, 8, 20]} /><Mat m={GUNMETAL} /></mesh>
      <mesh position={[0, 0, 0.01]}><circleGeometry args={[0.19, 20]} /><meshStandardMaterial {...window_} roughness={0.1} /></mesh>
    </group>)}
    {/* life-support vent on the roof */}
    <mesh position={[0, 2.5, -0.1]}><boxGeometry args={[0.7, 0.18, 0.5]} /><Mat m={GUNMETAL} /></mesh>
    {[-0.2, 0, 0.2].map((x) => <mesh key={x} position={[x, 2.62, -0.1]}><boxGeometry args={[0.08, 0.06, 0.44]} /><Mat m={M.steel} /></mesh>)}
  </group>;
}

/* ---------- Battery Bank ---------- */

function Battery({ status, motion }) {
  useStatusPulse(motion);
  const live = isLive(status);
  return <group>
    <mesh position={[0, 0.12, 0]}><boxGeometry args={[3.9, 0.24, 2.3]} /><Concrete /></mesh>
    {[-1.15, 0, 1.15].map((x) => <group key={x} position={[x, 0.24, 0]}>
      <mesh position={[0, 0.95, 0]}><boxGeometry args={[0.98, 1.9, 1.7]} /><meshStandardMaterial color="#475569" metalness={0.55} roughness={0.42} /></mesh>
      {/* side ribs */}
      {[-0.5, 0.5].map((sx) => [-0.5, 0, 0.5].map((z) => <mesh key={`${sx}${z}`} position={[sx, 0.95, z]}><boxGeometry args={[0.04, 1.8, 0.08]} /><Mat m={GUNMETAL} /></mesh>))}
      {/* cooling louvres */}
      {[1.45, 1.57, 1.69].map((y) => <mesh key={y} position={[0, y, 0.86]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.7, 0.05, 0.1]} /><Mat m={GUNMETAL} /></mesh>)}
      {/* vertical LED charge bar: five segments */}
      {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0, 0.35 + i * 0.2, 0.86]} material={live ? (i >= 3 ? STATUS_MATS.cyan : STATUS_MATS.live) : (i < 2 ? STATUS_MATS.off : SEG_DARK)}><boxGeometry args={[0.22, 0.14, 0.03]} /></mesh>)}
      <mesh position={[0, 0.25, 0.86]}><boxGeometry args={[0.34, 1.2, 0.01]} /><Mat m={M.dark} /></mesh>
      {/* terminal posts */}
      {[-0.2, 0.2].map((tx) => <mesh key={tx} position={[tx, 1.98, -0.45]}><cylinderGeometry args={[0.06, 0.06, 0.16, 10]} /><Mat m={COPPER} /></mesh>)}
    </group>)}
    {/* copper busbar bridge joining the three cabinets */}
    <mesh position={[0, 2.3, -0.45]}><boxGeometry args={[2.9, 0.08, 0.18]} /><Mat m={COPPER} /></mesh>
    {[-1.15, 0, 1.15].map((x) => <mesh key={x} position={[x, 2.2, -0.45]}><boxGeometry args={[0.12, 0.2, 0.12]} /><Mat m={COPPER} /></mesh>)}
  </group>;
}

/* ---------- Dome and Greenhouse ---------- */

let domeEdges = null;
const getDomeEdges = () => {
  if (!domeEdges) domeEdges = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.96, 1), 1);
  return domeEdges;
};

/** Raised hydro-planter bed with two layers of leafy crops. */
function Planter({ length = 2.6, position = [0, 0, 0], rows = 5 }) {
  return <group position={position}>
    <mesh position={[0, 0.25, 0]}><boxGeometry args={[length, 0.36, 0.62]} /><meshStandardMaterial color="#e5e7eb" metalness={0.3} roughness={0.5} /></mesh>
    <mesh position={[0, 0.44, 0]}><boxGeometry args={[length - 0.1, 0.04, 0.52]} /><Mat m={SOIL} /></mesh>
    {Array.from({ length: rows }, (_, i) => {
      const x = -length / 2 + (length / rows) * (i + 0.5);
      return <group key={i} position={[x, 0.46, 0]}>
        <mesh position={[0, 0.16, 0]} scale={[1, 0.8, 1]}><icosahedronGeometry args={[0.2, 0]} /><meshStandardMaterial color="#16a34a" roughness={0.85} flatShading /></mesh>
        <mesh position={[0.06, 0.3, 0.04]} scale={[1, 0.7, 1]}><icosahedronGeometry args={[0.13, 0]} /><meshStandardMaterial color="#4ade80" roughness={0.8} flatShading /></mesh>
      </group>;
    })}
  </group>;
}

/** Warm LED grow light: bright when powered, dim when not. */
const growLight = (status) => (isLive(status) ? M.glow('#fbcfe8', 1.6) : M.glow('#9a3412', 0.4));

function Dome({ status }) {
  return <group>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[2.05, 2.12, 0.5, 24]} /><Concrete repeat={[3, 1]} /></mesh>
    <mesh position={[0, 0.5, 0]}><sphereGeometry args={[1.95, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><Glass repeat={[3, 2]} /></mesh>
    {/* geodesic ribs: the edges of a subdivided icosahedron, cut to the upper half by the stem wall */}
    <lineSegments position={[0, 0.5, 0]} geometry={getDomeEdges()} userData={{ noShadow: true }}><lineBasicMaterial color="#cbd5e1" transparent opacity={0.75} /></lineSegments>
    <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.97, 0.06, 6, 40]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 2.05, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.7, 0.07, 6, 24]} /><meshStandardMaterial {...growLight(status)} toneMapped={false} /></mesh>
    <Planter length={2.2} position={[0, 0.3, -0.45]} rows={4} />
    <Planter length={1.6} position={[0, 0.3, 0.55]} rows={3} />
    {/* front airlock vestibule */}
    <group position={[0, 0, 1.9]}>
      <mesh position={[0, 0.95, 0.1]}><boxGeometry args={[1.0, 1.4, 0.7]} /><Hull /></mesh>
      <mesh position={[0, 0.85, 0.46]}><boxGeometry args={[0.6, 1.05, 0.04]} /><Mat m={GUNMETAL} /></mesh>
      <mesh position={[0, 1.5, 0.47]} material={statusMatFor(status)}><boxGeometry args={[0.5, 0.06, 0.03]} /></mesh>
    </group>
  </group>;
}

function Greenhouse({ status }) {
  const R = 1.25;
  return <group>
    {/* concrete stem wall */}
    <mesh position={[0, 0.2, 0]}><boxGeometry args={[3.9, 0.4, 2.7]} /><Concrete repeat={[2, 1]} /></mesh>
    {/* barrel-vault canopy with a hex mullion grid, ribs and gable ends */}
    <mesh position={[0, 0.4, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[R, R, 3.7, 20, 1, true, 0, Math.PI]} /><Glass repeat={[3, 2]} /></mesh>
    {[-1.85, 1.85].map((x) => <mesh key={x} position={[x, 0.4, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[R, 20, 0, Math.PI]} /><Glass /></mesh>)}
    {[-1.85, -0.93, 0, 0.93, 1.85].map((x) => <mesh key={x} position={[x, 0.4, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[R + 0.02, 0.05, 6, 24, Math.PI]} /><Mat m={GUNMETAL} /></mesh>)}
    <mesh position={[0, 0.4 + R + 0.02, 0]}><boxGeometry args={[3.75, 0.06, 0.1]} /><Mat m={GUNMETAL} /></mesh>
    {/* overhead grow-light bar */}
    <mesh position={[0, 0.4 + R - 0.18, 0]}><boxGeometry args={[3.2, 0.07, 0.16]} /><meshStandardMaterial {...growLight(status)} toneMapped={false} /></mesh>
    <Planter length={3.1} position={[0, 0.3, -0.5]} rows={6} />
    <Planter length={3.1} position={[0, 0.3, 0.5]} rows={6} />
    {/* front airlock vestibule (+z) */}
    <group position={[0, 0, 1.45]}>
      <mesh position={[0, 0.85, 0]}><boxGeometry args={[1.0, 1.3, 0.5]} /><Hull /></mesh>
      <mesh position={[0, 0.78, 0.26]}><boxGeometry args={[0.6, 1.0, 0.04]} /><Mat m={GUNMETAL} /></mesh>
      <mesh position={[0, 1.38, 0.27]} material={statusMatFor(status)}><boxGeometry args={[0.5, 0.06, 0.03]} /></mesh>
    </group>
  </group>;
}

/* ---------- Solar Array ---------- */

function Solar() {
  // Panels tilt to face the part's front (+z); a gold bar marks the sun-facing lower lip.
  return <group>
    {[-0.95, 0.95].map((z0) => <group key={z0} position={[0, 0, z0]}>
      {[-1.4, 1.4].map((x) => <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, 0.14, 0]}><boxGeometry args={[0.55, 0.28, 1.5]} /><Concrete /></mesh>
        <Strut from={[0, 0.28, 0.55]} to={[0, 0.88, 0.55]} radius={0.05} m={M.steel} />
        <Strut from={[0, 0.28, -0.55]} to={[0, 1.42, -0.55]} radius={0.05} m={M.steel} />
        <Strut from={[0, 0.3, 0.55]} to={[0, 1.3, -0.45]} radius={0.03} m={M.steel} />
      </group>)}
      <group position={[0, 1.15, 0]} rotation={[0.45, 0, 0]}>
        <mesh><boxGeometry args={[3.8, 0.07, 1.6]} /><SolarGlass /></mesh>
        <mesh position={[0, 0.02, 0.82]}><boxGeometry args={[3.84, 0.09, 0.06]} /><meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.7} metalness={0.6} roughness={0.3} /></mesh>
        <mesh position={[0, -0.09, -0.3]}><boxGeometry args={[0.36, 0.14, 0.28]} /><Mat m={GUNMETAL} /></mesh>
      </group>
    </group>)}
  </group>;
}

/* ---------- Field Lab ---------- */

function Lab({ status, motion }) {
  const dish = useRef();
  useFrame((_, dt) => { if (motion && dish.current) dish.current.rotation.y += dt * 0.5; });
  const live = isLive(status);
  const pane = live ? M.glow('#67e8f9', 1.1) : M.glow('#f59e0b', 0.8);
  return <group>
    <mesh position={[0, 0.1, 0]}><boxGeometry args={[3.95, 0.2, 2.95]} /><Concrete repeat={[2, 1]} /></mesh>
    <mesh position={[0, 1.2, -0.05]}><boxGeometry args={[3.6, 2.0, 2.5]} /><Hull repeat={[2, 1]} /></mesh>
    {/* structural corner ribs and roof trim */}
    {[[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.2], [1.8, 1.2]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 1.2, z]}><boxGeometry args={[0.18, 2.06, 0.18]} /><Mat m={GUNMETAL} /></mesh>)}
    <mesh position={[0, 2.24, -0.05]}><boxGeometry args={[3.7, 0.08, 2.6]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 2.29, 1.25]}><boxGeometry args={[3.7, 0.04, 0.06]} /><Mat m={M.lime} /></mesh>
    {/* recessed, lit airlock entrance with steps: the front face */}
    <mesh position={[0, 1.0, 1.32]}><boxGeometry args={[1.0, 1.66, 0.3]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 0.95, 1.48]}><boxGeometry args={[0.7, 1.4, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} /></mesh>
    <mesh position={[0, 1.76, 1.49]} material={statusMatFor(status, 'cyan')}><boxGeometry args={[0.82, 0.06, 0.04]} /></mesh>
    {[[0.14, 1.62, 0.36], [0.07, 1.82, 0.36]].map(([y, z, d], i) => <mesh key={i} position={[0, y + 0.07 * i, z]}><boxGeometry args={[1.1, 0.14, d]} /><Concrete /></mesh>)}
    {/* wide workstation windows either side of the door */}
    {[-1.15, 1.15].map((x) => <group key={x} position={[x, 1.42, 1.21]}>
      <mesh><boxGeometry args={[1.1, 0.62, 0.06]} /><Mat m={GUNMETAL} /></mesh>
      <mesh position={[0, 0, 0.035]}><planeGeometry args={[0.98, 0.5]} /><meshStandardMaterial {...pane} roughness={0.08} /></mesh>
      <mesh position={[0, 0, 0.04]}><boxGeometry args={[0.04, 0.5, 0.02]} /><Mat m={GUNMETAL} /></mesh>
    </group>)}
    {/* rooftop telemetry dish */}
    <group position={[0.95, 2.28, -0.55]}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.08, 0.12, 0.4, 10]} /><Mat m={M.steel} /></mesh>
      <group ref={dish} position={[0, 0.45, 0]}>
        <mesh rotation={[-0.9, 0, 0]}><sphereGeometry args={[0.55, 20, 8, 0, Math.PI * 2, 0, 0.9]} /><meshStandardMaterial color="#f1f5f9" metalness={0.5} roughness={0.3} side={THREE.DoubleSide} /></mesh>
        <Strut from={[0, 0, 0]} to={[0, 0.25, 0.45]} radius={0.02} m={M.steel} />
        <mesh position={[0, 0.26, 0.46]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial {...M.glow('#22d3ee')} /></mesh>
      </group>
    </group>
    {/* weather mast with a wind vane */}
    <group position={[-1.3, 2.28, -0.8]}>
      <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.03, 0.04, 1.4, 6]} /><Mat m={M.steel} /></mesh>
      <mesh position={[0.18, 1.3, 0]}><boxGeometry args={[0.36, 0.03, 0.03]} /><Mat m={M.steel} /></mesh>
      <mesh position={[0.36, 1.3, 0]}><boxGeometry args={[0.03, 0.16, 0.2]} /><Mat m={SAFETY} /></mesh>
      <mesh position={[0, 1.42, 0]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial {...M.glow('#ef4444')} /></mesh>
    </group>
  </group>;
}

/* ---------- Garage ---------- */

function Garage({ status }) {
  return <group>
    <mesh position={[0, 0.1, 0]}><boxGeometry args={[3.9, 0.2, 3.3]} /><Concrete repeat={[2, 2]} /></mesh>
    <mesh position={[0, 1.0, -0.1]}><boxGeometry args={[3.6, 1.6, 2.9]} /><Hull repeat={[2, 1]} /></mesh>
    {/* ribbed hangar roof */}
    <mesh position={[0, 1.8, -0.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.8, 1.8, 2.9, 20, 1, false, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.38} /></mesh>
    {[-1.35, -0.45, 0.45, 1.35].map((z) => <mesh key={z} position={[0, 1.8, z - 0.1]}><torusGeometry args={[1.82, 0.05, 6, 24, Math.PI]} /><Mat m={GUNMETAL} /></mesh>)}
    {/* roller-shutter bay door (+z) */}
    <mesh position={[0, 1.1, 1.36]}><boxGeometry args={[2.6, 1.9, 0.08]} /><Mat m={GUNMETAL} /></mesh>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, 0.3 + i * 0.18, 1.42]}><boxGeometry args={[2.3, 0.14, 0.04]} /><meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.4} /></mesh>)}
    <mesh position={[0, 2.0, 1.43]}><boxGeometry args={[2.4, 0.16, 0.12]} /><Mat m={M.dark} /></mesh>
    {/* safety hazard apron on the floor in front of the door */}
    <mesh position={[0, 0.215, 1.62]}><boxGeometry args={[2.6, 0.03, 0.5]} /><Hazard repeat={[6, 1]} /></mesh>
    {/* floodlight over the door */}
    <group position={[1.45, 2.25, 1.45]}>
      <mesh><boxGeometry args={[0.36, 0.18, 0.2]} /><Mat m={M.dark} /></mesh>
      <mesh position={[0, -0.02, 0.11]}><planeGeometry args={[0.3, 0.12]} /><meshStandardMaterial {...(isLive(status) ? M.glow('#fef9c3', 2) : M.glow('#f59e0b', 0.8))} toneMapped={false} /></mesh>
    </group>
    {/* tool rack on the side wall */}
    <group position={[1.84, 0.9, -0.3]}>
      <mesh><boxGeometry args={[0.06, 1.0, 1.4]} /><Mat m={GUNMETAL} /></mesh>
      {[-0.45, -0.15, 0.15, 0.45].map((z, i) => <mesh key={z} position={[0.07, -0.05 + (i % 2) * 0.1, z]}><cylinderGeometry args={[0.03, 0.03, 0.6 + (i % 2) * 0.2, 6]} /><Mat m={i % 2 ? SAFETY : M.steel} /></mesh>)}
    </group>
  </group>;
}

/* ---------- Wind Turbine ---------- */

function Blade({ angle }) {
  return <group rotation={[0, 0, angle]}>
    {/* a tapered, slightly twisted airfoil */}
    <mesh position={[0, 1.7, 0]} rotation={[0, 0.28, 0]} scale={[1, 1, 0.28]}><cylinderGeometry args={[0.05, 0.2, 3.2, 6]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.15} /></mesh>
    <mesh position={[0, 3.05, 0]} rotation={[0, 0.28, 0]}><boxGeometry args={[0.1, 0.3, 0.03]} /><meshStandardMaterial color="#ef4444" /></mesh>
  </group>;
}

function Turbine({ motion, wind = 1 }) {
  const rotor = useRef();
  const strobe = useRef();
  useFrame(({ clock }, dt) => {
    if (!motion) return;
    if (rotor.current) rotor.current.rotation.z += dt * 1.6 * Math.max(0.3, wind);
    if (strobe.current) strobe.current.emissiveIntensity = (clock.elapsedTime % 1.4) < 0.15 ? 3 : 0.4;
  });
  return <group>
    <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[1.05, 1.15, 0.3, 8]} /><Concrete /></mesh>
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * Math.PI / 4) * 0.62, 0.36, Math.sin(i * Math.PI / 4) * 0.62]}><cylinderGeometry args={[0.04, 0.04, 0.14, 6]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.45, 0.48, 0.1, 16]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 3.25, 0]}><cylinderGeometry args={[0.15, 0.32, 5.8, 16]} /><Hull /></mesh>
    {/* nacelle with a rear cooling grille and an aviation strobe */}
    <mesh position={[0, 6.25, -0.05]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.26, 0.9, 6, 14]} /><Hull /></mesh>
    {[-0.12, 0, 0.12].map((y) => <mesh key={y} position={[0, 6.25 + y, -0.62]}><boxGeometry args={[0.34, 0.04, 0.04]} /><Mat m={GUNMETAL} /></mesh>)}
    <mesh position={[0, 6.56, -0.3]}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial ref={strobe} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} /></mesh>
    <group ref={rotor} position={[0, 6.25, 0.62]}>
      {[0, 1, 2].map((i) => <Blade key={i} angle={(i * Math.PI * 2) / 3} />)}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.12]}><coneGeometry args={[0.24, 0.5, 14]} /><meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} /></mesh>
    </group>
  </group>;
}

/* ---------- Storm Frame with an upwind deflector lip ---------- */

function IBeam({ x1, y1, x2, y2 }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  return <group position={[(x1 + x2) / 2, (y1 + y2) / 2, 0]} rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1)]}>
    <mesh><boxGeometry args={[len, 0.14, 0.04]} /><Mat m={SAFETY} /></mesh>
    {[-0.07, 0.07].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[len, 0.03, 0.16]} /><Mat m={SAFETY} /></mesh>)}
  </group>;
}

function Truss({ rot = 0, windFrom = null }) {
  // A braced wind wall: steel columns, I-beam chords, triangle bracing and a wind mesh, on footings.
  const bottom = 0.5, top = 2.55;
  const nodes = [-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8];
  const diag = nodes.slice(0, -1).map((x, i) => (i % 2 ? [x, top, nodes[i + 1], bottom] : [x, bottom, nodes[i + 1], top]));
  const joints = nodes.flatMap((x, i) => [[x, i % 2 ? top : bottom]]);
  const face = windwardFace(rot, windFrom);
  const sign = face === 'back' ? -1 : 1;
  return <group>
    <mesh position={[0, 0.14, 0]}><boxGeometry args={[4.1, 0.28, 0.9]} /><Concrete /></mesh>
    <mesh position={[0, 0.285, 0.42]}><boxGeometry args={[4.1, 0.02, 0.08]} /><Hazard repeat={[8, 1]} /></mesh>
    <mesh position={[0, 0.285, -0.42]}><boxGeometry args={[4.1, 0.02, 0.08]} /><Hazard repeat={[8, 1]} /></mesh>
    {[-1.92, 1.92].map((x) => <group key={x}>
      <mesh position={[x, 0.31, 0]}><boxGeometry args={[0.4, 0.05, 0.4]} /><Mat m={M.steel} /></mesh>
      <mesh position={[x, 1.6, 0]}><boxGeometry args={[0.18, 2.6, 0.18]} /><Mat m={SAFETY} /></mesh>
    </group>)}
    <IBeam x1={-1.92} y1={bottom} x2={1.92} y2={bottom} />
    <IBeam x1={-1.92} y1={top} x2={1.92} y2={top} />
    {diag.map(([x1, y1, x2, y2], i) => <IBeam key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
    {joints.map(([x, y], i) => <group key={i} position={[x, y, 0]}>
      <mesh position={[0, 0, 0.09]}><boxGeometry args={[0.3, 0.26, 0.02]} /><Mat m={M.steel} /></mesh>
      {[[-0.08, 0.06], [0.08, 0.06], [-0.08, -0.06], [0.08, -0.06]].map(([bx, by]) => <mesh key={`${bx}${by}`} position={[bx, by, 0.11]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.022, 0.022, 0.03, 6]} /><Mat m={M.dark} /></mesh>)}
    </group>)}
    {/* wind mesh */}
    <mesh position={[0, (top + bottom) / 2, -0.14]}><planeGeometry args={[3.7, top - bottom]} /><meshStandardMaterial color="#1f2937" transparent opacity={0.55} roughness={0.9} side={THREE.DoubleSide} /></mesh>
    {/* raking back braces to the footing */}
    {[-1.2, 1.2].map((x) => <Strut key={x} from={[x, top - 0.1, -0.08]} to={[x, 0.3, -1.25]} radius={0.06} m={SAFETY} />)}
    {[-1.2, 1.2].map((x) => <mesh key={`f${x}`} position={[x, 0.15, -1.25]}><boxGeometry args={[0.4, 0.3, 0.4]} /><Concrete /></mesh>)}
    {/* upwind cue: an angled deflector lip and chevrons on the face the wind hits */}
    {face !== 'side' && <group position={[0, 0, sign * 0.2]}>
      <mesh position={[0, top + 0.2, sign * 0.12]} rotation={[sign * 0.65, 0, 0]}><boxGeometry args={[3.95, 0.05, 0.55]} /><meshStandardMaterial color="#e0f2fe" metalness={0.6} roughness={0.25} /></mesh>
      <mesh position={[0, top + 0.06, sign * 0.03]}><boxGeometry args={[3.95, 0.04, 0.06]} /><meshStandardMaterial {...M.glow('#38bdf8', 1.2)} toneMapped={false} /></mesh>
      {[-1.2, 0, 1.2].map((x) => <group key={x} position={[x, (top + bottom) / 2, sign * 0.02]}>
        {[-1, 1].map((d) => <mesh key={d} position={[d * 0.16, 0, 0]} rotation={[0, 0, d * 0.75]}><boxGeometry args={[0.46, 0.1, 0.03]} /><meshStandardMaterial {...M.glow('#7dd3fc', 0.9)} toneMapped={false} /></mesh>)}
      </group>)}
    </group>}
  </group>;
}

/* ---------- Soil Probe, Lightning Rod, Clinic ---------- */

function Probe({ status }) {
  return <group>
    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 20]} /><meshStandardMaterial color="#5b3a1e" roughness={1} /></mesh>
    {[[0.4, 0.3], [-0.5, 0.1], [0.1, -0.55], [-0.2, 0.6]].map(([x, z], i) => <mesh key={i} position={[x, 0.05, z]} scale={[1, 0.45, 1]}><icosahedronGeometry args={[0.12 + (i % 2) * 0.05, 0]} /><meshStandardMaterial color="#3f2a16" roughness={1} flatShading /></mesh>)}
    <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.32, 0.36, 0.18, 16]} /><Concrete /></mesh>
    {/* stainless auger shaft going into the soil, with a few flights showing above */}
    <mesh position={[0, 0.95, 0]}><cylinderGeometry args={[0.07, 0.07, 1.7, 12]} /><meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.2} /></mesh>
    {[0.25, 0.4, 0.55].map((y, i) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2 + 0.25, i * 0.9, 0]}><torusGeometry args={[0.15, 0.025, 4, 14]} /><meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.2} /></mesh>)}
    {/* weatherproof telemetry head with a glowing readout and a mini solar cap */}
    <mesh position={[0, 1.95, 0]}><boxGeometry args={[0.62, 0.44, 0.34]} /><meshStandardMaterial color="#e5e7eb" metalness={0.3} roughness={0.45} /></mesh>
    <mesh position={[0, 1.95, 0.175]}><planeGeometry args={[0.44, 0.24]} /><meshStandardMaterial {...(isLive(status) ? M.glow('#22c55e', 1.3) : M.glow('#f59e0b', 1))} toneMapped={false} /></mesh>
    <mesh position={[0, 2.22, -0.02]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.7, 0.04, 0.46]} /><SolarGlass /></mesh>
    <mesh position={[0.24, 2.4, 0]}><cylinderGeometry args={[0.012, 0.012, 0.5, 5]} /><Mat m={M.steel} /></mesh>
  </group>;
}

function Rod({ motion }) {
  const spark = useRef();
  useFrame(({ clock }) => { if (spark.current) spark.current.emissiveIntensity = motion ? 1 + Math.abs(Math.sin(clock.elapsedTime * 7)) * 2 : 1.4; });
  return <group>
    {/* grounded copper earth-mat ring */}
    <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.95, 0.05, 6, 32]} /><Mat m={COPPER} /></mesh>
    {[0, 1, 2, 3].map((i) => <Strut key={i} from={[0, 0.04, 0]} to={[Math.cos(i * Math.PI / 2) * 0.95, 0.04, Math.sin(i * Math.PI / 2) * 0.95]} radius={0.025} sides={5} m={COPPER} />)}
    <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.38, 0.42, 0.3, 12]} /><Concrete /></mesh>
    <mesh position={[0, 3.6, 0]}><cylinderGeometry args={[0.06, 0.12, 6.8, 10]} /><Mat m={M.steel} /></mesh>
    {/* ceramic insulator discs */}
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[0, 2.0 + i * 0.16, 0]}><cylinderGeometry args={[0.24, 0.2, 0.08, 16]} /><meshStandardMaterial color="#7c2d12" roughness={0.25} metalness={0.05} /></mesh>)}
    {/* braided copper down-conductor to the grounding box */}
    <Strut from={[0.14, 6.6, 0]} to={[0.14, 0.9, 0]} radius={0.03} sides={5} m={COPPER} />
    <Strut from={[0.14, 0.9, 0]} to={[0.72, 0.5, 0.2]} radius={0.03} sides={5} m={COPPER} />
    <mesh position={[0.8, 0.3, 0.25]}><boxGeometry args={[0.4, 0.5, 0.34]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0.8, 0.42, 0.43]}><boxGeometry args={[0.2, 0.08, 0.02]} /><Mat m={COPPER} /></mesh>
    {/* corona tip */}
    <mesh position={[0, 7.15, 0]}><coneGeometry args={[0.1, 0.5, 10]} /><Mat m={COPPER} /></mesh>
    <mesh position={[0, 7.45, 0]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial ref={spark} color="#fde047" emissive="#fde047" emissiveIntensity={1.4} toneMapped={false} /></mesh>
    <mesh position={[0, 7.15, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.02, 6, 18]} /><Mat m={COPPER} /></mesh>
  </group>;
}

function Clinic({ status }) {
  return <group>
    <mesh position={[0, 0.1, 0]}><boxGeometry args={[3.7, 0.2, 3.3]} /><Concrete repeat={[2, 2]} /></mesh>
    <mesh position={[0, 1.2, -0.2]}><boxGeometry args={[3.3, 2.0, 2.5]} /><Hull repeat={[2, 1]} /></mesh>
    <mesh position={[0, 2.25, -0.2]}><boxGeometry args={[3.45, 0.12, 2.65]} /><Mat m={GUNMETAL} /></mesh>
    {/* recessed rose heartbeat-pulse emblem on a navy plate (no red cross emblem) */}
    <group position={[-0.95, 1.45, 1.06]}>
      <mesh><boxGeometry args={[0.9, 0.9, 0.04]} /><meshStandardMaterial color="#0f172a" roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.03]}><torusGeometry args={[0.34, 0.032, 8, 28]} /><meshStandardMaterial {...M.glow('#f43f5e', 1.1)} /></mesh>
      <mesh position={[-0.2, 0, 0.035]}><boxGeometry args={[0.16, 0.055, 0.03]} /><meshStandardMaterial {...M.glow('#fecdd3', 1.2)} /></mesh>
      <mesh position={[-0.09, 0.09, 0.035]} rotation={[0, 0, 1.15]}><boxGeometry args={[0.2, 0.055, 0.03]} /><meshStandardMaterial {...M.glow('#fecdd3', 1.2)} /></mesh>
      <mesh position={[0, 0, 0.035]} rotation={[0, 0, -1.28]}><boxGeometry args={[0.38, 0.055, 0.03]} /><meshStandardMaterial {...M.glow('#fecdd3', 1.2)} /></mesh>
      <mesh position={[0.09, -0.09, 0.035]} rotation={[0, 0, 1.15]}><boxGeometry args={[0.2, 0.055, 0.03]} /><meshStandardMaterial {...M.glow('#fecdd3', 1.2)} /></mesh>
      <mesh position={[0.2, 0, 0.035]}><boxGeometry args={[0.16, 0.055, 0.03]} /><meshStandardMaterial {...M.glow('#fecdd3', 1.2)} /></mesh>
    </group>
    {/* ambulance-bay overhang on two posts, with a lit airlock entrance below */}
    <mesh position={[0.55, 2.05, 1.35]}><boxGeometry args={[2.0, 0.12, 1.2]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0.55, 1.98, 1.95]} material={statusMatFor(status, 'cyan')}><boxGeometry args={[2.0, 0.06, 0.04]} /></mesh>
    {[-0.35, 1.45].map((x) => <mesh key={x} position={[x, 1.05, 1.88]}><cylinderGeometry args={[0.05, 0.05, 1.9, 8]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0.55, 0.95, 1.07]}><boxGeometry args={[1.0, 1.5, 0.06]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0.55, 0.92, 1.11]}><boxGeometry args={[0.78, 1.3, 0.02]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={isLive(status) ? 0.6 : 0.1} roughness={0.1} /></mesh>
    <mesh position={[0.55, 0.215, 1.5]}><boxGeometry args={[1.6, 0.03, 0.7]} /><Hazard repeat={[4, 1]} /></mesh>
    {/* rooftop HVAC unit with a fan grille */}
    <group position={[-0.7, 2.31, -0.6]}>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[1.0, 0.5, 0.8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.4} /></mesh>
      <mesh position={[0, 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.3, 18]} /><Mat m={M.dark} /></mesh>
      <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.3, 0.025, 4, 18]} /><Mat m={M.steel} /></mesh>
    </group>
  </group>;
}

/* ---------- Landing pad and lander ---------- */

function Pad() {
  // A second landing pad: concrete apron, hazard trim, target marks.
  return <group>
    <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[2.1, 2.15, 0.24, 8]} /><Concrete repeat={[2, 2]} /></mesh>
    <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.2, 1.45, 8]} /><meshBasicMaterial color="#facc15" /></mesh>
    <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.25, 8]} /><meshBasicMaterial color="#facc15" /></mesh>
  </group>;
}

const OCT = Array.from({ length: 8 }, (_, i) => (i + 0.5) * (Math.PI / 4));

function Lander({ motion }) {
  const beacon = useRef();
  useFrame(({ clock }) => { if (motion && beacon.current) beacon.current.emissiveIntensity = (clock.elapsedTime % 1.2) < 0.2 ? 3 : 0.5; });
  const hip = 0.62, foot = 1.5;
  return <group position={[0, 0.24, 0]}>
    {/* four articulated landing legs with footpads */}
    {[0, 1, 2, 3].map((i) => {
      const a = Math.PI / 4 + i * (Math.PI / 2);
      const c = Math.cos(a), s = Math.sin(a);
      const knee = [c * 1.15, 0.9, s * 1.15];
      return <group key={i}>
        <Strut from={[c * hip, 1.25, s * hip]} to={knee} radius={0.05} m={M.steel} />
        <Strut from={knee} to={[c * foot, 0.1, s * foot]} radius={0.045} m={GUNMETAL} />
        <Strut from={[c * hip, 0.85, s * hip]} to={knee} radius={0.03} m={M.steel} />
        <mesh position={[c * foot, 0.05, s * foot]}><cylinderGeometry args={[0.2, 0.24, 0.08, 12]} /><Mat m={GUNMETAL} /></mesh>
      </group>;
    })}
    {/* two thruster bells */}
    {[-0.28, 0.28].map((x) => <group key={x} position={[x, 0.72, 0]}>
      <mesh><cylinderGeometry args={[0.12, 0.24, 0.36, 14, 1, true]} /><meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.2, 14]} /><meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={0.6} side={THREE.DoubleSide} /></mesh>
    </group>)}
    {/* faceted crew capsule with a glowing viewport */}
    <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.72, 0.82, 0.36, 8]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 1.75, 0]}><cylinderGeometry args={[0.5, 0.78, 0.85, 8]} /><meshStandardMaterial color="#f1f5f9" metalness={0.35} roughness={0.35} flatShading /></mesh>
    <mesh position={[0, 2.3, 0]}><cylinderGeometry args={[0.22, 0.5, 0.26, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} flatShading /></mesh>
    <mesh position={[0, 1.85, 0.56]} rotation={[-0.27, 0, 0]}><boxGeometry args={[0.42, 0.26, 0.04]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={1.1} roughness={0.05} /></mesh>
    <mesh position={[0, 1.55, 0.7]} rotation={[-0.27, 0, 0]}><boxGeometry args={[0.6, 0.05, 0.02]} /><Mat m={SAFETY} /></mesh>
    {/* folded solar wings */}
    {[-1, 1].map((d) => <group key={d} position={[d * 0.78, 1.7, 0]} rotation={[0, 0, d * -0.18]}>
      <mesh position={[d * 0.05, 0, 0]}><boxGeometry args={[0.05, 0.75, 0.9]} /><SolarGlass /></mesh>
      <mesh position={[d * 0.02, -0.42, 0]}><boxGeometry args={[0.07, 0.06, 0.92]} /><Mat m={M.steel} /></mesh>
    </group>)}
    {/* communications whip with a beacon */}
    <mesh position={[0.12, 2.95, -0.1]}><cylinderGeometry args={[0.012, 0.02, 1.1, 5]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0.12, 3.52, -0.1]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial ref={beacon} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} /></mesh>
  </group>;
}

/** The central landing pad every base grows from: concrete apron, hazard trim, corner beacons, blast pit and a parked lander. */
export function HomePad({ motion = false }) {
  const R = 2.15;
  return <group>
    <mesh position={[0, 0.12, 0]} rotation={[0, Math.PI / 8, 0]}><cylinderGeometry args={[R, R + 0.05, 0.24, 8]} /><Concrete repeat={[2, 2]} /></mesh>
    {/* hazard trim on each of the eight edges */}
    {OCT.map((a) => {
      const r = R * Math.cos(Math.PI / 8) - 0.13;
      return <mesh key={a} position={[Math.cos(a) * r, 0.245, Math.sin(a) * r]} rotation={[0, -a + Math.PI / 2, 0]}>
        <boxGeometry args={[2 * R * Math.sin(Math.PI / 8) - 0.05, 0.02, 0.24]} /><Hazard repeat={[3, 1]} />
      </mesh>;
    })}
    {/* blast deflector pit with grating */}
    <mesh position={[0, 0.245, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.95, 24]} /><meshStandardMaterial color="#1f2937" roughness={0.7} metalness={0.4} /></mesh>
    {[0.35, 0.65, 0.92].map((r) => <mesh key={r} position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r - 0.03, r, 28]} /><meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} /></mesh>)}
    <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.25, 1.42, 8, 1, Math.PI / 8]} /><meshBasicMaterial color="#facc15" /></mesh>
    {/* illuminated perimeter beacons on four corners */}
    {[0, 2, 4, 6].map((i) => {
      const a = i * (Math.PI / 4);
      return <group key={i} position={[Math.cos(a) * (R - 0.12), 0.24, Math.sin(a) * (R - 0.12)]}>
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.07, 0.09, 0.24, 8]} /><Mat m={GUNMETAL} /></mesh>
        <mesh position={[0, 0.28, 0]}><sphereGeometry args={[0.08, 10, 8]} /><meshStandardMaterial {...M.glow('#a3e635', 2)} toneMapped={false} /></mesh>
      </group>;
    })}
    <Lander motion={motion} />
  </group>;
}
const SHELL = { color: '#e07b24', roughness: 0.48, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.35 };

function Spire() {
  return <group>
    <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.35, 0.8, 4.4, 10]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 4.7, 0]}><sphereGeometry args={[0.55, 14, 10]} /><meshStandardMaterial {...M.glow('#2dd4bf')} /></mesh>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.4, 1.5, 0.4, 10]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Pool() {
  return <group>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[1.9, 2, 0.5, 20]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.7, 24]} /><meshStandardMaterial color="#0ea5e9" emissive="#0369a1" emissiveIntensity={0.4} roughness={0.05} /></mesh>
    {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[Math.cos(i * 1.3) * 0.9, 0.7, Math.sin(i * 1.3) * 0.9]}><coneGeometry args={[0.12, 0.6, 6]} /><meshStandardMaterial {...M.glow('#f472b6')} /></mesh>)}
  </group>;
}

function Seeder() {
  return <group>
    <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.9, 1.1, 1.8, 12]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0, 2.1, 0]}><coneGeometry args={[0.9, 0.9, 12]} /><Mat m={M.lime} /></mesh>
    {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos(i * 2.1) * 1.5, 0.4, Math.sin(i * 2.1) * 1.5]}><sphereGeometry args={[0.35, 10, 8]} /><meshStandardMaterial color="#a3e635" roughness={0.9} /></mesh>)}
  </group>;
}

function Scanner() {
  return <group>
    <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.12, 0.12, 2.4, 8]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0, 2.5, 0]} rotation={[-0.7, 0, 0]}><cylinderGeometry args={[1.1, 0.15, 0.4, 18, 1, true]} /><meshStandardMaterial color="#e2e8f0" side={THREE.DoubleSide} metalness={0.5} roughness={0.3} /></mesh>
    <mesh position={[0, 0.2, 0]}><boxGeometry args={[1.6, 0.4, 1.6]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Deflector({ motion }) {
  const ring = useRef();
  useFrame((_, dt) => { if (motion && ring.current) ring.current.rotation.z += dt * 0.8; });
  return <group>
    <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.25, 0.4, 2.4, 10]} /><Mat m={M.steel} /></mesh>
    <mesh ref={ring} position={[0, 2.8, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.4, 0.12, 8, 30]} /><meshStandardMaterial {...M.glow('#96d700')} /></mesh>
  </group>;
}

function Shield() {
  return <group>
    {[[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 1.3, z]}><cylinderGeometry args={[0.1, 0.1, 2.6, 6]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0, 2.65, 0]}><boxGeometry args={[3.6, 0.08, 3.6]} /><meshStandardMaterial color="#a78bfa" emissive="#6d28d9" emissiveIntensity={0.6} transparent opacity={0.55} /></mesh>
  </group>;
}

function Workshop() {
  return <group>
    <mesh position={[0, 1.2, 0]}><boxGeometry args={[3.8, 2.4, 3.2]} /><meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.4} /></mesh>
    <mesh position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.6, 1.6, 3.8, 14, 1, false, 0, Math.PI]} /><Mat m={M.steel} /></mesh>
    <mesh position={[1.5, 3.6, 1]}><boxGeometry args={[0.15, 1.4, 0.15]} /><meshStandardMaterial color="#facc15" /></mesh>
    <mesh position={[0.9, 4.25, 1]}><boxGeometry args={[1.4, 0.12, 0.12]} /><meshStandardMaterial color="#facc15" /></mesh>
  </group>;
}

function Tower({ motion }) {
  const light = useRef();
  useFrame(({ clock }) => { if (motion && light.current) light.current.emissiveIntensity = 1 + Math.sin(clock.elapsedTime * 3) * 0.8; });
  return <group>
    {[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 3.5, z]}><boxGeometry args={[0.18, 7, 0.18]} /><Mat m={M.steel} /></mesh>)}
    {[1.5, 3.5, 5.5].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[2, 0.12, 2]} /><Mat m={M.dark} /></mesh>)}
    <mesh position={[0, 7.4, 0]}><sphereGeometry args={[0.35, 12, 8]} /><meshStandardMaterial ref={light} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.4} /></mesh>
    <mesh position={[1.6, 3, 0]}><cylinderGeometry args={[0.45, 0.45, 6, 12]} /><Mat m={M.hull} /></mesh>
    <mesh position={[1.6, 6.5, 0]}><coneGeometry args={[0.45, 1, 12]} /><meshStandardMaterial color="#ef4444" /></mesh>
  </group>;
}

function Innovation() {
  return <group>
    <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[1.8, 2, 2.8, 6]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 3, 0]}><octahedronGeometry args={[0.9, 0]} /><meshStandardMaterial {...M.glow('#f472b6')} /></mesh>
    <mesh position={[0, 2.85, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.85, 0.08, 6, 30]} /><Mat m={M.lime} /></mesh>
  </group>;
}

function Monument() {
  return <group>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.2, 1.4, 0.4, 8]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 1.8, 0]}><boxGeometry args={[0.5, 2.8, 0.5]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} /></mesh>
    <mesh position={[0, 3.5, 0]}><octahedronGeometry args={[0.45, 0]} /><meshStandardMaterial {...M.glow('#96d700')} /></mesh>
  </group>;
}

function Garden() {
  return <group>
    <mesh position={[0, 0.15, 0]}><boxGeometry args={[3.6, 0.3, 3.6]} /><meshStandardMaterial color="#5b4636" roughness={1} /></mesh>
    {Array.from({ length: 9 }, (_, i) => <group key={i} position={[((i % 3) - 1) * 1.1, 0.3, (Math.floor(i / 3) - 1) * 1.1]}>
      <mesh position={[0, 0.35, 0]}><coneGeometry args={[0.28, 0.7, 6]} /><meshStandardMaterial color={i % 2 ? '#22c55e' : '#4ade80'} roughness={0.9} /></mesh>
      {i % 3 === 0 && <mesh position={[0, 0.75, 0]}><sphereGeometry args={[0.12, 8, 6]} /><meshStandardMaterial {...M.glow('#67e8f9')} /></mesh>}
    </group>)}
  </group>;
}

function Tank() {
  const rings = [0.55, 0.9, 1.25, 1.6, 1.95, 2.3];
  return <group>
    <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[1.7, 1.75, 0.2, 28]} /><Mat m={CONCRETE} /></mesh>
    <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[1.35, 1.35, 2.6, 40]} /><meshStandardMaterial color="#cfd8e3" metalness={0.65} roughness={0.32} /></mesh>
    {rings.map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.36, 0.035, 6, 48]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0, 3.08, 0]}><coneGeometry args={[1.45, 0.55, 40]} /><meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.35} /></mesh>
    <mesh position={[0, 3.4, 0]}><cylinderGeometry args={[0.22, 0.22, 0.14, 16]} /><Mat m={GUNMETAL} /></mesh>
    {/* rain inlet: gutter funnel on the roof feeding a downpipe */}
    <mesh position={[0.75, 3.16, 0.55]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.28, 0.32, 16, 1, true]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} side={THREE.DoubleSide} /></mesh>
    {/* sight gauge with the water level */}
    <mesh position={[0, 1.4, 1.39]}><boxGeometry args={[0.16, 2.1, 0.06]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 1.05, 1.43]}><boxGeometry args={[0.09, 1.3, 0.03]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.9} /></mesh>
    {/* outlet tap and valve wheel */}
    <mesh position={[0.95, 0.5, 1.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.6, 10]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0.95, 0.5, 1.42]}><torusGeometry args={[0.14, 0.03, 6, 16]} /><meshStandardMaterial color="#2563eb" metalness={0.3} roughness={0.4} /></mesh>
    {/* access ladder */}
    {[-0.22, 0.22].map((z) => <mesh key={z} position={[1.45, 1.75, z]}><cylinderGeometry args={[0.03, 0.03, 3.1, 6]} /><Mat m={M.steel} /></mesh>)}
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[1.45, 0.45 + i * 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.022, 0.022, 0.44, 5]} /><Mat m={M.steel} /></mesh>)}
  </group>;
}

function Mast() {
  return <group>
    <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.1, 0.18, 6, 8]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0, 5, 0.3]} rotation={[-0.6, 0, 0]}><cylinderGeometry args={[0.9, 0.1, 0.3, 16, 1, true]} /><meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 6.1, 0]}><sphereGeometry args={[0.16, 8, 6]} /><meshStandardMaterial {...M.glow('#ae266c')} /></mesh>
  </group>;
}

function Crates() {
  const boxes = [[-0.8, 0.5, -0.6, 1], [0.6, 0.5, -0.5, 1], [-0.2, 0.5, 0.8, 1], [-0.1, 1.5, -0.5, 0.9]];
  return <group>{boxes.map(([x, y, z, s], i) => <mesh key={i} position={[x, y * s, z]} rotation={[0, i * 0.4, 0]}>
    <boxGeometry args={[s, s, s]} /><meshStandardMaterial color={['#f59e0b', '#d97706', '#f97316', '#eab308'][i]} roughness={0.8} />
  </mesh>)}</group>;
}

function Observatory() {
  return <group>
    <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[1.5, 1.6, 1.8, 18]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 1.8, 0]}><sphereGeometry args={[1.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0, 2.6, 0.6]} rotation={[-0.9, 0, 0]}><cylinderGeometry args={[0.3, 0.35, 1.8, 12]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Geo() {
  return <group>
    <mesh position={[0, 0.9, 0]}><boxGeometry args={[2.4, 1.8, 2]} /><Mat m={M.hull} /></mesh>
    {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 2.4, -0.4]}><cylinderGeometry args={[0.35, 0.5, 1.6, 12]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[1.6, 0.4, 0.9]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 1.2, 8]} /><meshStandardMaterial {...M.glow('#ff7a2e')} /></mesh>
  </group>;
}

function Porthole({ yaw, pitch, r, y0 }) {
  const p = [Math.sin(yaw) * Math.cos(pitch) * r, y0 + Math.sin(pitch) * r, Math.cos(yaw) * Math.cos(pitch) * r];
  return <group position={p} rotation={[-pitch, yaw, 0, 'YXZ']}>
    <mesh><torusGeometry args={[0.19, 0.045, 8, 20]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, 0, -0.01]}><circleGeometry args={[0.18, 20]} /><meshStandardMaterial color="#fde9b8" emissive="#fbbf24" emissiveIntensity={0.7} roughness={0.1} /></mesh>
  </group>;
}

function Shelter() {
  const R = 1.55, y0 = 0.32;
  return <group>
    <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[1.95, 2.02, 0.24, 8]} /><Mat m={CONCRETE} /></mesh>
    <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[1.66, 1.7, 0.08, 32]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, y0, 0]}><sphereGeometry args={[R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial {...SHELL} /></mesh>
    {/* steel ribs and two tie rings */}
    {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[0, y0, 0]} rotation={[0, i * Math.PI / 6, 0]}><torusGeometry args={[R + 0.015, 0.04, 6, 36, Math.PI]} /><Mat m={M.steel} /></mesh>)}
    {[0.45, 0.95].map((phi) => <mesh key={phi} position={[0, y0 + Math.sin(phi) * R, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[Math.cos(phi) * R + 0.015, 0.035, 6, 48]} /><Mat m={M.steel} /></mesh>)}
    {[0.75, -0.75, Math.PI - 0.9, Math.PI + 0.9].map((yaw) => <Porthole key={yaw} yaw={yaw} pitch={0.42} r={R + 0.02} y0={y0} />)}
    {/* entrance tunnel with a door and an exit light */}
    <mesh position={[0, y0, 1.55]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.66, 0.66, 0.9, 24, 1, true, Math.PI / 2, Math.PI]} /><meshPhysicalMaterial {...SHELL} side={THREE.DoubleSide} /></mesh>
    {[1.15, 1.98].map((z) => <mesh key={z} position={[0, y0, z]}><torusGeometry args={[0.68, 0.045, 6, 24, Math.PI]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0, y0, 1.99]}><circleGeometry args={[0.66, 24, 0, Math.PI]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, y0 + 0.3, 2.01]}><boxGeometry args={[0.46, 0.6, 0.04]} /><meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} /></mesh>
    <mesh position={[0.15, y0 + 0.3, 2.05]}><boxGeometry args={[0.05, 0.14, 0.04]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, y0 + 0.72, 2.02]}><boxGeometry args={[0.2, 0.08, 0.03]} /><meshStandardMaterial {...M.glow('#22c55e')} /></mesh>
    {/* roof vent and beacon */}
    <mesh position={[0, y0 + R + 0.05, 0]}><cylinderGeometry args={[0.28, 0.32, 0.16, 16]} /><Mat m={GUNMETAL} /></mesh>
    <mesh position={[0, y0 + R + 0.17, 0]}><cylinderGeometry args={[0.36, 0.3, 0.06, 16]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0.5, y0 + R + 0.1, -0.3]}><cylinderGeometry args={[0.015, 0.015, 0.9, 5]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0.5, y0 + R + 0.57, -0.3]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial {...M.glow('#ef4444')} /></mesh>
    {/* storm guy-wires to ground stakes */}
    {[Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4].map((a) => {
      const top = [Math.sin(a) * R * 0.62, y0 + R * 0.78, Math.cos(a) * R * 0.62];
      const stake = [Math.sin(a) * 1.92, 0.24, Math.cos(a) * 1.92];
      return <group key={a}>
        <Strut from={top} to={stake} radius={0.012} sides={4} m={M.dark} />
        <mesh position={stake}><cylinderGeometry args={[0.05, 0.05, 0.1, 6]} /><Mat m={M.steel} /></mesh>
      </group>;
    })}
  </group>;
}


function Alarm({ motion }) {
  const light = useRef();
  useFrame(({ clock }) => { if (motion && light.current) light.current.rotation.y = clock.elapsedTime * 4; });
  const H = 4;
  const legs = [0, 1, 2].map((i) => i * (2 * Math.PI / 3));
  const at = (a, y) => { const r = 0.42 - 0.24 * (y / H); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const braces = [];
  for (let k = 0; k < 8; k += 1) {
    const y1 = 0.3 + k * 0.45, y2 = y1 + 0.45;
    if (y2 > H) break;
    legs.forEach((a, i) => braces.push([at(a, y1), at(legs[(i + 1) % 3], y2)]));
  }
  return <group>
    <mesh position={[0, 0.12, 0]}><boxGeometry args={[1.3, 0.24, 1.3]} /><Mat m={CONCRETE} /></mesh>
    {legs.map((a) => <Strut key={a} from={at(a, 0.24)} to={at(a, H)} radius={0.045} m={M.steel} />)}
    {braces.map(([f, t], i) => <Strut key={i} from={f} to={t} radius={0.02} sides={4} m={M.steel} />)}
    <mesh position={[0, H, 0]}><cylinderGeometry args={[0.36, 0.36, 0.08, 20]} /><Mat m={GUNMETAL} /></mesh>
    {/* control box with a status light */}
    <mesh position={[0, 1.2, 0.36]}><boxGeometry args={[0.42, 0.55, 0.2]} /><meshStandardMaterial color="#d1d5db" metalness={0.4} roughness={0.45} /></mesh>
    <mesh position={[0.12, 1.38, 0.47]}><sphereGeometry args={[0.03, 8, 6]} /><meshStandardMaterial {...M.glow('#22c55e')} /></mesh>
    {/* two horn sirens */}
    {[0.5, Math.PI + 0.5].map((a) => <group key={a} position={[0, 3.45, 0]} rotation={[0, a, 0]}>
      <mesh position={[0.32, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.24, 0.07, 0.5, 16, 1, true]} /><meshStandardMaterial color="#e5e7eb" metalness={0.5} roughness={0.35} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 0.12, 12]} /><Mat m={GUNMETAL} /></mesh>
    </group>)}
    {/* rotating beacon under a clear dome */}
    <mesh position={[0, H + 0.12, 0]}><cylinderGeometry args={[0.3, 0.32, 0.16, 20]} /><Mat m={M.dark} /></mesh>
    <group ref={light} position={[0, H + 0.38, 0]}>
      <mesh><cylinderGeometry args={[0.07, 0.07, 0.3, 10]} /><meshStandardMaterial {...M.glow('#fde047')} /></mesh>
      <mesh position={[0.13, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.14, 0.18, 14, 1, true]} /><meshStandardMaterial color="#f8fafc" metalness={1} roughness={0.1} side={THREE.DoubleSide} /></mesh>
    </group>
    <mesh position={[0, H + 0.2, 0]}><sphereGeometry args={[0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.9} transparent opacity={0.7} roughness={0.08} clearcoat={1} /></mesh>
    <mesh position={[0, H + 0.75, 0]}><cylinderGeometry args={[0.012, 0.02, 0.5, 5]} /><Mat m={M.steel} /></mesh>
  </group>;
}

function Ramp() {
  return <group>
    <mesh position={[0, 0.12, 0]}><boxGeometry args={[CELL * 0.96, 0.24, 2.4]} /><meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.2} /></mesh>
    {[-1.1, 1.1].map((z) => <mesh key={z} position={[0, 0.45, z]}><boxGeometry args={[CELL * 0.96, 0.1, 0.1]} /><meshStandardMaterial {...M.glow('#38bdf8')} /></mesh>)}
    {[-1.6, 0, 1.6].map((x) => <mesh key={x} position={[x, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.5, 1.6]} /><meshBasicMaterial color="#0ea5e9" /></mesh>)}
  </group>;
}

function Rescue({ motion }) {
  const ring = useRef();
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const t = motion ? (clock.elapsedTime % 1.6) / 1.6 : 0.5;
    ring.current.scale.setScalar(0.6 + t * 1.8);
    ring.current.material.opacity = 0.8 * (1 - t);
  });
  return <group>
    <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.1, 0.1, 2.8, 8]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0.6, 2.4, 0]}><boxGeometry args={[1.1, 0.7, 0.05]} /><meshStandardMaterial color="#f97316" emissive="#9a3412" /></mesh>
    <mesh position={[0, 3, 0]}><sphereGeometry args={[0.25, 12, 8]} /><meshStandardMaterial {...M.glow('#f97316')} /></mesh>
    <mesh ref={ring} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1, 1.2, 32]} /><meshBasicMaterial color="#f97316" transparent opacity={0.6} /></mesh>
    {[-1, 0, 1].map((x) => <mesh key={x} position={[x * 0.9 - 0.4, 0.55, -1]}><capsuleGeometry args={[0.25, 0.5, 4, 8]} /><meshStandardMaterial color="#fde68a" /></mesh>)}
  </group>;
}

function Pump({ motion }) {
  const wheel = useRef();
  useFrame((_, dt) => { if (motion && wheel.current) wheel.current.rotation.z += dt * 2; });
  return <group>
    <mesh position={[0, 0.7, 0]}><boxGeometry args={[2, 1.4, 1.6]} /><Mat m={M.dark} /></mesh>
    <mesh position={[-1.4, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.3, 0.3, 1, 10]} /><meshStandardMaterial color="#38bdf8" /></mesh>
    <group ref={wheel} position={[0, 1.4, 0.82]}>
      {[0, 1, 2, 3].map((i) => <mesh key={i} rotation={[0, 0, i * Math.PI / 4]}><boxGeometry args={[1.1, 0.1, 0.05]} /><Mat m={M.lime} /></mesh>)}
    </group>
  </group>;
}

/** Wind sensor: a mast with three spinning cups and a wind vane. */
function Anemometer({ motion }) {
  const cups = useRef();
  useFrame((_, dt) => { if (motion && cups.current) cups.current.rotation.y += dt * 3; });
  return <group>
    <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.5, 0.6, 0.2, 12]} /><Mat m={CONCRETE} /></mesh>
    <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.06, 0.08, 3, 8]} /><Mat m={M.steel} /></mesh>
    <group ref={cups} position={[0, 3.1, 0]}>
      {[0, 1, 2].map((i) => <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
        <mesh position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.8, 5]} /><Mat m={M.steel} /></mesh>
        <mesh position={[0.8, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat m={SAFETY} /></mesh>
      </group>)}
      <mesh><sphereGeometry args={[0.1, 8, 6]} /><Mat m={M.dark} /></mesh>
    </group>
    <group position={[0, 2.5, 0]}>
      <mesh position={[0.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 0.7, 5]} /><Mat m={M.steel} /></mesh>
      <mesh position={[0.72, 0, 0]}><boxGeometry args={[0.04, 0.25, 0.3]} /><Mat m={M.lime} /></mesh>
    </group>
  </group>;
}

/** Rain gauge: a funnel on a short post over a clear measuring tube. */
function Gauge() {
  return <group>
    <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.5, 0.5, 0.1, 12]} /><Mat m={CONCRETE} /></mesh>
    <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.18, 0.18, 1.2, 12]} /><Mat m={M.glass} /></mesh>
    <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.16, 0.16, 0.7, 12]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.7} /></mesh>
    <mesh position={[0, 1.45, 0]}><cylinderGeometry args={[0.45, 0.18, 0.4, 14, 1, true]} /><meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.3} side={THREE.DoubleSide} /></mesh>
    {[0.35, 0.6, 0.85].map((y) => <mesh key={y} position={[0, y, 0.185]}><boxGeometry args={[0.12, 0.02, 0.01]} /><Mat m={M.dark} /></mesh>)}
  </group>;
}

const LOOKS = {
  corridor: Corridor, pod: Pod, battery: Battery, dome: Dome, solar: Solar, greenhouse: Greenhouse, spire: Spire,
  pool: Pool, seeder: Seeder, scanner: Scanner, lab: Lab, deflector: Deflector, shield: Shield, garage: Garage,
  workshop: Workshop, tower: Tower, innovation: Innovation, monument: Monument, garden: Garden, turbine: Turbine,
  tank: Tank, mast: Mast, crates: Crates, observatory: Observatory, geo: Geo, pad: Pad,
  shelter: Shelter, truss: Truss, alarm: Alarm, ramp: Ramp, rescue: Rescue, rod: Rod, clinic: Clinic, pump: Pump, probe: Probe,
  anemometer: Anemometer, gauge: Gauge
};

/**
 * One part, by id. `status` (from layoutStatus) drives corridor arms and status lights,
 * `rot` + `windFrom` put the storm frame's deflector on the windward face, `wind` (1 = normal)
 * speeds up turbine blades in a storm test.
 */
export function PartModel({ partId, motion = false, status = null, rot = 0, windFrom = null, wind = 1 }) {
  const part = partById(partId);
  const Look = part && LOOKS[part.look];
  return Look ? <Look motion={motion} status={status} rot={rot} windFrom={windFrom} wind={wind} /> : null;
}

/** Springy ease for the drop-in: overshoots a little, then settles (easeOutBack). */
export const dropInScale = (t) => {
  const k = Math.min(1, Math.max(0, t));
  const c1 = 1.70158, c3 = c1 + 1;
  return 0.55 + 0.45 * (1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2);
};
export const DROP_IN_SECONDS = 0.22;

/** A placed part that springs into place once, when it is first put down. */
function Placed({ animate, children, ...props }) {
  const ref = useRef();
  const anim = useRef(animate ? 0 : 1);
  useFrame((_, dt) => {
    if (anim.current >= 1 || !ref.current) return;
    anim.current = Math.min(1, anim.current + dt / DROP_IN_SECONDS);
    const s = dropInScale(anim.current);
    ref.current.scale.set(s, s, s);
    ref.current.position.y = (1 - anim.current) * 0.8;
  });
  return <group {...props}><group ref={ref} scale={animate ? 0.55 : 1}>{children}</group></group>;
}

/**
 * A learner's base, on the Build Bay grid or on a planet surface. `anchor` is the pad's world
 * position; `groundAt(x, z)` lifts each part onto the terrain; `scale` lets small scenes shrink
 * the base. `powered` (made ≥ used) and joining to the pad light the parts lime or amber.
 * `dropIn` springs newly placed parts in (only with motion, never under Calm visuals).
 */
export function BaseLayout3D({ items = [], anchor = [0, 0, 0], groundAt = null, scale = 1, motion = false, powered = true, windFrom = null, wind = 1, dropIn = false }) {
  const [ax, ay, az] = anchor;
  const at = (x, z) => {
    const [dx, dz] = cellToWorld(x, z);
    const wx = ax + dx * scale, wz = az + dz * scale;
    const gy = groundAt ? Math.max(groundAt(wx, wz), ay) : ay;
    return [wx, gy, wz];
  };
  const layout = useMemo(() => layoutStatus(items, { powered }), [items, powered]);
  // Keys present on the previous render: only parts that are new since then spring in.
  const prev = useRef(null);
  const seen = prev.current;
  useEffect(() => { prev.current = new Set(items.map((it) => `${it.x},${it.z}`)); });
  return <group>
    <group position={at(4, 4)} scale={scale}><HomePad motion={motion} /></group>
    {items.map((it) => {
      const k = `${it.x},${it.z}`;
      return <Placed key={k} animate={Boolean(dropIn && seen && !seen.has(k))} position={at(it.x, it.z)} rotation={[0, (it.rot || 0) * (Math.PI / 2), 0]} scale={scale}>
        <PartModel partId={it.partId} motion={motion} status={layout.statusAt(it)} rot={it.rot || 0} windFrom={windFrom} wind={wind} />
      </Placed>;
    })}
  </group>;
}

export const PART_LOOKS = Object.keys(LOOKS);
export const ALL_PART_IDS = BUILD_PARTS.map((p) => p.id);
