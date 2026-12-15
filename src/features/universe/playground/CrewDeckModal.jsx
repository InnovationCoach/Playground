import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Bot, Check, ChevronRight, Compass, Cpu, FlaskConical, Hammer, HeartPulse, Lightbulb, Lock, Palette, Radio, RotateCcw, Rocket, Send, UserPlus, Users, Wifi, Wrench, X, XCircle, Zap } from 'lucide-react';
import {
  AI_CREW, CREW_CREDITS, CREW_GALAXIES, CREW_ROLES, aiReports, assembleCrew, checkCrewTask, cleanCrewName,
  WRONG_FLAG_TEXT, crewTaskHints, evaluateCrewMission, galaxyInfo, missionForGalaxy, recordCrewResult, roleById, taskId
} from './crewMissions.js';
import {
  CHARACTERS, GALAXY_COMPLETE_CREDITS, SUIT_COLORS, characterById, characterByRole, coreSteps, currentGalaxy, galaxiesWon, galaxyProgress, galaxyRewards,
  compactGalaxy, getCharacter, hasLanded, isGalaxyCompacted, isGalaxyUnlocked, journeyCrew, saveStoryPrelude, setActiveGalaxy, setCharacter, setJourneyCrew, storyPrelude
} from './journey.js';
import { readinessFor } from './readiness.js';
import { ReadinessChallenge } from './ReadinessChallenge.jsx';
import { ComfortButton, ReadAloudButton } from './ComfortKit.jsx';
import { NasaTelemetryStrip } from '../explore/NasaTelemetryStrip.jsx';
import { JourneyCharacter } from './JourneyCharacter.jsx';
import { remoteCrewEntries, waitingOn } from './crewLink.js';
import { CrewMemberView } from './CrewMemberView.jsx';
import { TaskVisual } from './TaskVisual.jsx';
import { GALAXY_COLORS, GalaxyIcon } from './GalaxyIcon.jsx';
import { BUILD_CREDITS, buildForMission } from './missionBuilds.js';
import { taskVisual } from './crewMissions.js';
import { ROLE_COLORS } from './missionStage3d.jsx';
import { StoryPlayer } from './story/StoryPlayer.jsx';
import { storyForMission } from './story/stories.js';
import { advanceStory, startStory, storyBack } from './story/storyModel.js';

const MissionStage = lazy(() => import('./missionStage3d.jsx').then((m) => ({ default: m.MissionStage })));
const PLANET_KIND = { 'crew-storm-shelter': 'ocean', 'crew-greenhouse-colony': 'ocean', 'crew-ice-rescue': 'ice', 'crew-storm-grid': 'ocean' };
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
import { academyLock } from './missionAcademy.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import './buildBay.css';
import './crewDeck.css';

const ROLE_ICON = { engineer: Wrench, scientist: FlaskConical, medic: HeartPulse, technologist: Cpu, designer: Palette, navigator: Compass, envoy: Users };
const STEPS = ['Galaxy', 'Role', 'Crew', 'Tasks', 'Crew check', 'Launch'];
// Before landing: pick a character and a crew, then land. The crew mission itself comes after the lab and storm.
// 'Story' only where the galaxy has a comic story.
const prepSteps = (hasStory) => (hasStory ? ['Galaxy', 'Character', 'Role', 'Crew', 'Story', 'Land'] : ['Galaxy', 'Character', 'Role', 'Crew', 'Land']);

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
/** After this long waiting on crewmates' devices, the captain can hand their roles to the AI crew. */
export const SWITCH_TO_AI_MS = 45000;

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

/**
 * Also the landing page of My Universe. journey (optional):
 *   onLand(galaxyId)      – crew picked: close and fly to the galaxy's planet
 *   onContinue(galaxyId)  – already landed and the next step is on the planet (lab or storm)
 *   onView(galaxyId)      – a locked galaxy: fly there to look, nothing to play
 *   onAcademy(galaxyId)   – the crew mission is next but its Mission Academy lessons are not done
 *   start: { galaxyId }   – open straight at the crew mission for this galaxy (from the planet task card)
 */
