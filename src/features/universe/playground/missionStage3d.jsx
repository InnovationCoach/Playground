import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { PartModel, StudioLook } from './buildParts3d.jsx';
import { CREW_ROLES } from './crewMissions.js';

/**
 * Mission Stage: a small 3D scene at the top of the Crew Deck.
 *  - Six role stations stand in a ring, one colour per role.
 *  - Each time a role finishes its work, its station lights up, sends a beam to the
 *    middle, and one piece of the mission build appears there.
 *  - Success: every beam on and a burst of light. Failure: the roles that were wrong flash red.
 * With motion off (reduced motion) the scene renders once and holds still.
 */

export const ROLE_COLORS = {
  engineer: '#f59e0b', scientist: '#22c55e', medic: '#f43f5e', technologist: '#22d3ee',
  designer: '#f472b6', navigator: '#60a5fa', envoy: '#a78bfa'
};

// The build that assembles in the middle: one piece per role, in role order.
const STAGE_BUILDS = {
  'crew-storm-shelter': [['shelter-pod', -3.2, -3.2], ['shelter-pod', 3.2, -3.2], ['rain-tank', 0, 3.4], ['storm-alarm', 0, 0], ['shelter-pod', -3.2, 3.2], ['storm-frame', 0, -6.2], ['shelter-pod', 3.2, 3.2]],
  'crew-greenhouse-colony': [['greenhouse-module', -4.4, 0], ['irrigation-tank', 0, -4.4], ['greenhouse-module', 4.4, -4.6], ['soil-probe', 0, 0], ['greenhouse-module', 4.4, 0], ['solar-float-array', 0, 4.6], ['greenhouse-module', -4.4, -4.6]],
  'crew-ice-rescue': [['rescue-ramp', -4.5, 3], ['rescue-ramp', 0, 3], ['shelter-pod', 0, -2], ['sled-depot', -4.5, -2], ['rescue-ramp', 4.5, 3], ['rescue-ramp', 4.5, -1.5], ['rescue-beacon', 4.5, -6]],
  'crew-storm-grid': [['grid-turbine', -4, -4], ['grid-battery', 4, -4], ['clinic', 0, 5.2], ['lightning-rod', 0, -5], ['clinic', -4, 3.5], ['grid-turbine', 4, 3.5], ['water-pump', 0, 1]]
};

const GROUND = { ocean: '#1d4e5f', basalt: '#3a2a26', ice: '#9fb8cf' };
const SKY = { ocean: '#0b2740', basalt: '#22110e', ice: '#13253d' };

