# WS-MICRO-170 — Abuse Controls and Public API Authentication Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Implementation commit: `a77211113af49d284167867a1e051fc9de5f7b44`

## Scope
- Require a valid signed-in ACU platform user before public AI generation.
- Reject invalid/malformed bearer tokens with HTTP 401, including when the test-only anonymous flag is enabled.
- Allow anonymous generation only behind the explicit test-only environment flag `ACU_TEST_ALLOW_ANONYMOUS_GENERATION=true`; this flag is not configured in Production.
- Preserve request-size and quota protections and ensure unauthenticated requests do not reach the provider.

## Verification
- GitHub Actions push run: [52277212069](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52277212069) — SUCCESS.
- GitHub Actions PR run: [52277223351](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52277223351) — SUCCESS.
- Regression tests: 1044 passed, 0 failed.
- Vite production build: passed.
- Chromium rendered keyboard focus order: passed.
- Generated HTML/CSS/JavaScript runtime verification: passed.
- Generation progress, cancellation and retry verification: passed.
- Cloudflare Preview smoke test: passed in push run; skipped by PR workflow condition.

## Boundaries
No Production/main merge or deployment, no Production D1/customer writes, no paid resources, no credential changes, and no Nexus eSports changes. Full manual/device/end-to-end acceptance remains deferred until all 271 micro-steps are implemented. WS-MICRO-155 remains deferred pending Preview-only Gemini key setup; no live provider request was made.

## Result
WS-MICRO-170 is VERIFIED COMPLETE based on the implementation and CI evidence above.
