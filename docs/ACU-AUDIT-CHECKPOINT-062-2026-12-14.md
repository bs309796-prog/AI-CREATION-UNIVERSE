# ACU Audit Checkpoint 062 — Generation quota and contact rate-limit migrations 0003–0004
Date: 2026-12-14

## Two migration files reviewed
1. `migrations/0003_website_generation_limits.sql`, blob 14628c68aba63654a50bc0b31de49ec5fe8ea8fc: anonymous daily generation quota keyed by salted IP hash + UTC day, nonnegative counter and window index. Static schema is appropriate; raw IP is not stored. Application must keep salt stable, use CF-Connecting-IP only and clean old daily rows (retention/cleanup not defined in migration).
2. `migrations/0004_contact_rate_limits.sql`, blob 4ab7cf47f01e7ba7b2832884d598262d409f89f8: per-project/per-client/per-UTC-hour rate counter, composite primary key, nonnegative count and window index. Static schema supports atomic UPSERT. Application currently caps 5 per hour; retention cleanup is not in this migration.

## Generation quota and AI provider code review
- `functions/api/_generation-quota.js`, blob f8858951fd793a62d621a79fe2557f79c3ecd2c5: anonymous requests use CF-Connecting-IP salted SHA-256 and a daily limit default 10; atomic UPSERT with WHERE stops increments at limit. Signed-in users use `acu_user_generation_limits` and subscription entitlements; when allowance is exhausted, code may debit one credit from `credit_ledger` and provides idempotent refund helper for failed generation.
- `functions/api/generate.js`, blob 5e968221ec71ee9e8ef8281bc3a710bc70c0272b: accepts 64KiB JSON body, limits idea text to 5,000 chars, normalizes links/images/colors/fonts/pages/sections, supports full website, revision and full source-code modes, and currently implements only Gemini provider adapter. It calls Gemini `generateContent` using `GEMINI_API_KEY`; default model string is `gemini-3.5-flash-lite`, configurable via `GEMINI_MODEL`; output cap 16,384 tokens for full modes, timeout 45s. Other providers are not implemented in this handler.
- Cost/safety concern: a configured Gemini API key can incur provider charges even if app's own quota limits requests. The source has no explicit per-request provider-cost cap or spend kill switch in this handler. Under the user's strict ₹0 rule, verify Google AI Studio free-tier/billing state and add an explicit operator-approved cost gate before live generation; do not send live generation requests or alter secrets during this audit.
- Quota credit logic and subscription table dependency need end-to-end test with real D1 schema and concurrency. Unit tests use mocked DB.

## Test coverage observed
- `tests/contact-submit.test.js`, blob 7916b6dafca564e99ba83170c35795e1224b52f2: 20 named tests covering preview write block, CORS/OPTIONS, missing DB, email/body validation, inbox activation, honeypot, Origin checks, custom/shared domain, valid message, hourly cap, URL-encoded form, X-Forwarded-For spoof rejection, atomic counter and fail-closed behavior.
- `tests/generation-quota.test.js`, blob 0619c628360dc4d2f9a85ec6534da0c5fce32992: 5 named tests for default limit, no over-increment, IP isolation, UTC reset and DB unavailable.
- These are automated tests, not live D1 load/concurrency/provider billing acceptance. No live provider calls performed.

## Safety and status
- Read-only source review. No migration execution, API request, provider call, D1 write, secrets/config changes, PR merge or deployment. ₹0.
- Full audit remains INCOMPLETE. Next: finish full cloud-project handler and test matrix; review migrations 0005/0006 and shared-hosting API/Worker files.