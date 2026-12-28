/**
 * Per-user cached data that must not outlive a sign-in on a shared device.
 *
 * Non-draft view caches and unscoped legacy keys are removed at start-up, on
 * revocation, account switch, and sign-out.
 *
 * Legitimate UID-scoped in-progress drafts (stage drafts, PBL project drafts,
 * coach studio drafts keyed by UID, notes drafts keyed by UID) are explicitly
 * PRESERVED under their owner's UID so offline/logout recovery never loses
 * unsaved work while keeping another account completely isolated from them.
 */
const UNSCOPED_KEYS = [
  'userGoals',
  'firstTimeUser',
  'reminderSnoozedUntil',
  'hearisland.solarCar.build.v1',
  'ageBand',
  'spark_universe_playground_v1_guest',
  'spark_universe_intro_seen_v1_guest',
  'spark.universe.builderPlan.guest',
  // Legacy unscoped caches that leaked across accounts on shared devices:
  'hearisland.coachStudio.draftUnit.v1',
  'hearisland.activeProgram.lastTransferred',
  'hearisland.custom_pbl_programs.v1',
  'hearisland.pbl_program_trash.v1'
];

const UNSCOPED_SESSION_KEYS = [
  'hearisland.creativeLaunch.v1',
  'hi:dev_user'
];

// Per-user non-draft cached views, removed on sign-out / revocation / switch.
const USER_SCOPED_PREFIXES = [
  'userGoals_', 'firstTimeUser_', 'reminderSnoozedUntil_',
  // Goal plan (features/goals), courses added from search (features/courses), and active program cache.
  // goalNudge_ (the daily notice's hidden-today date) is kept: it holds only a date.
  'goalPlan_', 'hearisland.myPath.v1:', 'hearisland.activeProgram.',
  'spark_universe_playground_v1_',
  'spark_universe_intro_seen_v1_',
  'spark.universe.builderPlan.'
];

const USER_SCOPED_SESSION_PREFIXES = [
  'hearisland.searchDiscovery.v1:'
];

export function purgeUnscopedUserData() {
  try {
    UNSCOPED_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch { /* storage unavailable - nothing to purge */ }
  try {
    UNSCOPED_SESSION_KEYS.forEach((k) => sessionStorage.removeItem(k));
  } catch { /* storage unavailable - nothing to purge */ }
}

export function purgeUserDataFor(uid) {
  purgeUnscopedUserData();
  if (!uid) return;
  try {
    for (const k of Object.keys(localStorage)) {
      if (USER_SCOPED_PREFIXES.some((p) => k === `${p}${uid}`)) localStorage.removeItem(k);
    }
  } catch { /* storage unavailable */ }
  try {
    for (const k of Object.keys(sessionStorage)) {
      if (USER_SCOPED_SESSION_PREFIXES.some((p) => k === `${p}${uid}`)) sessionStorage.removeItem(k);
    }
  } catch { /* storage unavailable */ }
}
