import { useEffect, useRef } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Compass, Cpu, FlaskConical, Lightbulb, Palette, Radio, Rocket, SkipForward, Users, Wrench } from 'lucide-react';
import { canGoBack, speakerFor, visiblePanels } from './storyModel.js';
import { SceneArt } from './SceneArt.jsx';
import { ROLE_COLORS } from '../missionStage3d.jsx';
import './story.css';

const ICON = { engineer: Wrench, scientist: FlaskConical, technologist: Cpu, designer: Palette, navigator: Compass, envoy: Users };
const STAGE_LABEL = {
  briefing: 'Mission briefing', discovery: 'Emergency', investigation: 'Investigation', roles: 'Your roles',
  collaboration: 'Crew at work', decision: 'Crew decision', consequence: 'What happens', conclusion: 'Mission complete'
};

function Avatar({ who, speaker }) {
  const Icon = speaker.roleId ? ICON[speaker.roleId] : Radio;
  const color = speaker.roleId ? ROLE_COLORS[speaker.roleId] : '#94a3b8';
  return <span className="sp-avatar" style={{ '--c': color }} aria-hidden="true">{Icon ? <Icon size={16} /> : who[0]}</span>;
}

function ComicPanel({ panel, mood, crew, cast, motion, index }) {
  return (
    <figure className="sp-panel" style={{ '--i': index }}>
      <span className="cd-sr">{panel.alt}</span>
      <SceneArt mood={panel.mood || mood} motion={motion} />
      {panel.narrator && <p className="sp-caption">{panel.narrator}</p>}
      {panel.sfx && <span className="sp-sfx" aria-hidden="true">{panel.sfx}</span>}
      {panel.dialogue?.length > 0 && (
        <div className="sp-bubbles">
          {panel.dialogue.map((d, i) => {
            const sp = speakerFor(d.who, crew, cast);
            return (
              <p key={i} className="sp-line">
                <Avatar who={d.who} speaker={sp} />
                <span className="sp-bubble" style={{ '--c': sp.roleId ? ROLE_COLORS[sp.roleId] : '#94a3b8' }}>
                  <strong>{sp.name}</strong> {d.line}
                </span>
              </p>
            );
          })}
        </div>
      )}
    </figure>
  );
}

/**
 * Shows one story scene as comic panels with a clear Next button.
 * Scoring never happens here: `onAdvance` hands the scene's gate back to the Crew Deck.
 */
export function StoryPlayer({ story, at, crew = [], motion = true, onAdvance, onBack, onSkip, won = false }) {
  const scene = story.scenes[at.sceneId];
  const headRef = useRef(null);
  useEffect(() => { headRef.current?.focus(); }, [at.sceneId]);
  if (!scene) return null;
  const panels = visiblePanels(scene, at.decisions);
  const n = scene.next || {};
  const first = at.sceneId === story.start && at.history.length === 0;
  const nextLabel = n.gate === 'roles' ? <>Start your tasks <ChevronRight size={14} aria-hidden="true" /></>
    : n.gate === 'result' ? <><Rocket size={14} aria-hidden="true" /> See what happens</>
      : n.end === 'success' ? <>See your crew’s results <ChevronRight size={14} aria-hidden="true" /></>
        : n.end === 'fail' ? <>See what went wrong <ChevronRight size={14} aria-hidden="true" /></>
          : <>Next <ChevronRight size={14} aria-hidden="true" /></>;

  return (
    <section className={`sp${motion ? ' sp-motion' : ''}`} aria-labelledby="sp-title" key={at.sceneId}>
      <header className="sp-head">
        <span className={`sp-stage is-${scene.stage}`}><BookOpen size={13} aria-hidden="true" /> {STAGE_LABEL[scene.stage]}</span>
        <h3 id="sp-title" className="sp-title" tabIndex={-1} ref={headRef}>{scene.title}</h3>
      </header>

      {first && story.objectives?.length > 0 && (
        <div className="sp-objectives">
          <strong>In this mission you will</strong>
          <ul>{story.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      )}

      <div className={`sp-panels n-${panels.length}`}>
        {panels.map((p, i) => <ComicPanel key={i} index={i} panel={p} mood={scene.mood} crew={crew} cast={story.cast} motion={motion} />)}
      </div>

      {scene.context && <p className="sp-context"><Lightbulb size={15} aria-hidden="true" /> {scene.context}</p>}

      {n.gate === 'decision' && (
        <fieldset className="sp-decision">
          <legend>{n.prompt || 'Choose as a crew.'}</legend>
          <div className="sp-options">
            {n.options.map((o) => (
              <button key={o.id} type="button" className="sp-option" onClick={() => onAdvance({ optionId: o.id })}>
                <strong>{o.label}</strong>
                {o.why && <span>{o.why}</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {scene.stage === 'conclusion' && n.end === 'success' && story.reflection?.length > 0 && (
        <div className="sp-reflect">
          <strong>Talk it over with your crew</strong>
          <ol>{story.reflection.map((r) => <li key={r}>{r}</li>)}</ol>
        </div>
      )}

      <div className="cd-actions sp-actions">
        <span className="sp-left">
          {canGoBack(at) && <button type="button" className="bb-btn" onClick={onBack}><ChevronLeft size={14} aria-hidden="true" /> Back</button>}
          {won && onSkip && <button type="button" className="bb-btn sp-skip" onClick={onSkip}><SkipForward size={14} aria-hidden="true" /> Skip the story</button>}
        </span>
        {n.gate !== 'decision' && <button type="button" className="bb-btn bb-btn-primary" onClick={() => onAdvance({})}>{nextLabel}</button>}
      </div>
    </section>
  );
}
