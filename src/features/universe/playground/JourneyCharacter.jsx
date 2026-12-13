import { useState } from 'react';
import { CHARACTER_ART, servableArt } from './story/storyArt.js';

/**
 * 3D-styled anime explorer avatar using the approved Storm Comic Story hero portraits,
 * framed with layered depth, specular glass sheen, and the learner's chosen aura colour.
 * Falls back gracefully to an SVG silhouette if the portrait image cannot load.
 */

const HAIR = {
  bob: {
    back: 'M22 44 C20 20 36 10 50 10 C64 10 80 20 78 44 L80 66 C74 70 68 70 66 64 L34 64 C32 70 26 70 20 66 Z',
    front: 'M27 40 C28 22 40 16 50 16 C62 16 73 23 73 40 C66 34 60 28 56 24 C52 30 42 36 27 40 Z'
  },
  spiky: {
    back: 'M24 46 C22 26 34 14 50 13 C66 14 78 26 76 46 Z',
    front: 'M24 42 L22 22 L33 28 L36 10 L45 24 L52 6 L58 23 L68 11 L69 28 L80 22 L76 42 C68 32 60 30 50 31 C40 30 31 33 24 42 Z'
  },
  twin: {
    back: 'M24 44 C22 22 36 12 50 12 C64 12 78 22 76 44 Z M14 40 C6 52 8 70 18 78 C22 66 22 54 24 44 Z M86 40 C94 52 92 70 82 78 C78 66 78 54 76 44 Z',
    front: 'M26 40 C27 22 40 15 50 15 C61 15 73 22 74 40 C68 30 58 26 50 27 L46 34 L42 28 C36 31 30 35 26 40 Z'
  },
  curly: {
    back: 'M20 46 C14 38 18 24 28 20 C30 10 44 6 52 10 C62 6 74 12 76 22 C86 26 88 40 80 48 Z',
    front: 'M25 40 C22 32 28 24 35 25 C37 18 46 17 50 22 C55 16 64 18 66 25 C73 25 78 32 75 40 C70 34 64 33 60 34 C56 30 46 30 42 34 C36 32 30 34 25 40 Z'
  },
  pony: {
    back: 'M24 44 C22 22 36 12 50 12 C64 12 78 22 76 44 Z M74 24 C90 22 96 40 88 58 C84 48 80 40 72 36 Z',
    front: 'M26 42 C26 22 40 15 52 15 C64 16 74 24 74 38 C64 36 54 32 48 24 C42 32 34 38 26 42 Z'
  },
  swept: {
    back: 'M24 46 C22 24 36 12 50 12 C66 12 78 24 76 46 Z',
    front: 'M25 40 C24 22 40 12 56 14 C68 16 78 24 76 36 C70 26 58 22 46 26 C38 28 30 33 25 40 Z'
  }
};

function FallbackSvg({ character, size, label }) {
  const hair = HAIR[character.hair] || HAIR.bob;
  const { skin = '#e9b48f', hairColor = '#1f2937', suit = '#22d3ee' } = character;
  return (
    <svg className="jc-svg" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label}>
      <path d="M18 100 C18 82 30 72 50 72 C70 72 82 82 82 100 Z" fill={suit} />
      <path d="M36 74 C40 80 60 80 64 74 L62 72 C58 76 42 76 38 72 Z" fill="#e2e8f0" opacity="0.9" />
      {character.role === 'medic'
        // A heart, not a cross: the red cross on white is a protected emblem.
        ? <g aria-hidden="true"><circle cx="50" cy="88" r="7" fill="#f8fafc" /><path d="M50 93 C44 89 45 84 48 84 C49.3 84 50 85 50 85.6 C50 85 50.7 84 52 84 C55 84 56 89 50 93 Z" fill="#e11d48" /></g>
        : <><circle cx="50" cy="88" r="5" fill="#0f172a" opacity="0.35" /><circle cx="50" cy="88" r="2.6" fill="#f8fafc" /></>}
      <rect x="44" y="62" width="12" height="12" rx="4" fill={skin} />
      <path d={hair.back} fill={hairColor} />
      <ellipse cx="50" cy="46" rx="23" ry="24" fill={skin} />
      {[39, 61].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="50" rx="6" ry="7.5" fill="#1e1b4b" />
          <ellipse cx={x} cy="52" rx="4.2" ry="5" fill={hairColor} opacity="0.85" />
          <circle cx={x - 2} cy="47" r="2.2" fill="#fff" />
          <circle cx={x + 2.2} cy="54" r="1" fill="#fff" />
        </g>
      ))}
      <path d="M45 63 Q50 67 55 63" stroke="#7f1d1d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d={hair.front} fill={hairColor} />
    </svg>
  );
}

/**
 * @param {{ character: { id?: string, role?: string, portraitSrc?: string, suit?: string, accent?: string, name: string, hair?: string, hairColor?: string, skin?: string }, size?: number, title?: string, variant?: 'badge'|'card', interactive?: boolean }} props
 */
export function JourneyCharacter({ character, size = 96, title = null, variant = 'badge', interactive = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30 });

  if (!character) return null;
  const label = title || `${character.name}, your explorer`;
  const artSrc = servableArt(character.portraitSrc || CHARACTER_ART[character.role]?.src);
  const aura = character.suit || CHARACTER_ART[character.role]?.color || '#22d3ee';
  const accent = character.accent || CHARACTER_ART[character.role]?.accent || '#e2e8f0';

  if (!artSrc || failedSrc === artSrc) {
    return <FallbackSvg character={character} size={size} label={label} />;
  }

  const onPointerMove = interactive ? (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 20,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100)
    });
  } : undefined;

  const onPointerLeave = interactive ? () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 }) : undefined;

  const style = {
    width: size,
    height: size,
    '--jc-aura': aura,
    '--jc-accent': accent,
    '--jc-gx': `${tilt.gx}%`,
    '--jc-gy': `${tilt.gy}%`
  };
  const cardStyle = interactive
    ? { transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)` }
    : undefined;

  return (
    <span
      className={`jc-avatar is-${variant}${interactive ? ' is-interactive' : ''}`}
      style={style}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <span className="jc-avatar-3d" style={cardStyle}>
        <img
          className="jc-img"
          src={artSrc}
          alt={label}
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(artSrc)}
        />
        <span className="jc-glare" aria-hidden="true" />
        <span className="jc-rim" aria-hidden="true" />
      </span>
    </span>
  );
}
