/**
 * Shared live staff access checks for server-authoritative endpoints.
 *
 * Extracted from server/routes/submissions.js with no behavior change.
 */

export const STAFF_ROLES = new Set(['coach', 'teacher', 'admin', 'supervisor']);
export const EVALUATOR_ROLES = new Set(['coach', 'teacher', 'admin']);
export const LEARNER_ROLES = new Set(['student', 'learner']);

export function normalizeRoleFamily(r) {
  if (r === 'learner') return 'student';
  if (r === 'teacher' || r === 'coach') return 'coach';
  return r;
}

export function nonEmptyString(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

export function nonEmptyIdList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim());
}

export function resolveScopeList(claimArr, docArr) {
  const live = nonEmptyIdList(docArr);
  if (live.length === 0) return [];
  if (Array.isArray(claimArr)) {
    const claimSet = new Set(nonEmptyIdList(claimArr));
    return live.filter((id) => claimSet.has(id));
  }
  return live;
}

export function hasLiveOrgAndSchoolOverlap(staffDoc, learnerDoc) {
  const staffOrg = nonEmptyString(staffDoc?.orgId);
  const learnerOrg = nonEmptyString(learnerDoc?.orgId);
  if (!staffOrg || !learnerOrg || staffOrg !== learnerOrg) return false;
  const staffSchools = nonEmptyIdList(staffDoc?.schoolIds);
  const learnerSchools = nonEmptyIdList(learnerDoc?.schoolIds);
  if (staffSchools.length === 0 || learnerSchools.length === 0) return false;
  return learnerSchools.some((id) => staffSchools.includes(id));
}

export function canStaffAccessLearnerLive(staffDoc, callerClaims, learnerDoc, submissionClassId = '', { requireEvaluator = false } = {}) {
  if (!staffDoc || !learnerDoc) return false;
  if (staffDoc.status !== 'active') return false;
  const liveRole = nonEmptyString(staffDoc.role);
  const allowedRoles = requireEvaluator ? EVALUATOR_ROLES : STAFF_ROLES;
  if (!liveRole || !allowedRoles.has(liveRole)) return false;

  const claimRole = nonEmptyString(callerClaims?.role);
  if (claimRole && normalizeRoleFamily(claimRole) !== normalizeRoleFamily(liveRole)) return false;

  const claimOrg = nonEmptyString(callerClaims?.orgId);
  const liveOrg = nonEmptyString(staffDoc.orgId);
  if (!liveOrg || (claimOrg && claimOrg !== liveOrg)) return false;

  if (!LEARNER_ROLES.has(learnerDoc.role) || learnerDoc.status === 'suspended') return false;
  if (!hasLiveOrgAndSchoolOverlap(staffDoc, learnerDoc)) return false;

  const effSchools = resolveScopeList(callerClaims?.schoolIds, staffDoc.schoolIds);
  const learnerSchools = nonEmptyIdList(learnerDoc.schoolIds);
  if (effSchools.length === 0 || !learnerSchools.some((id) => effSchools.includes(id))) return false;

  if (liveRole === 'admin' || liveRole === 'supervisor') return true;

  const effClasses = resolveScopeList(callerClaims?.classIds, staffDoc.classIds);
  const learnerClasses = nonEmptyIdList(learnerDoc.classIds);
  const sharesClass = effClasses.length > 0 && learnerClasses.some((id) =>
    (!submissionClassId || submissionClassId === id) && effClasses.includes(id)
  );
  if (sharesClass) return true;

  const effCohorts = resolveScopeList(callerClaims?.cohortIds, staffDoc.cohortIds);
  const learnerCohorts = nonEmptyIdList(learnerDoc.cohortIds);
  const learnerCohortId = nonEmptyString(learnerDoc.cohortId);
  return effCohorts.length > 0 && Boolean(
    (learnerCohortId && effCohorts.includes(learnerCohortId))
    || learnerCohorts.some((id) => effCohorts.includes(id))
  );
}
