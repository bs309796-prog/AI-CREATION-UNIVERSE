# ACU Audit Checkpoint 060 — Webhook lease migrations 0026–0027 and handler/test cross-review
Date: 2026-12-14

## Two migration files reviewed on website-store-financial-ledger HEAD f66335c9eafd4f4a94b5df922010603f64a1cd72
1. `migrations/0026_website_store_webhook_processing_lease.sql`, blob 4ed58c9ec577cd4913313e845ad4aa4371844e12: adds nullable processing_started_at and an index over provider/project/status/start time. This supports lease lookup but by itself does not enforce exclusive ownership; correctness depends on atomic conditional UPDATE and token fencing in application.
2. `migrations/0027_website_store_webhook_claim_token.sql`, blob 3b81b66c956cbeeb6059dc14dc70395fd64a7a0f: adds nullable processing_claim_token. This is used as a fencing token to prevent an expired/stale worker from applying updates after another worker takes over.
- Both migrations are present in Website Studio Preview ledger 0001–0027 and Shared Hosting Preview ledger 0001–0025? Correction: 0026/0027 are absent from Shared Hosting Preview ledger; Website Studio Preview has 0026/0027. Shared Hosting Preview remains at 0025.

## Handler/test cross-review
- `functions/api/website-store-webhook.js`, blob 0e08aba7e54d274b2fd2f7c77e9bc6c5ed715a20, uses `previewDatabaseIsolated`, a five-minute lease, random claim token, conditional claim and claim-token-fenced UPDATE wrapper. Event completion clears lease/token only when the same timestamp/token still owns the claim. Payment and partial-refund paths verify DB update counts before accepting financial state changes.
- `tests/website-store-webhook.test.js`, blob f06ebad0874cee919b6ba1cbd7831369e9a795b6, includes tests for duplicate events, active lease, expired lease recovery, worker takeover, stale worker fencing, payment race, refund processing/failure, partial refund reconciliation and cumulative full-refund state. These are automated unit tests with mocked D1, not live Razorpay/provider/real D1 acceptance.
- A second endpoint remains in the same branch: `functions/api/website-store-payment-webhook.js`, blob 6acdedbe6d8e30458e469f1d6209fe3acad2d816. It implements an older captured/failed-payment webhook flow, uses a different 256 KiB limit and legacy event insert/batch, and does NOT use `previewDatabaseIsolated`, processing_started_at or processing_claim_token lease fencing. Its test `tests/website-store-payment-webhook.test.js`, blob 07aaee1f47c5f551c8265067a28d291d258c5aea, covers only basic capture/signature/duplicate behavior.
- This creates an important unresolved dual-endpoint risk: two payment webhook routes with different security/isolation/idempotency controls. Need trace UI/API configuration, Razorpay dashboard callback URL documentation, Pages routing, and tests to establish whether legacy endpoint is externally reachable/configured. Do not claim exploitable without confirming routing/provider configuration; do not enable real payment gateway until endpoint consolidation/deprecation and route-level security tests are complete.
- The new webhook endpoint includes a preview isolation guard, but that guard itself must be validated against Production and isolated Preview behavior; no external live payment provider or production test performed.

## Database ledger correction
- Website Studio Preview D1 has migration ledger 0001–0027.
- Shared Hosting Preview D1 has migration ledger 0001–0025; migrations 0026 and 0027 are absent there. Earlier broad notes that 0026/0027 existed in both Preview ledgers are incorrect; this checkpoint corrects that statement.

## Safety and status
- Static review only. No SQL migration executed, no real webhook sent, no D1 write, no payment gateway activation, no code/PR/branch/production/Cloudflare configuration change, ₹0.
- Full audit remains INCOMPLETE. Next: trace both webhook endpoint callers/routes and review migrations 0001–0015 on canonical branches, then continue API files two at a time.