// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: () => null, OrbitControls: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({ MissionStage: () => null, ROLE_COLORS: {} }));

const {
  DATA_MODES, archiveUrl, blackbodyHex, dataBadge, galaxyLine, kelvinToCelsius, morphologyFor, planetCues,
  systemStarColor, systemTeffK, telemetryChips, telemetrySpeech
} = await import('../src/features/universe/explore/realAstronomy.js');
const { NasaTelemetryStrip } = await import('../src/features/universe/explore/NasaTelemetryStrip.jsx');
const { ComfortProvider } = await import('../src/features/universe/playground/ComfortKit.jsx');
const { ACCOMMODATION_DEFAULTS } = await import('../src/features/universe/playground/comfort.js');
const { CrewDeckModal } = await import('../src/features/universe/playground/CrewDeckModal.jsx');
const { MyUniverseExplorer } = await import('../src/features/universe/explore/MyUniverseExplorer.jsx');
const { buildCosmos } = await import('../src/features/universe/explore/cosmosCatalog.js');
const catalogV1 = (await import('../public/cosmos/v1/catalog.json')).default;

// Synthetic fixtures shaped like the week 1 catalog's astronomy blocks (values from the contract).
const KEPLER_22B = {
  realName: 'Kepler-22 b', catalogDesignation: 'Kepler-22 b', nasaHost: 'Kepler-22', nasaPlanet: 'Kepler-22 b',
  dataMode: 'confirmed-milky-way', distanceLy: 635, distancePc: 194.64, radiusEarth: 2.1, massEarth: 9.1, surfaceGravityG: 2.06,
  orbitalPeriodDays: 289.86, semiMajorAxisAu: 0.812, eqTempK: 279, insolationEarth: 1.01, starTeffK: 5596, starSpecType: 'G5 V',
  discoveryFacility: 'Kepler', discoveryMethod: 'Transit', discoveryYear: 2011,
  nasaArchiveUrl: 'https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-22', physicsTraits: ['high-gravity']
};
const ANALOG = {
  ...KEPLER_22B, realName: 'Kepler-452 b', nasaHost: 'Kepler-452', nasaPlanet: 'Kepler-452 b', dataMode: 'extragalactic-analog',
  distanceLy: 1800, insolationEarth: null, starTeffK: 5757,
  nasaArchiveUrl: 'https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-452',
  analogNote: 'Physical analog modeled on confirmed Milky Way exoplanet Kepler-452 b (1,800 ly from Earth) to represent worlds in Messier 87 (Virgo A).'
};
const M87 = { realName: 'Messier 87 (Virgo A)', morphology: 'Supergiant elliptical (E0p)', distanceDisplay: '~53.5 million ly (Virgo Cluster)', dataMode: 'extragalactic-analog' };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('Real Cosmos astronomy helpers', () => {
  it('labels confirmed Milky Way planets and analogs honestly', () => {
    expect(dataBadge(KEPLER_22B)).toMatchObject({ label: 'Confirmed NASA Exoplanet · Milky Way', analog: false, note: null });
    expect(dataBadge(ANALOG)).toMatchObject({ label: 'NASA Physical Analog', analog: true, note: ANALOG.analogNote });
    expect(dataBadge(null)).toBeNull();
    expect(dataBadge({ dataMode: 'made-up' })).toBeNull();
    expect(Object.keys(DATA_MODES)).toEqual(['confirmed-milky-way', 'extragalactic-analog']);
  });

  it('builds the six telemetry chips in order with the contract formats', () => {
    const chips = telemetryChips(KEPLER_22B);
    expect(chips.map((c) => c.id)).toEqual(['distance', 'size', 'year', 'temp', 'starlight', 'discovered']);
    const by = Object.fromEntries(chips.map((c) => [c.id, c]));
    expect(by.distance.value).toBe('635 ly');
    expect(by.size).toMatchObject({ value: '2.1 R⊕ · ≤ 9.1 M⊕', detail: 'gravity at most 2.06 g' });
    expect(by.year).toMatchObject({ value: '289.86 Earth days', detail: '0.812 AU' });
    expect(by.temp).toMatchObject({ value: '279 K', detail: '6 °C' });
    expect(by.starlight.value).toBe('1.01× Earth');
    expect(by.discovered).toMatchObject({ value: 'Kepler', detail: '2011, Transit' });
    expect(telemetryChips({ ...KEPLER_22B, distanceLy: 53500000 })[0].value).toBe('53,500,000 ly');
    expect(kelvinToCelsius(2188)).toBe(1915);
  });

  it('leaves out chips with no value instead of showing null', () => {
    const chips = telemetryChips(ANALOG);
    expect(chips.map((c) => c.id)).not.toContain('starlight');
    const sparse = telemetryChips({ dataMode: 'extragalactic-analog', orbitalPeriodDays: 3285, eqTempK: 50, massEarth: null });
    expect(sparse.map((c) => c.id)).toEqual(['year', 'temp']);
    expect(sparse.map((c) => [c.value, c.detail].filter(Boolean).join(' ')).join(' ')).not.toMatch(/null|undefined|NaN/);
    expect(telemetryChips(null)).toEqual([]);
  });

  it('reads the strip aloud as plain sentences, with the analog reason', () => {
    const speech = telemetrySpeech(ANALOG);
    expect(speech).toMatch(/^Real NASA data\. NASA Physical Analog: Kepler-452 b, orbiting the star Kepler-452\./);
    expect(speech).toContain('1,800 light years');
    expect(speech).toContain(ANALOG.analogNote);
    expect(telemetrySpeech(undefined)).toBe('');
  });

  it('only cites https links on the NASA Exoplanet Archive', () => {
    expect(archiveUrl(KEPLER_22B)).toBe('https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-22');
    expect(archiveUrl({ nasaArchiveUrl: 'http://exoplanetarchive.ipac.caltech.edu/overview/x' })).toBeNull();
    expect(archiveUrl({ nasaArchiveUrl: 'https://example.com/overview/Kepler-22' })).toBeNull();
    expect(archiveUrl({ nasaArchiveUrl: 'javascript:alert(1)' })).toBeNull();
    expect(archiveUrl({})).toBeNull();
  });

  it('colours stars as blackbodies: M dwarfs orange, K dwarfs amber, G dwarfs warm white', () => {
    const m = rgb(blackbodyHex(3457)), kd = rgb(blackbodyHex(4925)), g = rgb(blackbodyHex(5596));
    for (const c of [m, kd, g]) { expect(c[0]).toBe(255); expect(c[0] >= c[1] && c[1] >= c[2]).toBe(true); }
    expect(m[2]).toBeLessThan(kd[2]); expect(kd[2]).toBeLessThan(g[2]); // bluer as stars get hotter
    expect(m[2]).toBeLessThan(160); // clearly orange
    expect(g[1]).toBeGreaterThan(230); expect(g[2]).toBeGreaterThan(210); // close to white
    expect(blackbodyHex(6600)).toBe('#ffffff'); // the Sun-like white point
    expect(blackbodyHex(null)).toBeNull();
  });

  it('takes a system star colour from its planets’ host temperature, else the catalog colour', () => {
    const sys = { id: 'lyra-prime', starColor: '#abcdef' };
    const planets = [{ systemId: 'lyra-prime', astronomy: { starTeffK: 5596 } }, { systemId: 'lyra-prime', astronomy: { starTeffK: 5308 } }, { systemId: 'other', astronomy: { starTeffK: 3000 } }];
    expect(systemTeffK(sys, planets)).toBe(5452);
    expect(systemStarColor(sys, planets)).toBe(blackbodyHex(5452));
    expect(systemStarColor(sys, [{ systemId: 'lyra-prime' }])).toBe('#abcdef');
  });

  it('turns physics traits (or raw thresholds) into planet looks', () => {
    expect(planetCues({ physicsTraits: ['tidal-locking', 'extreme-flux'] })).toEqual({ tidal: true, hot: true, cryo: false });
    expect(planetCues({ physicsTraits: ['low-insolation-cryo'] })).toEqual({ tidal: false, hot: false, cryo: true });
    expect(planetCues({ orbitalPeriodDays: 5.7, insolationEarth: 80 })).toEqual({ tidal: true, hot: true, cryo: false });
    expect(planetCues({ orbitalPeriodDays: 700, insolationEarth: 0.2 })).toEqual({ tidal: false, hot: false, cryo: true });
    expect(planetCues(undefined)).toEqual({ tidal: false, hot: false, cryo: false });
  });

  it('maps each charted galaxy to its real-galaxy look', () => {
    expect(['lyra-spiral', 'aurora-elliptical', 'cygnus-nebula', 'helix-rift'].map(morphologyFor)).toEqual(['barred-spiral', 'm87-jet', 'm31-rings', 'cen-a-dustlane']);
    expect(morphologyFor('somewhere-else')).toBeNull();
    expect(galaxyLine(M87)).toBe('Messier 87 (Virgo A) · Supergiant elliptical (E0p) · ~53.5 million ly (Virgo Cluster)');
    expect(galaxyLine(undefined)).toBeNull();
  });
});

