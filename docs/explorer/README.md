# SPARK Explorer (ages 11–14)

Branch `feature/explorer-experience`, cut from the approved baseline `ad0b9d1`. Not merged, not deployed.

| File | What it holds |
| --- | --- |
| [AUDIT-AND-DESIGN.md](AUDIT-AND-DESIGN.md) | The audit and the approved design |
| [BRIEF-AND-APPROVAL.md](BRIEF-AND-APPROVAL.md) | The master prompt and the owner's approval |
| [BACKLOG.md](BACKLOG.md) | EXP-001 to EXP-006: what is done, what is left, who owns it |
| [ACCEPTANCE-AND-TESTS.md](ACCEPTANCE-AND-TESTS.md) | Acceptance criteria and the test results |
| [ARTWORK-SPEC.md](ARTWORK-SPEC.md) | The final artwork specification, for ChatGPT |
| [handoffs/CODEX-FILE-BOUNDARIES.md](handoffs/CODEX-FILE-BOUNDARIES.md) | Who edits which Explorer files, for Codex to confirm |
| [handoffs/GEMINI-COACH-APPROVAL-DEFECT.md](handoffs/GEMINI-COACH-APPROVAL-DEFECT.md) | The coach approval defect, for Gemini |
| [DAILY-REPORT-2026-12-27.md](DAILY-REPORT-2026-12-27.md) | Daily report |

This folder is product documentation, not a second project tracker. GPT is setting up the repository's governance structure; on 2026-12-27 none was on GitHub yet. GPT may link to these files or move them into it.

## Who gets Explorer

On `feature/explorer-live-contract` (not released), the app asks `GET /api/me` once per sign-in and reads `layoutSelection` (`server/lib/layoutSelection.js`). Explorer shows only when the server chose it for that account on staff-verified evidence, and the app's own age check agrees:

- a verified date of birth giving an age of 11 to 14;
- a verified cohort, or a staff-assigned class whose cohort sits entirely within 11 to 14 (`cohort-wls` does); or
- a staff override, never for a child who is or may be under 11.

**Releasing that branch switches Explorer on for every learner who meets those rules. There is no separate pilot list for real accounts.** A staff override to `existing` keeps one learner on the current layout.

An error, a reply slower than 10 seconds, or a missing, unverified or unknown answer keeps the current layout. A late answer is used the next time the learner opens My Dashboard, so the page never changes while they are using it.

## Edmentum

My Quest shows the learner's own Edmentum courses under their projects. `GET /api/edmentum/student/dashboard` answers `not_connected` until the learner is registered in Edmentum and their account is matched, and the section stays hidden until then. No release is needed when learners are registered later. `useLinkedCourses()` holds the rule for Explorer and Skyline.

## The pilot switch

`pilotContract()` in `src/features/lowerSecondary/layoutSelector.js` turns it on only when all three are true:

1. the page is connected to the local Firebase emulators;
2. the app was started with `VITE_EXPLORER_PILOT_UIDS`, a comma-separated list of account ids;
3. the signed-in account is a student and is in that list.

It cannot be opened by a link, a coach or a learner. It works without the server's answer, for made-up accounts only.

To try it with made-up accounts, start and seed the emulators, then:

```
VITE_API_MODE=live VITE_EXPLORER_PILOT_UIDS=<seeded learner id> npm run dev
```

Open the app with `?emulators=1` and sign in as that learner. `VITE_API_MODE=live` makes the app use the local test server; without it the emulator build answers with sample data and coach feedback never appears.
