/**
 * The profile document a learner writes for themselves at self sign-up (users/{uid}).
 *
 * Kept free of Firebase imports so the rules tests can check the exact payload.
 *
 * It must pass the `allow create` rule on users/{userId} in firestore.rules, which
 * rejects tenancy and status fields (orgId, status, publicId, consent, enrolledVia, ...)
 * and only accepts a secondary ageBand. Those fields are set by staff through the
 * API or the Admin SDK, never by the learner. Writing them here made the whole
 * create fail, so sign-up reported an error and the learner's chosen age band was lost.
 */
export const SELF_SIGNUP_AGE_BANDS = ['13-15', '16-18'];
export const SELF_SIGNUP_DEFAULT_AGE_BAND = '13-15';

export function buildSignUpProfile({ uid, email, displayName = '', groupName = '', ageBand = SELF_SIGNUP_DEFAULT_AGE_BAND, timestamp = null }) {
  const address = String(email || '');
  return {
    uid,
    email: address,
    displayName: displayName || address.split('@')[0],
    role: 'student',
    groupName: groupName || 'Climate Champions',
    // Drives the reading level and vocabulary the AI tutor uses. A platform
    // spanning ages 6-18 cannot address every child in the same register.
    ageBand: SELF_SIGNUP_AGE_BANDS.includes(ageBand) ? ageBand : SELF_SIGNUP_DEFAULT_AGE_BAND,
    classIds: [],
    isFirstTimeUser: true,
    isTest: false,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}
