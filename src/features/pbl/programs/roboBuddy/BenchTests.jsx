import { useEffect, useRef, useState } from 'react';
import { ArrowUp, BellRing, CornerUpLeft, Heart, FolderPlus } from 'lucide-react';
import { Check, Gauge, Seg, Tile, useDing } from '../tools/ToolBits.jsx';
import { BENCH_CHECKS, BENCH_PARTS, BENCH_TARGET, benchScore, benchTestPassed, cleanBench, cleanGait, setCheck, setTrial, survivorDone, benchPortfolioItem } from '../tools/roboBuddy.js';
import { playToolSound } from '../tools/sound.js';
import { cleanSetup, movesLocked } from './setup.js';
import { RobotPanel, StopButton } from './RobotPanel.jsx';
import { moveCommand } from './MovementTest.jsx';
import { robotLink, useRobotLink } from './robotLink.js';

const NEXT = { '-': 'p', p: 'f', f: '-' };
const WORD = { '-': 'not run', p: 'pass', f: 'fail' };
const SAID = {
  ALARM: { touch: 'The robot says: alarm stopped by 3 touches.', wave: 'The robot says: alarm stopped by a hand.', none: 'The robot says: nobody stopped the alarm in 30 seconds.' },
  CARE: { touch: 'The robot says: it felt a touch.', light: 'The robot says: it saw the light.', none: 'The robot says: it felt no touch or light in 15 seconds.' }
};

