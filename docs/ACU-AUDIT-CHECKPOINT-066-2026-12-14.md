# ACU Audit Checkpoint 066 — Contact retention and custom-domain migrations 0007–0008
Date: 2026-12-14

## Two migrations reviewed
1. `migrations/0007_website_contact_retention.sql`, blob 2c22c5d1ad6c3c4cf50bce1cb41b503d0e6a9bdd: per-project inbox retention days constrained to 30/90/180/365, default 90, FK to contact owner with cascade. Worker cleanup uses this value with 90-day default. Static structure coherent; verify UI/admin auth and ensure setting cannot be modified cross-tenant.
2. `migrations/0008_shared_custom_domains.sql`, blob 040817edcc9103d602bda99516090c7842ff355d: adds provider_hostname_id, ownership_verification_json, ssl_validation_json and updated_at to website_site_domains. No constraints on JSON size/content or hostname/provider ID uniqueness; API must validate and avoid persisting sensitive provider responses.

## Custom-domain API and tests
- `functions/api/custom-domain.js`, blob 4f8e3e2c372f7d9ad5ae5baed3b49752711be080: requires Cloudflare account ID/API token and D1; authenticates Owner Key; normalizes hostname and rejects URL/path/port/pages.dev; calls Cloudflare Pages custom-domain API for add/status/retry/remove; handles 429 and 5xx; verifies returned domain/status matches requested host. It does not itself update website_site_domains metadata columns introduced by 0008; verify whether this is intentionally a separate Pages custom-domain path from shared Worker domains and whether a later sync endpoint persists status.
- `tests/custom-domain.test.js`, blob c935ac87ecbd96519ad7da1f01dc4d9b725cf7bf: 14 named tests for Preview block, add/status/retry/remove, rate limit, Cloudflare outages, invalid host/JSON/size, missing credentials and mismatched/unrecognized responses. Mocked Cloudflare fetch; no real domain/DNS/TLS verification.
- Custom-domain code requires a Cloudflare API token, but no secret changes were made and no token value read. Live Pages project domain list was empty at the previous audit.

## Retention connection
- `workers/published-sites/index.js` scheduled cleanup uses `website_contact_retention` with 90-day fallback. The Worker template cron is 03:17 UTC daily, but it remains only a placeholder template; live schedule not proven.

## Safety and status
- Read-only source review. No custom domain added/removed, no DNS/API token/Pages/D1/Worker mutation, no migration executed, ₹0.
- Full audit remains INCOMPLETE. Next review migrations 0009/0010 and shared domain/publish APIs.