import { measure } from './conditions.js';
import { analyseLayout, partAllowance, partById, placePart } from '../../../../src/features/universe/playground/buildBay.js';

export function validateLayout(state, items, planetId = 'thalassa') {
  if (!Array.isArray(items) || items.length > 80) return null;
  const allowance = partAllowance(state, planetId);
  let layout = [];
  for (const item of items) {
    if (!item || Object.keys(item).sort().join() !== 'partId,rot,x,z' ||
        !Number.isInteger(item.rot) || item.rot < 0 || item.rot > 3) return null;
    const placed = placePart(layout, allowance, item.partId, item.x, item.z, item.rot);
    if (!placed.ok) return null;
    layout = placed.items;
  }
  return layout;
}

// Thalassa's G/K star has the Build Bay daylight multiplier of one.
// Only modules with a path to the pad participate in the operating grid.
export function simulate(items, planetId = 'thalassa') {
  const detached = new Set(analyseLayout(items).disconnected);
  const connected = items.filter(i => !detached.has(i));
  const solarFactor = ['zephyria', 'obsidian-reach'].includes(planetId) ? 1.2 : 1;
  const grid = analyseLayout(connected, { solarFactor });
  const { produced, used, balance, food, crew, storage } = grid;
  const condition = measure(planetId, connected, grid);
  const online = balance >= 0;
  return {
    ...(condition ? { condition } : {}), rules: 1, produced, used, balance, storage, beds: online ? crew : 0, mealsFor: online ? food : 0,
    modules: items.map(item => ({
      ...item, name: partById(item.partId).name, power: partById(item.partId).power,
      status: detached.has(item) ? 'detached' : !online && partById(item.partId).power < 0 ? 'paused' : 'online'
    }))
  };
}
