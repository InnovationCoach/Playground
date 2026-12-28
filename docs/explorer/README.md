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

## The pilot switch

The Explorer layout is off for everyone. `readLayoutContract()` still returns `null`, so no real account can receive it.

`pilotContract()` in `src/features/lowerSecondary/layoutSelector.js` turns it on only when all three are true:

1. the page is connected to the local Firebase emulators;
2. the app was started with `VITE_EXPLORER_PILOT_UIDS`, a comma-separated list of account ids;
3. the signed-in account is a student and is in that list.

It cannot be opened by a link, a coach or a learner. Real accounts need the server contract in GPT's draft PR 46, whose blockers are still open.

To try it with made-up accounts, start and seed the emulators, then:

```
VITE_API_MODE=live VITE_EXPLORER_PILOT_UIDS=<seeded learner id> npm run dev
```

Open the app with `?emulators=1` and sign in as that learner. `VITE_API_MODE=live` makes the app use the local test server; without it the emulator build answers with sample data and coach feedback never appears.
