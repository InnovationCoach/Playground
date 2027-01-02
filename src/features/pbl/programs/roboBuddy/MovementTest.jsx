import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, CornerUpLeft, CornerUpRight, Hand, PersonStanding } from 'lucide-react';
import { Slider, Check } from '../tools/ToolBits.jsx';
import { cleanGait, TRIM_RANGE, TRIM_TARGET, trimsInTarget } from '../tools/roboBuddy.js';
import { HARD_LIMIT, SENSORS, SERVO_IDS, SERVO_PORTS, cleanSetup, movesLocked, roomFor } from './setup.js';
import { RobotPanel, StopButton } from './RobotPanel.jsx';
import { robotLink, useRobotLink } from './robotLink.js';

const MOVES = [
  { id: 'forward', label: 'Forward', Icon: ArrowUp, sees: 'It walked forward without tipping.' },
  { id: 'back', label: 'Backward', Icon: ArrowDown, sees: 'It walked backward without tipping.' },
  { id: 'left', label: 'Turn left', Icon: CornerUpLeft, sees: 'It turned to its own left.' },
  { id: 'right', label: 'Turn right', Icon: CornerUpRight, sees: 'It turned to its own right.' },
  { id: 'wave', label: 'Wave', Icon: Hand, sees: 'It waved its left leg without tipping.' }
];
const WAY = { hip: 'A higher number turns the toes to the robot’s own left.', foot: 'A higher number leans the robot to its own right.' };

export const moveCommand = (id, s, steps) => `G,${id},${steps},${s.speed},${Math.min(s.hip, roomFor(s, 'lh', 'rh'))},${Math.min(s.foot, roomFor(s, 'lf', 'rf'))}`;

/** Sends at most one message every 150 ms, always ending on the newest. */
function useThrottled() {
  const t = useRef({ timer: null, next: null });
  useEffect(() => () => clearTimeout(t.current.timer), []);
  return (text) => {
    t.current.next = text;
    if (t.current.timer) return;
    const flush = () => {
      if (t.current.next == null) { t.current.timer = null; return; }
      robotLink.command(t.current.next);
      t.current.next = null;
      t.current.timer = setTimeout(flush, 150);
    };
    flush();
  };
}

