/**
 * The live 3D bunker: a cut-away diorama with the surface on top and the
 * bunker floor underground. In build mode learners click cells to place the
 * selected module. In simulation mode the surface plays the hazard for the
 * chosen day (heat haze, storm, smoke, flood) and the inside shows its effect
 * (temperature tint, smoke, water on the floor, modules losing power).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { COLS, ROWS, CELLS, MODULES, FLOOD_LIMIT_L, canPlace, rowOf, colOf } from './bunkerModel.js';
import { buildModule } from './bunker3D.js';

const CELL = 1.2;
const W = COLS * CELL;
const D = ROWS * CELL;
const HULL_DEPTH = { steel: 1.9, concrete: 2.3, deep: 3.2 };
const WALL = { steel: 0.08, concrete: 0.2, deep: 0.3 };

const cellPos = (i, floorY) => [(colOf(i) - (COLS - 1) / 2) * CELL, floorY, (rowOf(i) - (ROWS - 1) / 2) * CELL];

function tempColour(t) {
  // 22 °C cool blue -> 30 °C neutral -> 38 °C hot red
  const c = new THREE.Color();
  const k = Math.max(0, Math.min(1, (t - 22) / 16));
  c.setHSL(0.6 - 0.6 * k, 0.55, 0.32);
  return c;
}

function ModulePiece({ id, position, powered, failing }) {
  const obj = useMemo(() => buildModule(id), [id]);
  const spin = useRef();
  useEffect(() => { spin.current = obj.getObjectByName('spin'); }, [obj]);
  useEffect(() => () => obj.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }), [obj]);
  useEffect(() => {
    obj.traverse((o) => {
      if (!o.material) return;
      if (o.userData.baseEmissive === undefined) o.userData.baseEmissive = o.material.emissiveIntensity || 0;
      o.material.emissive = o.material.emissive || new THREE.Color();
      if (failing) { o.material.emissive.set('#ef4444'); o.material.emissiveIntensity = 0.45; }
      else if (o.userData.baseEmissive) { o.material.emissiveIntensity = o.userData.baseEmissive * (powered ? 1 : 0.15); }
      else { o.material.emissiveIntensity = 0; }
    });
  }, [obj, powered, failing]);
  useFrame((_, dt) => { if (spin.current && powered) spin.current.rotation.z += dt * 4; });
  return <primitive object={obj} position={position} scale={1.05} />;
}

function Cell({ index, floorY, tool, onClick, hovered, setHovered, building }) {
  const valid = !tool || tool === 'erase' || canPlace(tool, index);
  const isHover = hovered === index;
  const [x, , z] = cellPos(index, floorY);
  return (
    <mesh
      position={[x, floorY + 0.011, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerOver={(e) => { if (!building) return; e.stopPropagation(); setHovered(index); }}
      onPointerOut={() => building && setHovered((h) => (h === index ? null : h))}
      onClick={(e) => { if (!building) return; e.stopPropagation(); onClick(index); }}
    >
      <planeGeometry args={[CELL * 0.96, CELL * 0.96]} />
      <meshStandardMaterial
        color={isHover ? (valid ? '#38bdf8' : '#ef4444') : rowOf(index) === 0 ? '#2b5c8f' : '#475569'}
        emissive={isHover ? (valid ? '#0ea5e9' : '#b91c1c') : '#000000'} emissiveIntensity={isHover ? 0.5 : 0}
        transparent opacity={building ? (isHover ? 0.95 : 0.8) : 0.25}
      />
    </mesh>
  );
}

function Particles({ count, colour, area, height, speed, size, kind }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      p[i * 3] = (Math.random() - 0.5) * area;
      p[i * 3 + 1] = Math.random() * height;
      p[i * 3 + 2] = (Math.random() - 0.5) * area;
    }
    return p;
  }, [count, area, height]);
  useFrame((_, dt) => {
    const a = ref.current?.geometry.attributes.position;
    if (!a) return;
    for (let i = 0; i < count; i += 1) {
      if (kind === 'rain') {
        a.array[i * 3 + 1] -= dt * speed;
        a.array[i * 3] += dt * speed * 0.35;
        if (a.array[i * 3 + 1] < 0) { a.array[i * 3 + 1] = height; a.array[i * 3] = (Math.random() - 0.5) * area; }
      } else {
        a.array[i * 3 + 1] += dt * speed;
        a.array[i * 3] += Math.sin((a.array[i * 3 + 1] + i) * 0.7) * dt * 0.3;
        if (a.array[i * 3 + 1] > height) a.array[i * 3 + 1] = 0;
      }
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref} position={[0, 0.1, 0]}>
      <bufferGeometry><bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} /></bufferGeometry>
      <pointsMaterial color={colour} size={size} transparent opacity={kind === 'rain' ? 0.7 : 0.55} depthWrite={false} />
    </points>
  );
}

function Tree({ position, burnt, windy }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = windy ? Math.sin(clock.elapsedTime * 6 + position[0]) * 0.25 - 0.3 : 0;
  });
  return (
    <group ref={ref} position={position}>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.06, 0.08, 0.6, 8]} /><meshStandardMaterial color={burnt ? '#1c1917' : '#78350f'} /></mesh>
      <mesh position={[0, 0.85, 0]} castShadow><coneGeometry args={[0.38, 0.9, 10]} /><meshStandardMaterial color={burnt ? '#292524' : '#15803d'} /></mesh>
    </group>
  );
}

function Surface({ hullId, grid, day }) {
  const out = day?.outside;
  const doorIndex = grid.findIndex((c) => MODULES[c]?.kind === 'door');
  const solarCount = grid.filter((c) => c === 'solar').length;
  const solarAlive = day ? day.solarAlive : true;
  const burnt = out && out.aqi >= 900;
  const windy = out && out.wind >= 60;
  const floodY = out ? out.flood * 1.1 : 0;
  const depth = HULL_DEPTH[hullId] || 2;
  const [dx, , dz] = doorIndex >= 0 ? cellPos(doorIndex, 0) : [0, 0, 0];
  const ground = burnt ? '#3f3f46' : out?.label === 'Extreme heat' ? '#a16207' : '#4d7c0f';
  const trees = [[-W / 2 - 1.2, 0, -1.5], [-W / 2 - 1.6, 0, 1.4], [W / 2 + 1.3, 0, -0.6], [W / 2 + 1.1, 0, 1.8], [-1.5, 0, -D / 2 - 1.3], [2.4, 0, -D / 2 - 1.5]];
  return (
    <group>
      {/* surface ring around the bunker, see-through above it */}
      {/* the front strip is cut away so the whole floor stays in view */}
      {[[0, -D / 2 - 1.75, W + 7, 3.5], [-W / 2 - 1.75, 0, 3.5, D], [W / 2 + 1.75, 0, 3.5, D]].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, -0.15, z]} receiveShadow><boxGeometry args={[w, 0.3, d]} /><meshStandardMaterial color={ground} roughness={0.95} /></mesh>
      ))}
      {/* soil walls showing the cut-away */}
      {[[-1, 0], [1, 0], [0, -1]].map(([sx, sz], i) => (
        <mesh key={`soil${i}`} position={[sx * (W / 2 + 1.75), -depth / 2 - 0.3, sz * (D / 2 + 1.75)]}>
          <boxGeometry args={[sx ? 3.5 : W + 7, depth + 0.3, sz ? 3.5 : D]} />
          <meshStandardMaterial color="#57381f" roughness={1} />
        </mesh>
      ))}
      {/* entrance shaft */}
      {doorIndex >= 0 && (
        <group position={[dx, 0, dz - CELL * 0.45]}>
          <mesh position={[0, -depth / 2 + 0.2, 0]}><boxGeometry args={[0.5, depth, 0.5]} /><meshStandardMaterial color="#475569" transparent opacity={0.55} /></mesh>
          <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.38, 0.38, 0.12, 24]} /><meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} /></mesh>
        </group>
      )}
      {/* solar panels live on the surface, so storms can take them */}
      {Array.from({ length: solarCount }).map((_, i) => (
        <group key={`sol${i}`} position={[-W / 2 - 1.5 + (i % 2) * 1.2, 0.05, -D / 2 - 1 - Math.floor(i / 2) * 1.1]}
          rotation={solarAlive ? [0, 0, 0] : [0.9, 0.6, 1.2]}>
          <mesh position={[0, 0.5, 0]} rotation={[-0.5, 0, 0]} castShadow>
            <boxGeometry args={[1, 0.04, 0.65]} /><meshStandardMaterial color={solarAlive ? '#1e40af' : '#3f3f46'} metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.03, 0.03, 0.5, 6]} /><meshStandardMaterial color="#64748b" /></mesh>
        </group>
      ))}
      {trees.map((p, i) => <Tree key={i} position={p} burnt={burnt} windy={windy} />)}
      {floodY > 0 && (
        <mesh position={[0, floodY / 2, 0]}><boxGeometry args={[W + 7, floodY, D + 7]} /><meshStandardMaterial color="#1d4ed8" transparent opacity={0.45} roughness={0.1} metalness={0.3} /></mesh>
      )}
      {out && out.aqi > 250 && <Particles count={500} colour={out.aqi > 800 ? '#57534e' : '#a8a29e'} area={W + 6} height={5} speed={0.6} size={0.22} kind="smoke" />}
      {out && out.aqi >= 900 && <Particles count={160} colour="#f97316" area={W + 5} height={2.5} speed={1.2} size={0.12} kind="smoke" />}
      {out && (out.wind >= 40 || out.flood > 0 || out.label === 'Heavy rain') && <Particles count={700} colour="#bfdbfe" area={W + 6} height={6} speed={9} size={0.05} kind="rain" />}
    </group>
  );
}

