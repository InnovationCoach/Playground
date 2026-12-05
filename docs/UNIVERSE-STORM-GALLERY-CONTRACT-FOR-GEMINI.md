# My Universe: Storm test class gallery, backend contract (for Gemini)

Status: proposal. The client side is built on `feature/universe-storm-gallery` (stacked on the storm test PRs). Nothing here is deployed.
Per AGENTS.md, Gemini owns `server/`, rules, indexes and `scripts/`. This document is a contract, not a deploy prompt. Any deploy still needs Mani's written go-ahead for that exact step. Reading classmates' layouts is a new kind of class sharing, so Mani should approve the permission model below before it is switched on.

## What the client does today

- After a storm test on the planet surface, a learner can **share the layout that faced the storm** to a class gallery, with up to 2 tags from a fixed list. There is no free text, no picture upload and no comments.
- While building, a learner opens **Class gallery** and sees classmates' layouts for the same site (`sea` = Thalassa sea platform, `plain` = Ignis lava plain).
- The client scores every gallery layout again in the viewer's own next storm, on the viewer's ground, with `runStorm` in `src/features/universe/playground/stormModel.js`. The server never needs to score anything, and stored scores are only shown as "tested in a storm from …".
- "Use as Layout A" puts a classmate's layout into the learner's fair-test compare. It is never placed on the learner's ground and never saved to their state.
- No credits for sharing or for scores.
- Client code: `src/features/universe/playground/stormGallery.js` (`createRemoteGalleryStore`, `shareDraft`, `cleanLayout`, `cleanTags`) and `StormGallery.jsx`.
- Until the server has the API, the first call returns 404 and the panel shows "The class gallery isn't switched on for your class yet." The explorer only creates the remote store for signed-in learners.

## Endpoints (under the existing `/api/universe` guard, contract-version header as today)

### `GET /api/universe/storm-gallery?site=<sea|plain>`
Returns `{ entries: Entry[] }`: the newest entry per learner in the caller's verified class(es) for that site, at most 60, newest first. Include the caller's own entry.

### `POST /api/universe/storm-gallery`
Body `{ contractVersion, entry: Draft }`. Returns `{ entry: Entry }`.
- One entry per learner per site: a new share **replaces** the learner's old entry for that site.
- The server sets `id`, `authorId` (caller uid), `authorName` and `sharedAt`. It ignores those fields if the client sends them.
- `authorName` is first name plus last initial, the same as `/classmates` and the crew relay.
- Reject (400) anything that fails validation below. Rate limit: 10 shares per learner per hour.

### `DELETE /api/universe/storm-gallery/mine?site=<sea|plain>`
Removes the caller's entry for that site. Returns `{ ok: true }`, also when there was none.

### Return 404 for all three until the gallery is switched on for the caller's class.

## Shapes

```text
Draft = {
  planetId: string,                 // ≤ 40 chars; the learner's claimed planet
  site: 'sea' | 'plain',
  items: [{ partId, x, z, rot }],   // 1–80 items
  tags: tagId[],                    // 0–2, from the list below, no repeats
  testedWind: 'N'|'E'|'S'|'W'|null, // the storm the layout faced
  testedScore: int 0–100 | null
}
Entry = Draft + { id, authorId, authorName, sharedAt (ms) }
```

Validation for `items` (the client already does the same in `cleanLayout`):
- `partId` is a known build part id (the same allow-list as `buildLayouts` in `sanitizePlaygroundState`).
- `x` and `z` are integers 0–8, and not the landing pad (4,4). One item per plot.
- `rot` is an integer 0–3.
- Optional, stricter: each part count is within the learner's own part allowance.

Tag ids: `frames-across`, `sea-wall`, `joined-pad`, `pods-behind`, `high-ground`, `compact`, `spread-out`, `all-winds`.

## Storage and access (suggestion)

- Collection `universeStormGallery/{classId}_{site}_{uid}`: one doc per learner per class and site, so replace is a single write.
- Fields: the Entry fields plus `classId`. Only the server writes. Learners never read Firestore directly.
- Reads: only learners whose verified `classIds` include `classId` (the same check as `/classmates` and `/aid`).
- Teacher reads and a teacher remove (`DELETE /api/universe/storm-gallery/:id`) change permissions, so they wait for Mani's written approval. See `docs/UNIVERSE-STORM-GALLERY-PROMPT-FOR-GEMINI.md` section 8.
- Delete a learner's entries when they leave the class or their account is removed.

## Tests to add (server)

- Share, list and replace for one learner and site. A second site keeps its own entry.
- A learner in another class cannot see the entry.
- Validation rejects an unknown part, the pad cell, two items on one plot, 81 items, an unknown tag, 3 tags and an unknown site.
- The server overwrites `authorId` and `authorName` sent by the client.
- 404 when the feature is off for the class.
