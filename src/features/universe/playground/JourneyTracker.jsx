import { Fragment, useState } from 'react';
import { Check, ChevronDown, ChevronUp, CloudLightning, Compass, FlaskConical, GraduationCap, Hammer, LayoutGrid, Lock, Rocket, Sigma, Users } from 'lucide-react';
import { STORM_PASS_SCORE, bestStorm, electiveProgress, galaxyProgress, getCharacter, journeyPlanet, roleForGalaxy } from './journey.js';
import { MISSION_DOMAINS } from './planetMissions.js';
import { galaxyInfo, missionById, roleById } from './crewMissions.js';
import { JourneyCharacter } from './JourneyCharacter.jsx';
import { missionMathsById } from './journeyMaths.js';
import { academyLock, lessonsForStep, lessonsToDo } from './missionAcademy.js';
import './journey.css';
import './missionAcademy.css';

const STEP_ICON = { lab: FlaskConical, storm: CloudLightning, crew: Users };

/** A small coloured badge for a mission's subject domain. */
export function DomainBadge({ domain }) {
  if (!MISSION_DOMAINS[domain]) return null;
  return <span className={`jy-domain is-${domain}`}>{MISSION_DOMAINS[domain]}</span>;
}

/**
 * The mission card on the planet: the steps of the galaxy being played, in order, with one clear
 * next action. The core steps (lab, storm, crew) come first, then the planet missions. Later steps
 * stay locked until the one before is done. Finished and locked steps take one line.
 */
