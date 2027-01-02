import { useEffect, useState } from 'react';
import { Usb, Radio, Send, OctagonX, Play, ShieldCheck, TriangleAlert, Unplug } from 'lucide-react';
import { Check } from '../tools/ToolBits.jsx';
import { robotLink, useRobotLink, usbProblem } from './robotLink.js';
import { COACH_ITEMS, SERVO_IDS, cleanSetup, clearCoach, coachReady } from './setup.js';
import './roboBuddy.css';

/** Sends this robot's saved limits, directions and trims, so the robot and the screen agree. */
export function syncRobot(setup, trims, link = robotLink) {
  SERVO_IDS.forEach((id, i) => {
    link.command(`L,${i},${setup.limits[id][0]},${setup.limits[id][1]}`);
    link.command(`F,${i},${setup.reversed.includes(id) ? 1 : 0}`);
  });
  link.command(`T,${SERVO_IDS.map((id) => trims?.[id] || 0).join(',')}`);
}

const STOP_TEXT = {
  stopping: 'Stopping…',
  stopped: 'The robot confirmed it has stopped.',
  'no-answer': 'The robot did not confirm Stop. Press button B on the robot, or switch its battery OFF now.'
};

/** Goes last in each tool, outside anything that folds away, so it stays on screen. */
export function StopButton() {
  const r = useRobotLink();
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && robotLink.get().role === 'link') robotLink.stop(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (r.role !== 'link' && r.stop !== 'no-answer') return null;
  return (
    <div className="rb-stop-bar">
      <button type="button" className="rb-stop" onClick={() => robotLink.stop()}><OctagonX size={28} aria-hidden="true" />STOP</button>
      <p role={r.stop === 'no-answer' ? 'alert' : 'status'} className={r.stop === 'no-answer' ? 'pt-warn' : 'pt-hint'}>
        {STOP_TEXT[r.stop] || 'Stops the robot and lets its servos go. You can also press Esc here, or button B on the robot.'}
      </p>
    </div>
  );
}

