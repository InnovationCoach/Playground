import { describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import { CREW_ROLE_IDS, CREW_ROLE_ID_SET } from '../server/lib/universe/crewCommon.js';
import {
  PHYSICS_HAZARD_PROFILES,
  derivePlanetPhysics,
  buildAstronomyBulletin
} from '../server/lib/universe/realPhysicsHazards.js';
import {
  createUniversePlaygroundRouter,
  sanitizeJourney,
  sanitizePlaygroundState
} from '../server/routes/universePlayground.js';
import { createUniverseCrewRouter } from '../server/routes/universeCrew.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

function startTestApp(mountPath, router, caller) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (caller) req.universeCaller = caller;
    next();
  });
  app.use(mountPath, router);

  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r))
      });
    });
  });
}

function makeMockPlaygroundDb(storedState = null) {
  return {
    collection: () => ({
      doc: () => ({
        collection: () => ({
          doc: () => ({
            get: async () => ({
              exists: Boolean(storedState),
              data: () => storedState
            })
          })
        })
      })
    })
  };
}

describe('My Universe 7th crew role (medic) & Real-NASA physics bulletin', () => {
  it('registers medic in CREW_ROLE_IDS and CREW_ROLE_ID_SET (7 roles total)', () => {
    expect(CREW_ROLE_IDS).toContain('medic');
    expect(CREW_ROLE_ID_SET.has('medic')).toBe(true);
    expect(CREW_ROLE_IDS).toHaveLength(7);
  });

  it('persists medic in sanitizePlaygroundState and up to 6 classmates in sanitizeJourney', () => {
    const cleanState = sanitizePlaygroundState({
      ...initialPlaygroundState('thalassa'),
      crewRole: 'medic',
      crewMissions: {
        'crew-storm-shelter': {
          status: 'success',
          attempts: 1,
          rolesWon: ['engineer', 'medic', 'not-a-role'],
          lastRole: 'medic',
          wonAt: 1796800000000
        }
      }
    });

    expect(cleanState.crewRole).toBe('medic');
    expect(cleanState.crewMissions['crew-storm-shelter'].rolesWon).toEqual(['engineer', 'medic']);
    expect(cleanState.crewMissions['crew-storm-shelter'].lastRole).toBe('medic');

    const cleanJourney = sanitizeJourney({
      crews: {
        'lyra-spiral': {
          roleId: 'medic',
          classmates: [
            { name: 'Aria', roleId: 'engineer' },
            { name: 'Bo', roleId: 'scientist' },
            { name: 'Cy', roleId: 'technologist' },
            { name: 'Di', roleId: 'designer' },
            { name: 'Eli', roleId: 'navigator' },
            { name: 'Fay', roleId: 'envoy' },
            { name: 'Overflow', roleId: 'engineer' }
          ]
        }
      }
    });

    expect(cleanJourney.crews['lyra-spiral'].roleId).toBe('medic');
    expect(cleanJourney.crews['lyra-spiral'].classmates).toHaveLength(6);
    expect(cleanJourney.crews['lyra-spiral'].classmates.map((c) => c.roleId)).toEqual([
      'engineer',
      'scientist',
      'technologist',
      'designer',
      'navigator',
      'envoy'
    ]);
  });

  it('derives accurate real-NASA physics traits and human-health alerts across worlds', () => {
    const thalassa = derivePlanetPhysics('thalassa');
    expect(thalassa).not.toBeNull();
    expect(thalassa.nasaPlanet).toBe('Kepler-22 b');
    expect(thalassa.dataMode).toBe('confirmed-milky-way');
    expect(thalassa.massIsUpperLimit).toBe(true);
    expect(thalassa.traits).toContain('high-gravity');
    expect(thalassa.healthAlerts.some((a) => /Surface gravity up to 2\.06 g/i.test(a))).toBe(true);
    expect(thalassa.healthAlerts.some((a) => /gravity ~/i.test(a))).toBe(false);
    expect(thalassa.source).toContain('NASA Exoplanet Archive');

    for (const pid of ['pelagos', 'cinder', 'frostholm']) {
      const phys = derivePlanetPhysics(pid);
      expect(phys.massIsUpperLimit).toBe(true);
      expect(phys.healthAlerts.some((a) => /Surface gravity up to /i.test(a))).toBe(true);
      expect(phys.healthAlerts.some((a) => /gravity ~/i.test(a))).toBe(false);
    }

    const ignis = derivePlanetPhysics('ignis');
    expect(ignis.nasaPlanet).toBe('Kepler-10 b');
    expect(ignis.traits).toEqual(expect.arrayContaining(['tidal-locking', 'extreme-flux']));
    expect(ignis.radiationRisk).toBe('elevated');

    const veridia = derivePlanetPhysics('veridia');
    expect(veridia.nasaPlanet).toBe('Kepler-186 f');
    expect(veridia.traits).toEqual(expect.arrayContaining(['m-dwarf-flares', 'low-insolation-cryo']));
    expect(veridia.radiationRisk).toBe('high');
    expect(veridia.hazardProfiles.map((p) => p.id)).toEqual(
      expect.arrayContaining(['m-dwarf-flares', 'low-insolation-cryo'])
    );
    expect(PHYSICS_HAZARD_PROFILES['m-dwarf-flares'].recommendedRole).toBe('medic');

    const vulcara = derivePlanetPhysics('vulcara');
    expect(vulcara.nasaPlanet).toBe('Kepler-91 b');
    expect(vulcara.traits).toEqual(expect.arrayContaining(['tidal-locking', 'extreme-flux']));

    expect(derivePlanetPhysics('unknown-world')).toBeNull();
  });

  it('rotates weekly NASA discovery spotlight cleanly and preserves scientific honesty', () => {
    const w1 = buildAstronomyBulletin({ planetId: 'thalassa', week: 1 });
    const w2 = buildAstronomyBulletin({ planetId: 'thalassa', week: 2 });
    const w10 = buildAstronomyBulletin({ planetId: 'aurelia', week: 10 });

    expect(w1.week).toBe(1);
    expect(w1.activePlanet.planetId).toBe('thalassa');
    expect(w1.weeklySpotlight.planetId).not.toBe(w2.weeklySpotlight.planetId);
    expect(w1.weeklySpotlight.headline).toContain('NASA Archive Spotlight');
    expect(w10.activePlanet.dataMode).toBe('extragalactic-analog');
    expect(w10.weeklySpotlight.headline).toContain('NASA Physical Analog Spotlight');
  });

  it('serves GET /astronomy-bulletin with auth, validation, stored fallback, and query overrides', async () => {
    const unauthServer = await startTestApp(
      '/api/universe/playground',
      createUniversePlaygroundRouter({ getDb: () => makeMockPlaygroundDb() }),
      null
    );
    try {
      const res = await fetch(`${unauthServer.baseUrl}/api/universe/playground/astronomy-bulletin`);
      expect(res.status).toBe(401);
    } finally {
      await unauthServer.close();
    }

    const authServer = await startTestApp(
      '/api/universe/playground',
      createUniversePlaygroundRouter({
        getDb: () => makeMockPlaygroundDb({ ...initialPlaygroundState('aurelia'), week: 3 })
      }),
      { uid: 'learner-1', orgId: 'org-1', role: 'student', displayName: 'Test Learner' }
    );
    try {
      const badPlanet = await fetch(`${authServer.baseUrl}/api/universe/playground/astronomy-bulletin?planetId=mars`);
      expect(badPlanet.status).toBe(400);

      const badWeek = await fetch(`${authServer.baseUrl}/api/universe/playground/astronomy-bulletin?week=0`);
      expect(badWeek.status).toBe(400);

      const fallbackRes = await fetch(`${authServer.baseUrl}/api/universe/playground/astronomy-bulletin`);
      expect(fallbackRes.status).toBe(200);
      const fallbackJson = await fallbackRes.json();
      expect(fallbackJson.ok).toBe(true);
      expect(fallbackJson.bulletin.week).toBe(3);
      expect(fallbackJson.bulletin.activePlanet.planetId).toBe('aurelia');
      expect(fallbackJson.bulletin.activePlanet.nasaPlanet).toBe('Kepler-452 b');

      const overrideRes = await fetch(
        `${authServer.baseUrl}/api/universe/playground/astronomy-bulletin?planetId=vulcara&week=5`
      );
      expect(overrideRes.status).toBe(200);
      const overrideJson = await overrideRes.json();
      expect(overrideJson.bulletin.week).toBe(5);
      expect(overrideJson.bulletin.activePlanet.planetId).toBe('vulcara');
      expect(overrideJson.bulletin.activePlanet.nasaPlanet).toBe('Kepler-91 b');
    } finally {
      await authServer.close();
    }
  });

  it('accepts medic roleId in live crew relay invite and answers events', async () => {
    const written = [];
    const mockDb = {
      collection: () => ({
        doc: () => ({
          collection: () => ({
            doc: () => ({
              id: `evt-${written.length + 1}`,
              set: async (data) => {
                written.push(data);
              }
            })
          })
        })
      })
    };

    const classDocsById = new Map([
      ['class-1', { learnerIds: ['captain-1', 'medic-2'] }]
    ]);

    const server = await startTestApp(
      '/api/universe/crew',
      createUniverseCrewRouter({
        getDb: () => mockDb,
        isEnabled: () => true
      }),
      {
        uid: 'captain-1',
        orgId: 'org-1',
        role: 'student',
        displayName: 'Captain Ada',
        classIds: ['class-1'],
        classDocsById
      }
    );

    try {
      const inviteRes = await fetch(`${server.baseUrl}/api/universe/crew/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractVersion: '1',
          event: {
            type: 'invite',
            to: ['medic-2'],
            inviteId: 'inv-medic-1',
            crewId: 'crew-1',
            missionId: 'crew-storm-shelter',
            galaxyId: 'lyra-spiral',
            roleId: 'medic',
            expiresAt: Date.now() + 30000
          }
        })
      });
      expect(inviteRes.status).toBe(200);
      expect(written).toHaveLength(1);
      expect(written[0].payload.roleId).toBe('medic');

      const ansRes = await fetch(`${server.baseUrl}/api/universe/crew/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractVersion: '1',
          event: {
            type: 'answers',
            to: ['medic-2'],
            crewId: 'crew-1',
            roleId: 'medic',
            answers: { 'med-1': '120', 'med-2': '2.1' }
          }
        })
      });
      expect(ansRes.status).toBe(200);
      expect(written).toHaveLength(2);
      expect(written[1].payload.roleId).toBe('medic');
    } finally {
      await server.close();
    }
  });
});
