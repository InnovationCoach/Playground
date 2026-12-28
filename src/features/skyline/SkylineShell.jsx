import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, BriefcaseBusiness, ChevronDown, Compass, ExternalLink, Flower2, FolderKanban, House, LogOut, Menu, MessageCircle, RefreshCw, Settings } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { SparkGlyph } from '../spark/SparkMark.jsx';
import { loadSignals } from '../dashboard/dashboardModel.js';
import { deviceStorage, useCloudProject, useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { scatterStars } from '../dashboard/DashboardScenes.jsx';
import { goToJoinPanel, useLocalNext } from '../dashboard/NextActionCard.jsx';
import { newerProject, nextActionFor, useMySubmissions } from '../dashboard/useNextAction.js';
import { buildSky, SKY } from '../dashboard/skyModel.js';
import { useLearningCourses } from '../dashboard/useLearningCourses.js';
import { useLinkedCourses } from '../edmentum/useLinkedCourses.js';
import { JoinClassPanel } from '../enrolment/JoinClassPanel.jsx';
import '../enrolment/joinPanel.css';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { firstNameOf } from '../lowerSecondary/lowerSecondaryModel.js';
import { Avatar, Disclosure } from '../lowerSecondary/shellParts.jsx';
import '../lowerSecondary/lowerSecondary.css';
import { CoachHelp } from '../messages/CoachHelp.jsx';
import { readiness } from '../pbl/engine/pblProject.js';
import { useLearnerAvatar } from '../shell/useLearnerAvatar.js';
import campus from './art/campus.webp?url&no-inline';
import campusPhone from './art/campus-phone.webp?url&no-inline';
import { greetingKey, latestFeedback, moreItems, projectCard, weekPlan } from './skylineModel.js';
import { useSkylineText } from './skylineText.js';
import './skyline.css';

const Go = ({ href, children, label }) => <a className="sky-link" href={href}>{children}{label && <span className="ls-sr">: {label}</span>}<ArrowRight size={18} aria-hidden="true" /></a>;

/** Decoration: a bar of filled parts. The words beside it carry the same meaning. */
const Parts = ({ filled }) => <div className="sky-parts" aria-hidden="true">{filled.map((on, i) => <i key={i} className={on ? 'is-on' : undefined} />)}</div>;

/** en-GB writes “26 Dec”; plain “en” writes “Dec 26”. */
const dateText = (day, locale, options) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, options).format(new Date(`${day}T12:00:00`));