export function BenchTests({ data, save, peek, saveOther, onAttachPortfolio, badgeLine }) {
  const d = cleanBench(data);
  const r = benchScore(d);
  const done = survivorDone(d);
  useDing(done);
  const setupRaw = peek?.('movement-test');
  const s = cleanSetup(setupRaw);
  const trims = cleanGait(peek?.('gait-lab')).trims;
  const link = useRobotLink();
  const live = link.armed && link.robot === 'live' && link.role === 'link';
  const locked = movesLocked(s);
  const [who, setWho] = useState('s');
  const [saving, setSaving] = useState('');
  const [saveError, setSaveError] = useState('');
  const first = useRef(link.event?.n || 0);
  const event = link.event && link.event.n > first.current ? link.event : null;
  useEffect(() => { if (event && SAID[event.kind]) playToolSound('pop'); }, [event]);
  const tap = (f) => { playToolSound('pop'); save(f); };
  const saveOne = async (id) => {
    setSaving(id); setSaveError('');
    try { await onAttachPortfolio(benchPortfolioItem(d, id, { trims, setup: s })); } catch { setSaveError('Could not save to your portfolio. Your results are still here. Try again.'); } finally { setSaving(''); }
  };

  const portfolio = (id, ready) => onAttachPortfolio && (
    <button type="button" className="gh-btn gh-btn-sm" disabled={!ready || Boolean(saving)} onClick={() => saveOne(id)}><FolderPlus size={15} aria-hidden="true" />{saving === id ? 'Saving…' : 'Save to my portfolio'}</button>
  );

  return (
    <div className="pt-tool" data-tone="purple">
      <details className="rb-connect" open={!live || undefined}>
        <summary>Connect your robot</summary>
        <RobotPanel setup={setupRaw} saveSetup={(n) => saveOther?.('movement-test', n)} trims={trims} payload={{ kind: 'live' }} sendLabel="Send the control program" />
      </details>
      <div className="rb-remote">
        <button type="button" className="gh-btn" disabled={!live || Boolean(locked)} onClick={() => robotLink.command(moveCommand('forward', s, 5))}><ArrowUp size={16} aria-hidden="true" />Walk 5 steps</button>
        <button type="button" className="gh-btn" disabled={!live || Boolean(locked)} onClick={() => robotLink.command(moveCommand('left', s, 4))}><CornerUpLeft size={16} aria-hidden="true" />Turn</button>
        <button type="button" className="gh-btn" disabled={!live} onClick={() => robotLink.command('A')}><BellRing size={16} aria-hidden="true" />Ring the alarm</button>
        <button type="button" className="gh-btn" disabled={!live} onClick={() => robotLink.command('K')}><Heart size={16} aria-hidden="true" />Wait for touch or light</button>
      </div>
      <p className="pt-hint" role="status">{event && SAID[event.kind] ? SAID[event.kind][event.text] : live ? locked || 'Press a button to start a trial, watch the robot, then record what happened.' : 'No robot connected? You can still record results from a test on the desk.'}</p>

      <div>
        <span className="pt-scale-label">Who is checking?</span>
        <Seg label="Who is checking?" value={who} onChange={setWho} options={[{ id: 's', label: 'Student tester' }, { id: 'c', label: 'Coach' }]} />
        <p className="pt-hint">Each result is saved with who checked it. Pass it only if you saw it happen.</p>
      </div>

      {BENCH_CHECKS.map((t) => (
        <fieldset key={t.id} className="pt-fieldset">
          <legend>{t.label}</legend>
          <p className="pt-hint">{t.hint}</p>
          {t.items.map((it, i) => {
            const c = d[t.id][i];
            const by = d[`${t.id}By`][i];
            return (
              <div key={it} className="rb-check-row">
                <span>{it}{c !== '-' && <small> Checked by {by === 'c' ? 'coach' : 'student'}</small>}</span>
                <div className="pt-seg" role="group" aria-label={it}>
                  {['p', 'f'].map((v) => <button key={v} type="button" aria-pressed={c === v} onClick={() => tap(setCheck(d, t.id, i, c === v ? '-' : v, who))}>{v === 'p' ? 'Pass' : 'Not yet'}</button>)}
                </div>
              </div>
            );
          })}
          <div className="pt-actions">
            <p className={benchTestPassed(d, t.id) ? 'pt-ok' : 'pt-hint'}>{benchTestPassed(d, t.id) ? `✓ ${t.short} passed` : `${d[t.id].split('p').length - 1} of ${t.items.length} passed`}</p>
            {portfolio(t.id, /[pf]/.test(d[t.id]))}
          </div>
        </fieldset>
      ))}

      <h4 className="rb-h4">The 40 trials</h4>
      <p className="pt-hint">Tap a trial once for pass, twice for fail, three times to clear it. A dot marks a result the coach checked.</p>
      {r.parts.map((part) => (
        <fieldset key={part.id} className="pt-fieldset">
          <legend>{part.label} · {part.pass}/{part.trials} passed</legend>
          <small className="pt-hint">{part.hint}</small>
          <div className="pt-trials">
            {d[part.id].split('').map((c, i) => {
              const coach = d[`${part.id}By`][i] === 'c';
              return (
                <button key={i} type="button" className="pt-trial" data-result={c} data-coach={coach || undefined} onClick={() => tap(setTrial(d, part.id, i, NEXT[c], who))}
                        aria-label={`${part.label} trial ${i + 1}: ${WORD[c]}${c !== '-' ? `, checked by ${coach ? 'coach' : 'student'}` : ''}`}>
                  {c === 'p' ? '✓' : c === 'f' ? '✗' : i + 1}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="pt-tiles pt-tiles-4" aria-live="polite">
        <Tile label="Passed" value={`${r.pass} / ${r.total}`} strong />
        <Tile label="Trials run" value={`${r.run} / ${r.total}`} />
        <Tile label="Pass rate so far" value={r.run ? `${r.ratePct}%` : '–'} />
        <Tile label="Target" value={`${BENCH_TARGET} / ${r.total}`} tone={r.onTarget ? 'ok' : undefined} />
      </div>
      <Gauge label="Passes toward the target" value={(r.pass / r.total) * 100} text={`${r.pass} of ${r.total}`} target={(BENCH_TARGET / r.total) * 100} state={r.onTarget ? 'ok' : 'warn'} />
      <Check checked={d.grips} onChange={(on) => save({ ...d, grips: on })}>We added rubber foot grips for Prototype V2.0</Check>
      <div className="pt-actions">{portfolio('trials', r.run > 0)}</div>
      {saveError && <p className="pt-warn" role="alert">{saveError}</p>}
      {badgeLine(done)}
      <StopButton />
    </div>
  );
}
