# Biomechanics: read-only live check (for Gemini)

Mani has chosen the **24-mission robot** as the version of `biomechanics-robotics-2026` that learners get. The app change is on the local branch `feature/biomechanics-guided`. It is **not** part of tonight's release.

**This is a read-only check. Do not write, delete, seed, migrate or deploy anything.** Report counts only, with no learner names, emails or IDs.

## Please report

1. Does `pbl_programs/biomechanics-robotics-2026` exist on live? If so: how many stages and missions, its `status`, `updatedAt`, `authorId`, and whether it has `cohortOverrides`, `deletedAt`, or any added `videos`, `slides`, `quiz` or `contentBlocks`.
2. Does its text match the seeded robotic hand (`src/features/pbl/programs/retiredBiomechanicsHand.js` on the branch, or the older Arduino wording), or has someone edited it? List the fields that differ.
3. How many classes have `programId` set to it, and how many learners are enrolled?
4. How many learners have saved progress for it (`programProgress/biomechanics-robotics-2026`, or the older `activityProgress/pbl-program-biomechanics-robotics-2026`)? How many of those have only missions 1 to 7, and how many have any mission above 7?
5. How many submissions for it are waiting for a coach?

## What the app change does

- An untouched copy of the hand is read as the 24-mission robot. The stored record is not changed.
- A copy a coach edited, archived or put in Trash is left exactly as it is.
- Progress is kept. Learners with ticks from the hand are asked to re-check them once.
- Progress for the robot is saved with `version: 2`, which `isValidProgramProgress` already allows (1 to 10). No rules change is needed.

## Contract question, no change yet

`getAuthorizedCompetenciesForSubmission` in `server/routes/mastery.js` reads competencies from the stored `pbl_programs` record. The hand record has none, so please confirm whether approved Biomechanics work can earn competency credit today. If it cannot, propose a fix for Mani to approve. Do not apply it.

**Stop after the report and wait for Mani's written "go" before any change.**
