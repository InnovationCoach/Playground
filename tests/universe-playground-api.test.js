import { describe, expect, it } from 'vitest';
import express from 'express';
import { EventEmitter } from 'node:events';
import { createUniversePlaygroundRouter, defaultMinWeekGapHours } from '../server/routes/universePlayground.js';
import { initialPlaygroundState, runWeeklyUniverseEvent } from '../src/features/universe/playground/playgroundModel.js';

function makeHazardPlanet(planetId, week) {
  return {
    planetId,
    habitability: 40,
    biodiversity: 20,
    shielding: 20,
    research: 20,
    atmosphere: 'thin',
    discoveredSpecies: [],
    cultivatedSpecies: [],
    features: [],
    activeHazard: {
      id: `solar-flare-w${week}-${planetId}`,
      title: 'Solar Flare',
      desc: 'Test hazard',
      targetStat: 'habitability',
      penalty: 10,
      mitigationFeature: 'magnetic-shield',
      week
    }
  };
}

function makeMemoryDb() {
  const store = new Map();
  return {
    store,
    collection(col) {
      return {
        doc(orgId) {
          return {
            collection(sub) {
              return {
                doc(uid) {
                  const key = `${col}/${orgId}/${sub}/${uid}`;
                  return {
                    async get() {
                      return store.has(key)
                        ? { exists: true, data: () => store.get(key) }
                        : { exists: false, data: () => undefined };
                    },
                    async set(val) {
                      store.set(key, JSON.parse(JSON.stringify(val)));
                    }
                  };
                }
              };
            }
          };
        }
      };
    }
  };
}

function invokeRouter(app, method, url, body = null) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = { 'content-type': 'application/json' };
    req.body = body || {};
    req.ip = '127.0.0.1';

    const res = new EventEmitter();
    res.statusCode = 200;
    res._headers = {};
    res.setHeader = (k, v) => { res._headers[k.toLowerCase()] = v; };
    res.getHeader = (k) => res._headers[k.toLowerCase()];
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (payload) => {
      resolve({ status: res.statusCode, json: payload });
      return res;
    };
    res.send = (payload) => {
      resolve({ status: res.statusCode, json: typeof payload === 'string' ? JSON.parse(payload) : payload });
      return res;
    };

    app.handle(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: 404, json: {} });
    });
  });
}

