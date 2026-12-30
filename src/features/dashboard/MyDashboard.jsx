import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { INTERESTS } from '../pbl/content/pblModel.js';
import { readiness } from '../pbl/engine/pblProject.js';
import { hrefFor } from '../../app/routes.js';
import { JoinClassPanel } from '../enrolment/JoinClassPanel.jsx';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { todayItems, checkedToday, toggleToday } from '../goals/goalPlan.js';
import { NotesWidget } from './NotesWidget.jsx';
import { FocusWidget } from '../focus/FocusWidget.jsx';
import { useFocus } from '../focus/focusStore.js';
import { remainingMs, fmt } from '../focus/focusModel.js';
import { dockStats } from './learningGuidance.js';
import { PersonalSpace, WorkspaceTools } from './PersonalSpace.jsx';
import { FONTS, DISPLAY_FONTS, BACKGROUNDS, THEMES } from './workspaceModel.js';
const FONT_LABELS = { brand: 'WeLearn (brand)', system: 'System', rounded: 'Rounded', serif: 'Serif' };
import { SparkUniverse } from './SparkUniverse.jsx';
import { DIAL_FINISHES } from './instrumentModel.js';
import { SLIDES, moveSlide } from './slideModel.js';
import { DashboardDeck } from './DashboardDeck.jsx';
import { DailyLearningSlide, ProgressLearningSlide } from './LearningHub.jsx';
import { useLearningCourses } from './useLearningCourses.js';
import { useSchoolResource } from '../school/useSchoolWorkspace.js';
import { providerStatus } from '../edmentum/providerState.js';
import { useEdmentumDashboard } from '../edmentum/useEdmentumDashboard.js';
import { StudentEdmentumCards } from '../edmentum/EdmentumDashboardCards.jsx';
import { FindQuestSlide } from './FindQuestSlide.jsx';
import { ACCENTS, COVERS, MAX_INTERESTS, MAX_TAGLINE, loadSignals, academicProgress, badgeStatus, goalSummary, skillOfTheWeek, dayKey, streakDays } from './dashboardModel.js';
import { buildDashboardAssistantContext } from './dashboardAssistantContext.js';
import { db, collection, getDocs, query, orderBy, limit } from '../../firebase.js';
import { newerProject, settleSubmissions } from './useNextAction.js';
import { useDashboardPrefs, useCloudProject, saveMood, deviceStorage, logVisit } from './dashboardStore.js';
import { buildAchievements } from './achievements.js';
import { useUniverseProgress } from './Wins.jsx';
import { apiRequest } from '../../services/api/apiClient.js';
import { CheckinWidget, PickedWidget, BadgesWidget, ReadinessWidget, SkillWidget } from './DashboardWidgets.jsx';
import { getActiveCreativeLaunch, clearCreativeLaunch, saveCreativeArtifact } from '../pbl/creativeBridge.js';
import '../admin/admin.css';
import '../pbl/pbl.css';
import '../enrolment/joinPanel.css';
import './myDashboard.css';
import './dashboardStudio.css';
import './instrumentStudio.css';
import './sparkBrand.css';
import './dashboardScenes.css';

const SECTION_SLIDE = { universe: 'universe', learning: 'daily', portfolio: 'creative', creative: 'creative' };

export function MyDashboard(props) { return <StudentDashboard key={props.uid || 'signed-out'} {...props} />; }

