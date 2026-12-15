import { useEffect, useRef, useState } from 'react';
import { Bot, CloudLightning, Compass, Hammer, Pause, Play, Users, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { UNIVERSE_SEASON } from '../../../../shared/universe/constants.js';

const INTRO_KEY = (uid) => `spark_universe_intro_seen_s${UNIVERSE_SEASON}_${uid || 'guest'}`;

export function hasSeenUniverseIntro(uid) {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(INTRO_KEY(uid)) === '1';
  } catch {
    return false;
  }
}

export function markUniverseIntroSeen(uid) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(INTRO_KEY(uid), '1');
  } catch {
    // Ignore storage errors
  }
}

/** The four-slide Guide: one slide per main zone of the top bar. */
export const ONBOARDING_SCENES = [
  {
    id: 'galaxies',
    title: '1. Four galaxies and the Fast-Track',
    icon: Compass,
    caption: 'Your journey runs through 4 galaxies, from Lyra Spiral outwards. Finish one to open the next. Already confident? On a locked galaxy in the Crew Deck, choose “Test out” and solve 3 challenges to open it early as a Fast-Track Explorer.'
  },
  {
    id: 'build-bay',
    title: '2. The 3D Build Bay',
    icon: Hammer,
    caption: 'Pick a part, place it on your base, turn it, move it, and undo any step. Blueprints you unlock in the Playground arrive in your kit here.'
  },
  {
    id: 'hazard-test',
    title: '3. The Hazard Test and Fair-Test Gallery',
    icon: CloudLightning,
    caption: 'Build on the planet surface, predict, then bring the storm. Score 60 or more to pass. There is no timer unless you choose the 60 s Timed Challenge. Share your base to the gallery and compare fair tests with classmates.'
  },
  {
    id: 'crew',
    title: '4. Crew missions and live classmates',
    icon: Users,
    caption: 'In the Crew Deck, pick a mission, solve your tasks, and check the AI crew’s working before you launch. Invite classmates to join your crew live. Tools ▾ holds the Playground, Comfort & Focus settings and this Guide.'
  }
];

export function UniverseOnboardingModal({ uid, credits = 100, motion = true, onOpenPlayground, onClose }) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const headingRef = useRef(null);
  const modalRef = useRef(null);

  const scene = ONBOARDING_SCENES[sceneIdx];
  const Icon = scene.icon;
  const isFirst = sceneIdx === 0;
  const isLast = sceneIdx === ONBOARDING_SCENES.length - 1;

  useEffect(() => {
    if (!motion) setPlaying(false);
  }, [motion]);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setSceneIdx((prev) => {
        if (prev >= ONBOARDING_SCENES.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 5000);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (!voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`${scene.title}. ${scene.caption}`);
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
    return () => {
      try { window.speechSynthesis?.cancel(); } catch {}
    };
  }, [voiceOn, scene]);

  const finish = (openPlayground = false) => {
    try { window.speechSynthesis?.cancel(); } catch {}
    markUniverseIntroSeen(uid);
    if (openPlayground && onOpenPlayground) {
      onOpenPlayground();
    } else {
      onClose();
    }
  };

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const onDialogKeyDown = useDialogFocus(modalRef, () => finish(false), headingRef);

  return (
    <div
      className="upg-onboard-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upg-onboard-title"
      onKeyDown={onDialogKeyDown}
      onClick={(e) => { if (e.target === e.currentTarget) finish(false); }}
    >
      <div className="upg-onboard-modal" ref={modalRef}>
        <div className="upg-head">
          <div className="upg-title-wrap">
            <Bot size={18} color="#96d700" aria-hidden="true" />
            <div>
              <h2 id="upg-onboard-title" ref={headingRef} tabIndex={-1}>Welcome to My Universe!</h2>
              <span className="upg-subtitle">Quick 4-step guide · move at your own pace</span>
            </div>
          </div>
          <button type="button" className="upg-close" onClick={() => finish(false)} aria-label="Close welcome guide">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="upg-body">
          <div className="upg-video-stage">
            <div className="upg-video-orbit">
              <Icon size={34} color="#96d700" aria-hidden="true" />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: '#ffffff' }}>{scene.title}</h3>
            <p className="upg-muted" style={{ maxWidth: 460, fontSize: '0.86rem', color: '#d6e6ff' }}>
              {scene.caption}
            </p>
          </div>

          <div className="upg-video-progress" aria-hidden="true">
            <span style={{ width: `${((sceneIdx + 1) / ONBOARDING_SCENES.length) * 100}%` }} />
          </div>

          <div className="upg-video-controls">
            <div className="upg-badges">
              <button
                type="button"
                className="upg-btn"
                disabled={isFirst}
                onClick={() => { setPlaying(false); setSceneIdx((i) => Math.max(0, i - 1)); }}
              >
                Back
              </button>
              <button
                type="button"
                className="upg-btn"
                disabled={isLast}
                onClick={() => { setPlaying(false); setSceneIdx((i) => Math.min(ONBOARDING_SCENES.length - 1, i + 1)); }}
              >
                Next
              </button>
              <button type="button" className="upg-btn" onClick={() => {
                if (!playing && isLast) setSceneIdx(0);
                setPlaying((p) => !p);
              }}>
                {playing ? <><Pause size={14} aria-hidden="true" /> Pause</> : <><Play size={14} aria-hidden="true" /> Auto-play</>}
              </button>
              <button
                type="button"
                className="upg-btn"
                onClick={() => setVoiceOn((v) => !v)}
                aria-pressed={voiceOn}
              >
                {voiceOn ? <><Volume2 size={14} aria-hidden="true" /> Read aloud: on</> : <><VolumeX size={14} aria-hidden="true" /> Read aloud: off</>}
              </button>
            </div>
            <div className="upg-badges">
              {ONBOARDING_SCENES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`upg-btn${i === sceneIdx ? ' upg-btn-primary' : ''}`}
                  onClick={() => { setPlaying(false); setSceneIdx(i); }}
                  aria-label={`Scene ${i + 1}: ${s.title}`}
                  aria-current={i === sceneIdx ? 'step' : undefined}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="upg-item-row" style={{ marginTop: 4, flexWrap: 'wrap' }}>
            <span className="upg-muted">
              <Zap size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
              Tip: open <strong>Tools ▾ → Playground</strong> any time to spend your {credits} Cr.
            </span>
            <div className="upg-badges">
              <button type="button" className="upg-btn" onClick={() => finish(false)}>
                Explore 3D First
              </button>
              {onOpenPlayground && (
                <button type="button" className="upg-btn upg-btn-primary" onClick={() => finish(true)}>
                  Open My Playground
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
