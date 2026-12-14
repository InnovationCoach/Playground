# My Universe: Server-Authoritative Crew Evaluation & Vote Counting Contract (for Claude)

Status: **design proposal (Step 5 / Task 6)** · Written by Gemini on 2026-12-14 · No server code or deploy yet.

Per `AGENTS.md`, Gemini owns `server/`, Firestore/Storage rules, indexes, and `scripts/`. This document is a contract for Claude (client) and Mani (approval) before implementation begins.

---

## 1. Goal

Today, in live crews (`server/routes/universeCrew.js`), the captain's device computes `evaluateCrewMission(...)`, tallies `story-vote` events via `tallyVotes(...)`, and broadcasts `result` / `session.storyState`. A modified browser on the captain's device could fabricate a win, fake a vote outcome, or claim crew credits without solving the tasks.

Step 5 moves three authorities to the server:
1. **Crew mission evaluation** (`evaluateCrewMission` + deterministic `aiReports`)
2. **Crew win credit awards** (`creditLedger.crewWins`, 30 / 40 / 50 / 60 credits once per learner per mission)
3. **Shared story decision vote tallying** (`story-vote` storage + `tallyVotes`)

This should land before Universe credits appear on SPARK dashboards or leaderboards.

---

## 2. Shared Evaluation Kernel (Single Source of Truth)

Today `server/routes/universePlayground.js` already imports `CREW_CREDITS`, `CREW_GALAXIES`, `galaxyInfo`, and `missionById` from `src/features/universe/playground/crewMissions.js` (pure ESM, no React).

To guarantee zero drift between client practice feedback and server scoring:
- Extract the pure evaluation kernel into **`shared/universe/crewEvaluator.js`**:
  - `CREW_ROLES`, `CREW_GALAXIES`, `CREW_CREDITS`, `CREW_MISSIONS`
  - `aiReports(mission, crew, attempt)`
  - `checkCrewTask(task, raw)`
  - `evaluateCrewMission(mission, crew, answers, reviews, reports, fixes)`
  - `tallyVotes(options, votes, captainId)`
- Re-export these symbols from `src/features/universe/playground/crewMissions.js` and `src/features/universe/playground/story/storyModel.js` so existing client imports remain unchanged.
- Add parity tests in `shared/universe/tests/crew-evaluator.test.js` proving client and server imports produce identical outputs across all 4 missions, all 7 roles (including `medic`), AI slip catches, bad fixes, wrong flags, ties, and non-voters.

---

## 3. Server-Evaluated Crew Mission Result & Credits

All endpoints live under `/api/universe/crew` behind the existing `universeTransportGuard`, `requireUniverseAuth`, `X-Universe-Contract-Version`, and relay enablement (`UNIVERSE_CREW_RELAY` / `UNIVERSE_CREW_RELAY_CLASSES`). Gated behind `UNIVERSE_SERVER_CREW_EVAL=on` during rollout.

### `POST /api/universe/crew/evaluate`

Requires `Idempotency-Key` header (standard Universe idempotency pattern).

**Request body:**
```json
{
  "contractVersion": "0.1.1",
  "crewId": "crew-abc123",
  "missionId": "crew-storm-shelter",
  "attempt": 0,
  "crew": [
    { "roleId": "engineer", "kind": "learner", "userId": "uid_captain" },
    { "roleId": "medic", "kind": "remote", "userId": "uid_member_2" },
    { "roleId": "scientist", "kind": "ai" }
  ],
  "answers": {
    "engineer-1": "4",
    "engineer-2": "800",
    "medic-1": "7",
    "medic-2": "216"
  },
  "reviews": {
    "scientist-1": "ok",
    "scientist-2": "flag"
  },
  "fixes": {
    "scientist-2": "1"
  }
}
```

**Server validation & execution:**
1. Validates `missionId` in `CREW_MISSION_ID_SET`, `attempt` integer `0..999`, `crew` covers all 7 unique `CREW_ROLE_IDS`.
2. Verifies caller is the `kind: 'learner'` member (or captain) and every `kind: 'remote'` `userId` is a verified classmate in the caller's enabled class(es) (`resolveVerifiedClassmatesForClasses`).
3. **Never trusts client `reports` or `result`:** server computes `serverReports = aiReports(mission, crew, attempt)` directly.
4. Runs `evaluation = evaluateCrewMission(mission, crew, answers, reviews, serverReports, fixes)`.
5. **Authoritative credit award (inside a Firestore transaction):**
   - When `evaluation.success === true`, for each verified human participant (`caller.uid` plus verified `kind: 'remote'` members):
     - Checks `orgs/{orgId}/universePlayground/{uid}` `creditLedger.crewWins`.
     - If `missionId` is not yet in `creditLedger.crewWins`, appends `missionId`, increments `credits` by `CREW_CREDITS[tier]` (30 / 40 / 50 / 60), and records `crewMissions[missionId]` (`status: 'success'`, `rolesWon`, `wonAt`).
     - Otherwise awards `0` additional credits (`firstWin: false`), while still updating `rolesWon` / `attempts`.
6. **Live crew fanout:** If `crew` has remote classmates, the server writes a server-stamped `result` event to `orgs/{orgId}/universeCrewEvents` addressed to the remote members' UIDs with `{ crewId, missionId, attempt, evaluation, serverEvaluated: true }`.

**Response (`200 OK`):**
```json
{
  "ok": true,
  "serverEvaluated": true,
  "crewId": "crew-abc123",
  "missionId": "crew-storm-shelter",
  "attempt": 0,
  "evaluation": {
    "success": true,
    "roles": [
      { "roleId": "engineer", "kind": "learner", "ok": true, "tasks": [...] }
    ]
  },
  "creditsAwarded": 30,
  "firstWin": true
}
```

