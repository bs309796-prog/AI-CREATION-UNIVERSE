# Step 216 — CSRF, Origin, CORS and Rate-Limit Control Review

**Scope:** Static source and regression-test review on `ws-micro-140-account-session-recovery` only. No Production deployment, Production database access, or live traffic tests were performed.

## Evidence reviewed

- `functions/_middleware.js`
- `functions/api/_contact.js`
- `functions/api/contact-submit.js`
- `functions/api/_platform-auth.js`
- `functions/api/account/me.js`
- `functions/api/account/projects.js`
- `functions/api/account/claim-project.js`
- `functions/api/_generation-quota.js`
- `functions/api/generate.js`
- `functions/api/publish-website.js`
- `workers/published-sites/index.js`
- Existing middleware, platform-auth, account API and generation/contact tests.

## Findings

### 1. CSRF and browser-origin protections

- Account APIs authenticate with an explicit Supabase Bearer access token. The reviewed account endpoints do not use ambient cookie authentication, which reduces classic cookie-based CSRF exposure.
- The platform token verifier checks signature, issuer, audience, role, expiry, subject and active session. This is authentication/session validation, not a general Origin/CSRF policy.
- The reviewed account handlers do not share a common Origin/Referer or Fetch Metadata (`Sec-Fetch-Site`) enforcement helper. No general CSRF token mechanism was found in the inspected path.
- This is not automatically a vulnerability for Bearer-only endpoints, but the assumption should remain explicit: do not add cookie-based authentication to these mutation endpoints without a CSRF design and tests.

### 2. CORS and public contact submission

- `contactCorsHeaders()` currently emits `Access-Control-Allow-Origin: *` and permits POST/OPTIONS with Content-Type and Authorization.
- The actual contact POST independently requires a valid HTTPS Origin and checks that it belongs to a currently published origin for the submitted project before accepting a message. Missing, malformed, or unregistered Origin is rejected with 403.
- The preflight OPTIONS response is broad and does not validate the requesting Origin. This does not bypass the POST-side origin check, but it is broader than necessary and can be tightened by reflecting only a validated project origin if the browser/API contract can support project identification at preflight time.
- Contact form rate limiting uses an atomic D1 upsert keyed by project, hashed Cloudflare edge IP, and UTC hour; requests above five per key/window receive 429. If rate-limit storage fails, the handler fails closed with 503.
- The contact limiter uses `CF-Connecting-IP`, not caller-supplied `X-Forwarded-For`. The fallback salt is deterministic if neither configured salt nor Cloudflare account ID exists; production configuration should set a dedicated secret salt.

### 3. Generation quota

- Generation quota uses atomic D1 upserts, scoped to authenticated user when present and otherwise to a hashed Cloudflare edge IP. The default anonymous daily limit is 10.
- The quota helper fails closed when D1 is unavailable. Account quota can use plan entitlements and credit debits.
- The helper returns retry timing data, but the reviewed code needs a separate response-path verification to ensure every quota rejection consistently emits HTTP 429 and a Retry-After header. This document does not claim that response-header behavior is fully verified.

### 4. Publishing and other API rate limits

- Publishing code contains a 429 response for the Cloudflare Pages 100-project ceiling. That is a provider/resource-cap response, not evidence of an abuse-oriented per-user or per-IP publish rate limiter.
- No common API-wide rate-limit middleware was found in the reviewed middleware. Rate limiting is endpoint-specific in the inspected code.
- The reviewed account read/list endpoints rely on Bearer authentication and database scoping; no independent request-frequency limiter was confirmed in the inspected handlers.

## Required follow-up / acceptance gaps

1. Add and test a shared Origin/Fetch-Metadata policy for browser-facing state-changing endpoints where appropriate, while preserving non-browser/server-to-server use cases explicitly.
2. Replace wildcard contact CORS with a least-privilege design where feasible. Ensure preflight and actual POST behavior are tested together, including absent, hostile, valid, and custom-domain origins.
3. Confirm all generation quota rejection paths return 429 with a bounded Retry-After value and no quota bypass under concurrent requests.
4. Define abuse limits for publish, media and other expensive/mutation endpoints, preferably with atomic edge/D1 enforcement and fail-closed behavior for sensitive operations.
5. Configure a dedicated high-entropy `CONTACT_RATE_LIMIT_SALT` in the appropriate environment; do not commit the value.
6. Add regression tests for cross-origin mutation attempts, Origin spoofing assumptions, Fetch Metadata handling, CORS preflight, concurrent rate-limit requests, and limiter-storage outages.

## Status

**Step 216 is reviewed but not accepted as complete.** The review found useful endpoint-level controls, but also identified gaps in common CSRF/Origin policy, broad contact preflight CORS, and unverified/uneven abuse-limit coverage. No Production systems were changed. This is a source-level review, not a live security test.