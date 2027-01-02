/** Three small models the learner moves by hand. The meter answers to movement, not position. */
import { useEffect, useRef, useState } from 'react';
import { METHOD_INFO, TAKEAWAYS } from './content.js';
import { Model } from './Model.jsx';
import { METHODS } from './model.js';

function Meter({ value, label }) {
  const v = Math.max(-1, Math.min(1, value));
  return (
    <svg className="mf-meter" viewBox="0 0 160 104" role="img" aria-label={`${label}: ${Math.abs(v) < 0.05 ? 'zero' : Math.abs(v) < 0.5 ? 'small' : 'high'}`}>
      <path d="M16 86a64 64 0 0 1 128 0z" className="mf-meter-face" />
      <text x="80" y="44" className="mf-meter-text">0</text><text x="28" y="78" className="mf-meter-text">−</text><text x="132" y="78" className="mf-meter-text">+</text>
      <g className="mf-needle" style={{ transform: `rotate(${v * 70}deg)` }}><path d="M80 86V52" /></g><circle cx="80" cy="86" r="6" className="mf-stud" />
    </svg>
  );
}

/** A reading that jumps with each movement and falls back to zero when the hand stops. */
function useMovement(gain, rest) {
  const [reading, setReading] = useState(0);
  const last = useRef(null), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const moved = (next, now) => {
    const before = last.current; last.current = { next, now };
    const speed = before ? (next - before.next) / Math.max(16, now - before.now) : 0.05;
    setReading(Math.sign(speed) * Math.min(1, 0.15 + Math.abs(speed) * gain));
    clearTimeout(timer.current); timer.current = setTimeout(() => setReading(0), rest);
  };
  return [reading, moved];
}

function Induction({ onSeen }) {
  const [at, setAt] = useState(0);
  const [spin, setSpin] = useState(0);
  const [reading, moved] = useMovement(4, 260);
  const travelled = useRef(0);
  const move = (e) => { const next = Number(e.target.value); travelled.current += Math.abs(next - at); moved(next, e.timeStamp); setAt(next); if (travelled.current > 60) onSeen(); };
  return (<>
    <div className="mf-demo">
      <Model kind="magnet" at={at} label="A bar magnet sliding through a coil of wire" fallback={<svg viewBox="0 0 360 130" role="img" aria-label="A bar magnet sliding through a coil of wire">
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${200 + i * 15} 22q-16 43 0 86`} className="mf-coil is-back" />)}
        <g style={{ transform: `translateX(${at * 1.9}px)` }}><path d="M20 48h50v34H20z" className="mf-south" /><path d="M70 48h50v34H70z" className="mf-north" /><text x="45" y="71" className="mf-pole">S</text><text x="95" y="71" className="mf-pole">N</text></g>
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${200 + i * 15} 22q16 43 0 86`} className="mf-coil" />)}
      </svg>} />
      <Meter value={reading} label="Voltage meter" />
    </div>
    <label className="mf-range">Move the magnet through the coil<input type="range" min="0" max="100" value={at} onChange={move} /></label>
    <div className="mf-demo">
      <Model kind="motor" spin={spin} label="Inside a small DC motor: a coil turns between two magnets" fallback={<svg viewBox="0 0 360 130" role="img" aria-label="Inside a small DC motor: a coil turns between two magnets">
        <rect x="70" y="10" width="220" height="110" rx="20" className="mf-cap" />
        <path d="M84 30h36v70H84z" className="mf-north" /><path d="M240 30h36v70h-36z" className="mf-south" /><text x="102" y="72" className="mf-pole">N</text><text x="258" y="72" className="mf-pole">S</text>
        <g className="mf-spin" style={spin ? { animationDuration: `${1.9 - spin * 0.16}s` } : { animation: 'none' }}><rect x="146" y="32" width="68" height="66" rx="8" className="mf-coil" /><path d="M146 65h68" className="mf-coil" /></g>
      </svg>} />
      <Meter value={spin / 10} label="Motor voltage" />
    </div>
    <label className="mf-range">Spin the motor: {spin === 0 ? 'stopped' : spin < 5 ? 'slow' : 'fast'}<input type="range" min="0" max="10" value={spin} onChange={(e) => setSpin(Number(e.target.value))} /></label>
  </>);
}