export function MovementTest({ data, save, peek, saveOther }) {
  const s = cleanSetup(data);
  const gait = cleanGait(peek?.('gait-lab'));
  const r = useRobotLink();
  const live = r.armed && r.robot === 'live' && r.role === 'link';
  const send = useThrottled();
  const [at, setAt] = useState(() => Object.fromEntries(SERVO_IDS.map((id) => [id, 90])));
  const [steps, setSteps] = useState(4);
  const locked = movesLocked(s);
  useEffect(() => { if (!live) setAt(Object.fromEntries(SERVO_IDS.map((id) => [id, 90]))); }, [live]);

  const stand = () => { setAt(Object.fromEntries(SERVO_IDS.map((id) => [id, 90]))); robotLink.command('P'); };
  const widen = (p, i, side) => {
    const next = [...s.limits[p.id]];
    next[side] = side ? Math.min(HARD_LIMIT[1], next[1] + 5) : Math.max(HARD_LIMIT[0], next[0] - 5);
    apply(p, i, next);
  };
  const apply = (p, i, next) => {
    save({ ...s, limits: { ...s.limits, [p.id]: next }, measured: s.measured.filter((x) => x !== p.id) });
    robotLink.command(`L,${i},${next[0]},${next[1]}`);
  };
  const setTrim = (id, v) => {
    const trims = { ...gait.trims, [id]: v };
    saveOther?.('gait-lab', { ...gait, trims, fromRobot: true });
    send(`T,${SERVO_IDS.map((x) => trims[x]).join(',')}`);
  };

  return (
    <div className="pt-tool" data-tone="purple">
      <RobotPanel setup={data} saveSetup={save} trims={gait.trims} payload={{ kind: 'live' }} sendLabel="Send the control program" />
      {!live && <p className="pt-hint">The controls below unlock when the robot has started.</p>}

      <fieldset className="pt-fieldset" disabled={!live}>
        <legend>1. Find each servo’s safe range</legend>
        <p className="pt-hint">Every servo starts with 10° each way. Move the slider slowly. If nothing touches, pulls or buzzes, allow 5° more. If it does, take 5° back.</p>
        {SERVO_PORTS.map((p, i) => {
          const [lo, hi] = s.limits[p.id];
          const done = s.measured.includes(p.id);
          return (
            <div key={p.id} className="rb-servo">
              <Slider label={`${p.label} · port ${p.port}`} value={Math.min(hi, Math.max(lo, at[p.id]))} min={lo} max={hi} unit="°" hint={WAY[p.kind]}
                      onChange={(v) => { setAt({ ...at, [p.id]: v }); send(`S,${i},${v}`); }} />
              <div className="pt-actions">
                <button type="button" className="gh-btn gh-btn-sm" disabled={!live || lo <= HARD_LIMIT[0]} onClick={() => widen(p, i, 0)} aria-label={`${p.label}: allow 5 degrees lower`}>Allow {Math.max(HARD_LIMIT[0], lo - 5)}°</button>
                <button type="button" className="gh-btn gh-btn-sm" disabled={!live || hi >= HARD_LIMIT[1]} onClick={() => widen(p, i, 1)} aria-label={`${p.label}: allow 5 degrees higher`}>Allow {Math.min(HARD_LIMIT[1], hi + 5)}°</button>
                <button type="button" className="gh-btn gh-btn-sm" disabled={lo >= 90 && hi <= 90} onClick={() => apply(p, i, [Math.min(90, lo + 5), Math.max(90, hi - 5)])} aria-label={`${p.label}: take 5 degrees back`}>Take 5° back</button>
              </div>
              <div className="pt-check-grid">
                <Check checked={done} onChange={(on) => save({ ...s, measured: on ? [...s.measured, p.id] : s.measured.filter((x) => x !== p.id) })}>{lo}° to {hi}° is safe on our robot</Check>
                <Check checked={s.reversed.includes(p.id)} onChange={(on) => { save({ ...s, reversed: on ? [...s.reversed, p.id] : s.reversed.filter((x) => x !== p.id) }); robotLink.command(`F,${i},${on ? 1 : 0}`); robotLink.command('P'); setAt({ ...at, [p.id]: 90 }); }}>It turns the wrong way: reverse it</Check>
              </div>
            </div>
          );
        })}
      </fieldset>

      <fieldset className="pt-fieldset" disabled={!live}>
        <legend>2. Trim until it stands level (aim for ±{TRIM_TARGET}°)</legend>
        <div className="pt-actions"><button type="button" className="gh-btn gh-btn-sm" disabled={!live} onClick={stand}><PersonStanding size={15} aria-hidden="true" />Stand</button></div>
        {SERVO_PORTS.map((p) => (
          <Slider key={p.id} label={`${p.label} trim`} value={gait.trims[p.id]} min={-TRIM_RANGE} max={TRIM_RANGE} unit="°" band={[-TRIM_TARGET, TRIM_TARGET]} onChange={(v) => setTrim(p.id, v)} />
        ))}
        <p className={trimsInTarget(gait.trims) ? 'pt-ok' : 'pt-warn'}>{trimsInTarget(gait.trims) ? `✓ All four trims are inside ±${TRIM_TARGET}°. They are saved and used in every program you send.` : `A trim is outside ±${TRIM_TARGET}°. Switch off and refit that horn instead.`}</p>
        <p className="pt-hint">The micro:bit moves these servos in steps of about 2°, so a 1° change may not show.</p>
      </fieldset>

      <fieldset className="pt-fieldset">
        <legend>3. Test the moves</legend>
        {locked && <p className="pt-warn">{locked}</p>}
        <div className="pt-grid2">
          <Slider label="Steps" value={steps} min={1} max={10} onChange={setSteps} />
          <Slider label="Time for each part of a step" value={s.speed} min={200} max={1000} step={50} unit=" ms" onChange={(speed) => save({ ...s, speed })} hint="Start slow. Faster is less stable." />
          <Slider label="Hip swing" value={s.hip} min={10} max={30} unit="°" onChange={(hip) => save({ ...s, hip })} />
          <Slider label="Foot tilt" value={s.foot} min={10} max={25} unit="°" onChange={(foot) => save({ ...s, foot })} hint="Too small and the foot won’t lift. Too big and it tips." />
        </div>
        <div className="rb-moves">
          {MOVES.map(({ id, label, Icon }) => (
            <button key={id} type="button" className="gh-btn" disabled={!live || Boolean(locked)} onClick={() => robotLink.command(moveCommand(id, s, id === 'wave' ? 3 : steps))}><Icon size={18} aria-hidden="true" />{label}</button>
          ))}
        </div>
        <div className="pt-check-grid">
          {MOVES.map((m) => <Check key={m.id} checked={s.tested.includes(m.id)} onChange={(on) => save({ ...s, tested: on ? [...s.tested, m.id] : s.tested.filter((x) => x !== m.id) })}>{m.sees}</Check>)}
        </div>
      </fieldset>

      <fieldset className="pt-fieldset">
        <legend>Sensors on our robot</legend>
        {SENSORS.map((x) => <Check key={x.id} checked={s.sensors.includes(x.id)} onChange={(on) => save({ ...s, sensors: on ? [...s.sensors, x.id] : s.sensors.filter((y) => y !== x.id) })}>{x.label}</Check>)}
        <p className="pt-hint">{SENSORS.filter((x) => !s.sensors.includes(x.id)).map((x) => x.without).join(' ')} After a change, send the program to the robot again.</p>
      </fieldset>
      <StopButton />
    </div>
  );
}
