# WS-MICRO-181 — SSL Certificate Lifecycle Specification Acceptance

Date: 2026-12-29
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `5a4cc87b138a03a760293d8fc79656583b1c1a8d`

## Acceptance

- Added `docs/STEP-181-SSL-CERTIFICATE-LIFECYCLE-SPECIFICATION.md` specifying provider-managed issuance and renewal, independent hostname/TLS states, pending/failed handling, bounded provider validation-record display, explicit safe retry, safe domain removal, and primary-domain gating.
- The specification explicitly prohibits inferring TLS readiness from an HTTP 200 response or hostname-active status and prohibits ACU from mutating DNS, nameservers, certificates or private keys.
- Existing implementation review confirms the custom-domain API returns provider hostname validation/verification data separately and does not derive certificate readiness from hostname status. Website Studio maintains separate TLS status/error/validation-record fields and requires verified hostname plus active TLS before primary-domain activation. Existing domain removal only removes the Pages project association; it does not call a DNS deletion endpoint.
- GitHub Actions validation run `52365926151` completed SUCCESS on the exact tested HEAD. This was a documentation-only change; it does not claim new runtime test coverage or live SSL testing.
- The connected Cloudflare account has zero zones. Live issuance, renewal and failure scenarios were therefore not available and were not attempted. They remain future live acceptance requirements for an explicitly authorized non-production zone.

## Safety boundary

No DNS records, nameservers, zones, live domains, certificates, Production/main branch, Production D1/customer data, paid resources, credentials or Nexus eSports resources were changed.
