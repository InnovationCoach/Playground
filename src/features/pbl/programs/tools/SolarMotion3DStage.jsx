import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ENVELOPE_MM, MM, VIEW_DIRECTIONS, driverAngle, fitCamera, frameBox, layoutCar, sunlightOnPanel } from './solarMotionCar.js';

const FOV = 32;
const prefersReducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function makeSolarCellTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep crafted purple-indigo silicon cell backdrop matching SPARK Horizon palette
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#4b3190');
  grad.addColorStop(0.5, '#7350b8');
  grad.addColorStop(1, '#43297c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  const cols = 6;
  const rows = 4;
  const pad = 6;
  const cellW = (512 - pad * (cols + 1)) / cols;
  const cellH = (320 - pad * (rows + 1)) / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = pad + c * (cellW + pad);
      const y = pad + r * (cellH + pad);
      const cg = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      cg.addColorStop(0, '#6e4bb0');
      cg.addColorStop(0.55, '#4c3280');
      cg.addColorStop(1, '#3b2466');
      ctx.fillStyle = cg;
      ctx.fillRect(x, y, cellW, cellH);

      // Subtle wafer fingers
      ctx.strokeStyle = 'rgba(216, 200, 245, 0.24)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        const fy = y + (cellH / 6) * i;
        ctx.beginPath();
        ctx.moveTo(x + 2, fy);
        ctx.lineTo(x + cellW - 2, fy);
        ctx.stroke();
      }
      // Two silver busbars per cell
      ctx.strokeStyle = 'rgba(232, 238, 250, 0.72)';
      ctx.lineWidth = 1.6;
      for (const frac of [0.3, 0.7]) {
        const bx = x + cellW * frac;
        ctx.beginPath();
        ctx.moveTo(bx, y + 1);
        ctx.lineTo(bx, y + cellH - 1);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Spur gear with tooth 0 centred on angle 0, so two gears can be lined up to mesh. */
function createSpurGearGeometry(teeth, moduleSize, thickness, boreRadius) {
  const pitchR = (teeth * moduleSize) / 2;
  const outerR = pitchR + moduleSize * 0.9;
  const rootR = Math.max(pitchR * 0.5, pitchR - moduleSize * 1.1);
  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();
  const at = (turn, r) => [Math.cos(turn * step) * r, Math.sin(turn * step) * r];
  shape.moveTo(...at(-0.3, rootR));
  for (let i = 0; i < teeth; i += 1) {
    shape.lineTo(...at(i - 0.3, rootR));
    shape.lineTo(...at(i - 0.12, outerR));
    shape.lineTo(...at(i + 0.12, outerR));
    shape.lineTo(...at(i + 0.3, rootR));
  }
  shape.closePath();
  addDiscHoles(shape, rootR, boreRadius);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/** A plain wheel with a rim, used for belt pulleys. */
function createPulleyGeometry(radius, thickness, boreRadius) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  addDiscHoles(shape, radius, boreRadius);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/** The axle hole, plus round cut-outs on larger discs so turning is easy to see. */
function addDiscHoles(shape, radius, boreRadius) {
  const bore = Math.min(boreRadius, radius * 0.45);
  const hole = (x, y, r) => { const path = new THREE.Path(); path.absarc(x, y, r, 0, Math.PI * 2, true); shape.holes.push(path); };
  hole(0, 0, bore);
  if (radius > 0.09) for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5;
    hole(Math.cos(a) * radius * 0.6, Math.sin(a) * radius * 0.6, radius * 0.17);
  }
}

/** Belt around both pulleys, following the outside tangent lines. */
function createBeltGeometry(bigR, smallR, distance) {
  const alpha = Math.acos(Math.max(-1, Math.min(1, (bigR - smallR) / distance)));
  const points = [];
  for (let i = 0; i <= 20; i += 1) {
    const a = alpha + ((Math.PI * 2 - alpha * 2) * i) / 20;
    points.push(new THREE.Vector3(Math.cos(a) * bigR, Math.sin(a) * bigR, 0));
  }
  for (let i = 0; i <= 20; i += 1) {
    const a = -alpha + (alpha * 2 * i) / 20;
    points.push(new THREE.Vector3(distance + Math.cos(a) * smallR, Math.sin(a) * smallR, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true, 'centripetal'), 160, 0.012, 8, true);
}

/** The raised thread on a worm, winding around the y axis. */
function createWormThreadGeometry(radius, length) {
  const points = Array.from({ length: 81 }, (_, i) => {
    const a = (i / 80) * Math.PI * 2 * 5;
    return new THREE.Vector3(Math.cos(a) * radius, (i / 80 - 0.5) * length, Math.sin(a) * radius);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, radius * 0.22, 8, false);
}

function createChassisDeckGeometry(length, width, thickness, bay) {
  const bevel = Math.min(0.012, thickness * 0.2);
  const halfL = length / 2 - bevel;
  const halfW = width / 2 - bevel;
  const r = Math.min(halfW * 0.22, halfL * 0.14, 0.14);
  const shape = new THREE.Shape();
  shape.moveTo(-halfL + r, -halfW);
  shape.lineTo(halfL - r, -halfW);
  shape.quadraticCurveTo(halfL, -halfW, halfL, -halfW + r);
  shape.lineTo(halfL, halfW - r);
  shape.quadraticCurveTo(halfL, halfW, halfL - r, halfW);
  shape.lineTo(-halfL + r, halfW);
  shape.quadraticCurveTo(-halfL, halfW, -halfL, halfW - r);
  shape.lineTo(-halfL, -halfW + r);
  shape.quadraticCurveTo(-halfL, -halfW, -halfL + r, -halfW);
  if (bay.x1 > bay.x0 && bay.z1 > bay.z0) {
    // Drawn flat then laid down, so the shape's y is minus the car's z.
    const hole = new THREE.Path();
    hole.moveTo(bay.x0, -bay.z1);
    hole.lineTo(bay.x0, -bay.z0);
    hole.lineTo(bay.x1, -bay.z0);
    hole.lineTo(bay.x1, -bay.z1);
    hole.closePath();
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -(thickness - bevel * 2) / 2, 0);
  return geo;
}

function WheelAssembly({ radius, width, axleRadius, position, spinRef, flip = false }) {
  const groupRef = useRef(null);
  useFrame(() => {
    if (groupRef.current && spinRef?.current != null) {
      groupRef.current.rotation.z = spinRef.current;
    }
  });

  const rimRadius = radius * 0.68;
  const tireThickness = radius * 0.18;

  return (
    <group position={position} ref={groupRef}>
      {/* Rubber tyre */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, width, 32]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} metalness={0.08} />
      </mesh>
      {/* Tread shoulder rings */}
      <mesh position={[0, 0, width * 0.42]}>
        <torusGeometry args={[radius - tireThickness * 0.2, tireThickness * 0.22, 10, 32]} />
        <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0, -width * 0.42]}>
        <torusGeometry args={[radius - tireThickness * 0.2, tireThickness * 0.22, 10, 32]} />
        <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.05} />
      </mesh>
      {/* Alloy rim */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[rimRadius, rimRadius, width + 0.008, 24]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.78} />
      </mesh>
      {/* Outer cap recess */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, (flip ? -1 : 1) * (width * 0.51)]}>
        <cylinderGeometry args={[rimRadius * 0.78, rimRadius * 0.78, 0.008, 24]} />
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.6} />
      </mesh>
      {/* 5 spoked bars (make rotation clearly legible) */}
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i * Math.PI * 2) / 5;
        return (
          <mesh key={i} rotation={[0, 0, angle]} position={[0, 0, (flip ? -1 : 1) * (width * 0.52)]}>
            <boxGeometry args={[rimRadius * 1.48, radius * 0.12, 0.014]} />
            <meshStandardMaterial color={i === 0 ? '#f59e0b' : '#e2e8f0'} roughness={0.28} metalness={0.7} />
          </mesh>
        );
      })}
      {/* Hub nut */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, (flip ? -1 : 1) * (width * 0.55)]}>
        <cylinderGeometry args={[Math.min(rimRadius * 0.45, axleRadius * 1.9), Math.min(rimRadius * 0.45, axleRadius * 1.9), 0.024, 6]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.25} metalness={0.85} />
      </mesh>
    </group>
  );
}

