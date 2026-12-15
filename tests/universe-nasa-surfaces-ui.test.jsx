// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// No WebGL in tests. useFrame callbacks are collected so a frame can be run by hand.
const frames = [];
vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: (fn) => { frames.push(fn); }, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: () => null, OrbitControls: () => null, ContactShadows: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({ Celebration: () => null, GoalMarker: () => null }));
vi.mock('../src/features/universe/playground/stormReplay3d.jsx', () => ({ DamageRing: () => null, StormReplay: () => null, WindArrow: () => null }));

import PROFILES from './fixtures/nasa-surface-profiles.json';
import {
  BACKDROPS, PlanetBackdrop, STAR_AZIMUTH_DEG, TWIN_OFFSET_DEG, backdropFor, domeElevation, precipSpeed, starPosition, stepParticles, surfaceLook
} from '../src/features/universe/playground/planetBackdrop3d.jsx';
import { buildCosmos } from '../src/features/universe/explore/cosmosCatalog.js';
import { readFileSync } from 'node:fs';
import { massIsUpperLimit } from '../src/features/universe/explore/realAstronomy.js';
import { factsSpeech, flareBanner, safeNasaUrl, surfaceFacts } from '../src/features/universe/playground/surfaceFacts.js';
import { NasaSurfaceCard } from '../src/features/universe/playground/NasaSurfaceCard.jsx';
import { ComfortProvider } from '../src/features/universe/playground/ComfortKit.jsx';
import { ACCOMMODATION_DEFAULTS } from '../src/features/universe/playground/comfort.js';
import { BuildBayModal } from '../src/features/universe/playground/BuildBayModal.jsx';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { loadAstronomyBulletin } from '../src/features/universe/playground/playgroundClient.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const prof = (id) => PROFILES[id].surfaceProfile;
const look = (id, kind) => backdropFor(id, kind, prof(id));

let host, root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); frames.length = 0; });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); });
const render = async (el) => { await act(async () => root.render(el)); };

