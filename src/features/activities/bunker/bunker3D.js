/**
 * 3D models for Bunker Survival, built from simple shapes so they load
 * instantly and need no asset files.
 *
 * One builder per module, hull and hazard. The same builders draw the
 * palette icons (rendered once, off-screen, to PNG) and the pieces in the
 * live bunker scene, so the icon a learner picks is exactly what appears.
 */
import * as THREE from 'three';

const mat = (colour, extra = {}) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.15, ...extra });
const glow = (colour, intensity = 0.6) => mat(colour, { emissive: colour, emissiveIntensity: intensity });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const box = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
const cyl = (rt, rb, h, material, x, y, z, seg = 24) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z);

/** Every module model sits on y = 0 inside a 1 x 1 footprint. */
const MODULE_BUILDERS = {
  bunks(g) {
    const frame = mat('#6d28d9'); const sheet = mat('#ede9fe'); const pillow = mat('#ffffff');
    [0.12, 0.5].forEach((y) => {
      g.add(box(0.8, 0.08, 0.42, frame, 0, y, 0));
      g.add(box(0.76, 0.06, 0.38, sheet, 0, y + 0.07, 0));
      g.add(box(0.18, 0.06, 0.3, pillow, -0.27, y + 0.12, 0));
    });
    [[-0.38, -0.19], [0.38, -0.19], [-0.38, 0.19], [0.38, 0.19]].forEach(([x, z]) => g.add(box(0.05, 0.72, 0.05, frame, x, 0.36, z)));
  },
  med(g) {
    g.add(box(0.8, 0.5, 0.6, mat('#f8fafc'), 0, 0.25, 0));
    g.add(box(0.3, 0.09, 0.02, glow('#ef4444', 0.9), 0, 0.3, 0.31));
    g.add(box(0.09, 0.3, 0.02, glow('#ef4444', 0.9), 0, 0.3, 0.31));
    g.add(box(0.5, 0.06, 0.3, mat('#94a3b8'), 0, 0.53, 0));
  },
  food(g) {
    const wood = mat('#b45309'); const label = mat('#fbbf24');
    [[-0.2, 0.15, -0.12], [0.2, 0.15, -0.12], [0, 0.15, 0.2], [0, 0.45, -0.02]].forEach(([x, y, z]) => {
      g.add(box(0.36, 0.3, 0.32, wood, x, y, z));
      g.add(box(0.37, 0.06, 0.33, label, x, y, z));
    });
  },
  tank(g) {
    const blue = mat('#0ea5e9', { metalness: 0.4, roughness: 0.3 });
    g.add(cyl(0.34, 0.34, 0.75, blue, 0, 0.38, 0));
    g.add(cyl(0.36, 0.36, 0.05, mat('#0369a1'), 0, 0.2, 0));
    g.add(cyl(0.36, 0.36, 0.05, mat('#0369a1'), 0, 0.56, 0));
    g.add(cyl(0.08, 0.08, 0.08, mat('#e0f2fe'), 0, 0.8, 0));
  },
  watergen(g) {
    g.add(box(0.6, 0.7, 0.5, mat('#0891b2'), 0, 0.35, 0));
    for (let i = 0; i < 5; i += 1) g.add(box(0.5, 0.03, 0.02, mat('#cffafe'), 0, 0.2 + i * 0.1, 0.26));
    const drop = mesh(new THREE.SphereGeometry(0.12, 20, 16), glow('#67e8f9', 0.8), 0, 0.88, 0);
    drop.scale.set(1, 1.3, 1);
    g.add(drop);
  },
  hepa(g) {
    g.add(box(0.7, 0.7, 0.3, mat('#e2e8f0'), 0, 0.35, 0));
    g.add(mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 32), mat('#475569'), 0, 0.35, 0.16));
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const b = box(0.2, 0.06, 0.02, mat('#64748b'), 0.1, 0, 0);
      const arm = new THREE.Group(); arm.add(b); arm.rotation.z = (i * Math.PI) / 2; blades.add(arm);
    }
    blades.position.set(0, 0.35, 0.17); blades.name = 'spin';
    g.add(blades);
  },
  nbc(g) {
    const green = mat('#16a34a', { metalness: 0.3 });
    g.add(cyl(0.22, 0.22, 0.7, green, -0.15, 0.35, 0));
    g.add(cyl(0.22, 0.22, 0.7, green, 0.25, 0.35, 0));
    g.add(box(0.7, 0.1, 0.2, mat('#14532d'), 0.05, 0.75, 0));
    g.add(box(0.16, 0.16, 0.02, glow('#facc15', 0.5), -0.15, 0.4, 0.22));
  },
  scrubber(g) {
    g.add(mesh(new THREE.SphereGeometry(0.32, 28, 20), mat('#14b8a6', { metalness: 0.5, roughness: 0.25 }), 0, 0.45, 0));
    g.add(mesh(new THREE.TorusGeometry(0.33, 0.04, 10, 40), mat('#0f766e'), 0, 0.45, 0));
    [-0.3, 0.3].forEach((x) => g.add(cyl(0.05, 0.05, 0.45, mat('#5eead4'), x, 0.22, 0.12)));
    g.add(mesh(new THREE.SphereGeometry(0.06, 12, 10), glow('#99f6e4', 1), 0.12, 0.62, 0.25));
  },
  solar(g) {
    const panel = new THREE.Group();
    panel.add(box(0.85, 0.03, 0.55, mat('#1e3a8a', { metalness: 0.6, roughness: 0.2 }), 0, 0, 0));
    for (let i = -1; i <= 1; i += 1) panel.add(box(0.01, 0.035, 0.55, mat('#93c5fd'), i * 0.28, 0, 0));
    panel.rotation.x = -0.5; panel.position.set(0, 0.5, 0);
    g.add(panel);
    g.add(cyl(0.03, 0.03, 0.5, mat('#64748b'), 0, 0.25, 0));
    g.add(box(0.4, 0.22, 0.25, mat('#facc15'), 0.2, 0.11, 0.25));
  },
  diesel(g) {
    g.add(box(0.8, 0.5, 0.5, mat('#ea580c'), 0, 0.25, 0));
    g.add(box(0.6, 0.08, 0.4, mat('#7c2d12'), 0, 0.54, 0));
    g.add(cyl(0.05, 0.05, 0.4, mat('#334155'), 0.28, 0.75, -0.12));
    g.add(cyl(0.12, 0.12, 0.04, mat('#1f2937'), -0.2, 0.3, 0.26, 18).rotateX(Math.PI / 2));
  },
  geo(g) {
    g.add(box(0.7, 0.45, 0.55, mat('#991b1b'), 0, 0.23, 0));
    const coil = mesh(new THREE.TorusKnotGeometry(0.14, 0.035, 64, 8, 2, 5), glow('#fb923c', 0.7), 0, 0.65, 0);
    g.add(coil);
    g.add(cyl(0.05, 0.05, 0.3, mat('#fca5a5'), 0.22, 0.6, 0.15));
  },
  cooler(g) {
    g.add(box(0.75, 0.55, 0.5, mat('#e0f2fe'), 0, 0.28, 0));
    for (let i = 0; i < 6; i += 1) g.add(box(0.02, 0.4, 0.02, mat('#60a5fa'), -0.25 + i * 0.1, 0.28, 0.26));
    const flake = new THREE.Group();
    for (let i = 0; i < 3; i += 1) { const a = box(0.3, 0.03, 0.03, glow('#bae6fd', 0.9), 0, 0, 0); a.rotation.z = (i * Math.PI) / 3; flake.add(a); }
    flake.position.set(0, 0.72, 0); flake.name = 'spin';
    g.add(flake);
  },
  pump(g) {
    g.add(cyl(0.22, 0.26, 0.5, mat('#2563eb', { metalness: 0.4 }), 0, 0.25, 0));
    g.add(cyl(0.06, 0.06, 0.5, mat('#94a3b8'), 0.25, 0.4, 0).rotateZ(Math.PI / 2));
    g.add(cyl(0.06, 0.06, 0.35, mat('#94a3b8'), 0.45, 0.6, 0));
    g.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), glow('#60a5fa', 0.8), 0, 0.55, 0));
  },
  marinedoor(g) {
    g.add(box(0.8, 0.85, 0.12, mat('#475569', { metalness: 0.6 }), 0, 0.43, 0));
    g.add(box(0.62, 0.68, 0.04, mat('#64748b', { metalness: 0.6 }), 0, 0.43, 0.08));
    g.add(mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 24), mat('#cbd5e1', { metalness: 0.8 }), 0, 0.45, 0.12));
  },
  blastdoor(g) {
    const steel = mat('#1e293b', { metalness: 0.7, roughness: 0.35 });
    g.add(box(0.9, 0.9, 0.2, mat('#334155', { metalness: 0.6 }), 0, 0.45, 0));
    g.add(cyl(0.36, 0.36, 0.16, steel, 0, 0.45, 0.1, 40).rotateX(Math.PI / 2));
    g.add(mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 28), mat('#facc15', { metalness: 0.5 }), 0, 0.45, 0.2));
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      g.add(cyl(0.03, 0.03, 0.05, mat('#94a3b8'), Math.cos(a) * 0.3, 0.45 + Math.sin(a) * 0.3, 0.2).rotateX(Math.PI / 2));
    }
  }
};

