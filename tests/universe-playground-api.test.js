import { describe, expect, it } from 'vitest';
import express from 'express';
import { EventEmitter } from 'node:events';
import { createUniversePlaygroundRouter, defaultMinWeekGapHours, sanitizeJourney } from '../server/routes/universePlayground.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { GALAXY_COMPLETE_CREDITS, awardGalaxyBonuses, coreSteps } from '../src/features/universe/playground/journey.js';
import { missionMaths } from '../src/features/universe/playground/journeyMaths.js';
import { planetMissionsFor } from '../src/features/universe/playground/planetMissions.js';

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

    // 6. Aid (+10 via POST /weekly-event + POST /aid); PUT cannot clear aidedThisWeek or replay aid
    const weekEvent = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(weekEvent.status).toBe(200);

    const aid1 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPlanetId: 'ignis'
    });
    expect(aid1.status).toBe(200);
    expect(aid1.json.creditDelta).toBe(10);
    expect(aid1.json.state.credits).toBe(285);

    // PUT attempting to clear aidedThisWeek cannot remove server-owned aidedThisWeek
    const aidOff = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aid1.json.state, aidedThisWeek: [] }
    });
    expect(aidOff.status).toBe(200);
    expect(aidOff.json.state.aidedThisWeek).toContain('ignis');

    // Replaying via PUT pays +0, and replaying via POST /aid returns 409 already-aided
    const aidPutReplay = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidOff.json.state, credits: 295, aidedThisWeek: ['ignis'] }
    });
    expect(aidPutReplay.status).toBe(200);
    expect(aidPutReplay.json.state.credits).toBe(285);

    const aidPostReplay = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPlanetId: 'ignis'
    });
    expect(aidPostReplay.status).toBe(409);
    expect(aidPostReplay.json.error.details.reason).toBe('already-aided');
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
          maths: ['g45-cargo-crates'],
          galaxies: ['lyra-spiral']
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
      maths: [],
      galaxies: []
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

  it('pays aid again next week after POST /weekly-event, blocks same-week replay, and caps creditLedger.aid at 200', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-aid-weeks', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    // Trigger week 2 hazards on thalassa, ignis, boreas via server
    const week2 = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(week2.status).toBe(200);
    expect(week2.json.state.week).toBe(2);

    // Aid ignis in week 2 via POST /aid -> +10 (110)
    const aidW2 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(aidW2.status).toBe(200);
    expect(aidW2.json.creditDelta).toBe(10);
    expect(aidW2.json.state.credits).toBe(110);

    // PUT cannot clear aidedThisWeek, and repeating POST /aid returns 409 already-aided
    const putClear = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...aidW2.json.state, aidedThisWeek: [] }
    });
    expect(putClear.status).toBe(200);
    expect(putClear.json.state.aidedThisWeek).toContain('ignis');

    const replayW2 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(replayW2.status).toBe(409);
    expect(replayW2.json.error.details.reason).toBe('already-aided');

    // Advance to week 3 via POST /weekly-event (resets aidedThisWeek) and aid ignis again -> +10 (120)
    const week3 = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(week3.status).toBe(200);
    expect(week3.json.state.week).toBe(3);
    expect(week3.json.state.aidedThisWeek).toEqual([]);

    const aidW3 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(aidW3.status).toBe(200);
    expect(aidW3.json.creditDelta).toBe(10);
    expect(aidW3.json.state.credits).toBe(120);

    // Ledger size cap: pre-populate 199 aid entries, then aid boreas (week 3) and ignis+boreas (week 4) -> capped at 200 dropping oldest first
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

    const capAid1 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'boreas' });
    expect(capAid1.status).toBe(200);
    expect(capAid1.json.state.credits).toBe(130);

    await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    const capAid2 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    const capAid3 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'boreas' });
    expect(capAid2.status).toBe(200);
    expect(capAid3.status).toBe(200);
    expect(capAid3.json.state.credits).toBe(150);

    const storedAfterCap = db.store.get(docKey);
    expect(storedAfterCap.creditLedger.aid).toHaveLength(200);
    expect(storedAfterCap.creditLedger.aid[0]).toBe('12:planet-old');
    expect(storedAfterCap.creditLedger.aid.slice(-3)).toEqual(['3:boreas', '4:ignis', '4:boreas']);
  });

  it('blocks Claude reproduction: five rounds of planting hazards + bumping week + aiding via PUT pay 0 and leave week, hazards, and bulletin unchanged', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-repro-plant', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    const init = await invokeRouter(app, 'GET', '/api/universe/playground');
    let cur = init.json.state;
    expect(cur.week).toBe(1);
    expect(cur.credits).toBe(100);

    for (let round = 1; round <= 5; round += 1) {
      const targetWeek = round + 1;
      const plantedHazard = makeHazardPlanet('ignis', targetWeek);
      const plantRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
        state: {
          ...cur,
          week: targetWeek,
          planets: { ...cur.planets, ignis: plantedHazard },
          weeklyBulletin: [{ planetId: 'ignis', id: plantedHazard.activeHazard.id, week: targetWeek, name: 'Solar Flare' }]
        }
      });
      expect(plantRes.status).toBe(200);
      cur = plantRes.json.state;

      const aidRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
        state: {
          ...cur,
          week: targetWeek,
          credits: cur.credits + 10,
          aidedThisWeek: ['ignis']
        }
      });
      expect(aidRes.status).toBe(200);
      cur = aidRes.json.state;
    }

    expect(cur.credits).toBe(100);
    expect(cur.week).toBe(1);
    expect(cur.planets.ignis.activeHazard).toBeNull();
    expect(cur.weeklyBulletin).toEqual([]);
    expect(cur.aidedThisWeek).toEqual([]);
  });

  it('keeps week, hazards, and weeklyBulletin server-owned on PUT while allowing PUT to clear a stored hazard and preserving real hazard fields', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-server-owned', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    // Advance week on server so thalassa, ignis, boreas get real server-generated hazards
    const weekRes = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(weekRes.status).toBe(200);
    expect(weekRes.json.state.week).toBe(2);
    const originalIgnisHazard = weekRes.json.state.planets.ignis.activeHazard;
    const originalBulletin = weekRes.json.state.weeklyBulletin;
    expect(originalIgnisHazard.name).toBeTruthy();
    expect(originalIgnisHazard.summary).toBeTruthy();
    expect(originalIgnisHazard.type).toBeTruthy();
    expect(originalIgnisHazard.recommendedRole).toBeTruthy();

    // GET / preserves the full runWeeklyUniverseEvent hazard shape (name, summary, type, recommendedRole, damage, week)
    const getRes = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(getRes.status).toBe(200);
    expect(getRes.json.state.planets.ignis.activeHazard).toEqual(originalIgnisHazard);

    // PUT attempting to bump week (+1), add a hazard on nyxara, tamper ignis hazard week/damage, and replace weeklyBulletin
    const tamperRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...getRes.json.state,
        week: 3,
        mathsBand: 'g4-5',
        planets: {
          ...getRes.json.state.planets,
          nyxara: makeHazardPlanet('nyxara', 2),
          ignis: {
            ...getRes.json.state.planets.ignis,
            activeHazard: {
              ...originalIgnisHazard,
              week: 99,
              damage: 50,
              name: 'Forged Hazard'
            }
          }
        },
        weeklyBulletin: [{ planetId: 'nyxara', id: 'fake', week: 3 }]
      }
    });
    expect(tamperRes.status).toBe(200);
    // Other progress saves cleanly, but week, hazards, and bulletin remain server-owned
    expect(tamperRes.json.state.mathsBand).toBe('g4-5');
    expect(tamperRes.json.state.week).toBe(2);
    expect(tamperRes.json.state.planets.nyxara.activeHazard).toBeNull();
    expect(tamperRes.json.state.planets.ignis.activeHazard).toEqual(originalIgnisHazard);
    expect(tamperRes.json.state.weeklyBulletin).toEqual(originalBulletin);

    // PUT may clear a stored hazard (activeHazard: null) when the learner resolves it
    const clearHazardRes = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...tamperRes.json.state,
        planets: {
          ...tamperRes.json.state.planets,
          thalassa: {
            ...tamperRes.json.state.planets.thalassa,
            activeHazard: null
          }
        }
      }
    });
    expect(clearHazardRes.status).toBe(200);
    expect(clearHazardRes.json.state.planets.thalassa.activeHazard).toBeNull();
    // Other planet's stored hazard remains intact
    expect(clearHazardRes.json.state.planets.ignis.activeHazard).toEqual(originalIgnisHazard);
  });

  it('normal play via POST /weekly-event and POST /aid awards +10 credits and +10 habitability, rejects duplicates/non-hazards/own-planet without mutating state, and pays again next week', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-normal-play', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db }));

    // Trigger week 2 hazards on thalassa (own), ignis, boreas; nyxara has no hazard
    const week2 = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(week2.status).toBe(200);
    expect(week2.json.state.week).toBe(2);
    const ignisHabBefore = week2.json.state.planets.ignis.habitability;

    // POST /aid on ignis -> +10 credits, +10 habitability, aidedThisWeek has ignis
    const aidOk = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(aidOk.status).toBe(200);
    expect(aidOk.json.creditDelta).toBe(10);
    expect(aidOk.json.state.credits).toBe(110);
    expect(aidOk.json.state.planets.ignis.habitability).toBe(Math.min(100, ignisHabBefore + 10));
    expect(aidOk.json.state.aidedThisWeek).toContain('ignis');

    const snapshotAfterAid = JSON.stringify(db.store.get('orgs/org-spark/universePlayground/learner-normal-play'));

    // Same aid again -> 409 already-aided, nothing changes
    const aidDup = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(aidDup.status).toBe(409);
    expect(aidDup.json.error.code).toBe('AID_REJECTED');
    expect(aidDup.json.error.details.reason).toBe('already-aided');
    expect(JSON.stringify(db.store.get('orgs/org-spark/universePlayground/learner-normal-play'))).toBe(snapshotAfterAid);

    // Planet with no stored hazard (nyxara) -> 400 no-hazard, nothing changes
    const aidNoHazard = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'nyxara' });
    expect(aidNoHazard.status).toBe(400);
    expect(aidNoHazard.json.error.code).toBe('AID_REJECTED');
    expect(aidNoHazard.json.error.details.reason).toBe('no-hazard');
    expect(JSON.stringify(db.store.get('orgs/org-spark/universePlayground/learner-normal-play'))).toBe(snapshotAfterAid);

    // Learner's own planet (thalassa, even with a hazard) -> 400 own-planet, nothing changes
    const aidOwn = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'thalassa' });
    expect(aidOwn.status).toBe(400);
    expect(aidOwn.json.error.code).toBe('AID_REJECTED');
    expect(aidOwn.json.error.details.reason).toBe('own-planet');
    expect(JSON.stringify(db.store.get('orgs/org-spark/universePlayground/learner-normal-play'))).toBe(snapshotAfterAid);

    // Next week (another POST /weekly-event): same planet with a new hazard pays +10 again
    const week3 = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(week3.status).toBe(200);
    expect(week3.json.state.week).toBe(3);

    const aidW3 = await invokeRouter(app, 'POST', '/api/universe/playground/aid', { targetPlanetId: 'ignis' });
    expect(aidW3.status).toBe(200);
    expect(aidW3.json.creditDelta).toBe(10);
    expect(aidW3.json.state.credits).toBe(120);
  });

  it('classmate aid pays once per week per target via POST /aid, and PUT /state cannot add or remove its keys', async () => {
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

    // Sending classmate aid key peer-2:ignis via PUT /state pays 0 and does not add it to aidedThisWeek
    const forgedPeerPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...base, credits: 110, aidedThisWeek: ['peer-2:ignis'] }
    });
    expect(forgedPeerPut.status).toBe(200);
    expect(forgedPeerPut.json.state.credits).toBe(100);
    expect(forgedPeerPut.json.state.aidedThisWeek).toEqual([]);

    // Legitimate POST /aid pays +10 once (110) and records peer-2:ignis
    const peerAidRes = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPeerId: 'peer-2',
      targetPlanetId: 'ignis'
    });
    expect(peerAidRes.status).toBe(200);
    expect(peerAidRes.json.creditDelta).toBe(10);
    expect(peerAidRes.json.state.credits).toBe(110);
    expect(peerAidRes.json.state.aidedThisWeek).toEqual(['peer-2:ignis']);

    // PUT /state cannot remove peer-2:ignis from aidedThisWeek or earn extra credits
    const clearAttempt = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...peerAidRes.json.state, credits: 120, aidedThisWeek: [] }
    });
    expect(clearAttempt.status).toBe(200);
    expect(clearAttempt.json.state.credits).toBe(110);
    expect(clearAttempt.json.state.aidedThisWeek).toEqual(['peer-2:ignis']);

    // Second POST /aid in the same week returns 409 already-aided and does not mutate peer or caller
    const peerHabBefore = db.store.get('orgs/org-spark/universePlayground/peer-2').planets.ignis.habitability;
    const replayPeerAid = await invokeRouter(app, 'POST', '/api/universe/playground/aid', {
      targetPeerId: 'peer-2',
      targetPlanetId: 'ignis'
    });
    expect(replayPeerAid.status).toBe(409);
    expect(replayPeerAid.json.error.details.reason).toBe('already-aided');
    expect(db.store.get('orgs/org-spark/universePlayground/peer-2').planets.ignis.habitability).toBe(peerHabBefore);
  });

  it('enforces UNIVERSE_MIN_WEEK_GAP_HOURS=20 on POST /weekly-event (429 within 20h, nothing changes) and allows immediate advance when unset', async () => {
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

    // First POST /weekly-event advances 1 -> 2 and records weekAdvancedAt
    const adv1 = await invokeRouter(appGapped, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(adv1.status).toBe(200);
    expect(adv1.json.state.week).toBe(2);
    expect(adv1.json.state.weekAdvancedAt).toBe(clock);

    const snapshotBeforeBlocked = JSON.stringify(dbGapped.store.get('orgs/org-spark/universePlayground/learner-gap'));

    // Second POST /weekly-event within 20h (19h later) -> 429 RATE_LIMITED, nothing changes
    clock += 19 * HOUR_MS;
    const advTooSoon = await invokeRouter(appGapped, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(advTooSoon.status).toBe(429);
    expect(advTooSoon.json.error.code).toBe('RATE_LIMITED');
    expect(JSON.stringify(dbGapped.store.get('orgs/org-spark/universePlayground/learner-gap'))).toBe(snapshotBeforeBlocked);

    // After 20h (+1h more = 20h total) -> 200, advances 2 -> 3
    clock += 1 * HOUR_MS;
    const advAfterGap = await invokeRouter(appGapped, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(advAfterGap.status).toBe(200);
    expect(advAfterGap.json.state.week).toBe(3);
    expect(advAfterGap.json.state.weekAdvancedAt).toBe(clock);

    // With setting unset (0), consecutive POST /weekly-event calls succeed immediately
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
    const u1 = await invokeRouter(appUnset, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(u1.status).toBe(200);
    expect(u1.json.state.week).toBe(2);
    const u2 = await invokeRouter(appUnset, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(u2.status).toBe(200);
    expect(u2.json.state.week).toBe(3);
  });

  it('sanitizes state.journey strictly, stripping emails, unknown IDs, and malformed shapes', () => {
    expect(sanitizeJourney('not-an-object')).toBeNull();
    expect(sanitizeJourney(['array'])).toBeNull();

    const clean = sanitizeJourney({
      character: { id: 'nova', suit: '#22d3ee', extra: 'drop' },
      active: 'lyra-spiral',
      landed: { 'lyra-spiral': true, 'bogus-galaxy': true, 'aurora-elliptical': false },
      crews: {
        'lyra-spiral': {
          roleId: 'scientist',
          classmates: [
            { name: 'alex@school.edu', roleId: 'engineer' },
            { name: 'BadRole', roleId: 'wizard' },
            { name: '   ', roleId: 'designer' }
          ]
        },
        'fake-galaxy': { roleId: 'engineer', classmates: [] }
      },
      crewWins: { 'crew-storm-shelter': 1700000100, 'not-a-mission': 12345 },
      stories: {
        'lyra-spiral': {
          sceneId: 's5-ridge',
          segment: 2,
          decisions: { site: 'ridge', badKey: 'has spaces!' },
          skipped: false
        }
      },
      labs: { thalassa: 1700000001, 'bad id!': 100 },
      kits: { 'crew-storm-shelter': true, 'unknown-kit': true },
      storms: { thalassa: { best: 145, runs: 2, lastAt: 1700000050 } },
      maths: { 'mm-lyra-lab': 1700000002, 'pm-aur-water-shortfall': 1700000003 },
      galaxiesRewarded: { 'lyra-spiral': 1700000999, 'unknown-galaxy': 1700000999 },
      unknownTopKey: 'ignored'
    });

    expect(clean).toEqual({
      character: { id: 'mira', suit: '#22d3ee' },
      active: 'lyra-spiral',
      landed: { 'lyra-spiral': true },
      crews: {
        'lyra-spiral': {
          roleId: 'scientist',
          classmates: [{ name: 'alexschool.edu', roleId: 'engineer' }]
        }
      },
      crewWins: { 'crew-storm-shelter': 1700000100 },
      stories: {
        'lyra-spiral': {
          sceneId: 's5-ridge',
          segment: 2,
          decisions: { site: 'ridge' }
        }
      },
      labs: { thalassa: 1700000001 },
      kits: { 'crew-storm-shelter': true },
      storms: { thalassa: { best: 100, runs: 2, lastAt: 1700000050 } },
      maths: { 'mm-lyra-lab': 1700000002, 'pm-aur-water-shortfall': 1700000003 },
      galaxiesRewarded: { 'lyra-spiral': 1700000999 }
    });
  });

  it('persists state.journey across PUT /state, GET /, monotonic cross-device merges, and POST /weekly-event', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-journey', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db, getMinWeekGapHours: () => 0 }));

    const baseState = initialPlaygroundState('thalassa');
    const journeyV1 = {
      character: { id: 'kai', suit: '#f59e0b' },
      active: 'lyra-spiral',
      landed: { 'lyra-spiral': true },
      crews: { 'lyra-spiral': { roleId: 'engineer', classmates: [{ name: 'Maya', roleId: 'scientist' }] } },
      crewWins: { 'crew-storm-shelter': 1700000500 },
      stories: { 'lyra-spiral': { sceneId: 's5-ridge', segment: 1, decisions: { site: 'ridge' } } },
      labs: { thalassa: 1700000100 },
      kits: { 'crew-storm-shelter': true },
      storms: { thalassa: { best: 96, runs: 2, lastAt: 1700000200 } },
      maths: { 'mm-lyra-lab': 1700000150, 'mm-lyra-storm': 1700000250 }
    };

    const put1 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...baseState, journey: journeyV1 }
    });
    expect(put1.status).toBe(200);
    expect(put1.json.state.journey).toEqual(journeyV1);

    // Reload via GET / returns full persisted journey
    const get1 = await invokeRouter(app, 'GET', '/api/universe/playground');
    expect(get1.status).toBe(200);
    expect(get1.json.state.journey).toEqual(journeyV1);

    // Older tab omitting journey must NOT wipe stored journey
    const putOlderTab = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...baseState }
    });
    expect(putOlderTab.status).toBe(200);
    expect(putOlderTab.json.state.journey).toEqual(journeyV1);

    // Second device sending a lower storm score & different maths merges monotonically
    const putDevice2 = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...baseState,
        journey: {
          active: 'aurora-elliptical',
          landed: { 'aurora-elliptical': true },
          storms: { thalassa: { best: 38, runs: 1, lastAt: 1700000100 } },
          maths: { 'mm-aurora-lab': 1700000900 }
        }
      }
    });
    expect(putDevice2.status).toBe(200);
    expect(putDevice2.json.state.journey.active).toBe('aurora-elliptical');
    expect(putDevice2.json.state.journey.character).toEqual({ id: 'kai', suit: '#f59e0b' });
    expect(putDevice2.json.state.journey.storms.thalassa).toEqual({ best: 96, runs: 2, lastAt: 1700000200 });
    expect(putDevice2.json.state.journey.maths).toEqual({
      'mm-lyra-lab': 1700000150,
      'mm-lyra-storm': 1700000250,
      'mm-aurora-lab': 1700000900
    });
    expect(putDevice2.json.state.journey.crewWins).toEqual({ 'crew-storm-shelter': 1700000500 });
    expect(putDevice2.json.state.journey.stories['lyra-spiral'].decisions).toEqual({ site: 'ridge' });

    // Server-side POST /weekly-event preserves stored journey untouched
    const wk = await invokeRouter(app, 'POST', '/api/universe/playground/weekly-event', {
      planetIds: ['thalassa', 'ignis', 'boreas']
    });
    expect(wk.status).toBe(200);
    expect(wk.json.state.week).toBe(2);
    expect(wk.json.state.journey.active).toBe('aurora-elliptical');
    expect(wk.json.state.journey.crewWins).toEqual({ 'crew-storm-shelter': 1700000500 });

    // Malformed non-object journey is rejected with 400
    const badPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: { ...baseState, journey: 'corrupt' }
    });
    expect(badPut.status).toBe(400);
  });

  it('authorizes GALAXY_COMPLETE_CREDITS (+25 Cr) strictly once per genuinely completed galaxy via creditLedger.galaxies and rejects forged claims', async () => {
    const db = makeMemoryDb();
    const app = express();
    app.use((req, _res, next) => {
      req.universeCaller = { uid: 'learner-galaxy-bonus', orgId: 'org-spark', role: 'student' };
      next();
    });
    app.use('/api/universe/playground', createUniversePlaygroundRouter({ getDb: () => db, getMinWeekGapHours: () => 0 }));

    const baseState = initialPlaygroundState('aurelia'); // 100 Cr

    // 1. Forged galaxiesRewarded on an incomplete galaxy pays +0 Cr and strips the forged key
    const forgedPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...baseState,
        credits: baseState.credits + GALAXY_COMPLETE_CREDITS,
        journey: {
          active: 'aurora-elliptical',
          galaxiesRewarded: { 'aurora-elliptical': 1700000001 }
        }
      }
    });
    expect(forgedPut.status).toBe(200);
    expect(forgedPut.json.state.credits).toBe(baseState.credits);
    expect(forgedPut.json.state.creditLedger.galaxies).toEqual([]);
    expect(forgedPut.json.state.journey.galaxiesRewarded).toBeUndefined();

    // 2. Legitimately complete every Aurora step (lab, crew win, build, core maths, all planet mission maths)
    const maths = {};
    for (const step of coreSteps('aurora-elliptical')) {
      const m = missionMaths('aurora-elliptical', step);
      if (m) maths[m.id] = 1700000100;
    }
    for (const pm of planetMissionsFor('aurora-elliptical')) {
      for (const s of pm.steps) maths[s.id] = 1700000200;
    }

    const completedBeforeBonus = {
      ...baseState,
      // Crew win (+40) + build (+15) already earned in the same save
      credits: baseState.credits + 40 + 15,
      crewMissions: {
        'crew-greenhouse-colony': { status: 'success', attempts: 1, rolesWon: ['engineer'], built: true, builtAt: 1700000300 }
      },
      journey: {
        active: 'aurora-elliptical',
        labs: { aurelia: 1700000050 },
        kits: { 'crew-greenhouse-colony': true },
        crewWins: { 'crew-greenhouse-colony': 1700000150 },
        maths
      }
    };
    const { state: rewardedState, awarded, credits: bonusCr } = awardGalaxyBonuses(completedBeforeBonus, 1700000400);
    expect(awarded).toEqual(['aurora-elliptical']);
    expect(bonusCr).toBe(GALAXY_COMPLETE_CREDITS);

    const legitPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: rewardedState
    });
    expect(legitPut.status).toBe(200);
    expect(legitPut.json.state.credits).toBe(baseState.credits + 40 + 15 + GALAXY_COMPLETE_CREDITS);
    expect(legitPut.json.state.creditLedger.galaxies).toEqual(['aurora-elliptical']);
    expect(legitPut.json.state.journey.galaxiesRewarded).toEqual({ 'aurora-elliptical': 1700000400 });

    // 3. Replaying or claiming again pays +0 Cr
    const replayPut = await invokeRouter(app, 'PUT', '/api/universe/playground/state', {
      state: {
        ...rewardedState,
        credits: legitPut.json.state.credits + GALAXY_COMPLETE_CREDITS,
        journey: {
          ...rewardedState.journey,
          galaxiesRewarded: { 'aurora-elliptical': 1700000999 }
        }
      }
    });
    expect(replayPut.status).toBe(200);
    expect(replayPut.json.state.credits).toBe(legitPut.json.state.credits);
    expect(replayPut.json.state.creditLedger.galaxies).toEqual(['aurora-elliptical']);
  });
});
