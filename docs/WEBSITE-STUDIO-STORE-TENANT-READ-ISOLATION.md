# WS-MICRO-134 — Public Store Tenant Read Isolation

**Status:** VERIFIED COMPLETE — 2026-12-23

## Scope and test fixture
- Two synthetic projects are seeded in the in-memory test DB.
- Tenant A has a public product, category and settings; Tenant B has distinct product/category identifiers, private sentinel names, USD settings, private tax label and policy URL.
- Tenant A public listing must return only its own active product/category and its own settings.
- The JSON response is checked for absence of Tenant B sentinel/private values.
- A product slug owned by Tenant B queried with Tenant A's projectId returns HTTP 404.

## SQL isolation assertions
The test DB records every prepared SQL statement. Regression assertions require the public product listing, category listing and settings read to include `WHERE project_id=?`. The detail query also uses `WHERE project_id=? AND slug=? AND is_active=1`. This makes the test sensitive to missing SQL tenant predicates rather than relying only on the mock DB's internal fixture filtering.

## Verification evidence
- Exact tested HEAD: `a59532f9649d1cfbfdc4b7873a7a3177e9b9614e`.
- GitHub Actions push run `51372308308` and PR run `51372323113`: SUCCESS.
- Regression tests, Vite production build and Chromium rendered keyboard/focus-order checks: SUCCESS.
- Cloudflare Pages Preview deployment: https://e93101bb.ai-creation-universe.pages.dev
- Optional workflow Preview smoke step was skipped by its configured branch condition. No live D1 or customer-data test is claimed.
- PR #24 remains OPEN/DRAFT/UNMERGED, stacked on WS-MICRO-133.

## Safety
No Production/main merge/deploy, D1 write, real customer/order data, paid service, DNS/secrets change or Nexus eSports change.
