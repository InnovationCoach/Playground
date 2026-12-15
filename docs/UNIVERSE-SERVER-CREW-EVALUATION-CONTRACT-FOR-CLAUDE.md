# My Universe: Server-Authoritative Crew Evaluation & Vote Counting Contract (for Claude)

Status: **design proposal (Step 5 / Task 6 — revised 2026-12-15)** · Written by Gemini · No server code or deploy yet.

Per `AGENTS.md`, Gemini owns `server/`, Firestore/Storage rules, indexes, and `scripts/`. This document is a contract for Claude (client) and Mani (approval) before implementation begins.

---

## 1. Goal & Security Model

Today, in live crews (`server/routes/universeCrew.js`), the captain's device computes `evaluateCrewMission(...)`, tallies `story-vote` events via `tallyVotes(...)`, and broadcasts `result` / `session.storyState`. A modified browser on the captain's device could fabricate a win, fake a vote outcome, or claim crew credits without solving the tasks.

Step 5 moves three authorities to the server:
1. **Crew mission evaluation** (`evaluateCrewMission` + deterministic `aiReports`)
2. **Crew win credit awards** (`creditLedger.crewWins`, 30 / 40 / 50 / 60 credits once per learner per mission), using the same Season 2 loader (`loadOrResetPlaygroundState` / `ensurePlaygroundSeasonInTransaction`)
3. **Shared story decision vote tallying** (`story-vote` storage + `tallyVotes`)

**Important limit of Phase 1 (transparent threat model):**
Today the task answer keys (`answer`, `correct`, `slip`) ship inside the client bundle (`src/features/universe/playground/crewMissions.js`). Server scoring alone therefore **prevents fabricated results, credit inflation, and captain tampering with teammates' submissions**, but does not stop a modified browser from reading the bundled answer keys and submitting them. Moving answer keys off the client is documented as **Phase 2** below (not built now).

---

## 2. Shared Evaluation Kernel (Single Source of Truth)

Today `server/routes/universePlayground.js` already imports `CREW_CREDITS`, `CREW_GALAXIES`, `galaxyInfo`, and `missionById` from `src/features/universe/playground/crewMissions.js` (pure ESM, no React).

To guarantee zero drift between client practice feedback and server scoring:
- Create **`shared/universe/crewEvaluator.js`** with pure, unchanged copies of:
  - `CREW_ROLES`, `CREW_GALAXIES`, `CREW_CREDITS`, `CREW_MISSIONS`
  - `aiReports(mission, crew, attempt)`
  - `checkCrewTask(task, raw)`
  - `evaluateCrewMission(mission, crew, answers, reviews, reports, fixes)`
  - `tallyVotes(options, votes, captainId)`
- Add parity tests in `shared/universe/tests/crew-evaluator.test.js` proving `shared/universe/crewEvaluator.js` and the existing client exports produce identical outputs across all 4 missions, all 7 roles (including `medic`), AI slip catches, bad fixes, wrong flags, ties, and non-voters.
- Claude switches the client imports in `src/` to `shared/universe/crewEvaluator.js` in a separate PR once the shared module PR merges.

---

## 3. Per-Member Answer Submission & Server-Evaluated Results (Phase 1)

All endpoints live under `/api/universe/crew` behind the existing `universeTransportGuard`, `requireUniverseAuth`, `X-Universe-Contract-Version`, Season 2 write checks, and relay enablement (`UNIVERSE_CREW_RELAY` / `UNIVERSE_CREW_RELAY_CLASSES`). Gated behind `UNIVERSE_SERVER_CREW_EVAL=on` during rollout.

### Storage (server-only)
- Collection: `orgs/{orgId}/universeCrewSessions/{crewId}`
- Firestore rules: **deny all client read/write** (`allow read, write: if false;`).
- TTL: `expireAt = now + 2 hours`.
- Stores minimal privacy-safe state (UIDs + `First L.` steward labels only; no emails or full surnames):
  - `orgId`, `classId`, `crewId`, `captainUid`, `missionId`, `storyId`, `attempt`
  - `roster`: `{ [roleId]: { kind: 'learner'|'remote'|'classmate'|'ai', userId?: string } }` (all 7 roles)
  - `answersByRole`: `{ [roleId]: { submittedByUid, submittedAt, answers: { [taskId]: string } } }`
  - `aiCheck`: `{ submittedByUid, reviews: { [taskId]: 'ok'|'flag' }, fixes: { [taskId]: string } }`
  - `evaluation`: server-computed `{ success, roles }` once complete
  - `decisions`: `{ [decisionId]: { options, openedAt, deadlineAt, votes: { [uid]: optionId }, resolved? } }`