describe('backdropFor: the 17-planet NASA surface engine', () => {
  it('gives Vulcara a giant low red-giant star', () => {
    const v = look('vulcara');
    expect(v.fromNasa).toBe(true);
    expect(v.feature).toBe('magma');
    expect(v.stars).toHaveLength(1);
    expect(v.stars[0].radiusDeg).toBeGreaterThan(look('thalassa').stars[0].radiusDeg * 6);
    expect(v.stars[0].elevationDeg).toBe(14);
    expect(v.tidallyLocked).toBe(true);
    expect(v.precipitation).toBe('embers');
  });

  it('gives Ignis magma, glowing fissures and a tidally locked star low in the sky', () => {
    const g = look('ignis');
    expect(g.terrainType).toBe('magma');
    expect(g.lavaGlow).toBeGreaterThan(0);
    expect(g.tidallyLocked).toBe(true);
    expect(g.stars[0].domeDeg).toBeLessThan(look('thalassa').stars[0].domeDeg);
  });

  it('gives Nyxara twin suns about 12° apart with the companion colour', () => {
    const n = look('nyxara');
    expect(n.feature).toBe('ice');
    expect(n.starCount).toBe(2);
    expect(n.stars).toHaveLength(2);
    expect(n.stars[1].azimuthDeg - n.stars[0].azimuthDeg).toBe(TWIN_OFFSET_DEG);
    expect(n.stars[1].hex).toBe(prof('nyxara').sky.secondaryStarHex);
  });

  it('gives Thalassa a 2.06 g ocean with brisker rain than Glaciera’s snow', () => {
    const t = look('thalassa');
    expect(t.feature).toBe('sea');
    expect(t.label).toMatch(/2\.06 g/);
    expect(t.fallSpeed).toBeCloseTo(1.44);
    expect(precipSpeed('rain', t.fallSpeed)).toBeGreaterThan(precipSpeed('rain', 1));
    expect(precipSpeed('snow', 0.93)).toBeLessThan(precipSpeed('snow', 1.44));
  });

  it('gives Tempestra a hycean storm deck with a strong M-dwarf aurora', () => {
    const t = look('tempestra');
    expect(t.feature).toBe('hycean');
    expect(t.aurora).toBeGreaterThanOrEqual(0.8);
  });

  it('gives Glaciera (50 K) deep-blue cryo-ice with high ice reflectivity', () => {
    const g = look('glaciera');
    expect(g.feature).toBe('ice');
    expect(g.label).toMatch(/50 K/);
    expect(g.iceReflectivity).toBeGreaterThan(0.5);
    expect(g.skyTop).toBe(prof('glaciera').sky.top);
  });

  it('keeps Aurelia’s golden terraces and maps twilight worlds to mesas', () => {
    expect(look('aurelia').feature).toBe('terraces');
    expect(look('umbrion').feature).toBe('twilight');
  });

  it('places stars on the dome facing the default camera, in a low visible band', () => {
    const [x, y, z] = starPosition({ domeDeg: 10, azimuthDeg: STAR_AZIMUTH_DEG }, 200);
    expect(y).toBeGreaterThan(0);
    expect(x).toBeLessThan(0); expect(z).toBeLessThan(0); // camera sits at +x, +z
    expect(domeElevation(14)).toBeLessThan(domeElevation(34));
    expect(domeElevation(80)).toBeLessThanOrEqual(36);
  });

  it('falls back to the four hand-made backdrops when there is no profile', () => {
    expect(backdropFor('thalassa')).toBe(BACKDROPS.thalassa);
    expect(backdropFor('vulcara', 'ice')).toBe(BACKDROPS.nyxara);
    expect(backdropFor('vulcara', 'ice', null)).toBe(BACKDROPS.nyxara);
    expect(backdropFor('unknown', 'gas', { terrainType: 'plasma' })).toBe(BACKDROPS.aurelia);
    expect(surfaceLook('x', {})).toBeNull();
  });

  it('ignores bad colours and numbers in a profile', () => {
    const l = surfaceLook('thalassa', { terrainType: 'ocean', sky: { top: 'red; x', fogNear: 'abc' }, skyBodies: { renderStarRadiusScale: 999, starCount: 5 } });
    expect(l.skyTop).toBe(BACKDROPS.thalassa.skyTop);
    expect(l.fogNear).toBe(BACKDROPS.thalassa.fogNear);
    expect(l.stars[0].radiusDeg).toBeLessThan(25);
    expect(l.stars).toHaveLength(2);
  });
});

describe('Calm Visuals and weather', () => {
  it('freezes particles without motion and moves them with it', () => {
    const xyz = new Float32Array([0, 10, 0, 5, 20, 5]);
    expect(stepParticles(xyz, { type: 'rain', fallSpeed: 2.06, dt: 0.05, motion: false })).toBe(false);
    expect(Array.from(xyz)).toEqual([0, 10, 0, 5, 20, 5]);
    expect(stepParticles(xyz, { type: 'rain', fallSpeed: 2.06, dt: 0.05, motion: true })).toBe(true);
    expect(xyz[1]).toBeLessThan(10);
    const embers = new Float32Array([0, 10, 0]);
    stepParticles(embers, { type: 'embers', dt: 0.05, motion: true });
    expect(embers[1]).toBeGreaterThan(10); // embers rise
  });

  it('renders every NASA surface in calm mode and runs a frame without throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // three.js tags are unknown to react-dom
    for (const id of Object.keys(PROFILES)) {
      await render(<PlanetBackdrop planetId={id} profile={prof(id)} flare motion={false} />);
      expect(() => frames.forEach((fn) => fn({ clock: { elapsedTime: 1 }, camera: {} }, 0.016))).not.toThrow();
      frames.length = 0;
    }
    await render(<PlanetBackdrop planetId="thalassa" kind="ocean" motion={false} />);
  });
});

