import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChartNoAxesCombined, ChevronDown, CircleHelp, Flower2, House, LogOut, Menu, Orbit, Settings, Sparkles } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { SparkGlyph } from '../spark/SparkMark.jsx';
import { useDashboardPrefs, useCloudProject } from '../dashboard/dashboardStore.js';
import { useLearningCourses } from '../dashboard/useLearningCourses.js';
import { useMySubmissions } from '../dashboard/useNextAction.js';
import { CoachHelp } from '../messages/CoachHelp.jsx';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { useQuest } from '../quest/useQuest.js';
import { useSchoolResource } from '../school/useSchoolWorkspace.js';
import { useLearnerAvatar } from '../shell/useLearnerAvatar.js';
import { firstNameOf, moreMenuItems, progressView, sectionHref } from './lowerSecondaryModel.js';
import { DashboardPage, PrimaryDashboardPage } from './DashboardPage.jsx';
import { LearningPage, PrimaryLearningPage } from './LearningPage.jsx';
import { PrimaryUniversePage, UniversePage } from './UniversePage.jsx';
import { PortfolioPage } from './PortfolioPage.jsx';
import { getActiveCreativeLaunch, clearCreativeLaunch, saveCreativeArtifact } from '../pbl/creativeBridge.js';
import './lowerSecondary.css';

/** The four sections. Their addresses are the ones the layout always had, so saved links keep working. */
const NAV = [
  { id: 'dashboard', label: 'explorer.day', Icon: House },
  { id: 'learning', label: 'explorer.quest', Icon: BookOpen },
  { id: 'universe', label: 'explorer.universe', Icon: Orbit },
  { id: 'portfolio', label: 'explorer.progress', Icon: ChartNoAxesCombined }
];

/** A disclosure menu: Escape or a click outside closes it, and focus returns to its button. */
function Disclosure({ id, className = '', button, label, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null), trigger = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const onPointer = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [open]);
  const onBlur = (e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); };
  return <div className={`ls-disclosure ${className}`} ref={root} onBlur={onBlur}>
    <button type="button" ref={trigger} className="ls-disclosure-button" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen((v) => !v)}>{button}</button>
    {open && <div id={id} className="ls-menu" onClick={(e) => { if (e.target.closest('a, button')) setOpen(false); }}>{children}</div>}
  </div>;
}

function Avatar({ url, name, size = 40 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  const style = { width: size, height: size };
  if (url && !broken) return <img className="ls-avatar" style={style} src={url} alt="" onError={() => setBroken(true)} />;
  return <span className="ls-avatar ls-avatar-initial" style={style} aria-hidden="true">{(name || 'L').slice(0, 1).toUpperCase()}</span>;
}

export function LowerSecondaryShell(props) { return <Shell key={props.uid || 'signed-out'} {...props} />; }

function Shell({ uid, orgId = null, profile, classIds = [], isPrimary = false, section = 'dashboard', onOpenActivity, onJoined, onSignOut }) {
  const { t } = useLocale();
  const { prefs, update, syncState } = useDashboardPrefs(uid);
  const avatar = useLearnerAvatar(uid);
  const name = firstNameOf(profile);
  const calm = prefs.calm === true;
  const go = (href) => { window.location.hash = href; };
  const more = useMemo(() => moreMenuItems({ isPrimary, onOpenCourses: () => go(hrefFor.courses()), onOpenGoals: () => go(hrefFor.goals()) }), [isPrimary]);

  // A section change is a page change: tell keyboard and screen-reader users by moving focus.
  const heading = useRef(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo?.({ top: 0 });
    heading.current?.querySelector('h1')?.focus();
  }, [section]);

  return <div className={`ls-shell${calm ? ' ls-calm' : ''}${section === 'dashboard' && !isPrimary ? ' ls-horizon' : ''}`} data-theme="light">
    <a className="ls-skip" href="#ls-main" onClick={(e) => { e.preventDefault(); document.getElementById('ls-main')?.focus(); }}>{t('explorer.skip')}</a>
    <header className="ls-top">
      <a className="ls-brand" href={sectionHref('dashboard')}><SparkGlyph size={26} /><span>WeLearn <b>Spark</b></span></a>
      <nav className="ls-nav" aria-label={t('explorer.main')}>
        {NAV.map(({ id, label, Icon }) => <a key={id} href={sectionHref(id)} aria-current={section === id ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true" /><span>{t(label)}</span>
        </a>)}
        <Disclosure id="ls-more" className="ls-more" label={t('explorer.more')} button={<><Menu size={20} aria-hidden="true" /><span>{t('explorer.more')}</span><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
          <ul>{more.map((item) => <li key={item.key}><a href={item.href || '#'} onClick={item.onClick ? (e) => { e.preventDefault(); item.onClick(); } : undefined}>{t(item.label)}</a></li>)}</ul>
        </Disclosure>
      </nav>
      <div className="ls-tools">
        {!isPrimary && <Disclosure id="ls-help" className="ls-help-menu" label={t('help.title')} button={<><CircleHelp size={20} aria-hidden="true" /><span>{t('help.title')}</span></>}>
          <div className="ls-help-panel">
            <CoachHelp uid={uid} linkClass="ls-primary ls-primary-sm" />
            {window.senIntegration?.chatbot && <button type="button" onClick={() => window.senIntegration.manualHelpTrigger(document.querySelector('.ls-help-menu .ls-disclosure-button'))}><Sparkles size={18} aria-hidden="true" />{t('help.spark')}</button>}
          </div>
        </Disclosure>}
        <button type="button" className="ls-calm-toggle" role="switch" aria-checked={calm} onClick={() => update((state) => ({ ...state, calm: !calm }))}
                title={syncState === 'local-only' ? 'Saved on this device · account sync unavailable' : undefined}>
          <Flower2 size={18} aria-hidden="true" /><span>{t('explorer.calm')}</span><i aria-hidden="true" />
        </button>
        <Disclosure id="ls-account" className="ls-account" label="Account" button={<><Avatar url={avatar} name={profile?.displayName} /><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
          <ul>
            {profile?.displayName && <li className="ls-menu-name">{profile.displayName}</li>}
            <li><a href={hrefFor.settings()}><Settings size={16} aria-hidden="true" />{t('nav.settings')}</a></li>
            {onSignOut && <li><button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />Sign out</button></li>}
          </ul>
        </Disclosure>
      </div>
    </header>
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