export function buildModule(id) {
  const g = new THREE.Group();
  (MODULE_BUILDERS[id] || (() => {}))(g);
  g.userData.moduleId = id;
  return g;
}

/** A small cut-away block of the hull wall, for the hull picker. */
export function buildHull(hull) {
  const g = new THREE.Group();
  const wall = mat(hull.colour, { roughness: hull.id === 'steel' ? 0.35 : 0.9, metalness: hull.id === 'steel' ? 0.7 : 0.05 });
  const thick = hull.id === 'deep' ? 0.3 : hull.id === 'concrete' ? 0.2 : 0.07;
  g.add(box(0.9, thick, 0.9, wall, 0, 0.75, 0));
  g.add(box(thick, 0.75, 0.9, wall, -0.45 + thick / 2, 0.38, 0));
  g.add(box(thick, 0.75, 0.9, wall, 0.45 - thick / 2, 0.38, 0));
  g.add(box(0.9, 0.05, 0.9, mat('#1f2937'), 0, 0.02, 0));
  if (hull.id === 'steel') for (let i = 0; i < 5; i += 1) g.add(box(0.9, 0.02, 0.04, mat('#cbd5e1', { metalness: 0.8 }), 0, 0.79, -0.4 + i * 0.2));
  if (hull.id === 'concrete') for (let i = 0; i < 3; i += 1) g.add(cyl(0.015, 0.015, 0.9, mat('#b45309'), -0.25 + i * 0.25, 0.75, 0).rotateX(Math.PI / 2));
  if (hull.id === 'deep') g.add(box(1, 0.25, 1, mat('#78716c', { roughness: 1 }), 0, 1.02, 0));
  return g;
}

