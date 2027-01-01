/** The 3D models for the moving floor. Loaded only when a lesson needs them. */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const C = { base: '#d9d1f3', panel: '#6a3df0', rim: '#3d1fa3', shoe: '#18a0a0', shoeDark: '#0c6f78', white: '#ffffff', steel: '#aab4c8', dark: '#2b2f42', motor: '#e8862e', copper: '#d9772b', board: '#12805c', red: '#e5322d', blue: '#2f6fe0', wire: '#e5483f', wireMinus: '#33384d', store: '#25c77a', gold: '#ffc21a', crystal: '#f2ede0', brass: '#d9a521' };
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const Ghost = createContext(false);

function Mat({ color, metal = 0, rough = 0.42, glow = 0, clear = 1, ...rest }) {
  const ghost = useContext(Ghost);
  const opacity = ghost ? 0.13 : clear;
  return <meshStandardMaterial key={opacity < 1 ? 'clear' : 'solid'} color={color} metalness={metal} roughness={rough} emissive={color} emissiveIntensity={ghost ? 0 : glow} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} {...rest} />;
}
const Shadow = (props) => { const ghost = useContext(Ghost); return <mesh castShadow={!ghost} receiveShadow {...props} />; };

function Block({ size, r = 0.1, children, ...rest }) {
  const geometry = useMemo(() => new RoundedBoxGeometry(...size, 4, Math.min(r, ...size.map((s) => s / 2.01))), [size.join(), r]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <Shadow geometry={geometry} {...rest}>{children}</Shadow>;
}
const Rod = ({ r = 0.1, r2 = r, h = 1, seg = 40, children, ...rest }) => <Shadow {...rest}><cylinderGeometry args={[r2, r, h, seg]} />{children}</Shadow>;

function Tube({ points, r = 0.06, color, metal = 0, rough = 0.45 }) {
  const geometry = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.25), points.length * 10, r, 12), [points, r]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <Shadow geometry={geometry}><Mat color={color} metal={metal} rough={rough} /></Shadow>;
}
const helix = (turns, radius, height) => Array.from({ length: turns * 12 + 1 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a) * radius, (i / (turns * 12)) * height, Math.sin(a) * radius]; });

/** A round badge or a letter that always faces the learner. */
function Badge({ text, color = C.dark, size = 0.62, ...rest }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = color; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
    g.fillStyle = color === C.gold ? '#1b1838' : '#fff'; g.font = '800 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 69);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [text, color]);
  useEffect(() => () => map.dispose(), [map]);
  return <sprite scale={[size, size, 1]} renderOrder={5} {...rest}><spriteMaterial map={map} depthTest={false} toneMapped={false} /></sprite>;
}

/** Moves numbers smoothly toward their targets, and asks for new frames only while something moves. */
function useGlide(targets, apply, speed = 11) {
  const now = useRef(null), { invalidate } = useThree();
  const key = targets.join();
  useEffect(() => { invalidate(); }, [key, invalidate]);
  useFrame((_, dt) => {
    const first = !now.current;
    if (first) now.current = [...targets];
    let moving = false;
    now.current = now.current.map((v, i) => { const next = calm() ? targets[i] : v + (targets[i] - v) * (1 - Math.exp(-speed * Math.min(dt, 0.05))); if (Math.abs(next - targets[i]) > 0.002) { moving = true; return next; } return targets[i]; });
    apply(now.current);
    if (moving) invalidate();
  });
}