function StudentDashboard({ uid, orgId = null, profile, classIds = [], onJoined, onOpenActivity, isPrimary = false, initialSlide = null }) {
  const { prefs, update, syncState } = useDashboardPrefs(uid);
  const { plan, update: updatePlan, syncState: goalSync, loaded: goalsLoaded } = useGoalPlan(uid);
  const cloudProject = useCloudProject(uid);
  const [signals, setSignals] = useState(() => loadSignals(uid, deviceStorage()));
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(() => (initialSlide && SECTION_SLIDE[initialSlide]) || 'daily');
  useEffect(() => {
    if (initialSlide && SECTION_SLIDE[initialSlide]) {
      setActiveSlide(SECTION_SLIDE[initialSlide]);
    }
  }, [initialSlide]);
  const data = useLearningCourses(uid, classIds, profile?.activeProgramId);
  // School course connection state from the school service only (O0); never assumed connected.
  const learningContext = useSchoolResource(uid ? '/api/learning-context' : null);
  const edmentumStatus = providerStatus(learningContext.data?.providerStatus?.edmentum, learningContext);
  const edmentumDashboard = useEdmentumDashboard('student', {}, { enabled: Boolean(uid) });
  const [coachFeedback, setCoachFeedback] = useState([]);
  useEffect(() => {
    let active = true;
    if (!uid) {
      setCoachFeedback([]);
      return undefined;
    }
    (async () => {
      try {
        const fbQuery = query(collection(db, 'users', uid, 'feedback'), orderBy('timestamp', 'desc'), limit(5));
        const notifQuery = query(collection(db, 'users', uid, 'notifications'), orderBy('timestamp', 'desc'), limit(5));
        const [fbSnap, notifSnap] = await Promise.all([
          getDocs(fbQuery).catch(() => null),
          getDocs(notifQuery).catch(() => null)
        ]);
        if (!active) return;
        const items = [];
        fbSnap?.forEach((d) => items.push({ id: d.id, ...d.data() }));
        notifSnap?.forEach((d) => {
          const data = d.data();
          if (data?.type === 'coach_message' && data?.message) {
            items.push({ id: d.id, ...data, type: 'coach_message', feedbackText: data.message, coachName: data.from || 'Coach' });
          }
        });
        items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setCoachFeedback(items.slice(0, 5));
      } catch {
        if (active) setCoachFeedback([]);
      }
    })();
    return () => { active = false; };
  }, [uid]);
  useEffect(() => {
    const visits = logVisit(uid, dayKey(new Date()));
    setSignals((state) => ({ ...state, visits }));
  }, [uid]);
  // Work the coach has looked at. Shared by the wins and the learning map.
  const [received, setHistory] = useState(null);
  const history = received?.uid === uid ? received : null;
  const [settled, setSettled] = useState(null);
  const submissions = !uid ? [] : settled?.uid === uid ? settled.items : null;
  useEffect(() => {
    if (!uid) return undefined;
    let active = true;
    const work = (async () => apiRequest('GET', '/api/submissions/mine'))();
    const stopWaiting = settleSubmissions(work, (items) => setSettled({ uid, items }));
    Promise.allSettled([
      work,
      apiRequest('GET', '/api/universe/missions/submissions/mine')
    ]).then(([work, missions]) => {
      if (!active) return;
      const items = work.value?.items || [];
      setHistory({ uid, items, error: work.status === 'rejected',
        verified: items.filter((s) => s.status === 'approved').flatMap((s) => s.verifiedCompetencies || []),
        reviewed: (missions.value?.submissions || []).filter((s) => s.reviewedAt).length });
    });
    return () => { active = false; stopWaiting(); };
  }, [uid]);
  const universe = useUniverseProgress(uid, activeSlide === 'universe');
  const project = newerProject(signals.project, cloudProject);
  const model = useMemo(() => {
    const ready = readiness(project), goals = goalSummary(plan);
    return {
      goals, academic: academicProgress(signals),
      badges: badgeStatus({ started: signals.started, goals, project, streak: streakDays(signals.visits, signals.today) }),
      pbl: { evidence: project.evidence.length }, checks: ready.checks,
      today: todayItems(plan, signals.today), ticked: checkedToday(plan, signals.today), skill: skillOfTheWeek()
    };
  }, [signals, project, plan]);
  const wins = useMemo(() => buildAchievements({
    universe, plan, courses: data.courses, project, reviewed: history?.reviewed, verified: new Set(history?.verified).size
  }), [universe, plan, data.courses, project, history]);
  const focusState = useFocus();
  const focusText = focusState.timer.phase !== 'idle' ? fmt(remainingMs(focusState.timer, focusState.now)) : null;
  const stats = dockStats({ focus: focusText, playing: focusState.playing });
  const firstName = profile?.displayName?.split(' ')[0] || '';
  useEffect(() => {
    window.__CURRENT_ACTIVITY_CONTEXT__ = buildDashboardAssistantContext({
      activeSlide,
      studentName: firstName,
      profile,
      prefs,
      data,
      project,
      plan,
      model,
      signals,
      edmentum: edmentumDashboard?.data,
      edmentumStatus,
      learningContext: learningContext?.data,
      coachFeedback,
      goalsLoaded,
      focusText,
      submissions,
      classIds
    });
    return () => {
      if (window.__CURRENT_ACTIVITY_CONTEXT__?.activity === 'student-dashboard') {
        delete window.__CURRENT_ACTIVITY_CONTEXT__;
      }
    };
  }, [activeSlide, firstName, profile, prefs, data, project, plan, model, signals, edmentumDashboard?.data, edmentumStatus, learningContext?.data, coachFeedback, goalsLoaded, focusText, submissions, classIds]);
  const cover = COVERS.find((c) => c.id === prefs.cover) || COVERS[0];
  const accent = (ACCENTS.find((a) => a.id === prefs.accent) || ACCENTS[0]).value;
  function openTarget(target) {
    if (target.type === 'goals') window.location.hash = hrefFor.goals();
    else if (target.type === 'activity') onOpenActivity?.(target.id);
    else window.location.hash = hrefFor.pbl(target.tab);
  }
  function onMood(id) {
    saveMood(uid, id, signals.today);
    setSignals((state) => ({ ...state, mood: id }));
  }
  function renderWidget(id) {
    switch (id) {
      case 'focus':
        return <FocusWidget focusOn={model.today.find((i) => !model.ticked.has(i.id))?.text} />;
      case 'skill':
        return <SkillWidget skill={model.skill} onOpenSkills={() => { window.location.hash = hrefFor.futureSkills(); }} />;
      case 'notes':
        return <NotesWidget uid={uid} />;
      case 'checkin':
        return (
          <CheckinWidget
            today={signals.today}
            mood={signals.mood}
            onMood={onMood}
            onOpenPortfolio={() => openTarget({ type: 'pbl', tab: 'portfolio' })}
          />
        );
      case 'picked':
        return (
          <PickedWidget
            interests={prefs.interests}
            onOpenActivity={(activityId) => openTarget({ type: 'activity', id: activityId })}
            onOpenPanel={() => setPanelOpen(true)}
          />
        );
      case 'badges':
        return <BadgesWidget badges={model.badges} />;
      case 'readiness':
        return <ReadinessWidget checks={model.checks} evidence={model.pbl.evidence} onOpenPortfolio={() => openTarget({ type: 'pbl', tab: 'portfolio' })} />;
      default:
        return null;
    }
  }

  function renderSlide(id) {
    if (id === 'daily') return <DailyLearningSlide uid={uid} submissions={submissions} classIds={classIds} learnerInterests={prefs.interests} data={data} model={model} plan={plan} project={project} firstName={profile?.displayName?.split(' ')[0]} goalsLoaded={goalsLoaded} goalSync={goalSync} edmentumStatus={edmentumStatus} edmentum={edmentumDashboard} wins={wins} universeUnavailable={universe?.unavailable} history={history}
      onToggle={(item) => updatePlan((state) => toggleToday(state, item, signals.today))} onOpenActivity={onOpenActivity}
      joinPanel={uid && classIds.length === 0 ? <JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} /> : null} />;
    if (id === 'find') return <FindQuestSlide uid={uid} data={data} plan={plan} interests={prefs.interests} started={signals.started} onOpenActivity={onOpenActivity} />;
    if (id === 'progress') return <ProgressLearningSlide data={data} project={project} plan={plan} goalsLoaded={goalsLoaded} goalSync={goalSync} edmentum={edmentumDashboard} wins={wins} universeUnavailable={universe?.unavailable}
      renderReadiness={() => <WorkspaceTools prefs={prefs} slide="progress" renderWidget={renderWidget} />}
      renderExtras={<StudentEdmentumCards edmentum={edmentumDashboard} />} />;
    if (id === 'creative') return <PersonalSpace prefs={prefs} update={update} renderWidget={renderWidget} />;
    return <SparkUniverse prefs={prefs} plan={plan} uid={uid} orgId={orgId} active={activeSlide === 'universe'} onPersonalise={() => setPanelOpen(true)} onOpenActivity={onOpenActivity} />;
  }
  const pblLaunch = activeSlide === 'universe' ? getActiveCreativeLaunch() : null;
  return <div className={`gh-app md-root sd-root${prefs.calm ? ' md-calm' : ''}`}
    data-theme={prefs.theme === 'inherit' ? undefined : prefs.theme} data-dial={prefs.dialFinish}
    style={{ '--md-accent': accent, '--sd-cover': cover.css, '--gh-font': FONTS[prefs.font], '--gh-font-display': DISPLAY_FONTS[prefs.font], fontFamily: FONTS[prefs.font], background: BACKGROUNDS[prefs.background] }}>
    {pblLaunch && (
      <div
        role="region"
        aria-label="Active PBL project bridge"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
          padding: '0.6rem 1rem',
          marginBottom: '0.65rem',
          borderRadius: '10px',
          background: 'linear-gradient(90deg, #003c69, #8250a0)',
          color: '#ffffff',
          fontSize: '0.86rem'
        }}
      >
        <span>
          <strong>PBL Project Quest:</strong> {pblLaunch.programTitle}
          {pblLaunch.phaseId ? ` · Stage: ${pblLaunch.phaseId}` : ''}
        </span>
        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="gh-btn gh-btn-sm"
            style={{ background: '#96d700', color: '#102000', fontWeight: 700, border: 'none' }}
            onClick={() => {
              if (getActiveCreativeLaunch()?.ownerUid !== pblLaunch.ownerUid || !saveCreativeArtifact({
                programId: pblLaunch.programId,
                phaseId: pblLaunch.phaseId,
                toolKind: 'universe',
                title: `My Universe & Maths Lab Mission (${pblLaunch.sessionTitle || pblLaunch.phaseId})`,
                summary: `Universe workspace opened for ${pblLaunch.programTitle}.`,
                link: '#/dashboard/universe'
              })) {
                window.alert('Could not save this work. Keep this tab open and check your account and browser storage.');
                return;
              }
              const dest = pblLaunch.returnHash || hrefFor.program(pblLaunch.programId, 'plan');
              clearCreativeLaunch();
              window.location.hash = dest;
            }}
          >
            Bookmark &amp; return to project
          </button>
          <button
            type="button"
            className="gh-btn gh-btn-sm"
            style={{ background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.5)' }}
            onClick={() => {
              const dest = pblLaunch.returnHash || hrefFor.program(pblLaunch.programId, 'plan');
              clearCreativeLaunch();
              window.location.hash = dest;
            }}
          >
            Back to Project
          </button>
        </div>
      </div>
    )}
    <DashboardDeck prefs={prefs} update={update} syncState={syncState} name={profile?.displayName?.split(' ')[0]} stats={stats}
      onPersonalise={() => setPanelOpen(true)} renderSlide={renderSlide} active={activeSlide} onActive={setActiveSlide} />
    {panelOpen && <CustomisePanel prefs={prefs} update={update} syncState={syncState} onClose={() => setPanelOpen(false)} />}
  </div>;
}

