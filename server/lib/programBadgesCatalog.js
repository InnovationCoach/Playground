/**
 * Allowlist of program badges that a coach may explicitly award or remove.
 *
 * Self-unlocked badges (for example Kinetic Energy's `badge-honest-roi-analyst`,
 * unlocked inside the Stress Test tool) MUST NOT be listed here.
 */

export const COACH_AWARDABLE_PROGRAM_BADGES = Object.freeze({
  'kinetic-smart-energy-2026': Object.freeze([
    'badge-human-watt',
    'badge-heatmap-ethnographer',
    'badge-lossless-rectifier',
    'badge-cardboard-kinematics',
    'badge-smart-tile-fabricator',
    'badge-smart-city-expo'
  ])
});

export function isKnownBadgeProgram(programId) {
  return typeof programId === 'string'
    && Object.prototype.hasOwnProperty.call(COACH_AWARDABLE_PROGRAM_BADGES, programId);
}

export function isCoachAwardableBadge(programId, badgeId) {
  if (!isKnownBadgeProgram(programId) || typeof badgeId !== 'string') {
    return false;
  }
  return COACH_AWARDABLE_PROGRAM_BADGES[programId].includes(badgeId);
}
