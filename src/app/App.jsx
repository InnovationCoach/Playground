import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthProvider.jsx';
import { useTheme } from './theme/ThemeProvider.jsx';
import { useHashRoute } from './useHashRoute.js';
import { parseRoute, hrefFor } from './routes.js';
import { askedFor, signInDestination, signedInAuthScreenRedirect } from './landing.js';
import { CONSOLE_ROLES } from './roles.js';
import { AdminConsole } from '../features/admin/AdminConsole.jsx';
import { SettingsPage } from '../features/settings/SettingsPage.jsx';
import { MyCourses } from '../features/courses/MyCourses.jsx';
import { HomeSearch } from '../features/home/HomeSearch.jsx';
import { GoalsPage } from '../features/goals/GoalsPage.jsx';
import { FutureSkillsPage } from '../features/futureSkills/FutureSkillsPage.jsx';
import { MyDashboard } from '../features/dashboard/MyDashboard.jsx';
import { SparkHome } from '../features/spark/SparkHome.jsx';
import { DailyGoalsNotice } from '../features/goals/DailyGoalsNotice.jsx';
import { ParentPortal } from '../features/parent/ParentPortal.jsx';
import { Worksheet, TeacherGuide, PrimaryResources } from '../features/primary/print/PrintSheets.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { RequestAccessModal } from '../features/auth/RequestAccessModal.jsx';
import { SparkLandingPage } from '../features/landing/SparkLandingPage.jsx';
import { Sidebar, readCollapsed, writeCollapsed } from '../features/shell/Sidebar.jsx';
import { Header } from '../features/shell/Header.jsx';
import { StudentDashboard } from '../features/student/StudentDashboard.jsx';
import { PortfolioEditor, PortfolioViewer } from '../features/personalization/Personalization.jsx';
import { JourneyPortfolio } from '../features/journey/JourneyPortfolio.jsx';
import { SchoolLearningPanel } from '../features/school/SchoolLearningPanel.jsx';
import { LiveCourseDiscovery } from '../features/courses/LiveCourseDiscovery.jsx';
import { CoachDashboardHost } from '../features/coach/CoachDashboardHost.jsx';
import { CoachPblStudio } from '../features/coach/studio/CoachPblStudio.jsx';
import { CanvaPage } from '../features/canva/CanvaPage.jsx';
import { StudentEdmentumCards } from '../features/edmentum/EdmentumDashboardCards.jsx';
import { EdmentumIntegrationConsole } from '../features/edmentum/EdmentumIntegrationConsole.jsx';
import { StudentOnboardingModal } from '../components/Onboarding/StudentOnboardingModal.jsx';
import { showActivity, hideAllActivities, isLegacyActivity, isReactActivity, trackActivityOpen, ACTIVITY_NAV } from '../features/activities/activityHost.js';
import { UrbanHeatDesigner } from '../features/activities/urbanHeat/UrbanHeatDesigner.jsx';
import { BunkerSurvival } from '../features/activities/bunker/BunkerSurvival.jsx';
import { MicrobitRobotLab } from '../features/activities/microbit/MicrobitRobotLab.jsx';
import { BangkokCoastal } from '../features/activities/bangkok/BangkokCoastal.jsx';
import { SolarCarChallenge } from '../features/activities/solarCar/SolarCarChallenge.jsx';
import { So2SulfateSimulation } from '../features/activities/so2Sulfate/So2SulfateSimulation.jsx';
import { PlantMicroscopeLab } from '../features/activities/plantLab/PlantMicroscopeLab.jsx';
import { ProjectHexGrid } from '../features/activities/hexGrid/ProjectHexGrid.jsx';
import { JuniorExplorers } from '../features/primary/JuniorExplorers.jsx';
import { PblStudio } from '../features/pbl/PblStudio.jsx';
import { getActiveCreativeLaunch, clearCreativeLaunch, saveCreativeArtifact } from '../features/pbl/creativeBridge.js';
import { CommunityFeed } from '../features/community/CommunityFeed.jsx';
import { MessagesScreen } from '../features/messages/MessagesScreen.jsx';
import { AdminAuditView } from '../features/messages/AdminAuditView.jsx';
import { usingEmulators } from '../firebase.js';
import { LAYOUTS, pilotContract, selectLayout, shellSection } from '../features/lowerSecondary/layoutSelector.js';
import { learnsInSkyline, showsCreative, showsSkyline, showsUniverse, showsYoungUniverse } from '../features/skyline/skylineSwitch.js';
import { DESIGNS } from '../features/shell/learnerNav.js';
import { useLayoutContract } from '../features/lowerSecondary/useLayoutContract.js';
import { isPrimaryProfile } from '../auth.js';
import { API_BASE } from '../services/apiBase.js';
import { AssistantButton } from '../features/shell/AssistantButton.jsx';
import { initializeSENGlobally } from '../integrations/senIntegration.js';
import { createGoalSettingModal } from '../components/Goals/GoalSettingModal.js';
import { showGoalsPanel } from '../integrations/goalSettingIntegration.js';

