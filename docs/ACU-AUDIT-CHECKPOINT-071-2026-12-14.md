# ACU Audit Checkpoint 071 — Public-origin validation and Blog CMS handler completion
Date: 2026-12-14

## Public-origin helper review
- `functions/api/_website-public-origin.js`, blob 2cfd67a134e65c2432f778fcaea3c5436e62087e: same-origin allowed; otherwise queries active verified website_published_origins for Pages, then verified+TLS-active+published shared domains; unregistered cross-origin denied; CORS echoes only allowed origin and does not enable credentials.
- Follow-up: helper currently accepts both `https:` and `http:` origins and matches only hostname in registry, not scheme/port. For production published sites, consider HTTPS-only and explicit allowed port policy. It also intentionally allows requests without Origin for server-to-server callers, so non-browser public GET endpoints must not treat absence of Origin as authentication. Blog owner writes separately require Owner Key/platform user.
- `tests/website-public-origin.test.js`, blob ababba58bda2413740606bd6de3f1520e32eb762: 7 tests for same-origin, unregistered cross-origin, verified Pages/shared domain, CORS echo/no credentials, preflight denial and no-Origin server callers. No explicit tests for HTTP downgrade, nonstandard ports or malformed origin normalization.

## Blog CMS handler review completion
- `functions/api/website-blog.js`, blob 7a67cf9c5986f91c8f77c913846358cae83fe5f2: reviewed public GET, owner POST, category/post create/update/delete/list, publish/draft/archived handling, search, cursor pagination, origin CORS and tenant category checks.
- Positive controls: public GET only returns published posts; pagination cursor validated; max 50 public page / 100 owner list; category association checked against same project on create/update; owner authentication via verified account or private Owner Key; body capped at 96KiB; image URL restricted to HTTPS; tags normalized/deduplicated and bounded.
- Follow-ups: GET `limit` uses Number and clamps but malformed numeric values may become NaN (verify query behavior/SQLite LIMIT handling); update_post response doesn't check `meta.changes` after UPDATE, so concurrent deletion could still return success; `publishedAt` set on first publish and cleared on draft/archive; no transaction between category/post operations. Unit tests do not prove browser CORS/real D1 behavior.
- `tests/website-blog.test.js` has 7 named tests; supporting blog admin filter/validation/rendering tests exist separately. Public-origin tests 7. These are automated tests, not live browser/production acceptance.

## Billing readiness reaffirmed
- Only public plans listing endpoint exists in the current API tree; no billing purchase/webhook/credit grant workflow found. Billing is schema foundation only.

## Safety and status
- Read-only code/test inspection; no blog content, D1, provider, API, domain, production or secret mutation; ₹0.
- Full audit remains INCOMPLETE. Next review migrations 0017+ cross-branch and Store/payment handler remainder; then remaining API routes and tests.