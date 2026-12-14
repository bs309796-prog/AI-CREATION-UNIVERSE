# ACU Audit Checkpoint 069 — Storefront and checkout rate-limit migrations 0013–0014
Date: 2026-12-14

## Two migrations reviewed on website-store-financial-ledger
1. `migrations/0013_website_storefront.sql`, blob 66ef46cf70c428cd9db1dced3c0d7ab335eb0a85:
- Creates tenant-scoped categories/products/settings/orders/order items; checks prices/inventory/status/payment method/quantity; product and order snapshots; indexes; trigger validates active/in-stock product, reserves stock on line-item insert, restocks when order transitions to cancelled.
- Static follow-ups: product/category FK and order/item FK are single-column, so application must verify same project for category/order/product; handler currently scopes product and order by project. Cancellation trigger restocks once per transition into cancelled, so app must keep cancelled terminal (handler transition map does). Deleting/recreating items or unusual manual D1 writes require safeguards. Currency only checks length 3; API must enforce uppercase supported ISO codes. Shipping/tax snapshots were added later by migration 0017.
2. `migrations/0014_website_store_order_rate_limits.sql`, blob af8aa00b9d43344d84ec820c64c62f32bd5f145a:
- Creates per-project/IP order rate record with window_start integer, attempt_count nonnegative and composite PK (project_id,ip_hash). Window reset is implemented by application updating same row, not by storing one row per time window.
- `website-store.js` source line ~135 atomically UPSERTs counter, resets to 1 when window_start changes, and rejects after 5 attempts; message says wait 15 minutes. Confirm `window_start` is computed in 15-minute buckets and retention cleanup exists; no cleanup is defined in this migration.

## Store API and tests cross-check
- `functions/api/website-store.js`, blob 3cdbf8d56599b46928a7af787e14ace6758f8d01, uses project-scoped product lookups, server-side price/tax calculations, stock snapshots/triggers, online-payment activation gates, fresh retry attempt/idempotency, owner-authenticated management, and compare-and-set order status transitions; cancellation is terminal and blocks captured/active online payment attempts. Full file remains to be reviewed line by line.
- `tests/website-store.test.js`, blob 9aab497884d1d8ffd0318977a8b0703b750b43f0, contains 29 named tests across owner auth, product validation, server totals/tax, trusted CF IP, CORS, stock, order status races, COD, payment vault, retry/idempotency, activation gates and financial ledger. Mocked D1/provider only.
- `functions/api/website-blog.js`, blob 7a67cf9c5986f91c8f77c913846358cae83fe5f2, partial review confirms categoryId is checked against project_id on create/update, addressing the schema's non-composite FK concern. Public API filters published posts and uses verified public origin; full remainder still requires line-by-line review.
- `tests/website-blog.test.js`, blob d7f140437ec6591581b160e1fc58623c75ee35dc, 7 named tests for tenant categories/posts, draft privacy, search/cursor pagination and category rename/delete.

## Safety and status
- Static source/tests only. No Store checkout, payment, migration, D1, provider, production or secret changes; ₹0.
- Full audit remains INCOMPLETE. Next: inspect billing webhook/subscription handlers and complete full Blog API; then migrations 0015 onward on each relevant branch.