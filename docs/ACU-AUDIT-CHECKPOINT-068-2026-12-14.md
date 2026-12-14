# ACU Audit Checkpoint 068 — Billing foundation and Blog CMS migrations 0011–0012
Date: 2026-12-14

## Two migration files reviewed on website-store-financial-ledger
1. `migrations/0011_billing_subscriptions.sql`, blob ba844fa4a427a9697f7e69f90cae0c6e5be2de40:
- Creates plan catalogue with INR paise amount fields, included credits, JSON entitlements and active flag; seeds Free active and paid plans inactive with NULL pricing.
- Creates user subscriptions, billing orders, provider webhook events and append-only credit ledger with status/type checks, unique provider subscription/order IDs (partial), unique webhook provider/event ID and idempotent credit key.
- Static follow-ups: no FK from user_id to platform profile/user identity; provider/currency strings are not constrained to supported values; `entitlements_json` is not CHECKed with json_valid; no webhook processing lease/token fields unlike Store webhook; subscription overlap/one-active-plan invariant is application-level; credit debit atomicity and webhook replay must be proven in handler/tests. Free plan seeded active; paid plans inactive/NULL price, so this migration alone does not enable monetization.
2. `migrations/0012_website_blog_cms.sql`, blob c2e48d326a0df12bfaae5aa9ba25bc48437576c2:
- Creates tenant-scoped blog categories and posts, unique category slug/name and post slug per project, category/status/public indexes, post status enum draft/published/archived and project FK cascade.
- Static follow-ups: post category_id FK references category primary key only, not composite (project_id,category_id); API must verify category belongs to same project to prevent cross-tenant category association. `tags_json` lacks JSON validity check; slug/name case normalization and publication timestamp consistency are application responsibilities.

## Cross-system relevance
- Generation quota helper reads subscription_plans.entitlements_json and user_subscriptions; migration 0016 later adds account generation counters. Billing handler and webhook tests need to prove only verified provider events can grant plans/credits and all credits remain ledger-auditable.
- Blog CMS migration is in the 27-step Website Studio Preview chain; public publishing and owner/admin CRUD endpoints must be tested against tenant ownership and published status.

## Safety and status
- Static SQL review only. No billing account/provider request, payment, D1 migration, credit change, secret or production mutation; ₹0.
- Full audit remains INCOMPLETE. Next review billing and blog API handlers/tests and migrations 0013/0014.