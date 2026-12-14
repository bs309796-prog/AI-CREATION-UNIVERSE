# ACU Master Technical Audit — Checkpoint 014
Date: 2026-12-14
Branch: website-studio-step1-editor-accessibility
Scope: Detailed source review of Blog CMS and Store API handlers.
Mode: Read-only; no runtime tests, source edits, DB writes, Cloudflare mutations, merge, or deploy.

## Blog API findings
- Full `functions/api/website-blog.js` reviewed.
- GET requires project ID, verified public origin, and isolation guard; returns only published articles publicly; supports slug lookup, bounded search, category filter, cursor pagination and maximum 50 rows.
- POST requires verified origin, bounded JSON body, platform session resolution (when present) and owner authentication via matching platform owner user ID or SHA-256 Owner Key; CRUD is project-scoped and category ownership is checked on post create/update.
- Text, slug, tags, cover URL and body sizes are bounded; SQL values are parameterized; unique conflicts return 409.
- Follow-up: review exact DB uniqueness/index constraints and deletion/category referential behavior in migrations; confirm platform-session owner semantics and ensure public markdown rendering remains safely escaped/sanitized at export. No endpoint tests run in this checkpoint.

## Store API findings
- Full `functions/api/website-store.js` reviewed.
- Public GET requires verified public origin and only returns active products/categories/settings; POST order placement is COD-only, validates customer/address/cart, uses trusted CF client IP, applies 5 order attempts per project/IP/15-minute window, re-reads product prices/currency/stock from DB, calculates shipping/tax server-side and batches order + item inserts.
- Owner operations require platform user or Owner Key; project-scoped CRUD/settings/order management and conditional order-status transitions are implemented. Online payment explicitly rejected.
- Potential correctness gaps to test:
  1. `archive_product` returns raw `reply(...)` rather than the route's `send(...)` CORS wrapper, unlike neighboring owner operations. This may break cross-origin admin UI requests.
  2. Order placement checks inventory quantity but this handler does not visibly decrement/reserve stock. Inspect database triggers/migrations and concurrent checkout tests before treating inventory as correct.
  3. COD order rate-limit row is written before cart/product validation; invalid attempts consume the same five-attempt allowance. Confirm intended abuse-control policy.
  4. Customer PII (name, email, phone, shipping address) is stored in order records and returned in owner list; retention, deletion/export, access logs and privacy controls need full review.
  5. Owner mark-paid action depends on delivered COD order and conditional status update; real-world payment evidence remains a human process, not gateway verification.
- Store GET/POST/OPTIONS paths reviewed; no runtime requests or tests executed.

## Status
- These are source-level findings, not production incident/exploit claims.
- Full-system audit remains NOT COMPLETE. Migration trigger/index review, matching tests, browser/admin flow and DB behavior remain open.
- No code changed, no D1 writes, no Cloudflare settings/secrets changed, no PR merge, no deployment and no spending.
