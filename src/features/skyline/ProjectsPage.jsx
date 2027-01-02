/**
 * Projects. MyCourses.jsx loads everything (programs, progress,
 * class programs, saved courses, Edmentum) and passes it in; this only lays it out,
 * so nothing here decides what a learner may open.
 */
import { ArrowRight, BookOpen, Bookmark, BookmarkCheck, Compass, ExternalLink, Globe, Rocket, Search } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { SOURCES } from '../courses/catalog.js';
import { useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { openEdmentumLtiCourse } from '../edmentum/edmentumDashboardService.js';
import { ProviderStatusCard } from '../edmentum/ProviderStatusCard.jsx';
import { JoinClassPanel } from '../enrolment/JoinClassPanel.jsx';
import '../enrolment/joinPanel.css';
import '../lowerSecondary/lowerSecondary.css';
import { TERM } from '../pbl/content/pblModel.js';
import { ActivityIcon } from '../shell/activityIcons.jsx';
import { activityPicture, missionWords } from './missions.js';
import { projectCard } from './skylineModel.js';
import { useSkylineText } from './skylineText.js';
import './skyline.css';
import './skylinePages.css';
import './skylineDark.css';

const PORTAL = 'https://f1.apps.elf.edmentum.com/courseware';

/** The record Today uses, from a program and its saved progress. */
const courseOf = (program, s) => ({
  program, summary: s && !s.unavailable && !s.needsRecheck ? s : null,
  progressUnavailable: Boolean(s?.unavailable), needsRecheck: Boolean(s?.needsRecheck)
});

const Head = ({ id, title, line }) => <div><h2 id={id}>{title}</h2>{line && <p className="sky-soft">{line}</p>}</div>;

function Save({ item, title = item.title, path, onToggle }) {
  const { t } = useLocale();
  const on = path.includes(item.key), Icon = on ? BookmarkCheck : Bookmark;
  return <button type="button" className="sky-save" aria-pressed={on} aria-label={`${t(on ? 'courses.unsave' : 'courses.save')}: ${title}`} onClick={() => onToggle(item.key)}><Icon size={20} aria-hidden="true" /></button>;
}

/** A mission's cover. The words beside it carry the meaning; the part names and colour key only explain the picture.
 * A phone has no room for names on the picture, so an active mission numbers the parts and lists them under it. */
function Cover({ words, labels = false, points = false, lazy }) {
  const numbered = points && words.parts;
  return <><div className="sky-art" data-view={words.view || undefined}>
    <img src={words.picture} alt="" loading={lazy ? 'lazy' : undefined} width="1600" height="1000" />
    {labels && words.parts && <div className="sky-art-parts" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">{words.parts.map(([name, px, py, lx, ly]) => <path key={name} d={`M${px} ${py}L${lx > 50 ? `${lx - 1} ${ly}` : `${lx + 6} ${ly + (py > ly ? 3 : -3)}`}`} />)}</svg>
      {words.parts.map(([name, px, py, lx, ly]) => <span key={name}><i style={{ left: `${px}%`, top: `${py}%` }} /><b style={{ left: `${lx}%`, top: `${ly}%` }}>{name}</b></span>)}
    </div>}
    {numbered && <div className="sky-art-points" aria-hidden="true">{words.parts.map(([name, px, py], i) => <i key={name} style={{ left: `${px}%`, top: `${py}%` }}>{i + 1}</i>)}</div>}
    {words.caption && <p className="sky-art-key">{words.scale && <span><span>{words.scale[0]}</span><i aria-hidden="true" /><span>{words.scale[1]}</span></span>}{words.caption}</p>}
  </div>
  {numbered && <ul className="sky-art-list" aria-hidden="true">{words.parts.map(([name], i) => <li key={name}><i>{i + 1}</i>{name}</li>)}</ul>}</>;
}

/** The first mission is the largest; a mission alone in its row fills it. */
const slotOf = (i, n) => (n === 1 || (i > 1 && i === n - 1 && i % 2 === 0) ? 'wide' : i > 1 ? 'half' : i ? 'side' : 'lead');

function Active({ program, summary, classes, calm, slot }) {
  const x = useSkylineText();
  const card = projectCard(courseOf(program, summary)), { status, stage } = card;
  const say = status.kind !== 'counted' ? x(status.kind) : card.finished ? x('finished') : null;
  const sessions = summary && !summary.unavailable && !summary.needsRecheck && summary.total ? x('sessions', { done: summary.done || 0, total: summary.total }) : null;
  const large = slot === 'lead' || slot === 'wide';
  return <article className="sky-active" data-slot={slot} data-over={(!calm && large && card.view === 'place') || undefined}>
    {!calm && <Cover words={card} labels={large} points />}
    <div className="sky-active-copy">
      {card.theme && <p className="sky-kicker">{card.theme}</p>}
      <h3>{card.title}</h3>
      {stage && <div className="sky-parts" aria-hidden="true">{card.stages.map((s) => <i key={s.id} className={s.state !== 'planned' ? 'is-on' : undefined} />)}</div>}
      <div className="sky-active-foot">
        <div>
          {stage && <p><strong>{x('stage', stage)}</strong> {stage.title}</p>}
          {say && <p>{say}</p>}{sessions && <p className="sky-soft">{sessions}</p>}
          {classes && <p className="sky-soft">{x('classMission', { name: classes.join(', ') })}</p>}
        </div>
        <a className="ls-primary" href={card.href}>{x(status.kind === 'unstarted' ? 'startMission' : card.finished || status.kind !== 'counted' ? 'open' : 'goMission')}<span className="ls-sr">: {card.title}</span><ArrowRight size={20} aria-hidden="true" /></a>
      </div>
    </div>
  </article>;
}

function MissionCard({ program, item, path, onToggle, calm }) {
  const x = useSkylineText();
  const words = missionWords(program), stages = program.phases?.length;
  return <li className="sky-pick">
    {!calm && <Cover words={words} lazy />}
    <div className="sky-pick-copy">
      {words.theme && <p className="sky-kicker">{words.theme}</p>}
      <h3>{words.title}</h3>
      {words.line && <p className="sky-soft">{words.line}</p>}
      {words.learn && <p><strong>{x('learn')}</strong> {words.learn}</p>}
      <div className="sky-pick-foot">
        <a className="sky-link" href={hrefFor.program(program.id)}>{x('exploreMission')}<span className="ls-sr">: {words.title}</span><ArrowRight size={18} aria-hidden="true" /></a>
        {stages > 0 && <span className="sky-soft">{x('stages', { n: stages })}</span>}
      </div>
    </div>
    <Save item={item} title={words.title} path={path} onToggle={onToggle} />
  </li>;
}

/** One line for anything in the catalogue: a mission, an activity or another website. */
function Row({ item, program, path, onToggle, onOpenActivity, calm }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const words = program && missionWords(program);
  const picture = calm ? null : words ? words.picture : item.source === 'activity' ? activityPicture(item.id) : null;
  const title = words?.title || item.title;
  const body = <>
    {picture ? <img src={picture} alt="" loading="lazy" width="148" height="96" />
      : <span className="sky-row-tile">{item.source === 'activity' ? <ActivityIcon id={item.id} size={56} iconSize={28} radius={16} /> : item.source === 'partner' ? <Globe size={30} aria-hidden="true" /> : <Rocket size={30} aria-hidden="true" />}</span>}
    <span className="sky-row-words"><strong>{title}</strong><span>{words?.line || item.description}</span>
      {item.source === 'partner' && <em>{[...item.facts, t('courses.opensOn', { host: item.host })].join(' · ')} <ExternalLink size={14} aria-hidden="true" /></em>}</span>
  </>;
  return <li className="sky-row">
    {item.source === 'activity' ? <button type="button" className="sky-row-main" onClick={() => onOpenActivity(item.id)}>{body}</button>
      : item.source === 'program' ? <a className="sky-row-main" href={hrefFor.program(item.id)}>{body}</a>
        : <a className="sky-row-main" href={item.url} target="_blank" rel="noopener noreferrer">{body}<span className="ls-sr">, {x('newSite')}</span></a>}
    <Save item={item} title={title} path={path} onToggle={onToggle} />
  </li>;
}

/** Only what Edmentum has reported. A missing figure is said in words, never shown as 0%. */
export function Academic({ edmentum, status, onRetry }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const portal = edmentum.data?.edmentumPortalUrl || PORTAL;
  const list = edmentum.data?.providerStatus === 'connected' ? edmentum.data.enrolledClasses || [] : [];
  return <section className="sky-block sky-academic" aria-labelledby="sky-academic">
    <Head id="sky-academic" title={x('academicCourses')} line={list.length ? x('edmentumLine') : null} />
    {edmentum.loading ? <p role="status">{t('common.loading')}</p>
      : list.length ? <ul>{list.map((course) => {
        const name = course.courseName || course.name;
        const facts = [Number.isFinite(course.progressPercent) ? x('progress', { n: course.progressPercent }) : x('noProgress'),
          course.activitiesCompleted != null && course.activitiesTotal != null && x('activitiesDone', { done: course.activitiesCompleted, total: course.activitiesTotal }),
          course.currentGrade != null && x('grade', { n: course.currentGrade })].filter(Boolean);
        return <li key={course.classId}><BookOpen size={22} aria-hidden="true" /><div><strong>{name}</strong><span>{facts.join(' · ')}</span></div>
          <button type="button" className="sky-link" onClick={() => openEdmentumLtiCourse(course, portal)}>{x('openCourse')}<span className="ls-sr">: {name}</span><ExternalLink size={16} aria-hidden="true" /></button></li>;
      })}</ul>
        : <ProviderStatusCard provider={t('courses.provider.edmentum')} status={status} onRetry={onRetry} />}
  </section>;
}

export function ProjectsPage({ uid, classIds, onJoined, joined, onOpenActivity, q, setQ, source, setSource, searching, results, counts,
  catalog, programs, continuing, summaries, byProgram, stats, saved, path, onToggleSave, edmentum, edStatus, onRetryEdmentum }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const calm = useDashboardPrefs(uid).prefs.calm;
  const byId = new Map(programs.map((p) => [p.id, p]));
  const going = new Set(continuing.map((p) => p.id));
  const of = (kind) => catalog.filter((item) => item.source === kind);
  const kept = saved.filter((item) => !(item.source === 'program' && going.has(item.id)));
  // The first two covers are large, so missions with new artwork come first. The sort goes once every mission has it.
  const picks = of('program').filter((item) => !going.has(item.id)).sort((a, b) => Boolean(missionWords(b).view) - Boolean(missionWords(a).view));
  const rows = (items) => <ul className="sky-rows">{items.map((item) => <Row key={item.key} item={item} program={item.source === 'program' ? byId.get(item.id) : null} path={path} onToggle={onToggleSave} onOpenActivity={onOpenActivity} calm={calm} />)}</ul>;

  return <main className="ls-shell sky-shell sky-page">
    <div className="sky-wrap">
      <div className="sky-top-row">
        <div className="sky-title"><h1>{x('chooseTitle')}</h1></div>
        <label className="sky-search"><Search size={20} aria-hidden="true" /><input type="search" aria-label={x('search')} placeholder={x('search')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="sky-chips" role="group" aria-label={t('courses.source.label')}>
        {['all', ...SOURCES].map((s) => <button key={s} type="button" aria-pressed={source === s} onClick={() => setSource(s)}>{t(`courses.source.${s}`)} <span>{counts[s]}</span></button>)}
      </div>

      {joined && <p className="ls-note" role="status">{joined.message}</p>}
      {uid && classIds.length === 0 && <JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} />}

      {searching ? <section className="sky-block" aria-labelledby="sky-results" aria-live="polite">
        <Head id="sky-results" title={`${t('courses.results')} (${results.length})`} />
        {results.length ? rows(results) : <p className="sky-quiet">{q.trim() ? t('courses.noMatch', { q: q.trim() }) : t('courses.noneInSource')}</p>}
      </section> : <>
        <section className="sky-block" aria-labelledby="sky-active">
          <Head id="sky-active" title={x('active')} line={stats.started !== '–' && stats.sessions !== '–' && stats.started > 0 ? x('progressShown', { started: stats.started, done: stats.sessions }) : null} />
          {continuing.length ? <div className="sky-actives">{continuing.map((p, i) => <Active key={p.id} slot={slotOf(i, continuing.length)} program={p} summary={summaries[p.id]} classes={byProgram[p.id]} calm={calm} />)}</div>
            : <p className="sky-quiet">{x('activeNone')}</p>}
        </section>

        {kept.length > 0 && <section className="sky-block" aria-labelledby="sky-saved"><Head id="sky-saved" title={x('saved')} />{rows(kept)}</section>}

        <section className="sky-block" aria-labelledby="sky-missions">
          <Head id="sky-missions" title={x('missions')} line={x('missionsLine')} />
          <ul className="sky-picks">{picks.map((item) => <MissionCard key={item.key} item={item} program={byId.get(item.id)} path={path} onToggle={onToggleSave} calm={calm} />)}</ul>
        </section>

        <div className="sky-pair">
          <a className="sky-door" href={hrefFor.pbl()}><Rocket size={24} aria-hidden="true" /><span><em>{x('term')}</em><strong>{TERM.theme}</strong><span>{TERM.drivingQuestion}</span></span><ArrowRight size={20} aria-hidden="true" /></a>
          <a className="sky-door" href={hrefFor.courseDiscovery()}><Compass size={24} aria-hidden="true" /><span><em>{x('findHelp')}</em><strong>{t('courses.discoverTitle')}</strong><span>{t('courses.discoverBody')}</span></span><ArrowRight size={20} aria-hidden="true" /></a>
          <a className="sky-door" href={hrefFor.homeSearch()}><Search size={24} aria-hidden="true" /><span><strong>{t('nav.searchPrograms')}</strong></span><ArrowRight size={20} aria-hidden="true" /></a>
        </div>

        <section className="sky-block" aria-labelledby="sky-quick">
          <Head id="sky-quick" title={x('quick')} line={x('quickLine')} />
          {/* Junior Explorers is for ages 6 to 11; search still finds it. */}
          {rows(of('activity').filter((item) => item.id !== 'junior'))}
        </section>

        <Academic edmentum={edmentum} status={edStatus} onRetry={onRetryEdmentum} />

        <section className="sky-block" aria-labelledby="sky-partners">
          <Head id="sky-partners" title={x('partners')} line={t('courses.partnersNote')} />
          {rows(of('partner'))}
        </section>
      </>}
    </div>
  </main>;
}
