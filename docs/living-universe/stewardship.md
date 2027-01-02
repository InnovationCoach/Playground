# My Universe stewardship recovery

The planet picker previously saved a selection without creating the server assignment that authorizes Living Base. A connected base could therefore show Saved without a Living Base panel.

For a new learner, the server creates the starter playground and reserves a starting slot in one transaction. It prefers Thalassa and respects an existing starting assignment. If Thalassa is unavailable it checks the remaining starting galaxy. For a returning learner, the explorer requests registration only after loading the saved selection or waiting for the selection save. The server checks identity, organization, saved planet, galaxy access, configuration and capacity. Registration appends the learner without displacing other stewards. It never initializes a Living snapshot or generates a mission. An explicit Save base still starts the investigation.

Existing learners keep their selected world if no slot is available. Build Bay displays the restriction. No bulk migration is required. A server and client release would both be needed for automatic recovery.

## Check 4

Reproduced before the fix in Chrome with a synthetic student, 51 connected parts on Thalassa, a Field Lab beside the pad, 250 credits, a prior completed mission, and no assignment. The original Build Bay lacked the Living panel. No production account or data was used.

After recovery, the test compared the complete playground document to its original value before saving. It saved the existing base at a 15 kW shortfall, opened the live Gemini hint, added a single corridor at row 5 column 9, saved, waited ten seconds, and reloaded. The test confirmed the same mission ID, all 51 original parts plus the corridor, unchanged prior mission and completed IDs, and 250 credits.

Use the local Auth and Firestore emulators, a fresh numeric fixture ID, Chrome, and a test key supplied to the final Node process through SCHOOL_GEMINI_API_KEY. The test does not retrieve credentials. Never put a key in the repository.

```sh
npm run build
FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 GCLOUD_PROJECT=demo-hearisland-local node tests/integration/seed-stewardship.mjs 3201
node tests/integration/check-stewardship.mjs 3201
```

The additional concurrency and preservation tests use a separate disposable Firestore emulator.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8276 node --test tests/living-planet.node.mjs
```
