#!/usr/bin/env node
/**
 * NASA/IPAC Extragalactic Database (NED) & NASA Image Library Galaxy Sync
 * (Gemini-owned offline pipeline).
 *
 * 1. Queries NASA/IPAC NED ObjectLookup (`ned.ipac.caltech.edu/srs/ObjectLookup`)
 *    for official designations, J2000 RA/Dec coordinates, object type, and redshifts
 *    of our extragalactic galaxies (Messier 87, Andromeda M31, Centaurus A / NGC 5128).
 * 2. Queries NASA/IPAC NED Redshift-Independent Distances (`ned.ipac.caltech.edu/cgi-bin/nDistance`)
 *    to retrieve live median metric distances (Mpc -> light-years, 1 Mpc = 3,261,560 ly).
 * 3. Queries NASA Image & Video Library (`images-api.nasa.gov/search`) for verified
 *    public-domain Hubble/Spitzer/Chandra galaxy imagery for all 4 galaxies (including
 *    our home Milky Way galaxy).
 *
 * Output: scripts/data/nasa-galaxies-snapshot.json (PII-free, secret-free offline cache).
 * Student browsers NEVER call NASA directly — they read public/cosmos/v2/catalog.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-galaxies-snapshot.json');

export const MPC_TO_LY = 3_261_560;
export const NED_OBJECT_LOOKUP_API = 'https://ned.ipac.caltech.edu/srs/ObjectLookup';
export const NED_DISTANCE_API = 'https://ned.ipac.caltech.edu/cgi-bin/nDistance';
export const NASA_IMAGES_API = 'https://images-api.nasa.gov/search';
export const NED_CITATION = 'NASA/IPAC Extragalactic Database (NED, Caltech/JPL) & NASA Image Library';

export const CURATED_NASA_GALAXIES = Object.freeze([
  {
    galaxyId: 'lyra-spiral',
    displayName: 'Milky Way · Lyra Spiral',
    realName: 'Milky Way (Cygnus–Lyra Arm)',
    catalogDesignation: 'Milky Way · Kepler Field',
    nedQueryName: null, // Home galaxy (NED catalogs extragalactic objects)
    morphology: 'Barred spiral (SBbc)',
    dataMode: 'confirmed-milky-way',
    fallbackDistanceLy: 635,
    galacticCenterDistanceLy: 26670,
    galacticCenterRaDeg: 266.4168,
    galacticCenterDecDeg: -29.0078,
    imageQuery: 'Milky Way galactic center',
    summary: 'Our home barred-spiral galaxy — exploring the Cygnus–Lyra arm (600–1,140 ly from Earth), where NASA’s Kepler telescope confirmed real exoplanets.',
    highlight: 'Confirmed NASA Exoplanet Archive worlds in the Milky Way (600–1,140 ly from Earth).'
  },
  {
    galaxyId: 'aurora-elliptical',
    displayName: 'Messier 87 · Aurora Elliptical',
    realName: 'Messier 87 (Virgo A)',
    catalogDesignation: 'M87 / NGC 4486',
    nedQueryName: 'M87',
    morphology: 'Supergiant elliptical (E0p)',
    dataMode: 'extragalactic-analog',
    fallbackDistanceLy: 53_500_000,
    regionLabel: 'Virgo Cluster',
    imageQuery: 'Spitzer Captures Messier 87',
    summary: 'A supergiant elliptical galaxy in the Virgo Cluster, home to supermassive black hole M87* and a relativistic plasma jet.',
    highlight: 'Famous for supermassive black hole M87* and its relativistic plasma jet; worlds here are NASA Exoplanet Archive physical analogs.'
  },
  {
    galaxyId: 'cygnus-nebula',
    displayName: 'Andromeda (M31) · Cygnus Vortex',
    realName: 'Andromeda Galaxy (M31 / NGC 224)',
    catalogDesignation: 'M31 / NGC 224',
    nedQueryName: 'M31',
    morphology: 'Grand spiral (SA(s)b)',
    dataMode: 'extragalactic-analog',
    fallbackDistanceLy: 2_500_000,
    regionLabel: 'Local Group',
    imageQuery: 'Andromeda galaxy Spitzer',
    summary: 'Our nearest major spiral neighbor in the Local Group — home to a trillion stars, bright star-forming dust rings, and extragalactic microlensing candidate PA-99-N2.',
    highlight: 'Nearest grand spiral neighbor (blueshifted toward the Milky Way); worlds here are NASA Exoplanet Archive physical analogs.'
  },
  {
    galaxyId: 'helix-rift',
    displayName: 'Centaurus A · Helix Rift',
    realName: 'Centaurus A (NGC 5128)',
    catalogDesignation: 'NGC 5128 / Cen A',
    nedQueryName: 'NGC 5128',
    morphology: 'Peculiar elliptical merger (S0 pec)',
    dataMode: 'extragalactic-analog',
    fallbackDistanceLy: 12_000_000,
    regionLabel: 'Centaurus Group',
    imageQuery: 'NGC 5128 Centaurus-A',
    summary: 'The closest active radio galaxy to Earth, forged by a galaxy merger with a dark equatorial dust lane and powerful relativistic jets.',
    highlight: 'Active galactic nucleus with dramatic equatorial dust lane and relativistic jets; worlds here are NASA Exoplanet Archive physical analogs.'
  }
]);

function roundNum(val, decimals = 4) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/**
 * Parses NASA/IPAC NED nDistance HTML table summary rows (Mean & Median metric distance in Mpc).
 */
