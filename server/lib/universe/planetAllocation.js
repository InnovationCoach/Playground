/**
 * Balanced, capacity-aware Student-to-Planet Allocation Service.
 * Supports admin configuration up to 100 planets, galaxy balancing,
 * and disabled-planet exclusion without duplicating records.
 */

import { PLANET_PROFILES } from '../../../src/features/universe/playground/playgroundModel.js';
import nasaSnapshot from '../../../scripts/data/nasa-exoplanets-snapshot.json' with { type: 'json' };
import nasaGalaxies from '../../../scripts/data/nasa-galaxies-snapshot.json' with { type: 'json' };

export const DEFAULT_ALLOCATION_CONFIG = {
  maxPlanets: 100,
  maxStewardsPerPlanet: 3,
  disabledPlanetIds: []
};

const GALAXY_PLANET_COUNTS = Object.freeze({
  'lyra-spiral': 5,
  'aurora-elliptical': 5,
  'cygnus-nebula': 5,
  'helix-rift': 2
});

function buildGalaxyEntry(id, fallback) {
  const rec = nasaGalaxies?.galaxies?.[id];
  return {
    id,
    name: rec?.displayName || fallback.name,
    realName: rec?.realName || fallback.realName,
    catalogDesignation: rec?.catalogDesignation || fallback.catalogDesignation,
    morphology: rec?.morphology || fallback.morphology,
    distanceLy: rec?.distanceLy ?? fallback.distanceLy,
    raDeg: rec?.raDeg ?? null,
    decDeg: rec?.decDeg ?? null,
    redshift: rec?.redshift ?? null,
    medianDistanceMpc: rec?.medianDistanceMpc ?? null,
    nedUrl: rec?.nedUrl ?? null,
    dataMode: rec?.dataMode || fallback.dataMode,
    planetCount: GALAXY_PLANET_COUNTS[id] || 0
  };
}

export const UNIVERSE_GALAXIES = Object.freeze([
  buildGalaxyEntry('lyra-spiral', {
    name: 'Milky Way · Lyra Spiral',
    realName: 'Milky Way (Cygnus–Lyra Arm)',
    catalogDesignation: 'Milky Way · Kepler Field',
    morphology: 'Barred spiral (SBbc)',
    distanceLy: 635,
    dataMode: 'confirmed-milky-way'
  }),
  buildGalaxyEntry('aurora-elliptical', {
    name: 'Messier 87 · Aurora Elliptical',
    realName: 'Messier 87 (Virgo A)',
    catalogDesignation: 'M87 / NGC 4486',
    morphology: 'Supergiant elliptical (E0p)',
    distanceLy: 53500000,
    dataMode: 'extragalactic-analog'
  }),
  buildGalaxyEntry('cygnus-nebula', {
    name: 'Andromeda (M31) · Cygnus Vortex',
    realName: 'Andromeda Galaxy (M31 / NGC 224)',
    catalogDesignation: 'M31 / NGC 224',
    morphology: 'Grand spiral (SA(s)b)',
    distanceLy: 2500000,
    dataMode: 'extragalactic-analog'
  }),
  buildGalaxyEntry('helix-rift', {
    name: 'Centaurus A · Helix Rift',
    realName: 'Centaurus A (NGC 5128)',
    catalogDesignation: 'NGC 5128 / Cen A',
    morphology: 'Peculiar elliptical merger (S0 pec)',
    distanceLy: 12000000,
    dataMode: 'extragalactic-analog'
  })
]);

const GALAXY_BY_ID = new Map(UNIVERSE_GALAXIES.map((g) => [g.id, g]));

export function getGalaxyMeta(galaxyId) {
  return GALAXY_BY_ID.get(galaxyId) || null;
}

export function getPlanetAstronomy(planetId) {
  const rec = nasaSnapshot?.planets?.[planetId];
  if (!rec) return null;
  return {
    nasaPlanet: rec.plName,
    nasaHost: rec.hostname,
    dataMode: rec.dataMode,
    distanceLy: rec.distanceLy,
    radiusEarth: rec.radiusEarth,
    massEarth: rec.massEarth,
    surfaceGravityG: rec.surfaceGravityG,
    orbitalPeriodDays: rec.orbitalPeriodDays,
    semiMajorAxisAu: rec.semiMajorAxisAu,
    eqTempK: rec.eqTempK,
    insolationEarth: rec.insolationEarth,
    starTeffK: rec.starTeffK,
    discoveryMethod: rec.discoveryMethod,
    discoveryYear: rec.discoveryYear,
    discoveryFacility: rec.discoveryFacility,
    nasaArchiveUrl: rec.nasaArchiveUrl,
    source: nasaSnapshot.source
  };
}

