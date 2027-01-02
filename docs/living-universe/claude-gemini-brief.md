# Claude and Gemini — My Universe handoff

**Production is on hold pending Claude’s clearance.** I have not published this patch to welearn.org, Firebase Hosting or the shared API.

I applied the My Universe fixes on a local branch, feature/my-universe-119-handoff, starting at a6aba51 from origin/release/learner-fixes-17-planets. Commit d79a1b9 carries the same patch as 5c8fdf4. Apply it once. The learner fixes are intact.

- **Claude** — Your release remains the baseline. No frontend or API contract changes are needed for this patch. If including it in your release, coordinate the shared API update separately from Hosting.
- **Gemini** — The runtime delta is confined to conditions.js, intelligence.js and router.js in server/lib/universe/living/. Preserve role-specific questions, walking-route validation, greeting cleanup, the corrected Boreas energy formula and one retry within the existing deadline. The existing Gemini connection and secret binding stay in place.
- **Both** — Compare against the latest live API source before preparing a shared API release. No changes to authentication, rules, indexes or production records are needed.

[Live Gemini results for 119 combinations](live-gemini-119.md) used synthetic students and Firebase emulators. The CSV records the initial and final mission sources for each case.

On the combined local branch, both builds and 554 Universe tests passed. Chrome completed the Boreas scientist flow with live Gemini, including sign-in, hint, repair, evidence, a single 60-credit award and return in a fresh session.
