import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, ExternalLink, MessageSquareText, PencilRuler, RefreshCw, Target } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { dayKey, loadSignals } from '../dashboard/dashboardModel.js';
import { deviceStorage, logVisit, useCloudProject, useDashboardPrefs } from '../dashboard/dashboardStore.js';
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
import '../lowerSecondary/lowerSecondary.css';
import campus from './art/campus.webp?url&no-inline';
import campusPhone from './art/campus-phone.webp?url&no-inline';
import { greetingKey, latestFeedback, missionFor, nextInWeek, projectCard, splitTitle, weekPlan } from './skylineModel.js';
import { SkylineBar } from './SkylineBar.jsx';
import { useSkylineText } from './skylineText.js';
import { YoungToday } from './YoungPages.jsx';
import './skyline.css';

const Go = ({ href, children, label }) => <a className="sky-link" href={href}>{children}{label && <span className="ls-sr">: {label}</span>}<ArrowRight size={18} aria-hidden="true" /></a>;

/** Decoration: a bar of filled parts. The words beside it carry the same meaning. */
const Parts = ({ filled }) => <div className="sky-parts" aria-hidden="true">{filled.map((on, i) => <i key={i} className={on ? 'is-on' : undefined} />)}</div>;

/** en-GB writes “26 Dec”; plain “en” writes “Dec 26”. */
const dateText = (day, locale, options) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, options).format(new Date(`${day}T12:00:00`));

/** The learner's mission in its real setting, or the one next action when no project is waiting. Calm view leaves the picture out. */
function Mission({ next, courses, calm }) {
  const x = useSkylineText();
  const course = missionFor(next, courses), card = course && projectCard(course);
  const { when, title } = splitTitle(next.title);
  const session = card && next.id === 'session';
  return <section className="sky-mission" aria-labelledby="sky-next" aria-busy={!!next.loading}>
    {!calm && (card ? <img src={card.place} data-aside={card.aside || undefined} alt="" width="1600" height="1000" />
      : <picture><source media="(max-width: 640px)" srcSet={campusPhone} /><img className="sky-campus" src={campus} alt="" width="2560" height="880" /></picture>)}
    <div className="sky-mission-copy">
      <div className="sky-mission-words" aria-live="polite">
        {card && <p className="sky-kicker">{x('mission')}{card.theme && ` · ${card.theme}`}</p>}
        {!card && when && <p className="sky-kicker">{when}</p>}
        <h2 id="sky-next" tabIndex={-1}>{card ? card.title : title}</h2>
        {!card ? <p>{next.body}</p> : next.id === 'unstarted' ? <p>{card.line}</p> : <p>{x('nextStep', { title: splitTitle(next.title).title })}</p>}
      </div>
      <div className="sky-mission-go">{next.href && <a className="ls-primary" href={next.href} onClick={(event) => goToJoinPanel(event, next)}>{session ? x('goMission') : next.action}<ArrowRight size={20} aria-hidden="true" /></a>}
        {card?.stage && <div className="sky-stage"><p><strong>{x('stage', card.stage)}</strong> {card.stage.title}</p><Parts filled={card.stages.map((s) => s.state !== 'planned')} /></div>}
      </div>
    </div>
  </section>;
}

/** Today's goal step in one row, so it stays in sight without taking the screen from the mission. */
function GoalStep({ next }) {
  const { title } = splitTitle(next.title);
  return <section className="sky-also" aria-labelledby="sky-also">
    <Target size={26} aria-hidden="true" />
    <div><h2 id="sky-also">{title}</h2><p>{next.body}</p></div>
    {next.href && <Go href={next.href} label={title}>{next.action}</Go>}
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
        <defs><radialGradient id="sky-glow"><stop offset="0" stopColor="#e9ffb8" stopOpacity=".95" /><stop offset=".18" stopColor="#b9ec55" stopOpacity=".6" /><stop offset="1" stopColor="#b9ec55" stopOpacity="0" /></radialGradient></defs>
        {sky.links.map((link) => <line key={link.id} x1={link.x1} y1={link.y1} x2={link.x2} y2={link.y2} data-lit={link.lit || undefined} />)}
        {sky.stars.map((star) => <g key={star.id} data-lit={star.lit || undefined}>{star.lit && <circle className="sky-glow" cx={star.x} cy={star.y} r="42" />}<circle cx={star.x} cy={star.y} r={star.lit ? 7 : 5} /></g>)}
      </svg>}
    </div>
  </section>;
}

function Coach({ submissions }) {
  const x = useSkylineText();
  const note = latestFeedback(submissions);
  return <section className="sky-section" aria-labelledby="sky-coach">
    <h2 id="sky-coach">{x('coach')}</h2>
    <div className="sky-quiet sky-note">
      {submissions === null ? <p role="status">{x('coachLoading')}</p> : !note ? <p>{x('coachNone')}</p> : <>
        <blockquote>{note.coachFeedback}</blockquote>
        <p className="sky-soft">{x('on', { work: note.milestoneTitle || note.projectTitle || x('yourWork') })}</p>
        {note.programId && <Go href={hrefFor.program(note.programId, 'plan')}>{x('reply')}</Go>}
      </>}
    </div>
  </section>;
}

