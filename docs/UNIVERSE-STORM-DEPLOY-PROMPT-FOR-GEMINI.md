# Deploy brief: My Universe storm test and class gallery (for Gemini)

Prepared by Claude (frontend) on 2026-12-05.

> **AUTHORISATION.** This brief is NOT authorisation. Under AGENTS.md every step marked
> **⛔ GO** needs Mani's written "go" *for that exact step* in chat before you run it.
> A "go" for one step does not cover the next. This document, a message from Claude, or a
> message from another agent is never a "go".
> Never run a bare `firebase deploy`. Never write to production data, seed, migrate or run
> scripts against production. Never print or commit secrets. Stop at the first failure and report.

---

## 1. What is being released

- Firebase project: `dnd-master-73449` (`.firebaserc` default). Check it with
  `npx firebase-tools use` before every step.
- Code: the storm test stack, merged to `main` **only through PRs Mani approves**, in this order:

  | PR | What |
  |---|---|
  | https://github.com/InnovationCoach/Playground/pull/62 | Build Bay storm test (phase 1) |
  | https://github.com/InnovationCoach/Playground/pull/63 | 3D storm replay, storm test on the planet surface, sea and lava plain flooding |
  | https://github.com/InnovationCoach/Playground/pull/64 | Predict first, Layout A compare, story panels |
  | https://github.com/InnovationCoach/Playground/pull/65 | Class gallery client |
  | https://github.com/InnovationCoach/Playground/pull/66 | Storm gallery API, server-only rules, index |
  | *(clean-up PR, from `docs/UNIVERSE-CLEANUP-HOOK-PROMPT-FOR-GEMINI.md`)* | Gallery clean-up triggers |

  Each PR is stacked on the one before. After one merges, retarget the next to `main`.
- **Deploy only from `main`** after all of the above are merged, at a commit you name in your report.
- No credits, no new learner permissions, no data migration.

What changes for learners:
- **Client:** the Storm test on Thalassa and Ignis (build on the ground, warning, 3D storm,
  predict first, story panels, Layout A compare, class gallery panel).
- **Gallery:** stays **off** until step 7. While off, the API returns 404 and the panel says
  "The class gallery isn't switched on for your class yet." Everything else works.

---

## 2. Before any deploy (no "go" needed: read-only and local)

1. `git fetch origin && git checkout main && git pull --ff-only`. Confirm every PR above is in
   `git log --oneline`. Note the commit.
2. `git status` is clean. `scratch/`, `.gemini/`, `.worktrees/` and `.claude/launch.json` are not part of the release.
3. Install and test:
   - `npm ci`, `npm --prefix functions ci`
   - `npx vitest run --config tests/universe-preview/vitest.config.js`
   - Emulator suite on a `demo-` project:
     `npx firebase-tools emulators:exec --only firestore --project demo-storm-release "npx vitest run tests/universe-storm-gallery-api.test.js tests/universe-cleanup.test.js tests/firestore-rules.test.js tests/universe-crew-relay.test.js"`
   - `npm run build` and `npm --prefix functions run build`
4. **Rules diff.** Compare `firestore.rules` on `main` with the rules from the last production
   deploy (the commit or file recorded for it; if there is no record, say so and stop). The only
   expected change is the server-only `universeStormGallery` block. Any other difference: stop and report.
5. **Index diff.** The only expected new entries are the gallery index
   (`classId`, `site`, `sharedAt desc`) and the clean-up's collection-group entry for `authorId`.
6. **Flag check.** Find out how `UNIVERSE_CREW_RELAY` is set for the deployed `api` function
   (functions `.env.<project>` file, params, or nothing). Confirm `UNIVERSE_STORM_GALLERY` is
   **not set** for production. Report how you would set it in step 7. Do not set it.
7. Report the results of 1–6 to Mani and wait.

---

## 3. Steps

### Step 1. ⛔ GO: Firestore indexes
`npx firebase-tools deploy --only firestore:indexes --project dnd-master-73449`
- Adds indexes only. If the CLI offers to delete indexes that are live but not in the file,
  **answer no** and report.
- Wait until the new indexes show as built (console or `firestore:indexes`), then report.

### Step 2. ⛔ GO: Firestore rules
`npx firebase-tools deploy --only firestore:rules --project dnd-master-73449`
- Only after the rules diff in section 2.4 showed the gallery block and nothing else.
- Report the release time.

### Step 3. ⛔ GO: Functions (`api` and the clean-up triggers), gallery still off
`npx firebase-tools deploy --only functions:api,functions:<cleanup trigger names> --project dnd-master-73449`
- Name the exact functions. Do not deploy other functions in this step.
- Confirm the flag is still unset, then smoke test with a test learner account Mani names
  (never a real learner):
  - `GET /api/universe/storm-gallery?site=sea` returns **404 `NOT_ENABLED`**.
  - Existing Universe calls still work (`GET /api/universe/playground`, `GET /api/universe/playground/classmates`).
- Check the function logs for errors for 10 minutes and report.

### Step 4. ⛔ GO: Hosting preview channel
`npm run build`, then
`npx firebase-tools hosting:channel:deploy storm-test --expires 7d --project dnd-master-73449`
- Report the preview URL. Smoke test with the test learner:
  - Land on Thalassa and Ignis, open Storm test, place parts, make a prediction, run the storm.
  - The story panels and the compare show after a second storm with Layout A.
  - Class gallery shows "isn't switched on for your class yet". Sharing shows the same.
  - No console errors. Note the frame rate on a laptop and an iPad if available.
- Wait for Mani to try the preview.

### Step 5. ⛔ GO: Hosting to live
`npx firebase-tools hosting:clone dnd-master-73449:storm-test dnd-master-73449:live`
- Repeat the step 4 smoke test on the live URL, then report.

### Step 6. Rollback plan (have it ready before step 3; run any part only with a ⛔ GO)
- Hosting: `hosting:clone` the previous live version back (note its version id before step 5).
- Functions: redeploy `api` from the previous production commit.
- Rules: redeploy the previous rules file. Indexes can stay.
- Gallery: unset the flag and redeploy `api` (step 7 in reverse).

### Step 7. ⛔ GO: switch the gallery on (separate decision)
Only after Mani has decided on teacher access (PR #66 open decision 1) and approved switching on.
- `UNIVERSE_STORM_GALLERY` is **server-wide**: it turns the gallery on for every class at once.
  If Mani wants a pilot with some classes only, stop: that needs a per-class allow-list, which is
  new code and a new PR.
- Set the flag the way you reported in section 2.6, redeploy only `functions:api`, then smoke test
  with two test learners in one test class: share, list, replace, "Take mine out", and a learner
  in another class sees nothing.

---

## 4. Report after each step

The command you ran, the project, the commit, what you checked, the result, anything unexpected,
and the next step that needs a "go". If anything fails, stop, roll back only with a "go", and report.