function Shoe() {
  const { upper, sole } = useMemo(() => {
    const u = new THREE.Shape(); u.moveTo(-1, 0); u.lineTo(-1.02, 1); u.quadraticCurveTo(-0.9, 1.22, -0.3, 1.1); u.quadraticCurveTo(-0.15, 0.72, 0.45, 0.6); u.quadraticCurveTo(1.22, 0.5, 1.25, 0);
    const s = new THREE.Shape(); s.moveTo(-1.08, 0); s.lineTo(-1.06, 0.22); s.lineTo(1.28, 0.22); s.quadraticCurveTo(1.42, 0.1, 1.24, 0);
    const o = (depth, bevel) => ({ depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 });
    return { upper: new THREE.ExtrudeGeometry(u, o(0.5, 0.16)).translate(0, 0.16, -0.25), sole: new THREE.ExtrudeGeometry(s, o(0.68, 0.08)).translate(0, 0.08, -0.34) };
  }, []);
  useEffect(() => () => { upper.dispose(); sole.dispose(); }, [upper, sole]);
  return (<group>
    <Shadow geometry={sole}><Mat color={C.white} /></Shadow>
    <Shadow geometry={upper}><Mat color={C.shoe} /></Shadow>
    {[0, 1, 2].map((i) => <Block key={i} size={[0.1, 0.07, 0.5]} r={0.03} position={[-0.1 + i * 0.23, 1.25 - i * 0.14, 0]} rotation={[0, 0, -0.55]}><Mat color={C.white} /></Block>)}
    <Rod r={0.4} r2={0.44} h={0.34} position={[-0.62, 1.42, 0]}><Mat color={C.white} /></Rod>
    <Rod r={0.44} r2={0.5} h={1.3} position={[-0.62, 2.2, 0]}><Mat color="#34406e" rough={0.8} /></Rod>
  </group>);
}

