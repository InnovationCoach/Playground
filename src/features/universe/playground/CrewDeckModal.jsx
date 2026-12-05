import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Check, ChevronRight, Compass, Cpu, FlaskConical, Hammer, Lock, Palette, Radio, RotateCcw, Rocket, Send, UserPlus, Users, Wifi, Wrench, X, XCircle } from 'lucide-react';
import {
  AI_CREW, CREW_CREDITS, CREW_GALAXIES, CREW_ROLES, aiReports, assembleCrew, checkCrewTask, cleanCrewName,
  evaluateCrewMission, galaxyInfo, isGalaxyOpen, missionForGalaxy, recommendedTier, recordCrewResult, roleById, taskId
} from './crewMissions.js';
import { MATHS_BANDS, setMathsBand } from './mathsChallenges.js';
import { remoteCrewEntries, waitingOn } from './crewLink.js';
import { CrewMemberView } from './CrewMemberView.jsx';
import { TaskVisual } from './TaskVisual.jsx';
import { GALAXY_COLORS, GalaxyIcon } from './GalaxyIcon.jsx';
import { buildForMission } from './missionBuilds.js';
import { taskVisual } from './crewMissions.js';
import { ROLE_COLORS } from './missionStage3d.jsx';
import { StoryPlayer } from './story/StoryPlayer.jsx';
import { storyForMission } from './story/stories.js';
import { advanceStory, startStory, storyBack } from './story/storyModel.js';

const MissionStage = lazy(() => import('./missionStage3d.jsx').then((m) => ({ default: m.MissionStage })));
const PLANET_KIND = { 'crew-storm-shelter': 'ocean', 'crew-greenhouse-colony': 'ocean', 'crew-ice-rescue': 'ice', 'crew-storm-grid': 'ocean' };
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
import { useDialogFocus } from '../pilot/dialogFocus.js';
import './buildBay.css';
import './crewDeck.css';

const ROLE_ICON = { engineer: Wrench, scientist: FlaskConical, technologist: Cpu, designer: Palette, navigator: Compass, envoy: Users };
const STEPS = ['Galaxy', 'Role', 'Crew', 'Tasks', 'Crew check', 'Launch'];

function RoleIcon({ roleId, size = 16 }) {
  const Icon = ROLE_ICON[roleId] || Users;
  return <Icon size={size} aria-hidden="true" />;
}

function TaskInput({ task, id, value, onChange, disabled, visual }) {
  const pic = visual ? <TaskVisual visual={visual} task={task} value={value} onPick={onChange} disabled={disabled} /> : null;
  if (task.kind === 'choice') {
    return (<>{pic}
      <fieldset className="cd-choices" disabled={disabled}>
        <legend className="cd-sr">Choose one answer</legend>
        {task.options.map((opt, i) => (
          <label key={i} className={`cd-choice${String(value) === String(i) ? ' is-picked' : ''}`}>
            <input type="radio" name={id} value={i} checked={String(value) === String(i)} onChange={() => onChange(String(i))} />
            <span>{opt}</span>
          </label>
        ))}
      </fieldset></>
    );
  }
  return (<>{pic}
    <div className="cd-number">
      <label htmlFor={`cd-${id}`} className="cd-sr">Your answer</label>
      <input id={`cd-${id}`} className="cd-input" inputMode="decimal" autoComplete="off" value={value || ''} disabled={disabled}
        placeholder="Your answer" onChange={(e) => onChange(e.target.value)} />
      {task.unit && <span className="cd-unit">{task.unit}</span>}
    </div></>
  );
}

const showValue = (task, value) => (task.kind === 'choice' ? task.options[Number(value)] : `${value}${task.unit ? ` ${task.unit}` : ''}`);

/**
 * Crew Deck: a full-screen crew mission. Learners told us My Universe can feel like too much,
 * so it shows one step at a time with a progress strip.
 */
const LINK_TEXT = {
  online: 'Live crew link is on.',
  connecting: 'Connecting to your class…',
  offline: 'Can’t reach your class right now. Trying again…',
  unavailable: 'Live crews on separate devices aren’t switched on for your class yet.',
  off: 'Live crews on separate devices aren’t switched on here.'
};

