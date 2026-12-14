# ACU Audit Checkpoint 073 — Exact D1 migration ledger reconciliation
Date: 2026-12-14

## Scope and method
- Continued from saved Checkpoint 072.
- Used Cloudflare D1 query endpoint with SELECT-only SQL against the exact database IDs.
- Queried `d1_migrations` ordered by migration name on Website Studio Preview, Shared Hosting Preview and Production `acu-main-db`.
- All successful SELECT results reported `changed_db=false` and `rows_written=0`; Production query failed only because the migration ledger table does not exist. No D1 data or schema was changed.

## Verified migration ledgers
### Website Studio Preview
Database: `acu-website-studio-preview-db`
ID: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`
- Exactly 27 applied migration rows: 0001 through 0027.
- Migrations 0026 `website_store_webhook_processing_lease` and 0027 `website_store_webhook_claim_token` are present.
- D1 reports rows_read=27, rows_written=0, changed_db=false.

### Shared Hosting Preview
Database: `acu-shared-hosting-preview-db`
ID: `3508ed1e-2a55-4209-b2bb-e5d7516bb113`
- Exactly 25 applied migration rows: 0001 through 0025.
- Migrations 0026 and 0027 are absent.
- D1 reports rows_read=25, rows_written=0, changed_db=false.
- This confirms the two-migration gap recorded in earlier checkpoints.

### Production
Database: `acu-main-db`
ID: `7748e174-b1ff-4d00-ae99-33155bd2dafb`
- SELECT from `d1_migrations` returned SQLite error `no such table: d1_migrations`.
- This confirms Production does not have the same migration-ledger table used by the Preview databases. Do not infer Production schema from Preview migration counts; continue with read-only `sqlite_master` and targeted table/column inventory.
- No Production write occurred.

## Branch-to-database implication
- Active Step 1 branch `website-studio-step1-editor-accessibility` contains only migrations 0001–0017.
- Separate PR #14 branch contains 0001–0025.
- Separate PR #15 and #16 branches contain 0001–0027.
- Website Studio Preview DB has 0001–0027 applied even though active Step 1 source branch has only 0001–0017. This is a deliberate cross-branch/schema divergence that must be documented before integration or any test that assumes branch-local migration parity.
- Shared Hosting Preview has 0001–0025, matching the PR #14-era migration depth, not the latest PR #15/#16 27-migration depth.

## Next actions
1. Review migrations 0018–0027 and their dependent Store payment/refund/webhook handlers/tests on PR #15/#16; trace the full dependency graph and compare with active Step 1 branch.
2. Determine whether the Website Studio Preview DB's 27 migrations are compatible with active Step 1 runtime code; do not apply, roll back or mutate migrations during audit.
3. Continue Production read-only schema/column inventory; preserve legacy Nexus tables and records.
4. Keep PR #13 and payment PRs unmerged pending safe integration, complete CI and Preview acceptance.
5. Continue remaining source/API review and historical roadmap traceability.

## Safety
- No code, tests, migration, D1 data/schema, Cloudflare configuration, Access, secret, DNS, PR, deployment, Production or paid resource changed.
- Full audit remains INCOMPLETE.
