# WS-MICRO-133 — Unregistered Origin Checkout Mutation Guard

**Status:** VERIFIED COMPLETE — design/runtime regression evidence recorded on isolated feature branch.

## Scope

Verify that an external origin not registered for the Website Studio project cannot place a public Store checkout order or mutate inventory. Rejected origin cases include:
- An unregistered HTTPS hostname (`https://attacker.example`).
- An HTTP origin (`http://shop.example.com`).
- A non-standard HTTPS port (`https://shop.example.com:8443`).

## Regression fixture and expected result

For each origin, the regression test creates an isolated in-memory database fixture with one active INR product and inventory quantity 4, then attempts a COD checkout for quantity 2. Every request must return HTTP 403. It asserts:
- No order row is created.
- No order-item row is created.
- Product inventory remains exactly 4.

The test uses synthetic fixture data only; no real customer, order, database or production stock is accessed.

## Verification evidence — 2026-12-23

- Exact tested feature-branch HEAD: `00c7ce27e55aa5ef6c4cf591eca39c0abfdc44d4`.
- GitHub Actions runs `51370964983` (push) and `51370951745` (PR) on the exact HEAD completed SUCCESS.
- Regression test step, Vite production build and rendered Chromium keyboard/focus-order verification passed.
- Cloudflare Pages Preview deployment succeeded: https://af484366.ai-creation-universe.pages.dev (branch Preview: https://ws-micro-133-origin-mutation.ai-creation-universe.pages.dev).
- Optional workflow Preview smoke step was skipped by its branch condition; no successful smoke-test claim is made.
- PR #22 remains OPEN/DRAFT/UNMERGED, based on `ws-micro-132-store-origin-allowlist`.

## Safety boundary

No Production/main merge or deploy, D1 writes, real order, stock mutation, external payment/shipping/tax call, paid service, DNS/secret change, or Nexus eSports change. This step verifies application-level origin rejection and does not claim CORS replaces authentication, authorization, CSRF controls, rate limiting or tenant-scoped data access.