export const PLANET_GALAXY_MAP = {
  thalassa: 'lyra-spiral',
  ignis: 'lyra-spiral',
  boreas: 'lyra-spiral',
  pelagos: 'lyra-spiral',
  cinder: 'lyra-spiral',
  aurelia: 'aurora-elliptical',
  glaciera: 'aurora-elliptical',
  pyros: 'aurora-elliptical',
  umbrion: 'aurora-elliptical',
  veridia: 'aurora-elliptical',
  nyxara: 'cygnus-nebula',
  koralis: 'cygnus-nebula',
  frostholm: 'cygnus-nebula',
  zephyria: 'cygnus-nebula',
  'obsidian-reach': 'cygnus-nebula',
  tempestra: 'helix-rift',
  vulcara: 'helix-rift'
};

/**
 * Selects the most balanced available exoplanet for `uid`.
 * - If `uid` is already assigned to an enabled planet, returns that planet.
 * - Otherwise picks an enabled planet under capacity, preferring:
 *   1) unoccupied planets (0 stewards)
 *   2) galaxies with fewer assigned stewards
 *   3) planets with lowest current steward count
 */
export function selectBalancedPlanet({
  uid,
  planetIds = Object.keys(PLANET_PROFILES),
  existingAssignments = {}, // { [planetId]: string[] }
  config = DEFAULT_ALLOCATION_CONFIG
} = {}) {
  if (!uid) return { ok: false, reason: 'missing-uid' };
  const maxPerPlanet = Math.max(1, Number(config?.maxStewardsPerPlanet) || DEFAULT_ALLOCATION_CONFIG.maxStewardsPerPlanet);
  const maxPlanets = Math.min(100, Math.max(1, Number(config?.maxPlanets) || DEFAULT_ALLOCATION_CONFIG.maxPlanets));
  const disabled = new Set(Array.isArray(config?.disabledPlanetIds) ? config.disabledPlanetIds : []);

  const activePool = planetIds.slice(0, maxPlanets).filter((id) => !disabled.has(id));
  if (!activePool.length) return { ok: false, reason: 'no-available-planets' };

  // Keep existing assignment if valid and enabled
  for (const pid of activePool) {
    const stewards = Array.isArray(existingAssignments[pid]) ? existingAssignments[pid] : [];
    if (stewards.includes(uid)) {
      return { ok: true, planetId: pid, galaxyId: PLANET_GALAXY_MAP[pid] || 'lyra-spiral', reused: true };
    }
  }

  // Count stewards per galaxy for balanced distribution
  const galaxyLoads = {};
  for (const pid of activePool) {
    const g = PLANET_GALAXY_MAP[pid] || 'lyra-spiral';
    const count = Array.isArray(existingAssignments[pid]) ? existingAssignments[pid].length : 0;
    galaxyLoads[g] = (galaxyLoads[g] || 0) + count;
  }

  const eligible = activePool
    .map((pid) => {
      const count = Array.isArray(existingAssignments[pid]) ? existingAssignments[pid].length : 0;
      const g = PLANET_GALAXY_MAP[pid] || 'lyra-spiral';
      return { pid, count, galaxyLoad: galaxyLoads[g] || 0 };
    })
    .filter((entry) => entry.count < maxPerPlanet);

  if (!eligible.length) {
    return { ok: false, reason: 'capacity-reached' };
  }

  eligible.sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count;
    if (a.galaxyLoad !== b.galaxyLoad) return a.galaxyLoad - b.galaxyLoad;
    return a.pid.localeCompare(b.pid);
  });

  const chosen = eligible[0];
  return {
    ok: true,
    planetId: chosen.pid,
    galaxyId: PLANET_GALAXY_MAP[chosen.pid] || 'lyra-spiral',
    reused: false
  };
}
