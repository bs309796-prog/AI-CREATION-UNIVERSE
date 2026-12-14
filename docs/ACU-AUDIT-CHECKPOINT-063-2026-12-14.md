# ACU Audit Checkpoint 063 — Shared hosting and publish quota migrations 0005–0006
Date: 2026-12-14

## Two migration files reviewed on website-store-financial-ledger
1. `migrations/0005_shared_site_hosting.sql`, blob c1b0b17c2cc1b64d61226f548cf5164c7ede5b7b:
- Creates immutable release metadata keyed by (project_id,release_id), status allowlist, JSON-valid manifest, project FK cascade and project/status/time index.
- Creates site settings with current_release_id, draft/published/suspended status, globally unique platform_slug and project FK cascade.
- Creates site domains with hostname PK, platform/custom type, verification/TLS state enums, primary flag, project FK cascade, project state index and partial unique one-primary-per-project index.
- Static review: no obvious syntax/constraint defect. `current_release_id` is not a foreign key to release table; application must ensure it references an existing release belonging to the same project and only publishes a valid release. `hostname` and `platform_slug` normalization/ownership are application responsibilities. Deleting a project cascades D1 metadata but object-store cleanup must happen before deletion.
2. `migrations/0006_shared_publish_limits.sql`, blob ebfd3ff77c605436ce63dfccf5c6886e6f39fed7:
- Creates per-project/per-window request counter with nonnegative count, composite primary key, project FK cascade and window index.
- Static review: supports atomic per-project publishing quota. Window length, cap, cleanup/retention and rate-limit error behavior are application concerns.
- Both migrations depend on `website_cloud_projects` from migration 0002 and are ordered correctly in the 0001–0027 chain.

## Existing infrastructure context
- The migration comments explicitly require isolated Preview D1 before enabling shared hosting/publishing. Live Website Studio Preview has these migrations; Shared Hosting Preview also includes them through migration 0025. Production main D1 does not have the Website Studio migration ledger/schema.
- Shared hosting remains blocked by account-level R2 activation (Checkpoint 055). No R2 activation attempted under ₹0 rule.

## Next review
- Next inspect `_shared-publish-quota.js` and `publish-shared-website.js`, then published-site Worker and rollback/custom-domain handlers with their tests. Continue two files per batch.
- No migration executed, no D1 write, no R2/Worker/Pages/production/PR/branch changes, ₹0. Full audit remains INCOMPLETE.