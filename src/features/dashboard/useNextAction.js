/**
 * The learner's one next action for a screen that doesn't already hold their
 * records (Home and Goals). My Dashboard and My Day pass the records they have
 * to nextActionFor(), so every screen gives the same answer from startHere().
 */
import { useEffect, useMemo, useState } from 'react';
import { checkedToday, todayItems } from '../goals/goalPlan.js';
import { apiRequest } from '../../services/api/apiClient.js';
import { loadSignals } from './dashboardModel.js';
import { deviceStorage, useCloudProject } from './dashboardStore.js';
import { startHere } from './learningGuidance.js';
import { useLearningCourses } from './useLearningCourses.js';

const WAIT_MS = 4000;

/** The newer of this device's and the account's copy of the term project. */
export const newerProject = (local, cloud) => (cloud && (cloud.updatedAt || 0) > (local?.updatedAt || 0) ? cloud : local);

export function nextActionFor({ plan, goalsLoaded, data, submissions, project, classIds = [], items = todayItems(plan), ticked = checkedToday(plan) }) {
  return startHere({
    data, submissions, goalsLoaded, termProject: project,
    today: items, checked: ticked,
    hasGoals: plan.goals.length > 0, hasClass: classIds.length > 0
  });
}

/** Report reviewed work when it arrives, but never hold the next step back for a slow or failed read. */
export function settleSubmissions(request, onItems) {
  let active = true;
  const timer = setTimeout(() => { if (active) onItems([]); }, WAIT_MS);
  const finish = (items) => { clearTimeout(timer); if (active) onItems(items); };
  Promise.resolve(request).then((result) => finish(result?.items || []), () => finish([]));
  return () => { active = false; clearTimeout(timer); };
}

/** The learner's own submitted work: null while loading. */
export function useMySubmissions(uid) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return settleSubmissions((async () => apiRequest('GET', '/api/submissions/mine'))(), (items) => setState({ uid, items }));
  }, [uid]);
  if (!uid) return [];
  return state?.uid === uid ? state.items : null;
}

export function useNextAction({ uid, plan, goalsLoaded, classIds = [], activeProgramId = null }) {
  const data = useLearningCourses(uid, classIds, activeProgramId);
  const submissions = useMySubmissions(uid);
  const cloud = useCloudProject(uid);
  const local = useMemo(() => loadSignals(uid, deviceStorage()).project, [uid]);
  return nextActionFor({ plan, goalsLoaded, data, submissions, classIds, project: newerProject(local, cloud) });
}
