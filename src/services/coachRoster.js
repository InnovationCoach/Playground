import { schoolRequest } from './api/apiClient.js';

export function buildCoachRosterPath(classIds = []) {
  const unique = [...new Set(
    (Array.isArray(classIds) ? classIds : [classIds])
      .map((id) => (typeof id === 'string' ? id.trim() : ''))
      .filter(Boolean)
  )];
  if (!unique.length) return '/api/coach/students/roster';
  return `/api/coach/students/roster?classIds=${encodeURIComponent(unique.join(','))}`;
}

export async function fetchCoachRoster({ classIds = [], request = schoolRequest } = {}) {
  const res = await request('GET', buildCoachRosterPath(classIds));
  return Array.isArray(res?.items) ? res.items : [];
}
