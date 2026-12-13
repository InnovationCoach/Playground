# Contract: lock age, cohort and layout fields on `users/{uid}` (for Gemini)

Prepared by Claude (frontend) on 2026-12-13, branch `fix/api-test-drift`.

> This is a behaviour contract, not authorisation. `firestore.rules` is Gemini's. Deploying rules
> needs Mani's written "go" for that exact step (AGENTS.md). Never run a bare `firebase deploy`.

## Why

A learner can still write these fields on their own `users/{uid}` document:

| Field | On create | On update |
|---|---|---|
| `dateOfBirth`, `cohort`, `yearLevel`, `layoutOverride`, `layoutSelection`, `createdBy`, `updatedBy` | allowed | allowed |
| `ageBand` | any value, including `primary` | any value |
| `cohortId` | allowed | blocked (except the cohort join-code path) |

`server/lib/layoutSelection.js` already ignores these client fields for the layout decision (it trusts
`userLayoutAuthority/{uid}` and staff records). The client does not: `src/auth.js` `isPrimaryProfile()`
reads `ageBand === 'primary'` from the profile, and `App.jsx` uses it to choose Junior Explorers or the
secondary app and to hide the AI tutor. So a learner can switch their own app section and AI tutor
access by editing `ageBand` (from reading `src/auth.js` and `App.jsx`; not tried in the emulator).
That is a safeguarding gap, not only a tidy-up.

The proposed hardening was written in November (it lives as a string patch inside
`tests/api/layout-selection.test.js`, test "verifies the proposed firestore.rules diff…"), but it was
never applied. The rules text it patches changed on 12 Nov (`e0f123d`), so that test now fails.

## Required behaviour

### `allow create` (self sign-up), in addition to today's checks
- Reject if the new document has any of: `dateOfBirth`, `cohortId`, `cohort`, `yearLevel`,
  `layoutOverride`, `layoutSelection`, `createdBy`, `updatedBy`.
- `ageBand`, if present, must be `'13-15'` or `'16-18'`. `primary` is never self-selected.

### `allow update` (owner branch)
- Add to the protected `affectedKeys().hasAny([...])` list: `dateOfBirth`, `cohort`, `ageBand`,
  `yearLevel`, `layoutOverride`, `layoutSelection`, `createdBy`, `updatedBy`.
  (`cohortId` and `cohortIds` are already there.)
- Keep the two exceptions exactly as they are: `isSelfEnrolment()` (class join code) and
  `isCohortSelfEnrolment()` (cohort join code, which writes `cohortId`, `cohortIds`, `groupName`,
  `enrolledVia`, `updatedAt`).
- The coach branch (`activeProgramId`, `updatedAt` only) is unchanged.

### Must keep working
- Self sign-up from `src/auth.js` `signUpUser()`: writes `ageBand` from `AGE_BANDS` (`13-15` / `16-18`).
- The first-sign-in fallback profile in `src/auth.js` (writes `ageBand: '13-15'`, no protected fields).
- Profile edits a learner makes themselves (display name, avatar, preferences).
- Class and cohort join codes.
- Staff changes through the API (`server/routes/admin-users.js`, `create-learner.js`, `school-workspace.js`)
  use the Admin SDK and are not affected by rules.

Before changing the rules, grep `src/` for any client `setDoc`/`updateDoc` on `users/{uid}` that writes
one of the newly protected fields. I found none, but confirm.

## Tests

- Replace the string-patch test in `tests/api/layout-selection.test.js` (around line 658) with one that
  loads the real `firestore.rules` and asserts the same allow/deny cases it lists today:
  - create with `ageBand: '13-15'` succeeds; create with each protected field, or `ageBand: 'primary'`, fails;
  - update `displayName` succeeds; update each protected field fails.
- Add a case: cohort join-code self-enrolment still succeeds.
- `npm run test:api` and `npm test` (rules suite) pass on `demo-` projects only.

## Seen while checking (pre-existing, not part of this change)

`signUpUser()` in `src/auth.js` writes `orgId: "org-welearn"` and `status: "active"` on create, which
today's create rule rejects. Sign-up then relies on the first-sign-in fallback, which creates a profile
without `orgId`. I found this by reading the code and didn't run it. Please confirm in the emulator and say
whether self sign-up should move to the server (`create-learner.js`) or drop those two fields. I have not
changed it.

## Deploy (each step needs Mani's written "go")

1. Rules diff against the last production rules, and report.
2. `npx firebase-tools deploy --only firestore:rules --project dnd-master-73449`.
3. Smoke test with a test learner account Mani names (never a real learner): try to set `ageBand: 'primary'`
   on your own profile from the browser console, which must fail; normal profile edit works.
