/** Shows a 3D model, or the flat drawing when the device cannot do 3D. Never leaves an empty box. */
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';

const Scene3D = lazy(() => import('./Scene3D.jsx'));
let can3D = null;
function supports3D() {
  if (can3D === null) {
    try { const gl = document.createElement('canvas').getContext('webgl2'); can3D = Boolean(gl); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { can3D = false; }
  }
  return can3D;
}
class Safe extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function Model({ kind, label, fallback, className = '', ...state }) {
  const [lost, setLost] = useState(false);
  const [turn, setTurn] = useState(0);
  const drag = useRef(null), box = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return undefined;
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '100px' });
    o.observe(box.current);
    return () => o.disconnect();
  }, []);
  if (lost || !supports3D()) return fallback;
  return (
    <Safe fallback={fallback}>
      <div ref={box} className={`mf-3d is-${kind} ${className}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, turn }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setTurn(Math.max(-0.6, Math.min(0.6, drag.current.turn + (e.clientX - drag.current.x) / 260))); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <Suspense fallback={fallback}><Scene3D kind={kind} turn={turn} playing={seen} onLost={() => setLost(true)} {...state} /></Suspense>
      </div>
    </Safe>
  );
}
