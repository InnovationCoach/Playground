import * as THREE from 'three';

/**
 * Procedural surface textures for Build Bay parts, drawn once per session on small 2D canvases
 * (no downloads) and shared by every part that uses them. Where a 2D canvas is not available
 * (jsdom tests, very old browsers) every texture is null and the materials fall back to flat
 * colours, so nothing else has to care.
 *
 * Call disposeTextures() only on a full clean-up (leaving My Universe); parts never dispose them.
 */

const cache = new Map();
let support = null;

/** True when this runtime can draw textures on a 2D canvas. */
export function textureSupport() {
  if (support !== null) return support;
  support = false;
  try {
    if (typeof document === 'undefined') return support;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return support;
    const ctx = document.createElement('canvas').getContext('2d');
    support = Boolean(ctx && typeof ctx.fillRect === 'function');
  } catch {
    support = false;
  }
  return support;
}

/** Tests only: forget the support check (for example after stubbing the canvas). */
export function resetTextureSupport() { support = null; }

/** A small seeded random so every session draws the same textures. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return [c, c.getContext('2d')];
}

function toTexture(c, { colour = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/* ---------- the drawings ---------- */

function drawHull(kind) {
  const N = 256;
  const [c, g] = canvas(N);
  const r = rng(11);
  const base = kind === 'albedo' ? [226, 232, 240] : kind === 'bump' ? [128, 128, 128] : [92, 92, 92];
  g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, N, N);
  // brushed variation: thin horizontal streaks
  for (let i = 0; i < 380; i += 1) {
    const y = r() * N, v = (r() - 0.5) * (kind === 'albedo' ? 14 : 26);
    g.fillStyle = `rgba(${base.map((b) => Math.round(b + v)).join(',')},0.55)`;
    g.fillRect(0, y, N, 1);
  }
  // panel seams: a 2 × 2 grid of plates with a slight offset row
  const seam = kind === 'albedo' ? 'rgba(100,116,139,0.85)' : kind === 'bump' ? 'rgb(40,40,40)' : 'rgb(200,200,200)';
  g.fillStyle = seam;
  for (const p of [0, N / 2]) { g.fillRect(0, p, N, 2); g.fillRect(p, 0, 2, N / 2); g.fillRect(p + N / 4, N / 2, 2, N / 2); }
  // rivets at plate corners
  const rivet = kind === 'albedo' ? 'rgba(148,163,184,1)' : kind === 'bump' ? 'rgb(220,220,220)' : 'rgb(70,70,70)';
  g.fillStyle = rivet;
  const corners = [[0, 0], [N / 2, 0], [N / 4, N / 2], [3 * N / 4, N / 2]];
  for (const [x, y] of corners) {
    for (const [dx, dy] of [[6, 6], [N / 2 - 8, 6], [6, N / 2 - 8], [N / 2 - 8, N / 2 - 8]]) {
      g.beginPath(); g.arc((x + dx) % N, (y + dy) % N, 2.2, 0, Math.PI * 2); g.fill();
    }
  }
  return toTexture(c, { colour: kind === 'albedo' });
}

function drawSolar(kind) {
  const N = 256;
  const [c, g] = canvas(N);
  g.fillStyle = kind === 'albedo' ? '#0b1d4d' : 'rgb(50,50,50)'; g.fillRect(0, 0, N, N);
  const cells = 6, pad = 10, cw = (N - pad * 2) / cells;
  const r = rng(7);
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < cells; j += 1) {
      const x = pad + i * cw, y = pad + j * cw;
      if (kind === 'albedo') {
        const v = Math.round(r() * 14);
        g.fillStyle = `rgb(${18 + v},${46 + v},${120 + v * 2})`;
      } else g.fillStyle = `rgb(${30 + Math.round(r() * 20)},${30},${30})`;
      // chamfered (clipped-corner) monocrystalline cell
      const k = cw * 0.14;
      g.beginPath();
      g.moveTo(x + k + 1, y + 1); g.lineTo(x + cw - k - 1, y + 1); g.lineTo(x + cw - 1, y + k + 1); g.lineTo(x + cw - 1, y + cw - k - 1);
      g.lineTo(x + cw - k - 1, y + cw - 1); g.lineTo(x + k + 1, y + cw - 1); g.lineTo(x + 1, y + cw - k - 1); g.lineTo(x + 1, y + k + 1);
      g.closePath(); g.fill();
      if (kind === 'albedo') {
        g.fillStyle = 'rgba(203,213,225,0.85)'; // silver busbars
        for (const f of [0.33, 0.66]) g.fillRect(x + cw * f, y + 2, 1.2, cw - 4);
        g.fillStyle = 'rgba(203,213,225,0.25)'; // fine fingers
        for (let k2 = 4; k2 < cw; k2 += 4) g.fillRect(x + 2, y + k2, cw - 4, 0.6);
      }
    }
  }
  // frame border
  g.strokeStyle = kind === 'albedo' ? '#cbd5e1' : 'rgb(120,120,120)'; g.lineWidth = 6; g.strokeRect(3, 3, N - 6, N - 6);
  return toTexture(c, { colour: kind === 'albedo' });
}

