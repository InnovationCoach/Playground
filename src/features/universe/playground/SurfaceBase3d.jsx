import { useCallback, useEffect, useMemo, useState } from 'react';
import { CELL, CLICK_JITTER, GRID_SIZE, PAD_CELL, cellToWorld } from './buildBay.js';
import { BaseLayout3D, HomePad, PartModel } from './buildParts3d.jsx';
import { GhostPart, PlotOutline } from './buildGuides3d.jsx';
import { StormReplay, WindArrow } from './stormReplay3d.jsx';
import { cellHeights } from './surfaceStorm.js';
import { layoutStatus } from './buildVisuals.js';

/** A clickable plot on the real ground. */
function GroundPlot({ x, z, y, filled, hover, onPick, onHover }) {
  const [wx, wz] = cellToWorld(x, z);
  return <mesh position={[wx, y + 0.06, wz]} rotation={[-Math.PI / 2, 0, 0]}
    onClick={(e) => { if (e.delta < CLICK_JITTER) { e.stopPropagation(); onPick(x, z); } }}
    onPointerOver={(e) => { e.stopPropagation(); onHover([x, z]); document.body.style.cursor = 'pointer'; }}
    onPointerOut={() => { onHover(null); document.body.style.cursor = ''; }}>
    <planeGeometry args={[CELL * 0.92, CELL * 0.92]} />
    <meshBasicMaterial color={hover ? '#7dd3fc' : filled ? '#64748b' : '#e2e8f0'} transparent opacity={hover ? 0.6 : 0.28} depthWrite={false} toneMapped={false} />
  </mesh>;
}

/**
 * The learner's base on a planet surface. Normally it just shows the saved layout.
 * In build mode it adds plots on the real ground: tap a part to select it (then turn, move or remove
 * it from the panel), tap an empty plot to place the chosen part. The part in hand shows see-through
 * with a green outline where it fits and a red one where it does not, as in the Build Bay.
 * In storm mode it plays the storm replay where the base actually stands.
 * `groundAt(x, z)` is the scene's world ground height.
 */
export function SurfaceBase({ powered = true, items = [], base, groundAt, motion = false, build = null, storm = null, onHeights }) {
  const [hover, setHover] = useState(null);
  const [ax, ay, az] = base.anchor;
  const layout = useMemo(() => layoutStatus(items), [items]);
  const heights = useMemo(() => cellHeights(base, groundAt), [base, groundAt]);
  useEffect(() => { onHeights?.(heights); }, [heights, onHeights]);
  const localY = useCallback((x, z) => (heights[z][x] - ay) / base.scale, [heights, ay, base.scale]);
  // Ground height at any point in the base's own units, so storm water can follow the real terrain.
  const groundAtLocal = useCallback((x, z) => {
    const wy = groundAt(ax + x * base.scale, az + z * base.scale);
    return ((base.floor == null ? wy : Math.max(wy, base.floor)) - ay) / base.scale;
  }, [groundAt, ax, ay, az, base.scale, base.floor]);

  if (!build && !storm) {
    if (!items.length) return null;
    return <BaseLayout3D powered={powered} items={items} anchor={base.anchor} groundAt={(x, z) => (base.floor == null ? groundAt(x, z) : Math.max(groundAt(x, z), base.floor))} scale={base.scale} motion={motion} />;
  }

  const occupied = new Set(items.map((it) => `${it.x},${it.z}`));
  const plots = [];
  if (build) for (let x = 0; x < GRID_SIZE; x += 1) for (let z = 0; z < GRID_SIZE; z += 1) if (!(x === PAD_CELL.x && z === PAD_CELL.z)) plots.push([x, z]);
  const movingItem = build?.moving ? items.find((it) => it.x === build.moving[0] && it.z === build.moving[1]) : null;
  const inHand = movingItem ? movingItem.partId : build?.armed || null;
  const hoverPad = hover && hover[0] === PAD_CELL.x && hover[1] === PAD_CELL.z;
  const hoverOk = Boolean(hover && !hoverPad && !occupied.has(`${hover[0]},${hover[1]}`));
  const ghostCell = inHand && hover ? hover : null;

  return <group position={[ax, ay, az]} scale={base.scale}>
    {storm ? <StormReplay storm={storm.result} items={items} motion={motion} calm={storm.calm} runId={storm.runId} onDone={storm.onDone} groundY={localY} groundAtLocal={groundAtLocal} /> : <>
      <group position={[0, localY(PAD_CELL.x, PAD_CELL.z), 0]}><HomePad motion={motion} /></group>
      {items.map((it) => { const [wx, wz] = cellToWorld(it.x, it.z); return <group key={`${it.x},${it.z}`} position={[wx, localY(it.x, it.z), wz]} rotation={[0, (it.rot || 0) * (Math.PI / 2), 0]}>
        <PartModel partId={it.partId} motion={motion} status={layout.statusAt(it)} rot={it.rot || 0} windFrom={build?.windFrom || null} />
      </group>; })}
      {build?.windFrom && <WindArrow windFrom={build.windFrom} />}
    </>}
    {plots.map(([x, z]) => <GroundPlot key={`${x},${z}`} x={x} z={z} y={localY(x, z)} filled={occupied.has(`${x},${z}`)}
      hover={hover && hover[0] === x && hover[1] === z} onPick={build.onPick} onHover={setHover} />)}
    {build?.selected && !build.moving && <PlotOutline cell={build.selected} ok y={localY} />}
    {build?.moving && <PlotOutline cell={build.moving} ok y={localY} />}
    {ghostCell && <GhostPart partId={inHand} cell={ghostCell} rot={movingItem ? movingItem.rot || 0 : build.rot || 0} ok={hoverOk} y={localY} />}
  </group>;
}
