# January review

The dedicated Firebase project is welearn-spark-stg-jan7-2027. No billing was linked. The site is a static review with sample records. It cannot validate hosted authentication, delivery, AI or external services. No production settings are required. Never copy a production build into this directory.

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

## Edmentum support request

To international@edmentum.com

Subject — WeLearn Bangkok Courseware test integration for SPARK

Please confirm which Courseware API and LTI launch options our school agreement includes. Can you provision an isolated test tenant with two fictional students, one assigned coach, one unrelated class, enrollment, a course and known progress, grades and time records?

Please provide documentation for the test API base, token endpoint, supported authentication flow, read-only scopes, request limits, pagination and any network restrictions. Please arrange secure credential provisioning separately. Do not send keys or passwords by email.

We need the mapping between school SIS identifiers, Edmentum user IDs, program IDs and class IDs. Please confirm the launch protocol and whether third-party LTI 1.3 registration is available for our agreement. If so, please supply the registration process, tool endpoints, client and deployment identifiers, key discovery and any required redirect URL conventions. Please identify an integration contact and expected lead time.

## Acceptance

The current connector supports a bearer token or password grant. Confirm the sanctioned method before connecting and adapt the client if needed. Keep credentials on the staging server. Test unique, missing and duplicate SIS matches, enrolled and unenrolled course launch, unrelated coach denial, progress read-back and an unavailable provider. Compare vendor values against known records. A local signing check alone cannot prove a launch.

References: [International support](https://www.edmentum.com/intl/support/) and [technology integrations](https://cdn.edmentum.com/assets/pdf/COLL-70-Edmentum-Comprehensive-Overview-3.pdf#page=19).
