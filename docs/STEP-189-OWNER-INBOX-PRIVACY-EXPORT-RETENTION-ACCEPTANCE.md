# WS-MICRO-189 — Owner Inbox privacy, export and retention acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE

## Verified safeguards
- Owner Inbox reads require owner authentication for the requested project; list and delete operations are scoped by project ID. A message delete query includes both message ID and project ID.
- CSV export includes only Name, Email, Message and Received At, paginates older records up to the configured export cap, and uses the shared CSV-cell escaping/safety helper. Owner credentials and Website ID are not included in the CSV.
- Contact Inbox and submission failure logs now emit fixed diagnostic messages rather than raw exception text, preventing private message/customer data embedded in exception strings from being written to logs.
- The Owner Inbox retention UI now accurately says expired records are removed on inbox refresh or when retention is saved. It no longer promises daily scheduled cleanup while the shared-hosting Worker is inactive.
- Added regression coverage for project-scoped read/delete queries, CSV fields and pagination, retention wording, and fixed/redacted error logs. Added a test proving a private exception sentinel is not logged on an inbox read failure.

## CI evidence
- Exact tested feature-branch HEAD: `0383bdab64282fe4fe53270480555b8b9f82bc52`.
- GitHub Actions push run `52369840252`: SUCCESS.
- GitHub Actions PR run `52369852280`: SUCCESS.
- Regression tests: **1080 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- Tests are isolated regression fixtures; no live customer messages or Production D1 records were accessed.
- Scheduled daily retention remains unavailable while shared hosting is blocked under WS-MICRO-186; the UI now discloses this accurately.
- No Production/main merge/deploy, paid service, real credential, DNS, R2 resource or Nexus eSports change.

**Next sequential task:** WS-MICRO-190 — verify contact spam controls and abuse protection.
