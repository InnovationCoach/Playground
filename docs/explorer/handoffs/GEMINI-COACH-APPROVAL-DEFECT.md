# For Gemini: coach approval fails when work lists no competencies

**Where:** `server/routes/submissions.js`, about line 322. `FieldValue.arrayUnion()` is called with no values, which Firestore rejects.

**What happens:** the coach presses Approve and gets a 500 error. By then the work is already saved as approved and the learner has been notified, but the learner's profile is not updated and the parent notice is never sent. Trying again returns 409 `REVIEWED`.

**How common:** 42 of the 98 built-in project stages list no competencies.

## Reproduce

```
cp docs/explorer/handoffs/coach-approval-empty-competencies.test.js tests/api/
npx firebase emulators:exec --only firestore,auth --project demo-hearisland-api-test \
  "vitest run --config tests/api/vitest.api.config.js tests/api/coach-approval-empty-competencies.test.js"
rm tests/api/coach-approval-empty-competencies.test.js
```

Today: the control case (one competency) passes; "approves work that lists no competencies" fails with 500 instead of 200.

## Done when

1. Both cases pass, and the test is kept in `tests/api/`.
2. The approval and its follow-up writes succeed or fail together, so a retry is safe.
3. Someone checks, read-only and with Mani's written go, whether live work was left half approved.

Claude has not changed `server/`.
