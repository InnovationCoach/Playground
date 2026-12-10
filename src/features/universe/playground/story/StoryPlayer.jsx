import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Compass, Cpu, FlaskConical, HeartPulse, Lightbulb, Palette, Radio, Rocket, SkipForward, Sparkles, Users, Wrench } from 'lucide-react';
import { STORY_ROLES, canGoBack, speakerFor, visiblePanels } from './storyModel.js';
import { SceneArt } from './SceneArt.jsx';
import { characterArtFor, panelArtFor, portraitSrcFor } from './storyArt.js';
import { ROLE_COLORS } from '../missionStage3d.jsx';
import { ReadAloudButton, ReflectionBox } from '../ComfortKit.jsx';
import './story.css';

const ICON = { engineer: Wrench, scientist: FlaskConical, medic: HeartPulse, technologist: Cpu, designer: Palette, navigator: Compass, envoy: Users };
const STAGE_LABEL = {
  briefing: 'Mission briefing', discovery: 'Emergency', investigation: 'Investigation', roles: 'Your roles',
  collaboration: 'Crew at work', decision: 'Crew decision', consequence: 'What happens', conclusion: 'Mission complete'
};

// The Health Officer has no approved comic portrait yet: a badge card stands in (no new image asset).
const MEDIC_ART = { color: '#f43f5e', accent: '#fecdd3', roleTitle: 'Health Officer' };
const roleArt = (roleId) => (roleId === 'medic' ? { ...characterArtFor('control'), ...MEDIC_ART } : characterArtFor(roleId));

function CharacterPortrait({ who, speaker, variant = 'bubble' }) {
  const art = roleArt(speaker?.roleId || who);
  const src = portraitSrcFor(speaker, who);
  const Icon = speaker?.roleId ? ICON[speaker.roleId] : Radio;
  const color = speaker?.roleId ? (ROLE_COLORS[speaker.roleId] || art.color) : art.color;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cls = variant === 'cutin' ? 'sp-cutin-frame' : variant === 'card' ? 'sp-cast-img-wrap' : 'sp-avatar';
  const size = variant === 'cutin' ? 88 : variant === 'card' ? 76 : 52;
  const iconSize = variant === 'cutin' ? 34 : variant === 'card' ? 30 : 20;
  const drawn = src && !imgFailed;

  // Every crew role shows its hero portrait; the badge is only a fallback when an image is missing or fails.
  return (
    <span className={`${cls}${drawn ? '' : ' is-badge'}`} style={{ '--c': color, '--accent': art.accent }} aria-hidden="true" data-portrait={drawn ? 'art' : 'badge'}>
      {drawn ? (
        <img
          className="sp-portrait-img"
          src={src}
          alt=""
          width={size}
          height={size}
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className="sp-portrait-fallback">{Icon ? <Icon size={iconSize} /> : (speaker?.name || who)[0]}</span>
      )}
    </span>
  );
}

