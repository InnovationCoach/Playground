import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Rocket } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { programJourney } from '../dashboard/learningGuidance.js';
import { NextActionDetails, goToJoinPanel, useLocalNext } from '../dashboard/NextActionCard.jsx';
import { nextActionFor } from '../dashboard/useNextAction.js';
import { courseStatus } from './lowerSecondaryModel.js';
import { ArrowLink } from './common.jsx';
import { useExplorerText } from './explorerText.js';
import { missionCourse, sceneFor, shortStage } from './missionScene.js';
import { StageFinish } from './StageFinish.jsx';
import { newFinish, readSeen, rememberNewProjects } from './stageFinish.js';

/** The project's own stages. On a phone the full list opens on request. */
function Journey({ course }) {
  const x = useExplorerText();
  const [open, setOpen] = useState(false);
  const { stages } = programJourney(course);
  if (!stages.length) return null;
  const at = stages.findIndex((stage) => stage.state === 'current');
  return <div className="ls-voyage">
    <h3>{x('journey', { project: course.program.title })}</h3>
    {at >= 0 && <p className="ls-voyage-now">{x('stageOf', { n: at + 1, total: stages.length })}</p>}
    <ol className={open ? 'is-open' : undefined} id="ls-voyage-stages">{stages.map((stage) => <li key={stage.id} className={`is-${stage.state}`} aria-current={stage.state === 'current' ? 'step' : undefined}>
      <span className="ls-voyage-dot" aria-hidden="true">{stage.state === 'done' && <Check size={13} strokeWidth={3} />}</span>
      <span>{shortStage(stage.title)}{stage.state === 'done' && <span className="ls-sr">, {x('stageDone')}</span>}</span>
    </li>)}</ol>
    {stages.length > 1 && <button type="button" className="ls-voyage-toggle" aria-expanded={open} aria-controls="ls-voyage-stages" onClick={() => setOpen((v) => !v)}>
      {x(open ? 'stagesHide' : 'stagesShow')}<ChevronDown className="ls-chev" size={16} aria-hidden="true" />
    </button>}
  </div>;
}

/**
 * My Day opens on the learner's mission: one scene, one next action, one main
 * button. The action is the one Home, My Dashboard and Goals show. The scene is
 * decoration: it carries no information, and calm view doesn't load it.
 */
export function MissionHero({ uid, name, goals, courses, project, submissions, classIds, calm }) {
  const x = useExplorerText();
  const next = useLocalNext(nextActionFor({ plan: goals.plan, goalsLoaded: goals.loaded, data: courses, submissions, project, classIds }));
  const target = courses.courses.find((item) => next.href === hrefFor.program(item.program.id, 'plan'));
  const status = target ? courseStatus(target) : null;
  const course = missionCourse(courses.courses, target);
  const ready = !!uid && courses.state === 'ready';
  const finish = useMemo(() => (ready ? newFinish(courses.courses, readSeen(uid)) : null), [ready, uid, courses.courses]);
  useEffect(() => { if (ready) rememberNewProjects(uid, courses.courses); }, [ready, uid, courses.courses]);
  if (finish) return <StageFinish uid={uid} name={name} finish={finish} next={next} calm={calm} journey={<Journey course={finish.course} />} />;
  return <section className="ls-hero ls-mission" aria-labelledby="ls-hero-title" aria-busy={!!next.loading}>
    <div className="ls-mission-scene">
      {/* Hold the space until the project is known, so no other project's scene loads or shows first. */}
      {!calm && courses.state === 'loading' && <div className="ls-mission-art" />}
      {!calm && courses.state !== 'loading' && <img className="ls-mission-art" src={sceneFor(course?.program.id)} alt="" width="2400" height="1200" />}
      <div className="ls-mission-copy">
        <h1 tabIndex={-1}>{name ? x('hiName', { name }) : x('hi')}</h1>
        {next.source && <p className="ls-mission-source"><Rocket size={16} aria-hidden="true" />{next.source}</p>}
        <div className="ls-mission-words" aria-live="polite"><h2 id="ls-hero-title">{next.title}</h2><p>{next.body}</p></div>
        {status?.kind === 'counted' && <p className="ls-hero-step">{x('sessionsDone', { done: status.done, total: status.total })}</p>}
        {next.href && <div className="ls-hero-actions"><ArrowLink className="ls-primary" href={next.href} onClick={(event) => goToJoinPanel(event, next)}>{next.action}</ArrowLink></div>}
      </div>
    </div>
    <div className="ls-mission-more"><NextActionDetails next={next} />{course && <Journey course={course} />}</div>
  </section>;
}