function Bunker({ hullId, grid, tool, onCellClick, building, day, hovered, setHovered }) {
  const depth = HULL_DEPTH[hullId] || 2;
  const floorY = -depth;
  const wall = WALL[hullId] || 0.12;
  const hullColour = { steel: '#94a3b8', concrete: '#a8a29e', deep: '#57534e' }[hullId] || '#64748b';
  const wallH = 1.25;
  const floodH = day ? Math.min(1, day.floodInside / FLOOD_LIMIT_L) * 0.8 : 0;
  const smoky = day && day.insideAqi > 100;
  const usesPower = (id) => Boolean(MODULES[id]?.power);
  return (
    <group>
      <mesh position={[0, floorY - 0.06, 0]} receiveShadow>
        <boxGeometry args={[W + wall * 2, 0.12, D + wall * 2]} />
        <meshStandardMaterial color={day ? tempColour(day.insideTemp) : '#273449'} />
      </mesh>
      {/* walls: back and sides solid, front low so the inside stays visible */}
      <mesh position={[0, floorY + wallH / 2, -D / 2 - wall / 2]}><boxGeometry args={[W + wall * 2, wallH, wall]} /><meshStandardMaterial color={hullColour} metalness={hullId === 'steel' ? 0.6 : 0.05} roughness={0.7} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + wall / 2), floorY + wallH / 2, 0]}><boxGeometry args={[wall, wallH, D]} /><meshStandardMaterial color={hullColour} metalness={hullId === 'steel' ? 0.6 : 0.05} roughness={0.7} /></mesh>
      ))}
      <mesh position={[0, floorY + 0.2, D / 2 + wall / 2]}><boxGeometry args={[W + wall * 2, 0.4, wall]} /><meshStandardMaterial color={hullColour} /></mesh>
      {/* damage cracks */}
      {day && day.integrity < 70 && (
        <mesh position={[0, floorY + wallH * 0.6, -D / 2 + 0.01]}><planeGeometry args={[W * (1 - day.integrity / 100), 0.06]} /><meshBasicMaterial color="#ef4444" /></mesh>
      )}
      {Array.from({ length: CELLS }).map((_, i) => (
        <Cell key={i} index={i} floorY={floorY} tool={tool} onClick={onCellClick} hovered={hovered} setHovered={setHovered} building={building} />
      ))}
      {grid.map((id, i) => (id ? (
        <ModulePiece key={`${i}-${id}`} id={id} position={cellPos(i, floorY)}
          powered={!day || !usesPower(id) || day.powered >= 1}
          failing={Boolean(day && usesPower(id) && day.powered < 0.5)} />
      ) : null))}
      {floodH > 0 && <mesh position={[0, floorY + floodH / 2, 0]}><boxGeometry args={[W, floodH, D]} /><meshStandardMaterial color="#2563eb" transparent opacity={0.5} /></mesh>}
      {smoky && <mesh position={[0, floorY + 0.7, 0]}><boxGeometry args={[W, 1.2, D]} /><meshStandardMaterial color="#78716c" transparent opacity={Math.min(0.55, day.insideAqi / 500)} depthWrite={false} /></mesh>}
    </group>
  );
}

