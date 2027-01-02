/**
 * What the learner has finished, in their own Portfolio: wins, readiness for the showcase and
 * badges. It came from the earlier dashboard, with the same records and rules. Only the owner
 * sees it: it names goals, which a portfolio never shows to anyone else.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, Circle, CircleCheck, Lock } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { apiRequest } from '../../services/api/apiClient.js';
import { buildAchievements, topWins } from '../dashboard/achievements.js';
import { badgeStatus, dayKey, goalSummary, loadSignals, streakDays } from '../dashboard/dashboardModel.js';
import { deviceStorage, logVisit, useCloudProject } from '../dashboard/dashboardStore.js';
import { useLearningCourses } from '../dashboard/useLearningCourses.js';
import { newerProject } from '../dashboard/useNextAction.js';
import { useUniverseProgress, WIN_ICONS } from '../dashboard/Wins.jsx';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { PHASES } from '../pbl/content/pblModel.js';
import { readiness } from '../pbl/engine/pblProject.js';
import { CompetencyChips } from '../pbl/ProjectJourney.jsx';
import { useSkylineText } from './skylineText.js';

const MAX_WINS = 12;

/** What a coach has confirmed or reviewed. Null until the answer, so nothing looks empty too early. */
function useCoachWork(uid) {
  const [work, setWork] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.allSettled([apiRequest('GET', '/api/submissions/mine'), apiRequest('GET', '/api/universe/missions/submissions/mine')]).then(([handedIn, missions]) => {
      if (!live) return;
      const approved = (handedIn.value?.items || []).filter((s) => s.status === 'approved');
      setWork({ failed: handedIn.status === 'rejected', verified: new Set(approved.flatMap((s) => s.verifiedCompetencies || [])).size,
        reviewed: (missions.value?.submissions || []).filter((s) => s.reviewedAt).length });
    });
    return () => { live = false; };
  }, [uid]);
  return work;
}

export function MyProgress({ uid, classIds = [], activeProgramId = null }) {
  const cloud = useCloudProject(uid);
  const [signals] = useState(() => { logVisit(uid, dayKey(new Date())); return loadSignals(uid, deviceStorage()); });
  const project = newerProject(signals.project, cloud);
  const { plan, loaded, loadFailed } = useGoalPlan(uid);
  const courses = useLearningCourses(uid, classIds, activeProgramId);
  const universe = useUniverseProgress(uid, false);
  const coach = useCoachWork(uid);
  const wins = useMemo(() => topWins(buildAchievements({ universe, plan, courses: courses.courses, project, reviewed: coach?.reviewed, verified: coach?.verified }), MAX_WINS), [universe, plan, courses.courses, project, coach]);
  const badges = badgeStatus({ started: signals.started, goals: goalSummary(plan), project, streak: streakDays(signals.visits, signals.today) });
  const partly = loadFailed || coach?.failed || universe?.unavailable || courses.state === 'error' || courses.warnings.length > 0 || courses.courses.some((c) => c.progressUnavailable);
  return <>
    <Wins wins={wins} loading={!loaded || !coach || courses.state === 'loading'} partly={Boolean(partly)} />
    <Ready project={project} />
    <Badges badges={badges} loading={!loaded} />
  </>;
}

function Wins({ wins, loading, partly }) {
  const x = useSkylineText();
  return <section className="sky-block sky-wins" aria-labelledby="sky-wins">
    <div className="sky-head"><h2 id="sky-wins">{x('wins')}</h2><span className="sky-soft sky-only-you"><Lock size={17} aria-hidden="true" />{x('onlyYou')}</span></div>
    {wins.length > 0 && <ul>{wins.map((win) => { const Icon = WIN_ICONS[win.kind];
      return <li key={win.id}><a className="sky-make" href={win.href}><Icon size={24} aria-hidden="true" /><span><strong>{win.title}</strong><span>{win.detail}</span></span><ArrowRight size={18} aria-hidden="true" /></a></li>; })}</ul>}
    {loading ? <p className="sky-soft" role="status">{x('winsLoading')}</p>
      : partly ? <p className="ls-note ls-note-warn" role="status">{x('winsPartly')}</p>
        : !wins.length && <p className="sky-quiet">{x('winsNone')}</p>}
  </section>;
}

