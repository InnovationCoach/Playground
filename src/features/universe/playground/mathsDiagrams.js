/**
 * Working-memory scaffolds: a small picture of each maths problem (bar models, right triangles,
 * tank gauges, decay curves, probability trees, number lines). They show the givens and mark the
 * unknown with "?", so learners hold less in their heads. They never show the answer.
 * Drawn by MathsDiagram.jsx. Pure data.
 */

const seg = (u, t, tone) => ({ u, t, ...(tone ? { tone } : {}) });
const rep = (n, u, t) => Array.from({ length: n }, () => seg(u, t));

export const DIAGRAMS = {
  /* ---------- journey checkpoints ---------- */
  'mm-lyra-lab': { kind: 'model', caption: 'Work with totals: 5 readings, then 6 readings.', rows: [
    { label: '5 readings', parts: rep(5, 1, '36') },
    { label: 'Fix 28 → 58', parts: [seg(0.8, '+30', 'add')] },
    { label: '6 readings', parts: [...rep(5, 1, '42'), seg(1, '?', 'unknown')] }
  ] },
  'mm-lyra-storm': { kind: 'squares', n: 6, caption: 'Push × 36. Which speed, times itself, makes 36?', label: 'push × 36 = ? × ?' },
  'mm-lyra-crew': { kind: 'model', caption: 'Suppose every pod is small first.', rows: [
    { label: '24 settlers', parts: [seg(6, '24')] },
    { label: 'All small', parts: rep(4, 1, '4') }
  ] },
  'mm-aurora-lab': { kind: 'model', caption: 'The water stays the same. Only the concentrate changes.', rows: [
    { label: 'Before 40 L', parts: [seg(3.4, 'water 34 L · 85%'), seg(0.6, '6', 'add')] },
    { label: 'After', parts: [seg(3.4, 'water 34 L · 68%'), seg(1.6, '? L · 32%', 'unknown')] }
  ] },
  'mm-aurora-crew': { kind: 'model', caption: 'Each time the last row is 1 seed short.', rows: [
    { label: 'Rows of 4', parts: [...rep(3, 1, '4'), seg(0.75, '3 · 1 short', 'unknown')] },
    { label: 'Rows of 5', parts: [...rep(3, 1.25, '5'), seg(1, '4 · 1 short', 'unknown')] },
    { label: 'Rows of 6', parts: [...rep(3, 1.5, '6'), seg(1.25, '5 · 1 short', 'unknown')] }
  ] },
  'mm-cygnus-lab': { kind: 'path', moves: [['N', 9], ['E', 4], ['N', 3], ['E', 5]], unit: 'km', caption: 'Join all the north moves and all the east moves.' },
  'mm-cygnus-crew': { kind: 'model', caption: 'Think of the tunnel as one whole, emptied a fraction each hour.', rows: [
    { label: 'A alone', parts: rep(6, 1, '1 h') },
    { label: 'A and B', parts: rep(2, 3, '1 h') },
    { label: 'Plan', parts: [seg(3, 'both 1 h'), seg(3, 'A alone: ? h', 'unknown')] }
  ] },
  'mm-helix-lab': { kind: 'tree', probs: [0.8, 0.8, 0.5], event: 'catches', caption: 'Follow the “all miss” path, then take it away from 1.' },
  'mm-helix-crew': { kind: 'decay', start: 1000, factor: 0.9, steps: 8, threshold: 500, unit: 'kWh', xLabel: 'hours', caption: 'Each hour × 0.9. When does it first drop below 500?' },

  /* ---------- planet missions ---------- */
  'pm-thal-shelter-pods': { kind: 'model', caption: 'One pod in a storm.', rows: [
    { label: '1 pod: 8 bunks', parts: [seg(2, '25% supplies', 'muted'), seg(6, 'bunks for people')] },
    { label: '24 settlers', parts: [seg(8, '24')] }
  ] },
  'pm-thal-shelter-water': { kind: 'tank', capacity: 250, start: 250, out: '72 L a day', in: '10 L rain a day', unit: 'L', caption: 'Each day: water out first, then rain in. 3 days.' },
  'pm-thal-wind-hours': { kind: 'bars', unit: 'h', caption: 'Hours in each wind band, and the share of full power.', rows: [
    { label: '0%', value: 20 }, { label: '10%', value: 50 }, { label: '35%', value: 60 }, { label: '75%', value: 30 }, { label: '100%', value: 8 }
  ] },
  'pm-thal-wind-factor': { kind: 'model', caption: 'What part of the week was full power?', rows: [
    { label: 'Week', parts: [seg(8, '168 h')] },
    { label: 'Full power', parts: [seg(2.7, '56.5 h · ?%', 'unknown')] }
  ] },
  'pm-thal-wind-turbines': { kind: 'model', caption: 'Each turbine gives 0.336 MW on average.', rows: [
    { label: 'Need', parts: [seg(6, '2 MW')] },
    { label: 'Turbines', parts: [...rep(3, 1, '0.336'), seg(2, '? more', 'unknown')] }
  ] },
  'pm-thal-tide-rate': { kind: 'line', unit: 'm', from: { at: 1.2, label: '06:00' }, to: { at: 4.8, label: '12:00' }, caption: 'Rise ÷ hours.' },
  'pm-thal-tide-time': { kind: 'line', unit: 'm', from: { at: 1.2, label: '06:00' }, to: { at: 4.8, label: '12:00' }, marks: [{ at: 3.6, label: 'alarm · ? h', tone: 'unknown' }], caption: 'It rises 0.6 m each hour.' },
  'pm-thal-tide-surge': { kind: 'bars', unit: 'm', caption: 'Surge tide = high tide + 25%.', rows: [
    { label: 'High tide', value: 4.8 }, { label: 'Surge tide', value: null }, { label: 'Deck', value: 5.5, tone: 'muted' }
  ] },
  'pm-thal-ignis-time': { kind: 'trip', legs: [{ label: '1,800,000 km at 45,000 km/h', time: '? h' }], caption: 'Time = distance ÷ speed.' },
  'pm-thal-ignis-fuel': { kind: 'model', caption: 'Fuel for each part of the trip.', rows: [
    { label: 'Trip', parts: [seg(2, 'launch 4 t'), seg(5, 'flight: 3 t per 10 h', 'unknown'), seg(1.5, 'land 2 t')] }
  ] },
  'pm-thal-ignis-food': { kind: 'model', caption: 'Whole days of flight, plus 2 spare days.', rows: [
    { label: 'Days', parts: [seg(2, 'flight → ? days', 'unknown'), seg(2, '+2 spare')] },
    { label: 'Each day', parts: [seg(4, '6 crew × 2.5 kg')] }
  ] },
  'pm-aur-gh-modules': { kind: 'model', caption: 'Total food needed, shared into modules.', rows: [
    { label: 'Need', parts: [seg(9, '36 × 2,500 kcal')] },
    { label: 'Modules', parts: [seg(3, '30,000'), seg(6, '? modules', 'unknown')] }
  ] },
  'pm-aur-gh-growth': { kind: 'decay', start: 30000, factor: 1.2, steps: 2, unit: 'kcal', xLabel: 'seasons', caption: 'Each season × 1.2.' },
  'pm-aur-water-mm': { kind: 'model', caption: 'Water needed a day, spread over the roof.', rows: [
    { label: 'Plants', parts: [seg(6, '360 × 0.25 L')] },
    { label: 'Roof', parts: [seg(6, '12 m × 7.5 m · ? mm', 'unknown')] }
  ] },
  'pm-aur-water-week': { kind: 'bars', unit: 'mm', caption: 'Rain each day. 1 mm on the roof = 90 L. The plants take 90 L every day.', rows: [
    { label: 'D1', value: 0 }, { label: 'D2', value: 0 }, { label: 'D3', value: 6 }, { label: 'D4', value: 0 }, { label: 'D5', value: 3 }, { label: 'D6', value: 0 }, { label: 'D7', value: 0 }
  ] },
  'pm-aur-water-reserve': { kind: 'tank', capacity: 600, start: 50, out: '90 L a day', in: 'no rain on days 1–2', unit: 'L', caption: 'Will 50 L last two dry days?' },
  'pm-nyx-rescue-ramp': { kind: 'triangle', rise: 2.4, run: 7, unit: 'm', hyp: '?', caption: 'Ramp² = rise² + run².' },
  'pm-nyx-rescue-speed': { kind: 'trip', legs: [{ label: '12 km at 8 km/h', time: '? h' }, { label: '12 km back at 12 km/h', time: '? h' }], caption: 'Average speed = all the distance ÷ all the time.' },
  'pm-nyx-ice-days': { kind: 'line', unit: 'cm', from: { at: 4, label: 'today' }, to: { at: 16, label: '' }, marks: [{ at: 15, label: 'safe · ? days', tone: 'unknown' }], caption: '+1.5 cm each day.' },
  'pm-nyx-ice-area': { kind: 'circle', radius: 50, unit: 'm', caption: 'Area = π × r².' },
  'pm-tem-grid-energy': { kind: 'model', caption: 'Average power × 24 hours.', rows: [
    { label: 'Full power', parts: [seg(5, '5 kW'), seg(5, '5 kW')] },
    { label: 'Average', parts: [seg(4, '40%', 'unknown')] }
  ] },
  'pm-tem-grid-battery': { kind: 'model', caption: 'Energy for the night, in 20 kWh batteries.', rows: [
    { label: 'Night', parts: [seg(9, '4 kW × 9 h')] },
    { label: 'Batteries', parts: [seg(5, '20 kWh'), seg(4, '?', 'unknown')] }
  ] },
  'pm-tem-light-distance': { kind: 'trip', legs: [{ label: 'sound at 340 m/s for 6 s', time: '? m' }], caption: 'Distance = speed × time.' },
  'pm-tem-light-chance': { kind: 'decay', start: 100, factor: 0.95, steps: 10, unit: '%', xLabel: 'hours', caption: 'Chance of no strike: × 0.95 each hour.' },

  /* ---------- elective tracks (Step B) ---------- */
  'pm-thal-grav-weight': { kind: 'model', caption: 'Mass stays 40 kg. Plan for each kg to weigh up to 20.2 N here.', rows: [
    { label: 'Mass', parts: rep(4, 1, '10 kg') },
    { label: 'Weight', parts: [seg(4, '? N', 'unknown')] }
  ] },
  'pm-thal-grav-plan': { kind: 'model', caption: 'Start at 12 and add 3 each week until you reach 30.', rows: [
    { label: 'Week 1', parts: [seg(4, '12')] },
    { label: 'Target', parts: [seg(4, '12'), seg(6, '+3 +3 … ?', 'unknown')] }
  ] },
  'pm-thal-clim-light': { kind: 'model', caption: 'Earth’s starlight plus 1% more.', rows: [
    { label: 'Earth', parts: [seg(10, '1,361 W/m²')] },
    { label: 'Kepler-22 b', parts: [seg(10, '1,361'), seg(0.6, '+1%', 'add')] }
  ] },
  'pm-thal-clim-green': { kind: 'model', caption: 'Find Earth’s warming, add it, then change K to °C.', rows: [
    { label: 'Earth', parts: [seg(5, '255 K'), seg(1.5, '+? K', 'add')] },
    { label: 'Kepler-22 b', parts: [seg(5.5, '279 K'), seg(1.5, 'same +', 'add'), seg(1, '− 273', 'unknown')] }
  ] },
  'pm-aur-nut-protein': { kind: 'model', caption: 'All the protein, shared out 80 g per kg of beans.', rows: [
    { label: '36 settlers', parts: rep(6, 1, '6 × 50 g') },
    { label: 'Beans', parts: [seg(6, '? kg × 80 g', 'unknown')] }
  ] },
  'pm-aur-nut-vitd': { kind: 'model', caption: 'One tablet covers two days.', rows: [
    { label: 'Need, 2 days', parts: [seg(3, '15 µg'), seg(3, '15 µg')] },
    { label: 'Tablet', parts: [seg(5, '25 µg'), seg(1, '?', 'unknown')] }
  ] },
  'pm-aur-light-roof': { kind: 'model', caption: 'Starlight outside, then 82% of it under the roof.', rows: [
    { label: 'Outside', parts: [seg(10, '1,361 × 1.10')] },
    { label: 'Inside', parts: [seg(8.2, '82% = ?', 'unknown'), seg(1.8, 'blocked')] }
  ] },
  'pm-aur-light-ratio': { kind: 'bars', caption: 'How many of the short bar fit in the long one?', rows: [{ label: 'Aurelia', value: 1.1 }, { label: 'Kepler-186 f', value: 0.3 }], unit: '× Earth' },
  'pm-nyx-body-rewarm': { kind: 'model', caption: 'Each hour adds 1.5 °C.', rows: [
    { label: '34 → 36.5 °C', parts: [seg(2.5, '2.5 °C')] },
    { label: 'Hours', parts: [seg(1.5, '1 h'), seg(1, '?', 'unknown')] }
  ] },
  'pm-nyx-body-oxygen': { kind: 'model', caption: 'The pack empties 1.2 L each minute.', rows: [
    { label: 'Pack', parts: [seg(6, '600 L')] },
    { label: 'Use', parts: [seg(1.2, '1.2 L/min'), seg(4.8, '? minutes → hours', 'unknown')] }
  ] },
  'pm-nyx-alb-snow': { kind: 'model', caption: 'Snow reflects 85%. It keeps the rest.', rows: [
    { label: 'Starlight', parts: [seg(10, '0.25 × 1,361')] },
    { label: 'Snow', parts: [seg(8.5, 'reflected 85%'), seg(1.5, '?', 'unknown')] }
  ] },
  'pm-nyx-alb-roof': { kind: 'bars', caption: 'Compare what each surface keeps.', rows: [{ label: 'Dark roof', value: 0.9 }, { label: 'Snow', value: 0.15 }], unit: 'kept' },
  'pm-nyx-sled-pressure': { kind: 'model', caption: 'Pressure = force ÷ area of both runners.', rows: [
    { label: 'Force', parts: [seg(6, '3,000 N')] },
    { label: 'Area', parts: [seg(2, '2 m × 0.05 m'), seg(2, '2 m × 0.05 m')] }
  ] },
  'pm-nyx-sled-width': { kind: 'model', caption: 'Area needed = force ÷ safe pressure. Share it between 2 runners.', rows: [
    { label: 'Area', parts: [seg(6, '3,000 ÷ 10,000 m²')] },
    { label: 'Runners', parts: [seg(3, '2 m × ? cm', 'unknown'), seg(3, '2 m × ? cm', 'unknown')] }
  ] },
  'pm-tem-rad-storm': { kind: 'model', caption: 'Hours outdoors × dose each hour.', rows: [
    { label: 'Day 1–3', parts: rep(3, 2, '2 h') },
    { label: 'Dose', parts: [seg(6, '× 0.5 mSv = ?', 'unknown')] }
  ] },
  'pm-tem-rad-year': { kind: 'model', caption: 'Indoor dose plus storm dose, against the 50 mSv limit.', rows: [
    { label: 'Limit', parts: [seg(10, '50 mSv')] },
    { label: 'Year', parts: [seg(7, '250 × 8 × 0.02'), seg(1, 'storm', 'add'), seg(2, 'spare?', 'unknown')] }
  ] },
  'pm-tem-orb-closer': { kind: 'squares', n: 7, caption: 'Orbit 0.7 times as big: square it, then flip it.', label: '1 ÷ (0.7 × 0.7) = ?' },
  'pm-tem-orb-dist': { kind: 'squares', n: 5, caption: 'Which distance, times itself, gives 0.025?', label: '? × ? = 0.025' },
  'pm-tem-air-net': { kind: 'model', caption: 'CO₂ in from breathing, out through two scrubbers.', rows: [
    { label: 'In', parts: [seg(4.5, '+450')] },
    { label: 'Out', parts: [seg(3, '−300'), seg(3, '−300')] }
  ] },
  'pm-tem-air-hours': { kind: 'model', caption: 'How many 150 ppm steps from 3,000 down to 1,200?', rows: [
    { label: 'Drop', parts: [seg(9, '3,000 − 1,200')] },
    { label: 'Steps', parts: [seg(1.5, '150'), seg(1.5, '150'), seg(6, '… ?', 'unknown')] }
  ] },

  /* ---------- Maths Lab ---------- */
  'g45-cargo-crates': { kind: 'model', caption: 'Take the extra 14 kg away and the bars are equal.', rows: [
    { label: 'Blue', parts: [seg(4, '?', 'unknown')] },
    { label: 'Red', parts: [seg(4, '?', 'unknown'), seg(1.6, '14 kg', 'add')] },
    { label: 'Together', parts: [seg(9.6, '86 kg')] }
  ] },
  'g45-water-backwards': { kind: 'model', caption: 'Work backwards from 50 L.', rows: [
    { label: 'Tank', parts: [seg(4, 'half used'), seg(1.5, '30 L'), seg(2.5, '50 L left')] }
  ] },
  'g45-beacon-lights': { kind: 'line', unit: 'lights', from: { at: 4, label: 'mast 1' }, to: { at: 34, label: '' }, marks: [{ at: 7, label: 'mast 2' }, { at: 10, label: 'mast 3' }, { at: 31, label: 'mast 10 · ?', tone: 'unknown' }], caption: '+3 lights each mast.' },
  'g67-kelp-ratio': { kind: 'model', caption: 'Kelp 3 units, algae 5 units. 8 more kelp makes them equal.', rows: [
    { label: 'Kelp', parts: [...rep(3, 1, 'u'), seg(2, '+8', 'add')] },
    { label: 'Algae', parts: rep(5, 1, 'u') }
  ] },
  'g67-dusty-solar': { kind: 'bars', unit: 'kWh', caption: 'Tuesday is 15% less than Monday.', rows: [{ label: 'Monday', value: 240 }, { label: 'Tuesday', value: null }] },
  'g67-drone-time': { kind: 'trip', legs: [{ label: '18 km at 45 km/h', time: '? min' }], caption: 'Time in hours, then × 60 for minutes.' },
  'g89-module-supposition': { kind: 'model', caption: 'Suppose all 14 are small first.', rows: [
    { label: 'All small', parts: [seg(8.4, '14 × 3 kW = 42 kW')] },
    { label: 'Real', parts: [seg(8.4, '42'), seg(2.4, '+12 kW', 'unknown')] }
  ] },
  'g89-mast-cable': { kind: 'triangle', rise: 12, run: 5, unit: 'm', hyp: '?', caption: 'Cable² = 12² + 5².' },
  'g89-tank-volume': { kind: 'circle', radius: 2, unit: 'm', caption: 'Base area π r², then × height 3 m.' },
  'g89-oxygen-line': { kind: 'tank', capacity: 900, start: 900, out: '36 L an hour', in: 'no refill', unit: 'L', target: 180, caption: 'How many hours to go from 900 L to 180 L?' },
  'g1012-shield-decay': { kind: 'decay', start: 100, factor: 0.92, steps: 10, threshold: 50, unit: '%', xLabel: 'weeks', caption: '× 0.92 each week.' },
  'g1012-ramp-angle': { kind: 'triangle', rise: 3, run: 20, unit: 'm', angle: '?', caption: 'tan θ = rise ÷ run.' },
  'g1012-storm-sensors': { kind: 'tree', probs: [0.9, 0.9], event: 'detects', caption: 'At least one = 1 − P(both miss).' }
};

export const diagramFor = (id) => DIAGRAMS[id] || null;
