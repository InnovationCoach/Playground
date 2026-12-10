#!/usr/bin/env node
/**
 * NASA Surface Analogs & Space Weather Offline Sync (Gemini-owned pipeline).
 *
 * 1. Queries NASA's official Image & Video Library (images-api.nasa.gov) for verified
 *    public-domain Solar System, Earth, and JWST surface analog visuals for our 5
 *    exoplanet terrain biomes (`magma`, `twilight-basalt`, `ocean`, `hycean-storm`, `cryo-ice`).
 * 2. Queries NASA DONKI Space Weather (`api.nasa.gov/DONKI/FLR`) using `process.env.NASA_API_KEY`
 *    (falling back to `DEMO_KEY` if unset; NEVER written to disk or printed to stdout) to capture
 *    a real recent solar flare reference for M-dwarf flare comparisons.
 *
 * Output: scripts/data/nasa-surface-analogs.json (PII-free, secret-free, static offline cache).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(REPO_ROOT, 'scripts', 'data', 'nasa-surface-analogs.json');

export const NASA_IMAGES_API = 'https://images-api.nasa.gov/search';
export const NASA_DONKI_FLR_API = 'https://api.nasa.gov/DONKI/FLR';

export const ANALOG_QUERIES = Object.freeze({
  magma: {
    query: 'Kilauea lava',
    analogWorld: 'Kilauea Basalt Field (Earth) / Io Volcanic Crust',
    analogReason: 'High-temperature silicate lava worlds (>1,400 K) such as Kepler-10 b and CoRoT-7 b are modeled on terrestrial basaltic lava flows and tidally heated volcanic worlds.'
  },
  'twilight-basalt': {
    query: 'Jezero Crater Mars',
    analogWorld: 'Jezero Crater Basalt Ridge (Mars · Perseverance)',
    analogReason: 'Scorching, dry rocky exoplanets in short orbits (450–1,400 K) are modeled on dark volcanic basalt terrain photographed by NASA Mars rovers.'
  },
  ocean: {
    query: 'ocean hurricane ISS',
    analogWorld: 'Global Ocean & Storm Deck (Earth · ISS / EPIC)',
    analogReason: 'Temperate ocean super-Earths (Kepler-22 b, Kepler-62 e, Kepler-452 b) are modeled on Earth ocean-atmosphere dynamics scaled for higher surface gravity.'
  },
  'hycean-storm': {
    query: 'exoplanet atmosphere',
    analogWorld: 'Hycean Exoplanet Atmosphere (NASA/ESA/CSA JWST & Hubble)',
    analogReason: 'JWST detected methane and carbon dioxide in K2-18 b’s hydrogen-rich atmosphere, making it NASA’s benchmark Hycean ocean-storm candidate.'
  },
  'cryo-ice': {
    query: 'Europa surface Galileo',
    analogWorld: 'Europa Fractured Ice Shell (Jupiter · Galileo / Clipper)',
    analogReason: 'Sub-zero worlds below 225 K (Kepler-421 b, Kepler-16 b, Kepler-62 f) are modeled on outer-Solar-System fractured water-ice shells and Antarctic ice shelves.'
  }
});

function pickBestImageItem(collection) {
  const items = collection?.items;
  if (!Array.isArray(items)) return null;
  for (const item of items) {
    const data = Array.isArray(item?.data) ? item.data[0] : null;
    const link = Array.isArray(item?.links)
      ? item.links.find((l) => l?.render === 'image' && typeof l.href === 'string' && l.href.startsWith('https://'))
      : null;
    if (data?.nasa_id && data?.title && link?.href) {
      return {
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
      };
    }
  }
  return null;
}

export async function fetchSurfaceAnalogs({ fetchImpl = globalThis.fetch, apiKey = process.env.NASA_API_KEY || 'DEMO_KEY' } = {}) {
  const analogs = {};

  for (const [terrainType, spec] of Object.entries(ANALOG_QUERIES)) {
    const url = `${NASA_IMAGES_API}?q=${encodeURIComponent(spec.query)}&media_type=image&page_size=5`;
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'WeLearn-SPARK-MyUniverse-Sync/1.1' }
    });
    if (!res.ok) {
      throw new Error(`NASA Image Library query failed for ${terrainType} (${res.status})`);
    }
    const json = await res.json();
    const picked = pickBestImageItem(json?.collection);
    if (!picked) {
      throw new Error(`No suitable NASA image found for terrainType=${terrainType}`);
    }
    analogs[terrainType] = {
      terrainType,
      analogWorld: spec.analogWorld,
      analogReason: spec.analogReason,
      ...picked
    };
  }

  // Optional recent solar flare from NASA DONKI (past 30 days) — graceful fallback if rate-limited
  let recentSolarFlare = null;
  try {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
    const fmt = (d) => d.toISOString().slice(0, 10);
    const donkiUrl = `${NASA_DONKI_FLR_API}?startDate=${fmt(startDate)}&endDate=${fmt(endDate)}&api_key=${encodeURIComponent(apiKey)}`;
    const donkiRes = await fetchImpl(donkiUrl, {
      headers: { Accept: 'application/json', 'User-Agent': 'WeLearn-SPARK-MyUniverse-Sync/1.1' }
    });
    if (donkiRes.ok) {
      const flares = await donkiRes.json();
      if (Array.isArray(flares) && flares.length > 0) {
        // Pick strongest recent flare (X > M > C > B)
        const rank = (cls) => {
          const s = String(cls || '');
          const letter = s[0];
          const num = parseFloat(s.slice(1)) || 0;
          const base = letter === 'X' ? 1000 : letter === 'M' ? 100 : letter === 'C' ? 10 : 1;
          return base + num;
        };
        const strongest = [...flares].sort((a, b) => rank(b.classType) - rank(a.classType))[0];
        if (strongest?.classType) {
          recentSolarFlare = {
            flrId: String(strongest.flrID || '').slice(0, 64),
            classType: String(strongest.classType).slice(0, 16),
            peakTime: strongest.peakTime ? String(strongest.peakTime).slice(0, 32) : null,
            sourceLocation: strongest.sourceLocation ? String(strongest.sourceLocation).slice(0, 32) : null,
            source: 'NASA DONKI (Database of Notifications, Knowledge, Information)'
          };
        }
      }
    }
  } catch {
    recentSolarFlare = null;
  }

  return {
    snapshotVersion: '1.0.0',
    source: 'NASA Image & Video Library (images-api.nasa.gov) & NASA DONKI Space Weather',
    fetchedAt: new Date().toISOString(),
    analogs,
    recentSolarFlare
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const result = await fetchSurfaceAnalogs();
    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    console.log(`[sync-nasa-surface-analogs] Wrote ${Object.keys(result.analogs).length} verified NASA surface analogs to ${path.relative(REPO_ROOT, OUTPUT_PATH)}`);
    for (const [terrain, a] of Object.entries(result.analogs)) {
      console.log(`  - ${terrain.padEnd(16)} -> ${a.nasaId} | ${a.title}`);
    }
    if (result.recentSolarFlare) {
      console.log(`  - NASA DONKI Flare -> ${result.recentSolarFlare.classType} (${result.recentSolarFlare.peakTime})`);
    } else {
      console.log('  - NASA DONKI Flare -> unavailable/empty (offline fallback active)');
    }
  } catch (err) {
    console.error('[sync-nasa-surface-analogs] Failed:', err.message);
    process.exit(1);
  }
}