function Gear() {
  const geometry = useMemo(() => {
    const s = new THREE.Shape(), n = 14;
    for (let i = 0; i < n; i += 1) for (const [f, r] of [[0, 0.62], [0.22, 0.62], [0.34, 0.8], [0.66, 0.8], [0.78, 0.62]]) { const a = ((i + f) / n) * Math.PI * 2; s[i || f ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = 0; i < 5; i += 1) { const a = (i / 5) * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.11, 0, Math.PI * 2, true); s.holes.push(h); }
    return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, -0.1);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <><Shadow geometry={geometry}><Mat color={C.brass} metal={0.55} rough={0.3} /></Shadow><Rod r={0.14} h={0.4} rotation={[Math.PI / 2, 0, 0]}><Mat color={C.steel} metal={0.8} rough={0.25} /></Rod></>;
}

const SPRING = helix(5, 0.2, 1);
const SPOT = { step: [-4.5, 1.9], panel: [-4.5, 2.6], spring: [-4.5, 2.6], gear: [-1.15, 1.05], motor: [-1, 1.35], rectifier: [1.75, 1.25], capacitor: [4, 0.95], led: [5.95, 0.95] };
const BADGES = { step: [-3.1, 4.9, 0.2], panel: [-6.9, 2.35, 1.7], gear: [-1.15, 0.95, 1.1], motor: [-0.6, 2.5, -1.2], rectifier: [1.75, 1.55, 0], capacitor: [4, 3.25, 0], led: [5.95, 2.75, 0], spring: [-6.9, 0.95, 1.7] };
const WIRES = {
  a: [[-0.6, 1.35, -2], [0.2, 1.3, -1.9], [0.5, 0.5, -0.9], [0.95, 0.42, 0]], b: [[2.55, 0.42, 0], [3, 0.36, 0], [3.35, 0.4, 0]],
  c: [[4.65, 0.4, 0], [5, 0.36, 0], [5.4, 0.4, 0]], back: [[5.95, 0.36, 0.6], [5.5, 0.3, 1.5], [2, 0.3, 1.6], [0.3, 0.3, 1.1], [-0.3, 0.6, -0.9], [-0.7, 1, -2]]
};
const ORDER = ['step', 'panel', 'gear', 'motor', 'rectifier', 'capacitor', 'led', 'spring'];

function Floor({ active, built, down, charge, lit, numbers }) {
  const panel = useRef(), shoe = useRef(), gear = useRef(), springs = useRef([]), fill = useRef();
  useGlide([down ? 1 : 0, charge], ([d, q]) => {
    const dip = Math.max(0, (d - 0.45) / 0.55) * 0.42; // the foot lands first, then the panel moves
    panel.current.position.y = -dip;
    shoe.current.position.y = 2.42 + Math.max(0, 1 - d / 0.45) * 0.6 - dip;
    gear.current.rotation.z = -dip / 0.72;
    springs.current.forEach((s) => s && (s.scale.y = 1.72 - dip));
    fill.current.scale.y = Math.max(0.001, q); fill.current.position.y = 0.45 + q * 0.95;
  }, 9);
  const part = (id) => Boolean(built && !built.includes(id));
  return (<group position={[0.35, -1.2, 0]}>
    <Block size={[14.8, 0.3, 5]} r={0.14} position={[-0.2, 0, 0]}><Mat color={C.base} rough={0.75} /></Block>
    {active && <mesh position={[SPOT[active][0], 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[SPOT[active][1] - 0.16, SPOT[active][1], 64]} /><meshBasicMaterial color={C.gold} toneMapped={false} /></mesh>}
    <Ghost.Provider value={part('spring')}>
      {[[-6.3, 1.2], [-2.7, 1.2], [-6.3, -1.2], [-2.7, -1.2]].map(([x, z], i) => <group key={i} position={[x, 0.15, z]}>
        <group ref={(g) => { springs.current[i] = g; }}><Tube points={SPRING} r={0.055} color={C.steel} metal={0.75} rough={0.25} /></group>
        <Rod r={0.09} h={1.2} position={[0, 0.6, 0]}><Mat color={C.dark} /></Rod></group>)}
    </Ghost.Provider>
    <Ghost.Provider value={part('panel')}><group ref={panel}>
      <Block size={[4.7, 0.3, 3.3]} r={0.12} position={[-4.5, 2.02, 0]}><Mat color={C.rim} /></Block>
      <Block size={[4.5, 0.2, 3.1]} r={0.09} position={[-4.5, 2.22, 0]}><Mat color={C.panel} rough={0.55} /></Block>
      <Ghost.Provider value={part('gear')}>
        <Block size={[0.22, 2, 0.3]} r={0.05} position={[-2.14, 1.2, 0.75]}><Mat color={C.steel} metal={0.7} rough={0.3} /></Block>
        {Array.from({ length: 8 }, (_, i) => <Block key={i} size={[0.2, 0.12, 0.3]} r={0.02} position={[-1.98, 0.35 + i * 0.25, 0.75]}><Mat color={C.steel} metal={0.7} rough={0.3} /></Block>)}
      </Ghost.Provider>
    </group></Ghost.Provider>
    <Ghost.Provider value={part('step')}><group ref={shoe} position={[-4.6, 2.42, 0]}><group rotation={[0, 0.12, 0]}><Shoe /></group></group></Ghost.Provider>
    <Ghost.Provider value={part('gear')}><group ref={gear} position={[-1.15, 1.2, 0.75]}><Gear /></group></Ghost.Provider>
    <Ghost.Provider value={part('motor')}><group position={[-1.15, 1.2, -0.85]} rotation={[Math.PI / 2, 0, 0]}>
      <Rod r={0.1} h={1.2} position={[0, 1, 0]}><Mat color={C.steel} metal={0.8} rough={0.25} /></Rod>
      <Rod r={0.78} h={2}><Mat color={C.motor} metal={0.15} rough={0.35} /></Rod>
      <Rod r={0.8} h={0.26} position={[0, 0.9, 0]}><Mat color={C.dark} /></Rod><Rod r={0.8} h={0.26} position={[0, -0.9, 0]}><Mat color={C.dark} /></Rod>
    </group><Block size={[1.5, 0.45, 1.5]} r={0.08} position={[-1.15, 0.35, -0.9]}><Mat color={C.dark} /></Block></Ghost.Provider>
    <Ghost.Provider value={part('rectifier')}>
      <Block size={[1.9, 0.14, 1.9]} r={0.06} position={[1.75, 0.26, 0]} rotation={[0, Math.PI / 4, 0]}><Mat color={C.board} rough={0.5} /></Block>
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], i) => <group key={i} position={[1.75 + x * 0.42, 0.52, z * 0.42]} rotation={[0, x * z > 0 ? Math.PI / 4 : -Math.PI / 4, Math.PI / 2]}>
        <Rod r={0.13} h={0.52}><Mat color={C.dark} /></Rod><Rod r={0.137} h={0.09} position={[0, -0.15, 0]}><Mat color={C.white} /></Rod><Rod r={0.03} h={0.95}><Mat color={C.steel} metal={0.8} rough={0.25} /></Rod></group>)}
    </Ghost.Provider>
    <Ghost.Provider value={part('capacitor')}>
      <group ref={fill} position={[4, 0.45, 0]}><Rod r={0.5} h={1.9}><Mat color={C.store} glow={0.45} /></Rod></group>
      <Rod r={0.64} h={2.1} position={[4, 1.4, 0]} castShadow={false}><Mat color="#9fc4f5" clear={0.3} rough={0.1} /></Rod>
      <Rod r={0.68} h={0.22} position={[4, 0.3, 0]}><Mat color={C.dark} /></Rod><Rod r={0.66} h={0.12} position={[4, 2.48, 0]}><Mat color={C.steel} metal={0.75} rough={0.25} /></Rod>
    </Ghost.Provider>
    <Ghost.Provider value={part('led')}>
      <Rod r={0.68} h={0.3} position={[5.95, 0.45, 0]}><Mat color={C.dark} /></Rod><Rod r={0.52} h={0.7} position={[5.95, 0.9, 0]}><Mat color={C.red} clear={lit ? 1 : 0.72} glow={lit ? 1.7 : 0} rough={0.15} /></Rod>
      <mesh position={[5.95, 1.25, 0]}><sphereGeometry args={[0.52, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color={C.red} clear={lit ? 1 : 0.72} glow={lit ? 1.7 : 0} rough={0.15} /></mesh>
      {lit && <><pointLight position={[5.95, 1.8, 0.9]} color="#ff3b30" intensity={26} distance={7} /><sprite position={[5.95, 1.2, 0]} scale={[4, 4, 1]}><Glow /></sprite></>}
      <Tube points={WIRES.c} color={C.wire} /><Tube points={WIRES.back} color={C.wireMinus} />
    </Ghost.Provider>
    <Ghost.Provider value={part('rectifier')}><Tube points={WIRES.a} color={C.wire} /></Ghost.Provider>
    <Ghost.Provider value={part('capacitor')}><Tube points={WIRES.b} color={C.wire} /></Ghost.Provider>
    {numbers && ORDER.map((id, i) => <Badge key={id} text={String(i + 1)} color={id === active ? C.gold : C.dark} position={BADGES[id]} size={id === active ? 0.86 : 0.66} />)}
  </group>);
}

