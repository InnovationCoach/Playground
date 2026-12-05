# Task prompt: clean up My Universe class data when learners leave

You are the **backend engineer** on WeLearn SPARK (repo `/Users/admin/Desktop/Saving_app/HearIsland`,
remote `https://github.com/InnovationCoach/Playground.git`). Per `AGENTS.md` you own `server/`,
`functions/`, Firestore and Storage rules, indexes and `scripts/`. Claude owns the frontend.
Your job is to build and test a clean-up for class-scoped My Universe data, then report.

Read this whole document before changing anything. Section 7 lists the points where you must
stop and report back rather than proceed.

**This prompt is not deploy authorisation.** Do not deploy, do not run anything against
production, and do not delete any real data. Emulators and synthetic fixtures only.
Deploys follow `docs/UNIVERSE-STORM-DEPLOY-PROMPT-FOR-GEMINI.md`, one written "go" from Mani per step.

---

## 1. Why

The storm gallery (PR https://github.com/InnovationCoach/Playground/pull/66) stores one doc per
learner, class and site at `orgs/{orgId}/universeStormGallery/{classId}_{site}_{uid}`. When a
learner leaves a class, or a class or account is deleted, those docs stay. The list already hides
authors who are no longer on the roster, but the data should not be kept once it has no purpose.

You reported that there is no existing Universe clean-up hook. This task adds one, scoped to the
**storm gallery**, and produces an inventory of the other Universe data so Mani can decide on the rest.

---

## 2. What we found. Verify it yourself; do not assume.

- **Rosters change on the client.** Teachers edit `classes/{classId}` directly through Firestore
  (`firestore.rules` ~line 301–307: `allow update: if teachesClass(classId)`, `allow delete: if
  teachesClass(classId)`). The server only ever adds learners (`FieldValue.arrayUnion` in
  `school-workspace.js`, `create-learner.js`, `coach-students.js`). No server route removes a
  learner from `learnerIds`, so **an API hook would miss every removal**. The clean-up has to be a
  Firestore trigger on `classes/{classId}`.
- **Account deletion** only happens today as a rollback in `admin-users.js:546` and
  `coach-students.js:138`. Accounts may also be deleted in the Firebase console. An Auth
  user-deleted trigger catches all of these.
- **Functions:** `functions/index.js` exports `createLearner`, `api` and `generateCoachCue`
  (v2 `onCall`/`onRequest`, region `us-central1`). There are no Firestore or Auth triggers yet.
- **Universe collections in `server/`:** `universePlayground`, `universeStormGallery`,
  `universeCrewEvents`, `universeMemberships`, `universeMissions`, `universeProjects`,
  `universeTaskStatus`, `universeWorlds`, `universeIdempotency`, `universeConfig`.
- Start from `backend/universe-storm-gallery` (PR #66), on a new branch such as
  `backend/universe-cleanup`.

---

## 3. Scope

### 3.1 Learner removed from a class
`onDocumentUpdated('classes/{classId}')`:
- Work out the uids in `before.learnerIds` but not in `after.learnerIds`.
- For each, delete `orgs/{orgId}/universeStormGallery/{classId}_{site}_{uid}` for `site` in
  `sea`, `plain`. Use the class doc's `orgId` (check the field name; `server/lib/universe/auth.js`
  checks class org). Skip quietly if it is missing or not a safe id.
- Do nothing when `learnerIds` did not change. Cap the work per event (for example 200 removed
  uids) and log a count, never names or emails.

### 3.2 Class deleted
`onDocumentDeleted('classes/{classId}')`: delete every gallery doc with that `classId` in the
class's org, in batches of at most 400.

### 3.3 Account deleted
Auth user-deleted trigger (v1 `auth.user().onDelete`; v2 has no equivalent, so check what the
repo's `firebase-functions` version supports and say which you used):
- Delete every gallery doc whose `authorId` is the uid. Use a collection-group query on
  `universeStormGallery` and add the index or field override it needs to `firestore.indexes.json`.
- **Do not delete any other Universe data yet** (see section 7.1).

### 3.4 Shared code and safety
- Put the delete logic in plain functions (for example `server/lib/universe/cleanup.js`) that take
  `db`, so tests can call them directly and triggers stay thin.
- Make every function idempotent: running it twice, or on data that is already gone, is fine.
- Only ever delete in `universeStormGallery`. A test must prove no other collection is touched.
- No backfill script: the gallery is not deployed, so there is nothing stale yet.

---

## 4. Tests (emulators, synthetic fixtures only)

Add `tests/universe-cleanup.test.js`. Cover:
- Removing one learner from a class deletes their `sea` and `plain` docs for **that class only**;
  their docs in another class and other learners' docs stay.
- Adding a learner, or changing an unrelated class field, deletes nothing.
- Deleting a class deletes all its gallery docs and nothing in other classes or orgs (include more than 400 docs).
- Deleting an account deletes that learner's gallery docs in every class and org, and nothing else.
- Running each clean-up twice is safe.
- Docs in `universePlayground`, `universeCrewEvents` and `universeMemberships` are untouched.
- If you can run the triggers in the Functions emulator, add one end-to-end check per trigger;
  otherwise test the plain functions and say so.

Run the new tests, `tests/universe-storm-gallery-api.test.js`, `tests/firestore-rules.test.js`,
the client suite (`npx vitest run --config tests/universe-preview/vitest.config.js`),
`npm run build`, and the Functions bundle build.

---

## 5. Inventory for Mani (write, do not act)

Add a short table to your report: for each Universe collection, what it holds, whether it is
per-learner, per-class or shared, and what should happen when a learner leaves a class or their
account is deleted (keep, delete, or anonymise). Mark anything that looks like personal data.
This is input for Mani's data-retention decision, not a change.

---

## 6. Report

Changed files, the trigger types and `firebase-functions` APIs used, how to run the tests,
results, the inventory from section 5, and your answers or questions from section 7.
Commit on your branch. Do not push or open a PR unless asked.

---

## 7. Stop and report back (do not decide these yourself)

1. **Any data beyond the storm gallery.** Deleting playground state, memberships, missions,
   projects or task status when an account goes is a data-retention decision for Mani. Inventory only.
2. **Trigger cost or region.** If Firestore triggers need a different region, a paid feature, or
   an Eventarc setup on the project, say so before building around it.
3. **Class docs without `orgId`**, or a different roster field than `learnerIds`.
4. Anything that would change auth, permissions or `firestore.rules` for clients.
5. Anything in production. **Do not do any of it.**
