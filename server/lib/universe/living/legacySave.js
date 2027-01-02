import { FEATURE_CATALOG } from '../../../../src/features/universe/playground/playgroundModel.js';

// Protect the projection used by older playground readers. A PUT may buy
// blueprints, but it can't replace a commissioned layout or erase an award.
export async function saveAssignedState(db, ref, previous, merged, maxCredits, uid, clientCompletions) {
  return db.runTransaction(async tx => {
    const [latest, assignment, world] = await tx.getAll(ref,
      ref.parent.parent.collection('universeWorlds').doc('thalassa'), ref.collection('living').doc('thalassa'));
    if (previous.exists !== latest.exists || (latest.exists && !latest.updateTime.isEqual(previous.updateTime))) return false;
    const stewards = assignment.data()?.stewardUids;
    if (Array.isArray(stewards) && stewards.includes(uid) && latest.data()?.claimedPlanetId === 'thalassa') {
      const stored = latest.data();
      const old = stored.planets?.thalassa;
      const planet = merged.planets.thalassa;
      if (!planet) return false;
      const owned = new Set(old?.features || []);
      let cost = 0;
      for (const id of planet.features) {
        if (owned.has(id)) continue;
        const feature = FEATURE_CATALOG.find(f => f.id === id);
        if (!feature) return false;
        cost += feature.cost;
        owned.add(id);
      }
      if (cost > maxCredits) return false;
      planet.features = [...owned];
      merged.credits = Math.min(merged.credits, maxCredits - cost);
      const snapshot = world.data();
      if (snapshot) {
        merged.buildLayouts.thalassa = { items: snapshot.items, savedAt: snapshot.at };
        if (snapshot.mission?.status === 'completed' &&
            (!Array.isArray(clientCompletions) || !clientCompletions.includes(snapshot.mission.id))) return false;
      }
    }
    tx.set(ref, merged);
    return true;
  });
}
