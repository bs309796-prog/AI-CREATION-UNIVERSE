# ACU Audit Checkpoint 067 — Shared release cleanup lock and archive retention migrations 0009–0010
Date: 2026-12-14

## Two migration files reviewed on website-store-financial-ledger
1. `migrations/0009_shared_release_retention.sql`, blob 898db1cc1ded1400c5dea1605bd61c272edf9988: creates cleanup lock keyed by (project_id,release_id), timestamp, composite FK to website_site_releases with cascade. Static structure correctly binds cleanup lock to an existing tenant release; it prevents orphan locks and supports rollback exclusion. Application must atomically acquire/renew/release locks and ensure cleanup never deletes active release objects.
2. `migrations/0010_shared_release_archive_timestamps.sql`, blob ea03405e7213f5e6bba5cf16b8d7720c1fcea341: adds nullable archived_at, backfills existing archived releases to migration-time UTC timestamp, adds project/status/archive index. Static structure coherent. Backfill intentionally gives previously archived releases a fresh 30-day retention grace period; confirm this is desired operationally and that migration is applied once via ledger, not rerun manually.

## Cross-file consistency
- Rollback API checks website_site_release_cleanup before restore; scheduled Worker uses the same table to lock cleanup candidates, deletes R2 keys from validated manifest, then removes D1 release and lock records. This is consistent at source level.
- Worker template cron remains daily 03:17 UTC but config has placeholder D1/R2 IDs and disabled flag; live scheduled cleanup is not deployed/verified.
- Shared Hosting Preview D1 ledger has migrations through 0025, including 0009/0010; Website Studio Preview ledger has 0001–0027.

## Safety and status
- Static source review only. No migration executed and no cleanup/rollback/publish performed; no D1/R2/Worker/Pages/Production/PR/branch mutation, ₹0.
- Full audit remains INCOMPLETE. Next review migrations 0011/0012 and billing/blog endpoints/tests.