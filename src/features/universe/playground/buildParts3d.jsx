import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILD_PARTS, CELL, cellToWorld, partById } from './buildBay.js';

/**
 * Low-poly 3D models for Build Bay parts. One plot is CELL (4.5) units square; every
 * model fits inside about 4 × 4 units and rests on y = 0. Shared by the Build Bay grid
 * and the planet surface so what a learner builds is exactly what they see on landing.
 * Animation (turbine blades, beacon pulse) runs only when `motion` is true.
 */

const M = {
  hull: { color: '#e2e8f0', metalness: 0.35, roughness: 0.4 },
  dark: { color: '#334155', metalness: 0.4, roughness: 0.5 },
  steel: { color: '#94a3b8', metalness: 0.6, roughness: 0.35 },
  lime: { color: '#96d700', emissive: '#3c5a00', roughness: 0.5 },
  glass: { color: '#b8f0ff', transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.1 },
  panel: { color: '#1e3a8a', metalness: 0.7, roughness: 0.2 },
  glow: (c) => ({ color: c, emissive: c, emissiveIntensity: 1.4 })
};
const Mat = ({ m }) => <meshStandardMaterial {...m} />;
const CONCRETE = { color: '#a8a29e', roughness: 0.95, metalness: 0 };
const GUNMETAL = { color: '#3f4855', metalness: 0.75, roughness: 0.38 };
const SAFETY = { color: '#e2661c', metalness: 0.45, roughness: 0.42 };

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

function Corridor() {
  return <group>
    <mesh position={[0, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.8, 0.8, CELL, 12, 1]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.8, 0.8, CELL, 12, 1]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 0.06, 0]}><boxGeometry args={[CELL * 0.98, 0.12, CELL * 0.98]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 1.72, 0]}><boxGeometry args={[0.5, 0.06, 0.5]} /><Mat m={M.lime} /></mesh>
  </group>;
}

function Pod() {
  return <group>
    <mesh position={[0, 1.3, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[1.1, 1.8, 6, 14]} /><Mat m={M.hull} /></mesh>
    {[-0.9, 0, 0.9].map((x) => <mesh key={x} position={[x, 1.6, 1.02]}><circleGeometry args={[0.22, 14]} /><meshStandardMaterial {...M.glow('#7dd3fc')} /></mesh>)}
    <mesh position={[0, 0.15, 0]}><boxGeometry args={[3.4, 0.3, 2]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Battery() {
  return <group>
    {[-1, 0, 1].map((x) => <group key={x} position={[x * 1.15, 0, 0]}>
      <mesh position={[0, 1, 0]}><boxGeometry args={[0.95, 2, 1.8]} /><Mat m={M.dark} /></mesh>
      <mesh position={[0, 1.5, 0.91]}><boxGeometry args={[0.6, 0.6, 0.02]} /><meshStandardMaterial {...M.glow('#96d700')} /></mesh>
    </group>)}
  </group>;
}

function Dome({ tint = '#b8f0ff' }) {
  return <group>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[2.05, 2.15, 0.5, 20]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 0.5, 0]}><sphereGeometry args={[1.95, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={tint} transparent opacity={0.55} roughness={0.08} metalness={0.15} /></mesh>
    <mesh position={[0, 0.5, 0]}><sphereGeometry args={[1.97, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#e2e8f0" wireframe transparent opacity={0.35} /></mesh>
    <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.5, 0.5, 0.8, 10]} /><meshStandardMaterial color="#22c55e" roughness={0.9} /></mesh>
  </group>;
}

function Solar() {
  return <group>
    {[-0.95, 0.95].map((z) => <group key={z} position={[0, 0, z]}>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.07, 0.07, 1.2, 6]} /><Mat m={M.steel} /></mesh>
      <mesh position={[0, 1.25, 0]} rotation={[-0.45, 0, 0]}><boxGeometry args={[3.8, 0.08, 1.6]} /><Mat m={M.panel} /></mesh>
    </group>)}
  </group>;
}

function Greenhouse() {
  return <group>
    <mesh position={[0, 0.12, 0]}><boxGeometry args={[3.8, 0.24, 2.6]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 0.25, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}><cylinderGeometry args={[1.25, 1.25, 3.7, 16, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#d9f99d" transparent opacity={0.45} side={THREE.DoubleSide} roughness={0.1} /></mesh>
    {[-1.2, 0, 1.2].map((x) => <mesh key={x} position={[x, 0.55, 0]}><boxGeometry args={[0.9, 0.5, 1.8]} /><meshStandardMaterial color="#16a34a" roughness={0.9} /></mesh>)}
  </group>;
}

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

function Lab() {
  return <group>
    <mesh position={[0, 1, 0]}><boxGeometry args={[3.6, 2, 2.6]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 2.02, 0]}><boxGeometry args={[3.62, 0.06, 2.62]} /><Mat m={M.lime} /></mesh>
    <mesh position={[0.9, 2.35, 0]}><cylinderGeometry args={[0.6, 0.75, 0.6, 12]} /><meshStandardMaterial color="#5cc8d7" emissive="#1c7a8c" emissiveIntensity={0.8} /></mesh>
    <mesh position={[0, 1.2, 1.31]}><boxGeometry args={[2.4, 0.5, 0.02]} /><meshStandardMaterial {...M.glow('#7dd3fc')} /></mesh>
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

function Garage() {
  return <group>
    <mesh position={[0, 1.1, 0]}><boxGeometry args={[3.6, 2.2, 3]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 0.9, 1.51]}><boxGeometry args={[2.4, 1.7, 0.04]} /><Mat m={M.dark} /></mesh>
    {[0.3, 0.7, 1.1, 1.5].map((y) => <mesh key={y} position={[0, y, 1.54]}><boxGeometry args={[2.3, 0.05, 0.02]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[1.4, 2.35, 1.2]}><sphereGeometry args={[0.15, 8, 6]} /><meshStandardMaterial {...M.glow('#f97316')} /></mesh>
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

function Turbine({ motion }) {
  const rotor = useRef();
  useFrame((_, dt) => { if (motion && rotor.current) rotor.current.rotation.z += dt * 1.6; });
  return <group>
    <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.12, 0.25, 6, 10]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 6.1, 0.1]}><boxGeometry args={[0.4, 0.4, 0.9]} /><Mat m={M.hull} /></mesh>
    <group ref={rotor} position={[0, 6.1, 0.6]}>
      {[0, 1, 2].map((i) => <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0]}>
        <boxGeometry args={[0.22, 3.4, 0.05]} /><meshStandardMaterial color="#f8fafc" />
      </mesh>)}
      <mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.18, 0.4, 8]} /><Mat m={M.lime} /></mesh>
    </group>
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

