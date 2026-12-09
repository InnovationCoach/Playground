import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { CELL, GRID_SIZE, cellToWorld } from './buildBay.js';
import { PartModel } from './buildParts3d.jsx';

/**
 * 3D guides shared by the Build Bay and the surface storm test: plot outlines, a see-through
 * ghost of the part in hand, tinted plots (good, avoid, wind shadow, "show me"), a compass ring
 * and the links between parts joined to the landing pad. `y(x, z)` lifts a plot to the ground.
 */
const flat = () => 0;

/** A crisp 1 × 1 plot outline: green where the part can go, red where it cannot. */
export function PlotOutline({ cell, ok, y = flat }) {
  const [wx, wz] = cellToWorld(cell[0], cell[1]);
  const h = CELL / 2;
  const pts = useMemo(() => new Float32Array([-h, 0, -h, h, 0, -h, h, 0, -h, h, 0, h, h, 0, h, -h, 0, h, -h, 0, h, -h, 0, -h]), [h]);
  const col = ok ? '#22c55e' : '#ef4444';
  return <group position={[wx, y(cell[0], cell[1]) + 0.04, wz]}>
    <lineSegments userData={{ noShadow: true }}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry>
      <lineBasicMaterial color={col} linewidth={2} />
    </lineSegments>
    <mesh rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }}><planeGeometry args={[CELL * 0.98, CELL * 0.98]} /><meshBasicMaterial color={col} transparent opacity={0.22} depthWrite={false} /></mesh>
  </group>;
}

/** The part in hand, see-through, so the learner can tell it apart from parts already placed. */
export function GhostPart({ partId, cell, rot = 0, ok = true, y = flat }) {
  const ref = useRef(null);
  useEffect(() => {
    // Own copies of the materials: the part models share theirs with the placed parts.
    ref.current?.traverse((o) => {
      if (!o.isMesh || o.userData.ghosted) return;
      o.userData.ghosted = true;
      o.userData.noShadow = true;
      o.castShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const ghost = mats.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.5; c.depthWrite = false; return c; });
      o.material = Array.isArray(o.material) ? ghost : ghost[0];
    });
  }, [partId, ok]);
  if (!partId || !cell) return null;
  const [wx, wz] = cellToWorld(cell[0], cell[1]);
  return <>
    <PlotOutline cell={cell} ok={ok} y={y} />
    {ok && <group ref={ref} position={[wx, y(cell[0], cell[1]), wz]} rotation={[0, rot * (Math.PI / 2), 0]}>
      <group scale={0.98}><PartModel key={partId} partId={partId} /></group>
    </group>}
  </>;
}

/** Plots washed in one colour (good plots, plots to avoid, wind shadow, "show me"). */
export function CellTint({ cells, color, opacity = 0.45, lift = 0.05, y = flat }) {
  if (!cells?.length) return null;
  return <group>
    {cells.map((c) => {
      const cx = Array.isArray(c) ? c[0] : c.x;
      const cz = Array.isArray(c) ? c[1] : c.z;
      const op = Array.isArray(c) ? opacity : opacity * Math.min(1, (c.strength ?? 1) / 0.55);
      const [wx, wz] = cellToWorld(cx, cz);
      return <mesh key={`${cx},${cz}`} position={[wx, y(cx, cz) + lift, wz]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }} raycast={() => null}>
        <planeGeometry args={[CELL * 0.9, CELL * 0.9]} />
        <meshBasicMaterial color={color} transparent opacity={op} depthWrite={false} toneMapped={false} />
      </mesh>;
    })}
  </group>;
}

/** N / E / S / W around the plot map. North is row 1 (−z), as on the 2D map. */
export function CompassRing() {
  const r = (GRID_SIZE * CELL) / 2 + 3.2;
  const marks = [['N', 0, -r], ['E', r, 0], ['S', 0, r], ['W', -r, 0]];
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} userData={{ noShadow: true }} raycast={() => null}>
      <ringGeometry args={[r - 0.12, r + 0.12, 96]} />
      <meshBasicMaterial color="#94a3b8" transparent opacity={0.5} depthWrite={false} />
    </mesh>
    {marks.map(([t, x, z]) => <Html key={t} position={[x, 0.4, z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span className={`bb-compass${t === 'N' ? ' is-north' : ''}`} aria-hidden="true">{t}</span>
    </Html>)}
  </group>;
}

/** Thin lime links between plots that share a side and are joined to the landing pad. */
export function JoinLinks({ links, y = flat }) {
  if (!links?.length) return null;
  return <group>
    {links.map(([[ax, az], [bx, bz]]) => {
      const [wa, za] = cellToWorld(ax, az);
      const [wb, zb] = cellToWorld(bx, bz);
      const horizontal = az === bz;
      return <mesh key={`${ax},${az}-${bx},${bz}`} position={[(wa + wb) / 2, Math.max(y(ax, az), y(bx, bz)) + 0.09, (za + zb) / 2]} userData={{ noShadow: true }} raycast={() => null}>
        <boxGeometry args={horizontal ? [CELL * 0.6, 0.06, 0.28] : [0.28, 0.06, CELL * 0.6]} />
        <meshBasicMaterial color="#96d700" transparent opacity={0.85} toneMapped={false} />
      </mesh>;
    })}
  </group>;
}