function Sky({ day }) {
  const out = day?.outside;
  let bg = '#0b1730';
  let sun = 2.2;
  if (out) {
    sun = 0.4 + out.sun * 2.4;
    if (out.aqi >= 900) bg = '#3b1a12';
    else if (out.aqi > 250) bg = '#3f3a36';
    else if (out.wind >= 60) bg = '#0f1b2d';
    else if (out.flood > 0) bg = '#1e293b';
    else if (out.temp >= 44) bg = '#4a2511';
  }
  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 14, 30]} />
      <hemisphereLight args={['#dbeafe', '#3f2a17', 0.9]} />
      <directionalLight position={[6, 10, 5]} intensity={sun} castShadow shadow-mapSize={[1024, 1024]} color={out && out.temp >= 44 ? '#fed7aa' : '#ffffff'} />
      <pointLight position={[0, -0.6, 1.5]} intensity={14} distance={10} color="#e0f2fe" />
      <pointLight position={[0, -0.6, -1.5]} intensity={8} distance={8} color="#fde68a" />
    </>
  );
}

export function BunkerScene3D({ hullId, grid, tool, onCellClick, building = true, day = null, height = 460 }) {
  const [hovered, setHovered] = useState(null);
  useEffect(() => { if (!building) setHovered(null); }, [building]);
  return (
    <div className="bk-scene" style={{ height }} data-testid="bunker-scene-3d">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 6.4, 5.6], fov: 42 }} onPointerMissed={() => setHovered(null)}>
        <Sky day={day} />
        <Surface hullId={hullId} grid={grid} day={day} />
        <Bunker hullId={hullId} grid={grid} tool={tool} onCellClick={onCellClick} building={building} day={day} hovered={hovered} setHovered={setHovered} />
        <OrbitControls makeDefault enablePan={false} zoomSpeed={0.5} minDistance={4.5} maxDistance={15} maxPolarAngle={Math.PI / 2.05} target={[0, -1.7, 0.3]} />
      </Canvas>
    </div>
  );
}

export default BunkerScene3D;