export function buildHazard(id) {
  const g = new THREE.Group();
  if (id === 'heatwave') {
    g.add(mesh(new THREE.SphereGeometry(0.35, 32, 24), glow('#f97316', 1.2), 0, 0.5, 0));
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const r = mesh(new THREE.ConeGeometry(0.06, 0.22, 8), glow('#fbbf24', 1), Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, 0);
      r.rotation.z = a - Math.PI / 2; g.add(r);
    }
  } else if (id === 'hypercane') {
    // A funnel of spinning rings with debris caught in it.
    for (let i = 0; i < 6; i += 1) {
      const ring = mesh(new THREE.TorusGeometry(0.07 + i * 0.065, 0.035 + i * 0.004, 8, 36), mat(i % 2 ? '#e0f2fe' : '#38bdf8', { roughness: 0.3 }), 0, 0.12 + i * 0.13, 0);
      ring.rotation.set(Math.PI / 2, 0, 0);
      g.add(ring);
    }
    [[0.3, 0.55, 0.1, '#a16207'], [-0.32, 0.7, -0.05, '#64748b'], [0.18, 0.85, -0.2, '#b45309']].forEach(([x, y, z, c]) => {
      const d = box(0.08, 0.08, 0.08, mat(c), x, y, z); d.rotation.set(0.6, 0.4, 0.3); g.add(d);
    });
  } else if (id === 'wildfire') {
    [[0, 0.4, 0, 0.3, 0.8, '#ef4444'], [-0.22, 0.3, 0.05, 0.2, 0.55, '#f97316'], [0.22, 0.28, -0.03, 0.2, 0.5, '#f97316'], [0, 0.3, 0.12, 0.15, 0.4, '#fde047']]
      .forEach(([x, y, z, r, h, c]) => g.add(mesh(new THREE.ConeGeometry(r, h, 16), glow(c, 1), x, y, z)));
    g.add(box(0.8, 0.06, 0.4, mat('#44403c'), 0, 0.03, 0));
  } else if (id === 'flood') {
    // A house half under water.
    g.add(box(0.5, 0.42, 0.45, mat('#f5f5f4'), 0, 0.33, 0));
    const roof = mesh(new THREE.ConeGeometry(0.42, 0.3, 4), mat('#dc2626'), 0, 0.69, 0);
    roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(box(0.12, 0.14, 0.02, mat('#38bdf8'), -0.12, 0.42, 0.23));
    g.add(box(0.12, 0.14, 0.02, mat('#38bdf8'), 0.12, 0.42, 0.23));
    g.add(box(1.05, 0.34, 1.05, mat('#2563eb', { transparent: true, opacity: 0.72, roughness: 0.1, metalness: 0.2 }), 0, 0.17, 0));
    for (let i = 0; i < 3; i += 1) {
      const w = mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20, Math.PI), mat('#bfdbfe'), -0.32 + i * 0.32, 0.34, 0.5);
      g.add(w);
    }
  }
  return g;
}

/** WebGL is unavailable in tests and on some locked-down school machines. */
export function hasWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (window.__bunkerForce2D) return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

// ---- Off-screen icon renderer ------------------------------------------------
// One renderer draws every icon once, then is thrown away: palettes show 18+
// models and browsers cap live WebGL contexts at about 16.
const iconCache = new Map();

export function renderIcons(entries, size = 160) {
  if (!hasWebGL()) return {};
  const pending = entries.filter(([key]) => !iconCache.has(key));
  if (pending.length) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      return {};
    }
    renderer.setPixelRatio(2);
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.6));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(2, 3, 2.5); scene.add(key);
    const rim = new THREE.DirectionalLight('#7dd3fc', 1.2); rim.position.set(-2, 1.5, -2); scene.add(rim);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(1.55, 1.45, 1.9);
    camera.lookAt(0, 0.42, 0);
    pending.forEach(([cacheKey, build]) => {
      const obj = build();
      scene.add(obj);
      renderer.render(scene, camera);
      iconCache.set(cacheKey, renderer.domElement.toDataURL('image/png'));
      scene.remove(obj);
      obj.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    });
    renderer.dispose();
    renderer.forceContextLoss?.();
  }
  return Object.fromEntries(entries.map(([k]) => [k, iconCache.get(k)]).filter(([, v]) => v));
}
