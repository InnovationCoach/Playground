import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { glowTexture } from './proceduralTextures.js';

/** Pieces every planet surface shares: a gradient sky with a sun, and inspectable location beacons. */

const SKY_VERT = 'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const SKY_FRAG = 'varying vec3 vW; uniform vec3 top; uniform vec3 horizon; uniform vec3 below; void main(){ float h = vW.y; vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon, below, min(1.0, -h * 6.0)); gl_FragColor = vec4(c, 1.0); }';

const AURORA_VERT = `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(p.x * 0.03 + uTime * 0.7) * 14.0 + cos(p.x * 0.015 - uTime * 0.45) * 9.0;
    p.y += sin(p.x * 0.02 + uTime * 0.5) * 4.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const AURORA_FRAG = `
  uniform vec3 colorA;
  uniform vec3 colorB;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float wave = sin(vUv.x * 18.0 + uTime * 0.9) * 0.5 + 0.5;
    float curtain = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
    float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    vec3 col = mix(colorA, colorB, vUv.y * 0.7 + wave * 0.3);
    float alpha = curtain * edgeX * (0.28 + 0.25 * wave);
    gl_FragColor = vec4(col, alpha);
  }
`;

function AuroraCurtain({ colorA, colorB, motion }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: AURORA_VERT,
    fragmentShader: AURORA_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      colorA: { value: new THREE.Color(colorA) },
      colorB: { value: new THREE.Color(colorB) }
    }
  }), [colorA, colorB]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    if (motion) mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <group position={[0, 125, -195]} rotation={[0.15, 0.1, 0]}>
      <mesh material={mat}><planeGeometry args={[420, 75, 48, 8]} /></mesh>
      <mesh material={mat} position={[35, 18, 25]} rotation={[0, -0.22, 0.05]}><planeGeometry args={[360, 60, 40, 8]} /></mesh>
    </group>
  );
}

export function Sky({
  top,
  horizon,
  below,
  sun = 'rgba(255,250,232,1)',
  sunPosition = [160, 120, -260],
  sunScale = 90,
  secondSun = null,
  ringArc = null,
  aurora = null,
  motion = true
}) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) }, below: { value: new THREE.Color(below) } } }), [top, horizon, below]);
  const sunTex = useMemo(() => glowTexture(sun, sun.replace(/[\d.]+\)$/, '0)')), [sun]);
  const sun2Tex = useMemo(() => (secondSun ? glowTexture(secondSun.color, secondSun.color.replace(/[\d.]+\)$/, '0)')) : null), [secondSun]);
  useEffect(() => () => { mat.dispose(); sunTex.dispose(); sun2Tex?.dispose(); }, [mat, sunTex, sun2Tex]);
  return <group>
    <mesh material={mat}><sphereGeometry args={[480, 32, 16]} /></mesh>
    <sprite position={sunPosition} scale={[sunScale, sunScale, 1]}><spriteMaterial map={sunTex} transparent depthWrite={false} fog={false} /></sprite>
    {secondSun && sun2Tex && (
      <sprite position={secondSun.position} scale={[secondSun.scale, secondSun.scale, 1]}>
        <spriteMaterial map={sun2Tex} transparent depthWrite={false} fog={false} />
      </sprite>
    )}
    {ringArc && (
      <mesh position={[0, -40, 0]} rotation={[Math.PI * 0.38, 0.25, ringArc.tilt || 0.35]}>
        <ringGeometry args={[280, 345, 72]} />
        <meshBasicMaterial color={ringArc.color} transparent opacity={ringArc.opacity || 0.42} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
    )}
    {aurora && <AuroraCurtain colorA={aurora.colorA} colorB={aurora.colorB} motion={motion} />}
  </group>;
}

/** Inspectable place: a slim beacon from the ground with a label; lime when selected. */
export function Beacon({ location, selected, onSelect, groundAt }) {
  const [x, , z] = location.position, ground = Math.max(groundAt(x, z), 0), top = Math.max(location.position[1], ground) + 2.2;
  const pickIt = (e) => { if (e.delta < 6) { e.stopPropagation(); onSelect(location.id); } };
  const color = selected ? '#96d700' : '#9bd2ff';
  return <group position={[x, 0, z]}>
    <mesh position={[0, (ground + top) / 2, 0]}><cylinderGeometry args={[0.05, 0.05, top - ground, 6]} /><meshBasicMaterial color={color} transparent opacity={0.7} /></mesh>
    <mesh position={[0, top, 0]} onClick={pickIt} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      <octahedronGeometry args={[0.55, 0]} /><meshBasicMaterial color={color} />
    </mesh>
    {/* labelLift (catalog, optional) raises a label that would sit on top of a nearby one. */}
    <Html position={[0, top + 1.1 + (location.labelLift || 0), 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span className={`mx-label${selected ? ' is-on' : ''}`} aria-hidden="true">{location.name}</span>
    </Html>
  </group>;
}

/** A portable wind sensor: tripod, cup anemometer and a small vane. The cups turn only with motion on. */
function WindSensor({ motion }) {
  const cups = useRef();
  useFrame((_, dt) => { if (motion && cups.current) cups.current.rotation.y += dt * 4; });
  return <group>
    <TripodLegs />
    <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.05, 0.05, 1.8, 8]} /><meshStandardMaterial color="#d7dde3" metalness={0.5} roughness={0.35} /></mesh>
    <group ref={cups} position={[0, 2.55, 0]}>
      {[0, 1, 2].map((i) => <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
        <mesh position={[0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 0.6, 6]} /><meshStandardMaterial color="#d7dde3" /></mesh>
        <mesh position={[0.62, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.13, 12, 8, 0, Math.PI]} /><meshStandardMaterial color="#e0589c" side={THREE.DoubleSide} /></mesh>
      </group>)}
    </group>
    <mesh position={[0, 2.25, -0.35]}><boxGeometry args={[0.04, 0.22, 0.7]} /><meshStandardMaterial color="#96d700" emissive="#3c5a00" /></mesh>
  </group>;
}

/** A solar meter: tripod, tilted sensor plate and a small logger box. */
function SolarMeter() {
  return <group>
    <TripodLegs />
    <mesh position={[0, 1.35, 0]}><cylinderGeometry args={[0.05, 0.05, 1.3, 8]} /><meshStandardMaterial color="#d7dde3" metalness={0.5} roughness={0.35} /></mesh>
    <mesh position={[0, 2.05, 0]} rotation={[-0.6, 0, 0]}><boxGeometry args={[0.9, 0.05, 0.7]} /><meshStandardMaterial color="#1e3350" metalness={0.6} roughness={0.25} /></mesh>
    <mesh position={[0, 2.09, 0.02]} rotation={[-0.6, 0, 0]}><cylinderGeometry args={[0.16, 0.16, 0.06, 16]} /><meshStandardMaterial color="#eef2f4" emissive="#f2b84b" emissiveIntensity={0.4} /></mesh>
    <mesh position={[0.22, 1.05, 0]}><boxGeometry args={[0.32, 0.4, 0.2]} /><meshStandardMaterial color="#96d700" emissive="#3c5a00" /></mesh>
  </group>;
}

function TripodLegs() {
  return [0, 1, 2].map((i) => { const a = (i * Math.PI * 2) / 3;
    return <mesh key={i} position={[Math.cos(a) * 0.32, 0.42, Math.sin(a) * 0.32]} rotation={[Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]}>
      <cylinderGeometry args={[0.03, 0.04, 0.95, 6]} /><meshStandardMaterial color="#9aa3ad" metalness={0.5} roughness={0.4} /></mesh>; });
}

const INSTRUMENTS = { 'wind-sensor': WindSensor, 'solar-meter': SolarMeter };

/**
 * Planned equipment for this visit (O04): the placed instrument with a lime ground ring, and a faint
 * ring where the learner is considering moving it. A plan only: it measures nothing. `standAt` gives
 * the surface height the instrument rests on; `water` marks spots that need a small float.
 */
export function Equipment({ equipment, standAt, water = () => false, motion }) {
  if (!equipment) return null;
  const Instrument = INSTRUMENTS[equipment.kind];
  const at = (site) => [site.x, standAt(site.x, site.z), site.z];
  return <group>
    {equipment.placed && Instrument && <group position={at(equipment.placed)}>
      {water(equipment.placed.x, equipment.placed.z) && <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.9, 0.9, 0.22, 16]} /><meshStandardMaterial color="#f2b84b" roughness={0.6} /></mesh>}
      <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[1.2, 0.09, 8, 40]} /><meshBasicMaterial color="#96d700" /></mesh>
      <Instrument motion={motion} />
    </group>}
    {equipment.preview && <group position={at(equipment.preview)}>
      <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[1.2, 0.07, 8, 40]} /><meshBasicMaterial color="#9bd2ff" transparent opacity={0.7} /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.04, 0.04, 2.4, 6]} /><meshBasicMaterial color="#9bd2ff" transparent opacity={0.6} /></mesh>
    </group>}
  </group>;
}

/** 3D structures rendered on the planet surface when built or unlocked in the Learner's Playground. */
export function PlaygroundStructures({ features = [], unlockedFacilities = [], anchor = [8, 0.8, 6], activeHazard = null }) {
  if (!features.length && !unlockedFacilities.length && !activeHazard) return null;
  const [ax, ay, az] = anchor;
  return <group position={[ax, ay, az]}>
    {features.includes('geodesic-biodome') && (
      <group position={[5, 0, -4]}>
        <mesh position={[0, 1.3, 0]}><sphereGeometry args={[2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#b8f0ff" transparent opacity={0.55} roughness={0.15} /></mesh>
        <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[2.2, 2.2, 0.3, 16]} /><meshStandardMaterial color="#4b5d6e" metalness={0.4} roughness={0.5} /></mesh>
      </group>
    )}
    {features.includes('solar-float-array') && (
      <group position={[-5, 0.8, -3]}>
        <mesh rotation={[-0.35, 0.2, 0]}><boxGeometry args={[3.4, 0.08, 2.0]} /><meshStandardMaterial color="#1d4478" metalness={0.6} roughness={0.25} /></mesh>
        <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[0.12, 0.16, 0.9, 8]} /><meshStandardMaterial color="#b9c3cf" /></mesh>
      </group>
    )}
    {features.includes('oxygenator-spire') && (
      <group position={[3, 0, 5]}>
        <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.25, 0.55, 4.4, 10]} /><meshStandardMaterial color="#d8e6f0" metalness={0.3} roughness={0.4} /></mesh>
        <mesh position={[0, 4.6, 0]}><sphereGeometry args={[0.45, 12, 10]} /><meshStandardMaterial color="#7ae8d5" emissive="#25b8a4" emissiveIntensity={1.6} /></mesh>
      </group>
    )}
    {unlockedFacilities.includes('research-laboratory') && (
      <group position={[-4, 0, 6]}>
        <mesh position={[0, 1.0, 0]}><boxGeometry args={[2.8, 1.8, 2.2]} /><meshStandardMaterial color="#e2ecf5" metalness={0.25} roughness={0.45} /></mesh>
        <mesh position={[0, 2.0, 0]}><cylinderGeometry args={[0.8, 1.0, 0.4, 12]} /><meshStandardMaterial color="#5cc8d7" emissive="#1c7a8c" emissiveIntensity={0.8} /></mesh>
      </group>
    )}
    {unlockedFacilities.includes('space-exploration-station') && (
      <group position={[0, 7.5, -8]}>
        <mesh><torusGeometry args={[2.4, 0.18, 10, 32]} /><meshStandardMaterial color="#d9dfe6" metalness={0.5} roughness={0.35} /></mesh>
        <mesh><sphereGeometry args={[0.8, 16, 12]} /><meshStandardMaterial color="#96d700" emissive="#4d7a00" emissiveIntensity={0.9} /></mesh>
      </group>
    )}
    {(features.includes('ion-storm-deflector') || features.includes('radiation-shield-grid')) && (
      <mesh position={[0, 3.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[6.8, 0.08, 8, 48]} />
        <meshBasicMaterial color="#96d700" transparent opacity={0.55} />
      </mesh>
    )}
    {activeHazard && (
      <mesh position={[0, 4.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[7.4, 0.11, 8, 48]} />
        <meshBasicMaterial color="#ff5c5c" transparent opacity={0.7} />
      </mesh>
    )}
  </group>;
}
