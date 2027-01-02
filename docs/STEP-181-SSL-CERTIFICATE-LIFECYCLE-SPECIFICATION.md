# WS-MICRO-181 — SSL Issuance, Renewal, Failure and Domain Removal Lifecycle

Date: 2026-12-29
Feature branch: `ws-micro-140-account-session-recovery`
Scope: lifecycle specification and evidence review only. No live certificate or domain operations.

## Lifecycle contract

1. **Domain attachment is not certificate readiness.** A successful Pages custom-domain attachment or an HTTP hostname status of `active` must not, by itself, be displayed as HTTPS/TLS active.
2. **Separate state dimensions.** Keep hostname ownership/validation and certificate/TLS state separate. Display provider-reported states and errors as supplied after bounded normalization. Unknown or missing TLS states remain pending/unknown; never coerce them to active.
3. **Issuance.** Certificate issuance is provider-managed after the hostname and DNS requirements are satisfied. ACU must not claim a certificate is issued until the provider explicitly reports the certificate/TLS state as active/ready.
4. **Validation records.** Show only provider-returned certificate validation records (TXT/CNAME names and values) after validating their shape and bounding their count and string lengths. Do not invent records or infer readiness from their presence.
5. **Renewal.** Renewal is provider-managed. ACU must not create its own certificate, run a background renewal loop, expose private keys, or promise a fixed renewal completion time. A provider-reported renewal/validation pending state remains pending.
6. **Failure.** Preserve provider-reported certificate errors and safe remediation guidance (DNS/CAA/validation accessibility/permissions) without exposing credentials, tokens, private keys or raw upstream responses. A failed or pending certificate must not be shown as HTTPS-ready or eligible for primary-domain activation.
7. **Retry.** A retry is explicit and user-triggered, one upstream request per click. Respect provider Retry-After; do not poll or retry automatically. A successful retry HTTP response is not proof of certificate readiness; refresh and use provider-reported TLS state.
8. **Domain removal.** Remove the hostname association from the Pages project only. Do not revoke or delete DNS records, registrar nameservers, unrelated zones, certificates or customer content. Explain that DNS cleanup is owner-managed. Preserve the platform-hosted published URL and existing release data.
9. **Removal failure.** If the provider rejects removal or is unavailable, retain the last known domain state and do not show a successful removal. A subsequent user retry must be deliberate and must not issue multiple upstream requests.
10. **Primary domain.** A custom domain may become primary only after both hostname ownership and TLS are explicitly provider-confirmed active. Otherwise keep the stable platform URL as the safe fallback.

## Current implementation boundary

- The Pages custom-domain API currently returns hostname status plus provider validation and verification data. It does not independently establish certificate readiness from the hostname status.
- The Website Studio UI has separate TLS status, validation-record and error fields for the shared-hosting domain result, and gates primary-domain selection on both verified hostname and active TLS.
- The existing domain API removal action removes the association from the authenticated Pages project and returns a removed status; it does not call a DNS-record deletion endpoint. Removal is covered by the existing custom-domain regression suite.
- This specification does not claim live certificate issuance or renewal has been exercised. The connected Cloudflare account has zero zones, so no live domain/certificate lifecycle could be tested.

## Verification requirements before any future live activation

- Confirm provider response fields and allowed TLS status values from the exact API used by the integration.
- Confirm certificate validation record normalization, bounded display, and redaction of sensitive upstream fields.
- Confirm pending, active, failed, unknown, renewal and removal-failure UI states with mocked provider responses.
- Confirm the primary-domain gate requires both hostname-active and TLS-active.
- Use only a separately authorized non-production zone and isolated data store for any future live test. Never change DNS or nameservers without explicit owner approval.

## References

- Cloudflare Pages custom domains: https://developers.cloudflare.com/pages/configuration/custom-domains/
- Cloudflare Pages known issues and certificate troubleshooting: https://developers.cloudflare.com/pages/platform/known-issues/
- Cloudflare API rate limits: https://developers.cloudflare.com/fundamentals/api/reference/limits/

## Acceptance boundary

This is a lifecycle specification and implementation-boundary review, not live SSL issuance/renewal acceptance. No DNS, nameserver, zone, live domain, Production/main, Production D1, paid resource, credential or Nexus eSports changes are authorized or performed.