/** A small 3D emblem for each role, drawn in one shared material so its glow can follow the status. */
function RoleIcon({ roleId, mat }) {
  const m = { material: mat };
  switch (roleId) {
    case 'engineer': return <group>
      <mesh {...m}><torusGeometry args={[0.42, 0.14, 10, 28]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} {...m} position={[Math.cos(i * Math.PI / 4) * 0.6, Math.sin(i * Math.PI / 4) * 0.6, 0]} rotation={[0, 0, i * Math.PI / 4]}><boxGeometry args={[0.22, 0.2, 0.24]} /></mesh>)}
      <mesh {...m} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.14, 0.14, 0.34, 16]} /></mesh>
    </group>;
    case 'scientist': return <group position={[0, -0.1, 0]}>
      <mesh {...m} position={[0, -0.22, 0]}><sphereGeometry args={[0.46, 24, 18]} /></mesh>
      <mesh {...m} position={[0, 0.38, 0]}><cylinderGeometry args={[0.13, 0.16, 0.6, 16]} /></mesh>
      <mesh {...m} position={[0, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.16, 0.05, 8, 20]} /></mesh>
      {[[0.22, 0.95, 0.08], [-0.12, 1.15, 0.06], [0.08, 1.35, 0.045]].map(([x, y, r]) => <mesh key={y} {...m} position={[x, y, 0]}><sphereGeometry args={[r, 12, 10]} /></mesh>)}
    </group>;
    case 'technologist': return <group>
      <mesh {...m}><boxGeometry args={[0.95, 0.95, 0.14]} /></mesh>
      <mesh {...m} position={[0, 0, 0.1]}><boxGeometry args={[0.5, 0.5, 0.08]} /></mesh>
      {[-0.3, -0.1, 0.1, 0.3].flatMap((t) => [[t, 0.58, 0], [t, -0.58, 0], [0.58, t, 1], [-0.58, t, 1]]).map(([x, y, side], i) => <mesh key={i} {...m} position={[x, y, 0]} rotation={[0, 0, side ? Math.PI / 2 : 0]}><boxGeometry args={[0.07, 0.24, 0.06]} /></mesh>)}
    </group>;
    case 'designer': return <group>
      <group rotation={[0, 0, -0.7]}>
        <mesh {...m}><cylinderGeometry args={[0.1, 0.1, 1.05, 6]} /></mesh>
        <mesh {...m} position={[0, -0.66, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.26, 6]} /></mesh>
        <mesh {...m} position={[0, 0.58, 0]}><cylinderGeometry args={[0.11, 0.11, 0.1, 12]} /></mesh>
      </group>
      <mesh {...m} position={[-0.15, -0.2, 0]} rotation={[0, 0, Math.PI * 0.95]}><torusGeometry args={[0.42, 0.035, 6, 24, Math.PI * 1.1]} /></mesh>
    </group>;
    case 'navigator': return <group>
      <mesh {...m}><torusGeometry args={[0.6, 0.07, 10, 40]} /></mesh>
      {[0, 1, 2, 3].map((i) => <mesh key={i} {...m} position={[Math.cos(i * Math.PI / 2) * 0.46, Math.sin(i * Math.PI / 2) * 0.46, 0]} rotation={[0, 0, i * Math.PI / 2]}><boxGeometry args={[0.14, 0.05, 0.05]} /></mesh>)}
      <group rotation={[0, 0, -0.5]}>
        <mesh {...m} position={[0, 0.22, 0]} scale={[1, 1, 0.35]}><coneGeometry args={[0.12, 0.44, 4]} /></mesh>
        <mesh {...m} position={[0, -0.22, 0]} rotation={[Math.PI, 0, 0]} scale={[1, 1, 0.35]}><coneGeometry args={[0.12, 0.44, 4]} /></mesh>
      </group>
      <mesh {...m}><sphereGeometry args={[0.08, 12, 10]} /></mesh>
    </group>;
    case 'medic': return <group>
      {/* Heartbeat pulse line inside a ring (matches HeartPulse icon & Nira's wrist band; no cross emblem) */}
      <mesh {...m} position={[-0.39, 0, 0]}><boxGeometry args={[0.3, 0.11, 0.14]} /></mesh>
      <mesh {...m} position={[-0.17, 0.17, 0]} rotation={[0, 0, 1.15]}><boxGeometry args={[0.38, 0.11, 0.14]} /></mesh>
      <mesh {...m} position={[0, 0, 0]} rotation={[0, 0, -1.28]}><boxGeometry args={[0.72, 0.11, 0.14]} /></mesh>
      <mesh {...m} position={[0.17, -0.17, 0]} rotation={[0, 0, 1.15]}><boxGeometry args={[0.38, 0.11, 0.14]} /></mesh>
      <mesh {...m} position={[0.39, 0, 0]}><boxGeometry args={[0.3, 0.11, 0.14]} /></mesh>
      <mesh {...m} position={[0, 0, -0.04]}><torusGeometry args={[0.64, 0.055, 10, 36]} /></mesh>
    </group>;
    default: return <group position={[0, -0.25, 0]}>{[[-0.42, 0.85], [0, 1], [0.42, 0.85]].map(([x, s]) => <group key={x} position={[x, 0, x === 0 ? 0.08 : 0]} scale={s}>
      <mesh {...m} position={[0, 0.62, 0]}><sphereGeometry args={[0.17, 16, 12]} /></mesh>
      <mesh {...m} position={[0, 0.18, 0]}><capsuleGeometry args={[0.19, 0.26, 6, 14]} /></mesh>
    </group>)}</group>;
  }
}

/**
 * One role's console: a stepped metal plinth with a light strip, a slanted control desk with a
 * screen, and a projector holding the role's emblem in a beam of light. Status drives the glow.
 */
