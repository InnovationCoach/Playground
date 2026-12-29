import { useImperativeHandle as useTrialHandle } from 'react';
/**
 * Activity 3: Micro:bit Robot Lab.
 *
 * Learners write real MicroPython for a four-servo micro:bit rover and test
 * it on a simulated robot (3D, or 2D without WebGL). Six missions build from
 * the LED display to servo maths, turning, button control and loops. Two more
 * use a distance sensor and the micro:bit's own tilt sensor.
 * A robot coach gives hints on request, based on what their code actually
 * did: the error, the path the robot drove and the mission checks.
 *
 * The interpreter, simulator, missions and hints are plain modules, tested
 * on their own; this file only wires them to the screen.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parse, PyError } from './pyInterpreter.js';
import { createSimulation, currentPixels, distanceAhead, pitchAt, FORWARD_VALUE, STOP_VALUE, BACKWARD_VALUE, MAX_SPEED_CM_S } from './robotSim.js';
import { MISSIONS, CORE_MISSIONS, missionHelpers, missionUnlocked, nextMission, runMission } from './missions.js';
import { smartHint, answerQuestion, errorHint } from './hints.js';
import { hasWebGL } from '../bunker/bunker3D.js';
import { useActivityProgress, SYNC_LABEL } from '../shared/useActivityProgress.js';
import './microbit.css';

const RobotArena3D = lazy(() => import('./RobotArena3D.jsx'));

export const DOC_ID = 'microbit';
const HUD_MS = 60;
const LIVE_BUTTON_MAX_MS = 30000;

export function emptyProgress() {
  return { version: 1, missionId: MISSIONS[0].id, code: {}, done: {}, hints: {}, xp: 0, completed: false, updatedAt: null };
}

export function hydrateProgress(stored) {
  const base = emptyProgress();
  if (!stored || typeof stored !== 'object') return base;
  const ids = new Set(MISSIONS.map((m) => m.id));
  const pick = (obj, ok) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([k, v]) => ids.has(k) && ok(v)));
  const done = pick(stored.done, (v) => v && typeof v === 'object');
  return {
    ...base,
    missionId: ids.has(stored.missionId) ? stored.missionId : base.missionId,
    code: pick(stored.code, (v) => typeof v === 'string' && v.length < 20000),
    done,
    hints: pick(stored.hints, (v) => Number.isFinite(v)),
    xp: Object.values(done).reduce((s, d) => s + (Number(d.xp) || 0), 0),
    completed: CORE_MISSIONS.every((m) => done[m.id]),
    updatedAt: stored.updatedAt || null
  };
}

export function missionXp(mission, hintLevels) {
  return Math.max(Math.round(mission.xp * 0.5), mission.xp - 10 * (hintLevels || 0));
}

function snapshot(st) {
  return {
    t: st.t, done: st.done, error: st.error,
    robot: { ...st.robot }, wheel: { ...st.wheel },
    trail: st.trail.slice(-600), pixels: currentPixels(st), output: st.output.slice(-50),
    distance: missionHelpers.travelled(st)
  };
}

// ---------------------------------------------------------------------------
// Code editor: textarea with line numbers, 4-space tabs, auto-indent and an
// error-line marker.
// ---------------------------------------------------------------------------
function CodeEditor({ value, onChange, errorLine, disabled, editorRef }) {
  const gutter = useRef(null);
  const lines = value.split('\n').length;
  const onKeyDown = (e) => {
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = ta;
    if (e.key === 'Tab') {
      e.preventDefault();
      const before = value.slice(0, s);
      if (e.shiftKey) {
        const ls = before.lastIndexOf('\n') + 1;
        const strip = value.slice(ls, ls + 4).match(/^ {1,4}/)?.[0].length || 0;
        if (strip) { onChange(value.slice(0, ls) + value.slice(ls + strip)); requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = Math.max(ls, s - strip); }); }
        return;
      }
      onChange(`${before}    ${value.slice(en)}`);
      requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + 4; });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const ls = value.lastIndexOf('\n', s - 1) + 1;
      const cur = value.slice(ls, s);
      let indent = cur.match(/^ */)[0];
      if (/:\s*(#.*)?$/.test(cur)) indent += '    ';
      onChange(`${value.slice(0, s)}\n${indent}${value.slice(en)}`);
      requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + 1 + indent.length; });
    }
  };
  return (
    <div className={`mb-editor${disabled ? ' is-locked' : ''}`}>
      <div className="mb-gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, k) => (
          <div key={k} className={k + 1 === errorLine ? 'is-error' : ''}>{k + 1}</div>
        ))}
      </div>
      <div className="mb-code-wrap">
        {errorLine ? <div className="mb-error-line" style={{ top: `calc(${errorLine - 1} * 1.6em + 0.75rem)` }} aria-hidden="true" /> : null}
        <textarea
          ref={editorRef}
          className="mb-code"
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="MicroPython code"
          readOnly={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
        />
      </div>
    </div>
  );
}

