/**
 * Real-NASA Exoplanet Physics Profiles & Weekly Discovery Bulletin (Gemini backend).
 *
 * Derives deterministic planetary hazard traits, solar/thermal modifiers, human-health
 * risk flags, and sourced NASA Exoplanet Archive weekly discovery bulletins strictly
 * from the offline verified snapshot (scripts/data/nasa-exoplanets-snapshot.json).
 * Zero live HTTP calls to NASA at runtime.
 */

import nasaSnapshot from '../../../scripts/data/nasa-exoplanets-snapshot.json' with { type: 'json' };
import { PLANET_GALAXY_MAP, getGalaxyMeta } from './planetAllocation.js';

export const PHYSICS_HAZARD_PROFILES = Object.freeze({
  'high-gravity': {
    id: 'high-gravity',
    label: 'High Surface Gravity',
    domain: 'human-health',
    recommendedRole: 'medic',
    summary: 'Heavy surface gravity increases structural load and human musculoskeletal/cardiovascular fatigue.'
  },
  'tidal-locking': {
    id: 'tidal-locking',
    label: 'Tidal Locking & Terminator Winds',
    domain: 'maths-physics',
    recommendedRole: 'engineer',
    summary: 'Ultra-short orbit locks one hemisphere toward the star, driving fierce day-to-night terminator wind shear.'
  },
  'extreme-flux': {
    id: 'extreme-flux',
    label: 'Extreme Solar & Thermal Flux',
    domain: 'science',
    recommendedRole: 'scientist',
    summary: 'Intense stellar irradiance stresses thermal shields and drives surface temperatures past rock-melting thresholds.'
  },
  'm-dwarf-flares': {
    id: 'm-dwarf-flares',
    label: 'M-Dwarf Superflare Radiation',
    domain: 'human-health',
    recommendedRole: 'medic',
    summary: 'Cool M-dwarf host stars emit sudden UV/X-ray flares requiring radiation dosimetry and shielded habitats.'
  },
  'low-insolation-cryo': {
    id: 'low-insolation-cryo',
    label: 'Cryogenic Low-Sunlight Regime',
    domain: 'maths-physics',
    recommendedRole: 'engineer',
    summary: 'Weak distant sunlight (< 0.4× Earth) requires thermal insulation, subsurface heat, and hypothermia protection.'
  }
});

/**
 * Computes deterministic physical traits and environmental modifiers from real NASA telemetry.
 */
export function derivePlanetPhysics(planetId) {
  const rec = nasaSnapshot?.planets?.[planetId];
  if (!rec) return null;

  const traits = [];
  if (rec.orbitalPeriodDays !== null && rec.orbitalPeriodDays < 15) {
    traits.push('tidal-locking');
  }
  if (rec.insolationEarth !== null && rec.insolationEarth > 50) {
    traits.push('extreme-flux');
  }
  if (rec.starTeffK !== null && rec.starTeffK < 3900) {
    traits.push('m-dwarf-flares');
  }
  if (rec.insolationEarth !== null && rec.insolationEarth < 0.4) {
    traits.push('low-insolation-cryo');
  }
  if (rec.surfaceGravityG !== null && rec.surfaceGravityG >= 1.8) {
    traits.push('high-gravity');
  }

  // Solar factor bounded safely for gameplay (0.35..2.0) from real insolation S⊕
  const rawInsol = rec.insolationEarth;
  const solarEfficiency = rawInsol === null
    ? 0.4
    : Math.max(0.35, Math.min(2.0, Math.round(Math.sqrt(Math.max(0.05, rawInsol)) * 100) / 100));

  const radiationRisk = traits.includes('m-dwarf-flares')
    ? 'high'
    : traits.includes('extreme-flux')
      ? 'elevated'
      : 'moderate';

  const healthAlerts = [];
  if (traits.includes('high-gravity')) {
    healthAlerts.push(`Surface gravity ~${rec.surfaceGravityG} g: limit carry loads and monitor cardiovascular strain.`);
  }
  if (traits.includes('m-dwarf-flares')) {
    healthAlerts.push(`M-dwarf host (${rec.starTeffK} K): track cumulative radiation dose (mSv) behind water/shield walls.`);
  }
  if (traits.includes('low-insolation-cryo')) {
    healthAlerts.push(`Cold low-light regime (${rec.eqTempK ?? '?'} K): guard against hypothermia and Vitamin D / circadian deficit.`);
  }
  if (traits.includes('extreme-flux') || traits.includes('tidal-locking')) {
    healthAlerts.push(`Extreme thermal contrast (${rec.eqTempK ?? '?'} K): shelter inside insulated habitats and monitor hydration.`);
  }

  return {
    planetId,
    galaxyId: PLANET_GALAXY_MAP[planetId] || rec.galaxyId,
    nasaPlanet: rec.plName,
    nasaHost: rec.hostname,
    dataMode: rec.dataMode,
    distanceLy: rec.distanceLy,
    surfaceGravityG: rec.surfaceGravityG,
    eqTempK: rec.eqTempK,
    insolationEarth: rec.insolationEarth,
    orbitalPeriodDays: rec.orbitalPeriodDays,
    starTeffK: rec.starTeffK,
    solarEfficiency,
    radiationRisk,
    traits,
    hazardProfiles: traits.map((t) => PHYSICS_HAZARD_PROFILES[t]).filter(Boolean),
    healthAlerts,
    nasaArchiveUrl: rec.nasaArchiveUrl,
    source: nasaSnapshot.source
  };
}

/**
 * Builds a deterministic, PII-free Weekly NASA Exoplanet Discovery & Physics Bulletin
 * rotating cleanly by `week` (1-indexed) and spotlighting the learner's active planet.
 */
export function buildAstronomyBulletin({ planetId = 'thalassa', week = 1 } = {}) {
  const allIds = Object.keys(nasaSnapshot?.planets || {});
  const safeWeek = Number.isInteger(week) && week >= 1 ? week : 1;
  const activePhysics = derivePlanetPhysics(planetId) || derivePlanetPhysics('thalassa');
  const spotlightId = allIds.length > 0 ? allIds[(safeWeek - 1) % allIds.length] : 'thalassa';
  const spotlight = derivePlanetPhysics(spotlightId);
  const activeGalaxy = activePhysics ? getGalaxyMeta(activePhysics.galaxyId) : null;
  const spotlightGalaxy = spotlight ? getGalaxyMeta(spotlight.galaxyId) : null;

  return {
    week: safeWeek,
    snapshotVersion: nasaSnapshot.snapshotVersion,
    fetchedAt: nasaSnapshot.fetchedAt,
    source: nasaSnapshot.source,
    activePlanet: activePhysics
      ? {
          ...activePhysics,
          galaxyName: activeGalaxy?.name || activePhysics.galaxyId
        }
      : null,
    weeklySpotlight: spotlight
      ? {
          ...spotlight,
          galaxyName: spotlightGalaxy?.name || spotlight.galaxyId,
          headline: spotlight.dataMode === 'confirmed-milky-way'
            ? `NASA Archive Spotlight: ${spotlight.nasaPlanet} (${spotlight.distanceLy.toLocaleString('en-US')} ly away)`
            : `NASA Physical Analog Spotlight: ${spotlight.nasaPlanet} (modeling ${spotlightGalaxy?.realName || 'distant worlds'})`
        }
      : null
  };
}
