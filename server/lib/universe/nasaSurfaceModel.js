/**
 * Fact-Driven Exoplanet 3D Landing Surface Model (Gemini backend & catalog generator).
 *
 * Converts verified NASA Exoplanet Archive (PSCompPars) measurements into a deterministic
 * `surfaceProfile` consumed by the 3D Build Bay & Landing Surface renderer
 * (`planetBackdrop3d.jsx` & `SurfaceBase3d.jsx`).
 *
 * Scientific honesty:
 * No telescope can photograph the surface of an exoplanet hundreds of light-years away.
 * Every visual parameter (star angular diameter, blackbody sky tint, twin suns, terrain
 * regime, gravity-scaled precipitation, M-dwarf aurora intensity) is derived transparently
 * from NASA measurements and carries an explicit `modelHonestyNote`.
 */

const EARTH_SUN_ANGULAR_DEG = 0.533;

/**
 * Approximates visible blackbody RGB hex from stellar effective temperature (K).
 * Covers M-dwarfs (~3000 K) through K/G/F/A stars (~8500 K).
 */
export function starColorFromTeff(teffK) {
  const t = Number.isFinite(teffK) ? teffK : 5500;
  if (t < 3500) return '#ff8855'; // deep M-dwarf orange-red
  if (t < 3950) return '#ff9f68'; // M1/M2 red-orange dwarf
  if (t < 4650) return '#ffbd7a'; // K-type amber / red giant
  if (t < 5250) return '#ffd7a1'; // warm K2 dwarf
  if (t < 5950) return '#fff1d6'; // Sun-like G-type warm white
  if (t < 7000) return '#f5f8ff'; // F-type bright white
  return '#dbeafe'; // A-type blue-white
}

/**
 * Classifies an exoplanet's landing surface biome strictly from NASA equilibrium
 * temperature, insolation, orbital period, and host star spectral regime.
 */
export function classifyTerrainType(rec) {
  const eqT = rec?.eqTempK;
  const period = rec?.orbitalPeriodDays;
  const teff = rec?.starTeffK;
  const insol = rec?.insolationEarth;

  if (eqT !== null && eqT !== undefined && eqT >= 1400) {
    return 'magma';
  }
  if (eqT !== null && eqT !== undefined && eqT >= 420) {
    return 'twilight-basalt';
  }
  if (eqT !== null && eqT !== undefined && eqT < 225) {
    return 'cryo-ice';
  }
  if (teff !== null && teff !== undefined && teff < 3900) {
    return 'hycean-storm';
  }
  if (insol !== null && insol !== undefined && insol < 0.35) {
    return 'cryo-ice';
  }
  if (period !== null && period !== undefined && period < 12 && eqT !== null && eqT >= 380) {
    return 'twilight-basalt';
  }
  return 'ocean';
}

