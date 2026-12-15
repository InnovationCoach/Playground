#!/usr/bin/env node
/**
 * Builds public/cosmos/v2/catalog.json with real galaxies and verified NASA Exoplanet
 * Archive telemetry from scripts/data/nasa-exoplanets-snapshot.json.
 *
 * Scientific honesty & backwards compatibility:
 * - All internal IDs (4 galaxies, 7 systems, 17 planets, environments, workstations) stay unchanged.
 * - Galaxy 1 (lyra-spiral -> Milky Way · Lyra Spiral) maps directly to confirmed Milky Way
 *   exoplanets far from Earth (>500 ly; no Solar System/Earth).
 * - Galaxies 2-4 (Messier 87, Andromeda M31, Centaurus A) are real extragalactic galaxies paired
 *   with explicitly tagged NASA Exoplanet Archive physical analogs (`dataMode: 'extragalactic-analog'`).
 * - Output is strictly validated with validateCatalog() before writing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from '../src/features/universe/explore/cosmosCatalog.js';
import { buildSurfaceProfile } from '../server/lib/universe/nasaSurfaceModel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SNAPSHOT_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-exoplanets-snapshot.json');
const ANALOGS_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-surface-analogs.json');
const GALAXIES_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-galaxies-snapshot.json');
const CATALOG_PATH = path.join(REPO_ROOT, 'public', 'cosmos', 'v2', 'catalog.json');

const NASA_FACT_SOURCE = 'NASA Exoplanet Archive (Caltech/IPAC), PSCompPars table';
const GALAXY_SOURCE = 'NASA/IPAC Extragalactic Database (NED, Caltech/JPL) & NASA Image Library';

export const REAL_GALAXIES = Object.freeze({
  'lyra-spiral': {
    name: 'Milky Way · Lyra Spiral',
    summary: 'Our home barred-spiral galaxy — exploring the Cygnus–Lyra arm (600–1,140 ly from Earth), where NASA’s Kepler telescope confirmed real exoplanets.',
    astronomy: {
      realName: 'Milky Way (Cygnus–Lyra Arm)',
      catalogDesignation: 'Milky Way · Kepler Field',
      morphology: 'Barred spiral (SBbc)',
      distanceLy: 635,
      distanceDisplay: '600–1,140 ly from Earth (~26,670 ly to Galactic Center)',
      dataMode: 'confirmed-milky-way',
      highlight: 'Confirmed NASA Exoplanet Archive worlds in the Milky Way (600–1,140 ly from Earth).',
      source: NASA_FACT_SOURCE
    }
  },
  'aurora-elliptical': {
    name: 'Messier 87 · Aurora Elliptical',
    summary: 'A supergiant elliptical galaxy in the Virgo Cluster, home to supermassive black hole M87* and a relativistic plasma jet.',
    astronomy: {
      realName: 'Messier 87 (Virgo A)',
      catalogDesignation: 'M87 / NGC 4486',
      morphology: 'Supergiant elliptical (E0p)',
      distanceLy: 53500000,
      distanceDisplay: '~53.5 million ly (Virgo Cluster)',
      dataMode: 'extragalactic-analog',
      highlight: 'Famous for supermassive black hole M87* and its relativistic plasma jet; worlds here are NASA Exoplanet Archive physical analogs.',
      source: GALAXY_SOURCE
    }
  },
  'cygnus-nebula': {
    name: 'Andromeda (M31) · Cygnus Vortex',
    summary: 'Our nearest major spiral neighbor in the Local Group — home to a trillion stars, bright star-forming dust rings, and extragalactic microlensing candidate PA-99-N2.',
    astronomy: {
      realName: 'Andromeda Galaxy (M31 / NGC 224)',
      catalogDesignation: 'M31 / NGC 224',
      morphology: 'Grand spiral (SA(s)b)',
      distanceLy: 2500000,
      distanceDisplay: '~2.5 million ly (Local Group)',
      dataMode: 'extragalactic-analog',
      highlight: 'Nearest grand spiral neighbor (blueshifted toward the Milky Way); worlds here are NASA Exoplanet Archive physical analogs.',
      source: GALAXY_SOURCE
    }
  },
  'helix-rift': {
    name: 'Centaurus A · Helix Rift',
    summary: 'The closest active radio galaxy to Earth, forged by a galaxy merger with a dark equatorial dust lane and powerful relativistic jets.',
    astronomy: {
      realName: 'Centaurus A (NGC 5128)',
      catalogDesignation: 'NGC 5128 / Cen A',
      morphology: 'Peculiar elliptical merger (S0 pec)',
      distanceLy: 12000000,
      distanceDisplay: '~12.0 million ly (Centaurus Group)',
      dataMode: 'extragalactic-analog',
      highlight: 'Active galactic nucleus with dramatic equatorial dust lane and relativistic jets; worlds here are NASA Exoplanet Archive physical analogs.',
      source: GALAXY_SOURCE
    }
  }
});

export const REAL_SYSTEMS = Object.freeze({
  'lyra-prime': {
    name: 'Lyra Prime (Kepler G-Star Sector)',
    starClass: 'Sun-like G/K dwarfs (5,300–5,710 K)',
    summary: 'Three real Kepler systems in the Cygnus–Lyra field (Kepler-22, Kepler-10, and Kepler-421) spanning ocean, lava, and cold outer worlds.',
    astronomy: {
      realName: 'Kepler Deep Field · G-Star Sector',
      hosts: ['Kepler-22', 'Kepler-10', 'Kepler-421'],
      dataMode: 'confirmed-milky-way',
      source: NASA_FACT_SOURCE
    }
  },
  'lyra-beacon': {
    name: 'Lyra Beacon (Kepler-62 System)',
    starClass: 'Orange dwarf (K2 V, 4,925 K)',
    summary: 'The real Kepler-62 multi-planet system 981 light-years away in Lyra, hosting scorching inner rocky worlds and habitable-zone super-Earths.',
    astronomy: {
      realName: 'Kepler-62',
      hosts: ['Kepler-62'],
      dataMode: 'confirmed-milky-way',
      source: NASA_FACT_SOURCE
    }
  },
  'aurora-core': {
    name: 'Aurora Core (M87 Inner Cluster)',
    starClass: 'Luminous G/A-analog cluster stars',
    summary: 'Dense inner-cluster orbits modeled on real NASA Exoplanet Archive super-Earths (Kepler-452 b, OGLE-2005-BLG-390L b, and CoRoT-7 b).',
    astronomy: {
      realName: 'M87 Inner Cluster (NASA Analogs)',
      hosts: ['Kepler-452', 'OGLE-2005-BLG-390L', 'CoRoT-7'],
      dataMode: 'extragalactic-analog',
      source: NASA_FACT_SOURCE
    }
  },
  'aurora-halo': {
    name: 'Aurora Halo (M87 Red-Dwarf Halo)',
    starClass: 'Red dwarf (M1 V, ~3,760 K)',
    summary: 'An ancient M-dwarf halo system modeled on the real Kepler-186 five-planet architecture, home to the first Earth-sized habitable-zone exoplanet.',
    astronomy: {
      realName: 'M87 Red-Dwarf Halo (Kepler-186 Analog)',
      hosts: ['Kepler-186'],
      dataMode: 'extragalactic-analog',
      source: NASA_FACT_SOURCE
    }
  },
  'cygnus-alpha': {
    name: 'Cygnus Alpha (M31 Outer Disc)',
    starClass: 'K-type outer disc stars (~4,400–4,925 K)',
    summary: 'Cool K-star orbits in Andromeda’s outer disc modeled on Kepler-16 b, Kepler-442 b, and Kepler-62 f.',
    astronomy: {
      realName: 'M31 Outer Disc (NASA Analogs)',
      hosts: ['Kepler-16', 'Kepler-442', 'Kepler-62'],
      dataMode: 'extragalactic-analog',
      source: NASA_FACT_SOURCE
    }
  },
  'cygnus-beta': {
    name: 'Cygnus Beta (M31 Circumbinary Arm)',
    starClass: 'Twin-sun G+M binary (5,636 K primary)',
    summary: 'A real-physics circumbinary system modeled on Kepler-47, where planets orbit a close pair of twin suns.',
    astronomy: {
      realName: 'M31 Circumbinary Arm (Kepler-47 Analog)',
      hosts: ['Kepler-47'],
      dataMode: 'extragalactic-analog',
      source: NASA_FACT_SOURCE
    }
  },
  'helix-forge': {
    name: 'Helix Forge (Centaurus A Dust Lane)',
    starClass: 'M-dwarf & K3 Red Giant analogs',
    summary: 'Extreme merger-lane worlds modeled on JWST-studied Hycean candidate K2-18 b and red-giant-skimming giant Kepler-91 b.',
    astronomy: {
      realName: 'Centaurus A Dust-Lane Frontier (NASA Analogs)',
      hosts: ['K2-18', 'Kepler-91'],
      dataMode: 'extragalactic-analog',
      source: NASA_FACT_SOURCE
    }
  }
});

const STORY_PLANET_NAMES = Object.freeze({
  thalassa: 'Thalassa',
  ignis: 'Ignis',
  boreas: 'Boreas',
  pelagos: 'Pelagos',
  cinder: 'Cinder',
  aurelia: 'Aurelia',
  glaciera: 'Glaciera',
  pyros: 'Pyros',
  umbrion: 'Umbrion',
  veridia: 'Veridia',
  nyxara: 'Nyxara',
  koralis: 'Koralis',
  frostholm: 'Frostholm',
  zephyria: 'Zephyria',
  'obsidian-reach': 'Obsidian Reach',
  tempestra: 'Tempestra',
  vulcara: 'Vulcara'
});

function formatDualPlanetName(planetId, nasaRec) {
  const storyName = STORY_PLANET_NAMES[planetId] || planetId;
  if (nasaRec.dataMode === 'confirmed-milky-way') {
    return `${storyName} (${nasaRec.plName})`;
  }
  const withAnalog = `${storyName} (${nasaRec.plName} analog)`;
  return withAnalog.length <= 60 ? withAnalog : `${storyName} (${nasaRec.plName})`;
}

function derivePhysicsTraits(nasaRec) {
  const traits = [];
  if (nasaRec.orbitalPeriodDays !== null && nasaRec.orbitalPeriodDays < 15) {
    traits.push('tidal-locking');
  }
  if (nasaRec.insolationEarth !== null && nasaRec.insolationEarth > 50) {
    traits.push('extreme-flux');
  }
  if (nasaRec.starTeffK !== null && nasaRec.starTeffK < 3900) {
    traits.push('m-dwarf-flares');
  }
  if (nasaRec.insolationEarth !== null && nasaRec.insolationEarth < 0.4) {
    traits.push('low-insolation-cryo');
  }
  if (nasaRec.surfaceGravityG !== null && nasaRec.surfaceGravityG >= 1.8) {
    traits.push('high-gravity');
  }
  return traits;
}

function buildSourcedFacts(nasaRec, galaxyRealName) {
  const facts = [];
  const prefix = nasaRec.dataMode === 'confirmed-milky-way'
    ? `${nasaRec.plName} is a real confirmed Milky Way exoplanet ${nasaRec.distanceLy.toLocaleString('en-US')} light-years from Earth, orbiting ${nasaRec.hostname}`
    : `Modeled on real Milky Way exoplanet ${nasaRec.plName} (${nasaRec.distanceLy.toLocaleString('en-US')} ly from Earth), orbiting ${nasaRec.hostname}`;

  const orbitStr = nasaRec.semiMajorAxisAu !== null
    ? `every ${nasaRec.orbitalPeriodDays} Earth days at ${nasaRec.semiMajorAxisAu} AU`
    : `every ${nasaRec.orbitalPeriodDays} Earth days`;

  facts.push({
    text: `${prefix} ${orbitStr}.`,
    tag: 'real-science',
    source: NASA_FACT_SOURCE,
    annotation: 'nasa-archive-orbit'
  });

  const sizeParts = [];
  if (nasaRec.radiusEarth !== null) sizeParts.push(`radius ${nasaRec.radiusEarth}× Earth`);
  if (nasaRec.massEarth !== null) {
    if (nasaRec.massIsUpperLimit === true || nasaRec.massLimitFlag === 1) {
      const gravityNote = nasaRec.surfaceGravityG !== null ? ` (gravity at most ${nasaRec.surfaceGravityG} g)` : '';
      sizeParts.push(`mass at most ${nasaRec.massEarth}× Earth${gravityNote}`);
    } else if (
      nasaRec.massIsEstimatedFromRadius === true ||
      (typeof nasaRec.massProvenance === 'string' && nasaRec.massProvenance.trim().toLowerCase() === 'm-r relationship')
    ) {
      sizeParts.push(`mass ~${nasaRec.massEarth}× Earth (estimated from planet size)`);
    } else {
      sizeParts.push(`mass ~${nasaRec.massEarth}× Earth`);
    }
  }
  if (nasaRec.eqTempK !== null) {
    const tempC = Math.round(nasaRec.eqTempK - 273.15);
    sizeParts.push(`equilibrium temperature ~${nasaRec.eqTempK} K (${tempC} °C)`);
  }
  if (nasaRec.insolationEarth !== null) sizeParts.push(`stellar flux ${nasaRec.insolationEarth}× Earth`);

  if (sizeParts.length > 0) {
    const discPart = nasaRec.discoveryFacility && nasaRec.discoveryYear
      ? ` Discovered in ${nasaRec.discoveryYear} via ${nasaRec.discoveryMethod} (${nasaRec.discoveryFacility}).`
      : '';
    facts.push({
      text: `NASA PSCompPars telemetry for ${nasaRec.plName}: ${sizeParts.join(', ')}.${discPart}`,
      tag: 'real-science',
      source: NASA_FACT_SOURCE,
      annotation: 'nasa-archive-telemetry'
    });
  }

  if (nasaRec.dataMode === 'extragalactic-analog') {
    facts.push({
      text: `Honest astronomy note: all ~5,800+ confirmed exoplanets live inside the Milky Way; astronomers use worlds like ${nasaRec.plName} as physical analogs to model planets in ${galaxyRealName}.`,
      tag: 'real-science',
      source: NASA_FACT_SOURCE,
      annotation: 'nasa-archive-analog-note'
    });
  }

  return facts;
}

function loadDefaultSurfaceAnalogs() {
  return fs.existsSync(ANALOGS_PATH)
    ? JSON.parse(fs.readFileSync(ANALOGS_PATH, 'utf8'))
    : null;
}

function loadDefaultGalaxiesSnapshot() {
  return fs.existsSync(GALAXIES_PATH)
    ? JSON.parse(fs.readFileSync(GALAXIES_PATH, 'utf8'))
    : null;
}

export function buildRealCosmosCatalog(
  baseCatalog,
  snapshot,
  surfaceAnalogs = loadDefaultSurfaceAnalogs(),
  galaxiesSnapshot = loadDefaultGalaxiesSnapshot()
) {
  const catalog = structuredClone(baseCatalog);
  catalog.catalogVersion = '2.6.0-real-cosmos-nasa-ned';
  catalog.generatedAt = snapshot.fetchedAt;
  catalog.note = 'My Universe Real Cosmos catalog: 4 real NASA/IPAC NED galaxies (Milky Way, Messier 87, Andromeda M31, Centaurus A), 7 star systems, and 17 NASA Exoplanet Archive-backed worlds with fact-driven 3D landing surface profiles.';
  catalog.astronomySource = {
    source: snapshot.source,
    table: snapshot.table,
    fetchedAt: snapshot.fetchedAt,
    snapshotVersion: snapshot.snapshotVersion,
    ...(galaxiesSnapshot?.source ? { galaxiesSource: galaxiesSnapshot.source, galaxiesFetchedAt: galaxiesSnapshot.fetchedAt } : {}),
    ...(surfaceAnalogs?.source ? { surfaceAnalogsSource: surfaceAnalogs.source } : {})
  };

  for (const g of catalog.galaxies) {
    const real = REAL_GALAXIES[g.id];
    const nedRec = galaxiesSnapshot?.galaxies?.[g.id] || null;
    if (!real && !nedRec) continue;
    g.name = nedRec?.displayName || real.name;
    g.summary = nedRec?.summary || real.summary;
    g.astronomy = {
      ...(real?.astronomy || {}),
      ...(nedRec
        ? {
            realName: nedRec.realName,
            nedPreferredName: nedRec.nedPreferredName,
            catalogDesignation: nedRec.catalogDesignation,
            morphology: nedRec.morphology,
            objType: nedRec.objType,
            raDeg: nedRec.raDeg,
            decDeg: nedRec.decDeg,
            redshift: nedRec.redshift,
            redshiftUncertainty: nedRec.redshiftUncertainty,
            medianDistanceMpc: nedRec.medianDistanceMpc,
            meanDistanceMpc: nedRec.meanDistanceMpc,
            medianDistanceModulus: nedRec.medianDistanceModulus,
            distanceLy: nedRec.distanceLy,
            distanceDisplay: nedRec.distanceDisplay,
            dataMode: nedRec.dataMode,
            highlight: nedRec.highlight,
            positionRefCode: nedRec.positionRefCode,
            redshiftRefCode: nedRec.redshiftRefCode,
            ...(nedRec.nedUrl ? { nedUrl: nedRec.nedUrl } : {}),
            ...(nedRec.nasaImage ? { nasaImage: nedRec.nasaImage } : {}),
            source: nedRec.source
          }
        : {})
    };
  }

  for (const s of catalog.systems) {
    const real = REAL_SYSTEMS[s.id];
    if (!real) continue;
    s.name = real.name;
    s.starClass = real.starClass;
    s.summary = real.summary;
    s.astronomy = { ...real.astronomy };
  }

  const galaxyById = new Map(catalog.galaxies.map((g) => [g.id, g]));
  const systemById = new Map(catalog.systems.map((s) => [s.id, s]));

  for (const p of catalog.planets) {
    const nasaRec = snapshot.planets[p.id];
    if (!nasaRec) {
      throw new Error(`Snapshot is missing NASA exoplanet record for planetId "${p.id}"`);
    }
    const sys = systemById.get(p.systemId);
    const gal = sys ? galaxyById.get(sys.galaxyId) : null;
    const galaxyRealName = gal?.astronomy?.realName || gal?.name || 'distant galaxies';
    const surfaceProfile = buildSurfaceProfile(nasaRec);
    const surfaceAnalog = surfaceProfile && surfaceAnalogs?.analogs?.[surfaceProfile.terrainType]
      ? surfaceAnalogs.analogs[surfaceProfile.terrainType]
      : null;

    p.name = formatDualPlanetName(p.id, nasaRec);
    p.astronomy = {
      realName: nasaRec.plName,
      catalogDesignation: nasaRec.plName,
      nasaHost: nasaRec.hostname,
      nasaPlanet: nasaRec.plName,
      dataMode: nasaRec.dataMode,
      distanceLy: nasaRec.distanceLy,
      distancePc: nasaRec.distancePc,
      starCount: nasaRec.starCount ?? 1,
      starTeffK: nasaRec.starTeffK,
      starRadiusSolar: nasaRec.starRadiusSolar ?? null,
      starAngularDeg: nasaRec.starAngularDeg ?? null,
      starSpecType: nasaRec.starSpecType,
      radiusEarth: nasaRec.radiusEarth,
      massEarth: nasaRec.massEarth,
      massLimitFlag: nasaRec.massLimitFlag ?? null,
      massIsUpperLimit: nasaRec.massIsUpperLimit === true || nasaRec.massLimitFlag === 1,
      massProvenance: nasaRec.massProvenance ?? null,
      massIsEstimatedFromRadius:
        nasaRec.massIsEstimatedFromRadius === true ||
        (typeof nasaRec.massProvenance === 'string' && nasaRec.massProvenance.trim().toLowerCase() === 'm-r relationship'),
      densityGcm3: nasaRec.densityGcm3 ?? null,
      surfaceGravityG: nasaRec.surfaceGravityG,
      orbitalPeriodDays: nasaRec.orbitalPeriodDays,
      semiMajorAxisAu: nasaRec.semiMajorAxisAu,
      eccentricity: nasaRec.eccentricity ?? null,
      eqTempK: nasaRec.eqTempK,
      insolationEarth: nasaRec.insolationEarth,
      discoveryFacility: nasaRec.discoveryFacility,
      discoveryMethod: nasaRec.discoveryMethod,
      discoveryYear: nasaRec.discoveryYear,
      nasaArchiveUrl: nasaRec.nasaArchiveUrl,
      physicsTraits: derivePhysicsTraits(nasaRec),
      surfaceProfile,
      ...(surfaceAnalog ? { surfaceAnalog } : {}),
      ...(nasaRec.dataMode === 'extragalactic-analog'
        ? { analogNote: `Physical analog modeled on confirmed Milky Way exoplanet ${nasaRec.plName} (${nasaRec.distanceLy.toLocaleString('en-US')} ly from Earth) to represent worlds in ${galaxyRealName}.` }
        : {})
    };

    // Preserve non-generated facts (e.g. mission setting facts), replace prior generated NASA facts idempotently
    const preservedFacts = (Array.isArray(p.facts) ? p.facts : []).filter(
      (f) => !(typeof f === 'object' && f !== null && typeof f.annotation === 'string' && f.annotation.startsWith('nasa-archive-'))
    );
    p.facts = [...buildSourcedFacts(nasaRec, galaxyRealName), ...preservedFacts];
  }

  const errors = validateCatalog(catalog);
  if (errors.length > 0) {
    throw new Error(`Generated catalog failed validateCatalog():\n${errors.join('\n')}`);
  }
  return catalog;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  const surfaceAnalogs = fs.existsSync(ANALOGS_PATH)
    ? JSON.parse(fs.readFileSync(ANALOGS_PATH, 'utf8'))
    : null;
  const galaxiesSnapshot = fs.existsSync(GALAXIES_PATH)
    ? JSON.parse(fs.readFileSync(GALAXIES_PATH, 'utf8'))
    : null;
  const baseCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const updated = buildRealCosmosCatalog(baseCatalog, snapshot, surfaceAnalogs, galaxiesSnapshot);
  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
  console.log(`[build-real-cosmos-catalog] Updated ${path.relative(REPO_ROOT, CATALOG_PATH)} (${updated.catalogVersion}) — ${updated.galaxies.length} galaxies, ${updated.systems.length} systems, ${updated.planets.length} planets validated OK.`);
}
