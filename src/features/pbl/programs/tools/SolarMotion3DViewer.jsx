import { Component, Suspense, lazy, useEffect, useState } from 'react';
import { Box, Eye, Layers, Pause, Play } from 'lucide-react';
import { layoutCar } from './solarMotionCar.js';

const loadStage = () => lazy(() => import('./SolarMotion3DStage.jsx'));

function detectWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    // three.js needs WebGL 2; an older context would only fail later. Hand the test one straight back.
    const gl = canvas.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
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
  componentDidCatch() {
    this.props.onFail?.();
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

/** Side view drawn from the same layout as the 3D car, so both always agree. */
function CalmSchematic({ mode, props, car, exceedsEnvelope }) {
  const { drive, panel, sun } = car;
  const shade = Math.max(0, Math.min(100, Number(props.shadingPct) || 0));
  const showPanel = mode !== 'drivetrain';
  const beam = mode === 'solar' ? 0.7 : 0;
  // Units are the car's own (1 = 100 mm); y is flipped so up is up.
  const left = -car.L / 2 - 0.15;
  const right = Math.max(car.L / 2, sun[0] * beam) + 0.15;
  const top = Math.max(showPanel ? panel.y + sun[1] * beam : 0, showPanel ? panel.top : 0, car.wheelR * 2) + 0.1;
  const y = (v) => top - v;
  const c = Math.cos(panel.tilt);
  const n = Math.sin(panel.tilt);
  const onPanel = (along) => [along * c, y(panel.y - along * n)];
  const line = (a, b, stroke, width, extra) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={stroke} strokeWidth={width} strokeLinecap="round" {...extra} />;
  const half = panel.length / 2;
  const gear = (x, r, teeth, colour) => (
    <g>
      <circle cx={x} cy={y(car.wheelR)} r={r} fill="none" stroke={colour} strokeWidth={drive.module * 1.4} strokeDasharray={drive.kind === 'belt' ? undefined : `${(Math.PI * r) / teeth}`} />
      <circle cx={x} cy={y(car.wheelR)} r={Math.max(0.004, r - drive.module * 0.6)} fill={colour} />
      <circle cx={x} cy={y(car.wheelR)} r={r * 0.18} fill="#1f2937" />
    </g>
  );
  const caption = {
    solar: `Tilt ${Number(props.tiltDeg) || 0}° · Shading ${shade}% · Sun altitude ${props.sunAltitudeDeg ?? 75}°`,
    drivetrain: drive.kind === 'direct' ? `Direct drive · Wheel Ø${props.wheelDiameterMm ?? 42} mm` : `Motor ${drive.driver} → Axle ${drive.driven} · Wheel Ø${props.wheelDiameterMm ?? 42} mm`,
    assembly: `Deck ${props.chassisLengthMm ?? 210}×${props.chassisWidthMm ?? 110} mm · Height ${car.heightMm} mm · ${exceedsEnvelope ? 'Too big for the 300×200×150 mm limit' : 'Inside the 300×200×150 mm limit'}`
  }[mode];
  return (
    <div
      role="img"
      aria-label={`2D side view of the solar car. ${caption}`}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', padding: '0.9rem',
        borderRadius: 10, border: '1px solid rgba(148, 163, 184, 0.35)', background: 'linear-gradient(180deg, #e6f1fc 0%, #f8fafc 100%)', color: '#0f172a'
      }}
    >
      <svg viewBox={`${left} 0 ${right - left} ${top + 0.06}`} style={{ width: '100%', maxWidth: 460, height: 180 }} aria-hidden="true">
        {line([left, y(0)], [right, y(0)], '#94a3b8', 0.012)}
        {mode === 'solar' && props.condition !== 'shade' && [-0.32, 0, 0.32].map((a) => {
          const foot = onPanel(a * panel.length);
          return <g key={a}>{line([foot[0] + sun[0] * beam, foot[1] - sun[1] * beam], foot, '#d97706', 0.014)}</g>;
        })}
        {[-car.axleX, car.axleX].map((x) => (
          <g key={x} opacity={mode === 'drivetrain' ? 0.3 : 1}>
            <circle cx={x} cy={y(car.wheelR)} r={car.wheelR} fill="#1f2937" />
            <circle cx={x} cy={y(car.wheelR)} r={car.wheelR * 0.6} fill="#cbd5e1" />
          </g>
        ))}
        <rect x={-car.L / 2} y={y(car.deckTop)} width={car.L} height={car.deckT} rx="0.02" fill="#8250a0" opacity={mode === 'drivetrain' ? 0.45 : 1} />
        {mode === 'drivetrain' && drive.kind !== 'direct' && (
          <>
            {drive.kind === 'belt' && [1, -1].map((s) => <g key={s}>{line([-car.axleX, y(car.wheelR + s * drive.drivenR)], [car.motorX, y(car.wheelR + s * drive.driverR)], '#263244', 0.014)}</g>)}
            {gear(-car.axleX, drive.drivenR, drive.driven, '#f6b62c')}
            {drive.kind === 'worm'
              ? <rect x={car.motorX - drive.driverR} y={y(car.wheelR + drive.drivenR * 0.8)} width={drive.driverR * 2} height={drive.drivenR * 1.6} fill="#e4572e" />
              : gear(car.motorX, drive.driverR, drive.driver, '#e4572e')}
          </>
        )}
        {showPanel && (
          <>
            {[-0.3, 0.3].map((a) => { const foot = onPanel(a * panel.length); return <g key={a}>{line([foot[0], y(car.deckTop)], foot, '#64748b', 0.02)}</g>; })}
            {line(onPanel(-half), onPanel(half), '#7350b8', 0.03, { strokeLinecap: 'butt' })}
            {mode === 'solar' && shade > 0 && line(onPanel(half - (panel.length * shade) / 100), onPanel(half), '#0f172a', 0.034, { strokeLinecap: 'butt' })}
          </>
        )}
      </svg>
      <p style={{ margin: 0, fontSize: '0.875rem', color: '#334155', textAlign: 'center' }}>{caption}</p>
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
    exceedsEnvelope = false,
    large = false
  } = props;

  const [webglOk, setWebglOk] = useState(null); // null until checked
  const [stage, setStage] = useState(() => ({ n: 0, View: loadStage() }));
  const [status, setStatus] = useState('loading'); // loading, ready or failed
  const [calmView, setCalmView] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    setWebglOk(detectWebGL());
  }, []);

  const show3D = webglOk && !calmView && status !== 'failed';
  // Name what is really on screen: a flat drawing must never be labelled 3D.
  const label = calmView ? 'Side view' : webglOk === false || status === 'failed' ? 'Side view (3D is not available)' : status === 'ready' ? '3D model' : 'Loading the 3D model…';
  const tryAgain = () => {
    setWebglOk(detectWebGL());
    setStatus('loading');
    setStage((s) => ({ n: s.n + 1, View: loadStage() }));
  };
  const Stage = stage.View;
  const car = layoutCar(props);
  const fallback = <CalmSchematic mode={mode} props={props} car={car} exceedsEnvelope={exceedsEnvelope} />;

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
              fontSize: '0.875rem',
              fontWeight: 700,
              background: '#8250a0',
              color: '#ffffff'
            }}
          >
            {show3D ? <Box size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />} {label}
          </span>
          {readout && (
            <span style={{ fontSize: '0.875rem', color: '#334155', fontWeight: 600 }}>{readout}</span>
          )}
        </div>

        <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
          {show3D && (mode === 'drivetrain' || mode === 'solar') && (
            <button
              type="button"
              className="pt-chip"
              aria-pressed={playing}
              onClick={() => setPlaying((p) => !p)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minHeight: 44, fontSize: '0.875rem' }}
            >
              {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              {playing ? 'Pause motion' : 'Play motion'}
            </button>
          )}
          {mode === 'assembly' && (
            <button
              type="button"
              className="pt-chip"
              aria-pressed={exploded}
              onClick={() => setExploded((e) => !e)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minHeight: 44, fontSize: '0.875rem' }}
            >
              <Layers size={15} aria-hidden="true" />
              {exploded ? 'Assembled view' : 'Exploded view'}
            </button>
          )}
          {webglOk !== false && status !== 'failed' && <button
            type="button"
            className="pt-chip"
            aria-pressed={calmView}
            onClick={() => { setStatus((st) => (st === 'ready' ? 'loading' : st)); setCalmView((c) => !c); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minHeight: 44, fontSize: '0.875rem' }}
          >
            <Eye size={15} aria-hidden="true" />
            {calmView ? 'Show 3D model' : 'Show side view'}
          </button>}
        </div>
      </div>

      {show3D ? (
        <StageErrorBoundary key={stage.n} fallback={fallback} onFail={() => setStatus('failed')}>
          <Suspense fallback={fallback}>
            <Stage
              {...props}
              playing={playing}
              exploded={exploded}
              exceedsEnvelope={exceedsEnvelope}
              large={large}
              onReady={() => setStatus('ready')}
              onLost={() => setStatus('failed')}
            />
          </Suspense>
        </StageErrorBoundary>
      ) : (
        fallback
      )}

      {!calmView && (webglOk === false || status === 'failed') && (
        <p role="status" style={{ margin: 0, fontSize: '0.875rem', color: '#334155' }}>
          {webglOk === false ? 'This browser cannot show 3D right now. ' : 'The 3D model did not open. '}The side view uses the same sizes, so you can carry on.{' '}
          <button type="button" className="pt-chip" style={{ minHeight: 44 }} onClick={tryAgain}>Try 3D again</button>
        </p>
      )}
      {mode === 'assembly' && car.raisedToFit && (
        <p style={{ margin: 0, fontSize: '0.875rem', fontWeight: 600, color: '#8a3b00' }}>
          These parts need at least {car.lowestHeightMm} mm of height, so the car is drawn at that height. Use smaller wheels or less panel tilt to make it lower.
        </p>
      )}
      <p style={{ margin: 0, fontSize: '0.875rem', color: '#475569' }}>
        This is a model. It never counts as proof of physical construction or safety approval.
      </p>
    </section>
  );
}
