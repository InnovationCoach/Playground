import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const MM = 0.01; // 100 mm = 1 world unit

const ENVELOPE_MM = { length: 300, width: 200, height: 150 };

function makeSolarCellTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep crafted purple-indigo silicon cell backdrop matching SPARK Horizon palette
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#3a2468');
  grad.addColorStop(0.5, '#593b94');
  grad.addColorStop(1, '#311d58');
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

function createSpurGearGeometry(teethInput, pitchRadius, thickness, boreRadius) {
  const teeth = Math.max(6, Math.min(60, Math.round(Number(teethInput) || 12)));
  const moduleSize = (pitchRadius * 2) / teeth;
  const addendum = Math.min(moduleSize * 0.85, pitchRadius * 0.25);
  const dedendum = Math.min(moduleSize * 1.05, pitchRadius * 0.28);
  const outerR = pitchRadius + addendum;
  const rootR = Math.max(boreRadius * 1.45, pitchRadius - dedendum);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.28;
    const a3 = a0 + step * 0.50;
    const a4 = a0 + step * 0.62;
    const a5 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    shape.lineTo(Math.cos(a5) * rootR, Math.sin(a5) * rootR);
  }
  shape.closePath();

  if (boreRadius > 0.005 && boreRadius < rootR * 0.82) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.1,
    bevelSize: thickness * 0.06,
    bevelSegments: 2,
    curveSegments: 8
  });
  geo.center();
  return geo;
}

function createChassisDeckGeometry(length, width, thickness) {
  const halfL = length / 2;
  const halfW = width / 2;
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

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.22,
    bevelSize: 0.018,
    bevelSegments: 3
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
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
  const tireThickness = Math.max(0.014, radius * 0.18);

  return (
    <group position={position} ref={groupRef}>
      {/* Rubber tyre */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, width, 32]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} metalness={0.08} />
      </mesh>
      {/* Tread shoulder rings */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, width * 0.42]}>
        <torusGeometry args={[radius - tireThickness * 0.2, tireThickness * 0.22, 10, 32]} />
        <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -width * 0.42]}>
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
            <boxGeometry args={[rimRadius * 1.48, Math.max(0.014, radius * 0.14), 0.014]} />
            <meshStandardMaterial color={i === 0 ? '#f59e0b' : '#e2e8f0'} roughness={0.28} metalness={0.7} />
          </mesh>
        );
      })}
      {/* Hub nut */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, (flip ? -1 : 1) * (width * 0.55)]}>
        <cylinderGeometry args={[Math.max(0.022, axleRadius * 1.9), Math.max(0.022, axleRadius * 1.9), 0.024, 6]} />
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

function CameraRig({ preset, mode }) {
  const { camera } = useThree();
  const controlsRef = useRef(null);
  const targetPos = useRef(new THREE.Vector3(2.9, 1.9, 3.2));
  const targetLook = useRef(new THREE.Vector3(0, 0.35, 0));
  const animating = useRef(false);

  useEffect(() => {
    const p = preset || (mode === 'drivetrain' ? 'mesh' : 'iso');
    if (p === 'top') {
      targetPos.current.set(0.01, 4.4, 0.01);
      targetLook.current.set(0, 0.25, 0);
    } else if (p === 'side') {
      targetPos.current.set(0, 0.85, 4.2);
      targetLook.current.set(0, 0.35, 0);
    } else if (p === 'front') {
      targetPos.current.set(4.1, 0.85, 0.01);
      targetLook.current.set(0, 0.35, 0);
    } else if (p === 'mesh') {
      targetPos.current.set(-1.35, 0.95, 1.65);
      targetLook.current.set(-0.62, 0.32, 0.16);
    } else {
      targetPos.current.set(2.85, 1.75, 3.05);
      targetLook.current.set(0, 0.36, 0);
    }
    animating.current = true;
  }, [preset, mode]);

  useFrame((_, delta) => {
    if (!animating.current) return;
    const step = 1 - Math.exp(-delta * 6.5);
    camera.position.lerp(targetPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(targetPos.current) < 0.015) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.0}
      maxDistance={8.0}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => { animating.current = false; }}
    />
  );
}

