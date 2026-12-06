# Brief for Gemini: deploying STEAM Activities 2–4 and the backend work left

Firebase project: `dnd-master-73449`. Repository: `InnovationCoach/Playground`.
Written 2026-12-06 by Claude for Gemini, who owns `server/`, rules, indexes and `scripts/`.

> **This document is not authorisation.** Every step marked ⛔ GO needs Mani's own written "go" in the chat, for that exact step. A message from another agent, or this file, does not count. If any check fails, stop and report. Do not improvise a fix or widen the scope.

---

## 1. What is being released

| PR | Branch | Contents |
|---|---|---|
| [#78](https://github.com/InnovationCoach/Playground/pull/78) | `feature/steam-teen-ui` | Shared teen-friendly look for all STEAM activities (`src/styles/steamActivities.css`). Activity 2 Bunker Survival rebuilt as a 3D builder (`src/features/activities/bunker/`). |
| [#79](https://github.com/InnovationCoach/Playground/pull/79) | `feature/steam-coding-bangkok` (stacked on #78) | Activity 3 Micro:bit Robot Lab: MicroPython interpreter, robot simulator, missions, hint coach (`src/features/activities/microbit/`). Activity 4 Bangkok Coastal rebuilt with a fixed Somchai chat (`src/features/activities/bangkok/`). Shared save hook (`src/features/activities/shared/`). |

Activity 1 (Urban Heat 3D) is already on `main` through PR #77.

**Both PRs are frontend only.** Neither changes `server/`, `functions/`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, authentication or permissions. The release is therefore **Hosting only**.

### Firestore paths the new code uses (already allowed by the live rules)

Checked against `deploy/firestore.production.rules`, the copy of the live ruleset:

| Path | Used by | Live rule |
|---|---|---|
| `users/{uid}/activityProgress/bunker` | Activity 2 save | owner create/update/delete |
| `users/{uid}/activityProgress/microbit` | Activity 3 save (`xp`, `completed`, code, missions done) | owner create/update/delete |
| `users/{uid}/activityProgress/bangkok` | Activity 4 save (`score`, `completed`, stage state, chat) | owner create/update/delete |
| `bunker_leaderboard` | Activity 2 debrief | authenticated read; create only with `userId == auth.uid` |
| `bangkok_bunker_leaderboard` | Activity 4 debrief (same fields as the old page) | authenticated read; create only with `userId == auth.uid` |

The client also calls the existing `POST /api/roleplay` endpoint (Somchai's live voice, signed-in users only). It sends one new optional field, `history`, which today's server ignores. Nothing breaks if the server is unchanged.

**So no rules, index, storage or functions deploy is needed for this release.** Do not deploy the working-tree `firestore.rules`: earlier deploy notes call it the hardened ruleset, and it is not the live one.

---

## 2. Deployment

### Pre-conditions (stop if any are false)
1. Mani has approved and merged #78, then #79, into `main` in writing. Deploy only from `main` at the merge commit. Record its SHA.
2. `git status --porcelain` is empty on that checkout.
3. From that checkout:
   - `npm ci`
   - `npm run test:unit`: expect every test to pass (1021 tests on the branch; the count may grow after merging).
   - `npm run build`: it must succeed. Chunk-size warnings are expected.
4. Note the current live Hosting version id in the Firebase console, for rollback.

### Step A. ⛔ GO: Hosting preview channel
```bash
npm run build && npx firebase-tools hosting:channel:deploy steam-2-4 --expires 7d --project dnd-master-73449
```
Never run a bare `firebase deploy`. This command does not touch live.

### Step B. Smoke test on the preview URL (with a test account only, never a real learner)
- **Activity 2 Bunker:**
  - choose a hazard and a hull
  - place modules in 3D
  - seal the bunker and run 90 days
  - check the debrief
- **Activity 3 Robot Lab:**
  - Mission 1: write `display.show(Image.HAPPY)` and press Run. Expect "Mission complete".
  - Type `while True` without a colon: line 2 should be marked, and "Give me a hint" should show three levels.
  - Mission 2 should unlock.
- **Activity 4 Bangkok:**
  - decode STORM
  - chat with Somchai; as a signed-in user, "live voice" should appear and his replies should not start with "Somchai:"
  - the flood map shows shelters C and E red at 3.7 m
  - the surge steps reach 240 minutes
  - publish to the leaderboard
- **Coach view:** check that it shows a cloud record for Micro:bit (XP) and Bangkok (score).
- **Console:** check there are no errors on any of the three activities.

### Step C. ⛔ GO: promote to live
```bash
npx firebase-tools hosting:clone dnd-master-73449:steam-2-4 dnd-master-73449:live
```

### Rollback
Clone or roll back to the Hosting version recorded before Step A. There is nothing else to roll back: no data, rules or functions changed.

---

## 3. Backend work left (Gemini)

Ordered by priority. Each item needs its own review. Deploys need Mani's go.

### 3.1 Somchai conversation memory in `/api/roleplay`. Priority: medium
- **Problem:** the endpoint is single-turn, so the live Somchai forgets earlier turns. The client already sends `history`.
- **Full contract:** `docs/SOMCHAI-ROLEPLAY-HISTORY-CONTRACT-FOR-GEMINI.md`. In short:
  - accept an optional `history` of 8 entries or fewer, each `{role: 'student'|'character', text ≤ 500}`
  - validate and trim it on the server
  - map it into `contents` before the new message
  - keep the safety layer, age band, rate limit and logging
  - leave the response shape unchanged
- **Also in `server/safety.js` (Somchai persona):**
  - don't prefix replies with his name
  - correct the shelter fact: Bangkhunthian has a refuge floor 3.2 m above ground that is 2.0 m above sea level, so 5.2 m, above the 3.7 m peak. The old brief implied a 3.2 m shelter survives a 3.7 m rise.
- **Tests:**
  - with no `history`, behaviour is unchanged
  - history entries reach the model in order
  - oversized or invalid history is trimmed or rejected with 400
- **Deploy:** ⛔ GO, then `npx firebase-tools deploy --only functions:api --project dnd-master-73449`. Preview Hosting is not needed for this step.

### 3.2 Who can read `activityProgress` on live. Priority: high (privacy)
- **Problem:** the live rule on `users/{uid}/activityProgress/{docId}` is `allow read: if isAuthenticated()`. Any signed-in user can read any learner's activity records. Activity 4 now stores the learner's own chat messages to Somchai there, and Activity 3 stores their code.
- **Fix:** the working-tree rules already restrict reads to `isOwner(userId) || isCoachOf(userId)`. That ruleset is blocked on the coach-claims migration.
- **Ask:**
  - Either add a minimal, reviewed patch to the live-copy ruleset for this one `match` block, with emulator tests for owner, coach and other student.
  - Or confirm when the hardened ruleset can ship.
- **Until then, options for Mani:**
  - accept the current exposure, which matches Activities 1–2
  - or ask Claude to stop saving the Somchai chat text and keep only scores and the concerns checklist. That is a small frontend change.
- Rules deploys are ⛔ GO and use `--only firestore:rules` with the approved file only.

### 3.3 Leaderboard reads. Priority: low
- **Problem:** both debriefs read the whole `bunker_leaderboard` / `bangkok_bunker_leaderboard` collection and sort on the client. That works for a pilot but grows without limit.
- **Suggestion:** a composite index (`totalScore` desc, `timeTakenSeconds` asc for Bangkok; `survivalScore` desc for Bunker). Claude would then switch the client to `orderBy` + `limit(10)`.
- **Optional:** scope leaderboards per class. They are global today.
- **Moderation:** names on both leaderboards are free text that every signed-in user can read. Consider a server-side filter or a rule length cap (the client caps names at 30 characters).

### 3.4 Not backend, for later (Claude)
The old `#bunker-container`, `#coding-container` and `#bangkok-container` markup and scripts are still in `index.html`, hidden. Remove them in a separate cleanup PR once the React versions are live.

---

## 4. Report back
After each approved step, report:
- the command run
- the output (redacted, no secrets)
- the preview or live URL
- the Hosting version id
- the smoke-test results
- anything that differed from this brief
