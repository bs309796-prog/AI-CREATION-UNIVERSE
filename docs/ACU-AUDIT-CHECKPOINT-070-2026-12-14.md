# ACU Audit Checkpoint 070 — Published-origin and account-usage migrations 0015–0016; billing scope
Date: 2026-12-14

## Two migration files reviewed on website-store-financial-ledger
1. `migrations/0015_website_published_origins.sql`, blob a4fbcfa1591549811e9633a7dd825ca460e319da: creates hostname-keyed registry of verified Pages/shared origins with project FK cascade, provider allowlist pages/shared, active boolean, verified/created/updated timestamps and project index. Static structure coherent; application must normalize hostname, enforce provider ownership/verification before activation, handle shared/custom-domain lifecycle and prevent stale origin records after unpublish/domain removal.
2. `migrations/0016_platform_accounts_and_usage.sql`, blob 7c8edcdb9a35a24746d0f09df6d1caf8692282c5: adds owner_user_id + index to cloud projects; creates platform profile table with verified boolean and account daily generation limit table. Previously reviewed in Checkpoint 053 on Step 1 branch; same blob SHA confirms exact same migration content on financial-ledger branch. No FK from user_id/owner_user_id to identity provider/profile; account ownership/session validation is application-level. Email verification must be checked server-side before linking project.
- Production `main` contains only migrations 0001 and 0002; files 0015/0016 are absent from main. This reinforces that feature-branch migration chain is not deployed to Production.

## Billing implementation scope check
- Current branch contains `functions/api/billing/plans.js` and `tests/billing-plans.test.js`, but recursive API tree contains no subscription purchase/checkout handler, billing webhook receiver, credit-pack purchase handler or admin subscription/credit adjustment endpoint. Migration 0011 provides schema only; generation quota references credit_ledger, but end-to-end payment-to-subscription/credit grant workflow is not present in this branch inventory.
- Public plan endpoint only reads active plans and exposes display name/order/prices/credits; four tests cover filtering, sanitization and missing DB. Paid plans are seeded inactive with NULL pricing. Billing/monetization should be considered schema foundation only, not implemented/launch-ready.

## Branch/schema evidence
- `website-store-financial-ledger` HEAD f66335c9eafd4f4a94b5df922010603f64a1cd72 includes migrations 0001–0027. Production main HEAD c32960650dac9eae2e090fe61e84fbf76b81aa57 has only 0001–0002.
- Main branch not containing migration 0015/0016 means no claim of production account-based generation, published-origin registry, Store, Blog, payment or shared-hosting schema readiness is justified.

## Safety and status
- Read-only source/tree review; no subscription/payment/provider call, no migration, D1 write, code/secret/PR/branch/production mutation, ₹0.
- Full audit remains INCOMPLETE. Next: inspect website_published_origins API helper, billing plan endpoint tests and complete Blog handler; then migrations 0017 onward already have partial evidence.