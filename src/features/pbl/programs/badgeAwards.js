/**
 * Badges a coach awards. The record is users/{uid}/programBadges/{programId}: only the server writes it,
 * the learner and their coach read it. It is never mixed into the learner's own saved progress.
 */
import { db, doc, getDoc } from '../../../firebase.js';
import { schoolRequest } from '../../../services/api/apiClient.js';

/** Programs the server accepts coach awards for, with the stage each badge belongs to. Self-unlocking badges stay out. */
export const COACH_BADGES = {
  'kinetic-smart-energy-2026': [
    { id: 'badge-human-watt', no: 1, stage: 'explore' },
    { id: 'badge-heatmap-ethnographer', no: 2, stage: 'empathise' },
    { id: 'badge-lossless-rectifier', no: 3, stage: 'define' },
    { id: 'badge-cardboard-kinematics', no: 4, stage: 'ideate' },
    { id: 'badge-smart-tile-fabricator', no: 5, stage: 'prototype' },
    { id: 'badge-smart-city-expo', no: 7, stage: 'share' }
  ]
};
export const hasCoachBadges = (programId) => Object.hasOwn(COACH_BADGES, programId);

/** Known badges only: { badgeId: { awardedAt: Date | null } }. */
export function cleanAwards(programId, raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const { id } of COACH_BADGES[programId] || []) {
    const a = Object.hasOwn(raw, id) ? raw[id] : null;
    if (!a || typeof a !== 'object') continue;
    const at = typeof a.awardedAt?.toDate === 'function' ? a.awardedAt.toDate() : new Date(a.awardedAt ?? NaN);
    out[id] = { awardedAt: Number.isNaN(at.getTime()) ? null : at };
  }
  return out;
}

export async function readBadgeAwards(uid, programId) {
  const snap = await getDoc(doc(db, 'users', uid, 'programBadges', programId));
  const exists = typeof snap?.exists === 'function' ? snap.exists() : Boolean(snap?.exists);
  return cleanAwards(programId, exists ? snap.data()?.awards : null);
}

/** `action` is 'award' or 'remove'. The server checks the coach's access and returns the new list. */
export async function changeBadgeAward({ uid, programId, badgeId, action }, request = schoolRequest) {
  const path = ['/api/coach/learners', uid, 'programs', programId, 'badges', badgeId].map((p, i) => (i ? encodeURIComponent(p) : p)).join('/');
  const res = await request('POST', path, { body: { action } });
  if (res?.programId !== programId || !res.awards || typeof res.awards !== 'object') throw new Error('Unexpected reply');
  return cleanAwards(programId, res.awards);
}

/** For showing only: the learner's badges plus the coach's. Never save this copy. */
export function withAwards(progress, awards) {
  const ids = Object.keys(awards || {});
  if (!progress || !ids.length) return progress;
  return { ...progress, badges: [...new Set([...(Array.isArray(progress.badges) ? progress.badges : []), ...ids])] };
}

export const awardDate = (a) => (a?.awardedAt ? a.awardedAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