export function CrewDeckModal({ state, onChange, onClose, peers = [], galaxyNames = {}, astronomyFor = null, onBuild = null, notify, link = null, motion: motionProp, journey = null }) {
  const motion = motionProp ?? !reducedMotion();
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  // Closing as captain ends the crew for everyone, so members are told. With classmates
  // connected (or an invite out) the captain confirms first.
  const [confirmLeave, setConfirmLeave] = useState(false);
  const linkedOthers = link?.mode === 'captain' && link.session
    ? [...link.session.members.filter((m) => !m.captain).map((m) => m.name), ...Object.values(link.session.invites || {}).filter((i) => i.status === 'pending').map((i) => i.toName)]
    : [];
  const leaveNow = () => { setConfirmLeave(false); if (link?.mode === 'captain') link.leave(); onClose(); };
  const close = () => { if (linkedOthers.length && !confirmLeave) { setConfirmLeave(true); return; } leaveNow(); };
  const onDialogKey = useDialogFocus(dialogRef, close, closeRef);
  const gxName = (id) => galaxyNames[id] || String(id || '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const linkOn = link?.status === 'online';
  const captain = link?.mode === 'captain' ? link.session : null;
  const [inviteRole, setInviteRole] = useState({}); // peerId -> roleId

  const startPrep = Boolean(journey?.start?.galaxyId && journey?.start?.mode === 'prep');
  const startCrew = journey?.start?.galaxyId ? journeyCrew(state, journey.start.galaxyId) : null;
  const [step, setStep] = useState(journey?.start?.galaxyId && !startPrep ? 2 : 0);
  const [galaxyId, setGalaxyId] = useState(journey?.start?.galaxyId || null);
  const [roleId, setRoleId] = useState(startCrew?.roleId || state.crewRole || null);
  const [classmates, setClassmates] = useState(startCrew?.classmates || []); // [{ name, roleId }]
  // 'prep' = character and crew before landing; 'mission' = the crew mission on the planet.
  const [phase, setPhase] = useState(journey?.start?.galaxyId && !startPrep ? 'mission' : 'prep');
  const [charOpen, setCharOpen] = useState(startPrep);
  const character = getCharacter(state);
  const [charDraft, setCharDraft] = useState(() => ({ id: character?.id || CHARACTERS[0].id, suit: character?.suit || null }));
  const [draftName, setDraftName] = useState('');
  const [draftRole, setDraftRole] = useState('');
  const [turn, setTurn] = useState(0);
  const [handoff, setHandoff] = useState(false);
  const [answers, setAnswers] = useState({});
  const [reviews, setReviews] = useState({});
  const [fixes, setFixes] = useState({}); // corrected values for flagged AI answers
  const [lastWrong, setLastWrong] = useState({}); // my wrong answers from the last flight (for nudges)
  const [hintsOpen, setHintsOpen] = useState({}); // task id -> hints shown
  const [testOut, setTestOut] = useState(null); // galaxy id of an open Readiness Challenge
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [reward, setReward] = useState(null);
  // Comic story: storyAt is the scene on screen (null = no story showing). storyResume is where
  // the story picks up after launch; the role tasks and scoring run unchanged in between.
  const [storyAt, setStoryAt] = useState(null);
  const [storyResume, setStoryResume] = useState(null);
  // Before landing: the opening of the story, read up to where the roles start work. null = not read yet.
  const [prelude, setPrelude] = useState(null);

  const mission = galaxyId ? missionForGalaxy(galaxyId) : null;
  const story = mission ? storyForMission(mission.id) : null;
  const info = galaxyId ? galaxyInfo(galaxyId) : null;
  const remote = useMemo(() => (captain ? remoteCrewEntries(captain) : []), [captain]);
  const crew = useMemo(() => (roleId ? assembleCrew(roleId, [...remote, ...classmates]) : []), [roleId, classmates, remote]);
  // Turns on this device: you and classmates here. Remote crewmates answer on their own devices.
  const allHumans = crew.filter((m) => m.kind === 'learner' || m.kind === 'classmate');
  const remoteWaiting = captain && captain.phase === 'tasks' ? waitingOn(captain) : [];
  const [waiting, setWaiting] = useState(false);
  const [waitingSince, setWaitingSince] = useState(null);
  useEffect(() => { setWaitingSince(waiting ? Date.now() : null); }, [waiting]);
  const nowMs = link?.now || Date.now();
  const canSwitchToAi = waiting && waitingSince !== null && nowMs - waitingSince >= SWITCH_TO_AI_MS;
  const switchToAi = () => { link?.dropMembers?.(remoteWaiting.map((m) => m.userId)); };
  const reports = useMemo(() => (mission ? aiReports(mission, crew, attempt) : {}), [mission, crew, attempt]);
  // The crew check covers each AI crewmate's task that has a known slip, so it stays short.
  const checkIds = mission ? crew.filter((m) => m.kind === 'ai').flatMap((m) => mission.tasks[m.roleId].map((t, i) => (t.slip ? taskId(m.roleId, i) : null)).filter(Boolean)) : [];
  const failedIds = new Set(result && !result.success ? result.roles.flatMap((r) => r.tasks.filter((t) => !t.ok).map((t) => t.id)) : []);
  const hereGalaxy = currentGalaxy(state);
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
  /** A galaxy card: locked ones are view-only; open ones go to the next step of the journey. */
  const pickGalaxy = (gid) => {
    if (!journey) { startMission(gid); return; }
    if (!isGalaxyUnlocked(state, gid)) { journey.onView?.(gid); return; }
    const progress = galaxyProgress(state, gid);
    const saved = journeyCrew(state, gid);
    const ready = hasLanded(state, gid) && saved?.roleId && character;
    if (!ready) {
      setGalaxyId(gid); setPhase('prep'); setCharOpen(true); setPrelude(null); setStoryAt(null);
      if (saved?.roleId) { setRoleId(saved.roleId); setClassmates(saved.classmates); }
      else if (character?.role) setRoleId(character.role);
      return;
    }
    if (progress.next && progress.next.id !== 'crew') { onChange(setActiveGalaxy(state, gid)); journey.onContinue?.(gid); return; }
    if (journey.onAcademy && academyLock(state, gid, 'crew').length) { onChange(setActiveGalaxy(state, gid)); journey.onAcademy(gid); return; }
    // Crew mission next, or everything done (play again): your saved crew, then the tasks.
    setPhase('mission'); setRoleId(saved.roleId); setClassmates(saved.classmates);
    startMission(gid); setStep(2);
  };
  // On the crew step the live crew must be open, however we got here: Next from the role step,
  // a galaxy already landed on, Play again, or the planet task card. Without it nobody can be invited.
  useEffect(() => {
    if (step === 2 && linkOn && !captain && link.mode !== 'member' && mission && roleId) link.openCrew({ missionId: mission.id, galaxyId, roleId });
  }, [step, linkOn, captain, mission?.id, roleId]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveCharacter = () => {
    onChange(setCharacter(state, charDraft.id, charDraft.suit));
    // The explorer's own role is ready as the default; the learner can keep it or switch.
    const explorerRole = characterById(charDraft.id)?.role;
    if (explorerRole && !journeyCrew(state, galaxyId)?.roleId) { setRoleId(explorerRole); setClassmates((l) => l.filter((m) => m.roleId !== explorerRole)); }
    setCharOpen(false); setStep(1);
  };
  /** Crew picked before landing: save it, mark this galaxy as the one being played, and land. The live crew stays connected. */
  const land = () => {
    let next = setActiveGalaxy(setJourneyCrew(state, galaxyId, roleId, classmates), galaxyId);
    if (prelude) next = saveStoryPrelude(next, galaxyId, prelude.at, prelude.skipped);
    onChange(next);
    journey?.onLand?.(galaxyId);
  };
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
    if (!story) return;
    // The opening was read before landing: go straight to the tasks, and pick the story up after launch.
    const read = journey ? storyPrelude(state, galaxyId) : null;
    if (read?.sceneId && story.scenes[read.sceneId]) { setStoryAt(null); setStoryResume({ ...startStory(story), sceneId: read.sceneId, segment: read.segment || 0, decisions: read.decisions || {} }); return; }
    if (read?.skipped) { setStoryAt(null); setStoryResume(null); return; }
    setStoryAt(startStory(story)); setStoryResume(null);
  };
  const prep = Boolean(journey) && phase === 'prep';
  const readingPrelude = prep && Boolean(storyAt);
  const storyAdvance = (input) => {
    const r = advanceStory(story, storyAt, { ...input, result });
    if (r.pause === 'roles') {
      if (readingPrelude) { setPrelude({ at: r.at }); setStoryAt(null); return; }
      setStoryResume(r.at); setStoryAt(null); return;
    }
    if (r.end) { if (readingPrelude) setPrelude({ at: null, skipped: true }); setStoryAt(null); return; }
    setStoryAt(r.at);
  };
  const skipStory = () => { if (readingPrelude) setPrelude({ at: null, skipped: true }); setStoryAt(null); setStoryResume(null); };
  const startPrelude = () => { setStoryAt(startStory(story)); };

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
    const res = evaluateCrewMission(mission, crew, { ...remoteAnswers, ...answers }, reviews, reports, fixes);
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
    // Keep right answers, clear wrong ones, and fly again with a fresh AI crew check. Reviews of AI
    // answers that were right and stay right in the next check are kept; the rest are asked again.
    setLastWrong(Object.fromEntries(Object.entries(answers).filter(([id]) => failedIds.has(id))));
    setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => !failedIds.has(id))));
    const next = aiReports(mission, crew, attempt + 1);
    const keep = (id) => !failedIds.has(id) && !reports[id]?.slipped && !next[id]?.slipped;
    setReviews((r) => Object.fromEntries(Object.entries(r).filter(([id]) => keep(id))));
    setFixes({});
    setHintsOpen({});
    setAttempt((n) => n + 1);
    setTurn(0);
    if (captain) link.startTasks([...failedIds]);
    const remoteToFix = remote.some((m) => mission.tasks[m.roleId].some((_, i) => failedIds.has(taskId(m.roleId, i))));
    if (humans.length) { setHandoff(humans.length > 1 || humans[0].kind !== 'learner'); setStep(3); }
    else if (remoteToFix) { setStep(3); setWaiting(true); }
    else setStep(4);
  };

  // Retry keeps `result` until the next launch so only failed tasks reopen; clear it on a new mission.
  const resetToGalaxies = () => { if (captain) link.leave(); setStep(0); setGalaxyId(null); setResult(null); setReward(null); setWaiting(false); setStoryAt(null); setStoryResume(null); setCharOpen(false); setPhase('prep'); };
  const stripSteps = prep ? prepSteps(Boolean(story)) : STEPS;
  // Prep strip: Galaxy 0 · Character 1 · Role 2 · Crew 3 · (Story 4) · Land last. The crew step stays on "Crew"
  // until the story is read; with no story it stays on "Crew" until the learner lands.
  const stripAt = prep
    ? (step === 0 && !charOpen ? 0 : charOpen ? 1 : step === 1 ? 2 : story && storyAt ? 4 : story && prelude ? 5 : 3)
    : step;
  // What comes after landing on this galaxy's planet (the storm step only where the planet has one).
  const afterLanding = galaxyId && coreSteps(galaxyId).includes('storm') ? 'land, set up the field lab, then face the storm' : 'land and set up the field lab';
  // Each new step or crewmate turn starts at the top of the page.
  const bodyRef = useRef(null);
  useEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0; }, [step, turn, handoff, charOpen, Boolean(storyAt), phase, confirmLeave]);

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
          <span className="bb-eyebrow"><Rocket size={14} aria-hidden="true" /> Crew Deck{mission ? ` · ${gxName(galaxyId)} · ${info.rank}` : ''}</span>
          <h2 id="cd-title">{charOpen ? 'Choose your explorer' : mission ? `${mission.title} on ${mission.planet}` : journey ? 'My Universe' : 'Choose your galaxy'}</h2>
        </div>
        <div className="bb-head-actions">
          <ComfortButton />
          <button type="button" className="bb-btn bb-icon" ref={closeRef} onClick={close} aria-label="Close Crew Deck"><X size={16} aria-hidden="true" /></button>
        </div>
      </header>

      <ol className="cd-steps" aria-label="Mission steps">
        {stripSteps.map((label, i) => <li key={label} className={i === stripAt ? 'is-current' : i < stripAt ? 'is-done' : ''} aria-current={i === stripAt ? 'step' : undefined}>{i < stripAt ? <Check size={12} aria-hidden="true" /> : <span>{i + 1}</span>} {label}</li>)}
      </ol>

      {mission && !storyAt && !charOpen && (
        <Suspense fallback={<div className="cd-stage cd-stage-loading" aria-hidden="true" />}>
          <MissionStage missionId={mission.id} kind={PLANET_KIND[mission.id]} roleStatus={roleStatus} outcome={result ? (result.success ? 'success' : 'fail') : null} motion={motion}
            label={`${mission.title}: ${Object.values(roleStatus).filter((x) => x === 'done').length} of ${CREW_ROLES.length} roles finished`} />
        </Suspense>
      )}

      <main className="cd-body" ref={bodyRef}>
        {confirmLeave && (
          <section className="cd-card cd-confirm" role="alertdialog" aria-labelledby="cd-leave-h" aria-describedby="cd-leave-p">
            <h3 id="cd-leave-h" className="cd-h">Leave your crew?</h3>
            <p id="cd-leave-p">{linkedOthers.join(', ')} {linkedOthers.length === 1 ? 'is' : 'are'} linked to your crew. Closing ends the crew for everyone.</p>
            <div className="cd-actions">
              <button type="button" className="bb-btn bb-btn-primary" onClick={() => setConfirmLeave(false)}>Stay with my crew</button>
              <button type="button" className="bb-btn" onClick={leaveNow}>Leave and end the crew</button>
            </div>
          </section>
        )}
        {storyAt && story && (
          <StoryPlayer story={story} at={storyAt} crew={crew} motion={motion} onAdvance={storyAdvance} onBack={() => setStoryAt(storyBack(storyAt))}
            onSkip={skipStory} won={state.crewMissions?.[mission.id]?.status === 'success'}
            rolesLabel={readingPrelude ? `Ready to land on ${mission.planet}` : null} />
        )}
        {!storyAt && <>
        {step === 0 && !charOpen && (
          <section aria-labelledby="cd-g">
            <div className="cd-gx-intro">
              <h3 id="cd-g" className="cd-h">{journey ? 'Start in Lyra Spiral. Finish every step to open the next galaxy.' : 'Four galaxies, four ranks.'}</h3>
              <p className="cd-gx-progress">{galaxiesWon(state)} of {CREW_GALAXIES.length} galaxies done</p>
            </div>
            {journey && character && (
              <p className="cd-note jy-me"><JourneyCharacter character={character} size={40} /> <span>Exploring as <strong>{character.name}</strong></span>
                <button type="button" className="bb-btn cd-small" onClick={() => { setGalaxyId(null); setCharOpen(true); }}>Change</button></p>
            )}
            <ul className="cd-galaxies">
              {CREW_GALAXIES.map((g) => {
                const m = missionForGalaxy(g.galaxyId);
                const open = isGalaxyUnlocked(state, g.galaxyId);
                const progress = galaxyProgress(state, g.galaxyId);
                const col = GALAXY_COLORS[g.galaxyId];
                const below = CREW_GALAXIES.find((x) => x.tier === g.tier - 1);
                const cta = !open
                  ? <><Lock size={13} aria-hidden="true" /> View only · finish {(below ? gxName(below.galaxyId) : 'the galaxy before')} to open</>
                  : progress.complete ? <>Play again <ChevronRight size={16} aria-hidden="true" /></>
                    : progress.doneCount === 0 && !hasLanded(state, g.galaxyId) ? <>Start mission <ChevronRight size={16} aria-hidden="true" /></>
                      : <>Next: {progress.next.short} <ChevronRight size={16} aria-hidden="true" /></>;
                return (
                  <li key={g.galaxyId}>
                    <button type="button" className={`cd-galaxy tier-${g.tier}${open ? '' : ' is-locked'}${g.galaxyId === hereGalaxy ? ' is-yours' : ''}`}
                      disabled={!open && !journey?.onView} onClick={() => pickGalaxy(g.galaxyId)}
                      aria-label={`${gxName(g.galaxyId)}, rank ${g.tier}. ${open ? `${progress.doneCount} of ${progress.total} steps done` : 'Locked, view only'}`}
                      style={col ? { '--g': col.main, '--g-light': col.light, '--g-deep': col.deep } : undefined}>
                      <span className="cd-gx-art">
                        <GalaxyIcon galaxyId={g.galaxyId} size={88} spin={motion && open} />
                        {!open && <span className="cd-gx-lock"><Lock size={16} aria-hidden="true" /></span>}
                      </span>
                      <span className="cd-rank">Rank {g.tier} · {g.rank}{g.galaxyId === hereGalaxy && open && !progress.complete && <span className="cd-badge">You are here</span>}{progress.complete && <span className="cd-badge is-won">Done</span>}{isGalaxyCompacted(state, g.galaxyId) && <span className="cd-badge is-fast"><Zap size={11} aria-hidden="true" /> Fast-Track Explorer</span>}</span>
                      <strong className="cd-gx-name">{gxName(g.galaxyId)}</strong>
                      <span className="cd-gx-mission">{m.title} <span className="cd-gx-planet">on {m.planet}</span></span>
                      {journey && (
                        <span className="jy-steps" aria-hidden="true">
                          {progress.steps.filter((st) => st.kind === 'core').map((st, i) => <span key={st.id} className={`jy-step${st.done ? ' is-done' : st.open && open ? ' is-next' : ''}`}>{st.done ? <Check size={11} /> : i + 1} {st.short}</span>)}
                          {(() => {
                            const pms = progress.steps.filter((st) => st.kind === 'planet');
                            if (!pms.length) return null;
                            const done = pms.filter((st) => st.done).length;
                            const next = pms.some((st) => st.open && !st.done) && open;
                            return <span className={`jy-step${done === pms.length ? ' is-done' : next ? ' is-next' : ''}`}>{done === pms.length ? <Check size={11} /> : null} Planet missions {done}/{pms.length}</span>;
                          })()}
                        </span>
                      )}
                      <span className="cd-gx-meta">
                        <span className="cd-pill">{g.grades}</span>
                        {journey
                          ? galaxyRewards(state, g.galaxyId, CREW_CREDITS[g.tier], BUILD_CREDITS).map((rw) => (
                            <span key={rw.id} className={`cd-pill is-credit${rw.earned ? ' is-earned' : ''}`} title={rw.label}>
                              {rw.earned ? `${rw.label}: earned ✓` : rw.id === 'galaxy' ? `+${GALAXY_COMPLETE_CREDITS} Cr finish` : `+${rw.credits} Cr ${rw.id === 'crew' ? 'crew win' : 'build'}`}
                            </span>
                          ))
                          : <span className={`cd-pill is-credit${state.crewMissions?.[g.missionId]?.status === 'success' ? ' is-earned' : ''}`}>{state.crewMissions?.[g.missionId]?.status === 'success' ? 'First win: earned ✓' : `${CREW_CREDITS[g.tier]} Cr first win`}</span>}
                      </span>
                      <span className="cd-gx-cta">{cta}</span>
                    </button>
                    {!open && journey && readinessFor(g.galaxyId) && (
                      <button type="button" className="bb-btn cd-testout" onClick={() => setTestOut(g.galaxyId)}>
                        <Zap size={14} aria-hidden="true" /> Test out (3 challenges)
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {charOpen && (() => {
          const pickedBase = characterById(charDraft.id) || CHARACTERS[0];
          const pickedChar = { ...pickedBase, suit: charDraft.suit || pickedBase.suit };
          return (
            <section aria-labelledby="cd-char">
              <h3 id="cd-char" className="cd-h">Pick the Storm Comic explorer you play as. Your crew sees them on the mission.</h3>
              <div className="jy-char-pick">
                <div className="jy-char-big" style={{ '--aura': pickedChar.suit }}>
                  <JourneyCharacter character={pickedChar} size={184} variant="card" interactive={motion} />
                  <div className="jy-char-hero-meta">
                    <strong className="jy-char-hero-name">{pickedChar.name}</strong>
                    {pickedChar.roleTitle && <span className="jy-char-hero-role">{pickedChar.roleTitle}</span>}
                    {pickedChar.tagline && <p className="jy-char-hero-tag">{pickedChar.tagline}</p>}
                  </div>
                </div>
                <div>
                  <ul className="jy-chars" aria-label="Explorers">
                    {CHARACTERS.map((c) => (
                      <li key={c.id}>
                        <button type="button" style={{ '--aura': c.suit }} className={`jy-char${pickedBase.id === c.id ? ' is-picked' : ''}`} aria-pressed={pickedBase.id === c.id} onClick={() => setCharDraft({ id: c.id, suit: null })}>
                          <JourneyCharacter character={{ ...c, suit: pickedBase.id === c.id && charDraft.suit ? charDraft.suit : c.suit }} size={84} variant="card" title={c.name} />
                          <span>{c.name}</span>
                          <span className="jy-char-sub">{c.roleTitle}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <fieldset className="jy-suits">
                    <legend>Aura &amp; badge colour</legend>
                    {SUIT_COLORS.map((col) => (
                      <button key={col} type="button" className={`jy-suit${pickedChar.suit === col ? ' is-picked' : ''}`} style={{ background: col }}
                        aria-label={`Suit colour ${col}`} aria-pressed={pickedChar.suit === col} onClick={() => setCharDraft((d) => ({ ...d, suit: col }))} />
                    ))}
                  </fieldset>
                </div>
              </div>
              <div className="cd-actions">
                <button type="button" className="bb-btn" onClick={() => { setCharOpen(false); if (!galaxyId) return; resetToGalaxies(); }}>Back</button>
                <button type="button" className="bb-btn bb-btn-primary" onClick={() => { if (galaxyId) saveCharacter(); else { onChange(setCharacter(state, charDraft.id, charDraft.suit)); setCharOpen(false); } }}>
                  {galaxyId ? <>Next: your role <ChevronRight size={14} aria-hidden="true" /></> : 'Save'}
                </button>
              </div>
            </section>
          );
        })()}

        {step === 1 && mission && !charOpen && (
          <section aria-labelledby="cd-r">
            <p className="cd-brief">{mission.brief} <ReadAloudButton text={mission.brief} label="Read the brief" /></p>
            <NasaTelemetryStrip astronomy={astronomyFor?.(galaxyId) || null} compact />
            <h3 id="cd-r" className="cd-h">Choose your role. You get that role’s tasks.</h3>
            {character?.role && roleId === character.role && <p className="cd-muted">{roleById(roleId).name} is picked to match {character.name}. Keep it or switch to any role.</p>}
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
              <button type="button" className="bb-btn" onClick={() => (prep ? setCharOpen(true) : resetToGalaxies())}>Back</button>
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
                  {m.kind === 'learner' && character
                    ? <JourneyCharacter character={character} size={34} />
                    : m.kind === 'ai' && characterByRole(m.roleId)
                      ? <JourneyCharacter character={characterByRole(m.roleId)} size={34} title={m.name} />
                      : <RoleIcon roleId={m.roleId} size={18} />}
                  <span><strong>{m.kind === 'learner' ? (character ? `You (${character.name})` : 'You') : m.name}</strong> · {roleById(m.roleId).name}</span>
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
            {prep && prelude && <p className="cd-note jy-ready" role="status"><BookOpen size={14} aria-hidden="true" /> {prelude.skipped ? 'Story skipped.' : 'Story read.'} Next: {afterLanding}. The story goes on after your crew mission.</p>}
            {prep && !story && <p className="cd-muted">Next: {afterLanding}.</p>}
            {prep && story && !prelude && <p className="cd-muted">Next you read how the mission begins. Then you land.</p>}
            <div className="cd-actions">
              <button type="button" className="bb-btn" onClick={() => setStep(1)}>Back</button>
              {prep && story && !prelude
                ? <button type="button" className="bb-btn bb-btn-primary" disabled={pendingRoles.size > 0} title={pendingRoles.size ? 'Wait for answers to your invites, or cancel them' : undefined} onClick={startPrelude}><BookOpen size={14} aria-hidden="true" /> Next: the story</button>
                : prep
                ? <button type="button" className="bb-btn bb-btn-primary" disabled={pendingRoles.size > 0} title={pendingRoles.size ? 'Wait for answers to your invites, or cancel them' : undefined} onClick={land}><Rocket size={14} aria-hidden="true" /> Land on {mission.planet}</button>
                : <button type="button" className="bb-btn bb-btn-primary" disabled={pendingRoles.size > 0} title={pendingRoles.size ? 'Wait for answers to your invites, or cancel them' : undefined} onClick={beginMission}>Start the mission <ChevronRight size={14} aria-hidden="true" /></button>}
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
            {canSwitchToAi
              ? <div className="cd-actions"><p className="cd-muted">A device may have dropped out. The AI crew can take over the missing roles.</p>
                <button type="button" className="bb-btn bb-btn-primary" onClick={switchToAi}><Bot size={14} aria-hidden="true" /> Switch to AI</button></div>
              : <p className="cd-muted">If a crewmate’s device drops out, you can hand their role to the AI crew after 45 seconds.</p>}
          </section>
        )}

        {step === 3 && mission && !waiting && current && (
          handoff ? (
            <section className="cd-handoff" aria-labelledby="cd-hand">
              <RoleIcon roleId={current.roleId} size={40} />
              <h3 id="cd-hand" className="cd-h">{current.kind === 'learner' ? (humans.length > 1 ? 'Your turn' : 'Your turn again') : `Pass the device to ${current.name}`}</h3>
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
                    <ReadAloudButton text={task.kind === 'choice' ? `${task.prompt} ${task.options.map((o, k) => `Option ${k + 1}: ${o}.`).join(' ')}` : task.prompt} />
                    {editable(id)
                      ? <TaskInput task={task} id={id} value={answers[id]} visual={taskVisual(mission.id, id)} onChange={(v) => setAnswers((a) => ({ ...a, [id]: v }))} />
                      : <p className="cd-ok"><Check size={14} aria-hidden="true" /> Done: {showValue(task, answers[id])}</p>}
                    {editable(id) && <TaskHelp task={task} hints={crewTaskHints(mission.id, id)} shown={hintsOpen[id] || 0}
                      onMore={() => setHintsOpen((h) => ({ ...h, [id]: (h[id] || 0) + 1 }))} lastWrong={lastWrong[id]} />}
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
                    {reviews[id] === 'flag' && (
                      <div className="cd-fix">
                        <label htmlFor={`cd-fix-${id}`}>Find what went wrong. What should the answer be?</label>
                        <div className="cd-number">
                          <input id={`cd-fix-${id}`} className="cd-input" inputMode="decimal" autoComplete="off" placeholder="Corrected answer" value={fixes[id] || ''}
                            onChange={(e) => setFixes((f) => ({ ...f, [id]: e.target.value }))} />
                          {task.unit && <span className="cd-unit">{task.unit}</span>}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="cd-actions">
              {humans.length > 0 ? <button type="button" className="bb-btn" onClick={() => { setTurn(humans.length - 1); setHandoff(false); setStep(3); }}>Back</button> : <span />}
              <button type="button" className="bb-btn bb-btn-primary" disabled={checkIds.some((id) => !reviews[id] || (reviews[id] === 'flag' && !String(fixes[id] || '').trim()))} onClick={launch}><Rocket size={14} aria-hidden="true" /> Launch the mission</button>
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
                      : r.tasks.some((t) => t.wrongFlag) ? 'Flagged a right answer'
                        : r.tasks.some((t) => t.badFix) ? 'Mistake caught, but the fix was not right'
                      : r.tasks.some((t) => t.caught) ? 'Mistake caught and fixed'
                        : r.ok ? 'Right' : `${r.tasks.filter((t) => !t.ok).length} task${r.tasks.filter((t) => !t.ok).length === 1 ? '' : 's'} to fix`}
                  </span>
                </li>
              ))}
            </ul>
            {result.roles.some((r) => r.tasks.some((t) => t.wrongFlag)) && <p className="cd-note">{WRONG_FLAG_TEXT}</p>}
            {result.roles.some((r) => r.tasks.some((t) => t.badFix)) && <p className="cd-note">You spotted the AI’s mistake, but your corrected answer was not right yet. Work it through again on the next flight.</p>}
            {result.success && (
              <details className="cd-card cd-help" open>
                <summary>How each role solved it</summary>
                <ul className="cd-explain">
                  {/* Only what this crew worked on here: the tasks answered on this device and the AI answers the crew reviewed. */}
                  {crew.flatMap((m) => mission.tasks[m.roleId].map((t, i) => {
                    const id = taskId(m.roleId, i);
                    const shown = m.kind === 'learner' || m.kind === 'classmate' || (m.kind === 'ai' && checkIds.includes(id));
                    return shown ? <li key={id}><strong>{m.kind === 'learner' ? 'You' : m.name} · {roleById(m.roleId).name}:</strong> {t.explain}</li> : null;
                  }))}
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
      {testOut && (
        <ReadinessChallenge galaxyId={testOut} galaxyName={gxName(testOut)} grades={galaxyInfo(testOut)?.grades}
          onPass={(gid) => { onChange(compactGalaxy(state, gid)); notify?.(`${gxName(gid)} is open. Fast-Track Explorer!`); }}
          onClose={() => setTestOut(null)} />
      )}
    </div>
  );
}

/** Progressive hints for a crew task, and a targeted nudge about last flight's wrong answer. */
function TaskHelp({ task, hints, shown, onMore, lastWrong }) {
  const res = lastWrong != null && lastWrong !== '' ? checkCrewTask(task, lastWrong) : null;
  const nudge = res && !res.correct ? (res.nudge || null) : null;
  return (
    <div className="cd-hints">
      {res && !res.correct && (
        <p className="cd-nudge" role="status"><Lightbulb size={14} aria-hidden="true" /> Last flight you answered {showValue(task, lastWrong)}. {nudge || 'That was not right. Try a hint below.'}</p>
      )}
      {hints.slice(0, shown).map((h, i) => <p key={i} className="cd-hint"><Lightbulb size={14} aria-hidden="true" /> <span><strong>Hint {i + 1}.</strong> {h}</span></p>)}
      {shown < hints.length && <button type="button" className="bb-btn cd-small" onClick={onMore}><Lightbulb size={13} aria-hidden="true" /> {shown === 0 ? 'Show a hint' : 'Next hint'}</button>}
    </div>
  );
}
