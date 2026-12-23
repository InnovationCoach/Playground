#!/usr/bin/env node
/**
 * Weekly NASA Exoplanet Archive Snapshot Sync (Gemini-owned offline pipeline).
 *
 * Queries the official Caltech/IPAC NASA Exoplanet Archive TAP API (`pscomppars` table)
 * for our curated real exoplanet roster, converts distances (1 pc = 3.26156 ly),
 * computes derived surface gravity (g ≈ M / R² in Earth g), checks completeness,
 * and writes a versioned offline JSON snapshot to:
 *   scripts/data/nasa-exoplanets-snapshot.json
 *
 * Student browsers NEVER call NASA directly — they read the static validated
 * catalog generated from this snapshot by scripts/build-real-cosmos-catalog.mjs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-exoplanets-snapshot.json');

export const PC_TO_LY = 3.26156;
export const NASA_TAP_ENDPOINT = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync';
export const NASA_CITATION = 'NASA Exoplanet Archive (Caltech/IPAC), Planetary Systems Composite Parameters (PSCompPars) table';

/**
 * Curated 17-planet mapping: stable internal My Universe planetId -> official NASA pl_name.
 * Galaxy 1 (`lyra-spiral`) uses direct confirmed Milky Way exoplanets far from Earth (>500 ly).
 * Galaxies 2-4 use real extragalactic galaxies paired with transparent NASA Exoplanet Archive physical analogs.
 */
export const CURATED_NASA_PLANETS = Object.freeze([
  // Galaxy 1 — Milky Way · Lyra Spiral (confirmed Milky Way exoplanets, far from Earth)
  { planetId: 'thalassa', galaxyId: 'lyra-spiral', plName: 'Kepler-22 b', dataMode: 'confirmed-milky-way' },
  { planetId: 'ignis', galaxyId: 'lyra-spiral', plName: 'Kepler-10 b', dataMode: 'confirmed-milky-way' },
  { planetId: 'boreas', galaxyId: 'lyra-spiral', plName: 'Kepler-421 b', dataMode: 'confirmed-milky-way' },
  { planetId: 'pelagos', galaxyId: 'lyra-spiral', plName: 'Kepler-62 e', dataMode: 'confirmed-milky-way' },
  { planetId: 'cinder', galaxyId: 'lyra-spiral', plName: 'Kepler-62 b', dataMode: 'confirmed-milky-way' },

  // Galaxy 2 — Messier 87 · Aurora Elliptical (NASA Exoplanet Archive physical analogs)
  { planetId: 'aurelia', galaxyId: 'aurora-elliptical', plName: 'Kepler-452 b', dataMode: 'extragalactic-analog' },
  { planetId: 'glaciera', galaxyId: 'aurora-elliptical', plName: 'OGLE-2005-BLG-390L b', dataMode: 'extragalactic-analog' },
  { planetId: 'pyros', galaxyId: 'aurora-elliptical', plName: 'CoRoT-7 b', dataMode: 'extragalactic-analog' },
  { planetId: 'umbrion', galaxyId: 'aurora-elliptical', plName: 'Kepler-186 b', dataMode: 'extragalactic-analog' },
  { planetId: 'veridia', galaxyId: 'aurora-elliptical', plName: 'Kepler-186 f', dataMode: 'extragalactic-analog' },

  // Galaxy 3 — Andromeda (M31) · Cygnus Vortex (NASA Exoplanet Archive physical analogs)
  { planetId: 'nyxara', galaxyId: 'cygnus-nebula', plName: 'Kepler-16 b', dataMode: 'extragalactic-analog' },
  { planetId: 'koralis', galaxyId: 'cygnus-nebula', plName: 'Kepler-442 b', dataMode: 'extragalactic-analog' },
  { planetId: 'frostholm', galaxyId: 'cygnus-nebula', plName: 'Kepler-62 f', dataMode: 'extragalactic-analog' },
  { planetId: 'zephyria', galaxyId: 'cygnus-nebula', plName: 'Kepler-47 c', dataMode: 'extragalactic-analog' },
  { planetId: 'obsidian-reach', galaxyId: 'cygnus-nebula', plName: 'Kepler-47 b', dataMode: 'extragalactic-analog' },

  // Galaxy 4 — Centaurus A · Helix Rift (NASA Exoplanet Archive extreme physical analogs)
  { planetId: 'tempestra', galaxyId: 'helix-rift', plName: 'K2-18 b', dataMode: 'extragalactic-analog' },
  { planetId: 'vulcara', galaxyId: 'helix-rift', plName: 'Kepler-91 b', dataMode: 'extragalactic-analog' }
]);