**Rollout & locking `PUT /api/universe/playground/state`:**
- Phase 5a (compat): `POST /api/universe/crew/evaluate` is live; `PUT /api/universe/playground/state` still honors existing `creditLedger.crewWins` cap while the client migrates.
- Phase 5b (strict): once the client calls `POST /evaluate` for all online crew submissions, `PUT /api/universe/playground/state` stops granting new `crewWins` credits on client-asserted wins (credits come only from `/evaluate`).

---

## 4. Server-Counted Story Decision Votes

### Storage (server-only)
- Collection: `orgs/{orgId}/universeCrewSessions/{crewId}`
- Firestore rules: **deny all client read/write** (no rule relaxation).
- TTL: `expireAt = now + 2 hours` (same Firestore TTL policy pattern as `universeCrewEvents`).
- Minimal privacy-safe fields (no emails or full surnames):
  ```json
  {
    "orgId": "...",
    "classId": "...",
    "crewId": "crew-abc123",
    "captainUid": "uid_captain",
    "memberUids": ["uid_captain", "uid_b", "uid_c"],
    "missionId": "crew-storm-shelter",
    "storyId": "crew-storm-shelter",
    "decisions": {
      "site": {
        "options": ["ridge", "quarry"],
        "openedAt": 1765680000000,
        "deadlineAt": 1765680045000,
        "votes": {
          "uid_captain": "ridge",
          "uid_b": "quarry",
          "uid_c": "ridge"
        },
        "resolved": {
          "optionId": "ridge",
          "count": { "ridge": 2, "quarry": 1 },
          "tie": false,
          "reason": "unanimous",
          "resolvedAt": 1765680018000
        }
      }
    },
    "expireAt": "<Timestamp>"
  }
  ```

### Endpoints

1. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/open`** (captain only)
   - Body: `{ contractVersion, missionId, storyId, memberUids, options, timeoutSeconds = 45 }`
   - Validates `memberUids` are verified classmates in the captain's enabled class (max 6 crewmates + captain = 7 total), `options` has 2–3 safe IDs, `timeoutSeconds` clamped to `15..120` (default `45`).
   - Creates/updates the session decision doc and returns `{ ok: true, decisionId, openedAt, deadlineAt }`.

2. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/vote`** (any verified member of `crewId`)
   - Body: `{ contractVersion, storyId, optionId }`
   - Inside a Firestore transaction:
     - Verifies `caller.uid` is in `session.memberUids`.
     - Rejects (`409 DECISION_CLOSED`) if already resolved or `now > deadlineAt`.
     - Validates `optionId` is in `decision.options`.
     - Records `votes[caller.uid] = optionId` (one vote per verified UID; prevents ballot stuffing).
     - If all `memberUids` have voted, immediately runs shared `tallyVotes(options, votes, captainUid)`, marks `resolved` (`reason: 'all-voted'`), and emits a server-stamped relay event `story-decision-resolved` to all crew members.
   - Returns `{ ok: true, voteCount, totalMembers, resolved: resolved || null }`.

3. **`POST /api/universe/crew/sessions/:crewId/decisions/:decisionId/tally`** (any verified member after `deadlineAt`, or captain early-close if permitted)
   - Idempotent: if already resolved, returns the existing `resolved` outcome.
   - If `now < deadlineAt` and not all members voted, returns `409 VOTE_STILL_OPEN` with `{ remainingMs }` (unless captain early-close is enabled).
   - Otherwise computes `tallyVotes(options, votes, captainUid)` (majority wins; non-voters ignored; captain breaks ties; first tied option if captain did not vote), writes `resolved` (`reason: 'timeout'`), and broadcasts `story-decision-resolved` via the relay.
   - Returns `{ ok: true, resolved }`.

---

## 5. What Claude Needs to Change on the Client (Step 5)

1. **`CrewDeckModal.jsx` / `useCrewLink.js`:**
   - When online and relay/server-eval is enabled, submit `{ crewId, missionId, attempt, crew, answers, reviews, fixes }` to `POST /api/universe/crew/evaluate` instead of trusting local `evaluateCrewMission` for the final outcome.
   - Accept the server-stamped `result` event on crewmate devices (`serverEvaluated: true`) and apply the returned `creditsAwarded` / `evaluation`.
   - Keep local `evaluateCrewMission` for offline / preview-only fallback (`404 NOT_ENABLED`).
2. **`StoryPlayer.jsx` / `useCrewLink.js`:**
   - At a `decision` gate in a live crew, captain calls `/open`, every member (including captain) posts their vote to `/vote`, and any member calls `/tally` when the 45-second countdown expires (if `/vote` hasn't already auto-resolved).
   - Advance the story strictly on the server's `resolved.optionId` (and reflect it in `session.storyState` for late joiners).

---

## 6. Open Decisions for Mani Before Building Step 5

1. **Vote timer & tie rule:** Confirm `45 seconds` default timeout, non-voters ignored, and captain breaks ties (with fallback to first tied option if captain did not vote).
2. **Solo / pass-and-play evaluation:** Should `POST /api/universe/crew/evaluate` also score solo & same-device pass-and-play crews (so **all** online crew credits are server-verified), or live multi-device crews first? (Recommendation: **all online crews** — the endpoint above already supports `kind: 'learner' | 'classmate' | 'ai'` with zero extra complexity.)
3. **Captain early close:** Should the captain be allowed to close a vote before 45 seconds if a classmate disconnects, or strictly wait until all active members vote / 45 seconds elapses?
