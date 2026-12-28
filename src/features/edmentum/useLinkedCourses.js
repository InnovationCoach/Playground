/**
 * The learner's own Edmentum courses, for Explorer and Skyline.
 *
 * `hidden` until a coach has linked the account: the server answers
 * `not_connected` for a learner who isn't registered, and nothing about Edmentum
 * should show before then. After that the courses appear with no change here.
 */
import { openEdmentumLtiCourse } from './edmentumDashboardService.js';
import { useEdmentumDashboard } from './useEdmentumDashboard.js';

export function useLinkedCourses(uid) {
  const { data, loading, refresh } = useEdmentumDashboard('student', {}, { enabled: Boolean(uid) });
  const status = data?.providerStatus;
  const state = loading ? 'hidden' : status === 'sync_failed' ? 'failed' : status !== 'connected' ? 'hidden' : data.enrolledClasses?.length ? 'ready' : 'empty';
  const courses = state !== 'ready' ? [] : data.enrolledClasses.map((course) => ({
    id: course.classId, title: course.courseName || course.name,
    progress: Number.isFinite(course.progressPercent) ? course.progressPercent : null, // unknown is never 0%
    open: () => openEdmentumLtiCourse(course, data.edmentumPortalUrl || undefined)
  }));
  return { state, courses, retry: refresh };
}
