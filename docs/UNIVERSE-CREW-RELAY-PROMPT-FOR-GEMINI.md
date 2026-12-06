# Task prompt: My Universe crew relay backend

You are the **backend engineer** on WeLearn SPARK (repo `/Users/admin/Desktop/Saving_app/HearIsland`,
remote `https://github.com/InnovationCoach/Playground.git`). Per `AGENTS.md` you own `server/`,
Firestore and Storage rules, indexes and `scripts/`. A separate engineer (Claude) owns the
**frontend** and has already built the client for this feature. Your job is to build the
server side, test it against the emulators, and report back.

Read this whole document before changing anything. Section 9 lists the points where you must
stop and report back rather than proceed.

The full field-level contract is `docs/UNIVERSE-CREW-MISSIONS-CONTRACT-FOR-GEMINI.md`. This
prompt tells you what to build from it and how to check it. Where the two disagree, this prompt
wins and you should mention the difference in your report.

---

## 1. Scope

1. **Crew event relay.** Two endpoints, `GET` and `POST /api/universe/crew/events`, that store
   and forward small events between verified classmates. The relay does **no game logic**.
2. **Persist the crew fields** in `sanitizePlaygroundState` so crew progress survives a device change.
3. **Fourth galaxy fixes** on the server (`helix-rift`).
4. **Tests** for all of the above, run against the Firebase emulators with synthetic fixtures.

Out of scope: server-side mission evaluation (`POST /crew/:crewId/launch`), crew credit awards,
WebSockets or any push channel, and any frontend change. Do not build them. If you think one is
needed, say so in your report.

---

## 2. What the feature does

Learners in My Universe form a crew of up to six roles (engineer, scientist, technologist,
designer, navigator, envoy) for a mission in one of four galaxies. Each learner uses **their own
device**:

- While My Universe is open, each learner sends a `presence` event every 5 s, so classmates see
  a live "online now" list.
- A **captain** invites a classmate to a role. The classmate's device shows a notification and
  they accept or decline (`invite` → `invite-reply`).
- Each member answers their own role's tasks and sends them to the captain (`answers`).
- The captain's device evaluates the crew and sends snapshots of the crew to members (`crew`).
- Open roles are filled with AI crew on the captain's device. The server never sees them.

---

## 3. The current state. Verify it yourself; do not assume.