function Station({ roleId, angle, status, motion }) {
  const icon = useRef();
  const color = ROLE_COLORS[roleId];
  const shown = status === 'fail' ? '#ef4444' : color;
  const r = 13;
  const pos = [Math.cos(angle) * r, 0, Math.sin(angle) * r];
  const mats = useMemo(() => ({
    icon: new THREE.MeshPhysicalMaterial({ color: shown, emissive: shown, emissiveIntensity: 0.3, metalness: 0.35, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }),
    glow: new THREE.MeshStandardMaterial({ color: shown, emissive: shown, emissiveIntensity: 0.5 }),
    beam: new THREE.MeshBasicMaterial({ color: shown, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  }), [shown]);
  useEffect(() => () => Object.values(mats).forEach((mt) => mt.dispose()), [mats]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const lit = status === 'fail' ? (motion ? 0.3 + Math.abs(Math.sin(t * 6)) : 1) : status === 'done' ? 1 : status === 'active' ? 0.65 : 0.12;
    mats.icon.emissiveIntensity = 0.15 + lit * 0.9;
    mats.glow.emissiveIntensity = 0.2 + lit * 2.2;
    mats.beam.opacity = 0.04 + lit * 0.16;
    if (icon.current) {
      icon.current.rotation.y = motion ? t * 1.1 + angle : 0.5;
      icon.current.position.y = 3.7 + (motion && (status === 'active' || status === 'done') ? Math.sin(t * 2 + angle) * 0.18 : 0);
    }
  });
  // Face the desk outwards, towards the camera's orbit.
  return <group position={pos} rotation={[0, Math.PI / 2 - angle, 0]}>
    <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[1.55, 1.7, 0.34, 6]} /><meshStandardMaterial color="#2b3440" metalness={0.75} roughness={0.38} /></mesh>
    <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[1.5, 1.5, 0.05, 6, 1, true]} /><primitive object={mats.glow} attach="material" /></mesh>
    <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.25, 1.4, 0.24, 6]} /><meshStandardMaterial color="#3b4654" metalness={0.8} roughness={0.3} /></mesh>
    <mesh position={[0, 1.3, 0]}><cylinderGeometry args={[0.32, 0.45, 1.4, 16]} /><meshStandardMaterial color="#9aa5b4" metalness={0.85} roughness={0.28} /></mesh>
    {/* projector head */}
    <mesh position={[0, 2.08, 0]}><cylinderGeometry args={[0.62, 0.5, 0.26, 24]} /><meshStandardMaterial color="#2b3440" metalness={0.8} roughness={0.3} /></mesh>
    <mesh position={[0, 2.22, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.5, 0.04, 8, 32]} /><primitive object={mats.glow} attach="material" /></mesh>
    <mesh position={[0, 2.215, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.32, 24]} /><primitive object={mats.glow} attach="material" /></mesh>
    <mesh position={[0, 2.9, 0]}><cylinderGeometry args={[0.95, 0.34, 1.35, 24, 1, true]} /><primitive object={mats.beam} attach="material" /></mesh>
    {/* control desk with a screen and buttons */}
    <group position={[0, 1.15, 0.85]} rotation={[0.55, 0, 0]}>
      <mesh><boxGeometry args={[1.5, 0.1, 0.75]} /><meshStandardMaterial color="#1f2731" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 0.056, -0.06]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.1, 0.48]} /><primitive object={mats.glow} attach="material" /></mesh>
      {[-0.6, 0.6].map((x) => <mesh key={x} position={[x, 0.07, 0.2]}><cylinderGeometry args={[0.06, 0.06, 0.04, 12]} /><meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} /></mesh>)}
    </group>
    <mesh position={[0, 0.85, 0.6]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.18, 0.8, 0.14]} /><meshStandardMaterial color="#2b3440" metalness={0.75} roughness={0.38} /></mesh>
    <group ref={icon} position={[0, 3.7, 0]} scale={1.35}><RoleIcon roleId={roleId} mat={mats.icon} /></group>
  </group>;
}

function Beam({ angle, color, on }) {
  const r = 13;
  const mid = [Math.cos(angle) * r / 2, 3.7, Math.sin(angle) * r / 2];
  if (!on) return null;
  return <mesh position={mid} rotation={[0, -angle, Math.PI / 2]}>
    <cylinderGeometry args={[0.07, 0.07, r - 2, 6]} />
    <meshBasicMaterial color={color} transparent opacity={0.75} />
  </mesh>;
}

function Assembly({ missionId, pieces, motion }) {
  const list = STAGE_BUILDS[missionId] || [];
  const group = useRef();
  useFrame((_, dt) => { if (motion && group.current) group.current.rotation.y += dt * 0.12; });
  return <group ref={group} scale={0.62}>
    {list.slice(0, pieces).map(([partId, x, z], i) => <Rise key={i} position={[x, 0, z]} motion={motion}><PartModel partId={partId} motion={motion} /></Rise>)}
    {/* ghost outline for what is still to come */}
    {list.slice(pieces).map(([, x, z], i) => <mesh key={`g${i}`} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[1.4, 1.7, 6]} /><meshBasicMaterial color="#94a3b8" transparent opacity={0.4} />
    </mesh>)}
  </group>;
}

/** Each new piece rises out of the ground instead of popping in. */
function Rise({ position, motion, children }) {
  const ref = useRef();
  const start = useRef(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!motion) { ref.current.position.y = 0; ref.current.scale.setScalar(1); return; }
    if (start.current === null) start.current = clock.elapsedTime;
    const k = Math.min(1, (clock.elapsedTime - start.current) / 0.9);
    const e = 1 - (1 - k) ** 3;
    ref.current.position.y = -3 * (1 - e);
    ref.current.scale.setScalar(0.4 + 0.6 * e);
  });
  return <group position={position}><group ref={ref}>{children}</group></group>;
}

