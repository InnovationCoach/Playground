import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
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
  return <group>
    <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[1.4, 1.4, 2.8, 18]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 2.85, 0]}><sphereGeometry args={[1.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat m={M.hull} /></mesh>
    <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[1.42, 1.42, 0.3, 18]} /><meshStandardMaterial color="#38bdf8" emissive="#0369a1" emissiveIntensity={0.5} /></mesh>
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

function Shelter() {
  return <group>
    <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[1.9, 2, 0.3, 8]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 0.3, 0]}><sphereGeometry args={[1.75, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#f59e0b" roughness={0.6} metalness={0.2} /></mesh>
    {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[Math.cos(i * Math.PI / 3) * 1.55, 0.9, Math.sin(i * Math.PI / 3) * 1.55]} rotation={[0, -i * Math.PI / 3, 0]}>
      <boxGeometry args={[0.08, 1.2, 0.5]} /><Mat m={M.steel} /></mesh>)}
    <mesh position={[0, 0.8, 1.62]}><boxGeometry args={[0.8, 1, 0.12]} /><Mat m={M.dark} /></mesh>
    <mesh position={[0, 2.08, 0]}><sphereGeometry args={[0.16, 8, 6]} /><meshStandardMaterial {...M.glow('#7dd3fc')} /></mesh>
  </group>;
}

function Truss() {
  // A braced triangle wall: three triangles in a row.
  const beams = [];
  for (let i = 0; i < 3; i += 1) {
    const x0 = -1.8 + i * 1.2;
    beams.push([[x0, 0.2], [x0 + 0.6, 2.4]], [[x0 + 0.6, 2.4], [x0 + 1.2, 0.2]]);
  }
  beams.push([[-1.8, 0.2], [1.8, 0.2]], [[-1.2, 2.4], [1.2, 2.4]]);
  return <group>
    {beams.map(([[x1, y1], [x2, y2]], i) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      return <mesh key={i} position={[(x1 + x2) / 2, (y1 + y2) / 2, 0]} rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1)]}>
        <boxGeometry args={[len, 0.16, 0.16]} /><meshStandardMaterial color="#f97316" metalness={0.5} roughness={0.4} />
      </mesh>;
    })}
    <mesh position={[0, 0.06, 0]}><boxGeometry args={[4, 0.12, 0.8]} /><Mat m={M.dark} /></mesh>
  </group>;
}

function Alarm({ motion }) {
  const light = useRef();
  useFrame(({ clock }) => { if (motion && light.current) light.current.rotation.y = clock.elapsedTime * 4; });
  return <group>
    <mesh position={[0, 2, 0]}><cylinderGeometry args={[0.12, 0.2, 4, 8]} /><Mat m={M.steel} /></mesh>
    <group ref={light} position={[0, 4.2, 0]}>
      <mesh><cylinderGeometry args={[0.45, 0.45, 0.5, 14]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} transparent opacity={0.85} /></mesh>
      <mesh position={[0.5, 0, 0]}><boxGeometry args={[0.5, 0.1, 0.1]} /><meshStandardMaterial {...M.glow('#fde047')} /></mesh>
    </group>
    <mesh position={[0, 3.2, 0.25]}><coneGeometry args={[0.35, 0.5, 10, 1, true]} /><meshStandardMaterial color="#e2e8f0" side={THREE.DoubleSide} /></mesh>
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

const LOOKS = {
  corridor: Corridor, pod: Pod, battery: Battery, dome: Dome, solar: Solar, greenhouse: Greenhouse, spire: Spire,
  pool: Pool, seeder: Seeder, scanner: Scanner, lab: Lab, deflector: Deflector, shield: Shield, garage: Garage,
  workshop: Workshop, tower: Tower, innovation: Innovation, monument: Monument, garden: Garden, turbine: Turbine,
  tank: Tank, mast: Mast, crates: Crates, observatory: Observatory, geo: Geo, pad: Pad,
  shelter: Shelter, truss: Truss, alarm: Alarm, ramp: Ramp, rescue: Rescue, rod: Rod, clinic: Clinic, pump: Pump, probe: Probe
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
