# ACU Audit Checkpoint 058 — Partial refund ledger migrations 0024–0025
Date: 2026-12-14

## Two-file SQL source review — website-store-financial-ledger
1. `migrations/0024_website_store_partial_refund_ledger.sql`, blob 9607f12575b597525769382a29cd88fff4a7ed8d:
- Creates `website_store_payment_refunds` with tenant/project, order and payment-attempt FKs (cascade delete); stores gateway payment/refund IDs, amount, currency, bounded refund status, tenant-scoped idempotency key, failure description and timestamps.
- Adds tenant-scoped partial unique index on non-null gateway_refund_id; indexes order chronology and attempt/status.
- Static review: structure supports multiple refunds per payment attempt and scoped idempotency. Potential requirement to verify: amount_minor CHECK >=100 enforces a minimum refund of 100 minor units (e.g. INR ₹1.00), not merely >0. Confirm this is an intentional business rule; otherwise legitimate small refunds are rejected. currency only checks length 3, so application must enforce ISO-4217 uppercase/allowed currency and match captured payment. The table does not have a composite DB constraint tying gateway_payment_id to payment_attempt_id/project; API must enforce exact captured-attempt identity.
2. `migrations/0025_website_store_refund_active_guard.sql`, blob 6d1f4a43cb26400ced5a94d437be6f499f28e479:
- Adds a partial unique index on (project_id,payment_attempt_id) where status is requested or pending, preventing two unresolved refund requests on the same payment attempt while permitting another after processed/failed.
- Static review: sensible concurrency guard. App must use atomic state transitions and handle uniqueness violations as conflicts/retry-safe errors; test transition from active to failed/processed and then next request.
- Both migration names are present in Website Studio Preview ledger 0001–0027 and Shared Hosting Preview ledger 0001–0025; no migration executed.

## Current cumulative migration source review status
- Static source review batches recorded: 0016–0019 (Checkpoints 053–054), 0020–0023 (Checkpoints 055–056), 0024–0025 (Checkpoint 058). Migrations 0001–0015 and 0026–0027 still need review/reconciliation against their branch-specific definitions and application code. Prior history includes earlier work on some of 0001–0015, but this audit must cite exact file/branch SHA evidence before marking accepted.
- No source, PR, branch, production, D1, Pages, Access, secrets, DNS or R2 mutation; no migration applied; ₹0. Full audit remains INCOMPLETE.