const LowerSecondaryShell = lazy(() => import('../features/lowerSecondary/LowerSecondaryShell.jsx').then((m) => ({ default: m.LowerSecondaryShell })));
const SkylineShell = lazy(() => import('../features/skyline/SkylineShell.jsx').then((m) => ({ default: m.SkylineShell })));
const PortfolioStudio = lazy(() => import('../features/skyline/PortfolioStudio.jsx').then((m) => ({ default: m.PortfolioStudio })));
const FuturePage = lazy(() => import('../features/skyline/FuturePage.jsx').then((m) => ({ default: m.FuturePage })));
const CreativePage = lazy(() => import('../features/skyline/CreativePage.jsx').then((m) => ({ default: m.CreativePage })));
const UniversePage = lazy(() => import('../features/skyline/UniversePage.jsx').then((m) => ({ default: m.UniversePage })));
const YoungUniverse = lazy(() => import('../features/skyline/YoungPages.jsx').then((m) => ({ default: m.YoungUniverse })));
const LearnerFrame = lazy(() => import('../features/shell/LearnerFrame.jsx').then((m) => ({ default: m.LearnerFrame })));
const TinkerStudio = lazy(() => import('../features/tinker/TinkerStudio.jsx'));

const KNOWN_VIEWS = new Set(ACTIVITY_NAV.map((a) => a.id));