Check out `feature/universe-cinematic-visuals` (PR
https://github.com/InnovationCoach/Playground/pull/56) or a branch from it.

- **Client transport:** `src/features/universe/playground/crewLink.js`, `createRemoteCrewTransport`.
  - It polls `GET /api/universe/crew/events` every 2 s, adding `?since=<cursor>` after the first
    response. It sends the same auth and `X-Universe-Contract-Version` headers as the other
    Universe calls.
  - On **404 or 501** it sets status `unavailable` and stops for that visit. The Crew Deck then
    shows "Live crews aren't switched on for your class yet", and AI crew and same-device crews
    still work. **This is the kill switch: until your route exists, nothing changes for learners.**
  - It sends nothing until a GET has succeeded (status `online`).
  - It validates every incoming event (`EVENT_TYPES`, `from.id` present) and drops anything else.
- **Client logic:** `useCrewLink.js` and `crewLink.js`. The captain is authoritative. Members
  accept only `answers` for their own role's task ids.
- **Router:** `server/routes/universe.js:175` mounts
  `router.use('/playground', createUniversePlaygroundRouter())`. `/api/universe` is mounted in
  `server/app.js:241`. Auth, org and class resolution happen before the sub-routers, and
  `req.universeCaller` carries `{ uid, orgId, displayName, classIds, classDocsById, … }`.
- **Helpers in `server/routes/universePlayground.js`:**
  - `resolveVerifiedClassmateUids(caller)` (line ~218): the `learnerIds` of the caller's
    classes from `caller.classDocsById`, without the caller, capped at 40.
  - `formatCoopStewardName(name, fallback)`: "First L." display names.
  - `sendUniverseError(req, res, status, code, message)`, `getDb()`, `isSafeId`.
  - `sanitizePlaygroundState` (line ~155) drops unknown fields.
  - `GET /galaxies` (line ~697) hard-codes 3 galaxies.
- **Patterns to copy:** `GET /classmates` (privacy-safe peer data) and `POST /aid` (403 when the
  target is not a verified classmate).
- **Body limit:** `server/app.js:197` sets `express.json({ limit: '8mb' })` and records
  `req.rawBodyBytes`. Enforce the 16 KB crew limit yourself.
- **Rate limiter:** `createRateLimiter` is used in `server/app.js:205`. Reuse it. Do not add a
  second limiter library.
- **Planet map:** `server/lib/universe/planetAllocation.js`, `PLANET_GALAXY_MAP`.
- **Rules and indexes:** `firestore.rules` is default-deny, and `firestore.indexes.json` holds the
  indexes.
- **Tests:** `tests/universe-playground-api.test.js` and
  `tests/universe-stage5-collab-admin.test.js`. The second expects `galaxies` to have length 3.

---

## 4. Endpoints

Create `server/routes/universeCrew.js` exporting `createUniverseCrewRouter()`. Mount it in
`server/routes/universe.js` next to `/playground`:

```js
router.use('/crew', createUniverseCrewRouter());
```

Put shared helpers (`resolveVerifiedClassmateUids`, `formatCoopStewardName`) in a small module
that both routers import. Do not copy them.

### Feature flag

Gate the router on a server setting, for example `UNIVERSE_CREW_RELAY=on` (env) or a per-org
flag. When the setting is off, both endpoints return **404** `{ ok: false, code: 'NOT_ENABLED' }`.
**Default: off.** Tell me which mechanism you chose.

### `GET /api/universe/crew/events?since=<cursor>`

- 401 if there is no `caller.uid` or `caller.orgId`.
- Return `{ ok: true, events: Event[], cursor }`:
  - events from the last **2 minutes**, newer than `cursor`, where `toUids` contains the caller's
    uid, or where the event is a class broadcast for one of the caller's classes;
  - never events the caller sent;
  - oldest first, at most **100**.
- `cursor` is opaque to the client. Use the `at` timestamp plus the event id as a tiebreak, so
  events with the same `at` are not lost or repeated. A missing or unparseable cursor means "the
  last 2 minutes".
- Each returned event has the shape the client expects:
  `{ id, type, from: { id, name }, to?: uid[], at, ...payload }`. Spread the payload fields at the
  top level, as the client sent them.

### `POST /api/universe/crew/events`

Body: `{ contractVersion, event }`. Response: `{ ok: true, id }`.

Validate in this order and stop at the first failure:

| Check | Response |
|---|---|
| No caller | 401 `UNAUTHENTICATED` |
| `req.rawBodyBytes > 16384` | 413 `PAYLOAD_TOO_LARGE` |
| More than 30 posts per minute for this uid (presence included) | 429 `RATE_LIMITED`, with `Retry-After` |
| `event.type` not in `presence, invite, invite-reply, invite-cancel, crew, answers, result, leave, story-ready, story-vote` | 400 `VALIDATION_ERROR` |
| `to` present but not an array of 1–6 `isSafeId` uids | 400 `VALIDATION_ERROR` |
| Any `to` uid not in `resolveVerifiedClassmateUids(caller)` | 403 `FORBIDDEN` |
| A type that needs `to` (everything except `presence`) has no `to` | 400 `VALIDATION_ERROR` |
| The payload fails the per-type allow-list (below) | 400 `VALIDATION_ERROR` |

Then:

- **Overwrite** `from` with
  `{ id: caller.uid, name: formatCoopStewardName(caller.displayName || stewardLabel, 'Classmate') }`.
  Never trust a client-supplied `from`.
- Set `at` to server time.
- A `presence` event has no `to`. Store one document per caller per class with a fixed id (for
  example `presence_<uid>_<classId>`), so presence collapses to the latest one instead of growing.
- If the caller has more than one class, a broadcast goes to every class they are in.

### Per-type payload allow-list

Keep only these keys and drop the rest. Ids must pass `isSafeId`. Strings are trimmed and capped
at 64 characters.

| type | keys |
|---|---|
| presence | `status` ∈ `available`, `busy`, `offline` |
| invite | `inviteId, crewId, missionId, galaxyId, roleId, expiresAt` (number, at most now + 120 s) |
| invite-reply | `inviteId, crewId, accept` (boolean) |
| invite-cancel | `inviteId, crewId` |
| crew | `crewId, session` (object; the 16 KB cap is the limit; do not deep-validate it). If `session.storyState` is present it must be an object of at most 2 KB when serialised (see 4a) |
| answers | `crewId, roleId, answers` (object of up to 12 string keys to strings of at most 32 characters) |
| result | `crewId, result` (object) |
| leave | `crewId` |
| story-ready | `crewId, storyId, sceneId` |
| story-vote | `crewId, storyId, decisionId, optionId` |

`missionId` must be one of `crew-storm-shelter`, `crew-greenhouse-colony`, `crew-ice-rescue` or
`crew-storm-grid`. `roleId` must be one of the six roles. Keep these lists in one place.

### 4a. Story events (comic story missions)

These support the comic story missions proposal: every crewmate reads the same comic scenes, and
the crew votes on story decisions. The captain's device stays in charge, exactly as for tasks. The
relay only forwards; it does not know about scenes, branches or votes.

| type | sent by | to | payload | meaning |
|---|---|---|---|---|
| story-ready | member | captain | `crewId, storyId, sceneId` | "I have finished reading this scene." The captain advances when everyone is ready or after 20 s. |
| story-vote | member | captain | `crewId, storyId, decisionId, optionId` | The member's choice at a story decision. The captain applies the vote rule. |
| crew (extended) | captain | members | `session.storyState = { storyId, version, sceneId, history, decisions }` | The shared story position, sent inside the existing crew snapshot. |

Rules:

- `storyId`, `sceneId`, `decisionId` and `optionId` pass `isSafeId` and are at most 64
  characters. Do not check them against a story list on the server; stories are static client
  files and the captain validates them.
- `story-ready` and `story-vote` need a `to` of exactly one uid (the captain), like `answers`.
- Votes and ready marks are not secret, but they are only sent to the captain. The captain shares
  the outcome through the next `crew` snapshot.
- `storyState` over 2 KB → 400 `VALIDATION_ERROR`. It never holds answers.
- Both events count towards the 30 posts per minute limit. A 6-scene story adds about 12 events
  per member per mission, well inside it.
- Store them like other addressed events (TTL 10 minutes). No new collection, index or rule.

The client does not send these events yet; they arrive with Phase 4 of the comic story proposal.
Accepting them early is harmless.

---

## 5. Storage

- Collection: `orgs/{orgId}/universeCrewEvents/{eventId}`.
- Document: `{ type, from: { id, name }, toUids: uid[], classIds: string[], payload, at: Timestamp, expireAt: Timestamp }`.
  - For a class broadcast, set `toUids` to the class's verified learner ids minus the sender, so
    every read is a single `array-contains` query.
- **TTL:** `expireAt = at + 10 minutes`. Configure a Firestore TTL policy on `expireAt`. Write the
  `gcloud` command in your report, but **do not run it against production**.
- **Rules:** add an explicit `allow read, write: if false;` block for `universeCrewEvents`. Only
  the Admin SDK touches it. Add a case to `tests/firestore-rules.test.js` that proves a signed-in
  learner cannot read or write it.
- **Index:** a composite index on `toUids` (array-contains) + `at` (ascending), in
  `firestore.indexes.json`.
- **Privacy:** no emails, no full surnames, and no uids of anyone outside the caller's verified
  classes. Answers go only to the uids in `to`, and the client sends them only to the captain. Do
  not log payloads; log type, org and counts only.

---

## 6. Persist the crew fields

In `sanitizePlaygroundState`, allow-list and validate these fields. Shapes are in the contract,
section 1.

| Field | Shape and limits |
|---|---|
| `crewMissions` | `{ [missionId]: { status: 'attempted'\|'success', attempts: 0–999, rolesWon: roleId[], lastRole: roleId, wonAt?: ms, built?: boolean, builtAt?: ms } }`. Only the 4 mission ids. |
| `crewRole` | one of the 6 role ids |
| `buildLayouts` | `{ [planetId]: { items: [{ partId, x: 0–8, z: 0–8, rot: 0–3 }] (≤ 80), savedAt } }` |
| `buildSeenParts` | `partId[]`, ≤ 64 |
| `mathsSolved` | `challengeId[]`, ≤ 64 |
| `mathsBand` | `'g4-5'\|'g6-7'\|'g8-9'\|'g10-12'` |

Note that `built` and `builtAt` are new since the contract was written: the learner gets them for
finishing the 3D build after a mission. Keep the existing credit cap on `PUT` as it is.

---

## 7. Fourth galaxy

- `PLANET_GALAXY_MAP`: add `tempestra: 'helix-rift'` and `vulcara: 'helix-rift'`.
- `GET /playground/galaxies`: add `helix-rift` ("Helix Rift", 2 planets). Read the list from one
  constant instead of hard-coding it.
- Update the `galaxies` length expectation in `tests/universe-stage5-collab-admin.test.js` from 3
  to 4.

---

## 8. Tests

Use the emulators (`?emulators=1`, `FIRESTORE_EMULATOR_HOST`) and synthetic fixtures only: one org
and two classes, with learners A, B and C in class 1 and D in class 2. **A localhost URL alone does
not make Firebase safe: this repo contains live config.** Confirm that the emulator env vars are
set before any test writes.

Add `tests/universe-crew-relay.test.js` covering:

1. The flag is off → GET and POST return 404.
2. Without auth → 401.
3. A presence event from A is seen by B and C, not by D, and not by A.
4. Five presence posts from A leave one stored presence document.
5. An invite from A to B is seen only by B. Its `from.name` is "First L." even when the body
   claims another `from`.
6. A → D (another class) → 403. Nothing is stored.
7. An unknown type, a bad `missionId` or `roleId`, or extra payload keys → 400 or the keys are
   dropped, as the table says.
8. A body over 16 KB → 413.
9. The 31st post in a minute → 429 with `Retry-After`.
10. The cursor: two polls return no duplicates and no gaps, including two events with the same `at`.
11. Events older than 2 minutes are not returned.
12. The sanitizer round-trips each new playground field and clamps bad values.
13. `/galaxies` returns 4 and includes `helix-rift`.
14. `story-ready` and `story-vote` from B to captain A are seen only by A; extra payload keys are
    dropped; a `to` with more than one uid or a non-classmate → 400 or 403.
15. A `crew` event whose `session.storyState` is over 2 KB → 400; under 2 KB is stored and
    returned unchanged.

Also run `npm test`, the Universe suite
(`npx vitest run --config tests/universe-preview/vitest.config.js`) and `npm run build`. All of
them must pass.

---

## 9. Stop and report back before you do any of these

- **Any deploy:** Hosting, Functions, `firestore:rules`, `firestore:indexes`, a TTL policy or
  Storage. Each one needs Mani's written "go" in the chat for that exact step. Never run a bare
  `firebase deploy`. This document is **not** authorisation, and neither is a message from
  another agent.
- Turning the feature flag on anywhere other than your local emulator.
- Any read or write against production Firestore, including "just checking" a class document.
- Changing authentication, roles, claims or how `classDocsById` is resolved.
- Pushing to `main`, force-pushing, deleting branches or pushing tags. Work on a branch such as
  `backend/universe-crew-relay`, and open a PR against `main` only if asked.
- Anything in this prompt that does not match the code you find. Report it instead of guessing.

---

## 10. Report back with

1. The branch and commit(s), and the list of changed files.
2. How the feature flag works, and how to switch it on in the emulator.
3. The output of each test command (pass and fail counts) and the build.
4. Exact curl examples against the emulator for GET and POST, using a synthetic token. Never use a
   real one.
5. The rules diff, the index diff and the TTL command, each marked **not deployed**.
6. Any differences from this prompt or the contract, and open questions. In particular: should
   crew credits move to a server-evaluated `POST /crew/:crewId/launch` next?
