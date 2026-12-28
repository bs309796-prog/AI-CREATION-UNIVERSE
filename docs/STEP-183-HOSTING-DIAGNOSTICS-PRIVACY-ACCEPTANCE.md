# WS-MICRO-183 — Hosting diagnostics privacy acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE (automated regression, Chromium and Preview gates)

## Scope and changes
- Reviewed shared published-site Worker diagnostics, scheduled retention cleanup logging, and the Preview health endpoint.
- Replaced raw exception-message logging in the published-site Worker request handler with the fixed message `PUBLISHED_SITE_REQUEST_ERROR: request failed`.
- Replaced raw exception-message logging in scheduled shared-release cleanup with the fixed message `SHARED_RELEASE_RETENTION_ERROR: cleanup failed`.
- Preview health continues to return only coarse readiness flags (`success`, `preview`, `databaseAvailable`, `previewDatabaseIsolated`) with `Cache-Control: no-store`; it does not echo the requested hostname, tenant identifiers, environment values, connection strings or secrets.
- Added regression tests with private sentinel values to prove request and retention exception details are not written to logs, and that the health response exposes only the four allowed flags.

## CI and runtime evidence
- Exact tested feature-branch HEAD: `8b49edf931a8dd141085d5f118e1a8be682f57a7`.
- GitHub Actions push run `52366945060`: SUCCESS.
- GitHub Actions PR run `52366949059`: SUCCESS.
- Regression tests: **1063 passed, 0 failed, 0 skipped**.
- Vite production build: SUCCESS.
- Chromium rendered keyboard-focus order, generated HTML/CSS/JavaScript runtime, and generation progress/cancellation/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; app shell and isolated Preview D1 health returned HTTP 200.
- PR Preview smoke: SKIPPED by workflow condition; not claimed as passed.

## Limits and safety
- Logs were validated with synthetic sentinel errors; no live customer or Production log data was accessed.
- Preview health validates binding/readiness flags, not database query health or end-user uptime. No full external uptime-monitoring service or persistent log store was introduced.
- No Production/main merge/deploy, Production D1 writes, DNS/zones/certificates, paid resources, credentials or Nexus eSports changes.

**Next sequential task:** WS-MICRO-184 — verify backup and customer deletion behavior.
