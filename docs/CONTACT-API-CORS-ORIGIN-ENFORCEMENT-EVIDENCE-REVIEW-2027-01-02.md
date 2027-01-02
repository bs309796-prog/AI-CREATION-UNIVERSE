# Contact API CORS and Origin Enforcement — Evidence Review

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Read-only source/test review. No runtime or deployed endpoint was exercised.

## Files reviewed

- `functions/api/_contact.js`
- `functions/api/contact-submit.js`
- `tests/contact-submit.test.js`
- `package.json`

## Confirmed implementation facts

1. `contactCorsHeaders()` returns `Access-Control-Allow-Origin: *`, allows POST/OPTIONS and Content-Type/Authorization, and does not enable credentialed CORS.
2. `onRequestOptions()` returns the shared preflight response without a project identifier or database lookup. A project-specific Origin allowlist cannot currently be evaluated at this stage from the present handler contract.
3. The state-changing `onRequestPost()` path calls `isPublishedContactOriginAllowed()` before the rate-limit mutation and message insert. The helper normalizes the HTTPS Origin and checks the project's published URL, active/verified custom/shared domain data, and the verified active domain registry.
4. Invalid, missing, opaque, or unrelated browser Origins are rejected with 403 before rate-limit storage is touched.
5. The current focused tests cover unrelated Origin rejection, missing/opaque/malformed Origin rejection, accepted active custom/shared domains, rate limiting, and the OPTIONS response.
6. The GET health response contains public service metadata and is not credentialed.

## Security interpretation

- Wildcard CORS is a confirmed permissive response policy, but it is **not by itself evidence that an attacker can submit a message or read a successful cross-origin response**: the POST handler independently validates the browser Origin against the target project's published domains before performing writes.
- The OPTIONS response is broad because it has no project context. Whether this should be narrowed requires a compatible design for preflight and exported-site forms; blindly replacing the wildcard with a guessed origin would break legitimate sites and is not an acceptable untested fix.
- The Origin check is the principal browser-origin enforcement. A separate, consistently applied Fetch Metadata / Referer policy is not evidenced here. Non-browser/server-to-server compatibility must be specified before tightening that policy.
- The rate-limit hash salt currently falls back from `CONTACT_RATE_LIMIT_SALT` to `CLOUDFLARE_ACCOUNT_ID` and then to a public constant. The code review confirms this fallback, but does not establish which environment value is configured in any deployment. Do not claim the production secret is missing without an authorized configuration check.

## Required next validation

1. Add or confirm regression coverage for preflight behavior with legitimate exported-site form requests and hostile origins, while preserving the existing POST Origin rejection behavior.
2. Specify the intended policy for browser versus server-to-server submissions and whether GET health should be cross-origin readable.
3. Verify the dedicated salt configuration only through an authorized, read-only configuration review; do not expose secret values.
4. Execute `npm test` and `npm run build` at the exact branch commit in CI or an isolated checkout. No such execution is claimed by this record.
5. Only then decide whether a source change is required and record before/after evidence.

## Status

**PARTIAL — source-level review plus test-only regression addition.** No application runtime source was changed. The new regression has not yet been executed in CI; no test/build pass is claimed. No browser, Preview, Production, D1, secret, DNS, paid resource, customer-data or physical-device operation was performed. This record does not close WS-SEC-001 or WS-MICRO-248 and does not authorize Production release.

## Follow-up regression added — 2027-01-02

- Added a focused regression to `tests/contact-submit.test.js` in commit `a1f6ae14248191e69144934f3b941829640d5cd9`.
- The test pairs a foreign-origin OPTIONS preflight with a POST from the same hostile origin.
- It asserts that preflight remains non-credentialed and that the actual POST returns 403 before either the rate-limit counter or contact-message insert is attempted.
- The change is test-only; no application behavior was changed.
- Read-back of the changed test file is required before treating the test addition as recorded. GitHub Actions workflow lookup for this exact commit currently returns no run; test/build execution is therefore **PENDING / NOT CLAIMED**.