function EnvelopeBox({ exceeds }) {
  const geo = useMemo(
    () => new THREE.BoxGeometry(ENVELOPE_MM.length * MM, ENVELOPE_MM.height * MM, ENVELOPE_MM.width * MM),
    []
  );
  const edges = useMemo(() => new THREE.EdgesGeometry(geo), [geo]);
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.computeLineDistances();
  }, [edges]);

  useEffect(() => () => {
    geo.dispose();
    edges.dispose();
  }, [geo, edges]);

  return (
    <lineSegments ref={ref} geometry={edges} position={[0, (ENVELOPE_MM.height * MM) / 2, 0]}>
      <lineDashedMaterial
        color={exceeds ? '#dc2626' : '#d97706'}
        dashSize={0.08}
        gapSize={0.05}
        transparent
        opacity={0.75}
      />
    </lineSegments>
  );
}

function CameraRig({ view, viewKey, car, mode, exploded }) {
  const { camera, size } = useThree();
  const controlsRef = useRef(null);
  const goal = useRef(null);
  const box = JSON.stringify(frameBox(car, { mode, view, exploded }));

  // viewKey changes on every press, so pressing the same view again re-centres it.
  useEffect(() => {
    const { position, target } = fitCamera(JSON.parse(box), VIEW_DIRECTIONS[view], FOV, size.width / Math.max(1, size.height));
    goal.current = { position: new THREE.Vector3(...position), target: new THREE.Vector3(...target), jump: prefersReducedMotion() };
  }, [box, view, viewKey, size.width, size.height]);

  useFrame((_, delta) => {
    const to = goal.current;
    if (!to) return;
    const step = to.jump ? 1 : 1 - Math.exp(-delta * 6.5);
    camera.position.lerp(to.position, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(to.target, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(to.position) < 0.004) goal.current = null;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.4}
      maxDistance={16}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => { goal.current = null; }}
    />
  );
}