const TERRAIN_PALETTES = Object.freeze({
  magma: {
    baseLabel: 'Silicate Magma Crust',
    skyTop: '#16090e',
    skyHorizon: '#b8421f',
    fog: '#4f1e18',
    fogNear: 45,
    fogFar: 135,
    hemiSky: '#ffd6bf',
    hemiGround: '#241210',
    hemiIntensity: 0.72,
    keyIntensity: 2.6,
    rimColor: '#fb7185',
    rimIntensity: 1.5,
    groundBase: '#271e1f',
    rockHex: '#201819',
    accentHex: '#ff5722',
    lavaGlowIntensity: 0.9,
    iceReflectivity: 0.0,
    waveIntensity: 0.0,
    precipitationType: 'embers',
    windShearLevel: 'extreme'
  },
  'twilight-basalt': {
    baseLabel: 'Tidally Locked Basalt Ridge',
    skyTop: '#180d1e',
    skyHorizon: '#c26943',
    fog: '#522f2d',
    fogNear: 50,
    fogFar: 145,
    hemiSky: '#fde2d2',
    hemiGround: '#21181c',
    hemiIntensity: 0.76,
    keyIntensity: 2.35,
    rimColor: '#f59e0b',
    rimIntensity: 1.25,
    groundBase: '#2e2629',
    rockHex: '#352c30',
    accentHex: '#d97706',
    lavaGlowIntensity: 0.25,
    iceReflectivity: 0.05,
    waveIntensity: 0.0,
    precipitationType: 'dust',
    windShearLevel: 'high'
  },
  ocean: {
    baseLabel: 'Temperate Super-Earth Ocean',
    skyTop: '#2a66a3',
    skyHorizon: '#cbe6f2',
    fog: '#b8dce8',
    fogNear: 60,
    fogFar: 170,
    hemiSky: '#e0f2fe',
    hemiGround: '#294854',
    hemiIntensity: 0.86,
    keyIntensity: 2.4,
    rimColor: '#5eead4',
    rimIntensity: 0.95,
    groundBase: '#3c5848',
    rockHex: '#3b3b40',
    accentHex: '#1a8fa8',
    lavaGlowIntensity: 0.0,
    iceReflectivity: 0.15,
    waveIntensity: 0.65,
    precipitationType: 'rain',
    windShearLevel: 'moderate'
  },
  'hycean-storm': {
    baseLabel: 'M-Dwarf Hycean Storm Deck',
    skyTop: '#190e26',
    skyHorizon: '#a85b42',
    fog: '#4d2d37',
    fogNear: 48,
    fogFar: 140,
    hemiSky: '#f7d6cb',
    hemiGround: '#1e1620',
    hemiIntensity: 0.74,
    keyIntensity: 2.25,
    rimColor: '#c084fc',
    rimIntensity: 1.45,
    groundBase: '#2b252c',
    rockHex: '#28232d',
    accentHex: '#0f766e',
    lavaGlowIntensity: 0.0,
    iceReflectivity: 0.1,
    waveIntensity: 0.9,
    precipitationType: 'rain',
    windShearLevel: 'extreme'
  },
  'cryo-ice': {
    baseLabel: 'Cryogenic Fractured Ice Shelf',
    skyTop: '#0b1938',
    skyHorizon: '#6389ba',
    fog: '#3f5f8a',
    fogNear: 50,
    fogFar: 138,
    hemiSky: '#dbeafe',
    hemiGround: '#314766',
    hemiIntensity: 0.9,
    keyIntensity: 2.05,
    rimColor: '#a78bfa',
    rimIntensity: 1.15,
    groundBase: '#6d8bb0',
    rockHex: '#a5c8ec',
    accentHex: '#93c5fd',
    lavaGlowIntensity: 0.0,
    iceReflectivity: 0.85,
    waveIntensity: 0.0,
    precipitationType: 'snow',
    windShearLevel: 'high'
  }
});

/**
 * Builds a complete deterministic 3D landing surface profile from verified NASA parameters.
 */