function Glow() {
  const map = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,90,70,.75)'); r.addColorStop(1, 'rgba(255,60,48,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return <spriteMaterial map={map} depthWrite={false} blending={THREE.AdditiveBlending} />;
}

const COIL = helix(7, 0.95, 2.6);
function MagnetCoil({ at }) {
  const magnet = useRef();
  useGlide([at], ([x]) => { magnet.current.position.x = -4.1 + x * 0.065; }, 22);
  return (<group position={[0.3, 0, 0]}>
    <Block size={[9.6, 0.24, 2.8]} position={[-0.3, -1.35, 0]}><Mat color={C.base} rough={0.75} /></Block>
    <group position={[2.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}><Tube points={COIL} r={0.11} color={C.copper} metal={0.55} rough={0.3} /></group>
    {[0.15, 2.25].map((x) => <Block key={x} size={[0.24, 0.5, 1.6]} position={[x, -1.05, 0]}><Mat color={C.dark} /></Block>)}
    <group ref={magnet}><Block size={[1.4, 0.8, 0.8]} position={[-0.7, 0, 0]}><Mat color={C.blue} /></Block><Block size={[1.4, 0.8, 0.8]} position={[0.7, 0, 0]}><Mat color={C.red} /></Block>
      <Badge text="S" color={C.blue} position={[-0.8, 0.95, 0]} /><Badge text="N" color={C.red} position={[0.8, 0.95, 0]} /></group>
  </group>);
}

function MotorInside({ spin, playing }) {
  const rotor = useRef(), { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [spin, playing, invalidate]);
  useFrame((_, dt) => { if (!spin || !playing) return; rotor.current.rotation.z -= Math.min(dt, 0.05) * spin * (calm() ? 0.15 : 1.1); invalidate(); });
  const arc = useMemo(() => { const s = new THREE.Shape(); s.absarc(0, 0, 1.75, -0.85, 0.85, false); s.absarc(0, 0, 1.35, 0.85, -0.85, true); return new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 24 }).translate(0, 0, -0.75); }, []);
  const loop = useMemo(() => [[-0.85, 0, 0.8], [-0.95, 0, 0], [-0.85, 0, -0.8], [0, 0, -0.95], [0.85, 0, -0.8], [0.95, 0, 0], [0.85, 0, 0.8], [0, 0, 0.95], [-0.85, 0, 0.8]], []);
  useEffect(() => () => arc.dispose(), [arc]);
  return (<group>
    <Block size={[4.6, 0.24, 2.8]} position={[0, -2.15, 0]}><Mat color={C.base} rough={0.75} /></Block>
    <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.95, 1.95, 1.9, 48, 1, true]} /><Mat color={C.steel} clear={0.28} side={THREE.DoubleSide} rough={0.2} /></mesh>
    <Shadow geometry={arc}><Mat color={C.blue} /></Shadow><Shadow geometry={arc} rotation={[0, 0, Math.PI]}><Mat color={C.red} /></Shadow>
    <Badge text="N" color={C.red} position={[-1.55, 0, 1.3]} size={0.55} /><Badge text="S" color={C.blue} position={[1.55, 0, 1.3]} size={0.55} />
    <group ref={rotor}><Rod r={0.1} h={3} rotation={[Math.PI / 2, 0, 0]}><Mat color={C.steel} metal={0.8} rough={0.25} /></Rod>
      <Block size={[1.6, 0.34, 1.3]} r={0.12}><Mat color={C.dark} /></Block>
      {[-0.14, 0, 0.14].map((y) => <group key={y} position={[0, y, 0]}><Tube points={loop} r={0.075} color={C.copper} metal={0.55} rough={0.3} /></group>)}</group>
  </group>);
}

