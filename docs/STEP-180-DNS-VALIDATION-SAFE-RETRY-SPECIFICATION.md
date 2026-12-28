# WS-MICRO-180 — DNS Validation and Safe Retry Specification

Date: 2026-12-29
Feature branch: `ws-micro-140-account-session-recovery`
Scope: specification and regression coverage only; no live DNS changes.

## DNS setup contract

1. The Pages custom-domain API attaches a hostname to the Pages project. It does **not** create or modify DNS records.
2. For a subdomain such as `www.example.com`, the owner must manually create a CNAME at the authoritative DNS provider pointing the hostname to the exact Pages project target returned by the API (for example, `acu-site-<project-id-prefix>.pages.dev`). Do not guess or hardcode the target.
3. For an apex/root domain such as `example.com`, the owner must add the domain as a Cloudflare zone and configure the registrar's nameservers as required by Cloudflare. ACU must not change nameservers or create a zone automatically.
4. The hostname must first be attached to the Pages project using the supported custom-domain workflow. A standalone CNAME to `pages.dev` without associating the hostname with the Pages project is not a valid setup.
5. Keep the domain in pending state until Cloudflare reports a recognized, matching hostname and active/verified status. Never infer ownership or TLS readiness from the presence of a CNAME alone.
6. TLS/certificate readiness is distinct from hostname ownership. Show provider-reported validation and verification states without converting pending/error into active. CAA restrictions or blocked validation paths may prevent certificate issuance; report provider state and require owner-side correction.
7. Removing a domain from the Pages project must not delete DNS records. If records should be removed, explain that the owner must remove them manually at the authoritative DNS provider.

## Safe retry contract

- `status` is a read-only GET to the Pages project-domain record.
- `retry` is a user-triggered PATCH to that exact Pages domain record. It must never create, update or delete DNS records.
- One user click produces at most one upstream request. No automatic loops, hidden retries, timer-based retries or background polling are permitted.
- On HTTP 429, preserve a valid numeric `Retry-After` response header and show the rate-limit error. The owner must wait at least that interval before clicking Retry Verification again. Do not retry immediately.
- On upstream 5xx, return service-unavailable guidance and require a later manual retry. Do not retry the request automatically.
- On authorization, invalid hostname, mismatched provider record or unrecognized provider status, fail closed; do not retry until the underlying input/permission/provider state is corrected.
- Do not clear the last known domain state or report success when status/retry fails. Do not promote a pending domain to active based on a successful HTTP response alone; use the provider's returned status.
- No DNS mutation, nameserver change, paid product activation or Production deployment is part of this step.

## Existing implementation and new regression coverage

- `functions/api/custom-domain.js` already limits actions to add/status/retry/remove, requires isolated Preview D1 and Owner Key authentication, validates the returned hostname/status, preserves valid Retry-After on 429 and maps upstream 5xx to 503.
- `src/WebsiteStudio.jsx` exposes explicit Check DNS Status and Retry Verification controls. Each handler makes a single fetch; no automatic polling or retry loop is present.
- `tests/custom-domain.test.js` now explicitly verifies a retry action returns 429 with Retry-After, makes exactly one PATCH request and does not call a DNS-record endpoint. A separate test verifies upstream 503 makes exactly one request and does not report success.
- Existing tests continue to verify subdomain CNAME target display, apex-domain nameserver guidance, status refresh, invalid provider responses and no automatic DNS-record mutation.

## Authoritative references

- Cloudflare Pages custom domains: https://developers.cloudflare.com/pages/configuration/custom-domains/
  - Pages API attaches the hostname but does not automatically create the CNAME; the owner must create it separately. Apex domains require a Cloudflare zone and nameserver setup.
- Cloudflare Pages debugging: https://developers.cloudflare.com/pages/platform/known-issues/
  - Certificate issuance can be blocked by CAA or by validation paths being inaccessible.
- Cloudflare API rate limiting: https://developers.cloudflare.com/fundamentals/api/reference/limits/
  - Respect provider rate-limit responses; the implementation preserves a numeric Retry-After header when supplied.

## Acceptance boundary

This document specifies the intended DNS and retry behavior and records targeted regression tests. It does not authorize DNS edits or live domain attachment. A real DNS challenge remains unavailable because the connected Cloudflare account currently has zero zones. Step 180 must not be marked complete until the new regression suite and build pass on the current feature head.
