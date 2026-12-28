# WS-MICRO-182 — Tenant isolation and hosting quota acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE (automated regression and browser workflow gates)

## Scope
Verify that one tenant cannot publish another tenant's project and that shared-hosting publish quotas are isolated by project/tenant.

## Implementation and regression evidence
- Audited `functions/api/publish-shared-website.js`, `functions/api/_shared-publish-quota.js`, `workers/published-sites/index.js`, `functions/api/rollback-shared-website.js`, migrations `0005_shared_site_hosting.sql` and `0006_shared_publish_limits.sql`, and the related publish/quota/worker tests.
- Added a cross-tenant Owner Key regression: an Owner Key belonging to tenant A cannot publish tenant B's project; the request returns 404 and causes no R2 object write or D1 batch write.
- Added quota-isolation regression: exhausting tenant A's five-publishes-per-project-per-UTC-hour allowance does not consume tenant B's independent allowance.
- Quota storage failure remains fail-closed. Published object keys remain project-scoped under `sites/<PROJECT_ID>/...`.
- Fixed the test mock's receiver binding in commit `af7423b95fe6707162d9892deab1ab1683d739f8`.

## CI and browser evidence
- Exact tested feature-branch HEAD: `af7423b95fe6707162d9892deab1ab1683d739f8`.
- GitHub Actions push run: `52366547640` — SUCCESS.
- GitHub Actions PR run: `52366556798` — SUCCESS.
- Both runs passed regression tests, production build, rendered keyboard-focus order, generated HTML/CSS/JavaScript in Chromium, and generation progress/cancellation/retry checks.
- Push run's Cloudflare Preview smoke test: SUCCESS.
- PR run's Preview smoke step: SKIPPED by workflow condition; not claimed as passed.
- Test count is not stated here because the completed job summary available for this acceptance did not expose a verified numeric count.

## Limits and safety
- Tenant isolation and quota behavior were verified with isolated mock-backed regression tests, not live multi-tenant Production data.
- No Production branch merge/deploy, Production D1 writes, live customer data, DNS, zones, certificates, paid resources, credentials or Nexus eSports changes.
- This acceptance does not authorize public launch or Production changes.

**Next sequential task:** WS-MICRO-183 — verify hosting health/log/uptime diagnostics avoid exposing private data.
