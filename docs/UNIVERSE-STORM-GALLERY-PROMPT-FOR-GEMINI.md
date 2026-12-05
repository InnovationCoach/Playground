# Task prompt: My Universe storm gallery backend

You are the **backend engineer** on WeLearn SPARK (repo `/Users/admin/Desktop/Saving_app/HearIsland`,
remote `https://github.com/InnovationCoach/Playground.git`). Per `AGENTS.md` you own `server/`,
Firestore and Storage rules, indexes and `scripts/`. A separate engineer (Claude) owns the
**frontend** and has already built the client for this feature. Your job is to build the
server side, test it against the emulators, and report back.

Read this whole document before changing anything. Section 8 lists the points where you must
stop and report back rather than proceed.

The field-level contract is `docs/UNIVERSE-STORM-GALLERY-CONTRACT-FOR-GEMINI.md`. This prompt
tells you what to build from it and how to check it. Where the two disagree, this prompt wins;
mention the difference in your report.

**This prompt is not deploy authorisation.** Do not deploy anything, change production data,
or turn the feature on anywhere. Mani gives a written "go" for each deploy step separately.

---

## 1. Scope

1. **Storm gallery API.** Three endpoints under `/api/universe/storm-gallery`: list the class
   gallery for a site, share (or replace) my layout, and remove my layout.
2. **Feature flag**, off by default, like the crew relay.
3. **Firestore rules** for the new collection: server-only.
4. **Tests** against the Firebase emulators with synthetic fixtures.

Out of scope: scoring layouts on the server, credits of any kind, comments, likes, free text,
pictures, a teacher moderation screen, and any frontend change. Do not build them. If you think
one is needed, say so in your report.

---

## 2. What the feature does

After a storm test on their planet surface, a learner can **share the layout that faced the
storm** to a class gallery, with up to 2 tags from a fixed list. While building, classmates see
the gallery for the same site (`sea` = Thalassa sea platform, `plain` = Ignis lava plain).

The **client** scores every gallery layout again in the viewer's own next storm with
`runStorm` (`src/features/universe/playground/stormModel.js`), so the ranking is a fair test.
The server stores and returns layouts; it never scores them. `testedScore` is the learner's own
claim and is only shown as context.

A learner can use a classmate's layout as "Layout A" in their own fair-test comparison. It is
never placed on their ground and never saved to their playground state.

---

## 3. The current state. Verify it yourself; do not assume.