function CrewCastStrip({ crew, cast }) {
  const headId = useId();
  return (
    <section className="sp-cast" aria-labelledby={headId}>
      <div className="sp-cast-head">
        <Sparkles size={14} aria-hidden="true" />
        <span id={headId}>Meet your crew</span>
      </div>
      <ul className="sp-cast-grid">
        {[...STORY_ROLES, ...((crew || []).some((m) => m.roleId === 'medic') ? ['medic'] : [])].map((roleId) => {
          const sp = speakerFor(roleId, crew, cast);
          const art = roleArt(roleId);
          const isLearner = sp.kind === 'learner';
          return (
            <li key={roleId} className={`sp-cast-card${isLearner ? ' is-you' : ''}`} style={{ '--c': art.color, '--accent': art.accent }}>
              <CharacterPortrait who={roleId} speaker={sp} variant="card" />
              <div className="sp-cast-meta">
                <strong className="sp-cast-name">{sp.name}</strong>
                <span className="sp-cast-role">{art.roleTitle}</span>
              </div>
              {isLearner && <span className="sp-you-tag">YOU</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ComicPanel({ panel, mood, crew, cast, motion, index, artSrc }) {
  const leadDialogue = panel.dialogue?.length === 1 && !panel.sfx ? panel.dialogue[0] : null;
  const leadSpeaker = leadDialogue ? speakerFor(leadDialogue.who, crew, cast) : null;
  const leadArt = leadDialogue ? characterArtFor(leadSpeaker?.roleId || leadDialogue.who) : null;

  return (
    <figure className={`sp-panel${panel.sfx ? ' has-sfx' : ''}${leadDialogue ? ' has-cutin' : ''}`} style={{ '--i': index }}>
      <span className="cd-sr">{panel.alt}</span>
      <SceneArt mood={panel.mood || mood} motion={motion} priority={index === 0} src={artSrc} />

      <div className="sp-top">
        {panel.narrator && <p className="sp-caption">{panel.narrator}</p>}
        {panel.sfx && <span className="sp-sfx" aria-hidden="true">{panel.sfx}</span>}
        {leadDialogue && leadSpeaker && leadArt && (
          <div className="sp-cutin" style={{ '--c': leadArt.color, '--accent': leadArt.accent }} aria-hidden="true">
            <CharacterPortrait who={leadDialogue.who} speaker={leadSpeaker} variant="cutin" />
            <span className="sp-cutin-tag">{leadSpeaker.name}</span>
          </div>
        )}
      </div>

      {panel.dialogue?.length > 0 && (
        <div className="sp-bubbles">
          {panel.dialogue.map((d, i) => {
            const sp = speakerFor(d.who, crew, cast);
            const art = characterArtFor(sp.roleId || d.who);
            const color = sp.roleId ? (ROLE_COLORS[sp.roleId] || art.color) : art.color;
            const flip = panel.dialogue.length > 1 && i % 2 === 1;
            return (
              <p key={i} className={`sp-line${flip ? ' is-right' : ''}`}>
                <CharacterPortrait who={d.who} speaker={sp} variant="bubble" />
                <span className="sp-bubble" style={{ '--c': color, '--accent': art.accent }}>
                  <span className="sp-speaker-row">
                    <strong>{sp.name}</strong>
                    <span className="sp-role-pill">{art.roleTitle}</span>
                  </span>
                  <span className="sp-speech-text">{d.line}</span>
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
 * Shows one story scene as comic panels with comic-style characters and a clear Next button.
 * Scoring never happens here: `onAdvance` hands the scene's gate back to the Crew Deck.
 */
export function StoryPlayer({ story, at, crew = [], motion = true, onAdvance, onBack, onSkip, won = false, rolesLabel = null }) {
  const scene = story.scenes[at.sceneId];
  const headRef = useRef(null);
  useEffect(() => { headRef.current?.focus(); }, [at.sceneId]);
  if (!scene) return null;
  const panels = visiblePanels(scene, at.decisions);
  const n = scene.next || {};
  const readText = [scene.title, ...panels.flatMap((p) => [p.narrator, ...(p.dialogue || []).map((d) => `${speakerFor(d.who, crew, story.cast).name}: ${d.line}`)]), scene.context].filter(Boolean).join(' ');
  const first = at.sceneId === story.start && at.history.length === 0;
  const nextLabel = n.gate === 'roles' ? <>{rolesLabel || 'Start your tasks'} <ChevronRight size={14} aria-hidden="true" /></>
    : n.gate === 'result' ? <><Rocket size={14} aria-hidden="true" /> See what happens</>
      : n.end === 'success' ? <>See your crew’s results <ChevronRight size={14} aria-hidden="true" /></>
        : n.end === 'fail' ? <>See what went wrong <ChevronRight size={14} aria-hidden="true" /></>
          : <>Next <ChevronRight size={14} aria-hidden="true" /></>;

  return (
    <section className={`sp${motion ? ' sp-motion' : ''}`} aria-labelledby="sp-title" key={at.sceneId}>
      <header className="sp-head">
        <span className={`sp-stage is-${scene.stage}`}><BookOpen size={13} aria-hidden="true" /> {STAGE_LABEL[scene.stage]}</span>
        <h3 id="sp-title" className="sp-title" tabIndex={-1} ref={headRef}>{scene.title}</h3>
        <ReadAloudButton key={at.sceneId} text={readText} label="Read this page" />
      </header>

      {first && <CrewCastStrip crew={crew} cast={story.cast} />}

      {first && story.objectives?.length > 0 && (
        <div className="sp-objectives">
          <strong>In this mission you will</strong>
          <ul>{story.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      )}

      <div className={`sp-panels n-${panels.length}`}>
        {panels.map((p, i) => <ComicPanel key={i} index={i} panel={p} mood={scene.mood} crew={crew} cast={story.cast} motion={motion} artSrc={panelArtFor(story.storyId, at.sceneId, scene.panels.indexOf(p) + 1)} />)}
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
      {scene.stage === 'conclusion' && n.end && <ReflectionBox reflectKey={`story-${story.storyId}`} prompt="Your reflection: what would you tell the next crew? (optional)" />}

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