/** A burst of coloured sparks that loops while shown. */
export function Celebration({ motion = true, count = 260, height = 4 }) {
  const ref = useRef();
  const data = useMemo(() => {
    const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const palette = Object.values(ROLE_COLORS).map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, up = 6 + Math.random() * 8, out = 2 + Math.random() * 5;
      vel.set([Math.cos(a) * out, up, Math.sin(a) * out], i * 3);
      pos.set([0, height, 0], i * 3);
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
    }
    return { pos, vel, col };
  }, [count, height]);
  const t0 = useRef(0);
  useFrame(({ clock }) => {
    const g = ref.current?.geometry;
    if (!g) return;
    const t = motion ? (clock.elapsedTime - t0.current) % 2.6 : 0.9;
    const p = g.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      p[i * 3] = data.vel[i * 3] * t;
      p[i * 3 + 1] = height + data.vel[i * 3 + 1] * t - 4.9 * t * t;
      p[i * 3 + 2] = data.vel[i * 3 + 2] * t;
    }
    g.attributes.position.needsUpdate = true;
  });
  return <points ref={ref}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      <bufferAttribute attach="attributes-color" args={[data.col, 3]} />
    </bufferGeometry>
    <pointsMaterial size={0.35} vertexColors transparent opacity={0.95} depthWrite={false} />
  </points>;
}

/** Orange pulsing target with a flag, for goals like "the trapped team is here". */
export function GoalMarker({ position = [0, 0, 0], motion = true }) {
  const ring = useRef();
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const t = motion ? (clock.elapsedTime % 1.4) / 1.4 : 0.4;
    ring.current.scale.setScalar(0.7 + t * 1.3);
    ring.current.material.opacity = 0.9 * (1 - t);
  });
  return <group position={position}>
    <mesh ref={ring} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.5, 1.9, 32]} /><meshBasicMaterial color="#f97316" transparent opacity={0.8} /></mesh>
    <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.4, 24]} /><meshBasicMaterial color="#f97316" transparent opacity={0.18} /></mesh>
    <mesh position={[-1.4, 1.8, -1.4]}><cylinderGeometry args={[0.06, 0.06, 3.6, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
    <mesh position={[-0.9, 3.2, -1.4]}><boxGeometry args={[1, 0.6, 0.04]} /><meshStandardMaterial color="#f97316" emissive="#c2410c" emissiveIntensity={0.8} /></mesh>
  </group>;
}

function CameraDrift({ motion }) {
  useFrame(({ camera, clock }) => {
    const a = motion ? clock.elapsedTime * 0.08 : 0.6;
    camera.position.set(Math.cos(a) * 26, 14, Math.sin(a) * 26);
    camera.lookAt(0, 1.5, 0);
  });
  return null;
}

/**
 * roleStatus: { [roleId]: 'idle' | 'active' | 'done' | 'fail' }
 * outcome: null | 'success' | 'fail'
 */
export function MissionStage({ missionId, kind = 'ocean', roleStatus = {}, outcome = null, motion = true, label }) {
  const done = CREW_ROLES.filter((r) => roleStatus[r.id] === 'done').length;
  const pieces = outcome === 'success' ? 6 : done;
  return (
    <div className="cd-stage" role="img" aria-label={label || `Mission stage: ${done} of ${CREW_ROLES.length} roles finished`}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [22, 14, 14], fov: 40 }} frameloop={motion ? 'always' : 'demand'} gl={{ antialias: true }}>
        <color attach="background" args={[SKY[kind] || SKY.ocean]} />
        <fog attach="fog" args={[SKY[kind] || SKY.ocean, 30, 70]} />
        <hemisphereLight args={['#e0f2fe', '#0f172a', 0.9]} />
        <directionalLight position={[10, 20, 8]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004}
          shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-near={1} shadow-camera-far={60} />
        <StudioLook envIntensity={0.4} version={`${pieces}-${outcome}-${Object.values(roleStatus).join(',')}`} />
        <pointLight position={[0, 6, 0]} intensity={outcome === 'success' ? 60 : 20} color={outcome === 'fail' ? '#ef4444' : '#96d700'} distance={30} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[19, 48]} /><meshStandardMaterial color={GROUND[kind] || GROUND.ocean} roughness={0.95} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[12.2, 12.5, 64]} /><meshBasicMaterial color="#96d700" transparent opacity={0.35} /></mesh>
        {CREW_ROLES.map((r, i) => {
          const angle = (i / CREW_ROLES.length) * Math.PI * 2;
          const st = outcome === 'success' ? 'done' : roleStatus[r.id] || 'idle';
          return <group key={r.id}>
            <Station roleId={r.id} angle={angle} status={st} motion={motion} />
            <Beam angle={angle} color={ROLE_COLORS[r.id]} on={st === 'done'} />
          </group>;
        })}
        <Assembly missionId={missionId} pieces={pieces} motion={motion} />
        {outcome === 'success' && <Celebration motion={motion} />}
        <CameraDrift motion={motion} />
      </Canvas>
    </div>
  );
}