export function JourneyTracker({ state, galaxyId, galaxyName, planetName, onPlanet = false, canStorm = false,
  onLab, onStorm, onFly, onCrew, onMaths, onMission, onBuildMission, onDashboard, onAcademy, crowded = false }) {
  // Folded to its header while another card (the planet's arrival card) shares the corner, until the learner opens it.
  const [openPref, setOpen] = useState(null);
  const open = openPref ?? !crowded;
  const progress = galaxyProgress(state, galaxyId);
  const planetId = journeyPlanet(galaxyId);
  const crewMission = missionById(galaxyInfo(galaxyId)?.missionId);
  const best = bestStorm(state, planetId);
  const character = getCharacter(state);
  const next = progress.next;
  const planetSteps = progress.steps.filter((s) => s.kind === 'planet');
  const firstPlanet = planetSteps[0]?.id;
  const heading = next?.kind === 'planet' ? next.title : crewMission?.title;
  const roleId = roleForGalaxy(state, galaxyId);
  const role = roleById(roleId);
  const electives = electiveProgress(state, galaxyId, roleId);

  const action = (step) => {
    if (step.kind === 'planet') {
      if (!step.maths) {
        return <button type="button" className="jy-go" onClick={() => onMission?.(step.id)}><Sigma size={14} aria-hidden="true" /> {step.solvedSteps ? 'Go on with the mission' : 'Start the mission'}</button>;
      }
      return <button type="button" className="jy-go" onClick={() => onBuildMission?.(step.build)}><Hammer size={14} aria-hidden="true" /> Build it on your base</button>;
    }
    if (step.activity && !step.maths) {
      return <button type="button" className="jy-go" onClick={() => onMaths?.(step.mathsId, step.title)}><Sigma size={14} aria-hidden="true" /> Solve the mission maths</button>;
    }
    if (step.id === 'lab') return <button type="button" className="jy-go" onClick={onLab}><FlaskConical size={14} aria-hidden="true" /> Set up the lab</button>;
    if (step.id === 'storm') {
      return onPlanet && canStorm
        ? <button type="button" className="jy-go" onClick={onStorm}><CloudLightning size={14} aria-hidden="true" /> Start the storm test</button>
        : <button type="button" className="jy-go" onClick={onFly}><Rocket size={14} aria-hidden="true" /> Land on {planetName}</button>;
    }
    return <button type="button" className="jy-go" onClick={onCrew}><Users size={14} aria-hidden="true" /> Start the crew mission</button>;
  };

  /** The lessons to take before this step. The mission button appears once they are done. */
  const locked = (stepId) => Boolean(onAcademy) && academyLock(state, galaxyId, stepId).length > 0;
  const academy = (step) => {
    const lessons = lessonsForStep(galaxyId, step.id);
    if (!onAcademy || !lessons.length) return null;
    const left = lessonsToDo(state, galaxyId, step.id).length;
    return (
      <div className={`jy-academy${left ? '' : ' is-ready'}`}>
        <span className="jy-hint">{left ? locked(step.id) ? `Finish ${left} lesson${left === 1 ? '' : 's'} to open this mission.` : `${left} lesson${left === 1 ? '' : 's'} can help with this mission.` : 'Academy lessons done. You are ready.'}</span>
        <button type="button" className={left ? 'jy-go' : 'jy-link'} onClick={() => onAcademy(step.id)}><GraduationCap size={14} aria-hidden="true" /> {left ? 'Go to Mission Academy' : 'Review the lessons'}</button>
      </div>
    );
  };

  const hintFor = (step) => {
    if (step.done) return 'Done.';
    if (!step.open) return 'Opens when the step before is done.';
    if (step.kind === 'planet') {
      if (step.maths) return 'Maths done. Now build it on your base.';
      return `${step.hint} Maths: ${step.solvedSteps} of ${step.totalSteps} steps solved.`;
    }
    return step.activity ? 'Done. Now solve the mission maths.' : step.hint;
  };

  return (
    <aside className={`jy-tracker${open ? '' : ' is-closed'}`} aria-labelledby="jy-tracker-h">
      <header className="jy-tracker-head">
        {character && <JourneyCharacter character={character} size={36} />}
        <div>
          <span className="jy-eyebrow">{galaxyName} · {progress.doneCount} of {progress.total} done</span>
          <h3 id="jy-tracker-h">{heading} on {planetName}</h3>
        </div>
        <button type="button" className="jy-icon" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Hide mission steps' : 'Show mission steps'}>
          {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
        </button>
      </header>
      {open && (
        <>
          <ol className="jy-list">
            {progress.steps.map((step, i) => {
              const Icon = step.kind === 'planet' ? Compass : STEP_ICON[step.id];
              const isNext = next?.id === step.id;
              const maths = step.mathsId ? missionMathsById(step.mathsId) : null;
              return (
                <Fragment key={step.id}>
                  {step.id === firstPlanet && <li className="jy-group" aria-hidden="true">Planet missions · {planetSteps.filter((s) => s.done).length} of {planetSteps.length}</li>}
                  <li className={`${step.done ? 'is-done' : isNext ? 'is-next' : 'is-locked'}${isNext ? '' : ' is-compact'}`}>
                    <span className="jy-num" aria-hidden="true">{step.done ? <Check size={13} /> : step.open ? i + 1 : <Lock size={12} />}</span>
                    <div>
                      <strong><Icon size={14} aria-hidden="true" /> {step.title}</strong>
                      {step.kind === 'planet' && (step.domain || (role && step.recommendedRoles?.includes(roleId))) && <span className="jy-tags"><DomainBadge domain={step.domain} />{role && step.recommendedRoles?.includes(roleId) && <span className="jy-rec">Recommended for your role</span>}</span>}
                      <span className="jy-hint">
                        {hintFor(step)}
                        {step.id === 'storm' && best !== null && ` Best score: ${best} (pass: ${STORM_PASS_SCORE}).`}
                      </span>
                      {isNext && maths && (
                        <span className={`jy-maths${step.maths ? ' is-done' : ''}`}>
                          {step.maths ? <Check size={12} aria-hidden="true" /> : <Sigma size={12} aria-hidden="true" />}
                          Maths: {maths.title} ({maths.grade}){step.maths ? ' · solved' : step.activity ? ' · to do now' : ' · after this step'}
                        </span>
                      )}
                      {isNext && academy(step)}
                      {isNext && !locked(step.id) && action(step)}
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
          {electives.length > 0 && (
            <section className="jy-electives" aria-labelledby="jy-el-h">
              <h4 id="jy-el-h">Extra tracks{role ? ` · ${role.name} picks first` : ''}</h4>
              <p className="jy-hint">Optional. They never hold up the journey.</p>
              <ul>
                {electives.map((e) => (
                  <li key={e.id} className={`${e.done ? 'is-done' : ''}${e.recommended ? ' is-rec' : ''}`}>
                    <span className="jy-tags"><DomainBadge domain={e.domain} />{e.recommended && <span className="jy-rec">Recommended for your role</span>}</span>
                    <strong>{e.title}</strong>
                    <span className="jy-hint">{e.grade} · {e.done ? 'Done' : `${e.solvedSteps} of ${e.totalSteps} steps`}</span>
                    {!e.done && !locked(e.id) && <button type="button" className="jy-go is-small" onClick={() => onMission?.(e.id)}><Sigma size={13} aria-hidden="true" /> {e.solvedSteps ? 'Go on' : 'Start'}</button>}
                    {!e.done && onAcademy && lessonsToDo(state, galaxyId, e.id).length > 0 && <button type="button" className="jy-link" onClick={() => onAcademy(e.id)}><GraduationCap size={13} aria-hidden="true" /> {locked(e.id) ? 'Learn first to open' : 'Review the lesson'}</button>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {progress.complete && <p className="jy-done" role="status">Every mission on {planetName} is done! The next galaxy is open.</p>}
          {onAcademy && <button type="button" className="jy-link" onClick={() => onAcademy(null)}><GraduationCap size={14} aria-hidden="true" /> Mission Academy syllabus</button>}
          <button type="button" className="jy-link" onClick={onDashboard}><LayoutGrid size={14} aria-hidden="true" /> All galaxies</button>
        </>
      )}
    </aside>
  );
}
