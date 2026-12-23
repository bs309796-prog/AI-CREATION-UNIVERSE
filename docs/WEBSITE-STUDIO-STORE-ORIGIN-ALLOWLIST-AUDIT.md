# Website Studio Store API Origin-Allowlist Audit

**Micro-step:** WS-MICRO-132 — verify Store API origin allowlist across GET/POST/OPTIONS/contact routes  
**Date:** 2026-12-23  
**Status:** VERIFIED COMPLETE — isolated CI and Preview deployment succeeded  
**Scope:** Read-only security audit plus focused regression coverage. No Production data or credentials are used.

## 1. Store API route matrix

| Route | Origin decision | CORS behavior | Required security outcome |
|---|---|---|---|
| `GET /api/website-store` | `verifyWebsitePublicOrigin` runs before Store reads | Exact approved origin is echoed; no credentials | Unverified cross-origin request returns 403 before product/category/settings reads |
| `POST /api/website-store` | Same helper runs before owner actions or checkout writes | Exact approved origin is echoed; no credentials | Unverified cross-origin request returns 403 before order/stock/settings mutations |
| `OPTIONS /api/website-store` | Same helper runs for preflight | 204 only for same-origin or verified HTTPS origin; 403 otherwise | Preflight cannot grant an unregistered website access |
| `GET /api/contact-submit` | Public health-only endpoint; no project data | Wildcard CORS, no credentials | Response is limited to static connection status/message only |
| `OPTIONS /api/contact-submit` | Generic public preflight for the public contact submission endpoint | Wildcard CORS, no credentials | Preflight itself does not authorize a submission |
| `POST /api/contact-submit` | Separate published-site allowlist validates the HTTPS Origin against project published URL/custom domain/verified shared domain | Existing public contact CORS headers; no credentials | Missing, opaque, malformed or unregistered origin is rejected before rate-limit/message writes |
| `POST /api/contact-inbox/claim` and `messages` | Owner-key authentication; these are not public storefront endpoints | No CORS allow-origin header | Cross-origin browser code cannot read responses; owner key is still mandatory and scoped to project |

## 2. Shared Store origin policy

- Same-origin requests are accepted, including local HTTP development where the request and Origin are exactly the same origin.
- Cross-origin Store access requires a verified Pages publishing hostname or a verified, TLS-active shared custom domain belonging to the requested project.
- Cross-origin access is HTTPS-only and uses the standard HTTPS port. Registered HTTP origins and non-standard HTTPS ports are rejected because the registry stores hostnames, not arbitrary alternate origins/ports.
- Malformed, opaque, credential-bearing, path-bearing, query-bearing or fragment-bearing Origin values fail closed.
- Requests without an Origin header remain usable for server-to-server callers and receive no browser CORS grant.
- CORS echoes only the verified origin, includes `Vary: Origin`, and does not enable credentialed CORS.

## 3. Contact route boundaries

- The contact-submit health GET returns only `success`, `status` and a static `message`; it does not return project, owner, inbox, customer or message data.
- Contact-submit OPTIONS is a public preflight response, not an authorization decision. The actual POST independently requires a valid published HTTPS origin and checks it before rate-limit or message writes.
- Owner Inbox claim/messages are separate owner-authenticated APIs. They do not enable wildcard CORS; missing/invalid owner credentials are rejected. Do not confuse these owner-only endpoints with the public contact-submit route.

## 4. Regression coverage added

- Shared helper tests: verified Pages/shared domains, same-origin, no-Origin server callers, HTTP cross-origin rejection, non-standard HTTPS port rejection, and malformed path/query/fragment/credential origins.
- Store integration tests: GET and POST reject unverified origins; checkout rejection leaves order and stock fixtures unchanged; OPTIONS echoes a verified HTTPS origin and rejects unregistered/insecure origins; Preview D1 isolation remains independently enforced.
- Contact-submit tests: public health/preflight contain no credentials or private data; actual POST rejects unregistered/missing/opaque origins before rate-limit/message writes.
- Owner Inbox tests: cross-origin requests receive no allow-origin header and still fail without owner authentication.

## 5. Safety and limitations

- This step does not change Production/main, D1 data, DNS, secrets, account settings or any unrelated project.
- No public contact submission, owner inbox claim, real order, stock mutation or external service request is performed by these tests.
- This audit verifies application-level origin and CORS boundaries. It does not claim that CORS is a substitute for authentication, authorization, CSRF protection, rate limiting or tenant-scoped database checks.


## 6. Verification evidence — 2026-12-23

- Exact tested feature-branch HEAD: `8176aa005a595cbdaad29feaf7f8c14d539da035`.
- GitHub Actions runs `51369271829` and `51369254742`: SUCCESS. Regression tests, Vite production build and rendered Chromium keyboard/focus-order checks all passed.
- Cloudflare Pages Preview deployment succeeded: https://4b808954.ai-creation-universe.pages.dev (branch Preview: https://ws-micro-132-store-origin-al.ai-creation-universe.pages.dev).
- The optional workflow Preview smoke step was skipped by its configured branch condition; no successful smoke-test claim is made. Preview deployment success is recorded separately.
- PR #21 remains OPEN/DRAFT/UNMERGED, based on `ws-micro-131-tax-invoice-contract`. No Production/main merge/deploy, production D1 write, external contact submission, owner inbox mutation, paid service or Nexus change.
