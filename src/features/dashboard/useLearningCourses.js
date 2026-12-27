import { useEffect, useState } from 'react';
import { loadDashboardCourses } from './dashboardCourses.js';

/** One account-scoped read of the learner's projects, shared by every screen that shows them. */
export function useLearningCourses(uid, classIds, activeProgramId) {
  const [data, setData] = useState({ state: 'loading', courses: [], warnings: [] });
  const [attempt, retry] = useState(0);
  const key = classIds.join('|');
  useEffect(() => {
    let cancelled = false;
    setData({ state: 'loading', courses: [], warnings: [] });
    if (!uid) {
      setData({ state: 'error', courses: [], warnings: ['Sign in to load your courses.'] });
      return;
    }
    loadDashboardCourses(uid, key ? key.split('|') : [], activeProgramId)
      .then((result) => { if (!cancelled) setData({ ...result, state: 'ready' }); })
      .catch(() => { if (!cancelled) setData({ state: 'error', courses: [], warnings: ['Your courses could not be loaded. Please try again.'] }); });
    return () => { cancelled = true; };
  }, [uid, key, activeProgramId, attempt]);
  return { ...data, retry: () => retry((n) => n + 1) };
}