/** Edmentum courses, only once a coach has linked the account. */
function Courses({ linked: { state, courses, retry } }) {
  const x = useSkylineText();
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

/** Four ways on. Three open here, below the row; Creative Space, and Academics before Edmentum is linked, are pages. */
function Workspace({ goals, submissions, linked }) {
  const x = useSkylineText();
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(null);
  const panel = useRef(null);
  useEffect(() => { if (open) panel.current?.scrollIntoView?.({ block: 'nearest' }); }, [open]);
  const soon = goals.loaded ? nextInWeek(weekPlan(goals.plan)) : null, note = latestFeedback(submissions);
  const week = !goals.loaded ? x('weekLoading') : !soon ? x('weekFree') : soon.n === 0 ? x('weekToday', { work: soon.text }) : x('weekDay', { day: dateText(soon.day, locale, { weekday: 'short' }), work: soon.text });
  const cards = [
    { id: 'week', Icon: CalendarDays, title: x('myWeek'), line: week },
    { id: 'creative', Icon: PencilRuler, title: t('explorer.creative'), line: x('creativeLine'), href: hrefFor.creative() },
    { id: 'academics', Icon: BookOpen, title: x('academics'), line: x(linked.state === 'hidden' ? 'academicsLine' : 'academicsLinked'), href: linked.state === 'hidden' ? hrefFor.courses() : null },
    { id: 'coach', Icon: MessageSquareText, title: x('myCoach'), line: submissions === null ? x('coachLoading') : note ? x('coachNew', { work: note.milestoneTitle || note.projectTitle || x('yourWork') }) : x('coachLine') }
  ];
  return <section className="sky-section" aria-labelledby="sky-work">
    <h2 id="sky-work">{x('workspace')}</h2>
    <ul className="sky-tools">{cards.map(({ id, Icon, title, line, href }) => {
      const body = <><span className="sky-tool-icon" data-tone={id}><Icon size={24} aria-hidden="true" /></span><span className="sky-tool-words"><strong>{title}</strong><span>{line}</span></span>{!href && <ChevronDown className="sky-tool-chev" size={18} aria-hidden="true" />}</>;
      return <li key={id}>{href ? <a className="sky-tool" href={href}>{body}</a>
        : <button type="button" className="sky-tool" data-tool={id} aria-expanded={open === id} aria-controls="sky-tool-panel" onClick={() => setOpen(open === id ? null : id)}>{body}</button>}</li>;
    })}</ul>
    <div id="sky-tool-panel" ref={panel}>
      {open === 'week' && <Week goals={goals} />}
      {open === 'academics' && <Courses linked={linked} />}
      {open === 'coach' && <Coach submissions={submissions} />}
    </div>
  </section>;
}

export function SkylineShell(props) { return <Shell key={props.uid || 'signed-out'} {...props} />; }

/** The frame every learner shares. What is inside depends on the account: a primary account has its own, simpler page. */
function Shell({ uid, profile, isPrimary = false, classIds = [], onJoined, onOpenActivity, onSignOut }) {
  const { t } = useLocale();
  const { prefs, update } = useDashboardPrefs(uid);
  useEffect(() => { if (uid) logVisit(uid, dayKey(new Date())); }, [uid]); // for the "On a roll" badge in Portfolio
  const calm = prefs.calm === true;
  const x = useSkylineText();
  const name = firstNameOf(profile), hello = x(greetingKey(new Date().getHours()));
  return <div className={`ls-shell sky-shell${calm ? ' ls-calm' : ''}`}>
    <a className="ls-skip" href="#sky-main" onClick={(e) => { e.preventDefault(); document.getElementById('sky-main')?.focus(); }}>{t('explorer.skip')}</a>
    <SkylineBar uid={uid} profile={profile} isPrimary={isPrimary} current="today" calm={calm} onCalm={() => update((state) => ({ ...state, calm: !calm }))} onSignOut={onSignOut} />
    <main id="sky-main" className="ls-main sky-main" tabIndex={-1}>
      <div className="sky-title"><h1>{name ? x('named', { hello, name }) : hello}</h1></div>
      {isPrimary ? <YoungToday uid={uid} classIds={classIds} calm={calm} onJoined={onJoined} onOpenActivity={onOpenActivity} />
        : <Today uid={uid} profile={profile} classIds={classIds} calm={calm} onJoined={onJoined} />}
    </main>
  </div>;
}

function Today({ uid, profile, classIds, calm, onJoined }) {
  const goals = useGoalPlan(uid);
  const courses = useLearningCourses(uid, classIds, profile?.activeProgramId);
  const submissions = useMySubmissions(uid);
  const cloud = useCloudProject(uid);
  const [local] = useState(() => loadSignals(uid, deviceStorage()).project);
  const project = newerProject(local, cloud);
  const linked = useLinkedCourses(uid);
  const x = useSkylineText();
  const records = { plan: goals.plan, goalsLoaded: goals.loaded, data: courses, submissions, project, classIds };
  const first = nextActionFor(records), next = useLocalNext(first);
  // The same rule without today's goal steps: the project session behind them. It leads the page, with the goal step in one row under it.
  const waiting = ['goalStep', 'todayItem'].includes(first.id) ? nextActionFor({ ...records, items: [] }) : null;
  const also = waiting?.id === 'session' ? missionFor(waiting, courses.courses) : null;
  const lead = useLocalNext(also ? waiting : first);
  return <>
    <div className="sky-section"><Mission next={lead} courses={courses.courses} calm={calm} />{also && <GoalStep next={next} />}</div>
    {(courses.state === 'error' || courses.warnings.length > 0) && <div className="sky-section"><div className="ls-note ls-note-warn" role="alert"><span>{courses.warnings[0] || x('projectsError')}</span><button type="button" className="ls-retry" onClick={courses.retry}><RefreshCw size={15} aria-hidden="true" />{x('retry')}</button></div></div>}
    {uid && classIds.length === 0 && <div className="sky-section"><JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} /></div>}
    <Workspace goals={goals} submissions={submissions} linked={linked} />
    <YourSky goals={goals} calm={calm} />
  </>;
}