let host, root;
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); delete globalThis.IS_REACT_ACT_ENVIRONMENT; vi.unstubAllGlobals(); });
const render = (ui) => act(async () => root.render(ui));

describe('Real NASA Data strip', () => {
  it('shows the confirmed badge, six chips and a safe citation link', async () => {
    await render(<NasaTelemetryStrip astronomy={KEPLER_22B} />);
    const strip = host.querySelector('.nasa-strip');
    expect(strip.getAttribute('aria-label')).toBe('Real NASA data');
    expect(host.querySelector('.nasa-pill').textContent).toBe('Confirmed NASA Exoplanet · Milky Way');
    expect(host.textContent).toContain('Kepler-22 b');
    expect(host.querySelectorAll('.nasa-chip')).toHaveLength(6);
    expect(host.querySelector('details.nasa-why')).toBeNull(); // no analog note for real Milky Way planets
    const a = host.querySelector('a.nasa-cite');
    expect(a.textContent).toMatch(/^Verify on NASA Exoplanet Archive ↗/);
    expect(a.getAttribute('href')).toBe(KEPLER_22B.nasaArchiveUrl);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('shows the analog badge with a collapsible reason', async () => {
    await render(<NasaTelemetryStrip astronomy={ANALOG} />);
    expect(host.querySelector('.nasa-pill').textContent).toBe('NASA Physical Analog');
    const why = host.querySelector('details.nasa-why');
    expect(why.open).toBe(false);
    expect(why.querySelector('summary').textContent).toContain('Why an analog?');
    expect(why.textContent).toContain(ANALOG.analogNote);
    expect(host.querySelectorAll('.nasa-chip')).toHaveLength(5); // starlight is null here
  });

  it('renders nothing without astronomy data', async () => {
    await render(<NasaTelemetryStrip astronomy={undefined} />);
    expect(host.innerHTML).toBe('');
  });

  it('offers Read aloud only when the learner turned it on', async () => {
    vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn() });
    vi.stubGlobal('SpeechSynthesisUtterance', function U(t) { this.text = t; });
    await render(<NasaTelemetryStrip astronomy={KEPLER_22B} />);
    expect(host.textContent).not.toContain('Read the data');
    await render(<ComfortProvider value={{ acc: { ...ACCOMMODATION_DEFAULTS, tts: true }, setAcc: null, reflections: {}, saveReflection: null }}><NasaTelemetryStrip astronomy={KEPLER_22B} /></ComfortProvider>);
    const btn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Read the data'));
    expect(btn).toBeTruthy();
    await act(async () => btn.click());
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(window.speechSynthesis.speak.mock.calls[0][0].text).toContain('Kepler-22 b');
  });
});