describe('Universe Playground Server API (Phase 5)', () => {
  it('fails closed with 401 when caller is missing', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const res = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(res.status).toBe(401);
  });

  it('initializes, saves, and runs weekly events scoped to orgId and uid', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-1', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const initRes = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(initRes.status).toBe(200);
    expect(initRes.json.source).toBe('initialized');
    expect(initRes.json.state.credits).toBe(100);

    // Reject invalid payload
    const badRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...initialPlaygroundState('thalassa'), credits: -50 }
    });
    expect(badRes.status).toBe(400);

    // Save valid updated state with earned goal
    const updated = {
      ...initRes.json.state,
      credits: 160,
      claimedPlanetId: 'nyxara',
      completedGoals: [{ goalId: 'goal-stem-lab', at: new Date().toISOString(), credits: 60 }]
    };
    const putRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', { state: updated });
    expect(putRes.status).toBe(200);
    expect(putRes.json.state.credits).toBe(160);

    // Subsequent GET loads from firestore
    const getRes = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(getRes.status).toBe(200);
    expect(getRes.json.source).toBe('firestore');
    expect(getRes.json.state.claimedPlanetId).toBe('nyxara');

    // Trigger weekly 3-planet event on server
    const weekRes = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas', 'nyxara', 'aurelia']
    });
    expect(weekRes.status).toBe(200);
    expect(weekRes.json.state.week).toBe(2);
    expect(weekRes.json.state.weeklyBulletin).toHaveLength(3);
  });

  it('B1: sanitizes and persists savedShips blueprints, dropping invalid entries', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-ships', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const validShip = {
      id: 'ship-v1-test',
      version: 1,
      name: 'Ares Explorer',
      purpose: 'Deep planetary survey and sample return',
      passengers: 4,
      parts: {
        hull: 'titanium-hull',
        propulsion: 'plasma-drive',
        power: 'fusion-microcell',
        shield: 'radiation-canopy'
      },
      simulation: {
        passed: true,
        metrics: { totalMassKg: 4200, thrustToWeightRatio: 1.25 },
        diagnostics: []
      },
      reflection: 'Refined thruster balance to optimize delta-v.',
      savedAt: new Date().toISOString()
    };

    const invalidShip = {
      id: 'ship-invalid-bad-parts',
      version: 1,
      name: 'Bad Craft',
      parts: { hull: 'unknown-hull' }
    };

    const baseState = initialPlaygroundState('thalassa');
    const putRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...baseState,
        savedShips: [validShip, invalidShip]
      }
    });

    expect(putRes.status).toBe(200);
    expect(putRes.json.state.savedShips).toHaveLength(1);
    expect(putRes.json.state.savedShips[0].name).toBe('Ares Explorer');

    // GET loads preserved savedShips
    const getRes = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(getRes.status).toBe(200);
    expect(getRes.json.state.savedShips).toHaveLength(1);
    expect(getRes.json.state.savedShips[0].id).toBe('ship-v1-test');
  });

  it('B2: rejects duplicate completedGoals with 400 and caps forged credits', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-credits', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const baseState = initialPlaygroundState('thalassa');

    // Reject duplicate completedGoals
    const dupRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...baseState,
        completedGoals: [
          { goalId: 'goal-stem-lab', at: new Date().toISOString() },
          { goalId: 'goal-stem-lab', at: new Date().toISOString() }
        ]
      }
    });
    expect(dupRes.status).toBe(400);

    // Caps forged credits: client sends 500,000 without newly earned goals
    const forgeRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...baseState,
        credits: 500000
      }
    });
    expect(forgeRes.status).toBe(200);
    // Base starter credits is 100; without new achievements credits are capped at 100
    expect(forgeRes.json.state.credits).toBe(100);
  });

  it('allows first crew wins by galaxy rank (+30 Lyra Spiral, +60 Helix Rift) and adds nothing on a repeat win', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-crew-wins', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // First crew win on Lyra Spiral (rank 1) keeps +30
    const lyraWin = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        credits: 130,
        crewMissions: {
          'crew-storm-shelter': { status: 'success', attempts: 1, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
        }
      }
    });
    expect(lyraWin.status).toBe(200);
    expect(lyraWin.json.state.credits).toBe(130);

    // Second win on the same mission adds nothing
    const repeatWin = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...lyraWin.json.state,
        credits: 160,
        crewMissions: {
          'crew-storm-shelter': {
            ...lyraWin.json.state.crewMissions['crew-storm-shelter'],
            attempts: 2,
            rolesWon: ['engineer', 'navigator'],
            lastRole: 'navigator'
          }
        }
      }
    });
    expect(repeatWin.status).toBe(200);
    expect(repeatWin.json.state.credits).toBe(130);

    // First crew win on Helix Rift (rank 4) keeps +60
    const helixWin = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...repeatWin.json.state,
        credits: 190,
        crewMissions: {
          ...repeatWin.json.state.crewMissions,
          'crew-storm-grid': { status: 'success', attempts: 1, rolesWon: ['scientist'], lastRole: 'scientist', wonAt: Date.now() }
        }
      }
    });
    expect(helixWin.status).toBe(200);
    expect(helixWin.json.state.credits).toBe(190);
  });

  it('allows +15 for built: true after a win, and +0 for built: true without a win', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-builds', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // built: true with status 'attempted' (no win) keeps nothing
    const noWinBuild = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        credits: 115,
        crewMissions: {
          'crew-storm-shelter': { status: 'attempted', attempts: 1, rolesWon: [], lastRole: 'engineer', built: true, builtAt: Date.now() }
        }
      }
    });
    expect(noWinBuild.status).toBe(200);
    expect(noWinBuild.json.state.credits).toBe(100);

    // Win first (+30), then mark built: true on a separate mission (+40 win, then +15 build)
    const won = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...noWinBuild.json.state,
        credits: 140,
        crewMissions: {
          ...noWinBuild.json.state.crewMissions,
          'crew-greenhouse-colony': { status: 'success', attempts: 1, rolesWon: ['designer'], lastRole: 'designer', wonAt: Date.now() }
        }
      }
    });
    expect(won.status).toBe(200);
    expect(won.json.state.credits).toBe(140);

    const built = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...won.json.state,
        credits: 155,
        crewMissions: {
          ...won.json.state.crewMissions,
          'crew-greenhouse-colony': {
            ...won.json.state.crewMissions['crew-greenhouse-colony'],
            built: true,
            builtAt: Date.now()
          }
        }
      }
    });
    expect(built.status).toBe(200);
    expect(built.json.state.credits).toBe(155);
  });

  it('allows +20 per newly solved valid Maths Lab challenge and ignores unknown or repeated ids', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-maths', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // Two valid new mathsSolved ids keep +40
    const twoSolved = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        credits: 140,
        mathsSolved: ['g45-cargo-crates', 'g45-rover-routes']
      }
    });
    expect(twoSolved.status).toBe(200);
    expect(twoSolved.json.state.credits).toBe(140);

    // Unknown id keeps nothing
    const unknownId = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...twoSolved.json.state,
        credits: 160,
        mathsSolved: ['g45-cargo-crates', 'g45-rover-routes', 'not-a-real-challenge']
      }
    });
    expect(unknownId.status).toBe(200);
    expect(unknownId.json.state.credits).toBe(140);

    // Repeated valid id keeps nothing
    const repeatedId = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...unknownId.json.state,
        credits: 160,
        mathsSolved: ['g45-cargo-crates', 'g45-rover-routes']
      }
    });
    expect(repeatedId.status).toBe(200);
    expect(repeatedId.json.state.credits).toBe(140);
  });

  it('clamps forged credit jumps and keeps exact combined sum of goal + crew win + build + maths solve', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-combined', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // Forged +500 jump with no matching state change is clamped back to 100
    const forged = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        credits: 600
      }
    });
    expect(forged.status).toBe(200);
    expect(forged.json.state.credits).toBe(100);

    // Combine goal (+60) + Lyra Spiral crew win (+30) + mission build (+15) + maths solve (+20) = +125 -> 225
    const combined = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...forged.json.state,
        credits: 225,
        completedGoals: [{ goalId: 'goal-stem-lab', at: new Date().toISOString(), credits: 60 }],
        crewMissions: {
          'crew-storm-shelter': {
            status: 'success',
            attempts: 1,
            rolesWon: ['engineer'],
            lastRole: 'engineer',
            wonAt: Date.now(),
            built: true,
            builtAt: Date.now()
          }
        },
        mathsSolved: ['g45-cargo-crates']
      }
    });
    expect(combined.status).toBe(200);
    expect(combined.json.state.credits).toBe(225);
  });

  it('pays each of the 6 reward toggles only once even when switched off and on again', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-toggles', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // 1. Crew win (+30 for Lyra Spiral)
    const win1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        credits: 130,
        crewMissions: {
          'crew-storm-shelter': { status: 'success', attempts: 1, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
        }
      }
    });
    expect(win1.status).toBe(200);
    expect(win1.json.state.credits).toBe(130);

    // Toggle status back to attempted
    const winOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...win1.json.state,
        crewMissions: {
          'crew-storm-shelter': { status: 'attempted', attempts: 1, rolesWon: [], lastRole: 'engineer' }
        }
      }
    });
    expect(winOff.status).toBe(200);
    expect(winOff.json.state.credits).toBe(130);

    // Toggle status back to success -> must pay +0
    const winReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...winOff.json.state,
        credits: 160,
        crewMissions: {
          'crew-storm-shelter': { status: 'success', attempts: 2, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
        }
      }
    });
    expect(winReplay.status).toBe(200);
    expect(winReplay.json.state.credits).toBe(130);

    // 2. Mission build (+15), then toggle built true -> false -> true -> must pay +0
    const build1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...winReplay.json.state,
        credits: 145,
        crewMissions: {
          'crew-storm-shelter': { ...winReplay.json.state.crewMissions['crew-storm-shelter'], built: true, builtAt: Date.now() }
        }
      }
    });
    expect(build1.status).toBe(200);
    expect(build1.json.state.credits).toBe(145);

    const buildOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...build1.json.state,
        crewMissions: {
          'crew-storm-shelter': { ...build1.json.state.crewMissions['crew-storm-shelter'], built: false }
        }
      }
    });
    expect(buildOff.status).toBe(200);

    const buildReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...buildOff.json.state,
        credits: 160,
        crewMissions: {
          'crew-storm-shelter': { ...buildOff.json.state.crewMissions['crew-storm-shelter'], built: true, builtAt: Date.now() }
        }
      }
    });
    expect(buildReplay.status).toBe(200);
    expect(buildReplay.json.state.credits).toBe(145);

    // 3. Maths Lab (+20), then remove & add back -> must pay +0
    const maths1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...buildReplay.json.state, credits: 165, mathsSolved: ['g45-cargo-crates'] }
    });
    expect(maths1.status).toBe(200);
    expect(maths1.json.state.credits).toBe(165);

    const mathsOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...maths1.json.state, mathsSolved: [] }
    });
    expect(mathsOff.status).toBe(200);

    const mathsReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...mathsOff.json.state, credits: 185, mathsSolved: ['g45-cargo-crates'] }
    });
    expect(mathsReplay.status).toBe(200);
    expect(mathsReplay.json.state.credits).toBe(165);

    // 4. Goals (+60 for goal-stem-lab), then remove & add back -> must pay +0
    const goal1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...mathsReplay.json.state,
        credits: 225,
        completedGoals: [{ goalId: 'goal-stem-lab', at: new Date().toISOString(), credits: 60 }]
      }
    });
    expect(goal1.status).toBe(200);
    expect(goal1.json.state.credits).toBe(225);

    const goalOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...goal1.json.state, completedGoals: [] }
    });
    expect(goalOff.status).toBe(200);

    const goalReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...goalOff.json.state,
        credits: 285,
        completedGoals: [{ goalId: 'goal-stem-lab', at: new Date().toISOString(), credits: 60 }]
      }
    });
    expect(goalReplay.status).toBe(200);
    expect(goalReplay.json.state.credits).toBe(225);

    // 5. SPARK goals (+50), then remove & add back -> must pay +0
    const spark1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...goalReplay.json.state, credits: 275, syncedSparkGoalIds: ['spark-goal-1'] }
    });
    expect(spark1.status).toBe(200);
    expect(spark1.json.state.credits).toBe(275);

    const sparkOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...spark1.json.state, syncedSparkGoalIds: [] }
    });
    expect(sparkOff.status).toBe(200);

    const sparkReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...sparkOff.json.state, credits: 325, syncedSparkGoalIds: ['spark-goal-1'] }
    });
    expect(sparkReplay.status).toBe(200);
    expect(sparkReplay.json.state.credits).toBe(275);

    // 6. Aid (+10 in week 1 for a real stored hazard), then remove & add back in same week -> must pay +0
    const aidHazardSetup = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...sparkReplay.json.state,
        planets: {
          ...sparkReplay.json.state.planets,
          ignis: makeHazardPlanet('ignis', 1)
        }
      }
    });
    expect(aidHazardSetup.status).toBe(200);

    const aid1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidHazardSetup.json.state, credits: 285, aidedThisWeek: ['ignis'] }
    });
    expect(aid1.status).toBe(200);
    expect(aid1.json.state.credits).toBe(285);

    const aidOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aid1.json.state, aidedThisWeek: [] }
    });
    expect(aidOff.status).toBe(200);

    const aidReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidOff.json.state, credits: 295, aidedThisWeek: ['ignis'] }
    });
    expect(aidReplay.status).toBe(200);
    expect(aidReplay.json.state.credits).toBe(285);
  });

  it('stale second device saving older state A after newer state B cannot re-earn credits when B saves again', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-stale-device', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const stateA = initialPlaygroundState('thalassa'); // credits: 100, no win
    const stateB = {
      ...stateA,
      credits: 130,
      crewMissions: {
        'crew-storm-shelter': { status: 'success', attempts: 1, rolesWon: ['engineer'], lastRole: 'engineer', wonAt: Date.now() }
      }
    };

    // Device 1 saves state B (paid +30 -> 130)
    const saveB1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', { state: stateB });
    expect(saveB1.status).toBe(200);
    expect(saveB1.json.state.credits).toBe(130);

    // Stale Device 2 saves older state A (lower value wins -> 100, ledger keeps crew-storm-shelter)
    const saveA = await invokeRouter(app, 'PUT', '/api/universe/playground/state', { state: stateA });
    expect(saveA.status).toBe(200);
    expect(saveA.json.state.credits).toBe(100);

    // Device 1 saves state B again -> crew-storm-shelter is already in ledger, so credits stay capped at 100 (no double pay)
    const saveB2 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', { state: stateB });
    expect(saveB2.status).toBe(200);
    expect(saveB2.json.state.credits).toBe(100);
  });

  it('seeds creditLedger on first PUT for existing legacy docs without paying already-earned items, while still paying genuinely new solves', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-legacy', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const legacyDoc = {
      ...initialPlaygroundState('thalassa'),
      credits: 240,
      week: 2,
      completedGoals: [{ goalId: 'goal-stem-lab', at: new Date().toISOString(), credits: 60 }],
      syncedSparkGoalIds: ['spark-legacy-1'],
      aidedThisWeek: ['ignis'],
      crewMissions: {
        'crew-storm-shelter': {
          status: 'success',
          attempts: 1,
          rolesWon: ['engineer'],
          lastRole: 'engineer',
          wonAt: Date.now(),
          built: true,
          builtAt: Date.now()
        }
      },
      mathsSolved: ['g45-cargo-crates']
    };
    // Pre-seed directly in storage with NO creditLedger field
    db.store.set('orgs/org-spark/universePlayground/learner-legacy', legacyDoc);

    // First PUT with no new solves and inflated credits: seeds ledger, pays +0, keeps existing 240 credits
    const firstPutNoNew = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...legacyDoc, credits: 350 }
    });
    expect(firstPutNoNew.status).toBe(200);
    expect(firstPutNoNew.json.state.credits).toBe(240);

    // Toggling a seeded legacy win off/on now pays +0
    await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...firstPutNoNew.json.state,
        crewMissions: {
          'crew-storm-shelter': { status: 'attempted', attempts: 1, rolesWon: [], lastRole: 'engineer', built: false }
        }
      }
    });
    const replayLegacyWin = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...firstPutNoNew.json.state,
        credits: 285
      }
    });
    expect(replayLegacyWin.status).toBe(200);
    expect(replayLegacyWin.json.state.credits).toBe(240);

    // Separate legacy doc: first PUT includes one genuinely new maths solve (+20) alongside existing items
    const app2 = express();
    app2.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-legacy-2', orgId: 'org-spark', role: 'student' };
      next();
    });
    app2.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));
    db.store.set('orgs/org-spark/universePlayground/learner-legacy-2', legacyDoc);

    const firstPutWithNew = await invokeRouter(app2, 'PUT', '/api/universe/playground/state', {
      state: {
        ...legacyDoc,
        credits: 260,
        mathsSolved: ['g45-cargo-crates', 'g45-rover-routes']
      }
    });
    expect(firstPutWithNew.status).toBe(200);
    expect(firstPutWithNew.json.state.credits).toBe(260);
  });

  it('ignores client-sent creditLedger so clients cannot pre-fill or clear the ledger', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-tamper', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // Attempt to pre-fill creditLedger from client on initial PUT
    const prefillRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        creditLedger: {
          goals: ['goal-stem-lab'],
          spark: ['spark-1'],
          aid: ['1:ignis'],
          crewWins: ['crew-storm-shelter'],
          builds: ['crew-storm-shelter'],
          maths: ['g45-cargo-crates']
        }
      }
    });
    expect(prefillRes.status).toBe(200);
    const storedAfterPrefill = db.store.get('orgs/org-spark/universePlayground/learner-tamper');
    expect(storedAfterPrefill.creditLedger).toEqual({
      goals: [],
      spark: [],
      aid: [],
      crewWins: [],
      builds: [],
      maths: []
    });

    // Legitimately solve g45-cargo-crates -> still earns +20 because pre-fill was ignored
    const earnRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...prefillRes.json.state,
        credits: 120,
        mathsSolved: ['g45-cargo-crates']
      }
    });
    expect(earnRes.status).toBe(200);
    expect(earnRes.json.state.credits).toBe(120);

    // Attempt to clear creditLedger from client while removing g45-cargo-crates
    const clearRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...earnRes.json.state,
        mathsSolved: [],
        creditLedger: { goals: [], spark: [], aid: [], crewWins: [], builds: [], maths: [] }
      }
    });
    expect(clearRes.status).toBe(200);
    expect(db.store.get('orgs/org-spark/universePlayground/learner-tamper').creditLedger.maths).toEqual(['g45-cargo-crates']);

    // Re-adding g45-cargo-crates with forged empty creditLedger still pays +0
    const replayRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...clearRes.json.state,
        credits: 140,
        mathsSolved: ['g45-cargo-crates'],
        creditLedger: { goals: [], spark: [], aid: [], crewWins: [], builds: [], maths: [] }
      }
    });
    expect(replayRes.status).toBe(200);
    expect(replayRes.json.state.credits).toBe(120);
  });

  it('pays aid again next week for the same target, blocks same-week replay (including across POST /aid), and caps ledger lists at 200', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-aid-weeks', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');

    // Week 1 hazard setup on ignis, then aid -> +10 (110)
    const week1Setup = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...base,
        week: 1,
        planets: { ...base.planets, ignis: makeHazardPlanet('ignis', 1) }
      }
    });
    expect(week1Setup.status).toBe(200);

    const week1Aid = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...week1Setup.json.state, week: 1, credits: 110, aidedThisWeek: ['ignis'] }
    });
    expect(week1Aid.status).toBe(200);
    expect(week1Aid.json.state.credits).toBe(110);

    // Remove and re-add in week 1 -> +0 (stays 110)
    const week1Clear = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...week1Aid.json.state, week: 1, aidedThisWeek: [] }
    });
    expect(week1Clear.status).toBe(200);

    const week1Replay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...week1Clear.json.state, week: 1, credits: 120, aidedThisWeek: ['ignis'] }
    });
    expect(week1Replay.status).toBe(200);
    expect(week1Replay.json.state.credits).toBe(110);

    // Advance to week 2 via POST /weekly-event (creates hazards on thalassa, ignis, boreas) and aid 'ignis' again -> +10 (120)
    const weekRes = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(weekRes.status).toBe(200);
    expect(weekRes.json.state.week).toBe(2);

    const week2Aid = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...weekRes.json.state, credits: 120, aidedThisWeek: ['ignis'] }
    });
    expect(week2Aid.status).toBe(200);
    expect(week2Aid.json.state.credits).toBe(120);

    // Cross-endpoint check: aid via POST /aid on a hazarded planet in week 3, clear aidedThisWeek via PUT, re-add in week 3 -> +0
    const week3Setup = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...week2Aid.json.state,
        week: 3,
        aidedThisWeek: [],
        planets: {
          ...week2Aid.json.state.planets,
          boreas: makeHazardPlanet('boreas', 3)
        }
      }
    });
    expect(week3Setup.status).toBe(200);

    const postAidRes = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPlanetId: 'boreas'
    });
    expect(postAidRes.status).toBe(200);
    expect(postAidRes.json.creditDelta).toBe(10);
    expect(postAidRes.json.state.credits).toBe(130);

    // Clear aidedThisWeek and try to replay boreas in week 3 via PUT /state -> +0
    const clearWeek3 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...postAidRes.json.state, aidedThisWeek: [] }
    });
    expect(clearWeek3.status).toBe(200);

    const replayWeek3 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...clearWeek3.json.state, credits: 140, aidedThisWeek: ['boreas'] }
    });
    expect(replayWeek3.status).toBe(200);
    expect(replayWeek3.json.state.credits).toBe(130);

    // Ledger size cap: advance to week 4 with 5 hazard planets, pre-populate 199 aid entries, add 5 -> capped at 200, dropping oldest first
    const week4Setup = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...replayWeek3.json.state,
        week: 4,
        aidedThisWeek: [],
        planets: {
          ...replayWeek3.json.state.planets,
          p1: makeHazardPlanet('p1', 4),
          p2: makeHazardPlanet('p2', 4),
          p3: makeHazardPlanet('p3', 4),
          p4: makeHazardPlanet('p4', 4),
          p5: makeHazardPlanet('p5', 4)
        }
      }
    });
    expect(week4Setup.status).toBe(200);

    const docKey = 'orgs/org-spark/universePlayground/learner-aid-weeks';
    const currentStored = db.store.get(docKey);
    const seedAid = Array.from({ length: 199 }, (_, idx) => `${idx + 10}:planet-old`);
    db.store.set(docKey, {
      ...currentStored,
      creditLedger: {
        ...currentStored.creditLedger,
        aid: seedAid
      }
    });

    const capRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...week4Setup.json.state,
        week: 4,
        credits: 180,
        aidedThisWeek: ['p1', 'p2', 'p3', 'p4', 'p5']
      }
    });
    expect(capRes.status).toBe(200);
    expect(capRes.json.state.credits).toBe(180);
    const storedAfterCap = db.store.get(docKey);
    expect(storedAfterCap.creditLedger.aid).toHaveLength(200);
    expect(storedAfterCap.creditLedger.aid[0]).toBe('14:planet-old');
    expect(storedAfterCap.creditLedger.aid.slice(-5)).toEqual([
      '4:p1',
      '4:p2',
      '4:p3',
      '4:p4',
      '4:p5'
    ]);
  });

  it('blocks Claude reproduction: five PUTs with week 1->5 and same aid id pay +0 without hazard, or +10 once with a week-1 hazard only', async () => {
    // Part 1: No hazard on ignis at all -> 5 PUTs with week 1..5 pay +0
    const dbNoHazard = makeMemoryDb();
    const appNoHazard = express();
    appNoHazard.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-repro-no-hazard', orgId: 'org-spark', role: 'student' };
      next();
    });
    appNoHazard.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => dbNoHazard }));

    let cur = initialPlaygroundState('thalassa');
    for (let w = 1; w <= 5; w += 1) {
      const res = await invokeRouter(appNoHazard, 'PUT', '/api/universe/playground/state', {
        state: { ...cur, week: w, credits: cur.credits + 10, aidedThisWeek: ['ignis'] }
      });
      expect(res.status).toBe(200);
      cur = res.json.state;
    }
    expect(cur.credits).toBe(100);

    // Part 2: Hazard on ignis in week 1 only -> 5 PUTs with week 1..5 pay +10 once (110), not +50 (150)
    const dbWeek1Hazard = makeMemoryDb();
    const appWeek1Hazard = express();
    appWeek1Hazard.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-repro-w1-hazard', orgId: 'org-spark', role: 'student' };
      next();
    });
    appWeek1Hazard.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => dbWeek1Hazard }));

    const base = initialPlaygroundState('thalassa');
    const setup = await invokeRouter(appWeek1Hazard, 'PUT', '/api/universe/playground/state', {
      state: { ...base, week: 1, planets: { ...base.planets, ignis: makeHazardPlanet('ignis', 1) } }
    });
    expect(setup.status).toBe(200);

    let cur2 = setup.json.state;
    for (let w = 1; w <= 5; w += 1) {
      const res = await invokeRouter(appWeek1Hazard, 'PUT', '/api/universe/playground/state', {
        state: { ...cur2, week: w, credits: cur2.credits + 10, aidedThisWeek: ['ignis'] }
      });
      expect(res.status).toBe(200);
      cur2 = res.json.state;
    }
    expect(cur2.credits).toBe(110);
  });

  it('clamps week jumps of +5 to existing.week + 1 and keeps stored week when client sends a lower week', async () => {
    const db = makeMemoryDb();
    let clock = 1_700_000_000_000;
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-week-clamp', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db, now: () => clock }));

    const init = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(init.status).toBe(200);
    expect(init.json.state.week).toBe(1);

    // Jump week by +5 (1 -> 6) -> server clamps to existing.week + 1 (2) and records weekAdvancedAt
    const jumpRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...init.json.state, week: 6, claimedPlanetId: 'nyxara' }
    });
    expect(jumpRes.status).toBe(200);
    expect(jumpRes.json.state.week).toBe(2);
    expect(jumpRes.json.state.weekAdvancedAt).toBe(clock);
    expect(jumpRes.json.state.claimedPlanetId).toBe('nyxara');

    // Send a lower week (1 < 2) -> keeps stored week 2 without rejecting the save (other progress still persists)
    clock += 10_000;
    const lowerRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...jumpRes.json.state, week: 1, mathsBand: 'g4-5', weekAdvancedAt: 999 }
    });
    expect(lowerRes.status).toBe(200);
    expect(lowerRes.json.state.week).toBe(2);
    expect(lowerRes.json.state.mathsBand).toBe('g4-5');
    // Server-only weekAdvancedAt ignores client spoof and remains the original advance timestamp
    expect(lowerRes.json.state.weekAdvancedAt).toBe(1_700_000_000_000);
  });

  it('normal play: advancing one week with fresh hazards pays +10 for hazard planet, +0 for non-hazard planet, and +0 for own planet', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-normal-play', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const base = initialPlaygroundState('thalassa');
    // Simulate normal client handleWeeklyEvent across 3 planets (own thalassa + ignis + boreas; nyxara has no hazard)
    const afterWeekly = runWeeklyUniverseEvent(base, ['thalassa', 'ignis', 'boreas'], { seed: 42 });
    expect(afterWeekly.week).toBe(2);

    const putWeek2 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: afterWeekly
    });
    expect(putWeek2.status).toBe(200);
    expect(putWeek2.json.state.week).toBe(2);

    // Aid hazard planet ignis -> +10 (110)
    const aidHazard = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...putWeek2.json.state, credits: 110, aidedThisWeek: ['ignis'] }
    });
    expect(aidHazard.status).toBe(200);
    expect(aidHazard.json.state.credits).toBe(110);

    // Aid planet without a hazard (nyxara) -> +0 (stays 110)
    const aidNoHazard = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidHazard.json.state, credits: 120, aidedThisWeek: ['ignis', 'nyxara'] }
    });
    expect(aidNoHazard.status).toBe(200);
    expect(aidNoHazard.json.state.credits).toBe(110);

    // Aid learner's own planet (thalassa, even though it has a week-2 hazard) -> +0 (stays 110)
    const aidOwn = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidNoHazard.json.state, credits: 120, aidedThisWeek: ['ignis', 'thalassa'] }
    });
    expect(aidOwn.status).toBe(200);
    expect(aidOwn.json.state.credits).toBe(110);
  });

  it('pays 0 for classmate aid keys (peerId:planetId) on PUT /state, pays once via POST /aid, and adds nothing on a later PUT', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = {
        uid: 'learner-1',
        orgId: 'org-spark',
        role: 'student',
        displayName: 'Maya Chen',
        classIds: ['class-a'],
        classDocsById: new Map([['class-a', { learnerIds: ['learner-1', 'peer-2'] }]])
      };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    // Seed classmate peer-2's playground doc
    db.store.set('orgs/org-spark/universePlayground/peer-2', {
      ...initialPlaygroundState('ignis'),
      stewardLabel: 'Noah K.'
    });

    const base = initialPlaygroundState('thalassa');

    // Sending classmate aid key peer-2:ignis directly via PUT /state pays 0
    const forgedPeerPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...base, credits: 110, aidedThisWeek: ['peer-2:ignis'] }
    });
    expect(forgedPeerPut.status).toBe(200);
    expect(forgedPeerPut.json.state.credits).toBe(100);

    // Clear aidedThisWeek so legitimate POST /aid can run
    const cleared = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...forgedPeerPut.json.state, aidedThisWeek: [] }
    });
    expect(cleared.status).toBe(200);

    // Legitimate POST /aid pays +10 once (110)
    const peerAidRes = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPeerId: 'peer-2',
      targetPlanetId: 'ignis'
    });
    expect(peerAidRes.status).toBe(200);
    expect(peerAidRes.json.creditDelta).toBe(10);
    expect(peerAidRes.json.state.credits).toBe(110);

    // Subsequent PUT with peer-2:ignis adds 0
    const afterPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...peerAidRes.json.state, credits: 120, aidedThisWeek: ['peer-2:ignis'] }
    });
    expect(afterPut.status).toBe(200);
    expect(afterPut.json.state.credits).toBe(110);

    // Even clearing aidedThisWeek and calling POST /aid again in the same week pays 0
    await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...afterPut.json.state, aidedThisWeek: [] }
    });
    const replayPeerAid = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPeerId: 'peer-2',
      targetPlanetId: 'ignis'
    });
    expect(replayPeerAid.status).toBe(200);
    expect(replayPeerAid.json.creditDelta).toBe(0);
    expect(replayPeerAid.json.state.credits).toBe(110);
  });

  it('enforces UNIVERSE_MIN_WEEK_GAP_HOURS=20 on a second week advance and allows immediate advance when unset', async () => {
    const HOUR_MS = 60 * 60 * 1000;
    const origEnv = process.env.UNIVERSE_MIN_WEEK_GAP_HOURS;
    try {
      delete process.env.UNIVERSE_MIN_WEEK_GAP_HOURS;
      expect(defaultMinWeekGapHours()).toBe(0);
      process.env.UNIVERSE_MIN_WEEK_GAP_HOURS = '20';
      expect(defaultMinWeekGapHours()).toBe(20);
    } finally {
      if (origEnv === undefined) delete process.env.UNIVERSE_MIN_WEEK_GAP_HOURS;
      else process.env.UNIVERSE_MIN_WEEK_GAP_HOURS = origEnv;
    }

    // With 20-hour minimum gap
    const dbGapped = makeMemoryDb();
    let clock = 1_700_000_000_000;
    const appGapped = express();
    appGapped.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-gap', orgId: 'org-spark', role: 'student' };
      next();
    });
    appGapped.use(
      '/api/universe/playground',
      createUniversePlaygroundRouter({
        getDb: () => dbGapped,
        getMinWeekGapHours: () => 20,
        now: () => clock
      })
    );

    const base = initialPlaygroundState('thalassa');

    // First advance (1 -> 2) succeeds and records weekAdvancedAt
    const adv1 = await invokeRouter(appGapped, 'PUT', '/api/universe/playground/state', {
      state: { ...base, week: 2 }
    });
    expect(adv1.status).toBe(200);
    expect(adv1.json.state.week).toBe(2);
    expect(adv1.json.state.weekAdvancedAt).toBe(clock);

    // Second advance within 20 hours (19h later) keeps week 2 without losing other progress
    clock += 19 * HOUR_MS;
    const advTooSoon = await invokeRouter(appGapped, 'PUT', '/api/universe/playground/state', {
      state: { ...adv1.json.state, week: 3, mathsBand: 'g6-7' }
    });
    expect(advTooSoon.status).toBe(200);
    expect(advTooSoon.json.state.week).toBe(2);
    expect(advTooSoon.json.state.mathsBand).toBe('g6-7');

    // After 20 hours (+1h more = 20h total), advance to week 3 succeeds
    clock += 1 * HOUR_MS;
    const advAfterGap = await invokeRouter(appGapped, 'PUT', '/api/universe/playground/state', {
      state: { ...advTooSoon.json.state, week: 3 }
    });
    expect(advAfterGap.status).toBe(200);
    expect(advAfterGap.json.state.week).toBe(3);
    expect(advAfterGap.json.state.weekAdvancedAt).toBe(clock);

    // With setting unset (0), consecutive advances succeed immediately
    const dbUnset = makeMemoryDb();
    const appUnset = express();
    appUnset.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-nogap', orgId: 'org-spark', role: 'student' };
      next();
    });
    appUnset.use(
      '/api/universe/playground',
      createUniversePlaygroundRouter({
        getDb: () => dbUnset,
        getMinWeekGapHours: () => 0,
        now: () => clock
      })
    );
    const u1 = await invokeRouter(appUnset, 'PUT', '/api/universe/playground/state', { state: { ...base, week: 2 } });
    expect(u1.json.state.week).toBe(2);
    const u2 = await invokeRouter(appUnset, 'PUT', '/api/universe/playground/state', { state: { ...u1.json.state, week: 3 } });
    expect(u2.json.state.week).toBe(3);
  });
});



