import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { PartModel } from './buildParts3d.jsx';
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
  engineer: '#f59e0b', scientist: '#22c55e', technologist: '#22d3ee',
  designer: '#f472b6', navigator: '#60a5fa', envoy: '#a78bfa'
};

// The build that assembles in the middle: one piece per role, in role order.
const STAGE_BUILDS = {
  'crew-storm-shelter': [['shelter-pod', -3.2, -3.2], ['shelter-pod', 3.2, -3.2], ['storm-alarm', 0, 0], ['shelter-pod', -3.2, 3.2], ['storm-frame', 0, -6.2], ['shelter-pod', 3.2, 3.2]],
  'crew-greenhouse-colony': [['greenhouse-module', -4.4, 0], ['irrigation-tank', 0, -4.4], ['soil-probe', 0, 0], ['greenhouse-module', 4.4, 0], ['solar-float-array', 0, 4.6], ['greenhouse-module', -4.4, -4.6]],
  'crew-ice-rescue': [['rescue-ramp', -4.5, 3], ['rescue-ramp', 0, 3], ['sled-depot', -4.5, -2], ['rescue-ramp', 4.5, 3], ['rescue-ramp', 4.5, -1.5], ['rescue-beacon', 4.5, -6]],
  'crew-storm-grid': [['grid-turbine', -4, -4], ['grid-battery', 4, -4], ['lightning-rod', 0, -5], ['clinic', -4, 3.5], ['grid-turbine', 4, 3.5], ['water-pump', 0, 1]]
};

const GROUND = { ocean: '#1d4e5f', basalt: '#3a2a26', ice: '#9fb8cf' };
const SKY = { ocean: '#0b2740', basalt: '#22110e', ice: '#13253d' };

function Station({ roleId, angle, status, motion }) {
  const crystal = useRef();
  const base = useRef();
  const color = ROLE_COLORS[roleId];
  const r = 13;
  const pos = [Math.cos(angle) * r, 0, Math.sin(angle) * r];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (crystal.current) {
      crystal.current.rotation.y = motion ? t * 1.2 : 0.6;
      crystal.current.position.y = 3.2 + (motion && (status === 'active' || status === 'done') ? Math.sin(t * 2 + angle) * 0.25 : 0);
      const flash = status === 'fail' && motion ? 0.6 + Math.abs(Math.sin(t * 6)) * 1.6 : status === 'fail' ? 1.4 : status === 'done' ? 1.6 : status === 'active' ? 1 : 0.25;
      crystal.current.material.emissiveIntensity = flash;
    }
    if (base.current) base.current.material.opacity = status === 'idle' ? 0.25 : 0.55;
  });
  const shown = status === 'fail' ? '#ef4444' : color;
  return <group position={pos}>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.3, 1.5, 0.4, 6]} /><meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} /></mesh>
    <mesh ref={base} position={[0, 1.4, 0]}><cylinderGeometry args={[0.9, 0.9, 2, 6, 1, true]} /><meshBasicMaterial color={shown} transparent opacity={0.3} side={THREE.DoubleSide} /></mesh>
    <mesh ref={crystal} position={[0, 3.2, 0]}><octahedronGeometry args={[0.75, 0]} /><meshStandardMaterial color={shown} emissive={shown} emissiveIntensity={0.4} metalness={0.2} roughness={0.2} /></mesh>
  </group>;
}

function Beam({ angle, color, on }) {
  const r = 13;
  const mid = [Math.cos(angle) * r / 2, 3.2, Math.sin(angle) * r / 2];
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
    <div className="cd-stage" role="img" aria-label={label || `Mission stage: ${done} of 6 roles finished`}>
      <Canvas dpr={[1, 2]} camera={{ position: [22, 14, 14], fov: 40 }} frameloop={motion ? 'always' : 'demand'} gl={{ antialias: true }}>
        <color attach="background" args={[SKY[kind] || SKY.ocean]} />
        <fog attach="fog" args={[SKY[kind] || SKY.ocean, 30, 70]} />
        <hemisphereLight args={['#e0f2fe', '#0f172a', 0.9]} />
        <directionalLight position={[10, 20, 8]} intensity={2} />
        <pointLight position={[0, 6, 0]} intensity={outcome === 'success' ? 60 : 20} color={outcome === 'fail' ? '#ef4444' : '#96d700'} distance={30} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[19, 48]} /><meshStandardMaterial color={GROUND[kind] || GROUND.ocean} roughness={1} /></mesh>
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
