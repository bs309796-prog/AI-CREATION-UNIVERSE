# WS-MICRO-240 — Run Store/COD end-to-end acceptance using isolated data

## Scope

Master-plan item: `WS-MICRO-240 — Run Store/COD end-to-end acceptance using isolated data.`

This review records repository-level Store and Cash on Delivery (COD) acceptance evidence. It distinguishes automated API tests using an in-memory D1-style test double from a complete browser-driven workflow against a separately provisioned isolated D1 database. It does not claim live checkout, deployed Preview, production, or physical-device acceptance.

## Environment and safety boundary

- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`
- Working branch: `ws-micro-140-account-session-recovery`
- Evidence target: source inspection and existing automated-test definitions.
- No production or Preview deployment was performed.
- No live customer, order, address, inventory, or payment data was accessed or changed.
- No D1 migration, database binding, Worker configuration, route, DNS, R2 resource, billing, paid service, or secret was changed.
- No main-branch update or pull-request merge was performed.
- Checkout remains COD-only in the inspected implementation; no online payment integration was enabled or exercised.

## Evidence inspected

1. `functions/api/website-store.js`
   - Public Store GET checks Preview database isolation, validates the project ID and verifies the public origin before returning active products, categories and store settings.
   - Owner actions authenticate the website owner before product, category, settings and order-management mutations.
   - Product and category operations are project-scoped. Product validation checks price, currency, stock, slug and HTTPS image URLs.
   - COD checkout validates customer contact details, shipping address, cart shape and payment method. It requires trusted Cloudflare client IP information, applies an order-attempt limit, reloads product prices and stock from the database, rejects unavailable/duplicate/out-of-stock products and currency mismatches, and calculates shipping/tax/total server-side.
   - Order and item snapshot inserts are submitted through a database batch. The created order starts in `placed` / `unpaid`; the response explicitly says transactional email delivery is not configured.
   - Owner order actions list line-item snapshots, enforce documented status transitions with compare-and-set updates, and only permit COD payment to be marked collected after delivery. Delivery does not itself mark payment as paid.
   - Preview requests fail closed unless isolated D1 is explicitly enabled.
2. `tests/website-store.test.js`
   - Tests invoke the Store API handlers with an in-memory D1-style mock. This is automated handler/API logic coverage, not a live D1 run.
   - Existing cases cover owner-key rejection; category/product creation and validation; settings validation; server-calculated COD checkout totals and stock reservation; tax snapshots; public catalog search/category filtering; product detail CORS; category ownership; order listing and item snapshots; order status and payment separation; verified-origin checks; Preview database isolation guard; product update/archive behavior; storefront search/cart source assertions; checkout validation and unavailable-stock cases; COD state transitions, cancellation, tenant scope and concurrency conflicts.
   - The test source includes a mocked database fixture and assertions. This inspection does not establish that the entire test file was executed in this turn.
3. `src/studio/store-admin.js`
   - Contains order search/status filtering, product active/archive filtering, category filtering and CSV builders for orders, products and categories.
4. `tests/website-store-admin-filter.test.js`
   - Covers Store order/product/category filtering and CSV formatting, including spreadsheet-formula neutralization.
5. `src/WebsiteStudio.jsx`
   - Existing Store Manager and public storefront integrations are referenced by the Store tests. The inspected evidence includes source-level assertions for catalog search/category filtering, accessible cart quantity controls, stock limits and server-authoritative checkout totals.
6. `docs/STEP-235-MOBILE-BLOG-STORE-ACCEPTANCE-RECORD.md`
   - Previously recorded that no dedicated Store mobile browser workflow or physical Android workflow had been evidenced. This step does not close that separate mobile acceptance gap.

## Acceptance matrix

| Area | Available evidence | Result |
|---|---|---|
| Owner authentication and tenant-scoped Store actions | API handler and in-memory mock tests | Logic coverage |
| Product/category create, update, archive and validation | API handler and mock tests | Logic coverage |
| Public catalog and product detail | API handler and mock tests | Logic coverage |
| COD customer/address/cart validation | API handler and mock tests | Logic coverage |
| Server-side price, shipping, tax and total calculation | API handler and mock tests | Logic coverage |
| Stock reservation and unavailable/duplicate item rejection | API handler and mock tests | Logic coverage |
| Order and line-item snapshot creation | API handler and mock tests | Logic coverage |
| Owner order listing and status transitions | API handler and mock tests | Logic coverage |
| COD payment collection only after delivery | API handler and mock tests | Logic coverage |
| Preview isolated-D1 fail-closed guard | Handler and mock test assertions | Guard logic covered; no isolated D1 execution evidenced |
| Complete storefront-to-owner browser journey using isolated D1 | No complete browser-run evidence identified in the inspected Store test/script set | Not verified |
| Real deployed isolated-D1 persistence and rollback behavior | No separately provisioned isolated D1 run evidenced | Not verified |
| Actual Android checkout and owner workflow | No physical-device run evidenced | Not verified |
| Transactional email delivery | Source reports not configured; no delivery evidence | Not available |

## Required follow-up to close this step

A dedicated acceptance run should use a separately provisioned, explicitly isolated Preview D1 database and disposable test website/project. It should:

1. Create a test category and product, configure COD/shipping/tax, and verify public catalog visibility.
2. Complete a browser checkout with test customer details and confirm the server-derived order total, order/item snapshots and inventory decrement.
3. Verify invalid address/cart, duplicate item, unavailable stock, disabled COD, unverified origin and rate-limit paths do not create unintended orders or stock changes.
4. Open the Store Manager as the test owner, find the order, progress it through allowed states, verify delivery leaves payment unpaid, and mark COD collected only after delivery.
5. Verify cancellation/restock behavior, repeat-order/idempotency or concurrency protections, and tenant isolation using a second disposable project.
6. Capture actual test output and clean up only the disposable test data. Do not use production data or enable online payments.
7. If mobile acceptance is required, separately execute the journey on an actual Android device; viewport emulation is not physical-device evidence.

## Outcome

**PARTIAL — not accepted as complete.**

The repository contains substantial Store/COD handler logic and automated tests using an in-memory D1-style fixture, including checkout validation, server-side totals, inventory, order lifecycle, COD payment separation and Preview isolation guards. However, the evidence inspected does not demonstrate a complete browser-driven Store-to-owner journey against a separately provisioned isolated D1 database, nor actual Android device acceptance. Keep WS-MICRO-240 open until those isolated end-to-end runs are executed and their results recorded.

## Non-impact statement

This commit adds documentation only. It does not change application code, tests, data, infrastructure, deployment, billing, production resources, or payment configuration.
