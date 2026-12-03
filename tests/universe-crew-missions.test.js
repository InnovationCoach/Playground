import { describe, expect, it } from 'vitest';
import catalogV2 from '../public/cosmos/v2/catalog.json';
import { validateCatalog } from '../src/features/universe/explore/cosmosCatalog.js';
import {
  CREW_GALAXIES, CREW_MISSIONS, CREW_ROLES, aiReports, assembleCrew, checkCrewTask, cleanCrewName,
  evaluateCrewMission, isGalaxyOpen, missionById, recordCrewResult, taskId
} from '../src/features/universe/playground/crewMissions.js';
import { partAllowance } from '../src/features/universe/playground/buildBay.js';
import { initialPlaygroundState, mergeRemotePlaygroundState, getMissionChecklist } from '../src/features/universe/playground/playgroundModel.js';

const rightAnswers = (mission, roleIds) => Object.fromEntries(roleIds.flatMap((r) => mission.tasks[r].map((t, i) => [taskId(r, i), String(t.kind === 'choice' ? t.correct : t.answer)])));
const reviewAll = (mission, crew, reports, how) => Object.fromEntries(Object.keys(reports).map((id) => [id, how(reports[id])]));

describe('crew missions', () => {
  it('has four galaxies in the live catalog, one per rank, each with a mission', () => {
    expect(validateCatalog(catalogV2)).toEqual([]);
    expect(catalogV2.galaxies).toHaveLength(4);
    expect(CREW_GALAXIES.map((g) => g.tier)).toEqual([1, 2, 3, 4]);
    for (const g of CREW_GALAXIES) {
      expect(catalogV2.galaxies.some((x) => x.id === g.galaxyId)).toBe(true);
      expect(missionById(g.missionId)?.galaxyId).toBe(g.galaxyId);
    }
  });

  it('gives every role two tasks in every mission, linked to STEAM or social studies', () => {
    const subjects = new Set(['Mathematics', 'Science', 'Technology', 'Computing', 'Engineering', 'Arts', 'Geography', 'Social Studies']);
    expect(CREW_ROLES).toHaveLength(6);
    expect(CREW_ROLES.find((r) => r.id === 'engineer').subjects).toEqual(['Mathematics', 'Engineering']);
    for (const m of CREW_MISSIONS) {
      for (const r of CREW_ROLES) {
        const tasks = m.tasks[r.id];
        expect(tasks).toHaveLength(2);
        for (const t of tasks) {
          expect(subjects.has(t.subject)).toBe(true);
          if (t.kind === 'choice') expect(t.options[t.correct]).toBeTruthy();
          else {
            expect(checkCrewTask(t, String(t.answer)).correct).toBe(true);
            if (t.slip) expect(checkCrewTask(t, String(t.slip.answer)).correct).toBe(false);
          }
        }
      }
    }
  });

  it('fills open roles with AI crew and keeps classmates to first names', () => {
    expect(cleanCrewName('Ana Lopez ana@x.com')).toBe('Ana');
    const crew = assembleCrew('engineer', [{ name: 'Ana Lopez', roleId: 'navigator' }, { name: 'Bo', roleId: 'engineer' }]);
    expect(crew).toHaveLength(6);
    expect(crew.find((m) => m.roleId === 'engineer').kind).toBe('learner');
    expect(crew.find((m) => m.roleId === 'navigator')).toMatchObject({ kind: 'classmate', name: 'Ana' });
    expect(crew.filter((m) => m.kind === 'ai')).toHaveLength(4);
  });

  it('succeeds only when every role is right', () => {
    const m = missionById('crew-storm-shelter');
    const crew = assembleCrew('engineer', [{ name: 'Ana', roleId: 'navigator' }]);
    const reports = aiReports(m, crew, 0);
    expect(Object.values(reports).some((r) => r.slipped)).toBe(false); // Cadet rank: no AI slips
    const answers = rightAnswers(m, ['engineer', 'navigator']);
    expect(evaluateCrewMission(m, crew, answers, {}, reports).success).toBe(true);
    const wrong = { ...answers, 'navigator-2': '23' };
    const res = evaluateCrewMission(m, crew, wrong, {}, reports);
    expect(res.success).toBe(false);
    expect(res.roles.find((r) => r.roleId === 'navigator').ok).toBe(false);
    expect(res.roles.find((r) => r.roleId === 'engineer').ok).toBe(true);
  });

  it('makes the crew catch an AI slip from rank 2 up', () => {
    const m = missionById('crew-greenhouse-colony');
    const crew = assembleCrew('scientist');
    const reports = aiReports(m, crew, 0);
    const slips = Object.entries(reports).filter(([, r]) => r.slipped);
    expect(slips).toHaveLength(1);
    const answers = rightAnswers(m, ['scientist']);
    const approveAll = evaluateCrewMission(m, crew, answers, reviewAll(m, crew, reports, () => 'ok'), reports);
    expect(approveAll.success).toBe(false);
    const caught = evaluateCrewMission(m, crew, answers, reviewAll(m, crew, reports, (r) => (r.slipped ? 'flag' : 'ok')), reports);
    expect(caught.success).toBe(true);
    // A retry moves the slip to a different task.
    const again = Object.entries(aiReports(m, crew, 1)).filter(([, r]) => r.slipped).map(([id]) => id);
    expect(again[0]).not.toBe(slips[0][0]);
  });

  it('accepts numbers written with thousands separators', () => {
    const t = missionById('crew-storm-grid').tasks.envoy[1];
    expect(checkCrewTask(t, '30 000').correct).toBe(true);
    expect(checkCrewTask(t, '30,000').correct).toBe(true);
    expect(checkCrewTask(t, '25000').correct).toBe(false);
  });

  it('opens harder galaxies by grade or after winning the rank below, and rewards a first win once', () => {
    let s = initialPlaygroundState('thalassa');
    expect(isGalaxyOpen(s, 'lyra-spiral')).toBe(true);
    expect(isGalaxyOpen(s, 'aurora-elliptical')).toBe(false);
    expect(isGalaxyOpen({ ...s, mathsBand: 'g8-9' }, 'cygnus-nebula')).toBe(true);
    expect(partAllowance(s, 'thalassa')['crew-beacon']).toBe(0);

    const win = { success: true, roles: [] };
    const first = recordCrewResult(s, 'crew-storm-shelter', win, 'engineer', 1000);
    expect(first.firstWin).toBe(true);
    expect(first.state.credits).toBe(s.credits + 30);
    const second = recordCrewResult(first.state, 'crew-storm-shelter', win, 'designer', 2000);
    expect(second.credits).toBe(0);
    expect(second.state.crewMissions['crew-storm-shelter']).toMatchObject({ status: 'success', attempts: 2, rolesWon: ['engineer', 'designer'], wonAt: 1000 });
    s = second.state;
    expect(isGalaxyOpen(s, 'aurora-elliptical')).toBe(true);
    expect(partAllowance(s, 'thalassa')['crew-beacon']).toBe(1);
    expect(getMissionChecklist(s, { id: 'thalassa', name: 'Thalassa' }).steps.find((x) => x.id === 'crew').done).toBe(true);
  });

  it('keeps crew progress when the server copy does not have it yet', () => {
    const local = { ...initialPlaygroundState('thalassa'), crewRole: 'navigator', crewMissions: { 'crew-storm-shelter': { status: 'success', attempts: 2, rolesWon: ['navigator'], wonAt: 5 } } };
    const remote = initialPlaygroundState('thalassa');
    const merged = mergeRemotePlaygroundState(local, remote);
    expect(merged.crewRole).toBe('navigator');
    expect(merged.crewMissions['crew-storm-shelter'].status).toBe('success');
  });
});
