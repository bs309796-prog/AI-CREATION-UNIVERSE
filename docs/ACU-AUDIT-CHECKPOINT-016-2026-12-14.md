# ACU Master Technical Audit — Checkpoint 016
Date: 2026-12-14
Branch: website-studio-step1-editor-accessibility (read-only source review)

## Scope completed in this segment
- Verified exact inventories: 17 migrations, 20 functions/api entries including nested directories, 6 scripts, 76 tests, 2 workflows, and one published-sites Worker directory.
- Inspected migrations 0013, 0014, 0015, 0017; Store API route; Store tests; Blog tests/rendering tests; shared Preview guard, platform JWT auth, public-origin helper; platform account and billing migrations.

## Corrections / confirmed findings
1. Inventory reservation is implemented in migration 0013: BEFORE INSERT trigger rejects unavailable/out-of-stock product lines; AFTER INSERT trigger decrements finite inventory; cancellation trigger restocks quantities once. Handler submits order plus all order items using D1 batch. The earlier concern that decrement was absent is resolved at schema level, not a confirmed defect.
2. Remaining stock verification gap: website-store.test.js mock simulates decrement in its fake DB; it does not execute real SQLite triggers. No migration-backed integration test was found in this pass for stock guard, decrement, cancellation restock, or batch rollback. Mark implementation PRESENT; database-level behavior UNVERIFIED.
3. Confirmed archive_product CORS bug: branch returns raw reply() for success and 404 rather than send() (which applies verified-origin CORS headers). Other Store owner actions use send. Cross-origin admin callers may be unable to read the response.
4. Confirmed checkout rate-limit behavior: rate-limit attempt is inserted/incremented before cart shape, item, stock, and price validation. Invalid attempts consume the 5-per-15-minute allowance.
5. Store orders contain customer name/email/phone/address. Reviewed migration defines no retention/deletion/export policy or access audit trail for this PII. Governance/privacy follow-up; not evidence of exposure.
6. verifyWebsitePublicOrigin permits requests with no Origin header; explicit origins are validated and cross-origin requires project-bound verified published origin. CORS headers are added only when an allowed Origin is present.
7. Platform auth verifier checks JWT signature (HS256 secret or ES256/RS256 JWKS), issuer, audience, role, expiry, subject format. Runtime configuration/provider connectivity and key-rotation behavior are not verified.
8. Preview guard still has substring host matching and defaults unknown hostnames to allowed; earlier Preview D1 binding identity conflict remains release-blocking. No Preview writes performed.
9. Migration 0017 adds tax settings and order tax snapshots; 0013 creates storefront tables and stock triggers; 0014 rate limit table; 0015 published-origin table; 0016 platform owner mapping/profile/usage tables. Migration ordering/application parity across Production/Preview needs reconciliation.
10. Blog rendering tests assert text-node rendering, safe links/images and no raw innerHTML in renderer. These are source-assertion tests, not a real browser/XSS integration run.

## Not done / release gates
- No test suite executed in this segment; no live D1 migration or trigger execution.
- No Production or Preview DB writes, Cloudflare config changes, deployment, merge, paid resources, or code fixes.
- Full 25 Nov 2026 original user-approved roadmap not yet located; 30 Nov consolidated plan explicitly says it does not replace it.
- Remaining API routes, nested account/billing/contact-inbox handlers, all scripts/workflows/Workers, all tests, UI manual acceptance, migration parity and Cloudflare runtime identity require further review.
- Full-system audit remains NOT COMPLETE. Do not report completion percentage until duplicate requirement IDs and source scope are reconciled.

## Evidence paths reviewed
- migrations/0013_website_storefront.sql; migrations/0014_website_store_order_rate_limits.sql; migrations/0015_website_published_origins.sql; migrations/0017_website_store_tax_settings.sql
- functions/api/website-store.js; functions/api/_contact.js; functions/api/_platform-auth.js; functions/api/_website-public-origin.js
- tests/website-store.test.js; tests/website-store-admin-filter.test.js; tests/website-blog.test.js; tests/website-blog-rendering.test.js
- migrations/0011_billing_subscriptions.sql; migrations/0016_platform_accounts_and_usage.sql