function TopBar({ uid, profile, calm, onCalm, onSignOut }) {
  const { t } = useLocale();
  const x = useSkylineText();
  const avatar = useLearnerAvatar(uid);
  const nav = [
    { id: 'today', Icon: House, href: hrefFor.dashboard() },
    { id: 'projects', Icon: FolderKanban, href: hrefFor.courses() },
    { id: 'portfolio', Icon: BriefcaseBusiness, href: hrefFor.portfolio() },
    { id: 'future', Icon: Compass, href: hrefFor.futureSkills() }
  ];
  return <div className="ls-top sky-top" role="banner">
    <a className="ls-brand" href={hrefFor.dashboard()}><SparkGlyph size={26} /><span>WeLearn <b>Spark</b></span></a>
    <nav className="ls-nav" aria-label={t('explorer.main')}>
      {nav.map(({ id, Icon, href }) => <a key={id} href={href} aria-current={id === 'today' ? 'page' : undefined}><Icon size={20} aria-hidden="true" /><span>{x(id)}</span></a>)}
      <Disclosure id="sky-more" className="ls-more" label={t('explorer.more')} button={<><Menu size={20} aria-hidden="true" /><span>{t('explorer.more')}</span><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <ul>{moreItems().map((item) => <li key={item.key}><a href={item.href}>{t(item.label)}</a></li>)}</ul>
      </Disclosure>
    </nav>
    <div className="ls-tools">
      <Disclosure id="sky-help" className="ls-help-menu" label={x('ask')} button={<><MessageCircle size={20} aria-hidden="true" /><span>{x('ask')}</span></>}>
        <div className="ls-help-panel"><CoachHelp uid={uid} linkClass="ls-primary ls-primary-sm" /></div>
      </Disclosure>
      <Disclosure id="sky-account" className="ls-account" label={x('account')} button={<><Avatar url={avatar} name={profile?.displayName} /><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <ul>
          {profile?.displayName && <li className="ls-menu-name">{profile.displayName}</li>}
          <li><button type="button" role="switch" aria-checked={calm} onClick={onCalm}><Flower2 size={16} aria-hidden="true" />{t('explorer.calm')}<i className="sky-switch" aria-hidden="true" /></button></li>
          <li><a href={hrefFor.settings()}><Settings size={16} aria-hidden="true" />{t('nav.settings')}</a></li>
          {onSignOut && <li><button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />{x('signOut')}</button></li>}
        </ul>
      </Disclosure>
    </div>
  </div>;
}

/** The same one next action as Home, My Dashboard and Goals. Calm view leaves the picture out. */
function Hero({ name, next, calm }) {
  const x = useSkylineText();
  const hello = x(greetingKey(new Date().getHours()));
  return <section className="sky-hero" aria-labelledby="sky-next" aria-busy={!!next.loading}>
    {!calm && <picture><source media="(max-width: 640px)" srcSet={campusPhone} /><img className="sky-campus" src={campus} alt="" width="2560" height="880" /></picture>}
    <div className="sky-hero-copy">
      <p className="sky-hello">{name ? x('named', { hello, name }) : hello}</p>
      <div className="sky-hero-words" aria-live="polite"><h1 id="sky-next" tabIndex={-1}>{next.title}</h1><p>{next.body}</p></div>
      {next.href && <a className="ls-primary" href={next.href} onClick={(event) => goToJoinPanel(event, next)}>{next.action}<ArrowRight size={18} aria-hidden="true" /></a>}
    </div>
  </section>;
}

function Week({ goals }) {
  const x = useSkylineText();
  const { locale } = useLocale();
  const { days, earlier, empty } = useMemo(() => weekPlan(goals.plan), [goals.plan]);
  return <section className="sky-section" aria-labelledby="sky-week">
    <div className="sky-head"><h2 id="sky-week">{x('week')}</h2><Go href={hrefFor.goals()}>{x('plan')}</Go></div>
    {!goals.loaded ? <p className="sky-quiet" role="status">{x('weekLoading')}</p> : <>
      {earlier.length > 0 && <p className="sky-earlier"><span>{x('earlier', { date: dateText(earlier[0].day, locale, { day: 'numeric', month: 'short' }), work: earlier[0].text })}{earlier.length > 1 && ` ${x('earlierMore', { n: earlier.length - 1 })}`}</span><Go href={hrefFor.goals()}>{x('newDate')}</Go></p>}
      {empty ? <p className="sky-quiet">{x('weekEmpty')}</p> : <ol className="sky-week">{days.map(({ day, items }, n) => <li key={day} className={[n === 0 && 'is-today', !items.length && 'is-empty'].filter(Boolean).join(' ') || undefined}>
        <strong>{n === 0 ? x('today') : `${dateText(day, locale, { weekday: 'short' })} ${Number(day.slice(8))}`}</strong>
        {items.length ? <ul>{items.map((item) => <li key={item.id}><span>{item.text}</span>{item.goal && <em>{item.goal}</em>}</li>)}</ul> : <span className="sky-none">{x('nothing')}</span>}
      </li>)}</ol>}
    </>}
  </section>;
}

const DUST = scatterStars(70, 19);

/** The learner's own goal steps as stars, the same sky as the other dashboard. The words say what the drawing shows. */
function YourSky({ goals, calm }) {
  const x = useSkylineText();
  const sky = useMemo(() => buildSky(goals.plan?.goals), [goals.plan]);
  const recent = sky.lit.slice(-3).reverse(), any = sky.stars.length > 0;
  return <section className="sky-section" aria-labelledby="sky-stars">
    <div className="sky-night">
      {!calm && <svg className="sky-dust" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">{DUST.map((s, i) => <path key={i} d={`M${s.x.toFixed(1)} ${s.y.toFixed(1)}h0`} strokeWidth={s.r * 8} />)}</svg>}
      <div className="sky-night-words">
        <h2 id="sky-stars">{x('skyTitle')}</h2>
        {!goals.loaded ? <p role="status">{x('skyLoading')}</p> : <>
          <p>{recent.length ? x('skyLit') : x(any ? 'skyUnlit' : 'skyEmpty')}</p>
          {recent.length > 0 && <ul aria-label={x('skyRecent')}>{recent.map((star) => <li key={star.id}>{star.text}</li>)}</ul>}
          <Go href={hrefFor.goals()}>{x(any ? 'skyGoals' : 'skyStart')}</Go>
        </>}
      </div>
      {!calm && goals.loaded && any && <svg className="sky-stars" viewBox={`0 0 ${SKY.width} ${SKY.height}`} aria-hidden="true" focusable="false">
        {sky.links.map((link) => <line key={link.id} x1={link.x1} y1={link.y1} x2={link.x2} y2={link.y2} data-lit={link.lit || undefined} />)}
        {sky.stars.map((star) => <g key={star.id} data-lit={star.lit || undefined}>{star.lit && <circle className="sky-glow" cx={star.x} cy={star.y} r="17" />}<circle cx={star.x} cy={star.y} r={star.lit ? 7 : 5} /></g>)}
      </svg>}
    </div>
  </section>;
}

function ProjectCard({ course, calm }) {
  const x = useSkylineText();
  const card = projectCard(course), { status, stage } = card;
  return <li className="sky-card sky-project">
    {!calm && <img src={card.picture} alt="" loading="lazy" width="960" height="560" />}
    <div className="sky-card-body">
      <h3>{card.title}</h3>
      {card.question && <p className="sky-question">{card.question}</p>}
      {status.kind === 'counted' ? <>
        {card.stages.length > 0 && <Parts filled={card.stages.map((s) => s.state !== 'planned')} />}
        <p>{card.finished ? x('finished') : stage ? <><strong>{x('stage', stage)}</strong> {stage.title}</> : x('sessions', status)}</p>
      </> : <p>{x(status.kind)}</p>}
      <Go href={card.href} label={card.title}>{x('open')}</Go>
    </div>
  </li>;
}

function CoachAndShowcase({ submissions, project }) {
  const x = useSkylineText();
  const note = latestFeedback(submissions), started = Boolean(project?.updatedAt), ready = started ? readiness(project) : null;
  return <div className="sky-card sky-side">
    <section aria-labelledby="sky-coach">
      <h2 id="sky-coach">{x('coach')}</h2>
      {submissions === null ? <p role="status">{x('coachLoading')}</p> : !note ? <p>{x('coachNone')}</p> : <>
        <blockquote>{note.coachFeedback}</blockquote>
        <p className="sky-question">{x('on', { work: note.milestoneTitle || note.projectTitle || x('yourWork') })}</p>
        {note.programId && <Go href={hrefFor.program(note.programId, 'plan')}>{x('reply')}</Go>}
      </>}
    </section>
    <section aria-labelledby="sky-ready">
      <h2 id="sky-ready">{x('showcase')}</h2>
      {ready ? <><p>{x('ready', ready)}</p><Parts filled={ready.checks.map((_, i) => i < ready.done)} /><Go href={hrefFor.pbl('portfolio')}>{x(ready.done === ready.total ? 'allReady' : 'missing')}</Go></>
        : <><p>{x('readyNone')}</p><Go href={hrefFor.pbl('project')}>{x('start')}</Go></>}
    </section>
  </div>;
}

function Projects({ courses, submissions, project, calm }) {
  const x = useSkylineText();
  return <section className="sky-section" aria-labelledby="sky-projects">
    <h2 id="sky-projects">{x('myProjects')}</h2>
    {courses.state === 'loading' && <p className="sky-quiet" role="status">{x('projectsLoading')}</p>}
    {(courses.state === 'error' || courses.warnings.length > 0) && <div className="ls-note ls-note-warn" role="alert"><span>{courses.warnings[0] || x('projectsError')}</span><button type="button" className="ls-retry" onClick={courses.retry}><RefreshCw size={15} aria-hidden="true" />{x('retry')}</button></div>}
    {courses.state === 'ready' && !courses.courses.length && !courses.warnings.length && <p className="sky-quiet sky-quiet-row"><span>{x('projectsNone')}</span><Go href={hrefFor.homeSearch()}>{x('projectsFind')}</Go></p>}
    <div className="sky-grid">
      {courses.courses.length > 0 && <ul className="sky-projects">{courses.courses.map((course) => <ProjectCard key={course.program.id} course={course} calm={calm} />)}</ul>}
      <CoachAndShowcase submissions={submissions} project={project} />
    </div>
  </section>;
}

/** Edmentum courses, only once a coach has linked the account. */
function Courses({ uid }) {
  const x = useSkylineText();
  const { state, courses, retry } = useLinkedCourses(uid);
  if (state === 'hidden') return null;
  return <section className="sky-section" aria-labelledby="sky-courses">
    <h2 id="sky-courses">{x('courses')}</h2>
    {state === 'failed' && <div className="ls-note ls-note-warn" role="alert"><span>{x('coursesError')}</span><button type="button" className="ls-retry" onClick={retry}><RefreshCw size={15} aria-hidden="true" />{x('retry')}</button></div>}
    {state === 'empty' && <p className="sky-quiet">{x('coursesNone')}</p>}
    {courses.length > 0 && <ul className="sky-courses">{courses.map((course) => <li key={course.id} className="sky-card">
      <BookOpen size={22} aria-hidden="true" />
      <div><strong>{course.title}</strong><span>{course.progress === null ? x('noProgress') : x('progress', { n: course.progress })}</span></div>
      <button type="button" className="sky-link" onClick={course.open}>{x('openCourse')}<span className="ls-sr">: {course.title}</span><ExternalLink size={16} aria-hidden="true" /></button>
    </li>)}</ul>}
  </section>;
}

export function SkylineShell(props) { return <Shell key={props.uid || 'signed-out'} {...props} />; }

function Shell({ uid, profile, classIds = [], onJoined, onSignOut }) {
  const { t } = useLocale();
  const { prefs, update } = useDashboardPrefs(uid);
  const calm = prefs.calm === true;
  const goals = useGoalPlan(uid);
  const courses = useLearningCourses(uid, classIds, profile?.activeProgramId);
  const submissions = useMySubmissions(uid);
  const cloud = useCloudProject(uid);
  const [local] = useState(() => loadSignals(uid, deviceStorage()).project);
  const project = newerProject(local, cloud);
  const next = useLocalNext(nextActionFor({ plan: goals.plan, goalsLoaded: goals.loaded, data: courses, submissions, project, classIds }));
  return <div className={`ls-shell sky-shell${calm ? ' ls-calm' : ''}`} data-theme="light">
    <a className="ls-skip" href="#sky-main" onClick={(e) => { e.preventDefault(); document.getElementById('sky-main')?.focus(); }}>{t('explorer.skip')}</a>
    <TopBar uid={uid} profile={profile} calm={calm} onCalm={() => update((state) => ({ ...state, calm: !calm }))} onSignOut={onSignOut} />
    <main id="sky-main" className="ls-main sky-main" tabIndex={-1}>
      <Hero name={firstNameOf(profile)} next={next} calm={calm} />
      {uid && classIds.length === 0 && <div className="sky-section"><JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} /></div>}
      <Week goals={goals} />
      <YourSky goals={goals} calm={calm} />
      <Projects courses={courses} submissions={submissions} project={project} calm={calm} />
      <Courses uid={uid} />
    </main>
  </div>;
}
