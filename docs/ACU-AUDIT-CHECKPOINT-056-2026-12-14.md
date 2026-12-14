# ACU Audit Checkpoint 056 — Payment retry and refund migration review 0022–0023
Date: 2026-12-14

## Branch inventory refinement
- Security branch `security/ws-sec-001-session-owner-key-vault` HEAD caab9ec5e1e88e5a15c70788d43f882af07cf012 has 188 blobs: 17 docs, 72 tests, 24 API route/helper files, 17 SQL migrations, 41 src files (remaining config/workflow/scripts/public assets).
- This branch contains security and UI acceptance tests absent from some earlier inventories, including session-owner-key-vault, accessibility, performance telemetry, ZIP import, touch targets, editor interactions and Preview isolation. It is an additional high-priority source branch and must be compared with the Step 1 and completion branches before selecting canonical source.
- Branch purpose/PR linkage is not yet fully established; do not merge or assume deployed.

## Two-file SQL source review — migrations 0022 and 0023 (website-store-financial-ledger)
1. `migrations/0022_website_store_payment_retries.sql`, blob a7e5ec7fa4d35a5146f321a77f19b21938cd043c:
- Rebuilds website_store_order_payments to support multiple gateway attempts per order. Adds attempt_number >0 default 1, UNIQUE(project_id,order_id,attempt_number), retains tenant-scoped unique gateway order/idempotency/payment IDs, copies old rows with attempt_number=1, then drops v1 and recreates project/status and order/attempt indexes.
- Static review: migration is internally consistent with prior 0020 unique order_id (one old attempt per order). Follow-up must test migration from realistic old data, ensure order stock reservation remains unchanged on retries, and verify application logic always increments attempt_number under concurrency and does not reuse gateway order IDs/idempotency keys.
2. `migrations/0023_website_store_refund_tracking.sql`, blob 5c74bdaada6a73e812e8d3d7455d5ea016b9cd3f:
- Adds gateway_refund_id, positive refund_amount_minor, refund_status enum requested/pending/processed/failed, refund_idempotency_key, and non-null refund_failure_description. Adds tenant-scoped partial unique indexes for non-null gateway refund ID and refund idempotency key.
- Static review: sensible tenant-scoped uniqueness and nullable legacy compatibility. No schema CHECK caps refund_amount_minor at captured amount; application must enforce <= captured/remaining amount and currency consistency. Must test repeated/partial refunds and concurrency, plus webhook reconciliation.
- Both migration 0022 and 0023 appear in the Website Studio Preview ledger and Shared Hosting Preview ledger (from live D1 audit); no migration was executed during this review.

## Audit progress
- Checkpoints 002–055 are present in GitHub; Checkpoint 055 and register were fetched and verified before starting this batch.
- No code, PR, branch, Production, D1, Pages, Access, secrets, DNS or R2 changes. No migration applied. ₹0.
- Full audit remains INCOMPLETE. Continue from Checkpoint 056 with migrations 0024 and 0025, then compare canonical branches and review API/source files in two-file batches.