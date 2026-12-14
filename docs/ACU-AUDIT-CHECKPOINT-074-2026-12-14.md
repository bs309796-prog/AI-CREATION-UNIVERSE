# ACU Audit Checkpoint 074 — Payment webhook legacy-route and tenant-idempotency review
Date: 2026-12-14

## Scope
- Continued read-only review of PR #16 branch `website-store-refund-write-ack-hardening` at `b6868db2968a9e5b3255b6e79405aca1540cbe81`.
- Reviewed migrations 0018–0027, `functions/api/website-store-webhook.js`, `functions/api/website-store-payment-webhook.js`, `functions/api/_store-payment-vault.js`, `functions/api/_razorpay.js`, `tests/website-store-payment-webhook.test.js`, `tests/website-store-webhook.test.js`, plus Store/checkout/payment UI references in `src/WebsiteStudio.jsx` and `functions/api/website-store.js`.
- These files are on PR #16's separate payment branch, not active Step 1 PR #13.

## Payment migration review
- 0018 creates tenant-scoped media asset metadata intended for R2 object storage.
- 0019 stores tenant-specific Razorpay key ID and AES-GCM-encrypted key/webhook secrets; online checkout defaults disabled.
- 0020 adds tenant-scoped payment attempts and webhook event idempotency.
- 0021 changes webhook uniqueness from provider+event ID globally to provider+project+event ID (tenant scoped).
- 0022 adds multiple payment attempts per order for retries.
- 0023 adds legacy full-refund tracking columns/indexes.
- 0024 adds a separate durable partial-refund ledger.
- 0025 allows only one active partial refund per payment attempt.
- 0026 adds webhook processing lease timestamp/index.
- 0027 adds webhook claim token.
- These migrations are applied on Website Studio Preview (0001–0027) but only exist in PR #15/#16 branches; active Step 1 source still has only 0001–0017.

## Positive controls in newer webhook path
- `website-store-webhook.js` uses bounded streaming body read, validates event/signature headers, verifies HMAC over the raw body, resolves tenant payment records, checks tenant-specific webhook secret, uses a five-minute processing lease and claim token, fences financial UPDATE statements to the current claim, checks affected-row counts and performs read-back reconciliation.
- It supports payment authorization/capture/failure and legacy/partial refund events, with provider-ID/amount/currency checks and refund-ID collision checks across legacy and partial-refund ledgers.
- `_store-payment-vault.js` uses AES-GCM with a 12-byte random IV and a configured 32-byte `PAYMENT_ENCRYPTION_KEY`; secret material is not returned to the browser in the inspected UI/source.
- The payment UI and online checkout/refund actions are present on PR #16's `src/WebsiteStudio.jsx`; PR #13 active Step 1 branch does not yet have the corresponding online-payment integration verified.

## New security/idempotency finding — legacy webhook route
- PR #16 branch still contains `functions/api/website-store-payment-webhook.js` alongside the newer `functions/api/website-store-webhook.js`.
- The legacy handler does not call `previewDatabaseIsolated()`; it can reach DB-backed processing without the preview-write guard used by the newer handler.
- It performs payment/order UPDATEs in a D1 batch without checking affected-row counts/read-back, and its duplicate-event lookup filters only by provider+provider_event_id even though migration 0021 changed uniqueness to provider+project_id+provider_event_id. A same event ID in another tenant can therefore cause an incorrect duplicate acknowledgement if event IDs are not globally unique across merchant accounts.
- Its test file covers basic signature success/failure and duplicate delivery, but does not cover Preview DB isolation, cross-tenant event-ID collision, or zero-row payment/order writes.
- No frontend reference to the legacy route was found in the inspected PR #16 WebsiteStudio source. Treat it as a potentially redundant exposed Pages Function route until routing is explicitly verified. Recommended remediation for the development branch: remove the obsolete route or make it delegate to the guarded handler; add regression tests for isolation, tenant-scoped duplicate detection and affected-row/read-back checks. Do not change it during this audit.

## Other integration notes
- PR #16 Store API/UI contains online checkout, payment account setup, retry, full/partial refund and ledger/diagnostics UI. It remains separate from PR #13; integration must preserve the active Step 1 editor changes and all PR #15/#16 payment safety work.
- Migration 0018 and media implementation require an R2 bucket/binding. Strict ₹0 means do not activate R2 or any paid resource; treat media persistence as blocked until a free/approved storage path exists.
- `previewDatabaseIsolated()` permits the canonical production Pages hostname and requires `PREVIEW_DB_ISOLATED=true` for Pages preview hostnames. New webhook handler uses this guard; legacy handler does not.

## Safety and next action
- Source/test inspection only. No code, tests, migrations, D1 data/schema, Cloudflare settings, R2, secrets, Access, DNS, PR state, deployment or paid resource changed.
- Full audit remains INCOMPLETE.
- Next: inspect full PR #16 Store API route-by-route and its tests; compare PR #15/#16 changes to PR #13; inspect R2 media dependencies and payment credential readiness; continue remaining platform/API files and original-roadmap traceability.
