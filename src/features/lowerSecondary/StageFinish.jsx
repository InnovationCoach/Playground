import { ArrowRight, Check } from 'lucide-react';
import { sectionHref } from './lowerSecondaryModel.js';
import { ArrowLink } from './common.jsx';
import { useExplorerText } from './explorerText.js';
import { sceneFor, shortStage, trailPoint } from './missionScene.js';
import { markSeen } from './stageFinish.js';

/** One marker in the scene for each finished stage. Decoration: the words say the same. */
function Trail({ programId, finish }) {
  return <svg className="ls-trail" viewBox="0 0 2400 1200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
    {finish.done.map((n) => {
      const [cx, cy] = trailPoint(programId, n / finish.total);
      return <g key={n} transform={`translate(${cx} ${cy})`}><g className={n === finish.number ? 'is-new' : undefined}>
        <circle r="30" /><path d="M-13 1l9 9 17-19" />
      </g></g>;
    })}
  </svg>;
}

/**
 * My Day after a learner finishes a stage. The main button is still the one next
 * action used everywhere; opening it, or their work, puts this screen away.
 */
export function StageFinish({ uid, name, finish, next, calm, journey }) {
  const x = useExplorerText();
  const { course, stage, whole } = finish, project = course.program.title;
  const done = () => markSeen(uid, course);
  const sessions = (stage.sessions || []).filter((session) => session.title);
  return <section className="ls-hero ls-mission ls-finish" aria-labelledby="ls-hero-title" aria-busy={!!next.loading}>
    <div className="ls-mission-scene">
      {!calm && <div className="ls-finish-art"><img className="ls-mission-art" src={sceneFor(course.program.id)} alt="" width="2400" height="1200" /><Trail programId={course.program.id} finish={finish} /></div>}
      <div className="ls-mission-copy">
        <h1 tabIndex={-1}>{name ? x('hiName', { name }) : x('hi')}</h1>
        <p className="ls-mission-source"><Check size={16} aria-hidden="true" />{whole ? x('finishAll', { total: finish.total }) : x('finishStage', { n: finish.number, total: finish.total })}</p>
        <div className="ls-mission-words" aria-live="polite">
          <h2 id="ls-hero-title">{x('finishTitle', { stage: whole ? project : shortStage(stage.title) })}</h2>
          <p>{x(whole ? 'finishAllText' : 'finishText')}</p>
        </div>
        {!next.loading && next.title && <p className="ls-hero-step">{x('finishNext', { next: next.title })}</p>}
        <div className="ls-hero-actions">
          {next.href && <ArrowLink className="ls-primary" href={next.href} onClick={done}>{next.action}</ArrowLink>}
          <a className="ls-finish-work" href={sectionHref('portfolio')} onClick={done}>{x('finishWork')}<ArrowRight size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </div>
    <div className="ls-mission-more">
      {!whole && sessions.length > 0 && <div className="ls-finish-did"><h3>{x('finishDid')}</h3><ul>{sessions.map((session) => <li key={session.sessionNumber}><Check size={18} aria-hidden="true" />{session.title}</li>)}</ul></div>}
      {journey}
    </div>
  </section>;
}
