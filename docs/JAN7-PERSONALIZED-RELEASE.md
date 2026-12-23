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
