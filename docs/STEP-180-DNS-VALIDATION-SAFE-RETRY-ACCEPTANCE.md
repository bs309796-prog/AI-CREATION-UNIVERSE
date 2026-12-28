# WS-MICRO-180 — DNS Validation and Safe Retry Acceptance

Date: 2026-12-29
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `d1ffd99c9610a7302bd147a7ec80ab78fc8fb98c`

## Scope verified

- Documented the owner-managed DNS contract: ACU attaches the hostname to Pages but does not create or mutate DNS records.
- Subdomains require the owner to create a CNAME pointing to the exact Pages project target returned by the provider; ACU does not guess or hardcode the target.
- Apex/root domains require the owner to configure a Cloudflare zone and registrar nameservers; ACU does not create zones or change nameservers.
- Domain ownership validation and TLS/certificate readiness remain separate provider-reported states. Pending or error states are never promoted to active from a successful HTTP response alone.
- Domain removal does not delete DNS records.
- Retry is an explicit user action with at most one upstream PATCH request. There are no hidden retries, polling loops or background retries.
- HTTP 429 preserves a valid numeric `Retry-After` header and requires the owner to wait before manually retrying. Upstream 5xx maps to a service-unavailable response and is not automatically retried.
- Retry/status failure does not clear the last known domain state or report success.

## Regression and CI evidence

- Added targeted tests in `tests/custom-domain.test.js` proving that a 429 response preserves `Retry-After: 45`, makes exactly one upstream request and does not call a DNS-record endpoint.
- Added a separate 5xx retry test proving HTTP 503, exactly one upstream request and no false success.
- GitHub Actions push run `52365563161` and PR run `52365572413` both SUCCESS on the exact tested HEAD.
- Both runs: **1058/1058 regression tests passed**, Vite production build passed, Chromium keyboard/focus checks passed, generated HTML/CSS/JavaScript runtime passed, and generation progress/cancellation/retry checks passed.
- Push Preview smoke passed. PR Preview smoke was skipped by the workflow condition and is not claimed as passed.

## Acceptance boundary

This step verifies the written DNS/retry contract and mocked regression coverage. The connected Cloudflare account has zero zones, so no live DNS or custom-domain challenge was available or attempted. No DNS records, nameservers, zones, live domains, Production/main branch, Production D1/customer data, paid resources, credentials or Nexus eSports resources were changed.

## References

- Specification: `docs/STEP-180-DNS-VALIDATION-SAFE-RETRY-SPECIFICATION.md`
- Cloudflare Pages custom domains: https://developers.cloudflare.com/pages/configuration/custom-domains/
- Cloudflare API limits: https://developers.cloudflare.com/fundamentals/api/reference/limits/
