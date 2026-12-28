# WS-MICRO-176 — Publish Failure and Previous Release Preservation Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `131e6f4b154359d00669c66569d5e3ffe898619b`

## API failure behavior
- Added an isolated branch Preview test fixture with a valid Owner Key, mock D1, fake Cloudflare credentials and fully mocked Cloudflare API.
- Simulated a new deployment ending in `failure`. The API returned HTTP 502 with `success:false`, no published URL, and the deployment failure reason.
- The mock D1 began with a previous active published-origin row. The test verified that a failed deployment performs zero origin-registry writes and leaves the previous row unchanged.
- The test also verified that the API issues no DELETE request, so a failed update does not remove an existing release.
- Existing tests continue to verify skipped and unrecognized deployment statuses fail closed.

## Preview UI failure behavior
- Extended the local Preview Chromium test to first complete a fully mocked publish and record its test URL.
- Simulated a subsequent update failure (HTTP 502). The UI displayed the failure message, did not show success feedback, retained the previous published URL, and returned the Publish button to its enabled idle state.
- Cloud Save, shared-hosting status and publish endpoints were intercepted locally; no live deployment or real Cloudflare API was called.

## Verification
- GitHub Actions push run: [52283995769](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52283995769) — SUCCESS.
- GitHub Actions PR run: [52284002236](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52284002236) — SUCCESS.
- Regression tests: **1051 passed, 0 failed** in both runs.
- Vite production build: passed in both runs.
- Chromium rendered keyboard focus order, publish gate/loading/failure preservation, generated-code runtime and generation progress/cancellation/retry checks: passed in both runs.
- Cloudflare Preview smoke test: passed in push run; skipped by workflow condition in PR run.

## Boundaries
All release and publish requests used test fixtures and intercepted mocks. No real deployment, Production/main merge, Production D1/customer writes, paid resources, real Cloudflare credentials or Nexus eSports changes.

## Result
WS-MICRO-176 is VERIFIED COMPLETE based on the API and Preview UI failure-path evidence above.
