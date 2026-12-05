# My Universe: Crew Missions backend contract (for Gemini)

Status: proposal. The client side is built on `feature/universe-cinematic-visuals`. Nothing here is deployed.
Per AGENTS.md, Gemini owns `server/`, rules, indexes and `scripts/`. This document is a contract, not a deploy prompt. Any deploy still needs Mani's written go-ahead for that exact step.

## What the client does today

- The cosmos catalog (`public/cosmos/v2/catalog.json`, version `2.3.0-crew-galaxies`) now has 4 galaxies. The new one is `helix-rift`, with the system `helix-forge` and the planets `tempestra` and `vulcara`.
- Each galaxy is a crew rank:

  | Galaxy | Rank | Grades | Mission |
  |---|---|---|---|
  | lyra-spiral | 1 · Cadet | 4–5 | crew-storm-shelter |
  | aurora-elliptical | 2 · Navigator | 6–7 | crew-greenhouse-colony |
  | cygnus-nebula | 3 · Commander | 8–9 | crew-ice-rescue |
  | helix-rift | 4 · Admiral | 10–12 | crew-storm-grid |

- There are 6 roles: engineer, scientist, technologist, designer, navigator and envoy. Each role has 2 tasks per mission. The mission succeeds only if every role is right. Learners must catch the AI crewmates' slips (from rank 2 up).
- Crews are formed on one device: the learner, plus classmates who take turns on the same device, plus AI crew in every open role. Classmates are entered by first name only.
- Logic and content live in `src/features/universe/playground/crewMissions.js`.

## 1. Persist the new playground fields (needed now)

`sanitizePlaygroundState` in `server/routes/universePlayground.js` drops unknown fields, so these are kept on the device only (`mergeRemotePlaygroundState` protects them).

Please allow-list and validate these fields on `PUT /api/universe/playground/state`:

| Field | Shape | Limits |
|---|---|---|
| `crewMissions` | `{ [missionId]: { status: 'attempted'\|'success', attempts: int, rolesWon: roleId[], lastRole: roleId, wonAt?: ms } }` | `missionId` must be one of the 4 ids above. `attempts` is 0–999. `rolesWon` is a subset of the 6 role ids. |
| `crewRole` | one of the 6 role ids | |
| `buildLayouts` | `{ [planetId]: { items: [{ partId, x, z, rot }], savedAt } }` | ≤ 80 items. `x` and `z` are 0–8. `rot` is 0–3. |
| `buildSeenParts` | `partId[]` | ≤ 64 |
| `mathsSolved` | `challengeId[]` | ≤ 64 |
| `mathsBand` | `'g4-5'\|'g6-7'\|'g8-9'\|'g10-12'` | |

**Credits.** A first crew win adds 30, 40, 50 or 60 credits for ranks 1–4. The server already caps credit increases on PUT. If crew credits should be trusted, add `POST /api/universe/playground/crew/:missionId/result`. The server would re-check the submitted answers against a server copy of the answer keys. It would award credits once per learner per mission.

## 2. Small server updates for the fourth galaxy

- `server/lib/universe/planetAllocation.js` `PLANET_GALAXY_MAP`: add `tempestra` and `vulcara` → `helix-rift`, if they should be claimable.
- `GET /api/universe/playground/galaxies`: the stats are hard-coded to 3 galaxies. Add `helix-rift` (Helix Rift, 2 planets). `tests/universe-stage5-collab-admin.test.js` expects length 3 today.

## 3. Live crews across devices: class event relay (needed to switch it on)

Learners join a crew from their own devices. While My Universe is open, each learner appears in a live list for their class. A captain invites a classmate to a role. The classmate gets a notification and accepts or declines. Each member answers their own role's tasks on their own device, and the captain's device evaluates the crew and shares the result.

The client is in `src/features/universe/playground/crewLink.js` (`createRemoteCrewTransport`) and `useCrewLink.js`. It needs only a **relay**: the server stores and forwards small events between verified classmates. It does no game logic.

### Endpoints (under the existing `/api/universe` guard, contract-version header as today)

- `GET /api/universe/crew/events?since=<cursor>`. Returns `{ events: Event[], cursor }`.
  - Return events from the last 2 minutes after `cursor` that are addressed to the caller (`to` contains the caller's uid) or broadcast to the caller's class (no `to`).
  - The client polls every 2 s.
  - Return **404** until the feature is switched on. The client then stops polling for that visit and shows "Live crews … aren't switched on for your class yet".
- `POST /api/universe/crew/events` with `{ contractVersion, event }`. Returns `{ ok: true }`.
  - The server **overwrites `event.from`** with `{ id: callerUid, name: <First name + last initial, as /classmates does> }` and sets `at`.
  - The server rejects (403) any `to` uid that is not in the caller's verified class (same `classIds` check as `/classmates` and `/aid`).
  - The server rejects unknown `type`s, bodies over 16 KB and more than 30 posts per minute per caller.
- Presence is just an event: `{ type: 'presence', status: 'available'|'busy'|'offline' }`, broadcast to the class every 5 s. The server may collapse each caller's presence to the latest one.

### Event types (the client already validates these)

| type | to | payload |
|---|---|---|
| presence | class | `status` |
| invite | invitee | `inviteId, crewId, missionId, galaxyId, roleId, expiresAt` (60 s) |
| invite-reply | captain | `inviteId, crewId, accept` |
| invite-cancel | invitee | `inviteId` |
| crew | members | `crewId, session` (the captain's snapshot: members, roles, phase, attempt, failed task ids, result) |
| answers | captain | `crewId, answers` (the client accepts only the sender's own role's task ids) |
| result | members | reserved |
| leave | captain or members | `crewId` |
| story-ready | captain | `crewId, storyId, sceneId` (comic story missions; see the relay prompt, section 4a) |
| story-vote | captain | `crewId, storyId, decisionId, optionId` (comic story missions) |

### Storage and privacy

- Firestore: `orgs/{orgId}/universeCrewEvents/{eventId}` with `{ toUids[], classId, type, payload, from, at }`. Set a TTL of 10 minutes. Only the server writes or reads it (deny all client access in rules). Add an index on `toUids` (array-contains) + `at`.
- Never include emails, full surnames or uids of non-classmates. Answers are only sent to the captain.

### Later hardening (optional)

Today the captain's device evaluates the mission, so a modified client could fake a win. Credits are already capped on PUT. To make crew credits fully trusted, move evaluation to `POST /crew/:crewId/launch`. The server would keep the answer keys, evaluate, and award credits once per member per mission.