/** Motor, gears (or belt, worm, direct drive) and the bracket that holds the motor. */
function Drivetrain({ car, spinRef }) {
  const { drive, axleX, axleR, wheelR, gearZ, motorX, motorLength, deckTop, bay } = car;
  const { kind, driver, driven, module, drivenR, driverR, centreDistance, motorR } = drive;
  const drivenRef = useRef(null);
  const driverRef = useRef(null);
  const thickness = 0.055;

  const geo = useMemo(() => {
    const shaft = Math.min(0.02, driverR * 0.4);
    if (kind === 'direct') return {};
    if (kind === 'belt') return {
      driven: createPulleyGeometry(drivenR, thickness, axleR), driver: createPulleyGeometry(driverR, thickness, shaft),
      belt: createBeltGeometry(drivenR, driverR, centreDistance)
    };
    const gear = createSpurGearGeometry(driven, module, thickness, axleR);
    return kind === 'worm'
      ? { driven: gear, thread: createWormThreadGeometry(driverR * 0.8, drivenR * 1.6) }
      : { driven: gear, driver: createSpurGearGeometry(driver, module, thickness, shaft) };
  }, [kind, driver, driven, module, drivenR, driverR, centreDistance, axleR]);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  useFrame(() => {
    const angle = driverAngle(drive, spinRef.current);
    if (drivenRef.current) drivenRef.current.rotation.z = spinRef.current;
    if (driverRef.current) driverRef.current.rotation[kind === 'worm' ? 'y' : 'z'] = angle;
  });

  const upright = kind === 'worm';
  const motorEndZ = gearZ - 0.05 - motorLength;
  const motorPos = upright ? [motorX, deckTop + 0.02 + motorLength / 2, gearZ] : [motorX, wheelR, gearZ - 0.05 - motorLength / 2];
  return (
    <group>
      <group position={motorPos} rotation={upright ? [0, 0, 0] : [Math.PI / 2, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[motorR, motorR, motorLength, 32]} />
          <meshStandardMaterial color="#c3ccd8" roughness={0.32} metalness={0.7} />
        </mesh>
        {[-1, 1].map((end) => (
          <mesh key={end} position={[0, end * motorLength * 0.46, 0]}>
            <cylinderGeometry args={[motorR * 1.03, motorR * 1.03, motorLength * 0.1, 32]} />
            <meshStandardMaterial color="#3f4d63" roughness={0.5} metalness={0.3} />
          </mesh>
        ))}
      </group>
      {/* Bracket joining the motor to the deck */}
      {upright ? (
        <mesh position={[(motorX + bay.x1) / 2, deckTop + 0.01, gearZ]}>
          <boxGeometry args={[bay.x1 - motorX + 0.12, 0.02, 0.2]} />
          <meshStandardMaterial color="#64748b" roughness={0.45} metalness={0.4} />
        </mesh>
      ) : (
        <mesh position={[(motorX + bay.x1) / 2, wheelR, motorEndZ + 0.008]} castShadow>
          <boxGeometry args={[bay.x1 - motorX + 0.03, motorR * 1.1, 0.016]} />
          <meshStandardMaterial color="#64748b" roughness={0.45} metalness={0.4} />
        </mesh>
      )}
      {geo.driven && (
        <mesh ref={drivenRef} geometry={geo.driven} position={[-axleX, wheelR, gearZ]} castShadow>
          <meshStandardMaterial color="#f6b62c" roughness={0.42} metalness={0.35} />
        </mesh>
      )}
      {geo.driver && (
        <>
          <mesh ref={driverRef} geometry={geo.driver} position={[motorX, wheelR, gearZ]} castShadow>
            <meshStandardMaterial color="#e4572e" roughness={0.42} metalness={0.3} />
          </mesh>
          <mesh position={[motorX, wheelR, gearZ - 0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[Math.min(0.02, driverR * 0.4), Math.min(0.02, driverR * 0.4), 0.12, 16]} />
            <meshStandardMaterial color="#d5dce6" roughness={0.3} metalness={0.7} />
          </mesh>
        </>
      )}
      {geo.belt && (
        <mesh geometry={geo.belt} position={[-axleX, wheelR, gearZ]} castShadow>
          <meshStandardMaterial color="#263244" roughness={0.85} />
        </mesh>
      )}
      {geo.thread && (
        <group ref={driverRef} position={[motorX, wheelR, gearZ]}>
          <mesh geometry={geo.thread} castShadow><meshStandardMaterial color="#e4572e" roughness={0.42} metalness={0.3} /></mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[driverR * 0.72, driverR * 0.72, drivenR * 1.6 + 0.12, 20]} />
            <meshStandardMaterial color="#e4572e" roughness={0.42} metalness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** A straight round bar between two points. */
function Bar({ from, to, radius, color }) {
  const { mid, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const along = b.clone().sub(a);
    return {
      mid: a.clone().add(b).multiplyScalar(0.5), length: along.length(),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize())
    };
  }, [from.join(), to.join()]);
  return (
    <mesh position={mid} quaternion={quaternion} castShadow>
      <cylinderGeometry args={[radius, radius, length, 12]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.5} />
    </mesh>
  );
}

function SolarCarModel({ car, mode, powerShare = null, shadingPct = 0, condition = 'full_sun', exploded = false, playing = true, exceedsEnvelope = false, cutaway = false }) {
  const { L, W, deckY, deckT, deckTop, deckBottom, wheelR, wheelW, wheelZ, axleR, axleX, panel, sun, bay } = car;
  const spinRef = useRef(0);
  const panelRef = useRef(null);
  const motorRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);

  const cellTex = useMemo(() => makeSolarCellTexture(), []);
  const { x0, x1, z0, z1 } = bay;
  const deckGeo = useMemo(() => createChassisDeckGeometry(L, W, deckT, { x0, x1, z0, z1 }), [L, W, deckT, x0, x1, z0, z1]);
  useEffect(() => () => cellTex?.dispose(), [cellTex]);
  useEffect(() => () => deckGeo.dispose(), [deckGeo]);

  const light = mode === 'solar' ? powerShare ?? sunlightOnPanel({ panel, sun, condition, shadingPct }) : 1;
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (playing && mode === 'drivetrain') spinRef.current -= dt * 0.8;
    if (playing && mode === 'solar') spinRef.current -= dt * 1.6 * light;
    const ease = prefersReducedMotion() ? 1 : 1 - Math.exp(-dt * 8);
    const move = (ref, axis, to) => { if (ref.current) ref.current.position[axis] = THREE.MathUtils.lerp(ref.current.position[axis], exploded ? to : 0, ease); };
    move(panelRef, 'y', 0.68);
    move(motorRef, 'y', 0.34);
    move(leftRef, 'z', 0.38);
    move(rightRef, 'z', -0.38);
  });

  const shade = Math.max(0, Math.min(100, Number(shadingPct) || 0)) / 100;
  const cos = Math.cos(panel.tilt);
  const sin = Math.sin(panel.tilt);
  const strutZ = Math.min(W * 0.45, panel.width * 0.42);
  const strutX = Math.min(panel.length * 0.36, (L * 0.46) / Math.max(cos, 0.2));
  const showPanel = mode !== 'drivetrain';

  const wires = useMemo(() => [-1, 1].map((side) => new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, panel.y - 0.02, side * 0.04),
    new THREE.Vector3(L * 0.06, deckTop + 0.03, side * 0.06 - W * 0.12),
    new THREE.Vector3((x1 + L * 0.04) / 2, deckTop + 0.015, side * 0.03 - W * 0.05),
    new THREE.Vector3(car.motorX, wheelR + car.drive.motorR, car.gearZ - 0.05 - car.motorLength * (side > 0 ? 0.6 : 0.8))
  ])), [L, W, panel.y, deckTop, x1, wheelR, car.motorX, car.gearZ, car.motorLength, car.drive.motorR]);

  return (
    <group>
      <directionalLight
        position={[sun[0] * 7, sun[1] * 7, 2.2]}
        intensity={condition === 'shade' ? 0.45 : condition === 'full_sun' ? 1.9 : 1.2}
        color={condition === 'shade' ? '#dbe4f0' : '#fff3dc'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.012}
      />

      {/* Sunbeams land on the panel, so its angle to the sun is easy to compare */}
      {mode === 'solar' && condition !== 'shade' && [-0.32, 0, 0.32].map((along) => {
        const foot = [along * panel.length * cos, panel.y - along * panel.length * sin, 0];
        return (
          <mesh key={along} position={[foot[0] + sun[0] * 0.45, foot[1] + sun[1] * 0.45, 0]} rotation={[0, 0, Math.atan2(sun[1], sun[0]) - Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.8, 8]} />
            <meshBasicMaterial color="#e08a00" transparent opacity={condition === 'full_sun' ? 0.85 : 0.45} />
          </mesh>
        );
      })}

      {mode === 'assembly' && <EnvelopeBox exceeds={exceedsEnvelope} />}

      <group position={[0, deckY, 0]}>
        <mesh geometry={deckGeo} castShadow={!cutaway} receiveShadow={!cutaway}>
          <meshStandardMaterial key={String(cutaway)} color="#e8ecf3" roughness={0.55} metalness={0.05} transparent={cutaway} opacity={cutaway ? 0.22 : 1} depthWrite={!cutaway} />
        </mesh>
        {!cutaway && [-1, 1].map((side) => (
          <mesh key={side} position={[0, 0, side * (W / 2 + 0.002)]} castShadow>
            <boxGeometry args={[L * 0.86, deckT * 0.6, 0.012]} />
            <meshStandardMaterial color="#8250a0" roughness={0.4} metalness={0.2} />
          </mesh>
        ))}
        <mesh position={[L / 2 - 0.02, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[deckT * 0.62, deckT * 0.62, W * 0.8, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} metalness={0.15} />
        </mesh>
        <mesh position={[L * 0.42, deckT / 2 + 0.018, -W * 0.3]} castShadow>
          <cylinderGeometry args={[0.028, 0.032, 0.036, 16]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.1} />
        </mesh>
      </group>

      {/* Bearing blocks hang under the deck and hold the axles */}
      {[-axleX, axleX].map((ax) => (
        <group key={ax}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[ax, deckBottom - axleR * 1.6, side * W * 0.45]} castShadow>
              <boxGeometry args={[axleR * 5, axleR * 3.2, Math.min(0.05, W * 0.08)]} />
              <meshStandardMaterial color="#64748b" roughness={0.45} metalness={0.4} />
            </mesh>
          ))}
          <mesh position={[ax, wheelR, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[axleR, axleR, wheelZ * 2 + wheelW * 0.9, 16]} />
            <meshStandardMaterial color="#d5dce6" roughness={0.3} metalness={0.7} />
          </mesh>
        </group>
      ))}

      <group ref={motorRef}><Drivetrain car={car} spinRef={spinRef} /></group>

      {[[leftRef, 1], [rightRef, -1]].map(([ref, side]) => (
        <group key={side} ref={ref} visible={!(cutaway && side > 0)}>
          {[-axleX, axleX].map((ax) => (
            <WheelAssembly key={ax} radius={wheelR} width={wheelW} axleRadius={axleR} position={[ax, wheelR, side * wheelZ]} spinRef={spinRef} flip={side < 0} />
          ))}
        </group>
      ))}

      {showPanel && !exploded && (
        <>
          {[-1, 1].flatMap((end) => [-1, 1].map((side) => {
            const x = end * strutX * cos;
            return <Bar key={`${end}${side}`} from={[x, deckTop - 0.005, side * strutZ]} to={[x, panel.y - end * strutX * sin, side * strutZ]} radius={0.016} color="#94a3b8" />;
          }))}
          {wires.map((curve, i) => (
            <mesh key={i}>
              <tubeGeometry args={[curve, 32, 0.009, 8, false]} />
              <meshStandardMaterial color={i ? '#dc2626' : '#1e293b'} roughness={0.55} />
            </mesh>
          ))}
        </>
      )}

      {showPanel && (
        <group ref={panelRef}>
          <group position={[0, panel.y, 0]} rotation={[0, 0, -panel.tilt]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[panel.length, panel.thickness, panel.width]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.4} />
            </mesh>
            <mesh position={[0, panel.thickness / 2, 0]} receiveShadow>
              <boxGeometry args={[panel.length * 0.95, 0.004, panel.width * 0.93]} />
              <meshStandardMaterial map={cellTex || undefined} color={cellTex ? '#ffffff' : '#7b56bd'} roughness={0.28} metalness={0.1} />
            </mesh>
            {mode === 'solar' && shade > 0.01 && (
              <mesh position={[(panel.length * 0.95 * (1 - shade)) / 2, panel.thickness / 2 + 0.006, 0]}>
                <boxGeometry args={[panel.length * 0.95 * shade, 0.004, panel.width * 0.94]} />
                <meshStandardMaterial color="#0f172a" transparent opacity={0.66} roughness={0.9} />
              </mesh>
            )}
          </group>
        </group>
      )}
    </group>
  );
}

