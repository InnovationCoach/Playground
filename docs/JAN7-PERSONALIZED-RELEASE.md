# January 7 personalized learning release

Development checkpoint based on 0d72e25. Production hold. The original feature branch is preserved in GitHub history. The checkout used the existing Playground installation of node_modules. The initial source diverged from main by 11 feature commits and 13 main commits. Reconcile and retest before choosing a release candidate.

| Audit gate | Development evidence | Outstanding acceptance work |
|---|---|---|
| P0-01 shared devices | UID-specific artifact and launch keys, scoped Tinker saves, storage failure test | Switch actual accounts in one browser, verify no stale drafts. Legacy unscoped local files remain untouched. |
| P0-02 delivery | Receipt required for interactive and session submissions, confirmed portfolio transaction, class propagation, approved work overwrite denied | Disconnect mid-submit, resume after reload, test multiple matching classes and concurrent edits. |
| P0-03 Edmentum | Require matching learner on roster for PBL links | Prove identity and entitlement in vendor sandbox, including unavailable or duplicate mappings. Keep unverified courses unavailable. |
| P0-04 coaching | Stage question sent in tutor request body. Screening before profile lookup and age derived server-side. Offline hint labelled | Verify age cohorts, disclosure escalation and fallback across every AI surface with synthetic accounts. |
| P0-05 isolation | API regression includes wrong-class submission rejection, unrelated coach and parent denial, revision and approval | Run Firestore and Storage rules suites and authenticated browser journeys for all roles. |
| P0-06 release | Initial branch published, development changes isolated | Reviewed release base, reproducible clean build, staging artifact identities and rollback rehearsal outstanding. |
| P1-01, 04, 05 | Heatwave design trials, Hex metrics, microscope and coding snapshots, submitted experiment details for coach, last eight saved Tinker model versions | Prove reload, exact model recovery on second device, offline recovery and usable comparison of two iterations. Check saved model size and content. |
| P1-02, 03, 06 | Dashboard prioritizes revision, coach-confirmed work and recent Universe reviews. Extra challenge can coexist with guided support. | Validate against real enrolled program shapes. Universe reviews indicate review activity only. Review is not a competency award. Test independent scaffolding preferences and screen readers. |
| P1-07, 08 | EcoCool API lifecycle exercised in emulator. Local simulation components build. | Full browser journeys for EcoCool and Hex-City, real Mastery read-back, Blender worker and Canva round trip remain unverified. |

## Acceptance rehearsal

Use synthetic learners A and B, assigned and unrelated coaches, and linked and unlinked parents in a dedicated test environment. A predicts a heatwave result, saves two different urban plans, compares temperature and water costs, then sends a trial. Verify the coach receives the actual measurements. Request a revision, check the recommendation changes, revise and approve. Check linked parent summary and confidentiality. Switch to B on the same browser and verify no A work appears. Repeat with a Hex-City design changing housing and energy constraints. Check guided support with an advanced challenge, keyboard-only navigation, reduced motion, high contrast, tablet portrait, laptop and interrupted saves. Record environment, revision and redacted observations.

Unit suite 68 files and 1,021 tests passed. Local Auth and Firestore emulator API suite 25 files and 282 tests passed. Vite build passed with chunk-size warnings. These runs do not establish the previously reported 1,856 checks or hosted service behavior.

## Second development checkpoint

Production remains on hold. Superseding local results from the feature checkout include 1,021 unit checks, 37 additional coach and learning UI checks, 282 emulator API checks, 156 database rules checks and 18 storage checks. Application build completed with large bundle and existing FocusSuperpowerTools JSX warnings. These checks do not certify external services.

Chrome exercised real components with synthetic adapters and blocked external requests at 1280 and 390 pixels. The dashboard opened the challenge and four paths. EcoCool compared no canopy with reflective shade at 38°C air, giving modelled root temperatures of 35°C and 23.3°C. Hex-City changed an animal growth assumption. Protein coverage moved from 13.7% to 17.9% and the comparison persisted through reload. Coach supervision showed a pending review and the Today roster opened Mia’s sample interview evidence. This is a legacy portfolio sample. The API separately tested concurrent delivery, revision, approval and linked parent access. No browser-to-browser delivery was demonstrated.