function inviteLabel(inv, now) {
  if (inv.status === 'pending') return `Waiting for an answer · ${Math.max(0, Math.ceil((inv.expiresAt - now) / 1000))}s`;
  return { accepted: 'Joined', declined: 'Said no', expired: 'No answer', cancelled: 'Cancelled' }[inv.status] || inv.status;
}

export function CrewDeckModal({ state, onChange, onClose, peers = [], galaxyNames = {}, onBuild = null, notify, link = null, motion: motionProp }) {
  const motion = motionProp ?? !reducedMotion();
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  // Closing as captain ends the crew for everyone, so members are told.
  const close = () => { if (link?.mode === 'captain') link.leave(); onClose(); };
  const onDialogKey = useDialogFocus(dialogRef, close, closeRef);
  const linkOn = link?.status === 'online';
  const captain = link?.mode === 'captain' ? link.session : null;
  const [inviteRole, setInviteRole] = useState({}); // peerId -> roleId

  const [step, setStep] = useState(0);
  const [galaxyId, setGalaxyId] = useState(null);
  const [roleId, setRoleId] = useState(state.crewRole || null);
  const [classmates, setClassmates] = useState([]); // [{ name, roleId }]
  const [draftName, setDraftName] = useState('');
  const [draftRole, setDraftRole] = useState('');
  const [turn, setTurn] = useState(0);
  const [handoff, setHandoff] = useState(false);
  const [answers, setAnswers] = useState({});
  const [reviews, setReviews] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [reward, setReward] = useState(null);
  // Comic story: storyAt is the scene on screen (null = no story showing). storyResume is where
  // the story picks up after launch; the role tasks and scoring run unchanged in between.
  const [storyAt, setStoryAt] = useState(null);
  const [storyResume, setStoryResume] = useState(null);

  const mission = galaxyId ? missionForGalaxy(galaxyId) : null;
  const story = mission ? storyForMission(mission.id) : null;
  const info = galaxyId ? galaxyInfo(galaxyId) : null;
  const remote = useMemo(() => (captain ? remoteCrewEntries(captain) : []), [captain]);
  const crew = useMemo(() => (roleId ? assembleCrew(roleId, [...remote, ...classmates]) : []), [roleId, classmates, remote]);
  // Turns on this device: you and classmates here. Remote crewmates answer on their own devices.
  const allHumans = crew.filter((m) => m.kind === 'learner' || m.kind === 'classmate');
  const remoteWaiting = captain && captain.phase === 'tasks' ? waitingOn(captain) : [];
  const [waiting, setWaiting] = useState(false);
  const reports = useMemo(() => (mission ? aiReports(mission, crew, attempt) : {}), [mission, crew, attempt]);
  // The crew check covers each AI crewmate's task that has a known slip, so it stays short.
  const checkIds = mission ? crew.filter((m) => m.kind === 'ai').flatMap((m) => mission.tasks[m.roleId].map((t, i) => (t.slip ? taskId(m.roleId, i) : null)).filter(Boolean)) : [];
  const failedIds = new Set(result && !result.success ? result.roles.flatMap((r) => r.tasks.filter((t) => !t.ok).map((t) => t.id)) : []);
  const recTier = recommendedTier(state);
  // On a retry only crewmates with something to fix take a turn.
  const humans = result && !result.success
    ? allHumans.filter((h) => mission.tasks[h.roleId].some((_, i) => failedIds.has(taskId(h.roleId, i))))
    : allHumans;

  // What each station on the 3D stage shows.
  const roleStatus = useMemo(() => {
    const out = {};
    if (!mission) return out;
    for (const m of crew) {
      const ids = mission.tasks[m.roleId].map((_, i) => taskId(m.roleId, i));
      let st = 'idle';
      if (result && !result.success && step === 5) st = result.roles.find((r) => r.roleId === m.roleId)?.ok ? 'done' : 'fail';
      else if (step <= 2) st = m.kind === 'learner' ? 'active' : m.kind === 'ai' ? 'idle' : 'active';
      else if (m.kind === 'ai') st = step >= 4 ? (ids.filter((id) => checkIds.includes(id)).every((id) => reviews[id]) ? 'done' : 'active') : 'idle';
      else if (m.kind === 'remote') st = captain?.members.find((x) => x.userId === m.userId)?.done ? 'done' : 'active';
      else {
        const finished = ids.every((id) => checkCrewTask(mission.tasks[m.roleId][Number(id.split('-').pop()) - 1], answers[id]).answered);
        const isCurrent = step === 3 && !waiting && humans[turn]?.roleId === m.roleId;
        st = isCurrent ? 'active' : finished && (step > 3 || humans.findIndex((h) => h.roleId === m.roleId) < turn || waiting) ? 'done' : 'idle';
      }
      out[m.roleId] = st;
    }
    return out;
  }, [mission, crew, step, result, reviews, checkIds, answers, captain, waiting, humans, turn]);

  const startMission = (gid) => { setGalaxyId(gid); setAnswers({}); setReviews({}); setResult(null); setReward(null); setAttempt(0); setStoryAt(null); setStoryResume(null); setStep(1); };
  const addClassmate = (e) => {
    e?.preventDefault();
    const name = cleanCrewName(draftName);
    if (!name || !draftRole) return;
    setClassmates((list) => [...list.filter((m) => m.roleId !== draftRole), { name, roleId: draftRole }]);
    setDraftName(''); setDraftRole('');
  };
  const pendingRoles = new Set(captain ? Object.values(captain.invites).filter((i) => i.status === 'pending').map((i) => i.roleId) : []);
  const freeRoles = CREW_ROLES.filter((r) => r.id !== roleId && !classmates.some((m) => m.roleId === r.id) && !remote.some((m) => m.roleId === r.id) && !pendingRoles.has(r.id));
  const goCheck = () => setStep(checkIds.length ? 4 : 5);
  // After the turns on this device, wait for crewmates on other devices, then go on.
  const afterLocalTurns = () => { if (remoteWaiting.length) setWaiting(true); else goCheck(); };
  useEffect(() => { if (waiting && remoteWaiting.length === 0) { setWaiting(false); goCheck(); } }, [waiting, remoteWaiting.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const enterCrewStep = () => {
    if (linkOn && !captain) link.openCrew({ missionId: mission.id, galaxyId, roleId });
    else if (captain) link.setCaptainRole(roleId);
    setStep(2);
  };
  const beginMission = () => {
    if (captain) link.startTasks([]);
    setTurn(0); setHandoff(false); setStep(3);
    if (story) { setStoryAt(startStory(story)); setStoryResume(null); }
  };
  const storyAdvance = (input) => {
    const r = advanceStory(story, storyAt, { ...input, result });
    if (r.pause === 'roles') { setStoryResume(r.at); setStoryAt(null); return; }
    if (r.end) { setStoryAt(null); return; }
    setStoryAt(r.at);
  };
  const skipStory = () => { setStoryAt(null); setStoryResume(null); };

  const current = humans[turn];
  const currentTasks = current && mission ? mission.tasks[current.roleId].map((t, i) => ({ task: t, id: taskId(current.roleId, i) })) : [];
  // On a retry only the tasks that went wrong are open again.
  const editable = (id) => !result || failedIds.has(id);
  const turnReady = currentTasks.every(({ task, id }) => !editable(id) || checkCrewTask(task, answers[id]).answered);
  const nextTurn = () => {
    if (turn + 1 < humans.length) { setTurn(turn + 1); setHandoff(true); }
    else afterLocalTurns();
  };

  const launch = () => {
    const remoteAnswers = Object.assign({}, ...Object.values(link?.memberAnswers || {}));
    const res = evaluateCrewMission(mission, crew, { ...remoteAnswers, ...answers }, reviews, reports);
    if (captain) link.finish({ ...res, roles: res.roles.map((r) => (r.kind === 'learner' ? { ...r, name: link.me?.name || 'Captain' } : r)) });
    const out = recordCrewResult(state, mission.id, res, roleId);
    onChange(out.state);
    setResult(res);
    setReward(out.firstWin ? out.credits : null);
    if (out.firstWin) notify?.(`Mission success! +${out.credits} Cr and a Crew Beacon for your base.`);
    setStep(5);
    if (story && storyResume) setStoryAt(storyResume);
  };
  const retry = () => {
    // Keep right answers, clear wrong ones, and fly again with a fresh AI crew check.
    setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => !failedIds.has(id))));
    setReviews({});
    setAttempt((n) => n + 1);
    setTurn(0);
    if (captain) link.startTasks([...failedIds]);
    const remoteToFix = remote.some((m) => mission.tasks[m.roleId].some((_, i) => failedIds.has(taskId(m.roleId, i))));
    if (humans.length) { setHandoff(humans.length > 1 || humans[0].kind !== 'learner'); setStep(3); }
    else if (remoteToFix) { setStep(3); setWaiting(true); }
    else setStep(4);
  };

  // Retry keeps `result` until the next launch so only failed tasks reopen; clear it on a new mission.
  const resetToGalaxies = () => { if (captain) link.leave(); setStep(0); setGalaxyId(null); setResult(null); setReward(null); setWaiting(false); setStoryAt(null); setStoryResume(null); };

  if (link?.mode === 'member') {
    return (
      <div className="bb-overlay cd-overlay" role="dialog" aria-modal="true" aria-labelledby="cd-title" ref={dialogRef} onKeyDown={onDialogKey}>
        <CrewMemberView link={link} state={state} onChange={onChange} notify={notify} galaxyNames={galaxyNames} onBuild={onBuild} motion={motion}
          onClose={() => { link.leave(); onClose(); }} closeRef={closeRef} />
      </div>
    );
  }

  return (
    <div className="bb-overlay cd-overlay" role="dialog" aria-modal="true" aria-labelledby="cd-title" ref={dialogRef} onKeyDown={onDialogKey}>
      <header className="bb-head">
        <div>
          <span className="bb-eyebrow"><Rocket size={14} aria-hidden="true" /> Crew Deck{mission ? ` · ${galaxyNames[galaxyId] || galaxyId} · ${info.rank}` : ''}</span>
          <h2 id="cd-title">{mission ? `${mission.title} on ${mission.planet}` : 'Choose your galaxy'}</h2>
        </div>
        <div className="bb-head-actions">
          <button type="button" className="bb-btn bb-icon" ref={closeRef} onClick={close} aria-label="Close Crew Deck"><X size={16} aria-hidden="true" /></button>
        </div>
      </header>

      <ol className="cd-steps" aria-label="Mission steps">
        {STEPS.map((label, i) => <li key={label} className={i === step ? 'is-current' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>{i < step ? <Check size={12} aria-hidden="true" /> : <span>{i + 1}</span>} {label}</li>)}
      </ol>

      {mission && !storyAt && (
        <Suspense fallback={<div className="cd-stage cd-stage-loading" aria-hidden="true" />}>
          <MissionStage missionId={mission.id} kind={PLANET_KIND[mission.id]} roleStatus={roleStatus} outcome={result ? (result.success ? 'success' : 'fail') : null} motion={motion}
            label={`${mission.title}: ${Object.values(roleStatus).filter((x) => x === 'done').length} of 6 roles finished`} />
        </Suspense>
      )}

      <main className="cd-body">
        {storyAt && story && (
          <StoryPlayer story={story} at={storyAt} crew={crew} motion={motion} onAdvance={storyAdvance} onBack={() => setStoryAt(storyBack(storyAt))}
            onSkip={skipStory} won={state.crewMissions?.[mission.id]?.status === 'success'} />
        )}
        {!storyAt && <>
        {step === 0 && (
          <section aria-labelledby="cd-g">
            <div className="cd-gx-intro">
              <h3 id="cd-g" className="cd-h">Four galaxies, four ranks. Start with your grade.</h3>
              <p className="cd-gx-progress">{CREW_GALAXIES.filter((g) => state.crewMissions?.[g.missionId]?.status === 'success').length} of {CREW_GALAXIES.length} galaxies won</p>
            </div>
            {!state.mathsBand && (
              <p className="cd-note">
                <label>Your grade: <select className="cd-input cd-select" value="" onChange={(e) => onChange(setMathsBand(state, e.target.value))}>
                  <option value="" disabled>Choose…</option>
                  {MATHS_BANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select></label>
              </p>
            )}
            <ul className="cd-galaxies">
              {CREW_GALAXIES.map((g) => {
                const m = missionForGalaxy(g.galaxyId);
                const open = isGalaxyOpen(state, g.galaxyId);
                const rec = state.crewMissions?.[g.missionId];
                const col = GALAXY_COLORS[g.galaxyId];
                return (
                  <li key={g.galaxyId}>
                    <button type="button" className={`cd-galaxy tier-${g.tier}${open ? '' : ' is-locked'}${g.tier === recTier ? ' is-yours' : ''}`} disabled={!open} onClick={() => startMission(g.galaxyId)}
                      style={col ? { '--g': col.main, '--g-light': col.light, '--g-deep': col.deep } : undefined}>
                      <span className="cd-gx-art">
                        <GalaxyIcon galaxyId={g.galaxyId} size={88} spin={motion && open} />
                        {!open && <span className="cd-gx-lock"><Lock size={16} aria-hidden="true" /></span>}
                      </span>
                      <span className="cd-rank">Rank {g.tier} · {g.rank}{g.tier === recTier && <span className="cd-badge">Your level</span>}{rec?.status === 'success' && <span className="cd-badge is-won">{rec.built ? 'Won · Built' : 'Won'}</span>}</span>
                      <strong className="cd-gx-name">{galaxyNames[g.galaxyId] || g.galaxyId}</strong>
                      <span className="cd-gx-mission">{m.title} <span className="cd-gx-planet">on {m.planet}</span></span>
                      <span className="cd-gx-meta">
                        <span className="cd-pill">{g.grades}</span>
                        <span className="cd-pill is-credit">{CREW_CREDITS[g.tier]} Cr first win</span>
                      </span>
                      <span className="cd-gx-cta">{open
                        ? <>{rec?.status === 'success' ? 'Play again' : 'Start mission'} <ChevronRight size={16} aria-hidden="true" /></>
                        : <><Lock size={13} aria-hidden="true" /> Win the rank {g.tier - 1} mission to open</>}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {step === 1 && mission && (
          <section aria-labelledby="cd-r">
            <p className="cd-brief">{mission.brief}</p>
            <h3 id="cd-r" className="cd-h">Choose your role. You get that role’s tasks.</h3>
            <ul className="cd-roles">
              {CREW_ROLES.map((r) => (
                <li key={r.id}>
                  <button type="button" style={{ '--role': ROLE_COLORS[r.id] }} className={`cd-role${roleId === r.id ? ' is-picked' : ''}`} aria-pressed={roleId === r.id} disabled={remote.some((m) => m.roleId === r.id)} onClick={() => { setRoleId(r.id); setClassmates((l) => l.filter((m) => m.roleId !== r.id)); }}>
                    <span className="cd-role-name"><RoleIcon roleId={r.id} /> {r.name}</span>
                    <span className="cd-tags">{r.subjects.map((s) => <span key={s} className="cd-tag">{s}</span>)}</span>
                    <span className="cd-muted">{r.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="cd-actions">
              <button type="button" className="bb-btn" onClick={resetToGalaxies}>Back</button>
              <button type="button" className="bb-btn bb-btn-primary" disabled={!roleId} onClick={enterCrewStep}>Next: your crew <ChevronRight size={14} aria-hidden="true" /></button>
            </div>
          </section>
        )}

        {step === 2 && mission && (
          <section aria-labelledby="cd-c">
            <h3 id="cd-c" className="cd-h">Your crew. Every role must do its job or the mission fails.</h3>
            <ul className="cd-crew">
              {crew.map((m) => (
                <li key={m.roleId} className={`cd-member is-${m.kind}`}>
                  <RoleIcon roleId={m.roleId} size={18} />
                  <span><strong>{m.kind === 'learner' ? 'You' : m.name}</strong> · {roleById(m.roleId).name}</span>
                  <span className="cd-kind">{m.kind === 'ai' ? <><Bot size={13} aria-hidden="true" /> {AI_CREW[m.roleId].title}</> : m.kind === 'remote' ? <><Wifi size={13} aria-hidden="true" /> On their device</> : m.kind === 'classmate' ? 'Classmate here' : 'You'}</span>
                  {m.kind === 'classmate' && <button type="button" className="bb-btn cd-small" onClick={() => setClassmates((l) => l.filter((c) => c.roleId !== m.roleId))} aria-label={`Remove ${m.name}`}>Remove</button>}
                </li>
              ))}
            </ul>

            <section className="cd-card cd-live" aria-labelledby="cd-live-h">
              <h4 id="cd-live-h"><Radio size={15} aria-hidden="true" /> Online now in your class</h4>
              <p className={`cd-muted cd-link is-${link?.status || 'off'}`} role="status">{LINK_TEXT[link?.status || 'off']}</p>
              {linkOn && captain && (
                link.peers.length === 0
                  ? <p className="cd-muted">Nobody else is online right now. Invite someone later, or let the AI crew fill the roles.</p>
                  : <ul className="cd-peerlist">
                    {link.peers.map((p) => {
                      const inv = Object.values(captain.invites).filter((i) => i.toId === p.id).sort((a, b) => b.expiresAt - a.expiresAt)[0];
                      const member = remote.find((m) => m.userId === p.id);
                      const busy = p.status === 'busy' && !member;
                      return (
                        <li key={p.id} className="cd-peer">
                          <span className="cd-dot" aria-hidden="true" />
                          <strong>{p.name}</strong>
                          {member ? <span className="cd-kind"><Check size={13} aria-hidden="true" /> {roleById(member.roleId).name}</span>
                            : inv?.status === 'pending' ? <><span className="cd-kind">{roleById(inv.roleId).name} · {inviteLabel(inv, link.now)}</span><button type="button" className="bb-btn cd-small" onClick={() => link.cancelInvite(inv.inviteId)}>Cancel</button></>
                              : busy ? <span className="cd-kind">In another crew</span>
                                : <>
                                  {inv && <span className="cd-kind">{inviteLabel(inv, link.now)}</span>}
                                  <label className="cd-sr" htmlFor={`cd-inv-${p.id}`}>Role for {p.name}</label>
                                  <select id={`cd-inv-${p.id}`} className="cd-input cd-select cd-small" value={inviteRole[p.id] || ''} onChange={(e) => setInviteRole((r) => ({ ...r, [p.id]: e.target.value }))}>
                                    <option value="">Role…</option>
                                    {freeRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                                  </select>
                                  <button type="button" className="bb-btn bb-btn-primary cd-small" disabled={!inviteRole[p.id] || !freeRoles.some((r) => r.id === inviteRole[p.id])}
                                    onClick={() => { if (link.invite(p, inviteRole[p.id])) setInviteRole((r) => ({ ...r, [p.id]: '' })); }}>
                                    <Send size={13} aria-hidden="true" /> Invite
                                  </button>
                                </>}
                        </li>
                      );
                    })}
                  </ul>
              )}
              {link?.notice && <p className="cd-note" role="status">{link.notice}</p>}
            </section>

            <form className="cd-card" onSubmit={addClassmate}>
              <h4><UserPlus size={15} aria-hidden="true" /> Add a classmate on this device</h4>
              <p className="cd-muted">You take turns: each classmate answers their own role’s tasks. Use first names only.</p>
              {peers.length > 0 && (
                <p className="cd-peers">{peers.slice(0, 8).map((p) => {
                  const nm = cleanCrewName(p.stewardName);
                  return nm ? <button key={p.peerId || p.uid || nm} type="button" className="cd-chip" onClick={() => setDraftName(nm)}>{nm}</button> : null;
                })}</p>
              )}
              <div className="cd-row">
                <label className="cd-sr" htmlFor="cd-name">Classmate’s first name</label>
                <input id="cd-name" className="cd-input" placeholder="First name" value={draftName} maxLength={20} onChange={(e) => setDraftName(e.target.value)} />
                <label className="cd-sr" htmlFor="cd-role">Their role</label>
                <select id="cd-role" className="cd-input cd-select" value={draftRole} onChange={(e) => setDraftRole(e.target.value)}>
                  <option value="">Role…</option>
                  {freeRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <button type="submit" className="bb-btn" disabled={!cleanCrewName(draftName) || !draftRole}>Add</button>
              </div>
              <p className="cd-muted">Any role nobody takes is filled by the AI crew.</p>
            </form>
            <div className="cd-actions">
              <button type="button" className="bb-btn" onClick={() => setStep(1)}>Back</button>
              <button type="button" className="bb-btn bb-btn-primary" disabled={pendingRoles.size > 0} title={pendingRoles.size ? 'Wait for answers to your invites, or cancel them' : undefined} onClick={beginMission}>Start the mission <ChevronRight size={14} aria-hidden="true" /></button>
            </div>
          </section>
        )}

        {step === 3 && mission && waiting && (
          <section className="cd-handoff" aria-labelledby="cd-wait">
            <Wifi size={40} aria-hidden="true" />
            <h3 id="cd-wait" className="cd-h">Waiting for your crew on their devices</h3>
            <ul className="cd-crew">
              {(captain?.members || []).filter((m) => !m.captain).map((m) => (
                <li key={m.userId} className={`cd-member ${m.done ? 'is-ok' : ''}`}>
                  {m.done ? <Check size={16} aria-hidden="true" /> : <span className="cd-dot is-busy" aria-hidden="true" />}
                  <span><strong>{m.name}</strong> · {roleById(m.roleId).name}</span>
                  <span className="cd-kind">{m.done ? 'Answers in' : 'Working…'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {step === 3 && mission && !waiting && current && (
          handoff ? (
            <section className="cd-handoff" aria-labelledby="cd-hand">
              <RoleIcon roleId={current.roleId} size={40} />
              <h3 id="cd-hand" className="cd-h">Pass the device to {current.kind === 'learner' ? 'yourself' : current.name}</h3>
              <p>{roleById(current.roleId).name} · {roleById(current.roleId).subjects.join(' and ')}</p>
              <button type="button" className="bb-btn bb-btn-primary" onClick={() => setHandoff(false)}>I’m {current.kind === 'learner' ? 'ready' : current.name}. Show my tasks</button>
            </section>
          ) : (
            <section aria-labelledby="cd-t">
              <h3 id="cd-t" className="cd-h"><RoleIcon roleId={current.roleId} size={18} /> {current.kind === 'learner' ? 'Your' : `${current.name}’s`} tasks · {roleById(current.roleId).name}</h3>
              {result && !result.success && <p className="cd-note">Fix the tasks that went wrong. Your right answers are kept.</p>}
              <ol className="cd-tasks">
                {currentTasks.map(({ task, id }) => (
                  <li key={id} className={`cd-card cd-task${!editable(id) ? ' is-locked' : ''}`}>
                    <span className="cd-tag">{task.subject}</span>
                    <p className="cd-prompt">{task.prompt}</p>
                    {editable(id)
                      ? <TaskInput task={task} id={id} value={answers[id]} visual={taskVisual(mission.id, id)} onChange={(v) => setAnswers((a) => ({ ...a, [id]: v }))} />
                      : <p className="cd-ok"><Check size={14} aria-hidden="true" /> Done: {showValue(task, answers[id])}</p>}
                    {editable(id) && attempt >= 2 && <details className="cd-help"><summary>Show the worked answer</summary><p>{task.explain}</p></details>}
                  </li>
                ))}
              </ol>
              <div className="cd-actions">
                <span className="cd-muted">Turn {turn + 1} of {humans.length}</span>
                <button type="button" className="bb-btn bb-btn-primary" disabled={!turnReady} onClick={nextTurn}>
                  {turn + 1 < humans.length ? 'Done. Next crewmate' : remoteWaiting.length ? 'Done. Wait for the crew' : checkIds.length ? 'Done. Check the AI crew' : 'Done. Go to launch'} <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </section>
          )
        )}

        {step === 4 && mission && (
          <section aria-labelledby="cd-k">
            <h3 id="cd-k" className="cd-h">Crew check: read each AI crewmate’s working. Approve it or flag a mistake.</h3>
            {(galaxyInfo(mission.galaxyId)?.tier || 1) >= 2 && <p className="cd-note">At this rank, AI crewmates can make mistakes. If you approve a wrong answer, the mission fails.</p>}
            <ol className="cd-tasks">
              {checkIds.map((id) => {
                const [rid, n] = [id.slice(0, id.lastIndexOf('-')), Number(id.slice(id.lastIndexOf('-') + 1)) - 1];
                const task = mission.tasks[rid][n];
                const rep = reports[id];
                return (
                  <li key={id} className="cd-card cd-task">
                    <span className="cd-ai-name"><Bot size={14} aria-hidden="true" /> {AI_CREW[rid].name} · {roleById(rid).name}</span>
                    <p className="cd-prompt">{task.prompt}</p>
                    <p className="cd-report"><strong>Answer: {showValue(task, rep.value)}</strong><br /><span>Working: {rep.working}</span></p>
                    <div className="cd-review" role="group" aria-label={`Review ${AI_CREW[rid].name}’s answer`}>
                      <button type="button" className={`bb-btn${reviews[id] === 'ok' ? ' is-on' : ''}`} aria-pressed={reviews[id] === 'ok'} onClick={() => setReviews((r) => ({ ...r, [id]: 'ok' }))}><Check size={14} aria-hidden="true" /> Looks right</button>
                      <button type="button" className={`bb-btn${reviews[id] === 'flag' ? ' is-flag' : ''}`} aria-pressed={reviews[id] === 'flag'} onClick={() => setReviews((r) => ({ ...r, [id]: 'flag' }))}><XCircle size={14} aria-hidden="true" /> Flag a mistake</button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="cd-actions">
              {humans.length > 0 ? <button type="button" className="bb-btn" onClick={() => { setTurn(humans.length - 1); setHandoff(false); setStep(3); }}>Back</button> : <span />}
              <button type="button" className="bb-btn bb-btn-primary" disabled={checkIds.some((id) => !reviews[id])} onClick={launch}><Rocket size={14} aria-hidden="true" /> Launch the mission</button>
            </div>
          </section>
        )}

        {step === 5 && mission && !result && (
          <section className="cd-handoff">
            <h3 className="cd-h">Everyone has done their part.</h3>
            <button type="button" className="bb-btn bb-btn-primary" onClick={launch}><Rocket size={14} aria-hidden="true" /> Launch the mission</button>
          </section>
        )}

        {step === 5 && mission && result && (
          <section aria-labelledby="cd-res" aria-live="polite">
            <div className={`cd-result ${result.success ? 'is-win' : 'is-fail'}`}>
              <h3 id="cd-res">{result.success ? 'Mission success! Every role did the right thing.' : 'Mission failed. Not every role was right.'}</h3>
              <p>{result.success
                ? `${reward ? `+${reward} Cr. ` : ''}Now build the ${buildForMission(mission.id)?.thing || 'mission'} in 3D with your new mission kit.`
                : 'A mission only works when the whole crew gets it right. Find the red roles, fix them and fly again.'}</p>
            </div>
            <ul className="cd-crew">
              {result.roles.map((r) => (
                <li key={r.roleId} className={`cd-member ${r.ok ? 'is-ok' : 'is-bad'}`}>
                  {r.ok ? <Check size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
                  <span><strong>{r.kind === 'learner' ? 'You' : r.name}</strong> · {roleById(r.roleId).name}</span>
                  <span className="cd-kind">
                    {r.tasks.some((t) => t.missedSlip) ? 'Approved a wrong answer'
                      : r.tasks.some((t) => t.caught) ? 'Mistake caught and fixed'
                        : r.ok ? 'Right' : `${r.tasks.filter((t) => !t.ok).length} task${r.tasks.filter((t) => !t.ok).length === 1 ? '' : 's'} to fix`}
                  </span>
                </li>
              ))}
            </ul>
            {result.roles.some((r) => r.tasks.some((t) => t.wrongFlag)) && <p className="cd-note">You flagged an answer that was right. The AI checked again and kept it. Good habit, but read the working carefully.</p>}
            {result.success && (
              <details className="cd-card cd-help" open>
                <summary>How each role solved it</summary>
                <ul className="cd-explain">
                  {crew.flatMap((m) => mission.tasks[m.roleId].map((t, i) => <li key={taskId(m.roleId, i)}><strong>{roleById(m.roleId).name}:</strong> {t.explain}</li>))}
                </ul>
              </details>
            )}
            <div className="cd-actions">
              {result.success
                ? <>
                  <button type="button" className="bb-btn" onClick={resetToGalaxies}>Choose another galaxy</button>
                  {onBuild && <button type="button" className="bb-btn bb-btn-primary cd-build-cta" onClick={() => onBuild([], { challengeId: mission.id })}><Hammer size={16} aria-hidden="true" /> {state.crewMissions?.[mission.id]?.built ? `Open your ${buildForMission(mission.id)?.thing}` : `Build the ${buildForMission(mission.id)?.thing} in 3D`}</button>}
                </>
                : <>
                  <button type="button" className="bb-btn" onClick={resetToGalaxies}>Leave</button>
                  <button type="button" className="bb-btn bb-btn-primary" onClick={retry}><RotateCcw size={14} aria-hidden="true" /> Fix and fly again</button>
                </>}
            </div>
          </section>
        )}
        </>}
      </main>
    </div>
  );
}
