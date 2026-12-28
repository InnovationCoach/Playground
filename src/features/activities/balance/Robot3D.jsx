/** The live 3D stance: drag the body or a foot, see the support shape and where the weight lands. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LEGS, WEIGHT_HEIGHT, supportShape, weightPoint } from './balanceModel.js';

const S = 0.05; // 1 unit = 20 mm
const at = (x, y, h = 0) => new THREE.Vector3(-y * S, h * S, -x * S);
const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Shape([[0, 1.1], [0.75, 0], [0.28, 0], [0.28, -1], [-0.28, -1], [-0.28, 0], [-0.75, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
const HIP = { x: 34, y: 25, h: 52 };

function Limb({ from, to, r, color }) {
  const { mid, q, len } = useMemo(() => {
    const d = to.clone().sub(from), length = d.length();
    return { mid: from.clone().add(to).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), len: length };
  }, [from, to]);
  return <mesh position={mid} quaternion={q} castShadow><cylinderGeometry args={[r, r, len, 16]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>;
}

function Ball({ p, r, color, ...rest }) {
  return <mesh position={p} castShadow {...rest}><sphereGeometry args={[r, 20, 20]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>;
}

/** An unseen, larger target so fingers can grab small parts. */
const Grab = ({ p, r, onDown }) => (
  <mesh position={p} onPointerDown={onDown}><sphereGeometry args={[r, 12, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
);

function Leg({ leg, foot, body, lift, selected, onDown }) {
  const sx = Math.sign(leg.x), sy = Math.sign(leg.y);
  const parts = useMemo(() => {
    const hip = at(body.x + sx * HIP.x, body.y + sy * HIP.y, HIP.h), end = at(foot.x, foot.y, 6 + lift * 24);
    const knee = hip.clone().lerp(end, 0.42).add(at(sx * 5, sy * 12, 14));
    return { hip, knee, end };
  }, [body, foot, lift, sx, sy]);
  return (
    <group>
      <Ball p={parts.hip} r={0.5} color="#e8751a" />
      <Limb from={parts.hip} to={parts.knee} r={0.2} color="#f2efe9" />
      <Ball p={parts.knee} r={0.36} color="#e8751a" />
      <Limb from={parts.knee} to={parts.end} r={0.15} color="#2a2b36" />
      <Ball p={parts.end} r={0.34} color={selected ? '#6d3fe0' : '#17181f'} />
      <Grab p={parts.end} r={0.75} onDown={onDown} />
    </group>
  );
}

function Body({ body, selected, onDown }) {
  return (
    <group position={at(body.x, body.y, 62)} onPointerDown={onDown}>
      <mesh castShadow><boxGeometry args={[2.3, 1, 4.1]} /><meshStandardMaterial color="#f7f4ee" roughness={0.5} /></mesh>
      <mesh position={[0, 0.54, 0.25]} castShadow><boxGeometry args={[1.7, 0.12, 2.7]} /><meshStandardMaterial color={selected ? '#6d3fe0' : '#e8751a'} roughness={0.5} /></mesh>
      <mesh position={[0, 0.35, -2.55]} castShadow><boxGeometry args={[1.9, 1.35, 1.2]} /><meshStandardMaterial color="#f7f4ee" roughness={0.5} /></mesh>
      <mesh position={[0, 0.35, -3.17]}><boxGeometry args={[1.5, 0.95, 0.06]} /><meshStandardMaterial color="#17181f" /></mesh>
      <mesh position={[0, 1.5, -2.5]}><cylinderGeometry args={[0.04, 0.04, 1]} /><meshStandardMaterial color="#8a8a94" /></mesh>
      <mesh position={[0, 2.05, -2.5]}><sphereGeometry args={[0.16, 14, 14]} /><meshStandardMaterial color="#e8751a" /></mesh>
    </group>
  );
}

function Scene({ stance, leg, slope, status, showTriangle, support, selected, onGrab, onDrag, still }) {
  const [anim, setAnim] = useState({ lift: 0, tip: 0 });
  const target = { lift: status === 'plan' ? 0 : 1, tip: status === 'tipped' ? 0.42 : 0 };
  useFrame((_, dt) => {
    if (anim.lift === target.lift && anim.tip === target.tip) return;
    const go = (from, to, speed) => { const step = still ? 9 : Math.min(dt, 0.05) * speed; return Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step; };
    const lift = go(anim.lift, target.lift, 4);
    setAnim({ lift, tip: go(anim.tip, lift > 0.5 || !target.tip ? target.tip : 0, 1.1) });
  });

  const weight = weightPoint(stance, slope);
  const shape = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(supportShape(stance, leg).map((f) => at(f.x, f.y, 1)));
    g.setIndex([0, 1, 2]); g.computeVertexNormals();
    return g;
  }, [stance, leg]);
  useEffect(() => () => shape.dispose(), [shape]);

  // Tipping turns the whole robot around the edge it falls over.
  const { a, out } = support.edge;
  const pivot = at(a.x, a.y), axis = UP.clone().cross(at(out.x, out.y).normalize());
  const turn = new THREE.Quaternion().setFromAxisAngle(axis, anim.tip);
  const tone = { plan: '#6d3fe0', safe: '#1f9254', close: '#d98a00', tipped: '#d43a2f' }[status];

  return (
    <group rotation-x={slope * Math.PI / 180}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow onPointerMove={(e) => onDrag(e.object.parent.worldToLocal(e.point.clone()))}>
        <planeGeometry args={[60, 60]} /><meshStandardMaterial color="#e9d9c3" roughness={1} />
      </mesh>
      <gridHelper args={[60, 120, '#d3bd9f', '#dccab0']} position-y={0.01} />
      <mesh position={at(-4, -86, 1)} rotation-x={-Math.PI / 2}><shapeGeometry args={[FRONT]} /><meshBasicMaterial color="#8a6f4d" /></mesh>
      {(showTriangle || status !== 'plan') && (
        <mesh geometry={shape}><meshBasicMaterial color={tone} transparent opacity={0.42} side={THREE.DoubleSide} /></mesh>
      )}
      <mesh position={at(weight.x, weight.y, 2)} rotation-x={-Math.PI / 2}><circleGeometry args={[0.24, 24]} /><meshBasicMaterial color="#17181f" /></mesh>
      <mesh position={at(weight.x, weight.y, 1.6)} rotation-x={-Math.PI / 2}><circleGeometry args={[0.36, 24]} /><meshBasicMaterial color="#fff" /></mesh>
      <group position={pivot} quaternion={turn}>
        <group position={pivot.clone().negate()}>
          <Body body={stance.body} selected={selected === 'body'} onDown={(e) => { e.stopPropagation(); onGrab('body', e); }} />
          {LEGS.map((l) => (
            <Leg key={l.id} leg={l} foot={stance.feet[l.id]} body={stance.body} lift={l.id === leg ? anim.lift : 0}
              selected={selected === l.id} onDown={(e) => { e.stopPropagation(); onGrab(l.id, e); }} />
          ))}
        </group>
      </group>
      {anim.tip === 0 && <Limb from={at(stance.body.x, stance.body.y, WEIGHT_HEIGHT)} to={at(weight.x, weight.y, 2)} r={0.035} color="#17181f" />}
    </group>
  );
}