function CrystalDisc({ bend }) {
  const dome = useMemo(() => [2, 1.35].map((r) => new THREE.RingGeometry(0, r, 64, 16).rotateX(-Math.PI / 2)), []);
  const rod = useRef();
  useEffect(() => () => dome.forEach((g) => g.dispose()), [dome]);
  useGlide([bend / 100], ([b]) => {
    dome.forEach((g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const r = Math.hypot(p.getX(i), p.getZ(i)) / 2; p.setY(i, -b * 0.62 * (1 - r * r) + k * 0.06); } p.needsUpdate = true; g.computeVertexNormals(); });
    rod.current.position.y = 1.02 - b * 0.62;
  }, 22);
  return (<group position={[0, 0.1, 0]}>
    <Block size={[6, 0.24, 3.6]} position={[0, -1.3, 0]}><Mat color={C.base} rough={0.75} /></Block>
    <mesh position={[0, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow><torusGeometry args={[1.95, 0.16, 16, 64]} /><Mat color={C.dark} /></mesh>
    {[0.8, 2.35, 3.9, 5.5].map((a) => <Rod key={a} r={0.13} h={1} position={[Math.cos(a) * 1.95, -0.7, Math.sin(a) * 1.95]}><Mat color={C.dark} /></Rod>)}
    <mesh geometry={dome[0]} castShadow receiveShadow><Mat color={C.brass} metal={0.55} rough={0.28} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={dome[1]} receiveShadow><Mat color={C.crystal} rough={0.25} side={THREE.DoubleSide} /></mesh>
    <group ref={rod}><Rod r={0.34} r2={0.42} h={1.7}><Mat color={C.panel} /></Rod><mesh position={[0, -0.85, 0]} castShadow><sphereGeometry args={[0.34, 24, 16]} /><Mat color={C.panel} /></mesh></group>
  </group>);
}

function HotCold({ hot, cold }) {
  const mix = (t) => `#${new THREE.Color('#3f8cf0').lerp(new THREE.Color('#ff5a1f'), Math.max(0, Math.min(1, (t - 20) / 50))).getHexString()}`;
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [hot, cold, invalidate]);
  return (<group position={[0, 0.1, 0]}>
    <Block size={[6, 0.24, 3.8]} position={[0, -1.4, 0]}><Mat color={C.base} rough={0.75} /></Block>
    <Block size={[4.4, 0.34, 2.8]} position={[0, 0.72, 0]}><Mat color={mix(hot)} glow={hot > 45 ? 0.25 : 0} /></Block>
    <Block size={[4.4, 0.34, 2.8]} position={[0, -0.72, 0]}><Mat color={mix(cold)} glow={cold > 45 ? 0.25 : 0} /></Block>
    {Array.from({ length: 15 }, (_, i) => <Block key={i} size={[0.44, 1.14, 0.44]} r={0.05} position={[-1.7 + (i % 5) * 0.85, 0, -0.9 + Math.floor(i / 5) * 0.9]}><Mat color={i % 2 ? C.dark : C.steel} metal={0.4} rough={0.35} /></Block>)}
  </group>);
}

