# WS-MICRO-188 — Contact form routing to isolated Owner Inbox acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE — isolated regression fixtures

## Routing and isolation verified
- Shared published-site Worker resolves the verified, active hostname through D1 and overwrites any visitor-supplied `projectId` with the trusted hostname's project ID before forwarding the submission.
- The contact API requires an activated Owner Inbox and validates the request Origin against the project's published URL or verified active shared hostname before rate-limit or message writes.
- Message inserts are bound to the resolved project ID; Owner Inbox reads and retention are separately project-scoped.
- Added a two-tenant Worker regression: tenant A and tenant B submit from their own verified hostnames while each request deliberately spoofs the other tenant's project ID. Both submissions return 201 and each message is inserted only under the matching hostname's project ID and email.
- Existing tests continue to verify invalid/unpublished origins are rejected, inactive inboxes are rejected, rate limits fail closed, malformed/oversized bodies are rejected, and Preview requests cannot write to Production D1.

## CI evidence
- Exact tested feature-branch HEAD: `6758629b384aa85b07e727437c858710d87c0fee`.
- GitHub Actions push run `52369316561`: SUCCESS.
- GitHub Actions PR run `52369326610`: SUCCESS.
- Regression tests: **1075 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- Contact routing was verified with isolated mock D1/Worker fixtures; no live shared Worker or R2 deployment exists while WS-MICRO-186 keeps the R2 path blocked.
- No real customer message, Production D1 write, R2 resource, paid service, DNS, credential or Nexus eSports change.

**Next sequential task:** WS-MICRO-189 — verify Inbox message privacy, per-message delete/export and retention.