function SolarCarModel({
  mode,
  tiltDeg = 15,
  shadingPct = 0,
  sunAltitudeDeg = 75,
  condition = 'full_sun',
  driverTeeth = 12,
  drivenTeeth = 36,
  chassisLengthMm = 210,
  chassisWidthMm = 110,
  overallHeightMm = 95,
  wheelDiameterMm = 42,
  wheelWidthMm = 12,
  wheelClearanceMm = 6,
  axleDiameterMm = 3,
  exploded = false,
  playing = true,
  exceedsEnvelope = false
}) {
  const L = Math.max(0.9, Math.min(4.2, chassisLengthMm * MM));
  const W = Math.max(0.55, Math.min(2.6, chassisWidthMm * MM));
  const deckH = 0.06;
  const wheelR = Math.max(0.11, Math.min(0.65, (wheelDiameterMm * MM) / 2));
  const wheelW = Math.max(0.05, Math.min(0.35, wheelWidthMm * MM));
  const clr = Math.max(0.03, Math.min(0.3, wheelClearanceMm * MM));
  const axleR = Math.max(0.014, Math.min(0.05, (axleDiameterMm * MM) / 2));
  const axleX = L * 0.32;
  const wheelZ = W / 2 + clr + wheelW / 2;
  const deckY = wheelR + deckH * 0.65;

  // Spur gear sizing so driver & driven visibly mesh
  const d1 = Math.max(6, Math.min(60, Math.round(driverTeeth)));
  const d2 = Math.max(6, Math.min(60, Math.round(drivenTeeth)));
  const pitchFactor = 0.46 / Math.max(18, d1 + d2);
  const drivenPitchR = Math.max(0.13, Math.min(wheelR * 1.15, d2 * pitchFactor * 1.15));
  const driverPitchR = Math.max(0.065, Math.min(0.24, d1 * (drivenPitchR / d2)));
  const gearThickness = 0.055;
  const meshCenterDist = drivenPitchR + driverPitchR * 0.96;

  const rearGearRef = useRef(null);
  const pinionGearRef = useRef(null);
  const wheelSpinRef = useRef(0);
  const panelGroupRef = useRef(null);
  const motorGroupRef = useRef(null);
  const deckGroupRef = useRef(null);
  const axlesGroupRef = useRef(null);
  const leftWheelsRef = useRef(null);
  const rightWheelsRef = useRef(null);

  const cellTex = useMemo(() => makeSolarCellTexture(), []);
  const deckGeo = useMemo(() => createChassisDeckGeometry(L, W, deckH), [L, W]);
  const driverGeo = useMemo(
    () => createSpurGearGeometry(d1, driverPitchR, gearThickness, 0.022),
    [d1, driverPitchR]
  );
  const drivenGeo = useMemo(
    () => createSpurGearGeometry(d2, drivenPitchR, gearThickness, Math.max(axleR * 1.2, 0.024)),
    [d2, drivenPitchR, axleR]
  );

  useEffect(() => () => {
    cellTex?.dispose();
    deckGeo.dispose();
    driverGeo.dispose();
    drivenGeo.dispose();
  }, [cellTex, deckGeo, driverGeo, drivenGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (playing && (mode === 'drivetrain' || mode === 'solar')) {
      const wheelOmega = mode === 'drivetrain' ? 1.55 : 0.7;
      const ratio = d2 / d1;
      wheelSpinRef.current -= dt * wheelOmega;
      if (rearGearRef.current) rearGearRef.current.rotation.z = wheelSpinRef.current;
      if (pinionGearRef.current) pinionGearRef.current.rotation.z = -wheelSpinRef.current * ratio + 0.16;
    }

    const exp = exploded ? 1 : 0;
    const ease = 1 - Math.exp(-dt * 8);
    if (panelGroupRef.current) panelGroupRef.current.position.y = THREE.MathUtils.lerp(panelGroupRef.current.position.y, deckY + 0.24 + exp * 0.68, ease);
    if (motorGroupRef.current) motorGroupRef.current.position.y = THREE.MathUtils.lerp(motorGroupRef.current.position.y, exp * 0.34, ease);
    if (deckGroupRef.current) deckGroupRef.current.position.y = THREE.MathUtils.lerp(deckGroupRef.current.position.y, deckY + exp * 0.04, ease);
    if (axlesGroupRef.current) axlesGroupRef.current.position.y = THREE.MathUtils.lerp(axlesGroupRef.current.position.y, exp * -0.14, ease);
    if (leftWheelsRef.current) leftWheelsRef.current.position.z = THREE.MathUtils.lerp(leftWheelsRef.current.position.z, exp * 0.38, ease);
    if (rightWheelsRef.current) rightWheelsRef.current.position.z = THREE.MathUtils.lerp(rightWheelsRef.current.position.z, exp * -0.38, ease);
  });

  const panelW = Math.min(L * 0.78, 1.85);
  const panelD = Math.min(W * 0.94, 1.15);
  const clampedTiltRad = (Math.max(0, Math.min(60, Number(tiltDeg) || 0)) * Math.PI) / 180;
  const clampedShade = Math.max(0, Math.min(100, Number(shadingPct) || 0)) / 100;
  const sunAltRad = (Math.max(12, Math.min(90, Number(sunAltitudeDeg) || 75)) * Math.PI) / 180;
  const sunIntensity = condition === 'shade' ? 0.55 : condition === 'hazy' || condition === 'partly_cloudy' ? 1.15 : 2.1;
  const panelRise = Math.max(0.18, (overallHeightMm * MM) - wheelR - 0.14);

  const wireCurveA = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(L * 0.06, deckY + 0.18, -W * 0.18),
    new THREE.Vector3(-L * 0.02, deckY + 0.12, -W * 0.24),
    new THREE.Vector3(-axleX + meshCenterDist * 0.7, deckY + 0.10, -W * 0.12)
  ]), [L, W, deckY, axleX, meshCenterDist]);
  const wireCurveB = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(L * 0.08, deckY + 0.18, W * 0.18),
    new THREE.Vector3(0, deckY + 0.09, W * 0.26),
    new THREE.Vector3(-axleX + meshCenterDist * 0.7, deckY + 0.10, W * 0.12)
  ]), [L, W, deckY, axleX, meshCenterDist]);

  return (
    <group>
      {/* Dynamic directional sunlight keyed to solar altitude */}
      <directionalLight
        position={[
          Math.cos(sunAltRad) * 4.2,
          Math.sin(sunAltRad) * 5.2 + 0.8,
          2.6
        ]}
        intensity={sunIntensity}
        color={condition === 'shade' ? '#cbd5e1' : '#fff7e6'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />

      {/* Sun beam indicator in solar mode */}
      {mode === 'solar' && condition !== 'shade' && (
        <group position={[0.1, deckY + 0.34, 0]} rotation={[0, 0, sunAltRad - Math.PI / 2]}>
          {[-0.4, 0, 0.4].map((offset) => (
            <mesh key={offset} position={[offset, 1.3, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 1.7, 8]} />
              <meshBasicMaterial color="#fbbf24" transparent opacity={condition === 'full_sun' ? 0.42 : 0.22} />
            </mesh>
          ))}
        </group>
      )}

      {/* Classroom 300×200×150 mm envelope in assembly mode */}
      {mode === 'assembly' && <EnvelopeBox exceeds={exceedsEnvelope} />}

      {/* Chassis Deck Group */}
      <group ref={deckGroupRef} position={[0, deckY, 0]}>
        <mesh geometry={deckGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#f1f5f9" roughness={0.34} metalness={0.18} />
        </mesh>
        {/* Anodised navy-slate side rails */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0, 0.015, side * (W * 0.47)]} castShadow>
            <boxGeometry args={[L * 0.92, 0.042, 0.032]} />
            <meshStandardMaterial color="#1e3a5f" roughness={0.3} metalness={0.72} />
          </mesh>
        ))}
        {/* Front nose bumper */}
        <mesh position={[L * 0.51, -0.005, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.036, 0.036, W * 0.86, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.32} metalness={0.45} />
        </mesh>
        {/* Safety kill switch */}
        <mesh position={[L * 0.36, 0.06, -W * 0.28]} castShadow>
          <cylinderGeometry args={[0.032, 0.036, 0.05, 16]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.2} />
        </mesh>
        {/* Bearing pillow blocks */}
        {[-axleX, axleX].map((ax) => [-1, 1].map((side) => (
          <mesh key={`${ax}-${side}`} position={[ax, -0.045, side * (W * 0.44)]} castShadow>
            <boxGeometry args={[0.075, 0.085, 0.06]} />
            <meshStandardMaterial color="#475569" roughness={0.42} metalness={0.68} />
          </mesh>
        )))}
      </group>

      {/* Wiring harness */}
      {!exploded && (
        <group>
          <mesh>
            <tubeGeometry args={[wireCurveA, 16, 0.012, 8, false]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
          <mesh>
            <tubeGeometry args={[wireCurveB, 16, 0.012, 8, false]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>
        </group>
      )}

      {/* Motor & Meshing Spur Gears */}
      <group ref={motorGroupRef}>
        {/* DC motor housing */}
        <mesh position={[-axleX + meshCenterDist * 0.82, wheelR + drivenPitchR * 0.45, W * 0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.36, 24]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.82} />
        </mesh>
        {/* Motor end-cap */}
        <mesh position={[-axleX + meshCenterDist * 0.82, wheelR + drivenPitchR * 0.45, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.045, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.55} />
        </mesh>
        {/* Motor pinion gear (driver) */}
        <mesh
          ref={pinionGearRef}
          geometry={driverGeo}
          position={[-axleX + meshCenterDist * 0.82, wheelR + drivenPitchR * 0.45, W * 0.31]}
          castShadow
        >
          <meshStandardMaterial color="#d97706" roughness={0.28} metalness={0.78} />
        </mesh>
        {/* Driven axle spur gear */}
        <mesh
          ref={rearGearRef}
          geometry={drivenGeo}
          position={[-axleX, wheelR, W * 0.31]}
          castShadow
        >
          <meshStandardMaterial color="#fbbf24" roughness={0.25} metalness={0.74} />
        </mesh>
      </group>

      {/* Axles */}
      <group ref={axlesGroupRef}>
        {[-axleX, axleX].map((ax) => (
          <mesh key={ax} position={[ax, wheelR, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[axleR, axleR, wheelZ * 2 + wheelW * 0.9, 16]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Wheels (left/right separate refs for clean exploded view) */}
      <group ref={leftWheelsRef}>
        <WheelAssembly radius={wheelR} width={wheelW} axleRadius={axleR} position={[-axleX, wheelR, wheelZ]} spinRef={wheelSpinRef} />
        <WheelAssembly radius={wheelR} width={wheelW} axleRadius={axleR} position={[axleX, wheelR, wheelZ]} spinRef={wheelSpinRef} />
      </group>
      <group ref={rightWheelsRef}>
        <WheelAssembly radius={wheelR} width={wheelW} axleRadius={axleR} position={[-axleX, wheelR, -wheelZ]} spinRef={wheelSpinRef} flip />
        <WheelAssembly radius={wheelR} width={wheelW} axleRadius={axleR} position={[axleX, wheelR, -wheelZ]} spinRef={wheelSpinRef} flip />
      </group>

      {/* Tilted Purple Photovoltaic Solar Panel Assembly */}
      <group ref={panelGroupRef} position={[L * 0.04, deckY + panelRise, 0]}>
        {/* Anodised support struts */}
        {!exploded && [-panelW * 0.32, panelW * 0.32].map((sx) => (
          <mesh key={sx} position={[sx, -0.11, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.026, 0.24, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.78} />
          </mesh>
        ))}
        {/* Tilting panel frame */}
        <group rotation={[0, 0, clampedTiltRad]}>
          {/* Brushed aluminium frame */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[panelW + 0.08, 0.042, panelD + 0.08]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.28} metalness={0.78} />
          </mesh>
          {/* Silicon photovoltaic cell surface */}
          <mesh position={[0, 0.024, 0]} receiveShadow>
            <boxGeometry args={[panelW, 0.008, panelD]} />
            <meshStandardMaterial
              map={cellTex || undefined}
              color={cellTex ? '#ffffff' : '#593b94'}
              roughness={0.18}
              metalness={0.45}
            />
          </mesh>
          {/* Dynamic shading overlay strip in solar mode */}
          {mode === 'solar' && clampedShade > 0.01 && (
            <mesh position={[panelW * 0.5 - (panelW * clampedShade) / 2, 0.032, 0]}>
              <boxGeometry args={[panelW * clampedShade, 0.006, panelD + 0.01]} />
              <meshStandardMaterial color="#0f172a" transparent opacity={0.62} roughness={0.9} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}

export default function SolarMotion3DStage(props) {
  const {
    mode = 'assembly',
    playing = true,
    exploded = false,
    exceedsEnvelope = false
  } = props;
  const [preset, setPreset] = useState(mode === 'drivetrain' ? 'mesh' : 'iso');

  const presets = mode === 'drivetrain'
    ? [['mesh', 'Gear Mesh'], ['side', 'Side'], ['iso', '3/4 View']]
    : [['iso', 'Isometric'], ['top', 'Top'], ['side', 'Side'], ['front', 'Front']];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <div style={{ position: 'relative', width: '100%', height: mode === 'drivetrain' ? 260 : 300, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(148, 163, 184, 0.35)', background: 'linear-gradient(180deg, #dbeafe 0%, #eef6ff 62%, #e2e8f0 100%)' }}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: mode === 'drivetrain' ? [-1.35, 0.95, 1.65] : [2.85, 1.75, 3.05], fov: 36, near: 0.1, far: 40 }}
          gl={{ antialias: true, powerPreference: 'default' }}
          aria-label={`Interactive 3D Solar Car ${mode} model`}
        >
          <color attach="background" args={['#e6f1fc']} />
          <fog attach="fog" args={['#e6f1fc', 8, 18]} />
          <hemisphereLight args={['#f0f7ff', '#cbd5e1', 0.95]} />
          <directionalLight position={[-3.2, 2.4, -2.5]} intensity={0.55} color="#bfdbfe" />

          {/* Clean studio floor plane + architectural 10 mm grid */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
            <planeGeometry args={[18, 18]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.85} metalness={0.05} />
          </mesh>
          <gridHelper args={[6, 60, '#94a3b8', '#cbd5e1']} position={[0, 0, 0]} />

          <SolarCarModel {...props} playing={playing} exploded={exploded} exceedsEnvelope={exceedsEnvelope} />

          <ContactShadows
            position={[0, 0.002, 0]}
            opacity={0.34}
            scale={6}
            blur={1.9}
            far={2.5}
            color="#334155"
          />
          <CameraRig preset={preset} mode={mode} />
        </Canvas>

        {/* Camera preset pills overlaid bottom-left */}
        <div style={{ position: 'absolute', left: 8, bottom: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {presets.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              aria-pressed={preset === id}
              style={{
                padding: '3px 8px',
                fontSize: '0.72rem',
                fontWeight: 600,
                borderRadius: 6,
                border: preset === id ? '1px solid #8250a0' : '1px solid rgba(15, 23, 42, 0.16)',
                background: preset === id ? '#8250a0' : 'rgba(255, 255, 255, 0.88)',
                color: preset === id ? '#ffffff' : '#0f172a',
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
