import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { createRoot } from '@react-three/fiber';
import { partBadge } from './buildGuide.js';
import { PartModel, StudioLook } from './buildParts3d.jsx';

/**
 * Small 3D pictures of each part for the part picker. One shared offscreen renderer draws each
 * part once, when the browser is idle, and keeps the picture for the session (a data URL per part).
 * Where WebGL is not available (tests, very old devices) the card shows a clear SVG badge instead.
 */

export const THUMB_PX = 56;
const RENDER_PX = THUMB_PX * 2; // crisp on high-density screens

const urls = new Map();
const listeners = new Map();
const queue = [];
let busy = false;
let host = null; // { canvas, root }
let webgl = null;
let started = false;

/** True when this runtime can draw WebGL thumbnails. */
export function thumbSupport() {
  if (webgl !== null) return webgl;
  webgl = false;
  try {
    if (typeof document === 'undefined') return webgl;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return webgl;
    const c = document.createElement('canvas');
    webgl = Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

/** Group colours used by the SVG fallback (match the plot map key). */
export const THUMB_COLORS = { shelter: '#f97316', power: '#facc15', science: '#22d3ee', crew: '#a78bfa', food: '#4ade80', water: '#38bdf8', link: '#94a3b8', other: '#cbd5e1' };

export const thumbUrl = (partId) => urls.get(partId) || null;

function notify(partId) {
  for (const fn of listeners.get(partId) || []) fn(urls.get(partId));
}

/** Draws the part, fits the camera to it, and reads the picture back. */
function Snapshot({ partId, onDone }) {
  useEffect(() => {
    // The scene is complete once this effect runs (siblings mount first).
    const raf = requestAnimationFrame(() => {
      try {
        const state = host.store.getState();
        const { gl, scene, camera } = state;
        const box = new THREE.Box3().setFromObject(scene.getObjectByName('thumb-part'));
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        const r = Math.max(size.x, size.y * 1.1, size.z) * 0.5 + 0.2;
        const dist = r / Math.tan((camera.fov * Math.PI) / 360) * 1.05;
        camera.position.set(centre.x + dist * 0.62, centre.y + dist * 0.5, centre.z + dist * 0.62);
        camera.lookAt(centre);
        camera.updateProjectionMatrix();
        gl.render(scene, camera);
        onDone(gl.domElement.toDataURL('image/png'));
      } catch {
        onDone(null);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [partId, onDone]);
  return null;
}

function ThumbScene({ partId, onDone }) {
  return <>
    <ambientLight intensity={0.45} />
    <hemisphereLight args={['#e0f2fe', '#334155', 0.9]} />
    <directionalLight position={[6, 10, 8]} intensity={2.2} color="#fff4e0" />
    <directionalLight position={[-6, 4, -6]} intensity={0.8} color="#93c5fd" />
    <StudioLook envIntensity={0.5} />
    <group name="thumb-part" key={partId}><PartModel partId={partId} /></group>
    <Snapshot key={`s-${partId}`} partId={partId} onDone={onDone} />
  </>;
}

function ensureHost() {
  if (host) return host;
  const canvas = document.createElement('canvas');
  canvas.width = RENDER_PX; canvas.height = RENDER_PX;
  const root = createRoot(canvas);
  root.configure({
    frameloop: 'never',
    dpr: 1,
    size: { width: RENDER_PX, height: RENDER_PX, top: 0, left: 0 },
    gl: { antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' },
    camera: { fov: 30, near: 0.1, far: 100, position: [6, 5, 6] },
    events: undefined
  });
  host = { canvas, root, store: null };
  return host;
}

function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const partId = queue.shift();
  const run = () => {
    try {
      const h = ensureHost();
      const done = (url) => {
        urls.set(partId, url || 'fallback');
        notify(partId);
        busy = false;
        setTimeout(pump, 0);
      };
      h.store = h.root.render(<ThumbScene partId={partId} onDone={done} />);
    } catch {
      webgl = false; // stop trying: the SVG badges stay
      urls.set(partId, 'fallback');
      notify(partId);
      busy = false;
    }
  };
  // Wait for idle time, and give the Build Bay its first frames before the very first picture.
  const later = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 16));
  if (!started) { started = true; setTimeout(later, 900); } else later();
}

/** Asks for a part's picture (drawn once, later, when idle). */
export function requestThumb(partId) {
  if (!thumbSupport() || urls.has(partId) || queue.includes(partId)) return;
  queue.push(partId);
  pump();
}

/** Frees the offscreen renderer (full clean-up only). Pictures already drawn are kept. */
export function disposeThumbs() {
  try { host?.root.unmount(); } catch { /* ignore */ }
  host = null;
  queue.length = 0;
  busy = false;
}

/** A plain SVG badge: the part's group colour, a simple building shape and its code. */
export function ThumbFallback({ partId, size = THUMB_PX }) {
  const b = partBadge(partId);
  const col = THUMB_COLORS[b.group] || THUMB_COLORS.other;
  return <svg className="bb-thumb is-svg" width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="54" height="54" rx="10" fill="#0f172a" stroke={col} strokeOpacity="0.6" />
    <path d="M10 40 L28 32 L46 40 L28 48 Z" fill={col} fillOpacity="0.25" />
    <path d="M17 38 L17 24 L28 18 L39 24 L39 38 L28 44 Z" fill={col} fillOpacity="0.55" stroke={col} />
    <text x="28" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0b1220">{b.code}</text>
  </svg>;
}

/** The picture for a part card: the 3D thumbnail once drawn, the SVG badge until then (or instead). */
export function PartThumb({ partId, size = THUMB_PX }) {
  const [url, setUrl] = useState(() => thumbUrl(partId));
  useEffect(() => {
    if (!thumbSupport()) return undefined;
    const set = listeners.get(partId) || new Set();
    const fn = (u) => setUrl(u);
    set.add(fn); listeners.set(partId, set);
    setUrl(thumbUrl(partId));
    requestThumb(partId);
    return () => { set.delete(fn); };
  }, [partId]);
  if (!url || url === 'fallback') return <ThumbFallback partId={partId} size={size} />;
  return <img className="bb-thumb" src={url} width={size} height={size} alt="" draggable={false} />;
}
