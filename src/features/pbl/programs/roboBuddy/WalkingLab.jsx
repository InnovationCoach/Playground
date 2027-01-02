import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, RotateCcw, Lightbulb } from 'lucide-react';
import { parse, PyError } from '../../../activities/microbit/pyInterpreter.js';
import { useDing, reducedMotion } from '../tools/ToolBits.jsx';
import { cleanGait } from '../tools/roboBuddy.js';
import { MISSIONS, CODE_LIMIT, cleanLab, runMission } from './missions.js';
import { createWalkSim, pixelsNow, turnedDeg, forwardCm } from './walkSim.js';
import { SERVO_PORTS, cleanSetup, movesLocked, unsafeForRobot } from './setup.js';
import { RobotPanel, StopButton } from './RobotPanel.jsx';
import './roboBuddy.css';

const COMMANDS = [
  ['center()', 'All servos to exactly 90°, no trim'], ['stand()', 'Stand level, with trim'],
  ['servo("lh", 90)', 'One servo: lh, rh, lf or rf'], ['move(lh, rh, lf, rf, ms)', 'All four, smoothly'],
  ['trim(lh, rh, lf, rf)', 'Small corrections'], ['pause(ms)', 'Wait, but still listen for Stop'],
  ['walk(4)  back(4)', 'Ready-made steps'], ['turn_left(4)  turn_right(4)  wave(3)', 'Ready-made moves'],
  ['petted()', 'True for each new touch'], ['light()', '0 (dark) to 255 (bright)'],
  ['distance()', 'cm, or 999 if nothing is there'], ['beep()', 'A short sound']
];

function CodeBox({ value, onChange, errorLine, locked }) {
  const gutter = useRef(null);
  const onKeyDown = (e) => {
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = ta;
    const put = (next, pos) => { onChange(next); requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = pos; }); };
    if (e.key === 'Escape') ta.blur();
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); put(`${value.slice(0, s)}    ${value.slice(en)}`, s + 4); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const line = value.slice(value.lastIndexOf('\n', s - 1) + 1, s);
      const indent = line.match(/^ */)[0] + (/:\s*(#.*)?$/.test(line) ? '    ' : '');
      put(`${value.slice(0, s)}\n${indent}${value.slice(en)}`, s + 1 + indent.length);
    }
  };
  return (
    <div className="rb-editor">
      <div className="rb-gutter" ref={gutter} aria-hidden="true">
        {value.split('\n').map((_, i) => <div key={i} className={i + 1 === errorLine ? 'is-error' : ''}>{i + 1}</div>)}
      </div>
      <textarea value={value} readOnly={locked} maxLength={CODE_LIMIT} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="MicroPython code"
                onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} onScroll={(e) => { gutter.current.scrollTop = e.currentTarget.scrollTop; }} />
    </div>
  );
}