export function parseNedMedianDistance(html) {
  if (typeof html !== 'string' || !html) return null;
  const medianMatch = html.match(/<tr>\s*<td>\s*Median\s*<\/td>\s*<td>\s*([0-9.]+)\s*<\/td>\s*<td>\s*([0-9.]+)\s*<\/td>\s*<\/tr>/i);
  const meanMatch = html.match(/<tr>\s*<td>\s*Mean\s*<\/td>\s*<td>\s*([0-9.]+)\s*<\/td>\s*<td>\s*([0-9.]+)\s*<\/td>\s*<\/tr>/i);
  const medianMpc = medianMatch ? Number(medianMatch[2]) : null;
  const medianModulus = medianMatch ? Number(medianMatch[1]) : null;
  const meanMpc = meanMatch ? Number(meanMatch[2]) : null;
  if (!Number.isFinite(medianMpc) || medianMpc <= 0) return null;
  return {
    medianDistanceMpc: roundNum(medianMpc, 3),
    meanDistanceMpc: Number.isFinite(meanMpc) && meanMpc > 0 ? roundNum(meanMpc, 3) : null,
    medianDistanceModulus: Number.isFinite(medianModulus) ? roundNum(medianModulus, 2) : null,
    distanceLy: Math.round(medianMpc * MPC_TO_LY)
  };
}

function formatDistanceDisplay(spec, distanceLy, medianMpc) {
  if (spec.dataMode === 'confirmed-milky-way') {
    return '600–1,140 ly from Earth (~26,670 ly to Galactic Center)';
  }
  const millionLy = (distanceLy / 1_000_000).toFixed(1);
  const mpcPart = medianMpc ? `, ${medianMpc} Mpc` : '';
  const regionPart = spec.regionLabel ? ` · ${spec.regionLabel}` : '';
  return `~${millionLy} million ly${mpcPart}${regionPart}`;
}