export function App() {
  const { status, user, profile, role, classIds, orgId, error, signOut, refreshProfile } = useAuth();
  const { effectiveTheme } = useTheme();
  const [hash, setHash, clearHash] = useHashRoute();
  const [view, setView] = useState('home');
  const [activityScenario, setActivityScenario] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // Primary learners get Junior Explorers only: no secondary activities, no AI
  // chatbot and no goal-setting popup (see the 2026-09-25 primary plan).
  const isPrimary = role === 'student' && isPrimaryProfile(profile);

  const route = parseRoute(hash);
  const onDashboard = route?.screen === 'dashboard' || (!route && isPrimary);
  const layoutAnswer = useLayoutContract({ uid: user?.uid, isStudent: status === 'ready' && role === 'student', onDashboard });
  useEffect(() => { setMenuOpen(false); }, [hash, view]);
  const hashScreen = route?.screen || null;

  // Legacy auth code calls switchPhase('home') around sign-in and sign-out.
  // Only a signed-in navigation may clear a hash screen, or a deep link such as
  // #/admin/users/<uid> would be lost on the way through the login page.
  const signedInRef = useRef(false);
  signedInRef.current = status === 'ready';
  const hashScreenRef = useRef(null);
  hashScreenRef.current = hashScreen;

  const navigate = useCallback((requested, options) => {
    // Legacy code calls switchPhase('login') when signed out. Accepting it as
    // a view left a learner who signed back in on a blank page, because no
    // screen renders for 'login'. Only real views are accepted.
    const next = requested === 'coach' || KNOWN_VIEWS.has(requested) ? requested : 'home';
    // A scenario (e.g. My Universe's Thalassa station) applies only to the activity it was opened with.
    setActivityScenario(typeof options?.scenario === 'string' ? options.scenario : null);
    setView(next);
    if (next === 'coach') setHash('#/coach/dashboard');
    // Leaving a hash screen (My Courses, Settings) for a view-state screen.
    else if (signedInRef.current && (parseRoute(window.location.hash) || hashScreenRef.current)) clearHash();
  }, [setHash, clearHash]);

  // "Goal setting": the full #/goals page for secondary learners; primary
  // learners (and anyone else) keep the original wizard.
  const openGoals = useCallback(() => {
    if (role === 'student' && !isPrimary) setHash(hrefFor.goals());
    else createGoalSettingModal(user?.uid || null);
  }, [role, isPrimary, setHash, user]);
  const openGoalsRef = useRef(openGoals);
  openGoalsRef.current = openGoals;

  // Legacy markup calls switchPhase() from ~30 inline onclick handlers. Rather
  // than rewrite that markup, the global becomes a thin shim onto React's
  // navigation. The original 100-line DOM-toggling switchPhase is gone.
  useEffect(() => {
    window.switchPhase = (next) => navigate(next);
    window.openGoalSettingWizard = () => openGoalsRef.current();
    return () => {
      delete window.switchPhase;
      delete window.openGoalSettingWizard;
    };
  }, [navigate, user]);

  // Show or hide the legacy activity containers to match the current view.
  useEffect(() => {
    // Hash screens (My Courses, Settings) replace the activity area entirely.
    if (status !== 'ready' || role !== 'student' || hashScreen) {
      hideAllActivities();
      return;
    }
    if (isLegacyActivity(view)) showActivity(view);
    else {
      // A React activity has no legacy container, so every one of them must be
      // hidden or Activity 5 would render underneath Activity 1's markup.
      hideAllActivities();
      if (isReactActivity(view)) trackActivityOpen(view);
    }
  }, [view, status, role, hashScreen]);

  // A coach landing on a deep link, or a student who tried one.
  useEffect(() => {
    if (status !== 'ready') return;
    if (hash.includes('/coach') && (role === 'teacher' || role === 'coach')) setView('coach');
  }, [hash, status, role]);

  // Student-only subsystems. These are imperative singletons from the vanilla
  // app; they are initialised once per signed-in student and are unaffected by
  // React re-renders.
  useEffect(() => {
    if (status !== 'ready' || role !== 'student' || !user || isPrimary) return;

    const senPref = localStorage.getItem('senEnabled');
    const isSenEnabled = senPref === null ? true : senPref === 'true';

    initializeSENGlobally({
      userId: user.uid,
      senEnabled: isSenEnabled,
      geminiEndpoint: `${API_BASE}/api`
    });

    // Goal setting no longer opens itself here: learners get the
    // today's goals button in the top bar (DailyGoalsNotice) and the #/goals page instead.
  }, [status, role, user, isPrimary]);

  // Students (including Primary) land on My Dashboard; other roles keep SPARK Home, once per
  // sign-in, unless the address they opened asked for a screen.
  const landedRef = useRef(null);
  const openedHashRef = useRef(window.location.hash);
  useEffect(() => {
    if (status === 'signed-out') { landedRef.current = null; openedHashRef.current = window.location.hash; return; }
    if (status !== 'ready' || !role || !user) return;
    if (landedRef.current === user.uid) return;
    landedRef.current = user.uid;
    const destination = role === 'student' && isPrimary
      ? (askedFor(openedHashRef.current) && openedHashRef.current !== '#' ? null : hrefFor.dashboard())
      : signInDestination(role, isPrimary, openedHashRef.current);
    if (destination) setHash(destination);
  }, [status, role, isPrimary, user, setHash]);

  // Never strand an already-signed-in user on #/login (e.g. after sign-out -> switch account).
  useEffect(() => {
    if (status !== 'ready' || !user || !role) return;
    const redirect = signedInAuthScreenRedirect(role, route?.screen);
    if (redirect) setHash(redirect);
  }, [status, user, role, route?.screen, setHash]);

  // A learner with no screen in the address (the logo, or the legacy
  // switchPhase('home')) goes back to My Dashboard. Activities keep their view.
  useEffect(() => {
    if (status !== 'ready' || role !== 'student' || hashScreen || view !== 'home') return;
    if (landedRef.current !== user?.uid) return; // let the sign-in landing run first
    if (parseRoute(window.location.hash)) return;
    setHash(hrefFor.dashboard());
  }, [status, role, hashScreen, view, user, setHash]);

  // "My Dashboard" keeps its goals panel.
  useEffect(() => {
    if (status !== 'ready' || role !== 'student' || !user || hashScreen || view !== 'home') return undefined;
    const t = setTimeout(() => { showGoalsPanel(user.uid).catch(() => {}); }, 0);
    return () => clearTimeout(t);
  }, [status, role, user, hashScreen, view]);

  // Coaches must never land on a student activity view.
  useEffect(() => {
    if (status === 'ready' && (role === 'teacher' || role === 'coach')) setView('coach');
    if (status === 'ready' && role === 'student' && view === 'coach') setView('home');
  }, [status, role, view]);

  // Growth Hub and Coach screens follow effectiveTheme; legacy activity scenes
  // (phase1, solar, so2, plants, hexgrid) remain dark.
  const isLegacyDarkScene = role === 'student' && !route?.screen && ['phase1', 'solar', 'so2', 'plants', 'hexgrid'].includes(view);
  const isCoachScreen = role === 'teacher' || role === 'coach';
  const isLightCapableScreen = !isLegacyDarkScene && (
    status !== 'ready'
    || CONSOLE_ROLES.includes(role)
    || role === 'parent'
    || isCoachScreen
    || ['settings', 'courses', 'resources', 'worksheet', 'guide', 'pbl', 'goals', 'messages', 'homeSearch', 'futureSkills', 'dashboard', 'spark', 'space', 'programs', 'journey', 'portfolio', 'tinker', 'coach', 'landing', 'login'].includes(route?.screen)
  );

  useEffect(() => {
    if (isLegacyDarkScene) {
      document.body.dataset.surface = 'dark';
    } else if (isLightCapableScreen) {
      document.body.dataset.surface = effectiveTheme === 'dark' ? 'dark' : 'light';
    } else {
      document.body.dataset.surface = 'dark';
    }
  }, [isLegacyDarkScene, isLightCapableScreen, effectiveTheme]);

  const headerProps = {
    email: user?.email,
    displayName: profile?.displayName,
    role,
    uid: user?.uid,
    onSignOut: signOut,
    // The logo returns students to their dashboard; coaches to coach dashboard; other roles keep their home.
    onHome: () => {
      if (isPrimary) navigate('home');
      else setHash(role === 'student' ? hrefFor.dashboard() : isCoachRole ? hrefFor.coach() : hrefFor.spark());
    }
  };

  // Which menu item is the current screen (Sidebar.jsx keys).
  const activeKey = (() => {
    const s = route?.screen;
    if (s === 'admin') return ['list', 'detail', 'create'].includes(route.page) ? `admin:${route.kind || 'students'}` : `admin:${route.page}`;
    if (s === 'worksheet' || s === 'guide') return 'resources';
    if (s === 'pbl' && route.tab === 'competencies' && role === 'student') return 'competencies';
    if (s === 'dashboard' && route?.section === 'universe') return 'universe';
    if (s) return s;
    if (role === 'teacher' || role === 'coach') return 'coach';
    return view === 'home' ? null : view;
  })();
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // Which new design this learner has, on every page. Null keeps the header and side menu.
  const pilot = pilotContract({ uid: user?.uid, emulators: usingEmulators, uids: import.meta.env.VITE_EXPLORER_PILOT_UIDS });
  const layout = selectLayout({ role, contract: pilot }).layout;
  const design = status !== 'ready' || !user ? null
    : layout === LAYOUTS.LOWER_SECONDARY ? DESIGNS.EXPLORER
      : learnsInSkyline({ contract: layoutAnswer.contract, role }) ? DESIGNS.SKYLINE : null;
  // Moving to another page starts at its top, not where the last one was scrolled to.
  const page = `${route?.screen || view}:${route?.programId || route?.section || ''}`;
  useEffect(() => { if (design) window.scrollTo?.({ top: 0 }); }, [design, page]);
  const sidebar = status === 'ready' && role && !design ? (
    <Sidebar role={role} active={activeKey} onNavigate={navigate} onOpenCourses={() => setHash(hrefFor.courses())}
             onOpenGoals={openGoals} open={menuOpen} onClose={closeMenu} collapsed={collapsed}
             onToggleCollapsed={() => setCollapsed((c) => { writeCollapsed(!c); return !c; })} />
  ) : null;
  // On every learner screen: the assistant has no other button since the floating one went.
  if (status === 'ready' && role === 'student' && user && !isPrimary) {
    headerProps.assistant = <AssistantButton key={`assistant-${user.uid}`} />;
  }
  // Not on Goal setting, My Dashboard or Home: they show today's checklist themselves, and two
  // copies of the plan on one screen would overwrite each other.
  if (status === 'ready' && role === 'student' && user && !['goals', 'dashboard', 'spark', 'homeSearch'].includes(route?.screen)) {
    headerProps.goals = <DailyGoalsNotice key={user.uid} uid={user.uid} />;
  }
  if (sidebar) {
    headerProps.onMenu = () => setMenuOpen((o) => !o);
    headerProps.menuOpen = menuOpen;
  }

  const header = design ? (
    <Suspense fallback={<div style={{ height: 64 }} />}>
      <LearnerFrame key={user.uid} design={design} route={route} uid={user.uid} profile={profile} isPrimary={isPrimary}
                    onSignOut={signOut} />
    </Suspense>
  ) : <Header {...headerProps} />;

  const isCoachRole = role === 'teacher' || role === 'coach';
  const spark = isCoachRole ? (
    <div className="gh-app" style={{ minHeight: 'calc(100vh - 64px)' }}>
      <CoachPblStudio
        key={hash}
        initialTab={route?.coachTab}
        initialLearner={route?.learner}
        coachUser={{
          uid: user?.uid,
          email: user?.email,
          displayName: profile?.displayName || user?.email?.split('@')[0] || 'Coach',
          classIds: classIds || profile?.classIds || [],
          role
        }}
        navigate={setHash}
      />
    </div>
  ) : (
    <div className="gh-app">
      <SparkHome role={role} uid={user?.uid} displayName={profile?.displayName || user?.email?.split('@')[0] || ''}
                 navigate={setHash} classIds={profile?.classIds || []} activeProgramId={profile?.activeProgramId} />
    </div>
  );

  if (status === 'loading') {
    return (
      <>
        <Header />
        <div className="gh-app" style={{ display: 'grid', placeItems: 'center', minHeight: 'calc(100vh - 64px)' }}>
          <div className="gh-skel" style={{ width: 180, height: 10 }} aria-label="Loading" />
        </div>
      </>
    );
  }

  if (status === 'access-pending') {
    return <RequestAccessModal user={user} onClose={signOut} />;
  }

  if (status === 'signed-out') {
    if (route?.screen === 'login') {
      return (
        <LoginPage
          initialError={error}
          onBackToLanding={() => setHash(hrefFor.landing())}
        />
      );
    }
    return (
      <SparkLandingPage
        onSignIn={() => setHash(hrefFor.login())}
      />
    );
  }

  // A signed-in user explicitly visiting #/landing
  if (route?.screen === 'landing') {
    return (
      <SparkLandingPage
        onSignIn={() => {
          if (role === 'student') setHash(hrefFor.dashboard());
          else if (role === 'teacher' || role === 'coach') setHash(hrefFor.coach());
          else setHash(hrefFor.spark());
        }}
      />
    );
  }

  // A signed-in user still on #/login sees a brief loader until redirected to their home.
  if (signedInAuthScreenRedirect(role, route?.screen)) {
    return (
      <>
        <Header />
        <div className="gh-app" role="status" aria-label="Loading" style={{ display: 'grid', placeItems: 'center', minHeight: 'calc(100vh - 64px)' }}>
          <div className="gh-skel" style={{ width: 180, height: 10 }} />
        </div>
      </>
    );
  }

  // Printable primary material: open to every signed-in role (it is teaching
  // material, not data). Checked before the role branches so a primary learner
  // and a coach reach the same worksheet.
  if (route && ['resources', 'worksheet', 'guide'].includes(route.screen)) {
    return (
      <>
        {header}
        {sidebar}
        <div className="gh-app">
          {route.screen === 'worksheet' ? <Worksheet activityId={route.activityId} />
            : route.screen === 'guide' ? <TeacherGuide activityId={route.activityId} />
            : <PrimaryResources />}
        </div>
      </>
    );
  }

  // Learner spaces: My space (personal dashboard with cover and profile
  // images) and the portfolio maker are secondary learners'
  // own screens. A shared portfolio link opens read-only for permitted viewers.
  if (role === 'student' && ['space', 'journey'].includes(route?.screen)) {
    return (
      <>
        {header}
        {sidebar}
        {route.screen === 'space'
          ? <StudentDashboard profile={profile} uid={user.uid} onProfileChanged={refreshProfile} />
          : (
            <div className="gh-app">
              <JourneyPortfolio uid={user.uid} profile={profile} printView={route.print} />
            </div>
          )}
      </>
    );
  }
 
  if (route?.screen === 'tinker') {
    return (
      <>
        {header}
        <div
          className="gh-app gh-app-fullscreen"
          style={{
            padding: '0.5rem 0.8rem',
            margin: 0,
            maxWidth: '100%',
            width: '100%',
            height: 'calc(100vh - 64px)',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          <Suspense fallback={<p className="pt-hint">Loading 3D Creative Studio…</p>}>
            <TinkerStudio key={user.uid} uid={user.uid} onBack={() => setHash(role === 'student' ? hrefFor.dashboard() : hrefFor.spark())} />
          </Suspense>
        </div>
      </>
    );
  }

  if (route?.screen === 'portfolio') {
    const owner = !route.uid || route.uid === user?.uid;
    if (owner && role === 'student' && design === DESIGNS.SKYLINE) {
      return <>{header}<Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}><PortfolioStudio key={user.uid} uid={user.uid} name={profile?.displayName?.trim().split(/\s+/)[0] || ''} isPrimary={isPrimary} classIds={profile?.classIds || []} activeProgramId={profile?.activeProgramId || null} /></Suspense></>;
    }
    return (
      <>
        {header}
        {sidebar}
        <div className="gh-app">
          {owner && role === 'student'
            ? <PortfolioEditor uid={user.uid} />
            : route.uid ? <PortfolioViewer uid={route.uid} role={role} />
            : <p>Select a learner portfolio link to view shared work.</p>}
        </div>
      </>
    );
  }

  // Community Feed: students, coaches and staff. Not parents: there is no parent
  // design for it, so a typed address shows their SPARK Home instead.
  if (route?.screen === 'community' && role !== 'parent') {
    return (
      <>
        {header}
        {sidebar}
        <div className="gh-app">
          <CommunityFeed />
        </div>
      </>
    );
  }

  // Private Messages (F3): students, coaches and staff (admins and supervisors
  // get the audit view). Not parents, as for Community. No menu links here
  // any more; the screen stays reachable by address.
  if (route?.screen === 'messages' && role !== 'parent') {
    return (
      <>
        {header}
        {sidebar}
        {CONSOLE_ROLES.includes(role) ? (
          <div className="gh-app">
            <AdminAuditView />
          </div>
        ) : (
          <MessagesScreen conversationId={route.conversationId} role={role} isPrimary={isPrimary} uid={user?.uid}
                          displayName={profile?.displayName || user?.email?.split('@')[0] || ''}
                          onOpen={(convId) => setHash(hrefFor.messages(convId))} onBack={() => setHash(hrefFor.messages())} />
        )}
      </>
    );
  }

  // Admin console: admin and supervisor claims only (resolveRole never takes
  // these from the profile document). Settings renders inside the console.
  if (CONSOLE_ROLES.includes(role)) {
    // SPARK Home, and PBL Studio in its read-only coach view (program library,
    // phases, rubrics, competencies), sit beside the console.
    const consoleNav = sidebar;
    if (route?.screen === 'pbl') {
      return (
        <>
          {header}
          {consoleNav}
          <div className="gh-app">
            <PblStudio uid={user?.uid} role={role} tab={route.tab} programId={route.programId} section={route.section}
                       classIds={[]} onOpenActivity={navigate} />
          </div>
        </>
      );
    }
    if (route?.screen === 'courses') {
      return (
        <>
          {header}
          {consoleNav}
          <div className="gh-app">
            <MyCourses isPrimary={false} onOpenActivity={navigate} displayName={profile?.displayName}
                       uid={user?.uid} classIds={profile?.classIds || []} onJoined={refreshProfile} />
          </div>
        </>
      );
    }
    if (route?.screen !== 'admin' && route?.screen !== 'settings') {
      return <>{header}{consoleNav}{spark}</>;
    }
    return (
      <>
        {header}
        {sidebar}
        <div className="gh-app">
          <AdminConsole route={route} role={role} user={user} profile={profile} navigate={setHash} embedded={Boolean(sidebar)} />
        </div>
      </>
    );
  }

  if (role === 'parent') {
    const parentView = route?.screen === 'settings' ? 'settings' : route?.screen === 'parent' ? 'parent' : 'spark';
    return (
      <>
        {header}
        {sidebar}
        {parentView === 'spark' ? spark : (
          <div className="gh-app">
            {parentView === 'settings'
              ? <SettingsPage user={user} profile={profile} role={role} />
              : <ParentPortal childUid={route.childUid} section={route.section} navigate={setHash} />}
          </div>
        )}
      </>
    );
  }

  if (route?.screen === 'settings') {
    return (
      <>
        {header}
        {sidebar}
        <div className="gh-app">
          <SettingsPage user={user} profile={profile} role={role} />
        </div>
      </>
    );
  }

  // Explorer now opens only for made-up pilot accounts on the local emulators.
  // Neither menu yet: showing the old one and then swapping it looked like two different apps.
  if (layoutAnswer.pending && !pilot && onDashboard) {
    return (
      <>
        <Header />
        <div className="gh-app" role="status" aria-label="Loading" style={{ display: 'grid', placeItems: 'center', minHeight: 'calc(100vh - 64px)' }}>
          <div className="gh-skel" style={{ width: 180, height: 10 }} />
        </div>
      </>
    );
  }
  const lowerSecondary = shellSection({ layout, route, isPrimary });
  const effectiveOrgId = orgId || profile?.orgId || null;
  if (lowerSecondary) {
    // No welcome tour here: it describes the other layout's screens.
    return (
      <>
        <Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}>
          <LowerSecondaryShell uid={user.uid} orgId={effectiveOrgId} profile={profile} classIds={profile?.classIds || []} isPrimary={isPrimary} section={lowerSecondary}
                               onOpenActivity={navigate} onJoined={refreshProfile} onSignOut={signOut} />
        </Suspense>
      </>
    );
  }

  if (showsYoungUniverse({ contract: layoutAnswer.contract, role, route, isPrimary })) {
    return <>{header}<Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}><YoungUniverse key={user.uid} uid={user.uid} orgId={effectiveOrgId} onOpenActivity={navigate} /></Suspense></>;
  }

  if (showsUniverse({ contract: layoutAnswer.contract, role, route, isPrimary })) {
    return <>{header}<Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}><UniversePage key={user.uid} uid={user.uid} orgId={effectiveOrgId} onOpenActivity={navigate} /></Suspense></>;
  }

  if (showsCreative({ contract: layoutAnswer.contract, role, route, isPrimary })) {
    return <>{header}<Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}><CreativePage key={user.uid} uid={user.uid} onOpenActivity={navigate} /></Suspense></>;
  }

  // Every learner, whatever their age (docs/skyline/README.md).
  if (showsSkyline({ contract: layoutAnswer.contract, role, route, isPrimary })) {
    return (
      <Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}>
        <SkylineShell uid={user.uid} profile={profile} isPrimary={isPrimary} onOpenActivity={navigate} classIds={profile?.classIds || []} onJoined={refreshProfile} onSignOut={signOut} />
      </Suspense>
    );
  }

  return (
    <>
      {header}
      {sidebar}

      {/* Student Onboarding & Interactive Guided Tour */}
      {role === 'student' && user && !design && (
        <StudentOnboardingModal user={user} profile={profile} />
      )}

      {route?.screen === 'spark' ? spark
      : route?.screen === 'dashboard' && role === 'student' ? (
        <MyDashboard key={user?.uid} uid={user?.uid} orgId={effectiveOrgId} profile={profile} classIds={profile?.classIds || []} onJoined={refreshProfile}
                     onOpenActivity={navigate} isPrimary={isPrimary} initialSlide={route?.section} />
      ) : route?.screen === 'futureSkills' && design === DESIGNS.SKYLINE ? (
        <Suspense fallback={<div className="gh-app" role="status" aria-label="Loading" />}><FuturePage key={user.uid} uid={user.uid} isPrimary={isPrimary} /></Suspense>
      ) : route?.screen === 'courses' && !route.discover && design === DESIGNS.SKYLINE ? (
        <MyCourses skyline isPrimary={isPrimary} onOpenActivity={navigate} uid={user?.uid} classIds={profile?.classIds || []} onJoined={refreshProfile} />
      ) : route?.screen === 'futureSkills' && role === 'student' ? (
        <FutureSkillsPage isPrimary={isPrimary} />
      ) : (route?.screen === 'pbl' || route?.screen === 'programs') && (role === 'student' || role === 'teacher' || role === 'coach') ? (
        <div className="gh-app">
          <PblStudio uid={user?.uid} role={role} tab={route.tab || (route.screen === 'programs' ? 'programs' : null)} programId={route.programId} section={route.section}
                     classIds={role === 'student' ? (profile?.classIds || []) : (classIds || profile?.classIds || [])}
                     onOpenActivity={navigate} displayName={profile?.displayName} />
        </div>
      ) : route?.screen === 'homeSearch' ? (
        <HomeSearch uid={user?.uid} displayName={profile?.displayName} onOpenActivity={navigate} initialQuery={route.q}
                    classIds={profile?.classIds || []} activeProgramId={profile?.activeProgramId} />
      ) : role === 'student' && route?.screen === 'goals' ? (
        <div className="gh-app">
          <GoalsPage uid={user?.uid} displayName={profile?.displayName} profile={profile} />
        </div>
      ) : route?.screen === 'courses' && route.discover && role === 'student' ? (
        <LiveCourseDiscovery uid={user?.uid} classIds={profile?.classIds || []} name={profile?.displayName} onOpenActivity={navigate} />
      ) : route?.screen === 'courses' ? (
        <div className="gh-app">
          <MyCourses isPrimary={isPrimary} onOpenActivity={navigate} displayName={profile?.displayName}
                     uid={user?.uid} classIds={profile?.classIds || []} onJoined={refreshProfile} />
        </div>
      ) : route?.screen === 'edmentum' ? (
        <div className="gh-app">
          {role === 'student' && (() => {
            const pblLaunch = getActiveCreativeLaunch();
            if (!pblLaunch) return null;
            return (
              <div
                role="region"
                aria-label="Active PBL project bridge"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  padding: '0.6rem 1rem',
                  marginBottom: '0.85rem',
                  borderRadius: '10px',
                  background: 'linear-gradient(90deg, #003c69, #8250a0)',
                  color: '#ffffff',
                  fontSize: '0.86rem'
                }}
              >
                <span>
                  <strong>PBL Math &amp; Science Quest:</strong> {pblLaunch.programTitle}
                  {pblLaunch.phaseId ? ` · Stage: ${pblLaunch.phaseId}` : ''}
                </span>
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="gh-btn gh-btn-sm"
                    style={{ background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.5)' }}
                    onClick={() => {
                      const dest = pblLaunch.returnHash || hrefFor.program(pblLaunch.programId, 'plan');
                      clearCreativeLaunch();
                      setHash(dest);
                    }}
                  >
                    Back to Project
                  </button>
                </div>
              </div>
            );
          })()}
          {role === 'student' ? (
            <main style={{maxWidth: 1060, margin: 'auto', padding: '1rem'}}>
              <a className="gh-btn" href={hrefFor.dashboard()}>Back to my dashboard</a>
              <h1>My Edmentum courses</h1>
              <StudentEdmentumCards />
            </main>
          ) : isCoachRole || role === 'admin' ? (
          <EdmentumIntegrationConsole
            coachUser={{
              uid: user?.uid,
              email: user?.email,
              displayName: profile?.displayName || user?.email?.split('@')[0] || 'Coach',
              role
            }}
          />
          ) : <p>Course setup is for school staff.</p>}
        </div>
      ) : route?.screen === 'canva' ? (
        <div className="gh-app">
          <CanvaPage uid={user?.uid} role={role} profile={profile} />
        </div>
      ) : (role === 'teacher' || role === 'coach') && (route?.screen === 'coach' || !route?.screen) ? (
        <div className="gh-app" style={{ minHeight: 'calc(100vh - 64px)' }}>
          <CoachDashboardHost
            coachUser={{
              uid: user.uid,
              email: user.email,
              displayName: profile?.displayName || user.email?.split('@')[0] || 'Coach',
              classIds: classIds || profile?.classIds || [],
              role: profile?.role || role
            }}
            orgId={effectiveOrgId}
          />
        </div>
      ) : (
        <>
          {role === 'student' && view !== 'home' && view !== 'junior' && (() => {
            const pblLaunch = getActiveCreativeLaunch();
            if (!pblLaunch) return null;
            const labTitle = ACTIVITY_NAV.find((a) => a.id === view)?.label || 'Creative Space Lab';
            return (
              <div
                role="region"
                aria-label="Active PBL project bridge"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  padding: '0.55rem 1rem',
                  background: 'linear-gradient(90deg, #003c69, #8250a0)',
                  color: '#ffffff',
                  fontSize: '0.84rem'
                }}
              >
                <span>
                  <strong>PBL Project Link:</strong> {pblLaunch.programTitle}
                  {pblLaunch.phaseId ? ` · Stage: ${pblLaunch.phaseId}` : ''}
                </span>
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="gh-btn gh-btn-sm"
                    style={{ background: '#96d700', color: '#102000', fontWeight: 700, border: 'none' }}
                    onClick={() => {
                      if (getActiveCreativeLaunch()?.ownerUid !== pblLaunch.ownerUid || !saveCreativeArtifact({
                        programId: pblLaunch.programId,
                        phaseId: pblLaunch.phaseId,
                        toolKind: pblLaunch.toolKind || view,
                        title: `${labTitle} Investigation`,
                        summary: `Simulation workspace opened in ${labTitle} for ${pblLaunch.sessionTitle || pblLaunch.phaseId}.`,
                        link: pblLaunch.returnHash
                      })) {
                        window.alert('Could not save this work. Keep this tab open and check your account and browser storage.');
                        return;
                      }
                      const dest = pblLaunch.returnHash || hrefFor.program(pblLaunch.programId, 'plan');
                      clearCreativeLaunch();
                      setView('home');
                      setHash(dest);
                    }}
                  >
                    Save Lab Session &amp; Return to Project
                  </button>
                  <button
                    type="button"
                    className="gh-btn gh-btn-sm"
                    style={{ background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.5)' }}
                    onClick={() => {
                      const dest = pblLaunch.returnHash || hrefFor.program(pblLaunch.programId, 'plan');
                      clearCreativeLaunch();
                      setView('home');
                      setHash(dest);
                    }}
                  >
                    Back to Project
                  </button>
                </div>
              </div>
            );
          })()}
          {role === 'student' && view === 'home' && (
            <StudentDashboard profile={profile} uid={user?.uid} onProfileChanged={refreshProfile} />
          )}
          {view === 'phase1' && <UrbanHeatDesigner uid={user.uid} />}
          {view === 'bunker' && <BunkerSurvival uid={user.uid} />}
          {view === 'coding' && <MicrobitRobotLab uid={user.uid} />}
          {view === 'bangkok' && <BangkokCoastal uid={user.uid} />}
          {view === 'solar' && <SolarCarChallenge uid={user.uid} />}
          {view === 'so2' && <So2SulfateSimulation uid={user.uid} />}
          {view === 'plants' && <PlantMicroscopeLab uid={user.uid} />}
          {view === 'hexgrid' && <ProjectHexGrid uid={user.uid} scenario={activityScenario}
            onExit={activityScenario ? () => { setActivityScenario(null); setHash('#/dashboard/universe'); } : undefined} />}
          {view === 'junior' && <JuniorExplorers uid={user.uid} displayName={profile?.displayName} />}
        </>
      )}
    </>
  );
}