/** Front view (who is looking sees the robot's right foot on the left) and the path from above. */
function SimView({ s }) {
  const { body, angle } = s;
  const lean = body.fallen ? 80 * Math.sign(body.lean || 1) : body.lean;
  const leg = (side) => {
    const x = side === 'R' ? 76 : 124;
    const up = !body.fallen && ((side === 'L' && body.stance === 'R') || (side === 'R' && body.stance === 'L'));
    const hip = side === 'L' ? angle.lh : angle.rh;
    const foot = side === 'L' ? angle.lf : angle.rf;
    const width = 40 + (hip - 90) * (side === 'L' ? 0.25 : -0.25);
    return (
      <g key={side}>
        <rect x={x - 8} y={96} width={16} height={36} rx={4} className="pt-robo-leg" />
        <g transform={`rotate(${foot - 90} ${x} 134)`}><rect x={x - width / 2} y={130} width={width} height={10} rx={4} className={up ? 'pt-robo-foot is-up' : 'pt-robo-foot'} /></g>
      </g>
    );
  };
  const px = pixelsNow(s);
  const pts = s.trail.map((p) => [p.x, p.y]).concat([[body.x, body.y]]);
  const reach = Math.max(8, ...pts.flat().map(Math.abs)) + 3;
  return (
    <div className="rb-views">
      <svg viewBox="0 0 200 175" role="img" aria-label={`Robot from the front. ${body.fallen ? 'It has fallen over.' : body.stance === 'both' ? 'Both feet down.' : `Its ${body.stance === 'R' ? 'left' : 'right'} foot is up.`}`}>
        <line x1="15" y1="146" x2="185" y2="146" className="pt-grid" />
        <text x="70" y="166" textAnchor="middle" className="rb-svg-text">its right</text><text x="130" y="166" textAnchor="middle" className="rb-svg-text">its left</text>
        <g transform={`rotate(${-lean * 0.7} ${body.stance === 'R' ? 76 : body.stance === 'L' ? 124 : 100} 140)`}>
          {leg('R')}{leg('L')}
          <rect x={60} y={14} width={80} height={86} rx={12} className="pt-robo-body" />
          {px.flatMap((row, y) => row.map((v, x) => <rect key={`${x}-${y}`} x={77 + x * 10} y={24 + y * 10} width={6} height={6} rx={1} fill="#ff3b3b" opacity={0.14 + (v / 9) * 0.86} />))}
        </g>
      </svg>
      <svg viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`} role="img" aria-label={`Path from above. ${forwardCm(s).toFixed(1)} cm forward, turned ${Math.round(turnedDeg(s))} degrees left.`}>
        <circle cx="0" cy="0" r="0.5" className="rb-start" />
        <polyline points={pts.map(([x, y]) => `${x},${-y}`).join(' ')} className="rb-path" />
        <g transform={`translate(${body.x} ${-body.y}) rotate(${(-body.heading * 180) / Math.PI + 90})`}>
          <rect x={-3} y={-2} width={6} height={4} rx={0.8} className="rb-top" /><path d="M0 -3.6 L1.3 -2 L-1.3 -2 Z" className="rb-nose" />
        </g>
      </svg>
    </div>
  );
}

export function WalkingLab({ data, save, peek, saveOther }) {
  const d = cleanLab(data);
  const mission = MISSIONS.find((m) => m.id === d.mission);
  const code = d.code[mission.id] ?? mission.starter;
  const idle = useMemo(() => createWalkSim('', { hornError: mission.hornError }).state, [mission]);
  const [view, setView] = useState(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [hint, setHint] = useState(0);
  const loop = useRef(0);
  const setup = peek?.('movement-test');
  const trims = cleanGait(peek?.('gait-lab')).trims;
  const done = d.done.includes(mission.id);
  useDing(done);

  useEffect(() => { cancelAnimationFrame(loop.current); setRunning(false); setView(null); setResult(null); setHint(0); }, [mission.id]);
  useEffect(() => () => cancelAnimationFrame(loop.current), []);

  const syntax = useMemo(() => { try { parse(code); return null; } catch (e) { return e instanceof PyError ? e : null; } }, [code]);
  const error = result?.code === code ? result.error || syntax : syntax;
  const put = (p) => save({ ...d, ...p });

  const finish = (sim) => {
    cancelAnimationFrame(loop.current);
    setRunning(false);
    setView({ s: sim.state });
    const r = runMission(code, mission);
    setResult({ ...r, code });
    if (r.passed && !d.done.includes(mission.id)) put({ done: [...d.done, mission.id] });
  };
  const sim = useRef(null);
  const run = () => {
    sim.current = createWalkSim(code, { hornError: mission.hornError, inputs: mission.runs?.[0] });
    setResult(null);
    if (sim.current.state.error || reducedMotion()) {
      while (!sim.current.state.done && sim.current.state.t < mission.maxMs) sim.current.advance(50);
      finish(sim.current);
      return;
    }
    setRunning(true);
    let last = performance.now();
    let shown = 0;
    const tick = (now) => {
      const { state } = sim.current;
      sim.current.advance(Math.min(100, Math.max(0, now - last)));
      last = now;
      if (now - shown > 50) { shown = now; setView({ s: state }); }
      if (state.done || state.t >= mission.maxMs) { sim.current.advance(300); finish(sim.current); return; }
      loop.current = requestAnimationFrame(tick);
    };
    loop.current = requestAnimationFrame(tick);
  };

  const s = view?.s || idle;
  const unsafe = unsafeForRobot(code);
  const blocked = syntax ? 'Fix the error in your code first.' : unsafe || (!done ? 'Pass this mission in the simulator first.' : null);

  return (
    <div className="pt-tool" data-tone="purple">
      <nav className="rb-missions" aria-label="Missions">
        {MISSIONS.map((m, i) => (
          <button key={m.id} type="button" aria-current={m.id === mission.id ? 'step' : undefined} disabled={running} onClick={() => put({ mission: m.id })}>
            <small>{d.done.includes(m.id) ? '✓ ' : ''}Mission {i + 1}</small>{m.title}
          </button>
        ))}
      </nav>
      <div className="rb-brief">
        <h4>{mission.title}</h4>
        <p>{mission.story}</p>
        <p><b>Goal:</b> {mission.goal}</p>
        <p className="rb-words">{mission.words.map((w) => <code key={w}>{w}</code>)}</p>
      </div>
      <div className="pt-split">
        <div className="pt-stack">
          <div className="pt-actions">
            {running
              ? <button type="button" className="gh-btn" onClick={() => finish(sim.current)}><Square size={15} aria-hidden="true" />Stop simulator</button>
              : <button type="button" className="gh-btn gh-btn-primary" onClick={run}><Play size={15} aria-hidden="true" />Run in simulator</button>}
            <button type="button" className="gh-btn" disabled={hint >= mission.hints.length} onClick={() => setHint((n) => n + 1)}><Lightbulb size={15} aria-hidden="true" />{hint ? 'Another hint' : 'Hint'}</button>
            <button type="button" className="gh-btn gh-btn-ghost" disabled={running || !(mission.id in d.code)}
                    onClick={() => { if (window.confirm('Replace your code with the starter code for this mission?')) { const next = { ...d.code }; delete next[mission.id]; put({ code: next }); } }}>
              <RotateCcw size={15} aria-hidden="true" />Reset code
            </button>
          </div>
          <CodeBox value={code} locked={running} errorLine={error?.line} onChange={(v) => put({ code: { ...d.code, [mission.id]: v } })} />
          {error && <p className="pt-warn" role="alert">{error.kind}{error.line ? ` on line ${error.line}` : ''}: {error.message}</p>}
          {hint > 0 && <ol className="rb-hints">{mission.hints.slice(0, hint).map((h) => <li key={h}>{h}</li>)}</ol>}
          <details className="pt-vocab"><summary>Robot commands</summary>
            <dl className="rb-commands">{COMMANDS.map(([c, t]) => <div key={c}><dt><code>{c}</code></dt><dd>{t}</dd></div>)}</dl>
          </details>
        </div>
        <div className="pt-stack">
          <SimView s={s} />
          <ul className="rb-joints" aria-label="Real angle of each joint">
            {SERVO_PORTS.map((p) => <li key={p.id}><span>{p.label}</span><b>{Math.round(s.angle[p.id])}°</b></li>)}
          </ul>
          <p className="pt-hint">{(s.t / 1000).toFixed(1)} s · {forwardCm(s).toFixed(1)} cm forward · turned {Math.round(turnedDeg(s))}° left{s.body.fallen ? ' · fell over' : ''}</p>
          {mission.test && <p className="pt-hint">{mission.test}</p>}
          {s.output.length > 0 && <div className="rb-log" role="log" aria-label="Simulator messages" tabIndex={0}>{s.output.slice(-20).map((l, i) => <div key={i}>{l}</div>)}</div>}
          {result?.code === code && (
            <div role="status">
              <ul className="rb-checks">{result.checks.map((c) => <li key={c.id} data-ok={c.ok}>{c.ok ? '✓' : '✗'} {c.label}</li>)}</ul>
              {result.passed && <p className="pt-ok">Mission passed in the simulator.</p>}
            </div>
          )}
        </div>
      </div>
      <p className="pt-model"><b>Model, not a measurement.</b> The simulator uses estimated sizes. Your real robot will step shorter or longer, and stops at its own measured limits.</p>
      <h4 className="rb-h4">Try it on your real robot</h4>
      {mission.id !== 'centre' && movesLocked(cleanSetup(setup)) && <p className="pt-warn">{movesLocked(cleanSetup(setup))} Until then the robot holds each servo inside its small starting range, so your moves will be smaller than in the simulator.</p>}
      <RobotPanel setup={setup} saveSetup={(next) => saveOther?.('movement-test', next)} trims={trims} payload={{ kind: 'code', code }} sendLabel="Send my code to the robot" blocked={blocked}
                  onSent={() => { if (!d.onRobot.includes(mission.id)) put({ onRobot: [...d.onRobot, mission.id] }); }} />
      <StopButton />
    </div>
  );
}
