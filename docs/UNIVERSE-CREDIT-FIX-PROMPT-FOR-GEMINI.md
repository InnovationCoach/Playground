# Gemini task: stop PUT /state wiping crew, build and maths credits

Written by Claude on 2026-12-04 at Mani's request ("ask Gemini to fix the credit").
Read AGENTS.md first. Its rules apply in full: no deploys, no production data, nothing merged.

## Where to work

The shared folder `/Users/admin/Desktop/Saving_app/HearIsland` is in use by Claude on
`feature/universe-comic-art`, with uncommitted work. **Do not switch branches there and do not touch
those files.** Make your own worktree instead:

```bash
cd /Users/admin/Desktop/Saving_app/HearIsland
git fetch origin
git worktree add .gemini/worktrees/crew-relay-credits backend/universe-crew-relay
cd .gemini/worktrees/crew-relay-credits
npm ci
```

Work only on `backend/universe-crew-relay` (PR #58, base `feature/universe-cinematic-visuals`).

## The bug

`PUT /api/universe/playground/state` in `server/routes/universePlayground.js` (around line 419–447)
clamps the incoming `credits` to:

```
prevCredits + newlyAddedGoalRewards + sparkCredits + aidCredits
```

Three client features also add credits, and none of them is in that allowance:

| Feature | Client code | Credits | State change that proves it |
| --- | --- | --- | --- |
| Crew mission first win | `crewMissions.js` `recordCrewResult` (around line 298) | `CREW_CREDITS[tier]`: 30, 40, 50 or 60, by the galaxy's rank | `crewMissions[id].status` becomes `'success'` when it was not before |
| Mission 3D build | `missionBuilds.js` `markMissionBuilt` (line 116) | `BUILD_CREDITS` = 15 | `crewMissions[id].built` becomes `true` when it was not before |
| Maths Lab solve | `mathsChallenges.js` `solveChallenge` (line 270) | `MATHS_CREDITS` = 20 each | a new id appears in `mathsSolved` |

So the server cuts those credits off, the client takes the server's `credits` on merge
(`playgroundModel.js` `mergeRemotePlaygroundState`), and the learner loses them for good.

## The fix

Follow the goal-reward pattern that is already there: compare `existing` with `clean` and allow an
increase only for items that are newly recorded **and valid**.

1. **Crew wins.** For each mission id in `clean.crewMissions` whose status is `'success'` while
   `existing.crewMissions[id]?.status !== 'success'`, allow `CREW_CREDITS[tier]`. Only count ids that
   are real crew missions. Get the tier from the mission's galaxy, the same way the client does
   (`missionById(id).galaxyId` → `galaxyInfo(galaxyId).tier`). An unknown id allows 0.
2. **Builds.** For each mission id where `clean.crewMissions[id].built === true` and
   `existing.crewMissions[id]?.built !== true`, allow `BUILD_CREDITS`, but only if that mission is (or
   is becoming) `'success'`. A build is only possible after a win.
3. **Maths.** For each id in `clean.mathsSolved` that is not in `existing.mathsSolved` and is a real
   challenge id in `MATHS_CHALLENGES`, allow `MATHS_CREDITS`. Unknown ids allow 0.
4. Add the three sums to `maxAllowedCredits`.

**Import the amounts and lookups from the client modules** (`CREW_CREDITS`, `missionById`,
`galaxyInfo`, `BUILD_CREDITS`, `MATHS_CREDITS`, `MATHS_CHALLENGES`), the way the route already imports
`GOAL_REWARDS`. Do not copy the numbers into the server. If one of those modules cannot be imported
on the server (for example because it pulls in React or browser code), say which one and stop; do not
change client code. Claude will split out a plain data module.

Keep everything else about the clamp as it is: a lower value still wins, credits never go below 0,
and anything not listed above is still capped.

## Tests (emulator only, a demo-* project)

Add cases to the existing playground API tests:

- A first crew win on Lyra Spiral (rank 1) keeps +30; on Helix Rift (rank 4) keeps +60.
- A second win on the same mission adds nothing.
- `built: true` after a win keeps +15; `built: true` with no win keeps nothing.
- Two new valid `mathsSolved` ids keep +40; an unknown id keeps nothing; a repeated id keeps nothing.
- A forged jump (for example +500 with no matching state change) is still clamped.
- Combining a goal, a crew win, a build and a maths solve in one PUT keeps the exact sum.

Then run:

```bash
npx vitest run --config tests/universe-preview/vitest.config.js
npm run build
```

plus `tests/universe-playground-api.test.js`, `tests/universe-crew-relay.test.js` and
`tests/firestore-rules.test.js` through the emulator.

## When you finish

- Commit on `backend/universe-crew-relay` and push that branch so PR #58 updates. Do not merge
  anything, do not deploy, and leave `UNIVERSE_CREW_RELAY` off outside your emulator.
- Report: the files changed, the diff of the clamp, the test results, and anything you could not do.
- Remove nothing from the shared folder. Leave your worktree in place and say where it is.
