# My Universe Season 2 reset: server contract (for Gemini)

Status: app side built on `feature/universe-season2-reset`. Server side not started.
Mani's decision (2026-12-15): everyone starts My Universe again, including submitted missions, coach reviews and earned skills. Old records are archived or hidden, **never deleted**.

This document does not authorise a merge, deploy, production script or production data change. Each needs Mani's written go.

## Why a wipe is not enough
`mergeRemotePlaygroundState` joins the device copy with the server copy. With an old device and a wiped server, old crew wins, journey and maths return, and the next PUT saves them back. So both sides carry a season number.

## What the app now does
- `UNIVERSE_SEASON = 2` is in `shared/universe/constants.js`. Import it; do not copy it.
- The season is **beside** the state, never inside it. `initialPlaygroundState()` is shared with the server, and `universe.js` spreads it under existing records, so a season inside it would mislabel old records.
- `GET /api/universe/playground` must return top-level `season`. Unless it equals `UNIVERSE_SEASON`, the app ignores the state and sends no playground saves, aid or weekly events.
- `PUT /state`, `POST /aid` and `POST /weekly-event` send top-level `season: 2`.
- Season 2 uses new device keys. Only comfort settings (`journey.accommodations`) are copied from the old device record.

## Server work

### 1. One season-aware loader, used everywhere
Add a helper for `orgs/{orgId}/universePlayground/{uid}`. In one transaction, when the stored `season` is not 2 (missing means 1):
1. Copy the full record to `orgs/{orgId}/universePlaygroundArchive/{uid}_s1`, with `archivedAt`. Create only; never overwrite an existing archive.
2. Replace the live record with a fresh state: 100 credits, an **empty** `creditLedger`, no skills, facilities, missions or history, week 1, and `season: 2`.
3. Keep only `stewardLabel` and `journey.accommodations`.

Do not build the fresh record with `preserveServerFields(existing, ...)`: it keeps the old ledger, skills, facilities and history.

Use the helper in every path that reads or writes the record: all `universePlayground.js` routes, and the AI-approval path in `universe.js` (`pgRef`, including the read before evaluation). `sanitizePlaygroundState` drops unknown fields, so every write must set `season: 2` again.

Classmate routes (`/classmates`, `/visit/:peerId`, `/aid` to a peer): treat a classmate whose record is not yet on season 2 as having no outpost. Do not reset another learner's record from someone else's request.

### 2. Refuse old tabs
When season 2 is on, every playground write without `season: 2` returns `409 SEASON_OUTDATED` and changes nothing. Check this before loading or resetting the record. The old app ignores a failed save, so learners in an old tab must reload.

### 3. Missions, reviews and drafts
Records stay where they are and are hidden by date:
- Learner history and coach queue queries on `missionSubmissions`: add `createdAt >= seasonStart`. They already order by `createdAt`; confirm the existing indexes cover it.
- `missionSubmissionLocks`, `missionDrafts` and `universeTaskStatus` have fixed ids. Treat any from before the season start as absent, so attempt counts restart at 1, earlier approvals do not block a new submission, and old drafts do not load. Archive a fixed-id record before its first season 2 overwrite.
- Reject `previousSubmissionId` when it points to a season 1 submission.
- Coaches cannot review a season 1 submission after the reset. Pending ones leave the queue.
- Keep audit logs unchanged.

### 4. Other learner work
- Storm Gallery: hide entries from before the season start. Exclude them from `cleanup.js` deletion, or copy them to an archive first.
- `universeProjects` and learner-generated `universeMissions`: hide those from before the season start.
- Keep accounts, memberships, classes, coach-made worlds and `universeConfig`.

### 5. Switch
- `UNIVERSE_SEASON_2_STARTS_AT` (ISO time). Unset, invalid or in the future: current behaviour, and GET returns no `season` or `season: 1`.
- Fix it once live. Moving it later would hide new work.

### 6. Firestore rules
Deny all client access to `universePlaygroundArchive`.

### 7. Task 6
Crew sessions and `/crew/evaluate` must use the same season-aware loader.

## Tests needed (emulator, made-up learners)
1. Old record, first GET: archived in full, fresh state, empty ledger, comfort settings kept.
2. Two first GETs at once: one archive, one reset.
3. Old tab PUT, aid and weekly event: 409, record unchanged.
4. Old device and new server through the real merge: nothing returns.
5. A season 1 mission win earns credits again once in season 2, and only once.
6. Old approved mission: can be submitted again as attempt 1; the old one is absent from learner history and the coach queue.
7. AI approval as a learner's first season 2 action: old skills do not return.
8. Classmate not yet reset: shown without an outpost; their record is untouched.
9. Switch unset: all existing tests pass unchanged.
10. Restore: an archived record can be put back (emulator script only).

## Release order (each step needs Mani's go)
1. Take a Firestore export as a second backup.
2. Deploy the server with the switch unset. Check nothing changed.
3. Outside class time, set the start time and redeploy the server.
4. Release Hosting straight after. Between steps 3 and 4, learners on the old app cannot save.
5. Check with a test learner, then tell coaches.

If Hosting went first, the app would stay on the device only and leave old server records alone, but progress would not follow learners between devices until the switch is on.

## SPARK goal credits (Mani's decision, 2026-12-15)
Only SPARK goals achieved after the reset earn the 50 credits. This is done in the app:
- `stampAchievements` in `goalPlan.js` records `achievedAt` the first time a goal is achieved. Dating starts with this release.
- Goals with no date, or `achievedAt: 0`, were achieved earlier and are never sent in `syncedSparkGoalIds`. Reopening and finishing one again earns nothing.

Server: the fresh record starts with an empty `syncedSparkGoalIds` and an empty `creditLedger.spark`. No other change is needed. As today, the server trusts the goal ids the app sends, so this is not protection against a modified app.