/** A small model of the campus. The taller the column, the more footsteps. */
const PLOTS = [[-3.6, 1.25], [-0.9, 1.25], [1.8, 1.25], [4.5, 1.25]];
function Campus({ levels = [], chosen = -1 }) {
  const bars = useRef([]);
  useGlide(PLOTS.map((_, i) => levels[i] || 0), (v) => bars.current.forEach((b, i) => { if (b) { b.scale.y = Math.max(0.02, v[i]); b.position.y = 0.2 + v[i] * 1.2; } }), 7);
  return (<group position={[-0.4, -1.1, 0]}>
    <Block size={[11.6, 0.3, 6]} r={0.14} position={[0.45, 0, 0]}><Mat color="#8fcf9f" rough={0.9} /></Block>
    <Block size={[11, 0.08, 1.9]} r={0.04} position={[0.45, 0.18, 1.3]}><Mat color="#efe9dc" rough={0.9} /></Block>
    {[[-3.6, 2.2, '#f0b35a'], [-0.9, 3, '#7c9cf0'], [1.8, 2.5, '#e98a76']].map(([x, h, c]) => <group key={x} position={[x, 0.15, -1.35]}>
      <Block size={[2.2, h, 1.9]} r={0.08} position={[0, h / 2, 0]}><Mat color={c} rough={0.7} /></Block><Block size={[2.4, 0.16, 2.1]} r={0.06} position={[0, h + 0.05, 0]}><Mat color={C.white} /></Block>
      {Array.from({ length: Math.floor(h / 0.8) * 3 }, (_, i) => <Block key={i} size={[0.4, 0.42, 0.08]} r={0.03} position={[-0.65 + (i % 3) * 0.65, 0.75 + Math.floor(i / 3) * 0.75, 0.95]}><Mat color="#dff0ff" rough={0.15} /></Block>)}</group>)}
    {[3.75, 5.25].map((x) => <Block key={x} size={[0.3, 1.7, 0.4]} r={0.06} position={[x, 0.95, -0.2]}><Mat color={C.rim} /></Block>)}<Block size={[2, 0.3, 0.4]} r={0.06} position={[4.5, 1.9, -0.2]}><Mat color={C.panel} /></Block>
    {[[3.6, -1.9], [5.5, -1.7], [-5, 0.4]].map(([x, z]) => <group key={x} position={[x, 0.15, z]}><Rod r={0.1} h={0.7} position={[0, 0.35, 0]}><Mat color="#8a5a34" /></Rod><mesh position={[0, 1, 0]} castShadow><sphereGeometry args={[0.52, 20, 16]} /><Mat color="#3f9d5c" rough={0.85} /></mesh></group>)}
    {PLOTS.map(([x, z], i) => <group key={x} position={[x, 0, z]}>
      <Block size={[1.3, 0.1, 1.3]} r={0.04} position={[0, 0.26, 0]}><Mat color={i === chosen ? C.gold : C.panel} /></Block>
      <mesh ref={(m) => { bars.current[i] = m; }} castShadow><cylinderGeometry args={[0.36, 0.36, 2.4, 32]} /><Mat color={i === chosen ? C.gold : C.panel} clear={0.82} /></mesh>
      <Badge text={String(i + 1)} color={i === chosen ? C.gold : C.dark} position={[0, 0.75, 1]} size={0.62} /></group>)}
  </group>);
}

