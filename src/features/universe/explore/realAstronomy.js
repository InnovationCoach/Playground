/**
 * Real Cosmos week 3: reads the optional `astronomy` blocks that the catalog
 * carries (public/cosmos/v2/catalog.json, NASA Exoplanet Archive PSCompPars
 * snapshot, built offline). Learners' browsers never call NASA: everything here
 * is pure and works on the already-loaded cosmos object.
 *
 * Every helper returns null or an empty list when a catalog has no astronomy
 * data, so older catalogs and fixtures render exactly as before.
 */

export const DATA_MODES = {
  'confirmed-milky-way': { label: 'Confirmed NASA Exoplanet · Milky Way', short: 'Confirmed NASA Exoplanet', analog: false },
  'extragalactic-analog': { label: 'NASA Physical Analog', short: 'NASA Physical Analog', analog: true }
};

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const fmt = (v, digits = 2) => (num(v) ? Number(v.toFixed(digits)).toLocaleString('en-US') : null);

/**
 * Planets whose NASA mass is only an upper limit (pl_bmasselim = 1 in PSCompPars, checked
 * 2026-12-15). Their surface gravity is therefore "at most", never a measured value.
 * The catalog's own flag is used as well; this list covers planets it misses.
 */
export const MASS_UPPER_LIMIT_PLANETS = new Set(['Kepler-22 b', 'Kepler-62 b', 'Kepler-62 e', 'Kepler-62 f']);
export const massIsUpperLimit = (astro) =>
  astro?.surfaceProfile?.weather?.massIsUpperLimit === true || MASS_UPPER_LIMIT_PLANETS.has(astro?.nasaPlanet || astro?.realName);

/** A catalog planet with its mass and gravity text worded as limits where NASA gives only a limit. */
export function withMassLimits(planet) {
  const astro = planet?.astronomy;
  if (!massIsUpperLimit(astro)) return planet;
  const profile = astro.surfaceProfile;
  return {
    ...planet,
    facts: (planet.facts || []).map((f) => (typeof f?.text === 'string' ? { ...f, text: f.text.replace(/mass ~(?=\d)/, 'mass at most ') } : f)),
    astronomy: !profile ? astro : {
      ...astro,
      surfaceProfile: {
        ...profile,
        ...(typeof profile.terrainLabel === 'string' ? { terrainLabel: profile.terrainLabel.replace(/\((?=[\d.]+ g\))/, '(up to ') } : {}),
        weather: { ...(profile.weather || {}), massIsUpperLimit: true }
      }
    }
  };
}

/** Badge for a planet or galaxy astronomy block, or null when there is none (or the mode is unknown). */
export function dataBadge(astro) {
  const mode = astro && DATA_MODES[astro.dataMode];
  if (!mode) return null;
  return { mode: astro.dataMode, label: mode.label, short: mode.short, analog: mode.analog, note: mode.analog ? (astro.analogNote || null) : null };
}

/** Only https links to the NASA Exoplanet Archive are shown as citations. */
export function archiveUrl(astro) {
  const url = astro?.nasaArchiveUrl;
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'exoplanetarchive.ipac.caltech.edu' ? u.href : null;
  } catch {
    return null;
  }
}

export const kelvinToCelsius = (k) => Math.round(k - 273.15);

/**
 * The six telemetry chips, in a fixed order. A chip whose main value is missing
 * is left out rather than shown as "null"; secondary values are dropped quietly.
 * `speech` is the same chip as a plain sentence for Read aloud.
 */
export function telemetryChips(astro) {
  if (!astro) return [];
  const chips = [];
  if (num(astro.distanceLy)) {
    const v = `${astro.distanceLy.toLocaleString('en-US')} ly`;
    chips.push({ id: 'distance', label: 'Distance', value: v, detail: null, speech: `Distance from Earth: ${astro.distanceLy.toLocaleString('en-US')} light years.` });
  }
  if (num(astro.radiusEarth)) {
    const limit = massIsUpperLimit(astro);
    const mass = num(astro.massEarth) ? ` · ${limit ? '≤ ' : ''}${fmt(astro.massEarth)} M⊕` : '';
    const g = num(astro.surfaceGravityG) ? `gravity ${limit ? 'at most ' : '~'}${fmt(astro.surfaceGravityG)} g` : null;
    chips.push({ id: 'size', label: 'Size', value: `${fmt(astro.radiusEarth)} R⊕${mass}`, detail: g,
      speech: `Size: ${fmt(astro.radiusEarth)} times Earth's width${num(astro.massEarth) ? `, ${limit ? 'at most ' : ''}${fmt(astro.massEarth)} times Earth's mass` : ''}${g ? `, gravity ${limit ? 'at most' : 'about'} ${fmt(astro.surfaceGravityG)} times Earth's` : ''}.` });
  }
  if (num(astro.orbitalPeriodDays)) {
    const au = num(astro.semiMajorAxisAu) ? `${fmt(astro.semiMajorAxisAu, 3)} AU` : null;
    chips.push({ id: 'year', label: 'Year', value: `${fmt(astro.orbitalPeriodDays)} Earth days`, detail: au,
      speech: `One year lasts ${fmt(astro.orbitalPeriodDays)} Earth days${au ? `, at ${fmt(astro.semiMajorAxisAu, 3)} astronomical units from its star` : ''}.` });
  }
  if (num(astro.eqTempK)) {
    const c = kelvinToCelsius(astro.eqTempK);
    chips.push({ id: 'temp', label: 'Temp', value: `${Math.round(astro.eqTempK)} K`, detail: `${c} °C`,
      speech: `Temperature: about ${Math.round(astro.eqTempK)} kelvin, which is ${c} degrees Celsius.` });
  }
  if (num(astro.insolationEarth)) {
    chips.push({ id: 'starlight', label: 'Starlight', value: `${fmt(astro.insolationEarth)}× Earth`, detail: null,
      speech: `Starlight: ${fmt(astro.insolationEarth)} times what Earth gets from the Sun.` });
  }
  if (typeof astro.discoveryFacility === 'string' && astro.discoveryFacility) {
    const extra = [num(astro.discoveryYear) ? String(astro.discoveryYear) : null, astro.discoveryMethod || null].filter(Boolean).join(', ');
    chips.push({ id: 'discovered', label: 'Discovered', value: astro.discoveryFacility, detail: extra || null,
      speech: `Discovered by ${astro.discoveryFacility}${num(astro.discoveryYear) ? ` in ${astro.discoveryYear}` : ''}${astro.discoveryMethod ? ` using the ${astro.discoveryMethod} method` : ''}.` });
  }
  return chips;
}