export default function SolarMotion3DStage(props) {
  const { mode = 'assembly', playing = true, exploded = false, exceedsEnvelope = false, shadingPct, condition, powerShare = null, large = false, onReady, onLost } = props;
  const [view, setView] = useState({ id: mode === 'drivetrain' ? 'mesh' : 'iso', press: 0 });
  const car = layoutCar(props);

  const views = mode === 'drivetrain'
    ? [['mesh', driveLabel(car.drive.kind)], ['side', 'Side'], ['iso', '3/4 view']]
    : [['iso', '3/4 view'], ['top', 'Top'], ['side', 'Side'], ['front', 'Front']];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div style={{ width: '100%', height: large ? 'clamp(190px, min(34vw, 40vh), 440px)' : 320, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(148, 163, 184, 0.35)', background: '#dcebfa' }}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [2.85, 1.75, 3.05], fov: FOV, near: 0.05, far: 80 }}
          gl={{ antialias: true, powerPreference: 'default', toneMapping: THREE.NeutralToneMapping }}
          role="img"
          aria-label={`Interactive 3D solar car, ${mode} view`}
          onCreated={({ gl }) => {
            // Browsers can take the graphics away later; say so instead of leaving a blank box.
            gl.domElement.addEventListener('webglcontextlost', () => onLost?.(), { once: true });
            onReady?.();
          }}
        >
          <color attach="background" args={['#dcebfa']} />
          <fog attach="fog" args={['#dcebfa', 9, 30]} />
          <hemisphereLight args={['#f0f7ff', '#e7dccb', 0.35]} />
          <directionalLight position={[-3.2, 2.4, 3.5]} intensity={0.35} color="#dbeafe" />
          {/* Drawn here, not downloaded: gives metal something bright to reflect */}
          <Environment resolution={64} frames={1} environmentIntensity={0.55}>
            <color attach="background" args={['#b9cfe6']} />
            <Lightformer form="rect" intensity={2.4} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
            <Lightformer form="rect" intensity={1.4} position={[0, 1.5, 6]} rotation-y={Math.PI} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={1} color="#ffe9c7" position={[6, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
          </Environment>

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
            <planeGeometry args={[120, 120]} />
            <meshStandardMaterial color="#d9cfbf" roughness={0.95} metalness={0} envMapIntensity={0.4} />
          </mesh>
          {/* 10 mm squares, to read sizes from the drawing */}
          {mode === 'assembly' && <gridHelper args={[6, 60, '#b7ab97', '#d5ccbd']} position={[0, 0.001, 0]} />}

          <SolarCarModel car={car} mode={mode} playing={playing} exploded={exploded} exceedsEnvelope={exceedsEnvelope} cutaway={view.id === 'mesh'} shadingPct={shadingPct} condition={condition} powerShare={powerShare} />
          <ContactShadows position={[0, 0.003, 0]} opacity={0.3} scale={7} blur={1.9} far={1.2} color="#4b4232" />
          <CameraRig view={view.id} viewKey={view.press} car={car} mode={mode} exploded={exploded} />
        </Canvas>
      </div>

      <div role="group" aria-label="Camera view" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {views.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView((v) => ({ id, press: v.press + 1 }))}
            aria-pressed={view.id === id}
            style={{
              minHeight: 44, minWidth: 44, padding: '6px 14px', fontSize: '0.875rem', fontWeight: 600, borderRadius: 10, cursor: 'pointer',
              border: view.id === id ? '1px solid #8250a0' : '1px solid rgba(15, 23, 42, 0.3)',
              background: view.id === id ? '#8250a0' : '#ffffff',
              color: view.id === id ? '#ffffff' : '#0f172a'
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function driveLabel(kind) {
  return { belt: 'Belt', worm: 'Worm gear', direct: 'Motor', gears: 'Gears' }[kind];
}
