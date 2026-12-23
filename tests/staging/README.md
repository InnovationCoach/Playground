# January review

The dedicated Firebase project is welearn-spark-stg-jan7-2027. No billing was linked. The four public activities use independent samples. The /room/ page uses staging Firebase Auth and Firestore for project review. It does not exercise the production submissions API, safeguarding service, AI or external vendors. No production settings are required. Never copy a production build into this directory.

From the repository root use a fresh output folder. Review the generated assets before sharing.

```sh
mkdir -p /tmp/stg-jan7/site
cp tests/staging/firebase.json /tmp/stg-jan7/
cp tests/staging/index.html /tmp/stg-jan7/site/
node_modules/.bin/vite build --config tests/dashboard-preview/vite.config.js --outDir /tmp/stg-jan7/site/student --base ./
node_modules/.bin/vite build --config tests/coach-preview/vite.config.js tests/coach-preview --outDir /tmp/stg-jan7/site/coach --base ./
node tests/staging/serve.mjs
```

Open http://127.0.0.1:5809/ or run `node tests/staging/check.mjs` separately. For connected local testing use the separate classroom described in docs/JAN7-PERSONALIZED-RELEASE.md.

## Connected classroom

Open the [review classroom](https://welearn-spark-stg-jan7-2027--review-vcxsf002.web.app/room/) in separate browser profiles. Sign in with the assigned student and coach test accounts. Use step 4 to submit, refresh the coach desk and request a revision. Refresh the student view, return to step 4, revise and resubmit. Approve on the coach desk, then confirm approval in the learner view.

The room reuses InteractiveStagePanel and EvaluationDeskView with a separate Firestore adapter and room-specific rules. The pair names are fixed in the rules. External credit, vendor sync and production account administration are outside this review. Use fictional work only.

Build with `node_modules/.bin/vite build --config tests/staging/room/vite.config.js --outDir /tmp/stg-jan7/site/room` using the staging Firebase CLI SDK JSON output in /tmp/stg-auth/sdk.json. Never include the private configuration directory in the hosting output. The local sample server uses a different origin. Run `node tests/staging/room/check.mjs` and repeat with `--hex` against the review URL with dedicated QA credentials. Run `node tests/staging/room/isolation.mjs` to verify anonymous denial, pair separation and authenticated reads.

## Edmentum support request

To international@edmentum.com

Subject — WeLearn Bangkok Courseware test integration for SPARK

Please confirm which Courseware API and LTI launch options our school agreement includes. Can you provision an isolated test tenant with two fictional students, one assigned coach, one unrelated class, enrollment, a course and known progress, grades and time records?

Please provide documentation for the test API base, token endpoint, supported authentication flow, read-only scopes, request limits, pagination and any network restrictions. Please arrange secure credential provisioning separately. Do not send keys or passwords by email.

We need the mapping between school SIS identifiers, Edmentum user IDs, program IDs and class IDs. Please confirm the launch protocol and whether third-party LTI 1.3 registration is available for our agreement. If so, please supply the registration process, tool endpoints, client and deployment identifiers, key discovery and any required redirect URL conventions. Please identify an integration contact and expected lead time.

## Acceptance

The current connector supports a bearer token or password grant. Confirm the sanctioned method before connecting and adapt the client if needed. Keep credentials on the staging server. Test unique, missing and duplicate SIS matches, enrolled and unenrolled course launch, unrelated coach denial, progress read-back and an unavailable provider. Compare vendor values against known records. A local signing check alone cannot prove a launch.

References: [International support](https://www.edmentum.com/intl/support/) and [technology integrations](https://cdn.edmentum.com/assets/pdf/COLL-70-Edmentum-Comprehensive-Overview-3.pdf#page=19).