function CustomisePanel({ prefs, update, syncState, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.showModal();
    return () => previous?.focus?.();
  }, []);
  return <dialog ref={dialog} className="sd-personalise" data-theme={prefs.theme === 'inherit' ? undefined : prefs.theme} aria-labelledby="sd-settings-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="sd-dialog-content"><div className="sd-section-line"><h2 id="sd-settings-title">Make it your space</h2><button type="button" className="sd-button" aria-label="Close personalisation" onClick={onClose}><X size={20} /></button></div>
      <p className="sd-caption">Your changes save automatically. All five pages stay available.</p>
      <fieldset><legend>Pages</legend><ol className="sd-slide-arrangement">{prefs.slideOrder.map((id, index) => <li key={id}>
        <label><span>{SLIDES.find((slide) => slide.id === id).title}</span><input aria-label={`Rename ${SLIDES.find((slide) => slide.id === id).title}`} maxLength={40} value={prefs.slideTitles[id]} onChange={(event) => update((state) => ({ ...state, slideTitles: { ...state.slideTitles, [id]: event.target.value } }))} /></label>
        <div><button type="button" className="sd-button" disabled={index === 0} aria-label={`Move ${SLIDES.find((s) => s.id === id).title} earlier`} onClick={() => update((state) => moveSlide(state, id, -1))}><ArrowUp size={16} /></button><button type="button" className="sd-button" disabled={index === 4} aria-label={`Move ${SLIDES.find((s) => s.id === id).title} later`} onClick={() => update((state) => moveSlide(state, id, 1))}><ArrowDown size={16} /></button></div>
      </li>)}</ol></fieldset>
      <fieldset><legend>Appearance</legend><div className="sd-style-controls">
        <label>Font<select value={prefs.font} onChange={(event) => update((state) => ({ ...state, font: event.target.value }))}>{Object.keys(FONTS).map((font) => <option value={font} key={font}>{FONT_LABELS[font] || font}</option>)}</select></label>
        <label>Background<select value={prefs.background} onChange={(event) => update((state) => ({ ...state, background: event.target.value }))}>{Object.keys(BACKGROUNDS).map((background) => <option key={background}>{background}</option>)}</select></label>
        <label>Theme<select value={prefs.theme} onChange={(event) => update((state) => ({ ...state, theme: event.target.value, themeChosen: true }))}>{THEMES.map((theme) => <option value={theme.id} key={theme.id}>{theme.label}</option>)}</select></label>
        <label>Accent colour<select value={prefs.accent} onChange={(event) => update((state) => ({ ...state, accent: event.target.value }))}>{ACCENTS.map((colour) => <option value={colour.id} key={colour.id}>{colour.label}</option>)}</select></label>
        <label>Dial finish<select value={prefs.dialFinish} onChange={(event) => update((state) => ({ ...state, dialFinish: event.target.value }))}>{DIAL_FINISHES.map((finish) => <option value={finish.id} key={finish.id}>{finish.label}</option>)}</select></label>
        <label>Slide atmosphere<select value={prefs.cover} onChange={(event) => update((state) => ({ ...state, cover: event.target.value }))}>{COVERS.map((cover) => <option value={cover.id} key={cover.id}>{cover.label}</option>)}</select></label>
      </div><label className="sd-check"><input type="checkbox" checked={prefs.calm} onChange={(event) => update((state) => ({ ...state, calm: event.target.checked }))} /> Calm view · no needle movement, animations or decorative effects</label></fieldset>
      <fieldset><legend>Your words & interests</legend><label className="sd-tagline">Personal tagline<input maxLength={MAX_TAGLINE} value={prefs.tagline} onChange={(event) => update((state) => ({ ...state, tagline: event.target.value }))} /></label>
        <p className="sd-caption">Choose up to {MAX_INTERESTS} interests. We use them to suggest quests and fit missions to you.</p><div className="md-chips">{INTERESTS.map((interest) => <button type="button" key={interest} className="sd-button" aria-pressed={prefs.interests.includes(interest)} disabled={!prefs.interests.includes(interest) && prefs.interests.length >= MAX_INTERESTS} onClick={() => update((state) => ({ ...state, interests: state.interests.includes(interest) ? state.interests.filter((item) => item !== interest) : [...state.interests, interest] }))}>{interest}</button>)}</div>
      </fieldset>
      <p className="sd-caption">Arrange your tools and saved spaces in Creative Space.</p>
      <div className="sd-section-line"><span role="status" className="sd-caption">{syncState === 'saved' ? 'Appearance saved to your account' : syncState === 'local-only' ? 'Saved on this device · account sync unavailable' : syncState === 'saving' ? 'Saving…' : 'Changes save automatically'}</span><button className="sd-primary" type="button" onClick={onClose}>Done</button></div>
    </div>
  </dialog>;
}
