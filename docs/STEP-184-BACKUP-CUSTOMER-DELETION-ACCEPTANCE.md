# WS-MICRO-184 — Backup and customer deletion acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE (automated regression and browser workflow gates)

## Backup behavior verified
- Private JSON recovery backup uses the shared serializer/parser in `src/studio/website-project-backup.js`.
- The private backup round-trip preserves the complete nested project object, including the original Website ID and Owner Key; serialization does not mutate editor state.
- Import rejects malformed JSON, non-project roots and unsupported schema versions. The private JSON backup limit is 10 MiB.
- The private JSON backup is distinct from public website ZIP export; it is not represented as a server-side backup archive.
- Owner Inbox retention supports 30, 90, 180 or 365 days; the default is 90 days. Retention changes and inbox reads remove expired messages only within the authenticated project. Added route-level regression tests for allowed values, invalid values, tenant-scoped expiry and default behavior.
- Shared release retention is also covered by the scheduled cleanup tests: archived releases are eligible after 30 days, failed/uploading releases after 24 hours, and active releases are excluded; cleanup uses per-release locks and retry-safe object deletion.

## Customer/project deletion behavior verified
- Cloud deletion requires the matching project's Owner Key or the linked platform account owner; Website ID alone is insufficient.
- Active connected custom hostnames block deletion until detached.
- Shared-hosted projects are suspended before R2 cleanup. R2 deletion is project-prefix scoped and paginated; malformed pages, foreign-prefix keys, missing/repeated cursors and storage failures fail closed.
- D1 project metadata, version snapshots, Owner Inbox ownership and private messages are deleted only after hosting cleanup succeeds. A D1 finalization failure leaves the project available for a safe retry.
- Added a two-tenant regression proving deletion of tenant A's cloud project, snapshots and private inbox does not delete tenant B's project, snapshots, owner record or inbox message.

## CI and browser evidence
- Exact tested feature-branch HEAD: `49cce5e35ae9a3e47183c82b06d8f16e317a692a`.
- GitHub Actions push run `52368047990`: SUCCESS.
- GitHub Actions PR run `52368059179`: SUCCESS.
- Regression tests: **1067 passed, 0 failed, 0 skipped**.
- Vite production build: SUCCESS.
- Chromium keyboard-focus order, generated HTML/CSS/JavaScript runtime and generation progress/cancellation/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- Deletion was verified with isolated in-memory D1/R2 test doubles; no real customer project or live R2 object was deleted.
- No Production/main merge/deploy, Production D1 writes, DNS/zones/certificates, paid resources, credentials or Nexus eSports changes.

**Next sequential task:** WS-MICRO-185 — shared-hosting architecture and operational boundaries.