function drawConcrete(kind) {
  const N = 256;
  const [c, g] = canvas(N);
  const r = rng(23);
  g.fillStyle = kind === 'albedo' ? '#a8a29e' : 'rgb(128,128,128)'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i += 1) {
    const v = r();
    const tone = kind === 'albedo' ? (v > 0.5 ? `rgba(214,211,209,${0.2 + r() * 0.4})` : `rgba(87,83,78,${0.2 + r() * 0.4})`) : `rgba(${v > 0.5 ? 200 : 60},${v > 0.5 ? 200 : 60},${v > 0.5 ? 200 : 60},0.5)`;
    g.fillStyle = tone;
    const s = 0.8 + r() * 2.2;
    g.fillRect(r() * N, r() * N, s, s);
  }
  // expansion seams
  g.fillStyle = kind === 'albedo' ? 'rgba(68,64,60,0.55)' : 'rgb(30,30,30)';
  g.fillRect(0, N / 2, N, 2); g.fillRect(N / 2, 0, 2, N);
  return toTexture(c, { colour: kind === 'albedo' });
}

function drawHazard() {
  const N = 128;
  const [c, g] = canvas(N);
  g.fillStyle = '#1f2937'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#facc15';
  const w = N / 4;
  for (let i = -N; i < N * 2; i += w * 2) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, 0); g.lineTo(i + w + N, N); g.lineTo(i + N, N); g.closePath(); g.fill();
  }
  return toTexture(c);
}

function drawGlassHex() {
  const N = 256;
  const [c, g] = canvas(N);
  g.fillStyle = '#e6fbff'; g.fillRect(0, 0, N, N);
  g.strokeStyle = 'rgba(71,85,105,0.95)'; g.lineWidth = 3;
  const R = N / 8, h = Math.sqrt(3) * R;
  for (let row = -1; row < N / h + 1; row += 1) {
    for (let col = -1; col < N / (R * 1.5) + 1; col += 1) {
      const cx = col * R * 1.5, cy = row * h + (col % 2 ? h / 2 : 0);
      g.beginPath();
      for (let k = 0; k < 6; k += 1) { const a = (Math.PI / 3) * k; const px = cx + R * Math.cos(a), py = cy + R * Math.sin(a); if (k) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath(); g.stroke();
    }
  }
  return toTexture(c, { repeat: 2 });
}

function drawPadGrid() {
  const N = 1024, cells = 9, cw = N / cells;
  const [c, g] = canvas(N);
  const r = rng(5);
  g.fillStyle = '#334155'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < cells; j += 1) {
      const v = Math.round((r() - 0.5) * 10);
      g.fillStyle = `rgb(${71 + v},${85 + v},${105 + v})`;
      g.fillRect(i * cw + 3, j * cw + 3, cw - 6, cw - 6);
      // deck plank lines inside each tile
      g.fillStyle = 'rgba(15,23,42,0.18)';
      for (let k = 1; k < 4; k += 1) g.fillRect(i * cw + 3, j * cw + (cw * k) / 4, cw - 6, 1.5);
      // corner coordinate ticks
      g.fillStyle = 'rgba(226,232,240,0.55)';
      for (const [cx, cy] of [[6, 6], [cw - 14, 6], [6, cw - 8], [cw - 14, cw - 8]]) g.fillRect(i * cw + cx, j * cw + cy, 8, 2);
    }
  }
  g.fillStyle = 'rgba(203,213,225,0.35)';
  g.font = `${Math.round(cw * 0.12)}px sans-serif`;
  for (let i = 0; i < cells; i += 1) g.fillText(String(i + 1), i * cw + cw / 2 - 4, 16);
  return toTexture(c, { repeat: 1 });
}

