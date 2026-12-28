/**
 * Balance Lab: move a four-legged robot's body or feet, lift a foot, and see whether it
 * stands or tips. Works by dragging, by touch, and with buttons or arrow keys.
 */
import { lazy, Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleCheck, RotateCcw } from 'lucide-react';
import { hasWebGL } from '../bunker/bunker3D.js';
import { CHALLENGES, LEGS, SAFE_MARGIN, leanWords, moveTo, newStance, stability, supportShape, trialRecord, verdict, weightPoint } from './balanceModel.js';
import './balanceLab.css';

const Robot3D = lazy(() => import('./Robot3D.jsx'));
const legName = (id) => LEGS.find((l) => l.id === id).name;
const mm = (n) => Math.round(n * 10) / 10;
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const prefersStill = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function TopView({ stance, leg, slope, status, showTriangle, selected, onSelect, onMove }) {
  const svg = useRef(null), drag = useRef(null);
  const px = (p) => [-p.y, -p.x]; // forward is up
  const point = (e) => { const r = svg.current.getBoundingClientRect(); return { x: -((e.clientY - r.top) / r.height * 220 - 110), y: -((e.clientX - r.left) / r.width * 240 - 120) }; };
  useEffect(() => {
    const el = svg.current, hold = (e) => { if (drag.current) e.preventDefault(); }, drop = () => { drag.current = null; };
    el.addEventListener('touchmove', hold, { passive: false });
    window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
    return () => { el.removeEventListener('touchmove', hold); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop); };
  }, []);
  const grab = (id) => (e) => { const p = point(e), s = id === 'body' ? stance.body : stance.feet[id]; drag.current = { id, dx: s.x - p.x, dy: s.y - p.y }; onSelect(id); };
  const w = px(weightPoint(stance, slope)), b = px(stance.body);
  return (
    <svg ref={svg} className="bl-stage bl-top" viewBox="-120 -110 240 220" aria-hidden="true"
      onPointerMove={(e) => { const d = drag.current; if (d) { const p = point(e); onMove(d.id, p.x + d.dx, p.y + d.dy); } }}>
      <path d="M0 -104 l7 12 h-14z" fill="#8a6f4d" />
      <rect className="bl-grab" data-on={selected === 'body' || undefined} x={b[0] - 25} y={b[1] - 40} width="50" height="80" rx="10" onPointerDown={grab('body')} />
      {(showTriangle || status !== 'plan') && <polygon className={`bl-shape is-${status}`} points={supportShape(stance, leg).map((f) => px(f).join()).join(' ')} />}
      {LEGS.map((l) => { const f = px(stance.feet[l.id]); return (
        <g key={l.id} onPointerDown={grab(l.id)}>
          <circle cx={f[0]} cy={f[1]} r="17" fill="transparent" />
          <circle className="bl-foot" data-on={selected === l.id || undefined} data-up={(l.id === leg && status !== 'plan') || undefined} cx={f[0]} cy={f[1]} r="8" />
        </g>
      ); })}
      <circle cx={w[0]} cy={w[1]} r="5" fill="#17181f" stroke="#fff" strokeWidth="2.5" pointerEvents="none" />
    </svg>
  );
}

