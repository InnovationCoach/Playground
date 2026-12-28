import { ArrowRight, CheckCircle2, Compass, Pencil, Rocket } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { JoinClassPanel } from '../enrolment/JoinClassPanel.jsx';
import '../enrolment/joinPanel.css';
import { checkedToday, todayItems } from '../goals/goalPlan.js';
import { programJourney } from '../dashboard/learningGuidance.js';
import { sectionHref, WORLDS } from './lowerSecondaryModel.js';
import { ArrowLink, CoachFeedback, PageTitle } from './common.jsx';
import { MissionHero } from './MissionHero.jsx';
import { useExplorerText } from './explorerText.js';
import { DesignIsland, DiscoveryArt, ReflectArt, ScienceIsland, TechnologyIsland } from './illustrations.jsx';

const ISLANDS = { science: ScienceIsland, design: DesignIsland, technology: TechnologyIsland };

function NextSteps({ courses }) {
  const x = useExplorerText();
  const journey = courses.courses[0] ? programJourney(courses.courses[0]) : null;
  const evidence = journey?.evidence;
  const steps = [
    { id: 'explore', tone: 'mint', Icon: Compass, title: x('explore'), text: x('exploreText'), href: hrefFor.homeSearch() },
    { id: 'create', tone: 'lilac', Icon: Pencil, title: x('create'), text: evidence ? x('collect', { evidence }) : x('createText'), href: evidence ? hrefFor.program(courses.courses[0].program.id, 'plan') : hrefFor.portfolio() },
    { id: 'reflect', tone: 'peach', Art: ReflectArt, title: x('reflect'), text: x('reflectText'), href: sectionHref('portfolio') }
  ];
  return <section className="ls-card ls-steps" aria-labelledby="ls-steps-title">
    <h2 id="ls-steps-title">{x('more')}</h2>
    <ul>{steps.map(({ id, tone, Icon, Art, title, text, href }) => <li key={id}><a className={`ls-step ls-tone-${tone}`} href={href}>
      <span className="ls-step-art">{Art ? <Art /> : <Icon size={34} aria-hidden="true" />}</span>
      <span className="ls-step-copy"><strong>{title}</strong><span>{text}</span></span>
      <span className="ls-step-go"><ArrowRight size={18} aria-hidden="true" /></span>
    </a></li>)}</ul>
  </section>;
}

/** What is already finished today. An empty day is described, never counted against the learner. */
function DoneToday({ goals }) {
  const x = useExplorerText();
  const ticked = checkedToday(goals.plan), done = todayItems(goals.plan).filter((item) => ticked.has(item.id));
  if (!goals.loaded) return null;
  return <section className="ls-card ls-done-today" aria-labelledby="ls-done-title">
    <h2 id="ls-done-title">{x('done')}</h2>
    {done.length ? <ul>{done.map((item) => <li key={item.id}><CheckCircle2 size={20} aria-hidden="true" />{item.text}</li>)}</ul>
      : <p className="ls-muted">{x('doneNone')}</p>}
    {done.length > 0 && <ArrowLink href={sectionHref('learning')}>{x('plan')}</ArrowLink>}
  </section>;
}

function UniverseStrip() {
  const x = useExplorerText();
  return <section className="ls-card ls-strip" aria-labelledby="ls-strip-title">
    <div className="ls-strip-head"><h2 id="ls-strip-title">{x('universe')}</h2><p>{x('stripText')}</p><ArrowLink href={sectionHref('universe')}>{x('stripGo')}</ArrowLink></div>
    <ul>{WORLDS.map((world) => { const Island = ISLANDS[world.id]; return <li key={world.id}><a href={sectionHref('universe')} aria-label={`${x(world.id)}: ${world.destination}`}><span className="ls-strip-art"><Island /></span><span className={`ls-pill ls-pill-${world.id}`}>{x(world.id)}</span></a></li>; })}</ul>
  </section>;
}

export function DashboardPage({ uid, name, classIds, onJoined, goals, courses, project, submissions, calm }) {
  return <div className="ls-page ls-dash">
    <div className="ls-dash-main">
      <MissionHero uid={uid} name={name} calm={calm} goals={goals} courses={courses} project={project} submissions={submissions} classIds={classIds} />
      {uid && classIds.length === 0 && <JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} />}
    </div>
    <div className="ls-dash-side"><DoneToday goals={goals} /><CoachFeedback submissions={submissions} limit={1} /></div>
    {/* Calm view keeps to the next step; both places stay in the menu. */}
    {!calm && <><NextSteps courses={courses} /><UniverseStrip /></>}
  </div>;
}

export function PrimaryDashboardPage({ name }) {
  return <div className="ls-page">
    <PageTitle title={name ? `Hi, ${name}` : 'Hi'} subtitle="Small steps. Big possibilities." />
    <section className="ls-card ls-hero" aria-labelledby="ls-hero-title">
      <div className="ls-hero-copy"><h2 id="ls-hero-title">Junior Explorers</h2><p>Your hands-on investigations are ready when you are.</p>
        <div className="ls-hero-actions"><ArrowLink className="ls-primary" href={sectionHref('learning')}>Open My Quest</ArrowLink></div></div>
      <div className="ls-hero-art"><DiscoveryArt /></div>
    </section>
    <UniverseStrip />
  </div>;
}
