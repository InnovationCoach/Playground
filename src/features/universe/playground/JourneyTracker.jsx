import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, CloudLightning, FlaskConical, LayoutGrid, Lock, Rocket, Users } from 'lucide-react';
import { STORM_PASS_SCORE, bestStorm, galaxyProgress, getCharacter, journeyPlanet } from './journey.js';
import { galaxyInfo, missionById } from './crewMissions.js';
import { JourneyCharacter } from './JourneyCharacter.jsx';
import './journey.css';

const STEP_ICON = { lab: FlaskConical, storm: CloudLightning, crew: Users };

/**
 * The mission card on the planet: the steps of the galaxy being played, in order,
 * with one clear next action. Later steps stay locked until the one before is done.
 */
export function JourneyTracker({ state, galaxyId, galaxyName, planetName, onPlanet = false, canStorm = false, onLab, onStorm, onFly, onCrew, onDashboard }) {
  const [open, setOpen] = useState(true);
  const progress = galaxyProgress(state, galaxyId);
  const planetId = journeyPlanet(galaxyId);
  const mission = missionById(galaxyInfo(galaxyId)?.missionId);
  const best = bestStorm(state, planetId);
  const character = getCharacter(state);

  const action = (step) => {
    if (step.id === 'lab') return <button type="button" className="jy-go" onClick={onLab}><FlaskConical size={14} aria-hidden="true" /> Set up the lab</button>;
    if (step.id === 'storm') {
      return onPlanet && canStorm
        ? <button type="button" className="jy-go" onClick={onStorm}><CloudLightning size={14} aria-hidden="true" /> Start the storm test</button>
        : <button type="button" className="jy-go" onClick={onFly}><Rocket size={14} aria-hidden="true" /> Land on {planetName}</button>;
    }
    return <button type="button" className="jy-go" onClick={onCrew}><Users size={14} aria-hidden="true" /> Start the crew mission</button>;
  };

  return (
    <aside className={`jy-tracker${open ? '' : ' is-closed'}`} aria-labelledby="jy-tracker-h">
      <header className="jy-tracker-head">
        {character && <JourneyCharacter character={character} size={36} />}
        <div>
          <span className="jy-eyebrow">{galaxyName} · {progress.doneCount} of {progress.total} done</span>
          <h3 id="jy-tracker-h">{mission?.title} on {planetName}</h3>
        </div>
        <button type="button" className="jy-icon" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Hide mission steps' : 'Show mission steps'}>
          {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
        </button>
      </header>
      {open && (
        <>
          <ol className="jy-list">
            {progress.steps.map((step, i) => {
              const Icon = STEP_ICON[step.id];
              const isNext = progress.next?.id === step.id;
              return (
                <li key={step.id} className={step.done ? 'is-done' : isNext ? 'is-next' : 'is-locked'}>
                  <span className="jy-num" aria-hidden="true">{step.done ? <Check size={13} /> : step.open ? i + 1 : <Lock size={12} />}</span>
                  <div>
                    <strong><Icon size={14} aria-hidden="true" /> {step.title}</strong>
                    <span className="jy-hint">
                      {step.done ? 'Done.' : step.open ? step.hint : 'Opens when the step before is done.'}
                      {step.id === 'storm' && best !== null && ` Best score: ${best} (pass: ${STORM_PASS_SCORE}).`}
                    </span>
                    {isNext && action(step)}
                  </div>
                </li>
              );
            })}
          </ol>
          {progress.complete && <p className="jy-done" role="status">Galaxy done! The next galaxy is open.</p>}
          <button type="button" className="jy-link" onClick={onDashboard}><LayoutGrid size={14} aria-hidden="true" /> All galaxies</button>
        </>
      )}
    </aside>
  );
}
