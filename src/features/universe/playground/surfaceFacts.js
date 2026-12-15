/**
 * Plain-language facts for the "Why this surface looks like this" drawer, read from the
 * catalog's NASA data (planet.astronomy.surfaceProfile and surfaceAnalog). Pure, so it is tested
 * without React. Missing values are simply left out.
 */

import { massIsUpperLimit } from '../explore/realAstronomy.js';

const NASA_HOSTS = new Set(['images.nasa.gov', 'images-assets.nasa.gov']);

/** The URL when it is https on a NASA Image Library host, otherwise null (never a javascript: or http link). */
export function safeNasaUrl(url) {
  if (typeof url !== 'string' || url.length > 400) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && NASA_HOSTS.has(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}

const fin = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

/** Facts for one planet's astronomy block, or null when it has no surface profile. */
export function surfaceFacts(astronomy) {
  const p = astronomy?.surfaceProfile;
  if (!p || typeof p !== 'object') return null;
  const sb = p.skyBodies || {};
  const facts = [];
  const deg = fin(sb.starAngularDeg ?? astronomy.starAngularDeg), times = fin(sb.starScaleVsSun);
  if (deg !== null) facts.push({ id: 'star', label: 'Star size', text: `Host star spans ${round(deg, 2)}°${times !== null ? ` — ${round(times, 2)}× wider than Earth's Sun` : ''}` });
  const count = fin(sb.starCount ?? astronomy.starCount);
  if (count === 2) facts.push({ id: 'twin', label: 'Suns', text: 'Twin suns: this planet orbits two stars.' });
  if (sb.tidallyLocked === true) facts.push({ id: 'locked', label: 'Day side', text: 'Tidally locked: the star never moves in the sky.' });
  const k = fin(astronomy.eqTempK);
  if (k !== null) facts.push({ id: 'temp', label: 'Temperature', text: `Equilibrium temperature ${Math.round(k)} K (${Math.round(k - 273.15)} °C)` });
  const g = fin(astronomy.surfaceGravityG);
  if (g !== null) facts.push({ id: 'gravity', label: 'Gravity', text: massIsUpperLimit(astronomy) ? `Surface gravity at most ${round(g, 2)} g. NASA has only an upper limit for this planet’s mass, so the real value may be lower.` : `Surface gravity ${round(g, 2)} g` });
  const a = astronomy.surfaceAnalog;
  const analog = a && typeof a === 'object' ? {
    world: String(a.analogWorld || '').slice(0, 120),
    reason: String(a.analogReason || '').slice(0, 400),
    title: String(a.title || '').slice(0, 120),
    credit: String(a.credit || 'NASA').slice(0, 120),
    thumb: safeNasaUrl(a.thumbUrl),
    page: safeNasaUrl(a.nasaPageUrl)
  } : null;
  return {
    label: String(p.terrainLabel || 'NASA surface model').slice(0, 100),
    facts,
    note: String(p.modelHonestyNote || 'Visualized from NASA Exoplanet Archive measurements. No telescope can photograph an exoplanet surface yet.').slice(0, 400),
    analog,
    aurora: fin(sb.auroraIntensity) ?? 0
  };
}

/** The flare banner text, only for an M-dwarf world (aurora ≥ 0.8) with a real recent flare. */
export function flareBanner(facts, spaceWeather) {
  const f = spaceWeather?.recentSolarFlare;
  if (!facts || facts.aurora < 0.8 || !f || typeof f.classType !== 'string') return null;
  return `Real NASA DONKI Solar Flare Reference: ${f.classType.slice(0, 12)} — see how M-dwarf flares boost aurora & radiation`;
}

/** Everything in the drawer as one string, for Read aloud. */
export const factsSpeech = (sf) => !sf ? '' : [sf.label, ...sf.facts.map((f) => f.text), sf.note,
  sf.analog?.world ? `Field reference: ${sf.analog.world}. ${sf.analog.reason}` : ''].filter(Boolean).join('. ');