Class selection, per-learner preferences, local-only trial labels, bookmark exclusion, transaction receipts and controlled submission updates are implemented. Outstanding release gates include authenticated shared-device and network-interruption rehearsals, queue completeness for large classes, cross-device model recovery, all AI age and safeguarding paths, external Edmentum, Mastery, Blender and Canva checks, accessibility and learner observation, base reconciliation, clean staging build and rollback rehearsal. Do not release based on these local runs alone.

### Repeat the local preview

From the repository root with dependencies installed, use a fresh temporary directory and run the following. The fixture pages support only the practice routes on the index. Use the browser Back button between routes. The Chrome check uses a separate process while the static server runs.

```sh
preview=$(mktemp -d)
cp tests/january-preview/index.html "$preview/"
node_modules/.bin/vite build --config tests/dashboard-preview/vite.config.js --outDir "$preview/student" --base ./
node_modules/.bin/vite build --config tests/coach-preview/vite.config.js tests/coach-preview --outDir "$preview/coach" --base ./
python3 -m http.server 5793 --bind 127.0.0.1 --directory "$preview"
```

Run `node tests/january-preview/check.mjs` in a second terminal. The default browser is macOS Chrome. Override with CHROME_PATH where necessary.

## Authenticated classroom rehearsal and vendor checks

The classroom uses real ProgramDetail, EvaluationDeskView, SparkReviewDesk, the SPARK API, Firebase Auth and Firestore emulators. Local role links issue synthetic identities. Real school sign-in, vendor keys and normal model generation are outside this rehearsal. Use synthetic data only. The reviewed student and safety alert are demonstration records. Sam is available for another submission. The test requires fresh emulators and runs once per classroom.

From the repository root with dependencies installed, build and start the classroom. Use another terminal for the Chrome test.

```sh
VITE_API_MODE=live VITE_API_URL="" node_modules/.bin/vite build --config tests/journey-preview/vite.config.js tests/journey-preview --outDir /tmp/spark-journey-ui
firebase emulators:exec --config firebase.journey.json --only firestore,auth --project demo-spark-rehearsal 'node tests/journey-preview/server.mjs'
```

Run `node tests/journey-preview/check.mjs`. Open http://127.0.0.1:5796/?practice for the fresh learner.

* Chrome passed interrupted submission, restored tab draft after switching accounts, resubmission, coach re-draft request, learner revision, coach approval and learner read-back. Thai project disclosure produced an urgent alert for the assigned coach without the original words on the card. The peer account did not show Alex’s work.
* Mastery development school 15 returned seven areas, 85 credits and ten courses. One approved synthetic assignment ran through SPARK and the sandbox with no email. Vendor read-back confirmed one approved evidence record, one comment and earned Goal Setting credit 1372. These records may persist. This was a separate controlled exercise, not EcoCool credit approval. Confirm actual school, class, coursework and learner mappings before enabling recording.
* Edmentum checks used simulated responses. No vendor credentials were available in the named worktree. The local status endpoint required authentication. Both student pages now require a unique SIS match and roster evidence. Staff class operations require an assigned school class with edmentumClassId. Validate mappings, real progress and entitlement in an approved sandbox.
* Nine student AI routes screen current text and use server profile age. Selected English and Thai examples passed with the tutor feature enabled. Alert delivery depends on verified membership, enabled review service and working storage. Live model behavior, disabled-service escalation, human acknowledgement and coverage across languages and images remain unverified.
* Earlier staging, rollback, large roster, accessibility, cross-device and external tool acceptance work remains open. Release remains on hold.

## Full application rehearsal on local emulators

Open http://127.0.0.1:5796/?full&practice#/dashboard and http://127.0.0.1:5796/?full&coach#/coach/dashboard after starting the classroom above. The full mode loads the React entry point with synthetic accounts. Remote services remain blocked. The legacy activity shell and hosted login are outside this rehearsal.

Chrome opened EcoCool from the student dashboard and displayed goals, portfolio, private space, Tinker, Canva, Edmentum, Universe and the coach dashboard. The class roster now includes the synthetic learners required by Universe. Opening a page does not verify its external provider.

* Run `node tests/journey-preview/model.mjs` to save a model and recover its object count in a clean Chrome profile.
* Run `node tests/journey-preview/courses.mjs` to verify separate student and coach screens. Students no longer see LTI setup or record an opened page as progress. The disconnected tracker offers no vendor launch.
* Gemini confirmed it had no verified hosted staging or Edmentum test connection. Require isolated hosting, authentication, data and API plus a vendor test tenant and mapped test learner before release.