const SNIPPETS = [
  { label: 'Forward', code: `for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(${FORWARD_VALUE})\nsleep(1000)\n` },
  { label: 'Stop', code: `for p in [pin0, pin1, pin2, pin16]:\n    p.write_analog(${STOP_VALUE})\n` },
  { label: 'Spin left', code: `pin0.write_analog(${BACKWARD_VALUE})\npin2.write_analog(${BACKWARD_VALUE})\npin1.write_analog(${FORWARD_VALUE})\npin16.write_analog(${FORWARD_VALUE})\nsleep(471)\n` },
  { label: 'Repeat 4×', code: 'for i in range(4):\n    pass\n' },
  { label: 'Forever', code: 'while True:\n    sleep(20)\n' },
  { label: 'If A', code: 'if button_a.is_pressed():\n    display.show(Image.YES)\nelse:\n    display.show(Image.NO)\n' },
  { label: 'Show', code: 'display.show(Image.HAPPY)\n' }
];

// ---------------------------------------------------------------------------
// 2D arena (no WebGL, and in tests)
// ---------------------------------------------------------------------------
function Arena2D({ arena, frame, sensor }) {
  const r = frame?.robot || { x: arena.start.x, y: arena.start.y, heading: arena.start.heading };
  const flip = (y) => arena.height - y;
  return (
    <svg className="mb-arena2d" viewBox={`-4 -4 ${arena.width + 8} ${arena.height + 8}`} role="img" aria-label="Robot arena seen from above">
      <defs>
        <linearGradient id="mb-ramp"><stop offset="0" stopColor="#24314a" /><stop offset="1" stopColor="#7c8db0" /></linearGradient>
        <pattern id="mb-grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="#24314a" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={arena.width} height={arena.height} fill="#1b2638" />
      <rect x="0" y="0" width={arena.width} height={arena.height} fill="url(#mb-grid)" stroke="#f59e0b" strokeWidth="2" />
      {arena.ramp && (
        <g>
          <rect x={arena.ramp.x} y="0" width={arena.ramp.w} height={arena.height} fill="url(#mb-ramp)" />
          <rect x={arena.ramp.x + arena.ramp.w} y="0" width={arena.width - arena.ramp.x - arena.ramp.w} height={arena.height} fill="#7c8db0" />
          <text x={arena.ramp.x + arena.ramp.w / 2} y="10" fontSize="6" fill="#ffffff" textAnchor="middle">RAMP ↗</text>
          <text x={(arena.ramp.x + arena.ramp.w + arena.width) / 2} y="10" fontSize="6" fill="#0f172a" textAnchor="middle">FLAT TOP</text>
        </g>
      )}
      {arena.zone && (
        <g>
          <rect x={arena.zone.x} y={flip(arena.zone.y + arena.zone.h)} width={arena.zone.w} height={arena.zone.h} fill="rgba(34,197,94,0.3)" stroke="#22c55e" />
          <text x={arena.zone.x + arena.zone.w / 2} y={flip(arena.zone.y + arena.zone.h) - 2} fontSize="6" fill="#86efac" textAnchor="middle">{arena.zone.label}</text>
        </g>
      )}
      {(arena.obstacles || []).map((o, k) => (
        <rect key={k} x={o.x} y={flip(o.y + o.h)} width={o.w} height={o.h} fill={o.kind === 'crate' ? '#a16207' : '#475569'} />
      ))}
      <circle cx={arena.start.x} cy={flip(arena.start.y)} r="8" fill="none" stroke="#e2e8f0" strokeDasharray="2 2" opacity="0.6" />
      {frame?.trail?.length > 1 && (
        <polyline points={frame.trail.map((p) => `${p.x},${flip(p.y)}`).join(' ')} fill="none" stroke="#38bdf8" strokeWidth="1.2" />
      )}
      {sensor === 'distance' && (() => {
        const reach = 8 + distanceAhead(arena, r);
        return <line x1={r.x} y1={flip(r.y)} x2={r.x + Math.cos(r.heading) * reach} y2={flip(r.y + Math.sin(r.heading) * reach)} stroke="#a3e635" strokeWidth="1" strokeDasharray="3 2" />;
      })()}
      <g transform={`translate(${r.x} ${flip(r.y)}) rotate(${(-r.heading * 180) / Math.PI})`}>
        <rect x="-7" y="-5" width="14" height="10" rx="2" fill={r.crashed ? '#ef4444' : '#f59e0b'} />
        <rect x="-6" y="-6.5" width="4" height="2" fill="#111827" /><rect x="2" y="-6.5" width="4" height="2" fill="#111827" />
        <rect x="-6" y="4.5" width="4" height="2" fill="#111827" /><rect x="2" y="4.5" width="4" height="2" fill="#111827" />
        <path d="M7 0 L3 -3 L3 3 Z" fill="#0f172a" />
      </g>
    </svg>
  );
}