export function BalanceLab({ evidenceRef, onDone }) {
  const [index, setIndex] = useState(0);
  const [leg, setLeg] = useState(CHALLENGES[0].legs[0]);
  const [stance, setStance] = useState(newStance);
  const [status, setStatus] = useState('plan');
  const [selected, setSelected] = useState('body');
  const [results, setResults] = useState({});
  const [attempts, setAttempts] = useState(0);
  const webgl = useMemo(() => hasWebGL(), []);
  const [flat, setFlat] = useState(false);
  const still = useMemo(prefersStill, []);
  useImperativeHandle(evidenceRef, () => () => trialRecord(results, attempts));

  const c = CHALLENGES[index];
  const support = stability(stance, leg, c.slope), margin = mm(support.margin);
  const passed = results[c.id] || {};
  const finished = c.legs.every((id) => passed[id]);
  const nextLeg = c.legs.find((id) => !passed[id]);

  const move = (id, x, y) => { setStance((s) => moveTo(s, id, x, y)); setStatus('plan'); };
  const nudge = (dx, dy) => { const s = selected === 'body' ? stance.body : stance.feet[selected]; move(selected, s.x + dx, s.y + dy); };
  const reset = () => { setStance(newStance()); setStatus('plan'); };
  const pickLeg = (id) => { setLeg(id); setStatus('plan'); };
  const pickChallenge = (i) => { setIndex(i); setLeg(CHALLENGES[i].legs.find((id) => !results[CHALLENGES[i].id]?.[id]) || CHALLENGES[i].legs[0]); reset(); };

  function lift() {
    const now = verdict(support.margin);
    setStatus(now); setAttempts((n) => n + 1);
    if (now !== 'safe') return;
    const next = { ...results, [c.id]: { ...passed, [leg]: { forwardMm: stance.body.x, leftMm: stance.body.y, marginMm: margin } } };
    setResults(next);
    if (['one', 'all'].every((id) => CHALLENGES.find((x) => x.id === id).legs.every((l) => next[id]?.[l]))) onDone?.();
  }

  function onKeyDown(e) {
    const by = { ArrowUp: [2, 0], ArrowDown: [-2, 0], ArrowLeft: [0, 2], ArrowRight: [0, -2] }[e.key];
    if (by) { e.preventDefault(); nudge(...by); }
  }

  const said = {
    plan: 'Set your lean, then lift the foot.',
    tipped: `It tipped over. The weight is ${margin ? `${-margin} mm outside` : 'right on the edge of'} the triangle. Move the body away from the ${legName(leg)} foot.`,
    close: `It stood, with only ${margin} mm to spare. One bump would tip it. Aim for ${SAFE_MARGIN} mm.`,
    safe: `Steady. ${margin} mm to spare with the ${legName(leg)} foot in the air.`
  }[status];
  const view = { stance, leg, slope: c.slope, status, showTriangle: c.showTriangle, selected, onSelect: setSelected, onMove: move };
  const showMargin = c.showMargin || status !== 'plan';

  return (
    <div className="bl-lab">
      <div className="bl-tabs" role="group" aria-label="Challenges">
        {CHALLENGES.map((x, i) => {
          const ok = x.legs.every((id) => results[x.id]?.[id]);
          return <button key={x.id} type="button" aria-pressed={i === index} onClick={() => pickChallenge(i)}>{ok ? <CircleCheck size={18} aria-label="Finished" /> : <b aria-hidden="true">{i + 1}</b>}{x.title}</button>;
        })}
      </div>
      <p className="bl-brief">{c.brief}</p>
      <div className="bl-grid">
        <div className="bl-view">
          {webgl && !flat ? <Suspense fallback={<div className="bl-stage bl-wait">Loading the robot…</div>}><Robot3D {...view} support={support} still={still} /></Suspense> : <TopView {...view} />}
          <div className="bl-view-foot">
            <span>The brown arrow shows the front. The black dot shows where the weight lands.</span>
            {webgl && <button type="button" className="bl-quiet" aria-pressed={flat} onClick={() => setFlat((v) => !v)}>{flat ? 'See it in 3D' : 'See it from above'}</button>}
          </div>
        </div>
        <div className="bl-side">
          {c.legs.length > 1 && (
            <div className="bl-group bl-lift-foot" role="group" aria-label="Foot to lift">
              <span>Foot to lift</span>
              <div>{c.legs.map((id) => <button key={id} type="button" aria-pressed={leg === id} onClick={() => pickLeg(id)}>{passed[id] && <CircleCheck size={16} aria-label="Lifted safely" />}{cap(legName(id))}</button>)}</div>
            </div>
          )}
          <div className="bl-group" role="group" aria-label="Part to move">
            <span>Drag the robot, or pick a part and use the arrows</span>
            <div>{['body', ...LEGS.map((l) => l.id)].map((id) => <button key={id} type="button" aria-pressed={selected === id} onClick={() => setSelected(id)} onKeyDown={onKeyDown}>{id === 'body' ? 'Body' : cap(legName(id))}</button>)}</div>
          </div>
          <div className="bl-pad" role="group" aria-label={`Move the ${selected === 'body' ? 'body' : `${legName(selected)} foot`} by 2 mm`} onKeyDown={onKeyDown}>
            <button type="button" style={{ gridArea: 'u' }} aria-label="Forward" onClick={() => nudge(2, 0)}><ArrowUp size={20} aria-hidden="true" /></button>
            <button type="button" style={{ gridArea: 'l' }} aria-label="Left" onClick={() => nudge(0, 2)}><ArrowLeft size={20} aria-hidden="true" /></button>
            <button type="button" style={{ gridArea: 'r' }} aria-label="Right" onClick={() => nudge(0, -2)}><ArrowRight size={20} aria-hidden="true" /></button>
            <button type="button" style={{ gridArea: 'd' }} aria-label="Back" onClick={() => nudge(-2, 0)}><ArrowDown size={20} aria-hidden="true" /></button>
          </div>
          <dl className="bl-read">
            <div><dt>Body moved</dt><dd>{leanWords(stance.body.x, stance.body.y)}</dd></div>
            <div><dt>Margin</dt><dd>{showMargin ? `${margin} mm` : 'Lift to find out'}</dd></div>
          </dl>
          <div className="bl-actions">
            <button type="button" className="bl-lift" onClick={lift}>Lift the {legName(leg)} foot</button>
            <button type="button" className="bl-quiet" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Start again</button>
          </div>
          <p className={`bl-said is-${status}`} role="status">{said}</p>
          {finished && status === 'safe' ? (
            <div className="bl-next"><p>{c.done}</p>{index < CHALLENGES.length - 1 && <button type="button" onClick={() => pickChallenge(index + 1)}>Next: {CHALLENGES[index + 1].title}</button>}</div>
          ) : status === 'safe' && nextLeg && (
            <div className="bl-next"><button type="button" onClick={() => pickLeg(nextLeg)}>Next: the {legName(nextLeg)} foot</button></div>
          )}
        </div>
      </div>
    </div>
  );
}