/** One paragraph for Read aloud: badge, names, chips and (for analogs) the reason. */
export function telemetrySpeech(astro) {
  const badge = dataBadge(astro);
  if (!badge) return '';
  const who = astro.nasaPlanet ? ` ${astro.nasaPlanet}${astro.nasaHost ? `, orbiting the star ${astro.nasaHost}` : ''}.` : '.';
  return [`Real NASA data. ${badge.short}:${who}`, ...telemetryChips(astro).map((c) => c.speech), badge.note || ''].filter(Boolean).join(' ');
}

/* ------------------------------------------------------------- star colour */

/**
 * Blackbody colour of a star's surface temperature, as display sRGB (Tanner
 * Helland's fit to the CIE 1964 blackbody table; good to a few percent from
 * 1,000 to 40,000 K). 3,450 K → orange, 4,925 K → amber, 5,600 K → warm white.
 */
export function blackbodyHex(teffK) {
  if (!num(teffK) || teffK <= 0) return null;
  const t = Math.min(40000, Math.max(1000, teffK)) / 100;
  const clamp = (v) => Math.round(Math.min(255, Math.max(0, v)));
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Star temperature for a system: the planets' shared host value, else their average. */
export function systemTeffK(system, planets = []) {
  const own = planets.filter((p) => p?.systemId === system?.id).map((p) => p.astronomy?.starTeffK).filter(num);
  if (!own.length) return null;
  return Math.round(own.reduce((a, b) => a + b, 0) / own.length);
}

/** Star colour for a system: blackbody from the NASA host temperature, or the catalog's own colour. */
export function systemStarColor(system, planets = []) {
  return blackbodyHex(systemTeffK(system, planets)) || system?.starColor || '#fff3d6';
}

/* ----------------------------------------------------------- planet looks */

export const TIDAL_DAYS = 15;
export const EXTREME_FLUX = 50;
export const CRYO_FLUX = 0.4;

/**
 * Visual cues from the planet's physics. The catalog's `physicsTraits` are used
 * when present; otherwise the same thresholds are applied to the raw numbers.
 */
export function planetCues(astro) {
  if (!astro) return { tidal: false, hot: false, cryo: false };
  const traits = Array.isArray(astro.physicsTraits) ? astro.physicsTraits : null;
  const has = (t) => traits?.includes(t);
  return {
    tidal: traits ? has('tidal-locking') : num(astro.orbitalPeriodDays) && astro.orbitalPeriodDays < TIDAL_DAYS,
    hot: traits ? has('extreme-flux') : num(astro.insolationEarth) && astro.insolationEarth > EXTREME_FLUX,
    cryo: traits ? has('low-insolation-cryo') : num(astro.insolationEarth) && astro.insolationEarth < CRYO_FLUX
  };
}

/* ------------------------------------------------------- galaxy shapes */

/** Which real-galaxy look each charted galaxy gets (keyed by id; `type` stays spiral|elliptical). */
export const GALAXY_MORPHOLOGY = {
  'lyra-spiral': 'barred-spiral',
  'aurora-elliptical': 'm87-jet',
  'cygnus-nebula': 'm31-rings',
  'helix-rift': 'cen-a-dustlane'
};

export const morphologyFor = (galaxyId) => GALAXY_MORPHOLOGY[galaxyId] || null;

/** A short line about the real galaxy, for the galaxy panel; null without astronomy data. */
export function galaxyLine(astro) {
  if (!astro?.realName) return null;
  return [astro.realName, astro.morphology, astro.distanceDisplay].filter(Boolean).join(' · ');
}
