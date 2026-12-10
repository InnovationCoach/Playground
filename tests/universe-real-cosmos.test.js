import { describe, expect, it } from 'vitest';
import catalogV2 from '../public/cosmos/v2/catalog.json';
import nasaSnapshot from '../scripts/data/nasa-exoplanets-snapshot.json';
import { validateCatalog } from '../src/features/universe/explore/cosmosCatalog.js';
import { CURATED_NASA_PLANETS, PC_TO_LY } from '../scripts/sync-nasa-exoplanets.mjs';
import { buildRealCosmosCatalog } from '../scripts/build-real-cosmos-catalog.mjs';
import { UNIVERSE_GALAXIES, getGalaxyMeta, getPlanetAstronomy } from '../server/lib/universe/planetAllocation.js';
import { buildLearnerContext } from '../server/lib/universe/learnerContext.js';

describe('My Universe Real Cosmos & NASA Exoplanet Archive (Week 1)', () => {
  it('maintains a verified offline NASA Exoplanet Archive snapshot for all 17 curated worlds', () => {
    expect(nasaSnapshot.table).toBe('pscomppars');
    expect(nasaSnapshot.source).toContain('NASA Exoplanet Archive');
    expect(nasaSnapshot.pcToLyFactor).toBeCloseTo(PC_TO_LY, 5);
    expect(nasaSnapshot.planetCount).toBe(17);
    expect(CURATED_NASA_PLANETS).toHaveLength(17);

    for (const spec of CURATED_NASA_PLANETS) {
      const rec = nasaSnapshot.planets[spec.planetId];
      expect(rec, spec.planetId).toBeDefined();
      expect(rec.plName).toBe(spec.plName);
      expect(rec.hostname).toBeTruthy();
      expect(rec.distanceLy).toBeGreaterThan(0);
      expect(rec.orbitalPeriodDays).toBeGreaterThan(0);
      expect(rec.nasaArchiveUrl).toMatch(/^https:\/\/exoplanetarchive\.ipac\.caltech\.edu\/overview\//);
    }
  });

  it('passes validateCatalog() with zero errors and preserves all 4 galaxy, 7 system, and 17 planet IDs', () => {
    expect(validateCatalog(catalogV2)).toEqual([]);
    expect(catalogV2.galaxies.map((g) => g.id)).toEqual([
      'lyra-spiral',
      'aurora-elliptical',
      'cygnus-nebula',
      'helix-rift'
    ]);
    expect(catalogV2.systems).toHaveLength(7);
    expect(catalogV2.planets).toHaveLength(17);

    // Approved dual-label galaxy names (Milky Way, Messier 87, Andromeda M31, Centaurus A)
    expect(catalogV2.galaxies.map((g) => g.name)).toEqual([
      'Milky Way · Lyra Spiral',
      'Messier 87 · Aurora Elliptical',
      'Andromeda (M31) · Cygnus Vortex',
      'Centaurus A · Helix Rift'
    ]);
  });

  it('enforces scientific honesty: Milky Way starter exoplanets are distant (>500 ly), and extragalactic worlds are explicitly tagged physical analogs', () => {
    const sysById = new Map(catalogV2.systems.map((s) => [s.id, s]));

    for (const p of catalogV2.planets) {
      const gid = sysById.get(p.systemId)?.galaxyId;
      expect(p.astronomy, p.id).toBeDefined();
      expect(p.astronomy.nasaPlanet).toBeTruthy();
      expect(p.astronomy.nasaHost).toBeTruthy();
      expect(p.astronomy.nasaArchiveUrl).toMatch(/^https:\/\/exoplanetarchive\.ipac\.caltech\.edu\/overview\//);

      const realFacts = p.facts.filter((f) => f.tag === 'real-science');
      const nasaFacts = realFacts.filter((f) => typeof f.annotation === 'string' && f.annotation.startsWith('nasa-archive-'));
      expect(nasaFacts.length, p.id).toBeGreaterThanOrEqual(2);
      for (const rf of realFacts) {
        expect(typeof rf.source === 'string' && rf.source.trim().length > 0, p.id).toBe(true);
      }
      for (const nf of nasaFacts) {
        expect(nf.source).toContain('NASA Exoplanet Archive');
      }

      if (gid === 'lyra-spiral') {
        expect(p.astronomy.dataMode).toBe('confirmed-milky-way');
        // Starter galaxy stays deep in the Cygnus-Lyra Kepler field, far from Earth/Solar System
        expect(p.astronomy.distanceLy).toBeGreaterThanOrEqual(500);
        expect(p.astronomy.nasaHost.toLowerCase()).not.toBe('sun');
        expect(p.name).toContain(p.astronomy.nasaPlanet);
      } else {
        expect(p.astronomy.dataMode).toBe('extragalactic-analog');
        expect(p.astronomy.analogNote).toMatch(/Physical analog/i);
        expect(realFacts.some((f) => /confirmed exoplanets live inside the Milky Way/i.test(f.text))).toBe(true);
      }
    }
  });

  it('is idempotent when rebuilding public/cosmos/v2/catalog.json from the snapshot', () => {
    const rebuilt = buildRealCosmosCatalog(catalogV2, nasaSnapshot);
    expect(validateCatalog(rebuilt)).toEqual([]);
    for (let i = 0; i < catalogV2.planets.length; i += 1) {
      expect(rebuilt.planets[i].facts).toEqual(catalogV2.planets[i].facts);
      expect(rebuilt.planets[i].astronomy).toEqual(catalogV2.planets[i].astronomy);
    }
  });

  it('aligns server planetAllocation and learnerContext with real galaxies and NASA exoplanet telemetry', () => {
    expect(UNIVERSE_GALAXIES.map((g) => g.name)).toEqual([
      'Milky Way · Lyra Spiral',
      'Messier 87 · Aurora Elliptical',
      'Andromeda (M31) · Cygnus Vortex',
      'Centaurus A · Helix Rift'
    ]);
    expect(getGalaxyMeta('cygnus-nebula')).toMatchObject({
      realName: 'Andromeda Galaxy',
      catalogDesignation: 'M31 / NGC 224',
      dataMode: 'extragalactic-analog'
    });

    const kepler22 = getPlanetAstronomy('thalassa');
    expect(kepler22).toMatchObject({
      nasaPlanet: 'Kepler-22 b',
      nasaHost: 'Kepler-22',
      dataMode: 'confirmed-milky-way'
    });

    const ctx = buildLearnerContext({
      uid: 'learner-1',
      orgId: 'org-test',
      playgroundState: { claimedPlanetId: 'thalassa', planets: {} }
    });
    expect(ctx.galaxyName).toBe('Milky Way · Lyra Spiral');
    expect(ctx.galaxyRealName).toBe('Milky Way (Deep Cygnus–Lyra Arm)');
    expect(ctx.astronomy).toMatchObject({
      nasaPlanet: 'Kepler-22 b',
      distanceLy: kepler22.distanceLy,
      eqTempK: kepler22.eqTempK
    });
  });
});
