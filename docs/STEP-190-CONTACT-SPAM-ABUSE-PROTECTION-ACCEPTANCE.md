# WS-MICRO-190 — Contact spam controls and abuse protection acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE

## Abuse controls verified
- A hidden honeypot field silently accepts bot-filled submissions without any D1 reads or writes.
- Contact submissions require an activated Owner Inbox and an HTTPS Origin matching the project's published URL, active custom domain or verified active shared hostname. Invalid, missing, opaque or malformed origins are rejected before rate-limit or message writes.
- Rate limiting uses Cloudflare's edge-provided `CF-Connecting-IP`; caller-controlled `X-Forwarded-For` is ignored. If the edge IP is absent, requests fall into a shared fail-safe unknown-IP bucket rather than trusting a forwarded header.
- The rate-limit identity is salted and hashed with both project ID and client IP, so counters are isolated per tenant and per edge IP.
- A single atomic D1 UPSERT increments the per-project/per-IP UTC-hour counter. The sixth message in a window is rejected with HTTP 429. If rate-limit storage errors or returns an invalid count, the endpoint fails closed with HTTP 503 and does not store the message.
- Existing request body streaming limit, field validation, email validation, Origin checks and fixed/redacted error logging remain in place.

## Added regression coverage
- Added tests proving two different projects do not share an abuse counter, and two IPs within one project receive different hashed counters.
- Added a test proving absence of Cloudflare IP uses a hashed fail-safe bucket and does not use caller-supplied X-Forwarded-For.
- Existing tests cover honeypot no-write behavior, invalid Origin rejection before counter writes, five-message hourly cap, atomic increment SQL, fail-closed rate storage, body size limits, and ignoring spoofed X-Forwarded-For.

## CI evidence
- Exact tested feature-branch HEAD: `93d53bdf2db9e1df2d3aedfec0254982b7e2705e`.
- GitHub Actions push run `52535191286`: SUCCESS.
- GitHub Actions PR run `52535200762`: SUCCESS.
- Regression tests: **1082 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- Regression tests use isolated D1 mocks; no live customer messages or Production D1 records were accessed.
- No Production/main merge/deploy, paid service, DNS, R2 resource, real credentials or Nexus eSports change.

**Next sequential task:** WS-MICRO-191 — verify contact form accessibility and success/error feedback.
