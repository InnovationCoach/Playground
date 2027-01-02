import { PAD_CELL as pad } from '../../../../src/features/universe/playground/buildBay.js';
import { PLANET_PROFILES } from '../../../../src/features/universe/playground/playgroundModel.js';

const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const radius = a => distance(a, pad);
const near = (a, list) => list.some(b => distance(a, b) === 1);
const max = values => Math.max(0, ...values);

// Fictional design constraints. Geometry describes the connected footprint,
// even while consumers are paused. Commissioning also requires a working grid.
export function measure(planetId, connected, grid) {
  if (planetId === 'thalassa') return null;
  const parts = id => connected.filter(p => p.partId === id);
  const anchors = parts('seismic-anchor');
  const batteries = parts('battery-bank');
  const wind = parts('wind-sensor');
  const gauges = parts('rain-gauge');
  const labs = parts('field-lab');
  const pods = parts('crew-pod');
  const paths = parts('corridor');
  const solar = parts('solar-float-array');
  const span = (left, right) => max(left.flatMap(a => right.map(b => distance(a, b))));
  const count = (items, neighbours) => items.filter(a => near(a, neighbours)).length;
  function metric(label, unit, target, reading, rule) {
    return { label, unit, target, reading, rule, trait: PLANET_PROFILES[planetId].trait };
  }
  switch (planetId) {
    case 'ignis':
      return metric('Rift monitoring', 'anchors', 2, count(anchors, labs),
        'Place two Seismic Beacon Anchors beside the Field Lab to monitor magma shifts.');
    case 'boreas':
      return metric('Brine freeze reserve', 'hours', 8, grid.used ? Math.floor(grid.storage / grid.used) : 0,
        'Divide stored energy (kWh) by power demand (kW) and round down to whole hours. Battery Banks increase storage without changing demand.');
    case 'pelagos':
      return metric('Lagoon sampling', 'steps', 3, max(gauges.map(radius)),
        'Extend a Rain Gauge out to the reef. Count horizontal and vertical steps from the pad.');
    case 'cinder':
      return metric('Wind front', 'columns', 4, max(wind.flatMap(a => wind.map(b => Math.abs(a.x - b.x)))),
        'Spread two Wind Sensors east to west across the wind front. Measure the column difference.');
    case 'aurelia':
      return metric('UV shelters', 'pods', 2, count(pods, solar),
        'Use the solar canopy as shade. Place two Crew Pods beside Solar Arrays.');
    case 'glaciera':
      return metric('Geyser baseline', 'steps', 4, span(gauges, anchors),
        'Separate a Rain Gauge and a Seismic Beacon Anchor by four horizontal or vertical steps in total.');
    case 'pyros':
      return metric('Tidal bracing', 'supports', 2, anchors.filter(a => radius(a) === 1).length,
        'Brace the landing pad against tidal flex with Seismic Beacon Anchors touching its sides.');
    case 'umbrion':
      return metric('Twilight lab reserve', 'banks', 2, count(batteries, labs),
        'Keep vent research running through twilight with Battery Banks beside the Field Lab.');
    case 'veridia':
      return metric('Spore observations', 'instruments', 2, count(labs, wind) + count(gauges, labs),
        'Pair wind and rainfall observations. Put a Wind Sensor and Rain Gauge beside the Field Lab.');
    case 'nyxara':
      return metric('Ice survey', 'axes', 2, Number(anchors.some(a => a.x === pad.x)) + Number(anchors.some(a => a.z === pad.z)),
        'Track ice drift along both axes. Put one Seismic Beacon Anchor in the pad row and another in its column.');
    case 'koralis':
      return metric('Reef crossings', 'branches', 3, paths.filter(a => radius(a) === 1).length,
        'Protect coral by routing Corridors directly from three different sides of the pad.');
    case 'frostholm':
      return metric('Warm shelters', 'beds', 4, count(pods, anchors) * 2,
        'Each Crew Pod beside a Seismic Beacon Anchor at a heat source shelters two people.');
    case 'zephyria':
      return metric('Jetstream transect', 'zones', 2,
        Number(wind.some(a => a.z <= pad.z - 2)) + Number(wind.some(a => a.z >= pad.z + 2)),
        'Sample both jetstreams. Set one Wind Sensor at least two rows north of the pad and one at least two rows south.');
    case 'obsidian-reach':
      return metric('Plasma buffer', 'steps', 5, span(batteries, batteries),
        'Separate two Battery Banks across the fissure. Add row and column differences.');
    case 'tempestra':
      return metric('Storm stations', 'stations', 2, count(wind, batteries),
        'Give two Wind Sensors local backup by placing each beside a Battery Bank.');
    case 'vulcara':
      return metric('Lava evacuation', 'exits', 3, max(pods.map(p => count(paths, [p]))),
        'Build three Corridor exits touching different sides of the same Crew Pod.');
    default: throw new Error('Unknown living planet');
  }
}