function Pad() {
  return <group>
    <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[2.1, 2.1, 0.24, 6]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.2, 1.45, 6]} /><meshBasicMaterial color="#facc15" /></mesh>
    <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.25, 6]} /><meshBasicMaterial color="#facc15" /></mesh>
  </group>;
}

/* ---------- crew mission kit looks ---------- */

const SHELL = { color: '#e07b24', roughness: 0.48, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.35 };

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

function IBeam({ x1, y1, x2, y2 }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  return <group position={[(x1 + x2) / 2, (y1 + y2) / 2, 0]} rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1)]}>
    <mesh><boxGeometry args={[len, 0.14, 0.04]} /><Mat m={SAFETY} /></mesh>
    {[-0.07, 0.07].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[len, 0.03, 0.16]} /><Mat m={SAFETY} /></mesh>)}
  </group>;
}

function Truss() {
  // A braced wind wall: steel columns, I-beam chords, triangle bracing and a wind mesh, on footings.
  const bottom = 0.5, top = 2.55;
  const nodes = [-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8];
  const diag = nodes.slice(0, -1).map((x, i) => (i % 2 ? [x, top, nodes[i + 1], bottom] : [x, bottom, nodes[i + 1], top]));
  const joints = nodes.flatMap((x, i) => [[x, i % 2 ? top : bottom]]);
  return <group>
    <mesh position={[0, 0.14, 0]}><boxGeometry args={[4.1, 0.28, 0.9]} /><Mat m={CONCRETE} /></mesh>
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
    {/* wind mesh behind the frame */}
    <mesh position={[0, (top + bottom) / 2, -0.14]}><planeGeometry args={[3.7, top - bottom]} /><meshStandardMaterial color="#1f2937" transparent opacity={0.55} roughness={0.9} side={THREE.DoubleSide} /></mesh>
    {/* raking back braces to the footing */}
    {[-1.2, 1.2].map((x) => <Strut key={x} from={[x, top - 0.1, -0.08]} to={[x, 0.3, -1.25]} radius={0.06} m={SAFETY} />)}
    {[-1.2, 1.2].map((x) => <mesh key={`f${x}`} position={[x, 0.15, -1.25]}><boxGeometry args={[0.4, 0.3, 0.4]} /><Mat m={CONCRETE} /></mesh>)}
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

function Rod({ motion }) {
  const spark = useRef();
  useFrame(({ clock }) => { if (spark.current) spark.current.material.emissiveIntensity = motion ? 1 + Math.abs(Math.sin(clock.elapsedTime * 7)) * 2 : 1.4; });
  return <group>
    <mesh position={[0, 3.5, 0]}><cylinderGeometry args={[0.06, 0.14, 7, 8]} /><Mat m={M.steel} /></mesh>
    <mesh ref={spark} position={[0, 7.1, 0]}><coneGeometry args={[0.16, 0.5, 8]} /><meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.4} /></mesh>
    <mesh position={[0, -0.6, 0]}><cylinderGeometry args={[0.05, 0.05, 1.4, 6]} /><meshStandardMaterial color="#b45309" /></mesh>
    <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.3, 0.9, 16]} /><meshStandardMaterial color="#78350f" /></mesh>
    <mesh position={[0.8, 0.4, 0]}><boxGeometry args={[0.6, 0.8, 0.6]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Clinic() {
  return <group>
    <mesh position={[0, 1.1, 0]}><boxGeometry args={[3.2, 2.2, 2.6]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
    <mesh position={[0, 2.35, 0]}><boxGeometry args={[3.4, 0.3, 2.8]} /><Mat m={M.steel} /></mesh>
    <group position={[0, 1.4, 1.32]}>
      <mesh><boxGeometry args={[0.9, 0.28, 0.04]} /><meshStandardMaterial {...M.glow('#ef4444')} /></mesh>
      <mesh><boxGeometry args={[0.28, 0.9, 0.04]} /><meshStandardMaterial {...M.glow('#ef4444')} /></mesh>
    </group>
    <mesh position={[1.2, 0.6, 1.32]}><boxGeometry args={[0.6, 1.2, 0.04]} /><meshStandardMaterial {...M.glow('#7dd3fc')} /></mesh>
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

function Probe() {
  return <group>
    <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.08, 0.08, 1.8, 8]} /><Mat m={M.steel} /></mesh>
    <mesh position={[0, 1.9, 0]}><boxGeometry args={[0.6, 0.4, 0.3]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 1.9, 0.16]}><planeGeometry args={[0.45, 0.25]} /><meshStandardMaterial {...M.glow('#22c55e')} /></mesh>
    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 18]} /><meshStandardMaterial color="#5b3a1e" roughness={1} /></mesh>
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