const SOLAR_RADIUS_AU = 0.00465047;

const SELECT_COLUMNS = [
  'pl_name',
  'hostname',
  'sy_dist',
  'sy_snum',
  'st_teff',
  'st_rad',
  'st_spectype',
  'pl_rade',
  'pl_bmasse',
  'pl_bmasselim',
  'pl_bmassprov',
  'pl_dens',
  'pl_orbper',
  'pl_orbsmax',
  'pl_orbeccen',
  'pl_eqt',
  'pl_insol',
  'discoverymethod',
  'disc_year',
  'disc_facility',
  'ra',
  'dec'
];

function roundNum(val, decimals = 2) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function buildTapQuery(plNames) {
  const escaped = plNames.map((n) => `'${String(n).replace(/'/g, "''")}'`).join(',');
  return `select ${SELECT_COLUMNS.join(',')} from pscomppars where pl_name in (${escaped})`;
}

export function normalizeNasaRow(row, spec) {
  const distPc = roundNum(row.sy_dist, 2);
  const distanceLy = distPc !== null ? Math.round(distPc * PC_TO_LY) : null;
  const starCount = Number.isInteger(Number(row.sy_snum)) && Number(row.sy_snum) >= 1 ? Number(row.sy_snum) : 1;
  const starTeffK = roundNum(row.st_teff, 0);
  const starRadiusSolar = roundNum(row.st_rad, 3);
  const radiusEarth = roundNum(row.pl_rade, 2);
  const massEarth = roundNum(row.pl_bmasse, 2);
  const massLimitFlag =
    row.pl_bmasselim !== null && row.pl_bmasselim !== undefined && Number.isFinite(Number(row.pl_bmasselim))
      ? Number(row.pl_bmasselim)
      : null;
  const massIsUpperLimit = massLimitFlag === 1;
  const massProvenance = row.pl_bmassprov ? String(row.pl_bmassprov).trim() : null;
  const massIsEstimatedFromRadius =
    typeof massProvenance === 'string' && massProvenance.toLowerCase() === 'm-r relationship';
  const densityGcm3 = roundNum(row.pl_dens, 2);
  const orbitalPeriodDays = roundNum(row.pl_orbper, 2);
  const semiMajorAxisAu = roundNum(row.pl_orbsmax, 4);
  const eccentricity = roundNum(row.pl_orbeccen, 3);
  const eqTempK = roundNum(row.pl_eqt, 0);
  const insolationEarth = roundNum(row.pl_insol, 2);
  const surfaceGravityG = (massEarth !== null && radiusEarth !== null && radiusEarth > 0)
    ? roundNum(massEarth / (radiusEarth * radiusEarth), 2)
    : null;
  const starAngularDeg = (starRadiusSolar !== null && starRadiusSolar > 0 && semiMajorAxisAu !== null && semiMajorAxisAu > 0)
    ? roundNum((2 * Math.atan((starRadiusSolar * SOLAR_RADIUS_AU) / semiMajorAxisAu) * 180) / Math.PI, 2)
    : null;
  const hostname = String(row.hostname || '').trim();
  const plName = String(row.pl_name || spec.plName).trim();

  return {
    planetId: spec.planetId,
    galaxyId: spec.galaxyId,
    dataMode: spec.dataMode,
    plName,
    hostname,
    distancePc: distPc,
    distanceLy,
    starCount,
    starTeffK,
    starRadiusSolar,
    starAngularDeg,
    starSpecType: row.st_spectype ? String(row.st_spectype).trim() : null,
    radiusEarth,
    massEarth,
    massLimitFlag,
    massIsUpperLimit,
    massProvenance,
    massIsEstimatedFromRadius,
    densityGcm3,
    surfaceGravityG,
    orbitalPeriodDays,
    semiMajorAxisAu,
    eccentricity,
    eqTempK,
    insolationEarth,
    discoveryMethod: row.discoverymethod ? String(row.discoverymethod).trim() : null,
    discoveryYear: Number.isInteger(Number(row.disc_year)) ? Number(row.disc_year) : null,
    discoveryFacility: row.disc_facility ? String(row.disc_facility).trim() : null,
    raDeg: roundNum(row.ra, 4),
    decDeg: roundNum(row.dec, 4),
    nasaArchiveUrl: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(hostname)}`
  };
}

export async function fetchNasaSnapshot({ fetchImpl = globalThis.fetch } = {}) {
  const plNames = CURATED_NASA_PLANETS.map((p) => p.plName);
  const query = buildTapQuery(plNames);
  const url = `${NASA_TAP_ENDPOINT}?query=${encodeURIComponent(query)}&format=json`;

  const res = await fetchImpl(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'WeLearn-SPARK-MyUniverse-Sync/1.1' }
  });
  if (!res.ok) {
    throw new Error(`NASA Exoplanet Archive TAP request failed (${res.status} ${res.statusText})`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows)) {
    throw new Error('NASA Exoplanet Archive TAP response was not a JSON array');
  }

  const byName = new Map(rows.map((r) => [String(r.pl_name || '').trim(), r]));
  const missing = plNames.filter((n) => !byName.has(n));
  if (missing.length > 0) {
    throw new Error(`Missing curated NASA exoplanets in TAP response: ${missing.join(', ')}`);
  }

  const planets = {};
  for (const spec of CURATED_NASA_PLANETS) {
    const normalized = normalizeNasaRow(byName.get(spec.plName), spec);
    if (!normalized.hostname || !normalized.distanceLy || !normalized.orbitalPeriodDays) {
      throw new Error(`Incomplete NASA telemetry for ${spec.plName}: ${JSON.stringify(normalized)}`);
    }
    planets[spec.planetId] = normalized;
  }

  return {
    snapshotVersion: '1.2.0',
    source: NASA_CITATION,
    tapEndpoint: NASA_TAP_ENDPOINT,
    table: 'pscomppars',
    query,
    fetchedAt: new Date().toISOString(),
    pcToLyFactor: PC_TO_LY,
    planetCount: Object.keys(planets).length,
    planets
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const snapshot = await fetchNasaSnapshot();
    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
    console.log(`[sync-nasa-exoplanets] Wrote ${snapshot.planetCount} verified NASA exoplanet records to ${path.relative(REPO_ROOT, OUTPUT_PATH)}`);
    for (const [pid, rec] of Object.entries(snapshot.planets)) {
      const massPrefix = rec.massIsUpperLimit ? '<=' : '';
      const provTag = rec.massProvenance ? ` [${rec.massProvenance}]` : '';
      console.log(`  - ${pid.padEnd(15)} -> ${rec.plName.padEnd(22)} | ${String(rec.distanceLy).padStart(6)} ly | R=${rec.radiusEarth ?? '?'} R⊕ | M=${massPrefix}${rec.massEarth ?? '?'} M⊕${provTag} | g=${rec.surfaceGravityG ?? '?'} g`);
    }
  } catch (err) {
    console.error('[sync-nasa-exoplanets] Failed:', err.message);
    process.exit(1);
  }
}
