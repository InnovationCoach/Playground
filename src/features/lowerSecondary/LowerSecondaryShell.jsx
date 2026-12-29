import { useCallback, useEffect, useRef } from 'react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { useDashboardPrefs, useCloudProject } from '../dashboard/dashboardStore.js';
import { useLearningCourses } from '../dashboard/useLearningCourses.js';
import { useMySubmissions } from '../dashboard/useNextAction.js';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { useQuest } from '../quest/useQuest.js';
import { useSchoolResource } from '../school/useSchoolWorkspace.js';
import { useLearnerAvatar } from '../shell/useLearnerAvatar.js';
import { firstNameOf, progressView, sectionHref } from './lowerSecondaryModel.js';
import { ExplorerBar } from './ExplorerBar.jsx';
import { Avatar } from './shellParts.jsx';
import { DashboardPage, PrimaryDashboardPage } from './DashboardPage.jsx';
import { LearningPage, PrimaryLearningPage } from './LearningPage.jsx';
import { PrimaryUniversePage, UniversePage } from './UniversePage.jsx';
import { PortfolioPage } from './PortfolioPage.jsx';
import { getActiveCreativeLaunch, clearCreativeLaunch, saveCreativeArtifact } from '../pbl/creativeBridge.js';
import './lowerSecondary.css';

export function LowerSecondaryShell(props) { return <Shell key={props.uid || 'signed-out'} {...props} />; }

function Shell({ uid, orgId = null, profile, classIds = [], isPrimary = false, section = 'dashboard', onOpenActivity, onJoined, onSignOut }) {
  const { t } = useLocale();
  const { prefs, update, syncState } = useDashboardPrefs(uid);
  const avatar = useLearnerAvatar(uid);
  const name = firstNameOf(profile);
  const calm = prefs.calm === true;

  // A section change is a page change: tell keyboard and screen-reader users by moving focus.
  const heading = useRef(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo?.({ top: 0 });
    heading.current?.querySelector('h1')?.focus();
  }, [section]);

  return <div className={`ls-shell${calm ? ' ls-calm' : ''}${section === 'dashboard' && !isPrimary ? ' ls-horizon' : ''}`} data-theme="light">
    <a className="ls-skip" href="#ls-main" onClick={(e) => { e.preventDefault(); document.getElementById('ls-main')?.focus(); }}>{t('explorer.skip')}</a>
    <ExplorerBar uid={uid} profile={profile} isPrimary={isPrimary} current={section} calm={calm} onSignOut={onSignOut}
                 onCalm={() => update((state) => ({ ...state, calm: !calm }))} calmNote={syncState === 'local-only' ? 'Saved on this device · account sync unavailable' : undefined} />
    <main id="ls-main" className="ls-main" tabIndex={-1} ref={heading}>
      {section === 'universe' && (() => {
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
        );
      })()}
      {isPrimary
        ? <PrimaryBody uid={uid} orgId={orgId} name={name} profile={profile} section={section} calm={calm} avatar={avatar} onOpenActivity={onOpenActivity} />
        : <SecondaryBody uid={uid} orgId={orgId} name={name} profile={profile} classIds={classIds} section={section} calm={calm} avatar={avatar} onOpenActivity={onOpenActivity} onJoined={onJoined} />}
    </main>
  </div>;
}

/**
 * The same account-scoped reads as My Dashboard, once, shared across sections so
 * that every section shows the same record. The server is the only source of XP
 * and badges, and they are only requested where the school switched them on.
 */
function SecondaryBody({ uid, orgId, name, profile, classIds, section, calm, avatar, onOpenActivity, onJoined }) {
  const goals = useGoalPlan(uid);
  const courses = useLearningCourses(uid, classIds, profile?.activeProgramId);
  const project = useCloudProject(uid);
  const submissions = useMySubmissions(uid);
  const context = useSchoolResource(uid ? '/api/learning-context' : null);
  const questEnabled = (context.data?.schools || []).some((school) => school.features?.questMode === true);
  const quest = useQuest(questEnabled);
  const progress = progressView({ questEnabled, schoolLoading: context.loading, schoolError: context.error, quest });
  const retryProgress = useCallback(() => { if (context.error) context.reload(); else quest.reload(); }, [context, quest]);
  const shared = { uid, name, profile, goals, courses, project, submissions, classIds, progress, retryProgress, quest: quest.data };
  if (section === 'learning') return <LearningPage {...shared} />;
  if (section === 'universe') return <UniversePage uid={uid} orgId={orgId} courses={courses} calm={calm} onOpenActivity={onOpenActivity} />;
  if (section === 'portfolio') return <PortfolioPage uid={uid} name={name} profile={profile} avatar={avatar} progress={progress} retryProgress={retryProgress} submissions={submissions} Avatar={Avatar} />;
  return <DashboardPage {...shared} calm={calm} onJoined={onJoined} />;
}

/**
 * Primary learners keep Junior Explorers and primary course/quest gates while
 * having full access to self-directed My Universe exploration.
 */
function PrimaryBody({ uid, orgId, name, profile, section, calm, avatar, onOpenActivity }) {
  if (section === 'learning') return <PrimaryLearningPage uid={uid} profile={profile} />;
  if (section === 'universe') return <PrimaryUniversePage uid={uid} orgId={orgId} calm={calm} onOpenActivity={onOpenActivity} />;
  if (section === 'portfolio') return <PortfolioPage uid={uid} name={name} profile={profile} avatar={avatar} progress={{ state: 'off' }} Avatar={Avatar} primary />;
  return <PrimaryDashboardPage name={name} />;
}
