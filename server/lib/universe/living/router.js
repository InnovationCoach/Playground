// Mount only after the Universe transport and membership guards.
import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { completeMissionWithEvidence } from '../livingProgression.js';
import { roleForGalaxy } from '../../../../src/features/universe/playground/journey.js';
import { CREW_ROLES } from '../../../../src/features/universe/playground/crewMissions.js';
import { saveLayout } from '../../../../src/features/universe/playground/buildBay.js';
import { simulate, validateLayout } from './simulation.js';
import { investigation, propose } from './intelligence.js';

function reject(status, message) {
  throw Object.assign(new Error(message), { livingStatus: status });
}

function checkAccess(caller) {
  if (!caller?.uid || !caller.orgId || !['student', 'learner'].includes(caller.role)) reject(403, 'Learner access required.');
}

export function livingRouter({ getDb = getFirestore, generateText, timeout } = {}) {
  const router = Router();
  function route(method, path, action) {
    router[method](path, async (req, res) => {
      res.set('Cache-Control', 'no-store');
      try {
        const caller = req.universeCaller;
        checkAccess(caller);
        const db = getDb();
        const org = db.collection('orgs').doc(caller.orgId);
        const pg = org.collection('universePlayground').doc(caller.uid);
        const world = pg.collection('living').doc('thalassa');
        const assignment = org.collection('universeWorlds').doc('thalassa');
        const missions = org.collection('universeMissions');
        const transact = fn => db.runTransaction(async tx => {
          const [a, p, w] = await tx.getAll(assignment, pg, world);
          const state = p.data();
          const stewards = a.data()?.stewardUids;
          if (!Array.isArray(stewards) || !stewards.includes(caller.uid) || state?.claimedPlanetId !== 'thalassa')
            reject(403, 'Thalassa assignment required.');
          const current = w.data() || { version: 0, history: [], mission: null };
          const role = roleForGalaxy(state, 'lyra-spiral');
          return fn({ tx, state, current, role });
        });
        const body = req.body || {};
        const result = await action({ transact, body, pg, world, missions, caller,
          model: req.app.locals.geminiConfig?.model || 'configured-gemini' });
        res.json(result);
      } catch (err) {
        res.status(err.livingStatus || 503).json({ error: err.livingStatus ? err.message : 'Base sync unavailable. Retry.' });
      }
    });
  }

  // An existing offline investigation can be personalised once when Gemini
  // becomes available, only while its original grid and role still match.
  function canPersonalise(current, role) {
    return Boolean(generateText && current.mission?.source === 'reviewed' &&
      current.mission.status !== 'completed' && !current.generationAttempted &&
      current.discovery?.version === current.version && current.mission.role === role &&
      CREW_ROLES.some(r => r.id === role) && current.grid?.balance < 0);
  }

  function missionContext(state, snapshot, model) {
    const { grid, role, version, mission } = snapshot;
    return {
      role, model, version, eventId: mission.id, produced: grid.produced, used: grid.used,
      modules: grid.modules.filter(m => m.status !== 'detached').map(m => m.name),
      completed: state.completedMissionIds?.length || 0,
      recent: snapshot.history.slice(0, 3).map(e => e.type)
    };
  }

  async function personalise({ snapshot, context, transact, world, ref }) {

    const choice = await propose(context, generateText, timeout);
    if (!choice) return snapshot;
    return transact(({ tx, current, role }) => {
      if (role !== context.role || current.version !== context.version || current.mission?.id !== ref.id) return current;
      const mission = { id: ref.id, ...investigation(context, choice) };
      const next = { ...current, mission, version: current.version + 1 };
      tx.update(ref, mission);
      tx.set(world, next);
      return next;
    });
  }

  route('get', '/', ({ transact }) => transact(({ current, role }) =>
    canPersonalise(current, role) ? { ...current, canPersonalise: true } : current));

  route('post', '/personalise', async ({ transact, body, world, missions, model }) => {
    const { snapshot, context } = await transact(({ tx, state, current, role }) => {
      if (!canPersonalise(current, role) || current.version !== body.version || current.mission.id !== body.missionId)
        reject(409, 'Refresh your current investigation.');
      const next = { ...current, version: current.version + 1, generationAttempted: true };
      tx.set(world, next);
      return { snapshot: next, context: missionContext(state, next, model) };
    });
    return personalise({ snapshot, context, transact, world, ref: missions.doc(snapshot.mission.id) });
  });

  route('post', '/build', async ({ transact, body, world, pg, caller, missions, model }) => {
    const ref = missions.doc();
    const { snapshot, context } = await transact(({ tx, state, current, role }) => {
      const items = validateLayout(state, body.items);
      if (!items) reject(400, 'Check plot positions and unlocked parts.');
      if (JSON.stringify(items) === JSON.stringify(current.items) && current.role === role) return { snapshot: current };
      if (body.version !== current.version) reject(409, 'Base changed on another device. Reopen Build Bay.');
      if (!CREW_ROLES.some(r => r.id === role)) reject(400, 'Choose your crew role first.');
      const grid = simulate(items);
      const version = current.version + 1;
      const at = new Date().toISOString();
      const before = current.grid?.balance ?? 0;
      const type = grid.balance < 0 && before >= 0 ? 'shortfall' :
        before < 0 && grid.balance >= 0 ? 'balanced' : 'layout';
      const event = { type, version, before, after: grid.balance, at, rules: grid.rules,
        supply: grid.produced, demand: grid.used, trigger: 'build', parts: items.map(i => i.partId) };
      const next = { ...current, version, at, items, grid, role, history: [event, ...current.history].slice(0, 20) };
      // One investigation and at most one inference per learner on this planet.
      let context = null;
      if (!current.mission && type === 'shortfall') {
        next.generationAttempted = Boolean(generateText);
        context = missionContext(state, { ...next, mission: { id: ref.id } }, model);
        next.mission = { id: ref.id, ...investigation(context) };
        next.discovery = { id: 'grid_limit', classification: 'simulation', at, eventId: ref.id, version };
        tx.create(ref, { ...next.mission, uid: caller.uid, orgId: caller.orgId, createdAt: at });
      }
      const saved = saveLayout(state, 'thalassa', items);
      tx.update(pg, { 'buildLayouts.thalassa': saved.buildLayouts.thalassa, buildSeenParts: saved.buildSeenParts, updatedAt: at });
      tx.set(world, next);
      return { snapshot: next, context };
    });
    if (!context || !generateText) return snapshot;
    return personalise({ snapshot, context, transact, world, ref });
  });

  route('post', '/evidence', ({ transact, body, pg, world, missions }) => transact(({ tx, current, state }) => {
    const { mission, grid } = current;
    if (!mission || mission.id !== body.missionId) reject(404, 'Investigation unavailable.');
    if (mission.status === 'completed') return current;
    if (current.version !== body.version) reject(409, 'Check the latest readings.');
    if (grid.balance < 0 || !grid.used || grid.modules.some(m => m.status !== 'online'))
      reject(400, 'Connect the base and power at least one consumer.');
    const { explanation, reflection, gap } = body;
    if (gap !== mission.gap || ![explanation, reflection].every(t => typeof t === 'string' && t.length <= 600))
      reject(400, 'Check the original gap and both notes.');
    const evidence = { explanation, reflection, gap };
    const result = completeMissionWithEvidence({ playgroundState: state, mission, evidence });
    if (!result.ok) reject(400, result.message);
    const at = result.historyEntry.at;
    const next = { ...current, at, version: current.version + 1, mission: { ...mission, status: 'completed' } };
    next.history = [{ type: 'completed', version: next.version, at, missionId: mission.id,
      after: grid.balance, trigger: 'evidence' }, ...current.history].slice(0, 20);
    tx.update(pg, { ...result.state, updatedAt: at });
    tx.update(missions.doc(mission.id), { status: 'completed', completedAt: at, evidence });
    tx.set(world, next);
    return next;
  }));
  return router;
}