describe('NASA Surface Model & Field Reference drawer', () => {
  it('turns catalog data into plain facts', () => {
    const f = surfaceFacts(PROFILES.thalassa);
    expect(f.label).toMatch(/2\.06 g/);
    const text = f.facts.map((x) => x.text).join(' | ');
    expect(text).toMatch(/Host star spans 0\.57° — 1\.07× wider than Earth's Sun/);
    expect(text).toMatch(/279 K \(6 °C\)/);
    expect(text).toMatch(/2\.06 g/);
    expect(surfaceFacts(PROFILES.nyxara).facts.some((x) => /Twin suns/.test(x.text))).toBe(true);
    expect(surfaceFacts(PROFILES.ignis).facts.some((x) => /Tidally locked/.test(x.text))).toBe(true);
    const upper = surfaceFacts({ ...PROFILES.thalassa, surfaceProfile: { ...prof('thalassa'), weather: { massIsUpperLimit: true } } });
    expect(upper.facts.find((x) => x.id === 'gravity').text).toMatch(/at most .*only an upper limit/);
    // NASA lists only an upper mass limit for these four, whatever the catalog's own flag says.
    const cosmos = buildCosmos(JSON.parse(readFileSync('public/cosmos/v2/catalog.json', 'utf8')));
    const limited = cosmos.planets.filter((p) => massIsUpperLimit(p.astronomy));
    expect(limited.map((p) => p.astronomy.nasaPlanet).sort()).toEqual(['Kepler-22 b', 'Kepler-62 b', 'Kepler-62 e', 'Kepler-62 f']);
    for (const p of limited) {
      expect(p.facts.map((x) => x.text).join(' ')).toMatch(/mass at most \d/);
      expect(surfaceFacts(p.astronomy).facts.find((x) => x.id === 'gravity').text).toMatch(/^Surface gravity at most/);
    }
    expect(surfaceFacts(cosmos.planetById('thalassa').astronomy).label).toContain('(up to 2.06 g)');
    expect(cosmos.planetById('ignis').facts.map((x) => x.text).join(' ')).toContain('mass ~3.24');
    expect(factsSpeech(f)).toMatch(/Field reference/);
    expect(surfaceFacts({})).toBeNull();
    expect(surfaceFacts(null)).toBeNull();
  });

  it('only allows https NASA Image Library links', () => {
    expect(safeNasaUrl('https://images.nasa.gov/details/PIA17897')).toBe('https://images.nasa.gov/details/PIA17897');
    expect(safeNasaUrl('http://images.nasa.gov/details/x')).toBeNull();
    expect(safeNasaUrl('javascript:alert(1)')).toBeNull();
    expect(safeNasaUrl('https://images.nasa.gov.evil.example/x')).toBeNull();
    expect(safeNasaUrl('https://api.nasa.gov/planetary/apod')).toBeNull();
  });

  it('shows the flare banner only on M-dwarf worlds with a real flare', () => {
    const sw = { recentSolarFlare: { classType: 'M1.2', peakTime: '2026-12-01T00:00Z' } };
    expect(flareBanner(surfaceFacts(PROFILES.tempestra), sw)).toMatch(/Real NASA DONKI Solar Flare Reference: M1\.2/);
    expect(flareBanner(surfaceFacts(PROFILES.thalassa), sw)).toBeNull();
    expect(flareBanner(surfaceFacts(PROFILES.tempestra), { recentSolarFlare: null })).toBeNull();
    expect(flareBanner(surfaceFacts(PROFILES.tempestra), null)).toBeNull();
  });

  it('is collapsed by default, then shows credit, honesty note and a safe NASA link', async () => {
    await render(<NasaSurfaceCard astronomy={PROFILES.thalassa} />);
    const btn = host.querySelector('.nsf-toggle');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.nsf-card')).toBeNull();
    await act(async () => btn.click());
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    const card = host.querySelector('.nsf-card');
    expect(card.textContent).toMatch(/Credit: NASA\/JPL-Caltech\/JSC/);
    expect(card.textContent).toMatch(/No telescope can directly photograph/);
    const a = card.querySelector('a');
    expect(a.getAttribute('href')).toMatch(/^https:\/\/images\.nasa\.gov\//);
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    const img = card.querySelector('img');
    expect(img.getAttribute('loading')).toBe('lazy');
    await act(async () => img.dispatchEvent(new Event('error')));
    expect(host.querySelector('.nsf-card img')).toBeNull();
  });

  it('hides a bad link, renders nothing without a profile, and offers Read aloud when on', async () => {
    const bad = { ...PROFILES.ignis, surfaceAnalog: { ...PROFILES.ignis.surfaceAnalog, nasaPageUrl: 'javascript:alert(1)', thumbUrl: 'http://x/y.jpg' } };
    await render(<NasaSurfaceCard astronomy={bad} defaultOpen />);
    expect(host.querySelector('.nsf-card a')).toBeNull();
    expect(host.querySelector('.nsf-card img')).toBeNull();
    await render(<NasaSurfaceCard astronomy={{ eqTempK: 300 }} />);
    expect(host.innerHTML).toBe('');
    window.speechSynthesis = { speak: vi.fn(), cancel: vi.fn() };
    window.SpeechSynthesisUtterance = function U(t) { this.text = t; };
    await render(<ComfortProvider value={{ acc: { ...ACCOMMODATION_DEFAULTS, tts: true }, setAcc: null, reflections: {}, saveReflection: null }}>
      <NasaSurfaceCard astronomy={PROFILES.glaciera} defaultOpen />
    </ComfortProvider>);
    expect(host.querySelector('.cf-read')?.textContent).toMatch(/Read these facts aloud/);
    delete window.speechSynthesis; delete window.SpeechSynthesisUtterance;
  });

  it('appears in the Build Bay with a Sky view button, and not without NASA data', async () => {
    const planet = { id: 'vulcara', name: 'Vulcara', kind: 'lava', astronomy: PROFILES.vulcara };
    await render(<BuildBayModal state={initialPlaygroundState()} planet={planet} onClose={() => {}} motion={false} />);
    expect(host.querySelector('.bb-nsf .nsf-toggle')).not.toBeNull();
    const sky = [...host.querySelectorAll('.bb-lens-btn')].find((b) => /Sky view/.test(b.textContent));
    expect(sky).toBeTruthy();
    await act(async () => sky.click());
    expect(sky.getAttribute('aria-pressed')).toBe('true');
    await render(<BuildBayModal state={initialPlaygroundState()} planet={{ id: 'thalassa', name: 'Thalassa', kind: 'ocean' }} onClose={() => {}} motion={false} />);
    expect(host.querySelector('.nsf-toggle')).toBeNull();
    expect([...host.querySelectorAll('.bb-lens-btn')].some((b) => /Sky view/.test(b.textContent))).toBe(false);
  });
});

describe('astronomy bulletin client', () => {
  it('returns null when signed out and never calls api.nasa.gov', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({}) });
    expect(await loadAstronomyBulletin({ auth: null })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it('reads the bulletin from our own API and ignores 404s', async () => {
    const auth = { currentUser: { getIdToken: async () => 'tok' } };
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, bulletin: { spaceWeather: { recentSolarFlare: { classType: 'X1.0' } } } }) });
    const b = await loadAstronomyBulletin({ auth, planetId: 'tempestra' });
    expect(b.spaceWeather.recentSolarFlare.classType).toBe('X1.0');
    expect(f.mock.calls[0][0]).toBe('/api/universe/playground/astronomy-bulletin?planetId=tempestra');
    f.mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) });
    expect(await loadAstronomyBulletin({ auth })).toBeNull();
    f.mockRejectedValueOnce(new Error('offline'));
    expect(await loadAstronomyBulletin({ auth })).toBeNull();
  });
});
