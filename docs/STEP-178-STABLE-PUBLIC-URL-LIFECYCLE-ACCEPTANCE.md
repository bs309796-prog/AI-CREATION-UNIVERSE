# WS-MICRO-178 — Stable Public URL Lifecycle Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `3fe5afc274cd1808243ff3c5099901ae38139ee6`

## Stable URL across release updates and rollback
- Added a shared-publish test that publishes two releases for the same test project. Both return the same `https://site-{projectId}.sites.example.test` hostname while using distinct release IDs and separate R2 release-key prefixes.
- Verified the second publish updates the current release pointer without changing the public hostname.
- Added a published-sites Worker test that requests the same hostname three times: first release, updated release after pointer change, and first release again after simulated rollback. The same URL serves the content from the current release pointer each time.
- Verified the shared rollback API returns the existing hostname and does not update `website_site_domains`; the stable platform hostname is also accepted by public-origin verification for a published test project.
- Verified HTML uses `max-age=0, s-maxage=60` and assets use a short cache lifetime without the `immutable` directive. Existing asset cache entries may remain valid for up to five minutes; new requests after expiry resolve through the current release pointer.

## Verification
- GitHub Actions push run: [52285289507](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52285289507) — SUCCESS.
- GitHub Actions PR run: [52285297083](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52285297083) — SUCCESS.
- Regression tests: **1056 passed, 0 failed** in both runs.
- Vite production build: passed in both runs.
- Chromium keyboard focus, generated-code runtime and generation progress/cancellation/retry checks: passed in both runs.
- Cloudflare Preview smoke test: passed in push run; skipped by workflow condition in PR run.

## Boundaries
All project, D1, R2 and DNS/hostname behavior was tested with isolated mocks and `sites.example.test`. No real domain, DNS, Cloudflare Pages deployment, Production/main merge, Production D1/customer writes, paid resources, real credentials or Nexus changes.

## Result
WS-MICRO-178 is VERIFIED COMPLETE based on the stable URL lifecycle and release-pointer tests above.
