// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// No WebGL in tests: the 3D view is left out, the panels and buttons are real.
vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: () => null, OrbitControls: () => null, ContactShadows: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({ Celebration: () => null, GoalMarker: () => null }));
vi.mock('../src/features/universe/playground/stormReplay3d.jsx', () => ({ DamageRing: () => null, StormReplay: () => null, WindArrow: () => null }));

import { BuildBayModal } from '../src/features/universe/playground/BuildBayModal.jsx';
import { LAB_BUILD_ID } from '../src/features/universe/playground/missionBuilds.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { rotateAt } from '../src/features/universe/playground/buildBay.js';
import { facing } from '../src/features/universe/playground/buildGuide.js';
import {
  BLUEPRINT_HIDE_AT, LENS_MODES, STARTER_BLUEPRINTS, blueprintOffered, blueprintState, connectedSet, corridorShape, coverageLens,
  justCompleted, layoutStatus, localMask, motionPlan, neighbourMask, nextLens, normaliseLens, padDistances, powerLens, powerRole, windLens, windwardFace
} from '../src/features/universe/playground/buildVisuals.js';
import { checkMissionBuild } from '../src/features/universe/playground/missionBuilds.js';
import { FLAT_COLORS, TEXTURE_NAMES, getTexture, resetTextureSupport, surface, surfaceOrFlat, textureSupport } from '../src/features/universe/playground/textures3d.js';
import { ThumbFallback, thumbSupport } from '../src/features/universe/playground/partThumbs.jsx';
import { DROP_IN_SECONDS, dropInScale } from '../src/features/universe/playground/buildParts3d.jsx';
import { BACKDROPS, backdropFor } from '../src/features/universe/playground/planetBackdrop3d.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const it_ = (partId, x, z, rot = 0) => ({ partId, x, z, rot });

