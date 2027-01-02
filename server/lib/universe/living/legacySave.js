import { FEATURE_CATALOG, PLANET_PROFILES } from '../../../../src/features/universe/playground/playgroundModel.js';

// Protect the projection used by older playground readers. A PUT may buy
// blueprints, but it can't replace a commissioned layout or erase an award.
export async function saveAssignedState(db, ref, previous, merged, maxCredits, uid, clientCompletions) {
  return db.runTransaction(async tx => {
    const latest = await tx.get(ref);
    const worlds = await tx.get(ref.collection('living'));
    const assignments = await tx.get(ref.parent.parent.collection('universeWorlds').where('stewardUids', 'array-contains', uid));
    if (previous.exists !== latest.exists || (latest.exists && !latest.updateTime.isEqual(previous.updateTime))) return false;
    // A partial client save must not drop older, not-yet-commissioned bases.
    merged.buildLayouts = { ...latest.data()?.buildLayouts, ...merged.buildLayouts };
    let cost = 0;
    for (const { id } of assignments.docs) {
      if (!Object.hasOwn(PLANET_PROFILES, id)) continue;
      const old = latest.data()?.planets?.[id];
      const planet = merged.planets[id];
      if (!planet && !old) continue;
      if (!planet) return false;
      const owned = new Set(old?.features || []);

      for (const id of planet.features) {
        if (owned.has(id)) continue;
        const feature = FEATURE_CATALOG.find(f => f.id === id);
        if (!feature) return false;
        cost += feature.cost;
        owned.add(id);
      }
      if (cost > maxCredits) return false;
      planet.features = [...owned];
    }
    merged.credits = Math.min(merged.credits, maxCredits - cost);
    for (const world of worlds.docs) {
      const snapshot = world.data();
      if (snapshot) {
        merged.buildLayouts[world.id] = { items: snapshot.items, savedAt: snapshot.at };
        if (snapshot.mission?.status === 'completed' &&
            (!Array.isArray(clientCompletions) || !clientCompletions.includes(snapshot.mission.id))) return false;
      }
    }
    tx.set(ref, merged);
    return true;
  });
}
