# WS-MICRO-175 — Pages Publish API Isolated Preview Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `5b265c05c6993fd0f11141cf2b66216c8464056e`

## Non-production test target
- Exercised the API using a branch Preview hostname: `publish-test.ai-creation-universe.pages.dev`.
- The successful test explicitly sets `PREVIEW_DB_ISOLATED=true`, uses a mock D1 project row with a valid test Owner Key hash, a fake Cloudflare account ID and a fake Pages Write token.
- Every Cloudflare API request is intercepted by the test's `globalThis.fetch` mock. The mock allowlists only the fake account's Pages project endpoints and the expected Pages asset endpoints; unexpected URLs fail the test.
- The successful path verifies Pages project lookup/creation, project name derived from the test project ID, upload-token retrieval, asset hash check/upload/register, deployment manifest and a successful deployment response.

## Authorization and isolation checks
- A branch Preview request without explicit `PREVIEW_DB_ISOLATED=true` returns HTTP 503 before any Cloudflare API request, even when mock D1 and fake Cloudflare credentials are present.
- An isolated branch Preview request with an invalid Owner Key returns HTTP 401 before any Cloudflare API request.
- A valid Owner Key with the isolated test D1 fixture is accepted and the mocked Pages publish flow completes.

## Verification
- GitHub Actions push run: [52283533724](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52283533724) — SUCCESS.
- GitHub Actions PR run: [52283539045](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52283539045) — SUCCESS.
- Regression tests: **1050 passed, 0 failed** in both runs.
- Vite production build: passed in both runs.
- Chromium rendered keyboard focus order, Preview publish UI gate/loading state, generated-code runtime and generation progress/cancellation/retry checks: passed in both runs.
- Cloudflare Preview smoke test: passed in push run; skipped by workflow condition in PR run.

## Boundaries and limitation
This is an isolated non-production **test fixture**, not a live Cloudflare deployment. D1 and Cloudflare API responses are mocked; no actual Pages project was created and no real deployment was sent. No Production/main merge or deployment, no Production D1/customer writes, no paid resources, no real Cloudflare credentials and no Nexus eSports changes. Any future live test deployment requires a separately authorized non-production Cloudflare target and its isolated D1 configuration.

## Result
WS-MICRO-175 is VERIFIED COMPLETE for the isolated Preview test-fixture API path described above.