function Aim() {
  const { camera, size } = useThree();
  useEffect(() => {
    camera.fov = size.width < size.height * 1.15 ? 46 : 38; // step back on narrow phones
    camera.position.set(5.2, 11.5, 11);
    camera.lookAt(0, 0.6, -0.4);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export function Robot3D({ onMove, onSelect, ...scene }) {
  const drag = useRef(null), box = useRef(null);
  useEffect(() => {
    const el = box.current;
    // Swiping the page still works; only a drag that starts on the robot holds it still.
    const hold = (e) => { if (drag.current) e.preventDefault(); };
    const drop = () => { drag.current = null; };
    el.addEventListener('touchmove', hold, { passive: false });
    window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
    return () => { el.removeEventListener('touchmove', hold); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop); };
  }, []);
  return (
    <div ref={box} className="bl-stage" aria-hidden="true">
      <Canvas shadows dpr={[1, 2]} frameloop="demand" camera={{ fov: 34 }}>
        <color attach="background" args={['#f3e8da']} />
        <Aim />
        <ambientLight intensity={1.9} />
        <directionalLight position={[6, 14, 5]} intensity={2.1} castShadow shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />
        <Scene {...scene}
          onGrab={(id) => { onSelect(id); drag.current = { id, from: null, start: id === 'body' ? scene.stance.body : scene.stance.feet[id] }; }}
          onDrag={(p) => {
            const d = drag.current;
            if (!d) return;
            if (!d.from) { d.from = p; return; }
            onMove(d.id, d.start.x - (p.z - d.from.z) / S, d.start.y - (p.x - d.from.x) / S);
          }} />
      </Canvas>
    </div>
  );
}
export default Robot3D;