function Badges({ badges, loading }) {
  const x = useSkylineText();
  const earned = badges.filter((b) => b.earned);
  return <section className="sky-block sky-badges" aria-labelledby="sky-badges">
    <div className="sky-head"><h2 id="sky-badges">{x('badges')}</h2>{!loading && <span className="sky-soft">{x('badgesEarned', { done: earned.length, total: badges.length })}</span>}</div>
    {loading ? <p className="sky-soft" role="status">{x('badgesLoading')}</p> : <>
      <ul>{[...earned, ...badges.filter((b) => !b.earned)].map((b) => <li key={b.id} data-earned={b.earned || undefined}>
        {b.earned ? <Award size={24} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}<span><strong>{b.label}</strong><span>{b.earned ? x('badgeEarned') : b.hint}</span></span></li>)}</ul>
      <p className="sky-soft">{x('badgesDevice')}</p></>}
  </section>;
}

function Ready({ project }) {
  const x = useSkylineText();
  const ready = project?.updatedAt ? readiness(project) : null;
  const entries = Array.isArray(project?.evidence) ? project.evidence : [];
  const entryCount = entries.length;
  const stageTitle = (id) => PHASES.find((p) => p.id === id)?.title || id;
  return <>
    {entryCount > 0 && (
      <section className="sky-block sky-pbl-work" aria-labelledby="sky-project-work">
        <div className="sky-head">
          <h2 id="sky-project-work">From your projects</h2>
          <a className="sky-link" href={hrefFor.journey()}>Open Portfolio Maker<ArrowRight size={18} aria-hidden="true" /></a>
        </div>
        <ul className="sky-pbl-entries">
          {entries.slice(0, 6).map((entry) => (
            <li key={entry.id} className="sky-pbl-entry">
              <div className="sky-pbl-meta">
                <span>{entry.programTitle || 'Project'}</span>
                <span className="sky-pbl-stage">{stageTitle(entry.phase)}</span>
              </div>
              <h4>{entry.title}</h4>
              {entry.body && <p>{entry.body.length > 160 ? `${entry.body.slice(0, 157)}…` : entry.body}</p>}
              {entry.competencies?.length > 0 && <CompetencyChips ids={entry.competencies} />}
            </li>
          ))}
        </ul>
      </section>
    )}
    <section className="sky-ready" aria-labelledby="sky-ready">
      <div><h2 id="sky-ready">{x('showcase')}</h2>
        {ready ? <><div className="sky-parts" aria-hidden="true">{ready.checks.map((c) => <i key={c.id} className={c.ok ? 'is-on' : undefined} />)}</div><p>{x('ready', ready)}</p></> : <p>{x('readyNone')}</p>}
        {entryCount > 0 && <p className="sky-soft">{entryCount} project {entryCount === 1 ? 'entry' : 'entries'} with competencies saved in Portfolio Maker</p>}</div>
      <div className="sky-ready-links">
        <a className="sky-link" href={ready ? hrefFor.pbl('portfolio') : hrefFor.pbl()}>{x(!ready ? 'start' : ready.done < ready.total ? 'missing' : 'allReady')}<ArrowRight size={18} aria-hidden="true" /></a>
        <a className="sky-link" href={hrefFor.journey()}>{x('maker')}<ArrowRight size={18} aria-hidden="true" /></a>
      </div>
      {ready && <details className="sky-ready-parts"><summary>{x('readyParts')}</summary>
        <ul>{ready.checks.map((c) => <li key={c.id} data-done={c.ok || undefined}>{c.ok ? <CircleCheck size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}<span>{c.label}<span className="ls-sr"> {x(c.ok ? 'partDone' : 'partMissing')}</span></span></li>)}</ul>
      </details>}
    </section>
  </>;
}