function pickBestGalaxyImage(collection, preferredQuery = '') {
  const items = collection?.items;
  if (!Array.isArray(items)) return null;
  const words = preferredQuery.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const scored = [];
  for (const item of items) {
    const data = Array.isArray(item?.data) ? item.data[0] : null;
    const link = Array.isArray(item?.links)
      ? item.links.find((l) => l?.render === 'image' && typeof l.href === 'string' && l.href.startsWith('https://'))
      : null;
    if (!data?.nasa_id || !data?.title || !link?.href) continue;
    const hay = `${data.title} ${data.description || ''}`.toLowerCase();
    const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
    scored.push({
      score,
      record: {
        nasaId: String(data.nasa_id).trim(),
        title: String(data.title).trim().slice(0, 140),
        center: data.center ? String(data.center).trim() : 'NASA',
        dateCreated: data.date_created ? String(data.date_created).slice(0, 10) : null,
        credit: data.secondary_creator
          ? (/nasa/i.test(String(data.secondary_creator))
            ? String(data.secondary_creator).trim()
            : `${String(data.secondary_creator).trim()} / NASA`)
          : `NASA${data.center ? ` (${String(data.center).trim()})` : ''}`,
        thumbUrl: link.href,
        nasaPageUrl: `https://images.nasa.gov/details/${encodeURIComponent(String(data.nasa_id).trim())}`
      }
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.record || null;
}

async function fetchWithRetry(fetchImpl, url, options, retries = 4) {
  let lastRes = null;
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      lastRes = await fetchImpl(url, options);
      if (lastRes.ok || (lastRes.status !== 503 && lastRes.status !== 429 && lastRes.status !== 502)) {
        return lastRes;
      }
      lastErr = null;
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries - 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  if (lastErr) throw lastErr;
  return lastRes;
}

export async function fetchNasaGalaxiesSnapshot({ fetchImpl = globalThis.fetch } = {}) {
  const galaxies = {};
  const headers = { Accept: 'application/json', 'User-Agent': 'WeLearn-SPARK-MyUniverse-Sync/1.1' };

  for (const spec of CURATED_NASA_GALAXIES) {
    let nedPreferredName = spec.realName;
    let raDeg = spec.galacticCenterRaDeg ?? null;
    let decDeg = spec.galacticCenterDecDeg ?? null;
    let objType = 'G';
    let redshift = null;
    let redshiftUncertainty = null;
    let positionRefCode = null;
    let redshiftRefCode = null;
    let medianDistanceMpc = null;
    let meanDistanceMpc = null;
    let medianDistanceModulus = null;
    let distanceLy = spec.fallbackDistanceLy;
    let nedUrl = null;

    if (spec.nedQueryName) {
      const lookupUrl = `${NED_OBJECT_LOOKUP_API}?name=${encodeURIComponent(spec.nedQueryName)}&of=json`;
      const res = await fetchWithRetry(fetchImpl, lookupUrl, { headers });
      if (!res.ok) {
        throw new Error(`NASA/IPAC NED ObjectLookup failed for ${spec.nedQueryName} (${res.status})`);
      }
      const json = await res.json();
      const pref = json?.Preferred;
      if (!pref?.Position || !Number.isFinite(Number(pref.Position.RA)) || !Number.isFinite(Number(pref.Position.Dec))) {
        throw new Error(`Incomplete NASA/IPAC NED record for ${spec.nedQueryName}`);
      }
      nedPreferredName = String(pref.Name || spec.nedQueryName).trim();
      raDeg = roundNum(pref.Position.RA, 4);
      decDeg = roundNum(pref.Position.Dec, 4);
      objType = pref.ObjType?.Value ? String(pref.ObjType.Value).trim() : 'G';
      redshift = roundNum(pref.Redshift?.Value, 6);
      redshiftUncertainty = roundNum(pref.Redshift?.Uncertainty, 6);
      positionRefCode = pref.Position.RefCode ? String(pref.Position.RefCode).trim() : null;
      redshiftRefCode = pref.Redshift?.RefCode ? String(pref.Redshift.RefCode).trim() : null;
      nedUrl = `https://ned.ipac.caltech.edu/byname?objname=${encodeURIComponent(spec.nedQueryName)}`;

      // Fetch live NED redshift-independent metric distance (with polite retry on 503)
      const distUrl = `${NED_DISTANCE_API}?name=${encodeURIComponent(spec.nedQueryName)}`;
      const distRes = await fetchWithRetry(fetchImpl, distUrl, { headers: { 'User-Agent': headers['User-Agent'] } });
      if (distRes.ok) {
        const parsed = parseNedMedianDistance(await distRes.text());
        if (parsed) {
          medianDistanceMpc = parsed.medianDistanceMpc;
          meanDistanceMpc = parsed.meanDistanceMpc;
          medianDistanceModulus = parsed.medianDistanceModulus;
          distanceLy = parsed.distanceLy;
        }
      }
    }

    // Fetch verified NASA Image Library galaxy image
    const imgUrl = `${NASA_IMAGES_API}?q=${encodeURIComponent(spec.imageQuery)}&media_type=image&page_size=6`;
    const imgRes = await fetchWithRetry(fetchImpl, imgUrl, { headers });
    if (!imgRes.ok) {
      throw new Error(`NASA Image Library query failed for galaxy ${spec.galaxyId} (${imgRes.status})`);
    }
    const imgJson = await imgRes.json();
    const galaxyImage = pickBestGalaxyImage(imgJson?.collection, spec.imageQuery);
    if (!galaxyImage) {
      throw new Error(`No suitable NASA image found for galaxy ${spec.galaxyId}`);
    }

    galaxies[spec.galaxyId] = {
      galaxyId: spec.galaxyId,
      displayName: spec.displayName,
      realName: spec.realName,
      nedPreferredName,
      catalogDesignation: spec.catalogDesignation,
      morphology: spec.morphology,
      objType,
      dataMode: spec.dataMode,
      raDeg,
      decDeg,
      redshift,
      redshiftUncertainty,
      medianDistanceMpc,
      meanDistanceMpc,
      medianDistanceModulus,
      distanceLy,
      distanceDisplay: formatDistanceDisplay(spec, distanceLy, medianDistanceMpc),
      positionRefCode,
      redshiftRefCode,
      nedUrl,
      summary: spec.summary,
      highlight: spec.highlight,
      nasaImage: galaxyImage,
      source: spec.nedQueryName
        ? NED_CITATION
        : 'NASA Exoplanet Archive (Caltech/IPAC) & NASA Image Library'
    };
  }

  return {
    snapshotVersion: '1.0.0',
    source: NED_CITATION,
    nedObjectLookupEndpoint: NED_OBJECT_LOOKUP_API,
    nedDistanceEndpoint: NED_DISTANCE_API,
    nasaImagesEndpoint: NASA_IMAGES_API,
    fetchedAt: new Date().toISOString(),
    mpcToLyFactor: MPC_TO_LY,
    galaxyCount: Object.keys(galaxies).length,
    galaxies
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const snapshot = await fetchNasaGalaxiesSnapshot();
    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
    console.log(`[sync-nasa-galaxies] Wrote ${snapshot.galaxyCount} verified NASA/IPAC NED galaxy records to ${path.relative(REPO_ROOT, OUTPUT_PATH)}`);
    for (const [gid, rec] of Object.entries(snapshot.galaxies)) {
      const zStr = rec.redshift !== null ? `z=${rec.redshift}` : 'home galaxy';
      const dStr = rec.medianDistanceMpc !== null
        ? `${rec.medianDistanceMpc} Mpc (${(rec.distanceLy / 1e6).toFixed(1)} Mly)`
        : rec.distanceDisplay;
      console.log(`  - ${gid.padEnd(18)} -> ${rec.displayName.padEnd(24)} | RA=${rec.raDeg} Dec=${rec.decDeg} | ${zStr} | ${dStr} | img=${rec.nasaImage.nasaId}`);
    }
  } catch (err) {
    console.error('[sync-nasa-galaxies] Failed:', err.message);
    process.exit(1);
  }
}
