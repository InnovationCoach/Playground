import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  buildSurfaceProfile,
  classifyTerrainType,
  starColorFromTeff
} from '../server/lib/universe/nasaSurfaceModel.js';
import {
  buildAstronomyBulletin,
  derivePlanetPhysics,
  getCachedDonkiSpaceWeather,
  resetDonkiCacheForTests
} from '../server/lib/universe/realPhysicsHazards.js';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const CATALOG_PATH = path.join(REPO_ROOT, 'public', 'cosmos', 'v2', 'catalog.json');
const SNAPSHOT_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-exoplanets-snapshot.json');
const ANALOGS_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-surface-analogs.json');
const GALAXIES_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-galaxies-snapshot.json');

const VALID_TERRAINS = new Set(['magma', 'twilight-basalt', 'ocean', 'hycean-storm', 'cryo-ice']);

describe('NASA Fact-Driven 3D Exoplanet Landing Surfaces & DONKI Cache', () => {
  it('populates valid surfaceProfile and NASA Image Library surfaceAnalog on all 17 catalog planets', () => {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
    expect(catalog.catalogVersion).toBe('2.6.0-real-cosmos-nasa-ned');
    expect(catalog.planets).toHaveLength(17);

    for (const p of catalog.planets) {
      const sp = p.astronomy?.surfaceProfile;
      const analog = p.astronomy?.surfaceAnalog;
      expect(sp, `missing surfaceProfile on ${p.id}`).toBeTruthy();
      expect(VALID_TERRAINS.has(sp.terrainType), `invalid terrainType on ${p.id}`).toBe(true);
      expect(sp.sky?.top).toMatch(/^#[0-9a-f]{6}$/i);
      expect(sp.sky?.horizon).toMatch(/^#[0-9a-f]{6}$/i);
      expect(sp.sky?.starHex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(sp.skyBodies?.starCount === 1 || sp.skyBodies?.starCount === 2).toBe(true);
      expect(sp.skyBodies?.renderStarRadiusScale).toBeGreaterThanOrEqual(0.6);
      expect(sp.skyBodies?.renderStarRadiusScale).toBeLessThanOrEqual(7.5);
      expect(sp.weather?.gravityFallMultiplier).toBeGreaterThanOrEqual(0.55);
      expect(sp.weather?.gravityFallMultiplier).toBeLessThanOrEqual(2.2);
      expect(sp.modelHonestyNote).toContain('NASA Exoplanet Archive');

      expect(analog, `missing surfaceAnalog on ${p.id}`).toBeTruthy();
      expect(analog.nasaId).toBeTruthy();
      expect(analog.credit).toContain('NASA');
      expect(analog.thumbUrl).toMatch(/^https:\/\//);
      expect(analog.nasaPageUrl).toMatch(/^https:\/\/images\.nasa\.gov\/details\//);
    }
  });

  it('derives astrophysically distinct landing surfaces (red giant, lava, twin suns, high-g ocean, hycean, cryo)', () => {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
    const byId = new Map(catalog.planets.map((p) => [p.id, p.astronomy]));

    // Vulcara (Kepler-91 b): giant star fills ~44 deg of sky over magma crust
    const vulcara = byId.get('vulcara');
    expect(vulcara.surfaceProfile.terrainType).toBe('magma');
    expect(vulcara.surfaceProfile.skyBodies.starAngularDeg).toBeGreaterThan(40);
    expect(vulcara.surfaceProfile.skyBodies.renderStarRadiusScale).toBeGreaterThanOrEqual(5);

    // Ignis (Kepler-10 b): tidally locked ~33 deg star over silicate lava
    const ignis = byId.get('ignis');
    expect(ignis.surfaceProfile.terrainType).toBe('magma');
    expect(ignis.surfaceProfile.skyBodies.starAngularDeg).toBeGreaterThan(30);
    expect(ignis.surfaceProfile.skyBodies.tidallyLocked).toBe(true);
    expect(ignis.surfaceProfile.weather.precipitationType).toBe('embers');

    // Circumbinary twin-sun worlds (Kepler-16 b, Kepler-47 c, Kepler-47 b)
    for (const pid of ['nyxara', 'zephyria', 'obsidian-reach']) {
      const a = byId.get(pid);
      expect(a.starCount).toBe(2);
      expect(a.surfaceProfile.skyBodies.starCount).toBe(2);
      expect(a.surfaceProfile.sky.secondaryStarHex).toMatch(/^#[0-9a-f]{6}$/i);
    }

    // NASA PSCompPars pl_bmasselim = 1 upper-limit worlds: Kepler-22 b, Kepler-62 b, Kepler-62 e, Kepler-62 f
    const upperLimitPlanets = catalog.planets.filter((p) => p.astronomy.surfaceProfile.weather.massIsUpperLimit === true);
    expect(upperLimitPlanets.map((p) => p.astronomy.nasaPlanet).sort()).toEqual([
      'Kepler-22 b',
      'Kepler-62 b',
      'Kepler-62 e',
      'Kepler-62 f'
    ]);
    for (const p of upperLimitPlanets) {
      expect(p.astronomy.massIsUpperLimit).toBe(true);
      expect(p.astronomy.massLimitFlag).toBe(1);
      const telemetryFact = p.facts.find((f) => f.annotation === 'nasa-archive-telemetry');
      expect(telemetryFact?.text).toMatch(/mass at most \d/);
      expect(telemetryFact?.text).not.toMatch(/mass ~/);
    }

    // Thalassa (Kepler-22 b): ocean super-Earth with upper-limit mass (at most 2.06 g)
    const thalassa = byId.get('thalassa');
    expect(thalassa.surfaceProfile.terrainType).toBe('ocean');
    expect(thalassa.surfaceProfile.terrainLabel).toContain('(up to 2.06 g)');
    expect(thalassa.surfaceProfile.terrainLabel).not.toContain('~');
    expect(thalassa.surfaceProfile.weather.massIsUpperLimit).toBe(true);
    expect(thalassa.surfaceProfile.weather.gravityFallMultiplier).toBeLessThanOrEqual(1.3);

    // Pelagos (Kepler-62 e): ocean world with upper-limit gravity worded as "up to"
    expect(byId.get('pelagos').surfaceProfile.terrainLabel).toContain('(up to 13.89 g)');
    expect(byId.get('pelagos').surfaceProfile.weather.massIsUpperLimit).toBe(true);
    expect(byId.get('cinder').surfaceProfile.weather.massIsUpperLimit).toBe(true);
    expect(byId.get('frostholm').surfaceProfile.weather.massIsUpperLimit).toBe(true);

    // M-R relationship worlds are marked as estimated from planet size
    const mrPlanets = catalog.planets.filter((p) => p.astronomy.massProvenance === 'M-R relationship');
    expect(mrPlanets.map((p) => p.astronomy.nasaPlanet).sort()).toEqual([
      'Kepler-186 b',
      'Kepler-186 f',
      'Kepler-421 b',
      'Kepler-442 b',
      'Kepler-452 b'
    ]);
    for (const p of mrPlanets) {
      expect(p.astronomy.massIsEstimatedFromRadius).toBe(true);
      expect(p.astronomy.surfaceProfile.weather.massIsEstimatedFromRadius).toBe(true);
      const telemetryFact = p.facts.find((f) => f.annotation === 'nasa-archive-telemetry');
      expect(telemetryFact?.text).toContain('estimated from planet size');
    }

    // Does NOT guess massIsUpperLimit from > 4 g when pl_bmasselim is 0
    const measuredHeavy = buildSurfaceProfile({
      planetId: 'synthetic-heavy',
      eqTempK: 290,
      starTeffK: 5600,
      orbitalPeriodDays: 200,
      surfaceGravityG: 5.0,
      massIsUpperLimit: false,
      massLimitFlag: 0
    });
    expect(measuredHeavy.weather.massIsUpperLimit).toBe(false);
    expect(measuredHeavy.terrainLabel).toBe('High-Gravity Super-Earth Ocean (5 g)');

    // Tempestra (K2-18 b): M-dwarf Hycean storm world with strong aurora
    const tempestra = byId.get('tempestra');
    expect(tempestra.surfaceProfile.terrainType).toBe('hycean-storm');
    expect(tempestra.surfaceProfile.skyBodies.auroraIntensity).toBeGreaterThanOrEqual(0.8);

    // Glaciera (OGLE-2005-BLG-390L b): 50 K frozen super-Earth
    expect(byId.get('glaciera').surfaceProfile.terrainType).toBe('cryo-ice');
    expect(starColorFromTeff(3457)).not.toBe(starColorFromTeff(5757));
    expect(classifyTerrainType({ eqTempK: 1800 })).toBe('magma');
    expect(buildSurfaceProfile(null)).toBeNull();
  });

  it('caches NASA DONKI space weather for 6 hours, picks strongest flare, and never leaks api keys', async () => {
    resetDonkiCacheForTests();
    const mockFetch = vi.fn();

    // Unset API key -> zero network calls, offline fallback
    const offline = await getCachedDonkiSpaceWeather({ apiKey: '', fetchImpl: mockFetch, nowMs: 1_000_000 });
    expect(offline.mode).toBe('offline');
    expect(mockFetch).not.toHaveBeenCalled();

    // Synthetic key -> fetches once, picks strongest flare (X1.5 over M2.1), caches 6h
    const syntheticKey = 'SYNTHETIC_TEST_KEY_NOT_REAL';
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { flrID: '2026-12-01T01:00:00-FLR-001', classType: 'M2.1', peakTime: '2026-12-01T01:20Z', sourceLocation: 'N12E34' },
        { flrID: '2026-12-02T05:00:00-FLR-002', classType: 'X1.5', peakTime: '2026-12-02T05:15Z', sourceLocation: 'S08W20' }
      ]
    });

    const live1 = await getCachedDonkiSpaceWeather({ apiKey: syntheticKey, fetchImpl: mockFetch, nowMs: 2_000_000 });
    expect(live1.mode).toBe('live-cached');
    expect(live1.recentSolarFlare.classType).toBe('X1.5');
    expect(JSON.stringify(live1)).not.toContain(syntheticKey);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Second call 1 hour later uses cache
    const live2 = await getCachedDonkiSpaceWeather({ apiKey: syntheticKey, fetchImpl: mockFetch, nowMs: 2_000_000 + 3_600_000 });
    expect(live2.recentSolarFlare.classType).toBe('X1.5');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Bulletin includes surfaceProfile, surfaceAnalog, and spaceWeather
    const bulletin = buildAstronomyBulletin({ planetId: 'tempestra', week: 2, spaceWeather: live2 });
    expect(bulletin.activePlanet.surfaceProfile.terrainType).toBe('hycean-storm');
    expect(bulletin.activePlanet.surfaceAnalog.nasaId).toBeTruthy();
    expect(bulletin.spaceWeather.recentSolarFlare.classType).toBe('X1.5');
    expect(derivePlanetPhysics('ignis').surfaceProfile.terrainType).toBe('magma');
  });

  it('stores zero api_key parameters or secrets in generated JSON files', () => {
    for (const filePath of [CATALOG_PATH, SNAPSHOT_PATH, ANALOGS_PATH, GALAXIES_PATH]) {
      const raw = fs.readFileSync(filePath, 'utf8');
      expect(raw).not.toMatch(/api_key=/i);
      expect(raw).not.toContain('NASA_API_KEY');
    }
  });
});