Check out `feature/universe-storm-gallery` (PR https://github.com/InnovationCoach/Playground/pull/65,
stacked on #62 → #63 → #64), or a backend branch from it.

- **Client store:** `src/features/universe/playground/stormGallery.js`, `createRemoteGalleryStore`.
  - `GET /api/universe/storm-gallery?site=<site>` expects `{ entries: Entry[] }`.
  - `POST /api/universe/storm-gallery` sends `{ contractVersion, entry: Draft }` and expects `{ entry: Entry }`.
  - `DELETE /api/universe/storm-gallery/mine?site=<site>` sends `{ contractVersion }`; any 2xx is success.
  - Same auth and `X-Universe-Contract-Version` headers as the other Universe calls.
  - **On 404 it reports `unavailable`** and the panel shows "The class gallery isn't switched on
    for your class yet." Any other non-2xx shows a generic "try again". **This is the kill switch:
    until your route exists, or while the flag is off, nothing changes for learners.**
  - `cleanLayout`, `cleanTags` and `shareDraft` in the same file show the exact client-side
    validation. Mirror it on the server; do not trust the client.
- **Explorer:** `MyUniverseExplorer.jsx` creates the remote store only for signed-in learners.
- **Router:** `server/routes/universe.js:174–177` applies `universeTransportGuard` and
  `requireUniverseAuth`, then mounts `/playground` and `/crew`. Mount the new router next to them:
  `router.use('/storm-gallery', createUniverseStormGalleryRouter())`.
  `req.universeCaller` carries `{ uid, orgId, role, displayName, classIds, classDocsById, … }`.
- **Copy the crew relay**, `server/routes/universeCrew.js`. It is the closest pattern:
  - `defaultIsCrewRelayEnabled()` (line ~71) reads `UNIVERSE_CREW_RELAY`. Add
    `UNIVERSE_STORM_GALLERY` the same way (`on`/`true`/`1`), injectable for tests.
  - `createRateLimiter` from `server/lib/ai-resilience.js`, `sendUniverseError` and
    `setUniverseHeaders` from `server/lib/universe/http.js`, `isSafeId` from
    `server/lib/universe/missions.js`.
  - `resolveVerifiedClassmateUids` and `resolveVerifiedClassmatesForClass` and
    `formatCoopStewardName` from `server/lib/universe/crewCommon.js`.
  - `LEARNER_ROLES` checks in `server/routes/universe.js` (lines ~223, 294, 516).
- **Rules:** `firestore.rules:1350–1354` makes `orgs/{orgId}/universeCrewEvents` server-only.
  Add the same block for the new collection.
- **No part allow-list on the server yet.** `sanitizeBuildLayouts` in
  `server/routes/universePlayground.js:241` only checks `isSafeShortId(partId)`. The part ids are
  `BUILD_PARTS` in `src/features/universe/playground/buildBay.js`. See section 8.

---

## 4. Endpoints

All three: learners only (`LEARNER_ROLES`), 401 when there is no caller, **404 when the flag is off**,
400 for an unknown `site`. Sites: `sea`, `plain`.

### `GET /api/universe/storm-gallery?site=<site>`
- Return `{ ok: true, entries }`: entries for that site whose `classId` is one of the caller's
  verified `classIds`, at most 60, newest `sharedAt` first. Include the caller's own entry.
- If a learner is in two of the caller's classes, return their entry once.
- Never return emails, full surnames, `classId` or any other field outside the Entry shape.

### `POST /api/universe/storm-gallery`
- Body `{ contractVersion, entry: Draft }`. Validate as in section 5; 400 `INVALID_ENTRY` on failure.
- Body over 16 KB: 413.
- The caller must have at least one verified class; otherwise 403 `NO_CLASS`.
- Write one doc **per class the caller is in** (or the first class only; see section 8), id
  `{classId}_{site}_{uid}`, so a new share replaces the old one in a single write.
- The server sets `id`, `authorId` (caller uid), `authorName` (`formatCoopStewardName`, "First L."),
  `sharedAt` (ms), `classId` and `orgId`. Ignore those fields if the client sends them.
- Rate limit: 10 shares per learner per hour. 429 when over.
- Return `{ ok: true, entry }` with the Entry shape (no `classId`, no `orgId`).

### `DELETE /api/universe/storm-gallery/mine?site=<site>`
- Delete the caller's docs for that site in all their classes. Return `{ ok: true }`, also when there were none.

---

## 5. Shapes and validation

```text
Draft = {
  planetId: string,                 // isSafeId, ≤ 40 chars
  site: 'sea' | 'plain',
  items: [{ partId, x, z, rot }],   // 1–80 items
  tags: tagId[],                    // 0–2, no repeats
  testedWind: 'N'|'E'|'S'|'W'|null,
  testedScore: int 0–100 | null
}
Entry = Draft + { id, authorId, authorName, sharedAt }
```

- `items`: `partId` is a known build part id. `x`, `z` are integers 0–8, not (4,4) (the landing
  pad). One item per plot. `rot` is an integer 0–3. **Reject** bad items with 400; do not clamp
  them the way `sanitizeBuildLayouts` does, because the gallery shows exactly what was sent.
- Tag ids: `frames-across`, `sea-wall`, `joined-pad`, `pods-behind`, `high-ground`, `compact`,
  `spread-out`, `all-winds`.
- Unknown top-level fields in `entry`: drop them.

---

## 6. Storage and access

- Collection `orgs/{orgId}/universeStormGallery/{classId}_{site}_{uid}`.
- Fields: the Entry fields plus `classId`, `orgId`. Server writes only, through the Admin SDK.
- Rules: `allow read, write: if false;` for every client, like `universeCrewEvents`.
- Index: whatever the list query needs (`classId` + `site` + `sharedAt desc`). Add it to
  `firestore.indexes.json`; do not deploy it.
- Clean-up: when a learner leaves a class or their account is deleted, their entries for that
  class should go. If there is an existing clean-up hook for Universe data, add the collection to
  it. If there is none, say so in your report rather than building one.

---

## 7. Tests (emulators, synthetic fixtures only)

Add `tests/universe-storm-gallery-api.test.js` (or extend the crew relay test setup in
`tests/universe-crew-relay.test.js`). Cover:

- Flag off: all three endpoints return 404.
- Share, list, replace: a second share for the same site replaces the first; the other site keeps its entry.
- Delete mine removes only the caller's entry for that site.
- A learner in another class cannot see the entry. A learner in two classes appears once.
- The server overwrites `authorId`, `authorName` and `sharedAt` sent by the client, and never returns `classId` or `orgId`.
- Validation rejects: unknown site, unknown part, the pad cell, two items on one plot, 0 items,
  81 items, `x` = 9, `rot` = 4, a fractional `x`, an unknown tag, 3 tags, a repeated tag,
  `testedScore` 101, a body over 16 KB.
- A non-learner role gets 403. No class gets 403 `NO_CLASS`. The 11th share in an hour gets 429.
- Rules test: a client cannot read or write `universeStormGallery`.

Run the server tests and the client suite
(`npx vitest run --config tests/universe-preview/vitest.config.js`), and `npm run build`.

---

## 8. Stop and report back (do not decide these yourself)

1. **Who can read entries.** This prompt says verified classmates only. Teachers reading the
   gallery, and a teacher remove endpoint, need **Mani's written approval** because they change
   permissions. Build learner access only and ask.
2. **One class or every class.** If a learner is in several classes, should a share go to all of
   them or only one? Default in this prompt: all. Report if the class model makes that awkward.
3. **The part allow-list.** The server has no copy of the build part ids. Propose where it should
   live (for example a shared module under `shared/universe/`) and report. Until then, check
   `isSafeShortId` and list the gap in your report.
4. Anything that would need a change to auth, `requireUniverseAuth`, or the class resolution.
5. Anything in production: deploys, indexes, rules, env vars, data. **Do not do any of it.**

---

## 9. Branch and report

- Work on a branch such as `backend/universe-storm-gallery`, based on `feature/universe-storm-gallery`.
- Do not change files under `src/` or the client tests. If the client needs a change, describe it.
- Before pushing: inspect the diff against `origin/main`, run the tests and the build.
- Report: changed files, how to try it with the emulators (`?emulators=1`), test results, the
  answers or open questions from section 8, and anything in the contract you changed or disagree with.