function CoachCheck({ setup, save }) {
  const [name, setName] = useState(setup.coach.name);
  const ready = coachReady(setup);
  const put = (coach) => save({ ...setup, coach: { ...setup.coach, ...coach } });
  if (ready) {
    return (
      <div className="pt-alert is-ok" role="note">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Coach check done</strong>
          <p>Checked by {setup.coach.name} on {new Date(setup.coach.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.</p>
          <button type="button" className="gh-btn gh-btn-sm" onClick={() => { setName(''); save(clearCoach(setup)); }}>We changed the wiring: check again</button>
        </div>
      </div>
    );
  }
  const all = setup.coach.items.length === COACH_ITEMS.length;
  return (
    <fieldset className="pt-fieldset">
      <legend>Coach check before first power-on</legend>
      <p className="pt-hint">Call your coach over. Your coach ticks each line and types their name.</p>
      {COACH_ITEMS.map((c) => (
        <Check key={c.id} checked={setup.coach.items.includes(c.id)}
               onChange={(on) => put({ items: on ? [...setup.coach.items, c.id] : setup.coach.items.filter((x) => x !== c.id) })}>{c.label}</Check>
      ))}
      <div className="rb-row">
        <label className="pt-field rb-grow">Coach’s name
          <input className="gh-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="button" className="gh-btn gh-btn-primary" disabled={!all || name.trim().length < 2} onClick={() => put({ name: name.trim(), at: Date.now() })}>Coach: safe to power on</button>
      </div>
    </fieldset>
  );
}

/**
 * Connect, send and start. `payload` is { kind: 'live' } for SPARK's control
 * program or { kind: 'code', code } for the learner's own.
 */
export function RobotPanel({ setup: raw, saveSetup, trims, payload, sendLabel, blocked = null, onSent = null }) {
  const setup = cleanSetup(raw);
  const r = useRobotLink();
  const [problem] = useState(() => usbProblem());
  useEffect(() => { if (!problem) robotLink.preload(); }, [problem]);
  useEffect(() => robotLink.hold(), []);

  if (problem) {
    return <div className="pt-alert" role="note"><TriangleAlert size={20} aria-hidden="true" /><div><strong>Real robot not available here</strong><p>{problem}</p></div></div>;
  }

  const busy = Boolean(r.busy);
  const on = r.status === 'on';
  const isLink = r.role === 'link';
  const ready = coachReady(setup);
  const wrongNumber = isLink && r.number && setup.number && r.number !== setup.number;
  const wrongProgram = r.robot !== 'none' && (payload.kind === 'live') !== (r.robot === 'live');
  const why = !setup.number ? 'Choose a radio number first.' : !ready ? 'Finish the coach check first.' : blocked;
  const status = {
    off: 'No micro:bit connected', connecting: 'Connecting…', paused: 'Paused while this tab was hidden',
    on: isLink ? 'Link micro:bit connected' : r.role === 'robot' ? 'Robot micro:bit connected' : 'micro:bit connected'
  }[r.status];

  const connect = (
    <button type="button" className="gh-btn gh-btn-primary" disabled={busy} onClick={() => robotLink.connect()}><Usb size={16} aria-hidden="true" />Connect</button>
  );

  return (
    <section className="rb-panel" aria-label="Real robot">
      <div className="rb-status" role="status">
        <span className="rb-dot" data-on={on} aria-hidden="true" /><b>{status}</b>
        <span className="rb-dot" data-on={r.robot !== 'none'} aria-hidden="true" />
        <b>{r.robot === 'none' ? 'Robot not heard yet' : r.armed ? 'Robot started' : 'Robot found, waiting to start'}</b>
        {on && <button type="button" className="gh-btn gh-btn-sm" disabled={busy} onClick={() => robotLink.disconnect()}><Unplug size={14} aria-hidden="true" />Disconnect</button>}
      </div>
      {r.busy && <p className="pt-hint" role="status">{r.busy.label}{r.busy.pct != null ? ` ${r.busy.pct}%` : ''}</p>}
      {r.error && <p className="pt-warn" role="alert">{r.error}</p>}
      {r.notice && <p className="pt-ok" role="status">{r.notice}</p>}

      <label className="pt-field rb-number">Your team’s radio number (1 to 200)
        <input className="gh-input" type="number" inputMode="numeric" min={1} max={200} value={setup.number ?? ''} onChange={(e) => saveSetup({ ...setup, number: e.target.value })} />
        <small className="pt-hint">Every team needs a different number. If you change it, send both programs again.</small>
      </label>
      <CoachCheck setup={setup} save={saveSetup} />

      <ol className="rb-steps">
        <li>
          <strong>Put the program on the robot’s micro:bit</strong>
          <p>Robot battery <b>OFF</b>. Plug the robot’s micro:bit into your laptop and press Connect.</p>
          <div className="pt-actions">
            {!on && connect}
            {on && !isLink && (
              <button type="button" className="gh-btn gh-btn-primary" disabled={busy || Boolean(why)}
                      onClick={async () => { if (await robotLink.send(payload.kind, { setup, trims, code: payload.code })) onSent?.(); }}>
                <Send size={16} aria-hidden="true" />{sendLabel}
              </button>
            )}
          </div>
          {why && <p className="pt-hint">{why}</p>}
        </li>
        <li>
          <strong>Swap to the second micro:bit</strong>
          <p>Unplug the robot. Plug in the second micro:bit, press Connect, and leave it plugged in. It talks to the robot by radio.</p>
          <div className="pt-actions">
            {!on && connect}
            {on && (!isLink || wrongNumber) && (
              <button type="button" className="gh-btn" disabled={busy || !setup.number} onClick={() => robotLink.send('link', { setup, trims })}>
                <Radio size={16} aria-hidden="true" />Make this micro:bit the link
              </button>
            )}
            {isLink && !wrongNumber && <span className="pt-ok">✓ Link ready on number {r.number}</span>}
          </div>
          {wrongNumber && <p className="pt-warn">This link uses number {r.number}, but your team’s number is {setup.number}. Send the link program again.</p>}
        </li>
        <li>
          <strong>Switch the robot’s battery on</strong>
          <p>No USB cable in the robot. Put it on a flat surface, keep fingers clear, then press Start. The servos move to the middle first.</p>
          {wrongProgram && <p className="pt-warn">The robot is running a different program. Do step 1 again with the button on this page.</p>}
          <div className="pt-actions">
            <button type="button" className="gh-btn gh-btn-primary" disabled={!isLink || wrongNumber || r.robot === 'none' || wrongProgram || r.armed || !ready || r.stop === 'stopping'}
                    onClick={() => { if (payload.kind === 'live') syncRobot(setup, trims); robotLink.command('ARM'); if (payload.kind === 'live') robotLink.command('P'); }}>
              <Play size={16} aria-hidden="true" />Start robot
            </button>
          </div>
        </li>
      </ol>

      <div className="rb-log" role="log" aria-label="Messages from the micro:bit" tabIndex={0}>
        {r.log.length ? r.log.map((l) => <div key={l.n}><b>{l.from}</b> {l.line}</div>) : <span>Messages from your micro:bit appear here.</span>}
      </div>
    </section>
  );
}