### Per-Member Answer Submission: `POST /api/universe/crew/sessions/:crewId/answers`
- **Every remote crewmate submits ONLY their own role's answers from their own authenticated account.** The captain never submits another learner's answers.
- Request body:
  ```json
  {
    "contractVersion": "1.0.0",
    "season": 2,
    "missionId": "crew-storm-shelter",
    "attempt": 0,
    "roleId": "medic",
    "answers": { "medic-1": "7", "medic-2": "216" }
  }
  ```
- Server validation:
  1. Verifies `caller.uid` is the verified member assigned to `roleId` in `session.roster` (rejects with `403 FORBIDDEN` if another member or the captain tries to submit for someone else's role).
  2. Accepts ONLY task IDs belonging to `roleId` (`${roleId}-1`, `${roleId}-2`).
  3. Stores `answersByRole[roleId]` in the session doc (scoped to the current `attempt`).
  4. Returns `{ ok: true, roleId, submittedRoles, pendingRoles }`.

### Crew Evaluation & Credit Award: `POST /api/universe/crew/sessions/:crewId/evaluate`
- Requires `Idempotency-Key` header.
- Called by the captain (or triggered automatically when the final role submits) once every human role in `session.roster` has submitted its own answers (any open role is filled by AI; if a remote member drops out, the captain drops them so AI takes their role before evaluating).
- Request body carries only the crew's AI-check review inputs (`reviews`, `fixes`) — **never** other remote learners' `answers` and **never** client-computed `reports` or `result`:
  ```json
  {
    "contractVersion": "1.0.0",
    "season": 2,
    "missionId": "crew-storm-shelter",
    "attempt": 0,
    "reviews": { "scientist-1": "ok", "scientist-2": "flag" },
    "fixes": { "scientist-2": "1" }
  }
  ```
  *(If Mani approves server-scoring solo / same-device pass-and-play crews too, same-device `kind: 'learner' | 'classmate'` answers are accepted directly from the single device's authenticated learner alongside `reviews` and `fixes`.)*
- Server execution:
  1. Verifies every `kind: 'remote'` role has a server-stored submission in `answersByRole` authored by that member's verified UID.
  2. Deterministically computes `serverReports = aiReports(mission, crew, attempt)` on the server.
  3. Runs shared `evaluation = evaluateCrewMission(mission, crew, assembledAnswers, reviews, serverReports, fixes)`.
  4. **Authoritative credit award (transactional, Season 2–aware):**
     - Loads each verified human participant's `orgs/{orgId}/universePlayground/{uid}` through the Season 2 loader (`ensurePlaygroundSeasonInTransaction` / `loadOrResetPlaygroundState`).
     - If `evaluation.success === true` and `missionId` is not yet in `creditLedger.crewWins`, appends `missionId`, adds `CREW_CREDITS[tier]` (30 / 40 / 50 / 60), and records `crewMissions[missionId]` with `season: UNIVERSE_SEASON`.
  5. Writes a server-stamped `result` event to `orgs/{orgId}/universeCrewEvents` addressed to all remote crewmates (`serverEvaluated: true`).
- Response (`200 OK`): `{ ok: true, serverEvaluated: true, crewId, missionId, attempt, evaluation, creditsAwarded, firstWin }`.

---

## 4. Server-Counted Story Decision Votes

1. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/open`** (captain only)
   - Body: `{ contractVersion, season, missionId, storyId, memberUids, options, timeoutSeconds }`
   - Validates `memberUids` are verified classmates in the captain's enabled class (max 6 crewmates + captain = 7 total) and `options` has 2–3 safe IDs.
   - Writes `openedAt` and `deadlineAt` and returns `{ ok: true, decisionId, openedAt, deadlineAt }`.
2. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/vote`** (any verified member of `crewId`)
   - Body: `{ contractVersion, season, storyId, optionId }`
   - Inside a Firestore transaction: verifies `caller.uid` is in `memberUids`, decision is open (`now <= deadlineAt` and unresolved), `optionId` is valid, and records `votes[caller.uid] = optionId` (one vote per verified UID).
   - Auto-resolves via shared `tallyVotes(options, votes, captainUid)` when all active members have voted and emits a server-stamped `story-decision-resolved` relay event.
3. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/tally`**
   - Idempotent: returns existing `resolved` outcome if already tallied.
   - Otherwise resolves once `now >= deadlineAt` (or earlier only if permitted by Mani's early-close decision below), writes `resolved`, and emits `story-decision-resolved`.

---

## 5. Relay Limit Rules for the App Side (from Task 5)

Claude's Step 3 and Step 5 client code must follow these rules so a 7-member crew (~11 scenes + 1 vote) stays safely within the server's `30 posts/min/user`, 2-minute event window, 100-event poll cap, and 2 KB `storyState` limit:

1. **Coalesce captain broadcasts:** Never broadcast a `type: 'crew'` snapshot 1-for-1 for every incoming `story-ready` or `story-vote` from 6 crewmates (3 fast scenes would reach `33 posts/min` and trigger `429 RATE_LIMITED`). Keep incoming tallies in captain local state and broadcast `crew` only on scene transitions, vote outcomes, or coalesced at most once per 2 s poll cycle.
2. **Keep `to` at 6 recipients or fewer:** A 7-member crew has 6 non-captain recipients (right at the server's `1..6` limit). Ensure `leave()` and any combined member + pending-invite fanout never exceed 6 UIDs in one event.
3. **Keep `session.storyState` to IDs, counts, and timestamps only:** Never embed full scene text, long history arrays, or display names inside `storyState` so it stays well under the 2 KB (`2048` bytes) server limit (~350–600 bytes typical).
4. **Re-send the snapshot on join / reconnect:** Because `GET /api/universe/crew/events` has a 2-minute window (`EVENT_WINDOW_MS = 120s`), the captain should re-send a `crew` snapshot with current `session.storyState` whenever a late joiner accepts an invite (and optionally every 30–45 s while paused on an active story/decision scene so waking iPads catch up immediately).
5. **Recommended presence interval:** Raising `HEARTBEAT_MS` from `5000` ms to `10000` ms (still >3× inside `PRESENCE_TTL_MS = 35000`) halves baseline presence writes from 12/min to 6/min per learner across school Wi-Fi.

---

## 6. Phase 2 (Later — Not Built Now): Server-Side Answer Keys

To close the remaining client-bundle answer-key gap in a later phase (after Step 5 is live):
- **Server:**
  - Strip `answer`, `correct`, `explain`, and `slip` from any task payload sent to learners; serve sanitized task prompts via `GET /api/universe/crew/missions/:missionId/tasks`.
  - Keep answer keys, tolerances, explanations, and AI slip definitions strictly in server-only modules (never imported into the Vite client bundle).
  - Return per-task feedback, `explain`, and `nudge` from `POST /api/universe/crew/sessions/:crewId/answers` (or `/evaluate`) after submission.
- **Client changes Claude would make in Phase 2:**
  - Remove `answer` / `correct` / `slip` from client-bundled `crewMissions.js` (keep only prompts, hints, units, and visuals, or load sanitized task definitions from the server).
  - Replace local `checkCrewTask` / `aiReports` calls in `CrewDeckModal.jsx` with server responses (keeping an offline/preview fixture fallback only when running the standalone preview app).

---

## 7. Mani's Decisions (Waiting for Mani in Chat)

Please answer these three items in chat before Task E / Step 5 implementation starts:

- Vote timer 45 s, non-voters ignored, captain breaks ties: ☐ yes ☐ change to: ___
- Server-score solo and same-device crews too: ☐ yes ☐ live multi-device crews only
- Captain can close a vote early: ☐ never ☐ only once every *connected* member has voted (Claude's recommendation) ☐ any time