describe('textures3d: procedural textures with a clean jsdom fallback', () => {
  it('reports no texture support in jsdom and never touches a 2D canvas', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    resetTextureSupport();
    expect(textureSupport()).toBe(false);
    for (const n of TEXTURE_NAMES) expect(getTexture(n)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('falls back to flat colours with the brief’s PBR numbers', () => {
    const hull = surfaceOrFlat('hull');
    expect(hull.map).toBeUndefined();
    expect(hull.color).toBe(FLAT_COLORS.hull);
    expect([hull.roughness, hull.metalness]).toEqual([0.35, 0.35]);
    expect(surface('solar')).toMatchObject({ clearcoat: 0.65, clearcoatRoughness: 0.18 });
    expect(surface('concrete')).toMatchObject({ roughness: 0.92, metalness: 0 });
    expect(surfaceOrFlat('hazard').color).toBe(FLAT_COLORS.hazard);
    expect(surface('glass')).toMatchObject({ transparent: true });
  });

  it('also falls back when a canvas has no 2D context', () => {
    resetTextureSupport();
    const ua = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 Chrome');
    const ctx = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(textureSupport()).toBe(false);
    expect(getTexture('hullAlbedo')).toBeNull();
    ua.mockRestore(); ctx.mockRestore();
    resetTextureSupport();
  });
});

describe('Auto-connecting corridors', () => {
  it('reads n / e / s / w neighbours, the landing pad included, and whether it is joined', () => {
    const items = [it_('corridor', 4, 3), it_('crew-pod', 4, 2), it_('battery-bank', 5, 3)];
    expect(neighbourMask(items, 4, 3)).toEqual({ n: true, e: true, s: true, w: false, connected: true });
    expect(corridorShape(neighbourMask(items, 4, 3))).toBe('tee');
    const lone = [it_('corridor', 0, 0)];
    expect(neighbourMask(lone, 0, 0)).toEqual({ n: false, e: false, s: false, w: false, connected: false });
    expect(corridorShape(neighbourMask(lone, 0, 0))).toBe('none');
  });

  it('picks straight, elbow, tee, cross and dead-end pieces', () => {
    expect(corridorShape({ n: true, s: true })).toBe('straight');
    expect(corridorShape({ e: true, w: true })).toBe('straight');
    expect(corridorShape({ n: true, e: true })).toBe('elbow');
    expect(corridorShape({ n: true, e: true, w: true })).toBe('tee');
    expect(corridorShape({ n: true, e: true, s: true, w: true })).toBe('cross');
    expect(corridorShape({ w: true })).toBe('end');
  });

  it('turns the world mask into the part’s own frame', () => {
    const world = { n: true, e: false, s: false, w: false, connected: true };
    expect(localMask(world, 0)).toMatchObject({ n: true, e: false });
    // A quarter turn anticlockwise: the part's own east arm now points north.
    expect(localMask(world, 1)).toMatchObject({ e: true, n: false });
    expect(localMask(world, 2)).toMatchObject({ s: true });
    expect(localMask(world, 3)).toMatchObject({ w: true });
    expect(localMask(world, -1)).toEqual(localMask(world, 3));
  });

  it('lights lime when joined and powered, amber when not', () => {
    const items = [it_('corridor', 4, 3), it_('corridor', 0, 0)];
    const ok = layoutStatus(items, { powered: true });
    expect(ok.statusAt(items[0])).toMatchObject({ connected: true, live: true });
    expect(ok.statusAt(items[1])).toMatchObject({ connected: false, live: false });
    expect(layoutStatus(items, { powered: false }).statusAt(items[0]).live).toBe(false);
  });

  it('counts plot steps from the pad for the power-up ripple', () => {
    const items = [it_('corridor', 4, 3), it_('corridor', 4, 2), it_('field-lab', 0, 0)];
    const d = padDistances(items);
    expect(d.get('4,3')).toBe(1);
    expect(d.get('4,2')).toBe(2);
    expect(d.has('0,0')).toBe(false);
    expect(connectedSet(items).has('4,2')).toBe(true);
  });
});

describe('Facing cues', () => {
  it('names the side the door is on (+z), turning anticlockwise', () => {
    expect([0, 1, 2, 3].map((r) => facing(r).word)).toEqual(['south', 'east', 'north', 'west']);
  });

  it('puts the storm frame’s deflector on the face the wind hits', () => {
    expect(windwardFace(0, 'N')).toBe('back');
    expect(windwardFace(0, 'S')).toBe('front');
    expect(windwardFace(0, 'E')).toBe('side');
    expect(windwardFace(1, 'E')).toBe('front');
    expect(windwardFace(3, 'E')).toBe('back');
    expect(windwardFace(0, null)).toBe('front');
  });

  it('turns both ways from the selection chip', () => {
    const items = [it_('crew-pod', 1, 1, 0)];
    expect(rotateAt(items, 1, 1)[0].rot).toBe(1);
    expect(rotateAt(items, 1, 1, 3)[0].rot).toBe(3);
    expect(rotateAt([it_('crew-pod', 1, 1, 3)], 1, 1, 1)[0].rot).toBe(0);
  });
});

describe('Engineering lenses', () => {
  it('has four modes and cycles through them', () => {
    expect(LENS_MODES.map((l) => l.id)).toEqual(['normal', 'power', 'wind', 'coverage']);
    expect(nextLens('normal')).toBe('power');
    expect(nextLens('coverage')).toBe('normal');
    expect(normaliseLens('x-ray')).toBe('normal');
  });

  it('power: gold makers, cyan stores, blue users, amber when cut off or short', () => {
    expect(powerRole('solar-float-array')).toBe('source');
    expect(powerRole('battery-bank')).toBe('store');
    expect(powerRole('crew-pod')).toBe('consumer');
    expect(powerRole('corridor')).toBe('none');
    const items = [it_('solar-float-array', 4, 3), it_('crew-pod', 0, 0)];
    const lens = powerLens(items, { powered: true });
    expect(lens[0]).toMatchObject({ role: 'source', off: false, color: '#facc15' });
    expect(lens[1]).toMatchObject({ role: 'consumer', off: true, color: '#f59e0b' });
    expect(powerLens([it_('crew-pod', 4, 3)], { powered: false })[0].off).toBe(true);
  });

  it('wind: calm pockets behind frames across the wind, exposed parts flagged', () => {
    const items = [it_('storm-frame', 4, 2, 0), it_('shelter-pod', 4, 3), it_('field-lab', 0, 0)];
    const lens = windLens(items, 'N');
    expect(lens.shadow.some((c) => c.x === 4 && c.z === 3)).toBe(true);
    expect(lens.exposed.some((e) => e.x === 4 && e.z === 3)).toBe(false);
    expect(lens.exposed.find((e) => e.x === 0 && e.z === 0)).toMatchObject({ tall: true });
    // Side-on to an east wind: no calm pocket.
    expect(windLens(items, 'E').shadow).toHaveLength(0);
  });

  it('coverage: rain gauge cone blocked by a tall neighbour, sensor spacing, alarm ring', () => {
    const zones = coverageLens([it_('rain-gauge', 2, 2), it_('field-lab', 3, 2), it_('wind-sensor', 6, 6), it_('wind-sensor', 7, 7), it_('storm-alarm', 0, 8)]);
    expect(zones.find((z) => z.kind === 'cone')).toMatchObject({ ok: false, blockers: [[3, 2]] });
    expect(zones.filter((z) => z.kind === 'square').every((z) => !z.ok)).toBe(true);
    expect(zones.find((z) => z.partId === 'storm-alarm')).toMatchObject({ kind: 'ring', radius: 3 });
    expect(coverageLens([it_('rain-gauge', 2, 2)])[0].ok).toBe(true);
  });
});

describe('Starter blueprint', () => {
  it('is offered only for the Step 1 lab build', () => {
    expect(blueprintOffered(LAB_BUILD_ID)).toBe(true);
    expect(blueprintOffered('crew-storm-shelter')).toBe(false);
    expect(blueprintOffered(null)).toBe(false);
  });

  it('is a layout that meets every lab goal', () => {
    expect(checkMissionBuild(LAB_BUILD_ID, STARTER_BLUEPRINTS[LAB_BUILD_ID]).done).toBe(true);
  });

  it('shows when toggled on, and hides once 2 parts are placed', () => {
    expect(blueprintState(LAB_BUILD_ID, [], false).visible).toBe(false);
    expect(blueprintState(LAB_BUILD_ID, [], true)).toMatchObject({ visible: true, placed: 0 });
    const one = [it_('field-lab', 5, 4)];
    const s1 = blueprintState(LAB_BUILD_ID, one, true);
    expect(s1.visible).toBe(true);
    expect(s1.cells.some((c) => c.x === 5 && c.z === 4)).toBe(false); // a filled plot drops out
    const two = [...one, it_('wind-sensor', 6, 4)];
    expect(BLUEPRINT_HIDE_AT).toBe(2);
    expect(blueprintState(LAB_BUILD_ID, two, true).visible).toBe(false);
    expect(blueprintState('crew-storm-shelter', [], true).visible).toBe(false);
  });
});

describe('Calm visuals gating', () => {
  it('turns every animation off under calm visuals or without motion', () => {
    const on = motionPlan({ motion: true, calm: false });
    expect(Object.values(on).every(Boolean)).toBe(true);
    expect(Object.values(motionPlan({ motion: true, calm: true })).some(Boolean)).toBe(false);
    expect(Object.values(motionPlan({ motion: false, calm: false })).some(Boolean)).toBe(false);
    expect(Object.keys(on).sort()).toEqual(['corridorPulse', 'dropIn', 'flow', 'motes', 'ripple', 'spin', 'windRibbons']);
  });

  it('runs the power-up ripple only when goals flip from not done to done', () => {
    expect(justCompleted(false, true)).toBe(true);
    expect(justCompleted(true, true)).toBe(false);
    expect(justCompleted(false, false)).toBe(false);
  });

  it('springs a part in over about 220 ms and settles at full size', () => {
    expect(DROP_IN_SECONDS).toBeCloseTo(0.22);
    expect(dropInScale(0)).toBeCloseTo(0.55);
    expect(dropInScale(1)).toBeCloseTo(1);
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(dropInScale))).toBeGreaterThan(1); // a small overshoot
  });
});