describe('Where the strip appears', () => {
  it('shows real galaxy and planet data in the explorer text view', async () => {
    const raw = structuredClone(catalogV1);
    raw.galaxies[0].astronomy = { ...M87, realName: 'Milky Way (Deep Cygnus–Lyra Arm)', morphology: 'Barred spiral (SBbc)', dataMode: 'confirmed-milky-way', distanceDisplay: '600–1,140 ly from Earth' };
    raw.planets.find((p) => p.id === 'thalassa').astronomy = KEPLER_22B;
    const cosmos = buildCosmos(raw);
    expect(cosmos.planetById('thalassa').astronomy).toEqual(KEPLER_22B); // buildCosmos keeps the additive field
    await render(<MyUniverseExplorer preview loadCatalog={async () => cosmos} forceTextView onClose={() => {}} />);
    const strips = document.body.querySelectorAll('.nasa-strip');
    expect(strips).toHaveLength(1); // only the planet that has data
    expect(strips[0].textContent).toContain('Confirmed NASA Exoplanet');
    expect(strips[0].querySelector('a.nasa-cite').getAttribute('href')).toBe(KEPLER_22B.nasaArchiveUrl);
  });

  it('shows the mission planet’s data on the Crew Deck brief', async () => {
    const { initialPlaygroundState } = await import('../src/features/universe/playground/playgroundModel.js');
    const astronomyFor = vi.fn((gid) => (gid === 'lyra-spiral' ? KEPLER_22B : null));
    await render(<CrewDeckModal state={initialPlaygroundState()} onChange={vi.fn()} onClose={vi.fn()} notify={vi.fn()} motion={false} astronomyFor={astronomyFor} />);
    const lyra = [...document.body.querySelectorAll('button.cd-galaxy')][0];
    await act(async () => lyra.click());
    expect(astronomyFor).toHaveBeenCalledWith('lyra-spiral');
    const strip = document.body.querySelector('.nasa-strip');
    expect(strip).toBeTruthy();
    expect(strip.classList.contains('is-compact')).toBe(true);
    expect(strip.querySelector('.nasa-pill').textContent).toBe('Confirmed NASA Exoplanet');
  });
});