/** Also shown on the Test screen, so each method is tested on its own picture. */
export const PiezoModel = ({ bend }) => <Model kind="piezo" bend={bend} label="A thin crystal disc bending between two supports" fallback={<svg viewBox="0 0 360 130" role="img" aria-label="A thin crystal disc bending between two supports">
        <path d="M60 78h20v36H60zM280 78h20v36h-20z" className="mf-rack" />
        <path d={`M62 70Q180 ${70 + bend * 0.7} 298 70`} className="mf-disc" /><path d={`M120 ${62 + bend * 0.27}Q180 ${62 + bend * 0.43} 240 ${62 + bend * 0.27}`} className="mf-crystal" />
      </svg>} />;
export const ThermalModel = ({ hot, cold }) => <Model kind="thermal" hot={hot} cold={cold} label={`A tile with one side at ${hot} degrees and the other at ${cold} degrees`} fallback={<svg viewBox="0 0 360 130" role="img" aria-label={`A tile with one side at ${hot} degrees and the other at ${cold} degrees`}>
        <rect x="70" y="24" width="220" height="26" rx="6" style={{ fill: `color-mix(in srgb, #d9480f ${(hot - 20) * 2}%, #8fb4e8)` }} />
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={84 + i * 34} y="50" width="20" height="30" className={i % 2 ? 'mf-motor' : 'mf-rack'} />)}
        <rect x="70" y="80" width="220" height="26" rx="6" style={{ fill: `color-mix(in srgb, #d9480f ${(cold - 20) * 2}%, #8fb4e8)` }} />
      </svg>} />;

function Piezo({ onSeen }) {
  const [bend, setBend] = useState(0);
  const [stored, setStored] = useState(0);
  const [reading, moved] = useMovement(9, 140);
  const move = (e) => {
    const next = Number(e.target.value);
    moved(next, e.timeStamp); setBend(next);
    if (next > 70 && bend <= 70) { setStored((s) => Math.min(6, s + 1)); onSeen(); }
  };
  return (<>
    <div className="mf-demo">
      <PiezoModel bend={bend} />
      <Meter value={reading} label="Voltage meter" />
    </div>
    <label className="mf-range">Bend the disc<input type="range" min="0" max="100" value={bend} onChange={move} /></label>
    <p className="mf-store">Energy stored: <span className="mf-bar" aria-hidden="true"><i style={{ width: `${stored}%` }} /></span> <b>{stored ? 'very little' : 'none yet'}</b></p>
  </>);
}

function Thermal({ onSeen }) {
  const [hot, setHot] = useState(30);
  const [cold, setCold] = useState(30);
  const [foot, setFoot] = useState(false);
  const change = (set) => (e) => { set(Number(e.target.value)); onSeen(); };
  const gap = Math.abs(hot - cold);
  return (<>
    <div className="mf-demo">
      <ThermalModel hot={hot} cold={cold} />
      <Meter value={gap / 45} label="Voltage meter" />
    </div>
    <label className="mf-range">Top side: {hot} °C<input type="range" min="20" max="70" value={hot} onChange={change(setHot)} /></label>
    <label className="mf-range">Bottom side: {cold} °C<input type="range" min="20" max="70" value={cold} onChange={change(setCold)} /></label>
    <button type="button" className="mf-plain" onClick={() => { setHot(30); setCold(30); setFoot(true); onSeen(); }}>Put a foot on it</button>
    {foot && gap < 3 && <p role="status">The meter stays near zero. A quick step does not make one side hot and one side cold.</p>}
  </>);
}

const DEMOS = { induction: Induction, piezo: Piezo, thermal: Thermal };

export function MethodDemos({ seen, onSeen }) {
  const [open, setOpen] = useState(METHODS.find((m) => !seen.includes(m)) || 'induction');
  const Demo = DEMOS[open];
  return (<>
    <div className="mf-tabs" role="group" aria-label="Methods">
      {METHODS.map((m) => <button key={m} type="button" aria-pressed={open === m} onClick={() => setOpen(m)}>{METHOD_INFO[m].name}{seen.includes(m) && <span> ✓<span className="gs-sr"> tried</span></span>}</button>)}
    </div>
    <p><strong>{METHOD_INFO[open].science}.</strong> {METHOD_INFO[open].line}</p>
    <Demo key={open} onSeen={() => onSeen(open)} />
    {seen.includes(open) && <p className="mf-note" role="status">{TAKEAWAYS[open]}{open === 'induction' && <strong> We use this method for our floor.</strong>}</p>}
  </>);
}
