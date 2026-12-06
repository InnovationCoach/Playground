# Contract for Gemini: conversation memory for `/api/roleplay` (Somchai)

Owner: Gemini (server/). Requested by: the Bangkok Coastal rebuild (Claude, branch `feature/steam-coding-bangkok`).
Status: proposal. Nothing in this branch changes `server/`, rules or indexes. No deploy is implied: deploys need Mani's written "go".

## Why

`/api/roleplay` is single-turn: each request sends only the newest message, so Somchai forgets everything the learner said before. The learner's experience is a character that repeats himself and contradicts the previous turn.

The rebuilt activity (`src/features/activities/bangkok/`) no longer relies on the server for scoring. Trust and the "worries addressed" checklist come from a deterministic local engine (`bangkokModel.js`). The server reply only supplies Somchai's words. So this change is about conversation quality, not scoring.

## What the client sends now

```json
POST /api/roleplay
Authorization: Bearer <Firebase ID token>
{
  "personaId": "somchai",
  "message": "latest learner message (<= 500 chars)",
  "history": [
    { "role": "student",   "text": "..." },
    { "role": "character", "text": "..." }
  ],
  "ageBand": "13-15"
}
```

- `history` holds up to the last 8 turns, oldest first, with each `text` at most 500 characters. It includes the newest message as its last `student` entry. The server can drop that entry, because it duplicates `message`.
- Today the server ignores `history`. This is safe and backwards compatible.

## What we ask the server to do

1. Accept an optional `history` array: 0 to 8 entries; `role` is `student` or `character`; `text` is a string of at most 500 chars. Reject or trim anything else. Don't trust the client's lengths.
2. Map it into `contents` before the new message: `student` becomes `role: 'user'` (wrapped with the same `wrapStudentInput`), and `character` becomes `role: 'model'`.
3. Keep the existing safety: persona instruction, age band, rate limit (20/min), timeout and `logConversation`. Log the new `message` as now. Logging the history is optional; it is already in earlier log rows.
4. Response shape unchanged: `{ reply, trust, blocked, requestId, timestamp }`. The client ignores `trust` now, so the `TRUST:` output contract may be kept or dropped.
5. Optional, for the persona brief in `server/safety.js`:
   - Never begin with the speaker's name, because the UI already labels it.
   - Fix the shelter fact so it stays physically consistent with the activity: "Bangkhunthian shelter has its refuge floor 3.2 m above ground that is 2.0 m above sea level (5.2 m), above the 3.7 m peak."

## Tests to add (server)

- A request without `history` behaves exactly as today.
- With 3 history turns, the model receives 3 prior contents plus the new message, in order.
- More than 8 entries, an over-long `text` or an unknown `role` is trimmed or rejected with 400, never passed through.