/** One part, by id. */
export function PartModel({ partId, motion = false }) {
  const part = partById(partId);
  const Look = part && LOOKS[part.look];
  return Look ? <Look motion={motion} /> : null;
}

/** The central landing pad every base grows from, with a parked lander. */
export function HomePad() {
  return <group>
    <Pad />
    <mesh position={[0, 1.1, 0]}><coneGeometry args={[0.9, 1.6, 8]} /><Mat m={M.hull} /></mesh>
    {[0, 1, 2, 3].map((i) => <mesh key={i} position={[Math.cos(i * Math.PI / 2 + 0.78) * 0.9, 0.5, Math.sin(i * Math.PI / 2 + 0.78) * 0.9]} rotation={[0, 0, 0]}>
      <cylinderGeometry args={[0.06, 0.06, 0.8, 5]} /><Mat m={M.steel} /></mesh>)}
  </group>;
}

/**
 * A learner's saved base, placed on a planet surface. `anchor` is the pad's world
 * position; `groundAt(x, z)` lifts each part onto the terrain; `scale` lets small
 * scenes shrink the base.
 */
export function BaseLayout3D({ items = [], anchor = [0, 0, 0], groundAt = null, scale = 1, motion = false }) {
  const [ax, ay, az] = anchor;
  const at = (x, z) => {
    const [dx, dz] = cellToWorld(x, z);
    const wx = ax + dx * scale, wz = az + dz * scale;
    const gy = groundAt ? Math.max(groundAt(wx, wz), ay) : ay;
    return [wx, gy, wz];
  };
  return <group>
    <group position={at(4, 4)} scale={scale}><HomePad /></group>
    {items.map((it) => <group key={`${it.x},${it.z}`} position={at(it.x, it.z)} rotation={[0, (it.rot || 0) * (Math.PI / 2), 0]} scale={scale}>
      <PartModel partId={it.partId} motion={motion} />
    </group>)}
  </group>;
}

export const PART_LOOKS = Object.keys(LOOKS);
export const ALL_PART_IDS = BUILD_PARTS.map((p) => p.id);