function LedFace({ pixels, size = 'lg' }) {
  return (
    <div className={`mb-leds mb-leds-${size}`} role="img" aria-label="micro:bit LED display">
      {(pixels || Array.from({ length: 5 }, () => Array(5).fill(0))).flat().map((v, k) => (
        <span key={k} style={{ opacity: 0.12 + (v / 9) * 0.88, boxShadow: v ? `0 0 ${4 + v}px rgba(255,64,64,${v / 9})` : 'none' }} />
      ))}
    </div>
  );
}

function WheelMeter({ id, v }) {
  const pct = Math.round((v || 0) * 100);
  return (
    <div className="mb-wheel" title={`${id}: ${pct}%`}>
      <span className="mb-wheel-id">{id}</span>
      <span className="mb-wheel-bar"><span style={{ left: pct < 0 ? `${50 + pct / 2}%` : '50%', width: `${Math.abs(pct) / 2}%` }} className={pct < 0 ? 'is-back' : ''} /></span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Robot coach (smart hints on request)
// ---------------------------------------------------------------------------
function Coach({ messages, onHint, onMore, canMore, onAsk, busy }) {
  const [q, setQ] = useState('');
  const end = useRef(null);
  // Scroll the message box itself. scrollIntoView also pulled the whole page down when the lab opened.
  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; }, [messages.length]);
  return (
    <section className="mb-card mb-coach" aria-label="Robot coach">
      <div className="mb-coach-head">
        <span className="mb-coach-bot" aria-hidden="true">🤖</span>
        <div>
          <h3>Robot coach</h3>
          <p className="mb-muted mb-small">Hints are based on what your code actually did. Each extra level costs 10 XP.</p>
        </div>
      </div>
      <div className="mb-coach-log" aria-live="polite">
        {messages.length === 0 && <p className="mb-muted mb-small">Stuck? Press <strong>Give me a hint</strong> or ask a question.</p>}
        {messages.map((m, k) => (
          <div key={k} className={`mb-msg mb-msg-${m.from}${m.tone ? ` tone-${m.tone}` : ''}`}>
            {m.title && <strong className="mb-msg-title">{m.title}{m.level != null ? <span className="mb-level"> · level {m.level + 1}/3</span> : null}</strong>}
            {m.text && <p>{m.text}</p>}
            {m.code && <pre className="mb-snippet">{m.code}</pre>}
            {m.line ? <span className="mb-msg-line">Line {m.line}</span> : null}
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="mb-coach-actions">
        <button type="button" className="mb-btn" onClick={onHint} disabled={busy}>💡 Give me a hint</button>
        <button type="button" className="mb-btn ghost" onClick={onMore} disabled={!canMore || busy}>More help</button>
      </div>
      <form className="mb-ask" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { onAsk(q.trim()); setQ(''); } }}>
        <input type="text" value={q} maxLength={200} onChange={(e) => setQ(e.target.value)} placeholder="Ask: how do I turn left?" aria-label="Ask the robot coach a question" />
        <button type="submit" className="mb-btn ghost" disabled={!q.trim()}>Ask</button>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function MicrobitRobotLab({ evidenceRef, uid }) {
  const { state: progress, update, syncState } = useActivityProgress(uid, { docId: DOC_ID, emptyState: emptyProgress, hydrate: hydrateProgress, label: 'Micro:bit' });
  useTrialHandle(evidenceRef, () => () => {
    return {progress, summary:'Micro:bit trial · '+JSON.stringify(progress).slice(0,450)};
  });
  const mission = MISSIONS.find((m) => m.id === progress.missionId) || MISSIONS[0];
  const missionIndex = MISSIONS.indexOf(mission);
  const upNext = nextMission(mission.id, progress.done);
  const code = progress.code[mission.id] ?? mission.starter;
  const webgl = useMemo(() => hasWebGL(), []);

  const [frame, setFrame] = useState(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [lastRun, setLastRun] = useState(null); // { code, state, result }
  const [liveError, setLiveError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [openHint, setOpenHint] = useState(null); // { key, hint, level }
  const [celebrate, setCelebrate] = useState(null);
  const simRef = useRef(null);
  const rafRef = useRef(0);
  const buttons = useRef({ a: false, b: false });
  const editorRef = useRef(null);

  const getState = useCallback(() => simRef.current?.state || null, []);

  const stopLoop = () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0; };
  useEffect(() => () => stopLoop(), []);

  // Reset the arena and coach when the mission changes.
  useEffect(() => {
    stopLoop(); setRunning(false); simRef.current = null; setFrame(null); setLastRun(null); setLiveError(null);
    setMessages([{ from: 'coach', title: `Mission ${missionIndex + 1}: ${mission.title}`, text: mission.goal }]);
    setOpenHint(null); setCelebrate(null);
  }, [mission.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setCode = (v) => update((s) => ({ ...s, code: { ...s.code, [mission.id]: v } }));

  // Static syntax check while typing, so the error line shows before Run.
  const syntaxError = useMemo(() => {
    try { parse(code); return null; } catch (e) { return e instanceof PyError ? e : null; }
  }, [code]);
  const shownError = liveError || syntaxError;

  // The check uses a headless run with the mission's scripted inputs.
  const check = useCallback((src) => {
    return { code: src, ...runMission(src, mission) };
  }, [mission]);

  const finish = useCallback((src) => {
    stopLoop();
    setRunning(false);
    const st = simRef.current?.state;
    if (st) setFrame(snapshot(st));
    const res = check(src);
    setLastRun(res);
    if (st?.error) setLiveError(st.error);
    if (res.result?.passed) {
      const hintsUsed = progress.hints[mission.id] || 0;
      const already = progress.done[mission.id];
      const xp = missionXp(mission, hintsUsed);
      if (!already) {
        update((s) => {
          const done = { ...s.done, [mission.id]: { xp, hints: hintsUsed, at: Date.now() } };
          return { ...s, done, xp: Object.values(done).reduce((a, d) => a + d.xp, 0), completed: CORE_MISSIONS.every((m) => done[m.id]) };
        });
      }
      setCelebrate({ xp: already ? already.xp : xp, repeat: Boolean(already) });
    }
  }, [check, mission, progress.done, progress.hints, update]);

  const run = () => {
    stopLoop();
    setLiveError(null); setCelebrate(null);
    const src = code;
    const live = createSimulation(src, { arena: mission.arena, inputs: () => buttons.current });
    simRef.current = live;
    setFrame(snapshot(live.state));
    if (live.state.error) { setLiveError(live.state.error); setLastRun({ code: src, state: live.state, result: null }); return; }
    setRunning(true);
    const limit = mission.scriptedInputs ? LIVE_BUTTON_MAX_MS : mission.maxTime;
    let last = performance.now();
    let lastHud = 0;
    const tick = (now) => {
      const dt = Math.min(100, now - last) * speed;
      last = now;
      live.advance(dt);
      const st = live.state;
      const settled = st.done && Math.abs(st.robot.v) < 0.01 && Math.abs(st.robot.omega) < 0.01;
      if (now - lastHud > HUD_MS) { lastHud = now; setFrame(snapshot(st)); }
      if (st.error || settled || st.t >= limit) { finish(src); return; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const stop = () => { if (running) finish(code); };

  // Keyboard A/B while running (not while typing in the editor).
  useEffect(() => {
    if (!running) return undefined;
    const set = (v) => (e) => {
      if (e.target?.tagName === 'TEXTAREA' || e.target?.tagName === 'INPUT') return;
      const k = e.key?.toLowerCase();
      if (k === 'a' || k === 'b') buttons.current = { ...buttons.current, [k]: v };
    };
    const down = set(true); const up = set(false);
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [running]);

  const press = (k, v) => { buttons.current = { ...buttons.current, [k]: v }; };

  // --- hints -----------------------------------------------------------
  const currentRun = () => {
    if (syntaxError) return { error: syntaxError };
    if (lastRun && lastRun.code === code) return lastRun.state;
    return check(code).state; // code changed since the last run: test it now
  };

  const pushHint = (hint, level) => {
    const text = hint.levels[level];
    const isCode = level === 2 && hint.kind !== 'done';
    setMessages((m) => [...m, { from: 'coach', tone: hint.tone, title: hint.title, level, text: isCode ? 'Try this:' : text, code: isCode ? text : null, line: hint.line }]);
  };

  const bumpHints = () => update((s) => ({ ...s, hints: { ...s.hints, [mission.id]: (s.hints[mission.id] || 0) + 1 } }));

  const onHint = () => {
    const hint = smartHint({ code, mission, run: currentRun() });
    const key = `${hint.title}|${hint.check || hint.kind}|${hint.line || ''}`;
    setMessages((m) => [...m, { from: 'me', text: 'Give me a hint' }]);
    if (openHint && openHint.key === key) {
      const level = Math.min(2, openHint.level + 1);
      if (level !== openHint.level && hint.kind !== 'done' && hint.kind !== 'idle') bumpHints();
      setOpenHint({ key, hint, level });
      pushHint(hint, level);
    } else {
      setOpenHint({ key, hint, level: 0 });
      pushHint(hint, 0);
    }
  };

  const onMore = () => {
    if (!openHint || openHint.level >= 2) return;
    const level = openHint.level + 1;
    if (openHint.hint.kind !== 'done' && openHint.hint.kind !== 'idle') bumpHints();
    setOpenHint({ ...openHint, level });
    setMessages((m) => [...m, { from: 'me', text: 'More help please' }]);
    pushHint(openHint.hint, level);
  };

  const onAsk = (question) => {
    const ans = answerQuestion(question, { code, mission, run: currentRun() });
    setMessages((m) => [...m, { from: 'me', text: question }]);
    if (ans.text) setMessages((m) => [...m, { from: 'coach', text: ans.text }]);
    if (ans.hint) {
      const key = `${ans.hint.title}|${ans.hint.check || ans.hint.kind}|${ans.hint.line || ''}`;
      setOpenHint({ key, hint: ans.hint, level: 0 });
      pushHint(ans.hint, 0);
    }
  };

  const insertSnippet = (snip) => {
    const ta = editorRef.current;
    const pos = ta ? ta.selectionStart : code.length;
    const ls = code.lastIndexOf('\n', pos - 1) + 1;
    const indent = code.slice(ls, pos).match(/^ */)[0];
    const atLineStart = code.slice(ls, pos).trim() === '';
    const body = snip.code.split('\n').map((l, k) => (k === 0 && atLineStart ? l : l ? indent + l : l)).join('\n');
    const prefix = atLineStart ? code.slice(0, ls) + indent : `${code.slice(0, pos)}\n${indent}`;
    const next = prefix + body + code.slice(pos);
    setCode(next);
    requestAnimationFrame(() => { if (ta) { ta.focus(); ta.selectionStart = ta.selectionEnd = prefix.length + body.length; } });
  };

  const resetCode = () => {
    if (typeof window !== 'undefined' && !window.confirm('Reset this mission\'s code to the starter code?')) return;
    update((s) => { const c = { ...s.code }; delete c[mission.id]; return { ...s, code: c }; });
  };

  const unlocked = (k) => missionUnlocked(MISSIONS[k], progress.done);
  const checks = lastRun?.result?.checks || null;
  const r = frame?.robot;

  return (
    <div className="mb container">
      <div className="mb-hero">
        <div>
          <p className="mb-kicker">Activity 3 · Computer science + maths</p>
          <h2>Micro:bit Robot Lab</h2>
          <p>Code a real micro:bit rover in MicroPython, then test it on the simulator before it ever touches the floor.</p>
        </div>
        <div className="mb-xp" aria-label={`${progress.xp} XP earned`}>
          <strong>{progress.xp}</strong><span>XP</span>
          <small>{Object.keys(progress.done).length}/{MISSIONS.length} missions</small>
          {SYNC_LABEL[syncState] && <small className="mb-sync">{SYNC_LABEL[syncState]}</small>}
        </div>
      </div>

      <nav className="mb-stages" aria-label="Missions">
        {MISSIONS.map((m, k) => {
          const isDone = Boolean(progress.done[m.id]);
          return (
            <button key={m.id} type="button" className={`mb-stage${m.id === mission.id ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}
              disabled={!unlocked(k)} aria-current={m.id === mission.id ? 'step' : undefined}
              onClick={() => update((s) => ({ ...s, missionId: m.id }))}>
              <span className="mb-stage-n">{isDone ? '✓ ' : unlocked(k) ? '' : '🔒 '}Mission {k + 1}</span>
              <span className="mb-stage-t">{m.title}</span>
            </button>
          );
        })}
      </nav>

      <div className="mb-grid">
        <div className="mb-col">
          <section className="mb-card mb-brief">
            <h3>{mission.title} <span className="mb-xp-chip">+{mission.xp} XP</span></h3>
            <p>{mission.story}</p>
            <p className="mb-goal"><strong>Goal:</strong> {mission.goal}</p>
            <div className="mb-chips">{mission.concepts.map((c) => <span key={c}>{c}</span>)}</div>
            <details className="mb-wiring">
              <summary>Robot wiring cheat sheet</summary>
              <div className="mb-wiring-grid">
                <span>pin0 · front left</span><span>pin1 · front right</span>
                <span>pin2 · rear left</span><span>pin16 · rear right</span>
                {mission.sensor === 'distance' && <><span>pin13 · sensor trigger</span><span>pin14 · sensor echo</span></>}
              </div>
              <p className="mb-small mb-muted">set_analog_period(20) first. write_analog: {BACKWARD_VALUE} = full backward · {STOP_VALUE} = stop · {FORWARD_VALUE} = full forward ({MAX_SPEED_CM_S} cm/s).</p>
              {mission.sensor === 'distance' && <p className="mb-small mb-muted">On a real robot, use a distance sensor that works at 3.3 V. A 5 V echo can damage the micro:bit.</p>}
            </details>
            {checks && (
              <ul className="mb-checks" aria-label="Mission checks">
                {checks.map((c) => <li key={c.id} className={c.ok ? 'ok' : 'no'}>{c.ok ? '✓' : '✗'} {c.label}</li>)}
              </ul>
            )}
            {mission.scriptedInputs && <p className="mb-small mb-muted">The checker holds button A from 1.0 s to 2.5 s. While your code runs, hold the A button (or the A key) to drive it yourself.</p>}
          </section>

          <section className="mb-card mb-code-card">
            <div className="mb-toolbar">
              {running
                ? <button type="button" className="mb-btn mb-stop" onClick={stop}>■ Stop</button>
                : <button type="button" className="mb-btn mb-run" onClick={run}>▶ Run on robot</button>}
              <label className="mb-speed">Sim speed
                <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} disabled={running}>
                  <option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
                </select>
              </label>
              <button type="button" className="mb-btn ghost" onClick={resetCode} disabled={running}>Reset code</button>
            </div>
            <div className="mb-snippets" aria-label="Insert code">
              {SNIPPETS.map((s) => <button key={s.label} type="button" onClick={() => insertSnippet(s)} disabled={running}>+ {s.label}</button>)}
            </div>
            <CodeEditor value={code} onChange={setCode} errorLine={shownError?.line} disabled={running} editorRef={editorRef} />
            <div className={`mb-console${shownError ? ' has-error' : ''}`} aria-live="polite">
              {shownError
                ? <><strong>{shownError.kind}{shownError.line ? ` on line ${shownError.line}` : ''}:</strong> {shownError.message}
                  <button type="button" className="mb-link" onClick={() => { const h = errorHint(shownError, code); setOpenHint({ key: `${h.title}|${h.kind}|${h.line || ''}`, hint: h, level: 0 }); pushHint(h, 0); }}>Explain this error</button></>
                : (frame?.output?.length ? frame.output.map((l, k) => <div key={k}>&gt; {l}</div>) : <span className="mb-muted">Console: print() output appears here.</span>)}
            </div>
          </section>
        </div>

        <div className="mb-col">
          <section className="mb-card mb-arena-card">
            <div className="mb-arena">
              {webgl
                ? <Suspense fallback={<Arena2D arena={mission.arena} frame={frame} sensor={mission.sensor} />}><RobotArena3D key={mission.id} arena={mission.arena} getState={getState} sensor={mission.sensor} /></Suspense>
                : <Arena2D arena={mission.arena} frame={frame} sensor={mission.sensor} />}
              <div className="mb-hud" aria-live="off">
                <span>⏱ {((frame?.t || 0) / 1000).toFixed(1)} s</span>
                <span>💨 {Math.abs(r?.v || 0).toFixed(0)} cm/s</span>
                <span>🧭 {Math.round((((r?.heading ?? mission.arena.start.heading) * 180) / Math.PI) % 360)}°</span>
                <span>📏 {(frame?.distance || 0).toFixed(0)} cm</span>
                {mission.sensor === 'distance' && <span>📡 Wall {distanceAhead(mission.arena, r || mission.arena.start).toFixed(0)} cm</span>}
                {mission.sensor === 'tilt' && <span>⛰️ Tilt {Math.round((pitchAt(mission.arena, r || mission.arena.start) * 180) / Math.PI)}°</span>}
                {r?.crashed && <span className="mb-crash">💥 Crash</span>}
              </div>
              {celebrate && (
                <div className="mb-win" role="status">
                  <strong>Mission complete!</strong>
                  <span>{celebrate.repeat ? 'Already earned' : `+${celebrate.xp} XP`}</span>
                  {upNext
                    ? <button type="button" className="mb-btn" onClick={() => update((s) => ({ ...s, missionId: upNext.id }))}>Next mission →</button>
                    : <span>🏆 Every mission done. You are a robot engineer.</span>}
                </div>
              )}
            </div>
            <div className="mb-device">
              <div className="mb-board">
                <button type="button" className="mb-ab" aria-label="Button A (hold)"
                  onPointerDown={() => press('a', true)} onPointerUp={() => press('a', false)} onPointerLeave={() => press('a', false)}>A</button>
                <LedFace pixels={frame?.pixels} />
                <button type="button" className="mb-ab" aria-label="Button B (hold)"
                  onPointerDown={() => press('b', true)} onPointerUp={() => press('b', false)} onPointerLeave={() => press('b', false)}>B</button>
              </div>
              <div className="mb-wheels" aria-label="Wheel speeds">
                {['FL', 'FR', 'RL', 'RR'].map((id) => <WheelMeter key={id} id={id} v={frame?.wheel?.[id]} />)}
              </div>
            </div>
          </section>

          <Coach messages={messages} onHint={onHint} onMore={onMore} canMore={Boolean(openHint && openHint.level < 2)} onAsk={onAsk} busy={running} />
        </div>
      </div>
    </div>
  );
}

export default MicrobitRobotLab;
