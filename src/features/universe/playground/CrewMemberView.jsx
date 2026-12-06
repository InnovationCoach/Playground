import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Bot, Check, Hammer, LogOut, Rocket, Wifi, X, XCircle } from 'lucide-react';
import { AI_CREW, CREW_ROLES, checkCrewTask, galaxyInfo, missionById, recordCrewResult, roleById, taskId } from './crewMissions.js';
import { memberOf } from './crewLink.js';
import { TaskVisual } from './TaskVisual.jsx';
import { taskVisual } from './crewMissions.js';
import { buildForMission } from './missionBuilds.js';

const MissionStage = lazy(() => import('./missionStage3d.jsx').then((m) => ({ default: m.MissionStage })));
const PLANET_KIND = { 'crew-storm-shelter': 'ocean', 'crew-greenhouse-colony': 'ocean', 'crew-ice-rescue': 'ice', 'crew-storm-grid': 'ocean' };

function Choice({ task, id, value, onChange }) {
  return (
    <fieldset className="cd-choices">
      <legend className="cd-sr">Choose one answer</legend>
      {task.options.map((opt, i) => (
        <label key={i} className={`cd-choice${String(value) === String(i) ? ' is-picked' : ''}`}>
          <input type="radio" name={id} value={i} checked={String(value) === String(i)} onChange={() => onChange(String(i))} />
          <span>{opt}</span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * A learner who accepted an invite: they see the mission, their role, who else is in the
 * crew, and only their own tasks. Their answers go to the captain; the result comes back.
 */
export function CrewMemberView({ link, state, onChange, notify, galaxyNames = {}, onBuild, onClose, closeRef, motion = true }) {
  const s = link.session;
  const meId = link.me?.id;
  const mission = missionById(s?.missionId);
  const info = galaxyInfo(s?.galaxyId);
  const me = s && s.phase !== 'joining' ? memberOf(s, meId) : null;
  const [answers, setAnswers] = useState({});
  const recorded = useRef(new Set());

  // Record the result in my own playground once per attempt.
  useEffect(() => {
    if (!s || s.phase !== 'done' || !s.result || !me) return;
    const key = `${s.crewId}:${s.attempt}`;
    if (recorded.current.has(key)) return;
    recorded.current.add(key);
    const out = recordCrewResult(state, s.missionId, s.result, me.roleId);
    onChange(out.state);
    if (out.firstWin) notify?.(`Crew mission success! +${out.credits} Cr and a Crew Beacon for your base.`);
  }, [s, me, state, onChange, notify]);

  // A retry clears my answers to tasks that went wrong.
  useEffect(() => {
    if (s?.phase === 'tasks' && s.failed?.length) setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => !s.failed.includes(id))));
  }, [s?.phase, s?.attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s || !mission) return null;
  const tasks = me ? mission.tasks[me.roleId].map((t, i) => ({ task: t, id: taskId(me.roleId, i) })) : [];
  const editable = (id) => !s.failed?.length || s.failed.includes(id);
  const ready = tasks.every(({ task, id }) => !editable(id) || checkCrewTask(task, answers[id]).answered);
  const aiRoles = CREW_ROLES.filter((r) => !s.members.some((m) => m.roleId === r.id));
  const myResult = s.result?.roles?.find((r) => r.roleId === me?.roleId);
  const roleStatus = Object.fromEntries(CREW_ROLES.map((r) => {
    const m = s.members.find((x) => x.roleId === r.id);
    if (s.phase === 'done' && s.result) return [r.id, s.result.roles.find((x) => x.roleId === r.id)?.ok ? 'done' : 'fail'];
    if (!m) return [r.id, 'idle'];
    if (s.phase === 'tasks') return [r.id, m.done ? 'done' : 'active'];
    return [r.id, 'active'];
  }));
  const thing = buildForMission(s.missionId)?.thing;

  return (
    <>
      <header className="bb-head">
        <div>
          <span className="bb-eyebrow"><Wifi size={14} aria-hidden="true" /> Crew of {s.captainName}{info ? ` · ${galaxyNames[s.galaxyId] || s.galaxyId} · ${info.rank}` : ''}</span>
          <h2 id="cd-title">{mission.title} on {mission.planet}</h2>
        </div>
        <div className="bb-head-actions">
          <button type="button" className="bb-btn" onClick={onClose}><LogOut size={15} aria-hidden="true" /> Leave crew</button>
          <button type="button" className="bb-btn bb-icon" ref={closeRef} onClick={onClose} aria-label="Leave crew and close"><X size={16} aria-hidden="true" /></button>
        </div>
      </header>
      {s.phase !== 'joining' && <Suspense fallback={<div className="cd-stage cd-stage-loading" aria-hidden="true" />}>
        <MissionStage missionId={s.missionId} kind={PLANET_KIND[s.missionId]} roleStatus={roleStatus} motion={motion}
          outcome={s.phase === 'done' && s.result ? (s.result.success ? 'success' : 'fail') : null} />
      </Suspense>}
      <main className="cd-body">
        {s.phase === 'joining' && <section className="cd-handoff"><Wifi size={40} aria-hidden="true" /><h3 className="cd-h">Joining {s.captainName}’s crew…</h3></section>}

        {s.phase !== 'joining' && s.phase !== 'done' && me && (
          <>
            <p className="cd-brief">{mission.brief}</p>
            <p className="cd-note">You are the <strong>{roleById(me.roleId).name}</strong> ({roleById(me.roleId).subjects.join(' and ')}). The mission only works if every role gets it right.</p>
            <ul className="cd-crew">
              {s.members.map((m) => (
                <li key={m.userId} className={`cd-member${m.userId === meId ? ' is-learner' : ' is-remote'}`}>
                  {m.done || m.captain ? <Check size={16} aria-hidden="true" /> : <span className="cd-dot is-busy" aria-hidden="true" />}
                  <span><strong>{m.userId === meId ? 'You' : m.name}</strong> · {roleById(m.roleId).name}</span>
                  <span className="cd-kind">{m.captain ? 'Captain' : s.phase === 'tasks' ? (m.done ? 'Answers in' : 'Working…') : 'Ready'}</span>
                </li>
              ))}
              {aiRoles.map((r) => (
                <li key={r.id} className="cd-member is-ai">
                  <Bot size={16} aria-hidden="true" />
                  <span><strong>{AI_CREW[r.id].name}</strong> · {r.name}</span>
                  <span className="cd-kind">AI crew</span>
                </li>
              ))}
            </ul>
          </>
        )}

        {s.phase === 'forming' && me && <p className="cd-muted" role="status">Waiting for {s.captainName} to start the mission…</p>}

        {s.phase === 'tasks' && me && (me.done
          ? <p className="cd-note" role="status">Your answers are in. Waiting for the rest of the crew and the captain’s launch…</p>
          : <section aria-labelledby="cd-my">
            <h3 id="cd-my" className="cd-h">Your tasks</h3>
            {s.failed?.length > 0 && <p className="cd-note">The crew is flying again. Fix the task that went wrong.</p>}
            <ol className="cd-tasks">
              {tasks.map(({ task, id }) => (
                <li key={id} className={`cd-card cd-task${editable(id) ? '' : ' is-locked'}`}>
                  <span className="cd-tag">{task.subject}</span>
                  <p className="cd-prompt">{task.prompt}</p>
                  {!editable(id) ? <p className="cd-ok"><Check size={14} aria-hidden="true" /> Done</p>
                    : task.kind === 'choice' ? <><TaskVisual visual={taskVisual(s.missionId, id)} task={task} value={answers[id]} onPick={(v) => setAnswers((a) => ({ ...a, [id]: v }))} /><Choice task={task} id={`m-${id}`} value={answers[id]} onChange={(v) => setAnswers((a) => ({ ...a, [id]: v }))} /></>
                      : <><TaskVisual visual={taskVisual(s.missionId, id)} task={task} value={answers[id]} onPick={(v) => setAnswers((a) => ({ ...a, [id]: v }))} /><div className="cd-number">
                        <label htmlFor={`cdm-${id}`} className="cd-sr">Your answer</label>
                        <input id={`cdm-${id}`} className="cd-input" inputMode="decimal" autoComplete="off" placeholder="Your answer" value={answers[id] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [id]: e.target.value }))} />
                        {task.unit && <span className="cd-unit">{task.unit}</span>}
                      </div></>}
                </li>
              ))}
            </ol>
            <div className="cd-actions">
              <span />
              <button type="button" className="bb-btn bb-btn-primary" disabled={!ready}
                onClick={() => link.submitAnswers(Object.fromEntries(tasks.filter(({ id }) => editable(id)).map(({ id }) => [id, answers[id]])))}>
                <Rocket size={14} aria-hidden="true" /> Send my answers to the captain
              </button>
            </div>
          </section>)}

        {s.phase === 'done' && s.result && me && (
          <section aria-live="polite">
            <div className={`cd-result ${s.result.success ? 'is-win' : 'is-fail'}`}>
              <h3>{s.result.success ? 'Mission success! Every role did the right thing.' : 'Mission failed. Not every role was right.'}</h3>
              <p>{myResult?.ok ? 'Your part was right.' : 'Your part needs another look.'} {s.result.success ? '' : `${s.captainName} can send the crew again.`}</p>
            </div>
            <ul className="cd-crew">
              {s.result.roles.map((r) => (
                <li key={r.roleId} className={`cd-member ${r.ok ? 'is-ok' : 'is-bad'}`}>
                  {r.ok ? <Check size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
                  <span><strong>{r.roleId === me.roleId ? 'You' : r.name}</strong> · {roleById(r.roleId).name}</span>
                </li>
              ))}
            </ul>
            {s.result.success && onBuild && <div className="cd-actions"><span /><button type="button" className="bb-btn bb-btn-primary cd-build-cta" onClick={() => { onClose(); onBuild([], { challengeId: s.missionId }); }}><Hammer size={16} aria-hidden="true" /> Build the {thing} in 3D</button></div>}
          </section>
        )}
      </main>
    </>
  );
}
