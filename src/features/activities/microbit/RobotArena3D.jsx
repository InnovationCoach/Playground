/**
 * The live 3D test arena: a four-wheel micro:bit rover with spinning wheels
 * and a working 5x5 LED face, its trail, the target zone and obstacles.
 * It reads the running simulation every frame through getState(), so React
 * does not re-render 60 times a second.
 *
 * Units: 1 world unit = 10 cm. Arena y (north) maps to world -z.
 */
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { currentPixels, distanceAhead, heightAt, pitchAt, ROBOT_RADIUS_CM } from './robotSim.js';

const S = 0.1;
const MAX_TRAIL = 1500;

function toWorld(arena, x, y) { return [(x - arena.width / 2) * S, (arena.height / 2 - y) * S]; }

function Floor({ arena }) {
  const w = arena.width * S; const h = arena.height * S;
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(Math.max(w, h), Math.round(Math.max(w, h)), '#3b4a63', '#24314a');
    g.position.y = 0.002;
    return g;
  }, [w, h]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#1b2638" roughness={0.95} />
      </mesh>
      <group scale={[w / Math.max(w, h), 1, h / Math.max(w, h)]}><primitive object={grid} /></group>
      {[[0, -h / 2 - 0.1, w + 0.4, 0.2], [0, h / 2 + 0.1, w + 0.4, 0.2], [-w / 2 - 0.1, 0, 0.2, h], [w / 2 + 0.1, 0, 0.2, h]].map(([x, z, sx, sz], k) => (
        <mesh key={k} position={[x, 0.15, z]} castShadow receiveShadow>
          <boxGeometry args={[sx, 0.3, sz]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Zone({ arena, zone, tone = '#22c55e' }) {
  const ref = useRef();
  useFrame(({ clock }) => { if (ref.current) ref.current.material.opacity = 0.28 + 0.12 * Math.sin(clock.elapsedTime * 3); });
  const [cx, cz] = toWorld(arena, zone.x + zone.w / 2, zone.y + zone.h / 2);
  return (
    <group position={[cx, 0.01, cz]}>
      <mesh ref={ref} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[zone.w * S, zone.h * S]} />
        <meshBasicMaterial color={tone} transparent opacity={0.35} />
      </mesh>
      <lineSegments rotation-x={-Math.PI / 2} position-y={0.005}>
        <edgesGeometry args={[new THREE.PlaneGeometry(zone.w * S, zone.h * S)]} />
        <lineBasicMaterial color={tone} />
      </lineSegments>
    </group>
  );
}

function Obstacle({ arena, o }) {
  const [cx, cz] = toWorld(arena, o.x + o.w / 2, o.y + o.h / 2);
  const crate = o.kind === 'crate';
  const height = crate ? 0.9 : 0.6;
  return (
    <mesh position={[cx, height / 2, cz]} castShadow receiveShadow>
      <boxGeometry args={[o.w * S, height, o.h * S]} />
      <meshStandardMaterial color={crate ? '#a16207' : '#475569'} roughness={0.8} />
    </mesh>
  );
}

/** A ramp up to a flat top that reaches the far wall. */
function Ramp({ arena }) {
  const { ramp } = arena;
  const w = ramp.w * S, d = arena.height * S, h = heightAt(arena, arena.width) * S;
  const wedge = useMemo(() => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h)]);
    return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  }, [w, d, h]);
  useEffect(() => () => wedge.dispose(), [wedge]);
  const [left] = toWorld(arena, ramp.x, 0);
  const right = (arena.width / 2) * S, top = right - left - w;
  return (
    <group>
      <mesh geometry={wedge} position={[left, 0.004, -d / 2]} castShadow receiveShadow>
        <meshStandardMaterial color="#5b6b8c" roughness={0.9} />
      </mesh>
      <mesh position={[right - top / 2, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[top, h, d]} />
        <meshStandardMaterial color="#7c8db0" roughness={0.9} />
      </mesh>
      <mesh position={[right + 0.1, h + 0.15, 0]} castShadow>
        <boxGeometry args={[0.2, 0.3, d]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Trail({ arena, getState }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  useFrame(() => {
    const st = getState();
    const pts = st?.trail || [];
    const n = Math.min(pts.length, MAX_TRAIL);
    const start = pts.length - n;
    const arr = geom.attributes.position.array;
    for (let k = 0; k < n; k += 1) {
      const [x, z] = toWorld(arena, pts[start + k].x, pts[start + k].y);
      arr[k * 3] = x; arr[k * 3 + 1] = 0.03 + heightAt(arena, pts[start + k].x) * S; arr[k * 3 + 2] = z;
    }
    geom.attributes.position.needsUpdate = true;
    geom.setDrawRange(0, n);
  });
  return (
    <line geometry={geom}>
      <lineBasicMaterial color="#38bdf8" linewidth={2} />
    </line>
  );
}

const WHEELS = [['FL', 0.45, -0.5], ['FR', 0.45, 0.5], ['RL', -0.45, -0.5], ['RR', -0.45, 0.5]];

function Rover({ arena, getState, sensor }) {
  const beam = useRef();
  const body = useRef();
  const wheels = useRef({});
  const leds = useRef([]);
  const spin = useRef({ FL: 0, FR: 0, RL: 0, RR: 0 });
  const ledMat = useMemo(() => Array.from({ length: 25 }, () => new THREE.MeshStandardMaterial({ color: '#3a0d0d', emissive: '#ff2a2a', emissiveIntensity: 0 })), []);

  useFrame((_, dt) => {
    const st = getState();
    if (!body.current) return;
    const r = st?.robot || arena.start; // before the first run, wait at the start
    const [x, z] = toWorld(arena, r.x, r.y);
    body.current.position.set(x, heightAt(arena, r.x) * S, z);
    body.current.rotation.set(0, r.heading, pitchAt(arena, r));
    if (beam.current) {
      const reach = Math.max(0.01, distanceAhead(arena, r) * S);
      beam.current.scale.x = reach;
      beam.current.position.x = ROBOT_RADIUS_CM * S + reach / 2;
    }
    if (!st) return;
    // Left wheels are on world -z of the rover (its left when facing +x).
    WHEELS.forEach(([id]) => {
      spin.current[id] -= (st.wheel?.[id] || 0) * dt * 9;
      if (wheels.current[id]) wheels.current[id].rotation.z = spin.current[id];
    });
    const px = currentPixels(st);
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        ledMat[row * 5 + col].emissiveIntensity = (px[row][col] / 9) * 2.4;
      }
    }
    body.current.children[0].material.color.set(r.crashed ? '#ef4444' : '#f59e0b');
  });

  return (
    <group ref={body}>
      <mesh position={[0, 0.32, 0]} castShadow>
        <boxGeometry args={[1.25, 0.28, 0.82]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.45} metalness={0.15} />
      </mesh>
      {/* front bumper shows which way is forward */}
      <mesh position={[0.66, 0.26, 0]} castShadow>
        <boxGeometry args={[0.08, 0.16, 0.86]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {sensor === 'distance' && (
        <>
          {[-0.14, 0.14].map((z) => (
            <mesh key={z} position={[0.72, 0.42, z]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.1, 0.1, 0.12, 20]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
            </mesh>
          ))}
          <mesh ref={beam} position={[1, 0.42, 0]}>
            <boxGeometry args={[1, 0.03, 0.03]} />
            <meshBasicMaterial color="#a3e635" transparent opacity={0.7} />
          </mesh>
        </>
      )}
      {WHEELS.map(([id, x, z]) => (
        <group key={id} position={[x, 0.22, z * 1.12]} ref={(el) => { wheels.current[id] = el; }}>
          <mesh rotation-x={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.14, 20]} />
            <meshStandardMaterial color="#111827" roughness={0.9} />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <boxGeometry args={[0.36, 0.16, 0.06]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
        </group>
      ))}
      {/* micro:bit board with its 5x5 LED face, facing up */}
      <group position={[0.02, 0.48, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.62, 0.04, 0.5]} />
          <meshStandardMaterial color="#1f2937" roughness={0.5} />
        </mesh>
        {ledMat.map((m, k) => {
          const row = Math.floor(k / 5); const col = k % 5;
          // the display's top row points to the rover's front (+x)
          return (
            <mesh key={k} material={m} position={[0.2 - row * 0.1, 0.03, -0.2 + col * 0.1]} ref={(el) => { leds.current[k] = el; }}>
              <boxGeometry args={[0.05, 0.02, 0.05]} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function StartMarker({ arena }) {
  const [x, z] = toWorld(arena, arena.start.x, arena.start.y);
  return (
    <mesh position={[x, 0.008, z]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.72, 0.8, 40]} />
      <meshBasicMaterial color="#e2e8f0" transparent opacity={0.55} />
    </mesh>
  );
}

/** Moves the camera back on narrow screens, so the whole arena width is in view. */
function FitArena({ arena, span }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const base = new THREE.Vector3(0, span * 0.6, span * 0.52);
    const half = Math.tan((camera.fov * Math.PI) / 360) * aspect;
    // The near edge is closer to the camera than the middle, so allow for the arena's depth.
    const needed = ((arena.width / 2 + 6) * S) / half + (arena.height / 2) * S * (base.z / base.length());
    camera.position.copy(base).setLength(Math.max(base.length(), needed));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, aspect, arena, span]);
  return null;
}

export default function RobotArena3D({ arena, getState, sensor }) {
  const span = Math.max(arena.width, arena.height * 1.4) * S;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0, span * 0.6, span * 0.52], fov: 42 }} gl={{ antialias: true }}>
      <color attach="background" args={['#0b1220']} />
      <hemisphereLight args={['#dbeafe', '#0f172a', 0.7]} />
      <directionalLight position={[6, 12, 6]} intensity={1.3} castShadow shadow-mapSize={[1024, 1024]} />
      <FitArena arena={arena} span={span} />
      <Floor arena={arena} />
      <StartMarker arena={arena} />
      {arena.ramp && <Ramp arena={arena} />}
      {arena.zone && <Zone arena={arena} zone={arena.zone} />}
      {(arena.obstacles || []).map((o, k) => <Obstacle key={k} arena={arena} o={o} />)}
      <Trail arena={arena} getState={getState} />
      <Rover arena={arena} getState={getState} sensor={sensor} />
      <OrbitControls enablePan={false} minDistance={4} maxDistance={span * 4} maxPolarAngle={Math.PI / 2.15} target={[0, 0, 0]} />
    </Canvas>
  );
}