/** Three ways to turn a small push into a bigger or faster movement. */
const IDEA_COIL = helix(6, 0.72, 1.5), IDEA_SPRING = helix(6, 0.24, 1);
function Idea({ idea, down }) {
  const panel = useRef(), moving = useRef(), stretch = useRef(), { invalidate } = useThree();
  const bounce = useRef(0), was = useRef(down);
  useEffect(() => { if (was.current && !down) bounce.current = 1; was.current = down; invalidate(); }, [down, invalidate]);
  useFrame((_, dt) => { if (idea !== 'spring' || !bounce.current) return; bounce.current = calm() ? 0 : Math.max(0, bounce.current - Math.min(dt, 0.05) * 0.55); const y = Math.sin(bounce.current * 42) * bounce.current * 0.5; moving.current.position.y = y; stretch.current.scale.y = 1.15 - y; invalidate(); });
  useGlide([down ? 1 : 0], ([d]) => {
    panel.current.position.y = -d * 0.32;
    if (idea === 'gear') moving.current.rotation.z = -d * 0.45 * 2.6;
    if (idea === 'lever') moving.current.rotation.z = d * 0.24;
    if (idea === 'spring' && !bounce.current) { moving.current.position.y = -d * 0.5; stretch.current.scale.y = 1.15 + d * 0.5; }
  }, 10);
  const shoe = <group position={[-0.1, 0.14, 0]} scale={0.72}><Shoe /></group>;
  return (<group position={[0, -1.5, 0]}>
    <Block size={[9.4, 0.28, 3.4]} r={0.12}><Mat color={C.base} rough={0.75} /></Block>
    {[-3.9, -1.5].map((x) => <group key={x} position={[x, 0.14, -0.9]}><Rod r={0.1} h={1.1} position={[0, 0.55, 0]}><Mat color={C.dark} /></Rod></group>)}
    <group ref={panel} position={[0, 0, 0]}><group position={[-2.7, 1.75, 0]}><Block size={[3.1, 0.26, 2.5]} r={0.1}><Mat color={C.panel} rough={0.55} /></Block>{shoe}</group>
      {idea === 'gear' && <group><Block size={[0.24, 1.5, 0.3]} r={0.05} position={[-1.05, 1.15, 0.5]}><Mat color={C.steel} metal={0.7} rough={0.3} /></Block>{Array.from({ length: 6 }, (_, i) => <Block key={i} size={[0.2, 0.12, 0.3]} r={0.02} position={[-0.88, 0.55 + i * 0.25, 0.5]}><Mat color={C.steel} metal={0.7} rough={0.3} /></Block>)}</group>}
      {idea === 'lever' && <Rod r={0.11} h={0.75} position={[-1.5, 1.3, 0]}><Mat color={C.steel} metal={0.7} rough={0.3} /></Rod>}
      {idea === 'spring' && <Block size={[3.7, 0.2, 0.5]} r={0.06} position={[0.35, 1.75, 0]}><Mat color={C.rim} /></Block>}
    </group>
    {idea === 'gear' && <><group ref={moving} position={[0, 1.15, 0.5]}><Gear /></group><group position={[0, 1.15, -0.6]} rotation={[Math.PI / 2, 0, 0]}><Rod r={0.62} h={1.3}><Mat color={C.motor} /></Rod><Rod r={0.09} h={1} position={[0, 0.9, 0]}><Mat color={C.steel} metal={0.8} /></Rod></group><Block size={[1.3, 0.4, 1.2]} position={[0, 0.34, -0.6]}><Mat color={C.dark} /></Block></>}
    {idea === 'lever' && <><group position={[-0.6, 0.92, 0]}><group ref={moving}><Block size={[5.6, 0.2, 0.5]} r={0.07} position={[1.8, 0, 0]}><Mat color={C.brass} metal={0.3} rough={0.4} /></Block><Rod r={0.38} h={0.5} position={[4.2, 0.35, 0]}><Mat color={C.red} /></Rod></group><Rod r={0.14} h={0.8} rotation={[Math.PI / 2, 0, 0]}><Mat color={C.steel} metal={0.8} /></Rod></group><Block size={[0.5, 0.75, 0.7]} position={[-0.6, 0.45, 0]}><Mat color={C.dark} /></Block><group position={[3.6, 1.15, 0]}><Tube points={IDEA_COIL} r={0.08} color={C.copper} metal={0.55} rough={0.3} /></group></>}
    {idea === 'spring' && <><group position={[2, 0.2, 0]}><Tube points={IDEA_COIL} r={0.08} color={C.copper} metal={0.55} rough={0.3} /></group><group ref={moving}><group position={[2, 1, 0]}><Rod r={0.36} h={0.42} position={[0, 0.2, 0]}><Mat color={C.red} /></Rod><Rod r={0.36} h={0.42} position={[0, -0.2, 0]}><Mat color={C.blue} /></Rod></group></group><group position={[2, 2.65, 0]} rotation={[Math.PI, 0, 0]}><group ref={stretch}><Tube points={IDEA_SPRING} r={0.05} color={C.steel} metal={0.75} rough={0.25} /></group></group><Block size={[1.6, 0.18, 0.5]} position={[2.6, 2.74, 0]}><Mat color={C.dark} /></Block><Rod r={0.12} h={2.6} position={[3.3, 1.4, 0]}><Mat color={C.dark} /></Rod></>}
  </group>);
}