describe('Planet backdrops and thumbnails', () => {
  it('matches each of the four worlds and falls back by kind', () => {
    expect(backdropFor('thalassa').feature).toBe('sea');
    expect(backdropFor('aurelia').feature).toBe('terraces');
    expect(backdropFor('nyxara').feature).toBe('ice');
    expect(backdropFor('tempestra').feature).toBe('basalt');
    expect(backdropFor('unknown', 'ice')).toBe(BACKDROPS.nyxara);
    expect(backdropFor('unknown', 'gas')).toBe(BACKDROPS.aurelia);
  });

  it('uses the SVG badge where WebGL is not available', async () => {
    expect(thumbSupport()).toBe(false);
    const host = document.createElement('div');
    const root = createRoot(host);
    await act(async () => root.render(<ThumbFallback partId="solar-float-array" />));
    expect(host.querySelector('svg.bb-thumb').textContent).toBe('SOL');
    await act(async () => root.unmount());
  });
});

describe('Build Bay UI: lenses, blueprint and thumbnails', () => {
  const planet = { id: 'thalassa', name: 'Thalassa', kind: 'ocean' };
  let host; let root;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
  const render = async (el) => { await act(async () => root.render(el)); };
  const radios = () => [...host.querySelectorAll('[role="radio"]')];
  const key = async (k) => { await act(async () => host.querySelector('.bb-overlay').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))); };

  it('switches lenses with the segmented control and with L, and shows a key', async () => {
    await render(<BuildBayModal state={initialPlaygroundState()} planet={planet} onClose={() => {}} motion={false} />);
    expect(radios().map((r) => r.textContent.trim())).toEqual(['Normal', '⚡ Power flow', '💨 Wind & hazard', '🛡️ Coverage & clearance']);
    expect(radios()[0].getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.bb-lens-key')).toBeNull();
    await act(async () => radios()[1].click());
    expect(radios()[1].getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.bb-lens-key').textContent).toContain('Makes power');
    expect(host.querySelector('.bb-message').textContent).toMatch(/Power flow/);
    await key('l');
    expect(radios()[2].getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('.bb-lens-key').textContent).toContain('Calm pocket');
    await key('L');
    expect(radios()[3].getAttribute('aria-checked')).toBe('true');
    await key('l');
    expect(radios()[0].getAttribute('aria-checked')).toBe('true');
  });

  it('offers the starter blueprint on the lab build, and it hides after 2 parts', async () => {
    await render(<BuildBayModal state={initialPlaygroundState()} planet={planet} challengeId={LAB_BUILD_ID} onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    const toggle = () => host.querySelector('.bb-blueprint input');
    expect(toggle().checked).toBe(false);
    await act(async () => toggle().click());
    expect(toggle().checked).toBe(true);
    expect(host.querySelector('.bb-message').textContent).toMatch(/Starter blueprint on/);
    const s = { ...initialPlaygroundState(), buildLayouts: { thalassa: { items: [it_('field-lab', 5, 4), it_('wind-sensor', 6, 4)] } } };
    await act(async () => root.unmount());
    root = createRoot(host);
    await render(<BuildBayModal state={s} planet={planet} challengeId={LAB_BUILD_ID} onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    expect(toggle().disabled).toBe(true);
  });

  it('never offers the blueprint on a crew mission build', async () => {
    const s = { ...initialPlaygroundState(), crewMissions: { 'crew-storm-shelter': { status: 'success' } } };
    await render(<BuildBayModal state={s} planet={planet} challengeId="crew-storm-shelter" onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    expect(host.querySelector('.bb-blueprint')).toBeNull();
  });

  it('shows a picture on every part card (SVG badge in tests)', async () => {
    await render(<BuildBayModal state={initialPlaygroundState()} planet={planet} onClose={() => {}} motion={false} />);
    const cards = [...host.querySelectorAll('.bb-part')];
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.querySelector('.bb-thumb'))).toBe(true);
  });
});
