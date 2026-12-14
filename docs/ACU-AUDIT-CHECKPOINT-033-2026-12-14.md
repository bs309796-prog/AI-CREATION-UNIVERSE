# ACU Audit Checkpoint 033 — 14 December 2026
## Focus: Store payment webhook claim fencing and refund acknowledgement PR review

Reviewed PR #15 (`website-store-financial-ledger`) and PR #16 (`website-store-refund-write-ack-hardening`) diffs, focusing on:
- `functions/api/website-store-webhook.js`
- `functions/api/website-store.js`
- `tests/website-store-webhook.test.js`
- `tests/website-store.test.js`
- migrations `0026_website_store_webhook_processing_lease.sql`, `0027_website_store_webhook_claim_token.sql`

### PR #15 positive source changes
- Adds an atomic five-minute processing lease and random claim token to webhook events.
- Financial UPDATE statements are fenced by an EXISTS predicate requiring the event still be in received/failed state and still owned by the same claim token.
- Event completion is conditional on exact claim timestamp and token; a stale worker cannot clear a newer claim.
- Adds stale-lease recovery and stale-worker takeover tests for payment authorization/failure, capture, partial refund and legacy refund paths.
- Adds changed-row acknowledgement checks and reconciliation reads around payment capture and partial-refund finalization.
- Migrations 0026 and 0027 add the lease timestamp/index and claim-token column.

### PR #15 open concerns
- Lease duration is fixed at five minutes; confirm processing timeout/lease policy and recovery under delayed requests. Fencing protects financial UPDATEs after takeover, but the complete set of read/write branches still needs test coverage and review.
- `claimScopedDatabase.prepare` fences SQL beginning with UPDATE only. Confirm every financial mutation in the webhook handler passes through this wrapper and no mutation path bypasses the claim fence.
- Some status/ignored branches call `finish` and update event state outside the financial batch; confirm their status transitions are safe under every duplicate/out-of-order event.
- D1 batch and fake test database semantics differ; tests are simulated in-memory and are not real D1 concurrency evidence.
- Migration 0026/0027 parity remains known incomplete on Shared Hosting Preview (only migrations 0001–0025 recorded earlier); do not deploy PR15-dependent code there until both migrations are applied and verified on the intended isolated Preview DB.
- No webhook request, Razorpay API call, financial mutation or migration was executed.

### PR #16 findings
- Tightens online payment verification so the order can be marked paid only when the matching payment attempt is already captured and matches project/order/gateway order/payment ID/amount/currency.
- Checks provider refund identity, amount and currency before ledger writes.
- Adds acknowledgement and reconciliation checks after refund ledger writes; errors tell operators not to retry blindly and to reconcile with merchant dashboard.
- Failed refunds are returned as unsuccessful (502) even when an idempotent refund record is reused.
- However, the only test addition visible in `tests/website-store.test.js` is a source-string assertion for the payment verification SQL predicate. It does not execute the route or test real/fake DB state transitions, refund identity mismatch, failed refund, batch failure, write acknowledgement, retry/idempotency or reconciliation paths.
- PR #16 is stacked on PR #15; it must be validated against the exact integrated head, not reviewed as a standalone release.

### Critical remaining financial acceptance
- Full code review of all changed files in PR15/16 and exact branch ancestry/CI.
- Realistic D1 integration tests for concurrent webhook delivery, lease takeover, partial refunds, provider timeout after provider success, failed DB batch, duplicate event and cross-project isolation.
- Confirm transaction atomicity/changed-row semantics with Cloudflare D1, not just fake DB.
- Confirm migration 0026/0027 are applied to the correct dedicated Preview DB before testing.
- Verify payment credentials encryption key and webhook secrets are configured in intended environment without exposing values; no live payment until explicit authorization and safe test credentials.
- Verify Store dashboard ledger aggregation avoids double counting legacy full refunds and new partial-refund records.

### Safety
No tests run, no PR state changed, no merge, no migration applied, no D1/Razorpay/financial mutation, no deployment/config/secret change, and no spending. Full ACU audit remains **NOT COMPLETE**.
