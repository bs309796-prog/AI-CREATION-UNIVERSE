# ACU Audit Checkpoint 072 — Storefront source review, payment-branch divergence and live Preview binding
Date: 2026-12-14

## Resume and repository identity
- Resumed from Checkpoint 071 and the append-only register on `acu-master-audit-2026-12-14`.
- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`; default/Production branch: `main`.
- Production main HEAD remains `c32960650dac9eae2e090fe61e84fbf76b81aa57`.
- Active Website Studio Step 1 branch/PR #13 head remains `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`.
- Active Step 1 recursive tree: 213 entries, 197 blobs, 16 directories, truncated=false; includes 24 API routes, 17 migrations and 76 test files.
- Audit branch before this checkpoint: `55b91cae96e3b42db37aad9f650d688b6df47a97`.

## Current CI / PR / deployment evidence
- GitHub Actions run #2624 / ID `49129124295`, exact active Step 1 HEAD `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`: SUCCESS. Job steps completed successfully, including regression tests, production asset build and Preview smoke test. The job metadata did not expose the numeric test count in this inspection; use the previously recorded exact-head count only when its own evidence is available.
- PR #13 remains OPEN, DRAFT, UNMERGED, mergeable=false; base `website-studio-completion`; 138 changed files and 1,633 commits reported by GitHub.
- PR #14 remains OPEN/DRAFT on `website-store-payment-race-validation`, head `67e1036b32ee57726cba7b59aab6499c7e4d2060`, based on `website-studio-completion`; branch tree has migrations 0001–0025.
- PR #15 remains OPEN/DRAFT on `website-store-financial-ledger`, head `f66335c9eafd4f4a94b5df922010603f64a1cd72`, based on `website-studio-completion`; branch tree has migrations 0001–0027 and payment/refund/webhook APIs.
- PR #16 remains OPEN/DRAFT on `website-store-refund-write-ack-hardening`, head `b6868db2968a9e5b3255b6e79405aca1540cbe81`, based on PR #15; branch tree has migrations 0001–0027 and additional refund reconciliation hardening.
- These payment branches are not the active Step 1 PR #13 head and are not merged into it. Do not describe online payment/refund/webhook integration as part of the active Step 1 branch without a verified integration/reconciliation plan.

## Website Store source review — active Step 1 branch
Reviewed `functions/api/website-store.js`, `migrations/0013_website_storefront.sql`, `migrations/0014_website_store_order_rate_limits.sql`, `migrations/0016_platform_accounts_and_usage.sql`, `migrations/0017_website_store_tax_settings.sql`, `src/studio/store-admin.js` and the Store regression test file.
- Public GET: lists active products/categories/settings and returns a single active product by slug; requires tenant project ID and verified public origin.
- Owner POST actions include settings read/update, category CRUD, product create/update/archive, order listing, order status transitions and COD payment marking.
- Checkout currently supports Cash on Delivery only. It validates customer/address, trusted Cloudflare client IP, limits attempts to five per 15-minute window, recomputes prices/tax server-side, validates product stock/currency, creates order and line-item snapshots in a D1 batch, and relies on SQL triggers for stock reservation/restock.
- Owner operations use platform-account identity or a hashed Owner Key verifier; project scope is included in the data queries.
- Migration 0013 defines catalog, COD-only orders, order items, stock guard/reservation and cancellation-restock triggers. Migration 0017 adds configurable tax and order tax snapshots.
- Automated Store tests cover owner rejection, catalog/category operations, tax calculation, COD checkout, trusted-IP requirement, verified-origin CORS, line-item snapshots and compare-and-set order transitions. Tests use a mock D1 implementation; they do not establish live Preview or Production Store acceptance.
- Remaining Store review: finish the full handler/test matrix; inspect concurrency/affected-row behavior for product updates and every write; confirm UI-to-handler action coverage; inspect customer PII retention/deletion/export; verify stock/cancel/refund edge cases; verify browser checkout and Owner Manager on isolated Preview. Online payment/refund/webhook logic remains on separate unmerged PR branches.

## Cloudflare live state — read-only
- Account ID was resolved from the connected Cloudflare account list; no secrets were read or changed.
- Pages project `ai-creation-universe` remains connected to `bs309796-prog/AI-CREATION-UNIVERSE`, production branch `main`, build `npm run build`, output `dist`.
- Production canonical deployment remains 11-Dec main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57`.
- Exact Website Studio Feature Preview deployment `27166c16-36fb-421d-93d2-5afee9252b00` is successful at active Step 1 SHA `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`; it binds isolated Preview D1 `acu-website-studio-preview-db` (`d353b7b8-01b4-4cd4-a779-7a5eefdc2729`) and sets `PREVIEW_DB_ISOLATED=true`.
- Project-level Preview configuration still binds `DB` to Production `acu-main-db` (`7748e174-b1ff-4d00-ae99-33155bd2dafb`). The audit branch's latest Preview deployment also binds Production D1. Those Preview URLs must remain read-only; do not run mutation tests there.
- Read-only D1 schema listing for both Website Studio Preview and Shared Hosting Preview showed Store payment/refund ledger tables alongside catalog/order tables. The previously saved migration-ledger checkpoints must be reconciled against current `d1_migrations` results and the exact branch migrations before any write-capable test.
- No Cloudflare configuration, database, deployment, Access policy, DNS, secret, Worker, production or paid resource was changed.

## Master-plan/history reconciliation
- Read the active Unified Master Roadmap, Development Control Ledger, Project History Inventory, Granular Master Task Register and Completion Plan.
- Unified Master Roadmap explicitly states it preserves the owner's original 25-Nov “ZERO TO FINAL MASTER DEVELOPMENT ROADMAP” and later product-plan requirements.
- The original 25-Nov roadmap was not found as a standalone file in the current main/docs listing or repository text search; use the Unified Master Roadmap as the consolidated index and keep the original owner-supplied roadmap requirement source marked as a historical-source retrieval/reconciliation item until its exact original artifact is located.
- Website Studio remains the first priority; do not move to Game Studio. The full Website Studio acceptance definition still requires real integration, security, accessibility, device, export, publishing, cloud project, form and runtime evidence, not just code/CI.

## Safety
- Read-only inspection only; no source code, tests, migration, D1 data/schema, Pages settings, Access, secrets, DNS, PR state or Production changed.
- Strict ₹0 maintained.
- Full audit remains INCOMPLETE. This checkpoint is a progress record, not a completion declaration.

## Exact next audit actions
1. Reconcile active Step 1 Store code and tests against PR #14/#15/#16 without merging or copying divergent code; document dependencies and choose a safe integration order only after source/diff review.
2. Retrieve exact migration ledger rows for Website Studio Preview and Shared Hosting Preview; compare to migrations 0001–0027 in the corresponding branch and identify the missing/applied set.
3. Continue the first NOT AUDITED source items in the register: complete Store handler/test matrix, then Accounts/Cloud Projects, Publishing/Hosting and remaining API route files.
4. Review all open PRs and branch dependencies; preserve PR #13 as draft/unmerged.
5. Continue original-roadmap traceability and Website Studio granular task reconciliation. Do not publish an overall completion percentage until task denominator and evidence are current.