/** Soft room light, made once for each model. */
function Studio() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env; scene.environmentIntensity = 0.42; invalidate();
    return () => { scene.environment = null; env.dispose(); room.dispose(); pmrem.dispose(); };
  }, [gl, scene, invalidate]);
  return null;
}

const VIEW = { floor: { w: 15.2, h: 7, from: [0.2, 0.34, 1], y: 0.55 }, magnet: { w: 10, h: 4.2, from: [0.2, 0.4, 1], y: -0.3 }, motor: { w: 5, h: 5, from: [0.34, 0.3, 1], y: -0.15 }, piezo: { w: 6.4, h: 4.2, from: [0.2, 0.5, 1], y: 0 }, thermal: { w: 6.6, h: 4.6, from: [0.28, 0.42, 1], y: -0.3 }, campus: { w: 13, h: 7.4, from: [0.25, 0.62, 1], y: -0.1 }, idea: { w: 10, h: 5.4, from: [0.2, 0.26, 1], y: 0.5 } };
function Aim({ kind }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const v = VIEW[kind]; camera.fov = 26;
    const half = Math.tan((camera.fov * Math.PI) / 360), far = Math.max(v.h / 2 / half, v.w / 2 / half / (size.width / size.height));
    camera.position.copy(new THREE.Vector3(...v.from).normalize().multiplyScalar(far + 2)).add(new THREE.Vector3(0, v.y, 0));
    camera.lookAt(0, v.y, 0); camera.near = 1; camera.far = far + 40; camera.updateProjectionMatrix(); invalidate();
  }, [camera, size, kind, invalidate]);
  return null;
}
function Turn({ to, children }) {
  const g = useRef();
  useGlide([to], ([a]) => { g.current.rotation.y = a; }, 14);
  return <group ref={g}>{children}</group>;
}

const KINDS = { floor: Floor, magnet: MagnetCoil, motor: MotorInside, piezo: CrystalDisc, thermal: HotCold, campus: Campus, idea: Idea };
export default function Scene3D({ kind, turn = 0, onLost, ...state }) {
  const Kind = KINDS[kind];
  return (
    <Canvas shadows dpr={[1, 1.75]} frameloop="demand" gl={{ alpha: true, antialias: true }} onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => { if (gl.domElement.isConnected) onLost?.(); })}>
      <Aim kind={kind} /><Studio />
      <hemisphereLight args={['#ffffff', '#a892ec', 0.35]} />
      <directionalLight position={[-5, 11, 8]} intensity={1.9} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.03}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={8} shadow-camera-bottom={-8} />
      <Turn to={turn}><Kind {...state} /></Turn>
    </Canvas>
  );
}
