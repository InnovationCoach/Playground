/**
 * The energy chain, from footstep to light. Every stage of the program can use it:
 * <EnergyChain active="spring" /> lights up the part being taught.
 * `built` (a list of part ids) draws the other parts as dotted outlines, for the lab.
 */
import { useEffect, useRef, useState } from 'react';
import { Footprints } from 'lucide-react';
import { CHAIN } from './content.js';
import { Model } from './Model.jsx';
import './movingFloor.css';

const FULL = 5;
const AREA = { // the ring drawn around the part being taught
  step: [62, 8, 96, 92], panel: [18, 96, 204, 30], spring: [22, 122, 46, 74], gear: [128, 122, 92, 92],
  motor: [214, 134, 96, 78], rectifier: [346, 118, 88, 98], capacitor: [472, 118, 72, 98], led: [596, 92, 82, 124]
};

const ABOUT = 'A foot presses a floor panel. The panel turns a gear and a small motor. Wires lead to four diodes, a capacitor and an LED. Springs lift the panel back up.';

/** The floor in 3D, with the flat drawing for devices that cannot show it. */
export const FloorScene = ({ numbers = false, label = ABOUT, ...state }) => <Model kind="floor" label={label} numbers={numbers} {...state} fallback={<FlatFloor label={label} {...state} />} />;

function FlatFloor({ active = null, built = null, down = false, charge = 0, lit = false, label }) {
  const part = (id) => ({ className: `mf-part${built && !built.includes(id) ? ' is-ghost' : ''}` });
  const ring = active && AREA[active];
  const dip = down ? 12 : 0;
  return (
    <svg className="mf-scene" viewBox="0 0 700 236" role="img" aria-label={label}>
      <rect x="0" y="206" width="700" height="8" rx="4" className="mf-ground" />
      <g {...part('rectifier')}><path d="M310 172H356" className="mf-wire" /></g><g {...part('capacitor')}><path d="M434 172H486" className="mf-wire" /></g>
      <g {...part('led')}><path d="M530 172H624M650 172H680V192H300" className="mf-wire" /></g>
      <g {...part('spring')}>
        {[46, 116].map((x) => <path key={x} className="mf-spring" d={`M${x} 206 ${[0, 1, 2, 3, 4, 5].map((i) => `L${x + (i % 2 ? 10 : -10)} ${200 - i * ((78 - dip) / 6)}`).join(' ')} L${x} ${122 + dip}`} />)}
      </g>
      <g className="mf-move" style={{ transform: `translateY(${dip}px)` }}>
        <g {...part('step')}>
          <path className="mf-foot" d="M84 92V34q0-10 10-10h22q10 0 11 10l3 24q2 8 12 11l10 4q8 3 8 12v7z" />
          <path className="mf-sole" d="M82 90h80v8H82z" />
        </g>
        <g {...part('panel')}><rect x="26" y="102" width="188" height="18" rx="5" className="mf-panel" /></g>
        <g {...part('gear')}><path className="mf-rack" d="M150 120h12v66h-12zM162 128h6v6h-6zM162 142h6v6h-6zM162 156h6v6h-6zM162 170h6v6h-6z" /></g>
      </g>
      <g {...part('gear')}>
        <g className="mf-turn" style={{ transform: `rotate(${down ? 110 : 0}deg)`, transformOrigin: '192px 168px' }}>
          {[0, 45, 90, 135].map((a) => <rect key={a} x="187" y="143" width="10" height="50" rx="2" transform={`rotate(${a} 192 168)`} className="mf-gear" />)}
          <circle cx="192" cy="168" r="18" className="mf-gear" /><circle cx="192" cy="168" r="5" className="mf-hub" /><circle cx="192" cy="156" r="3" className="mf-hub" />
        </g>
      </g>
      <g {...part('motor')}><rect x="210" y="163" width="26" height="10" className="mf-rack" /><rect x="232" y="144" width="72" height="56" rx="12" className="mf-motor" /><text x="268" y="180" className="mf-letter">M</text></g>
      <g {...part('rectifier')}>
        <path d="M390 128 430 168 390 208 350 168z" className="mf-diamond" />
        {[[370, 148], [410, 148], [370, 188], [410, 188]].map(([x, y]) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${y < 168 ? (x < 390 ? -45 : 45) : (x < 390 ? 45 : -45)})`}><path d="M-8-7 6 0-8 7z" className="mf-diode" /><path d="M7-8V8" className="mf-stripe" /></g>)}
      </g>
      <g {...part('capacitor')}>
        <rect x="486" y="130" width="44" height="72" rx="8" className="mf-cap" />
        <rect x="490" y={198 - 64 * charge} width="36" height={64 * charge} rx="4" className="mf-fill" />
      </g>
      <g {...part('led')}>
        {lit && <circle cx="637" cy="142" r="40" className="mf-glow" />}
        <path d="M617 160v-20a20 20 0 0 1 40 0v20z" className={lit ? 'mf-led is-lit' : 'mf-led'} /><path d="M613 160h48v8h-48zM628 168v8M646 168v8" className="mf-sole" />
      </g>
      {ring && <rect x={ring[0]} y={ring[1]} width={ring[2]} height={ring[3]} rx="14" className="mf-ring" />}
    </svg>
  );
}

export function EnergyChain({ active = null }) {
  const [down, setDown] = useState(false);
  const [charge, setCharge] = useState(0);
  const [lit, setLit] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const busy = down || lit;
  const step = () => {
    if (busy) return;
    setDown(true);
    timers.current = [
      setTimeout(() => { setDown(false); setCharge((c) => c + 1); if (charge + 1 >= FULL) setLit(true); }, 420),
      setTimeout(() => { if (charge + 1 >= FULL) { setLit(false); setCharge(0); } }, 2200)
    ];
  };
  return (
    <div className="mf-chain">
      <FloorScene numbers active={active} down={down} charge={charge / FULL} lit={lit} />
      <div className="mf-chain-side">
        <button type="button" className="mf-big" onClick={step}><Footprints size={20} aria-hidden="true" /> Step on the floor</button>
        <p role="status">{lit ? 'The LED uses the stored energy.' : charge ? `The capacitor fills a little with each step. ${FULL - charge} more to go.` : 'Tap to take a step. Watch every part.'}</p>
      </div>
      <ol className="mf-chain-words" aria-label="The energy chain">
        {CHAIN.map((c) => <li key={c.id} aria-current={c.id === active ? 'step' : undefined}>{c.label}</li>)}
      </ol>
    </div>
  );
}
