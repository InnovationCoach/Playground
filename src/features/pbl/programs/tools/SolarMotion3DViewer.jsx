import { Component, Suspense, lazy, useEffect, useState } from 'react';
import { Box, Eye, Layers, Pause, Play } from 'lucide-react';

const LazySolarMotion3DStage = lazy(() => import('./SolarMotion3DStage.jsx'));

function detectWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

class StageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function CalmSchematic({ mode, props, exceedsEnvelope }) {
  const tilt = Math.max(0, Math.min(60, Number(props.tiltDeg) || 0));
  const shade = Math.max(0, Math.min(100, Number(props.shadingPct) || 0));
  return (
    <div
      role="img"
      aria-label={`2D calm schematic for Solar Motion ${mode} view`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.45rem',
        padding: '0.9rem',
        borderRadius: 10,
        border: '1px solid rgba(148, 163, 184, 0.35)',
        background: 'linear-gradient(180deg, #e6f1fc 0%, #f8fafc 100%)',
        color: '#0f172a'
      }}
    >
      <svg viewBox="0 0 360 120" style={{ width: '100%', maxWidth: 420, height: 112 }} aria-hidden="true">
        <line x1="20" y1="100" x2="340" y2="100" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
        {/* Chassis deck */}
        <rect x="85" y="72" width="190" height="12" rx="4" fill="#1e3a5f" />
        {/* Wheels */}
        <circle cx="122" cy="86" r="15" fill="#1f2937" />
        <circle cx="122" cy="86" r="7" fill="#cbd5e1" />
        <circle cx="238" cy="86" r="15" fill="#1f2937" />
        <circle cx="238" cy="86" r="7" fill="#cbd5e1" />
        {/* Tilted purple solar panel */}
        <g transform={`translate(182 54) rotate(${-tilt * 0.6})`}>
          <rect x="-66" y="-8" width="132" height="10" rx="3" fill="#8250a0" stroke="#e2e8f0" strokeWidth="2" />
          {mode === 'solar' && shade > 0 && (
            <rect x={66 - (132 * shade) / 100} y="-8" width={(132 * shade) / 100} height="10" rx="2" fill="rgba(15,23,42,0.62)" />
          )}
        </g>
        {/* Meshing brass gears */}
        <circle cx="118" cy="64" r="9" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" />
        <circle cx="134" cy="59" r="5.5" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
      </svg>
      <p style={{ margin: 0, fontSize: '0.8rem', color: '#334155', textAlign: 'center' }}>
        {mode === 'solar' && `Tilt ${tilt}° · Shading ${shade}% · Sun altitude ${props.sunAltitudeDeg ?? 75}°`}
        {mode === 'drivetrain' && `Driver ${props.driverTeeth ?? 12}T → Driven ${props.drivenTeeth ?? 36}T · Wheel Ø${props.wheelDiameterMm ?? 42} mm`}
        {mode === 'assembly' && `Deck ${props.chassisLengthMm ?? 210}×${props.chassisWidthMm ?? 110} mm · Height ${props.overallHeightMm ?? 95} mm${exceedsEnvelope ? ' · Exceeds 300×200×150 mm envelope' : ' · Inside classroom envelope'}`}
      </p>
    </div>
  );
}

/**
 * Lightweight, accessible wrapper around the lazy-loaded Three.js 3D Solar Car Studio.
 * Gracefully degrades to a 2D calm schematic when WebGL is unavailable (e.g. jsdom, low-power devices)
 * or when the learner enables "2D Calm View".
 */
export function SolarMotion3DViewer(props) {
  const {
    mode = 'assembly',
    readout = null,
    exceedsEnvelope = false
  } = props;

  const [webglOk, setWebglOk] = useState(false);
  const [calmView, setCalmView] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    setWebglOk(detectWebGL());
  }, []);

  const show3D = webglOk && !calmView;
  const fallback = <CalmSchematic mode={mode} props={props} exceedsEnvelope={exceedsEnvelope} />;

  return (
    <section
      aria-label={`Solar Motion 3D ${mode} preview`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
        padding: '0.65rem',
        marginTop: '0.5rem',
        marginBottom: '0.6rem',
        borderRadius: 12,
        border: '1px solid rgba(130, 80, 160, 0.25)',
        background: 'rgba(248, 250, 252, 0.72)'
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '2px 8px',
              borderRadius: 999,
              fontSize: '0.72rem',
              fontWeight: 700,
              background: '#8250a0',
              color: '#ffffff'
            }}
          >
            <Box size={12} aria-hidden="true" /> 3D Engineering Visual (Model)
          </span>
          {readout && (
            <span style={{ fontSize: '0.78rem', color: '#334155', fontWeight: 600 }}>{readout}</span>
          )}
        </div>

        <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
          {show3D && (mode === 'drivetrain' || mode === 'solar') && (
            <button
              type="button"
              className="pt-chip"
              aria-pressed={playing}
              onClick={() => setPlaying((p) => !p)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem' }}
            >
              {playing ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
              {playing ? 'Pause motion' : 'Play motion'}
            </button>
          )}
          {mode === 'assembly' && (
            <button
              type="button"
              className="pt-chip"
              aria-pressed={exploded}
              onClick={() => setExploded((e) => !e)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem' }}
            >
              <Layers size={12} aria-hidden="true" />
              {exploded ? 'Assembled view' : 'Exploded view'}
            </button>
          )}
          <button
            type="button"
            className="pt-chip"
            aria-pressed={calmView}
            onClick={() => setCalmView((c) => !c)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem' }}
          >
            <Eye size={12} aria-hidden="true" />
            {calmView ? 'Show 3D view' : '2D Calm View'}
          </button>
        </div>
      </div>

      {show3D ? (
        <StageErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <LazySolarMotion3DStage
              {...props}
              playing={playing}
              exploded={exploded}
              exceedsEnvelope={exceedsEnvelope}
            />
          </Suspense>
        </StageErrorBoundary>
      ) : (
        fallback
      )}

      <p style={{ margin: 0, fontSize: '0.73rem', color: '#475569' }}>
        Interactive visual model for design inspection only — never counts as proof of physical construction or safety approval.
      </p>
    </section>
  );
}