export function buildSurfaceProfile(rec) {
  if (!rec || typeof rec !== 'object') return null;

  const terrainType = classifyTerrainType(rec);
  const base = TERRAIN_PALETTES[terrainType] || TERRAIN_PALETTES.ocean;
  const starHex = starColorFromTeff(rec.starTeffK);
  const starCount = Number.isInteger(rec.starCount) && rec.starCount >= 2 ? 2 : 1;
  const secondaryStarHex = starCount === 2 ? '#ff9d6e' : null;
  const tidallyLocked = rec.orbitalPeriodDays !== null && rec.orbitalPeriodDays !== undefined && rec.orbitalPeriodDays < 15;
  const isMDwarf = rec.starTeffK !== null && rec.starTeffK !== undefined && rec.starTeffK < 3900;
  const isRedGiant = rec.starRadiusSolar !== null && rec.starRadiusSolar !== undefined && rec.starRadiusSolar >= 3.0;

  // Apparent star diameter in the sky (degrees) and ratio vs. Earth's Sun (0.533°)
  const starAngularDeg = (typeof rec.starAngularDeg === 'number' && Number.isFinite(rec.starAngularDeg))
    ? rec.starAngularDeg
    : EARTH_SUN_ANGULAR_DEG;
  const starScaleVsSun = Math.round((starAngularDeg / EARTH_SUN_ANGULAR_DEG) * 100) / 100;

  // Safe visual radius multiplier for 3D sky dome (0.6× to 7.5× Earth's Sun)
  const renderStarRadiusScale = Math.round(
    Math.max(0.6, Math.min(7.5, Math.pow(Math.max(0.25, starScaleVsSun), 0.45))) * 100
  ) / 100;

  // Use NASA Exoplanet Archive PSCompPars pl_bmasselim = 1 flag directly (never guess from a
  // gravity threshold, which misses upper-limit worlds like Kepler-22 b at 2.06 g).
  const rawG = rec.surfaceGravityG;
  const massIsUpperLimit = rec.massIsUpperLimit === true || rec.massLimitFlag === 1;
  const massIsEstimatedFromRadius =
    rec.massIsEstimatedFromRadius === true ||
    (typeof rec.massProvenance === 'string' && rec.massProvenance.trim().toLowerCase() === 'm-r relationship');
  const effectiveG = rawG === null || rawG === undefined
    ? 1.0
    : (massIsUpperLimit ? Math.min(rawG, 1.5) : rawG);
  const gravityFallMultiplier = Math.round(Math.max(0.55, Math.min(2.2, Math.sqrt(Math.max(0.2, effectiveG)))) * 100) / 100;

  // Tune sky horizon for warmer K-stars / golden G-stars vs. deep-cold worlds
  let skyTop = base.skyTop;
  let skyHorizon = base.skyHorizon;
  let fog = base.fog;
  if (terrainType === 'ocean' && rec.planetId === 'aurelia') {
    skyTop = '#6c3b14';
    skyHorizon = '#fbe299';
    fog = '#f5d47f';
  } else if (terrainType === 'ocean' && rec.starTeffK && rec.starTeffK < 5000) {
    skyTop = '#2c4a75';
    skyHorizon = '#f2cba0';
    fog = '#d6beaa';
  } else if (terrainType === 'cryo-ice' && rec.eqTempK !== null && rec.eqTempK <= 100) {
    // Deep-frozen microlensed world (e.g. OGLE-2005-BLG-390L b at 50 K)
    skyTop = '#050b1c';
    skyHorizon = '#364d75';
    fog = '#223354';
  } else if (terrainType === 'cryo-ice' && isMDwarf) {
    // Cold M-dwarf terminator frost (e.g. Kepler-186 f)
    skyTop = '#140c24';
    skyHorizon = '#8c4e56';
    fog = '#4a2e42';
  }

  // Aurora intensity driven by M-dwarf superflares or cryogenic magnetosphere
  const auroraIntensity = isMDwarf
    ? 0.9
    : (terrainType === 'cryo-ice' ? 0.55 : (starCount === 2 ? 0.4 : 0.1));

  // Descriptive terrain label reflecting real astrophysical signature
  let terrainLabel = base.baseLabel;
  if (isRedGiant && terrainType === 'magma') {
    terrainLabel = 'Red-Giant Skimming Magma Crust';
  } else if (starCount === 2 && terrainType === 'cryo-ice') {
    terrainLabel = 'Circumbinary Twin-Sun Ice Shelf';
  } else if (starCount === 2 && terrainType === 'ocean') {
    terrainLabel = 'Circumbinary Twin-Sun Ocean';
  } else if (rec.eqTempK !== null && rec.eqTempK <= 100) {
    terrainLabel = 'Deep-Space Frozen Super-Earth (50 K)';
  } else if (rawG !== null && rawG >= 1.8 && terrainType === 'ocean') {
    terrainLabel = massIsUpperLimit
      ? `Temperate Super-Earth Ocean (up to ${rawG} g)`
      : `High-Gravity Super-Earth Ocean (${rawG} g)`;
  } else if (rec.planetId === 'aurelia') {
    terrainLabel = 'Warm G-Star Bio-Terrace Coast';
  }

  const starElevationDeg = tidallyLocked ? 14 : (terrainType === 'cryo-ice' ? 22 : 34);

  return {
    terrainType,
    terrainLabel,
    sky: {
      top: skyTop,
      horizon: skyHorizon,
      fog,
      fogNear: base.fogNear,
      fogFar: base.fogFar,
      starHex,
      secondaryStarHex
    },
    lighting: {
      hemiSky: base.hemiSky,
      hemiGround: base.hemiGround,
      hemiIntensity: base.hemiIntensity,
      keyColor: starHex,
      keyIntensity: base.keyIntensity,
      rimColor: base.rimColor,
      rimIntensity: base.rimIntensity
    },
    ground: {
      baseHex: base.groundBase,
      rockHex: base.rockHex,
      accentHex: base.accentHex,
      lavaGlowIntensity: base.lavaGlowIntensity,
      iceReflectivity: base.iceReflectivity,
      waveIntensity: base.waveIntensity
    },
    skyBodies: {
      starCount,
      starAngularDeg,
      starScaleVsSun,
      renderStarRadiusScale,
      tidallyLocked,
      starElevationDeg,
      auroraIntensity
    },
    weather: {
      precipitationType: base.precipitationType,
      gravityFallMultiplier,
      windShearLevel: base.windShearLevel,
      massIsUpperLimit,
      massIsEstimatedFromRadius
    },
    modelHonestyNote:
      'Visualized procedurally from NASA Exoplanet Archive measurements (star temperature, radius, orbit, equilibrium temperature, and gravity). No telescope can directly photograph exoplanet surfaces.'
  };
}