const MAKERS = {
  hullAlbedo: () => drawHull('albedo'),
  hullBump: () => drawHull('bump'),
  hullRoughness: () => drawHull('rough'),
  solarAlbedo: () => drawSolar('albedo'),
  solarRoughness: () => drawSolar('rough'),
  concreteAlbedo: () => drawConcrete('albedo'),
  concreteBump: () => drawConcrete('bump'),
  hazardAlbedo: drawHazard,
  glassGrid: drawGlassHex,
  padGridAlbedo: drawPadGrid
};
export const TEXTURE_NAMES = Object.keys(MAKERS);

/**
 * One shared texture by name, drawn on first use. Null where textures are not supported.
 * `repeat` gives a cached copy tiled that many times (it shares the drawn image).
 */
export function getTexture(name, repeat = null) {
  if (!MAKERS[name] || !textureSupport()) return null;
  if (!cache.has(name)) {
    try { cache.set(name, MAKERS[name]()); } catch { cache.set(name, null); }
  }
  const base = cache.get(name);
  if (!base || !repeat) return base;
  const k = `${name}@${repeat[0]}x${repeat[1]}`;
  if (!cache.has(k)) {
    const t = base.clone();
    t.repeat.set(repeat[0], repeat[1]);
    t.needsUpdate = true;
    cache.set(k, t);
  }
  return cache.get(k);
}

/** Frees every texture. For a full clean-up only. */
export function disposeTextures() {
  for (const t of cache.values()) t?.dispose?.();
  cache.clear();
}

const withMaps = (flat, maps, repeat) => {
  const out = { ...flat };
  for (const [k, name] of Object.entries(maps)) { const t = getTexture(name, repeat); if (t) out[k] = t; }
  return out;
};

/**
 * Material props for each surface, with textures where they work and flat colours where they do not.
 * Spread them into a <meshStandardMaterial> (or <meshPhysicalMaterial> for `solar` and `glass`).
 */
export function surface(name, repeat = null) {
  switch (name) {
    case 'hull': return withMaps({ color: '#eef2f7', roughness: 0.35, metalness: 0.35, bumpScale: 0.6 }, { map: 'hullAlbedo', bumpMap: 'hullBump', roughnessMap: 'hullRoughness' }, repeat);
    case 'solar': return withMaps({ color: '#ffffff', roughness: 0.3, metalness: 0.4, clearcoat: 0.65, clearcoatRoughness: 0.18 }, { map: 'solarAlbedo', roughnessMap: 'solarRoughness' }, repeat);
    case 'concrete': return withMaps({ color: '#d6d3d1', roughness: 0.92, metalness: 0, bumpScale: 0.8 }, { map: 'concreteAlbedo', bumpMap: 'concreteBump' }, repeat);
    case 'hazard': return withMaps({ color: '#ffffff', roughness: 0.6, metalness: 0.1 }, { map: 'hazardAlbedo' }, repeat);
    case 'glass': return withMaps({ color: '#d9f6ff', roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.42 }, { map: 'glassGrid' }, repeat);
    case 'padGrid': return withMaps({ color: '#ffffff', roughness: 0.85, metalness: 0.08 }, { map: 'padGridAlbedo' }, repeat);
    default: return { color: '#94a3b8', roughness: 0.6, metalness: 0.2 };
  }
}

/** Flat fallbacks when textures are missing: the colour each surface should read as. */
export const FLAT_COLORS = { hull: '#e2e8f0', solar: '#1e3a8a', concrete: '#a8a29e', hazard: '#facc15', glass: '#b8f0ff', padGrid: '#475569' };

/** surface() with the flat colour applied when its texture is missing. */
export function surfaceOrFlat(name, repeat = null) {
  const s = surface(name, repeat);
  if (!s.map && FLAT_COLORS[name]) s.color = FLAT_COLORS[name];
  return s;
}
