# ACU Master Technical Audit — Checkpoint 037
Date: 14 December 2026
Audit source: `website-studio-step1-editor-accessibility` at reviewed HEAD `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`
Audit branch: `acu-master-audit-2026-12-14`

## Scope reviewed
- `functions/api/shared-domain.js` complete, including add/status/retry/primary/remove paths.
- `migrations/0008_shared_custom_domains.sql`.
- `functions/api/account/config.js`.
- `tests/account-api.test.js`, `tests/billing-plans.test.js`, `tests/cloud-project.test.js`, `tests/cloud-project-session-load.test.js`, `tests/website-store.test.js`, `tests/website-store-admin-filter.test.js`.
- `functions/api/website-store.js` complete.
- Recursive tree searched for account/billing/shared-domain/store/cloud-project tests. Exact discovered tests: account-api, billing-plans, cloud-project, cloud-project-session-load, website-store, website-store-admin-filter. No dedicated shared-domain test file exists in this branch tree.

## Findings
1. Shared-domain API primary action checks provider verification/TLS state, then batches clear-primary and set-primary updates. There is no explicit changed-row acknowledgement or transaction-level conditional guard that the target row remains verified at write time; concurrent state changes should be tested.
2. Shared-domain remove calls Cloudflare DELETE first, then D1 batch delete; on D1 failure, retry is intentionally supported by treating provider 404 as already absent. This is recoverable but leaves a temporary provider/D1 mismatch and needs fault-injection coverage.
3. Shared-domain add compensates Cloudflare hostname creation if D1 persistence fails. If compensation also fails, only a console error is recorded; operational reconciliation is needed.
4. Migration 0008 only adds four columns to `website_site_domains`; it does not create the table. It depends on the prerequisite base schema and correct migration ordering.
5. Account config endpoint simply returns `publicPlatformAuthConfig(env)`; its account-api test checks missing public Supabase settings and no private readiness exposure in that case. Need inspect helper for exact allowlist and configured behavior.
6. Account API tests cover unauthenticated requests and Preview shared-D1 guard. They do not test verified-user profile persistence, project-list ownership scoping, or concurrent claim race. Claim handler still does not inspect UPDATE changed-row count after prior SELECT, so a race may falsely report linked success.
7. Billing plan tests cover active-only field projection, invalid amount normalization, no-store unavailable response, short cache, and Preview DB isolation. No payment-provider integration is present in this public catalogue test scope.
8. Website Store API bounds request body by streaming at 64 KiB, checks public origin, and uses CF-Connecting-IP-only order rate limiting. COD order creates order + item rows in one D1 batch, validates product availability/currency/stock and computes tax/shipping. Admin actions require owner key or linked platform user.
9. Store archive_product returns bare `reply(...)` for success and not-found rather than the local `send(...)` CORS wrapper. This confirms the previously noted CORS inconsistency: browser admin requests from a verified published origin may be unable to read this action's response.
10. Store checkout rate-limit attempt is recorded before cart item validation and order creation; malformed carts can consume the 15-minute attempt allowance. Rate cap is five attempts per project/IP per 15 minutes.
11. Store checkout stores customer name, email, phone, shipping address, and customer note. A documented retention/deletion lifecycle for this PII was not found in this inspected scope; privacy/retention policy review remains required.
12. Store tests use fake D1 and do not exercise real D1 concurrency, actual browser CORS, live public-origin registry, production data, or customer PII lifecycle. CSV tests cover formula injection protections and UI filters.
13. Cloud project test file is extensive (47,766 chars), but its fake DB implementation cannot establish actual D1 transaction/RETURNING behavior or R2 cleanup consistency. Continue targeted review of delete/restore tests and migration foreign-key relationships.

## Safety / operations
- Read-only source and test inspection only.
- No test suite executed in this audit batch; test files were read, not run.
- No D1 writes, migrations, R2 operations, provider calls, domain/DNS changes, PR merges, branch changes, deployments, secrets/config changes, or spending.
- Production remains untouched; strict ₹0 policy maintained.

## Remaining
- Inspect `_platform-auth.js` public config and all auth edge cases.
- Finish cloud-project tests and schema/FK audit for delete/restore orphan records.
- Inspect all remaining route/helper/test files and map every UI caller.
- Continue Owner Key dataflow review and browser/mobile acceptance.
- Reconcile live Cloudflare bindings/Access/R2/Pages Preview vs Production.
- Review all PR diffs/ancestry and final authoritative roadmap.
- Full audit is NOT COMPLETE.
