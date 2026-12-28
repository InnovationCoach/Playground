import { courses, mode } from './records.js';
export async function loadDashboardCourses() {
  if (mode('courses') === 'loading') await new Promise(() => {});
  if (mode('courses') === 'error') throw new Error('Synthetic course failure');
  return { courses, warnings: [] };
}
