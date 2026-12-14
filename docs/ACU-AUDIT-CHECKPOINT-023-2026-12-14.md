# ACU / Website Studio Audit Checkpoint 023 — 2026-12-14

## Scope of this incremental pass
Continued read-only audit on feature branch `website-studio-step1-editor-accessibility` at SHA `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`. Inspected the complete recursive Git tree inventory (197 blobs; not truncated), all API route filenames, all migration filenames, current Development Control Ledger and Granular Task Register ending entries, and selected full source files/sections for auth, owner credential design, account profile, cloud project, media, contact submit, custom domain, Store, Blog, publishing, shared hosting and rollback. Read Cloudflare Access app and policy details via GET only.

This is additional evidence, not a claim that every source file or every route has now been audited line-by-line.

## Exact inventory confirmed in this pass
- Active feature branch tree: 197 file blobs, 213 total entries; recursive tree response `truncated=false`.
- API files: 24 under `functions/api/`.
- Migrations: 17, named:
  0001_website_contact.sql; 0002_website_cloud_projects.sql; 0003_website_generation_limits.sql; 0004_contact_rate_limits.sql; 0005_shared_site_hosting.sql; 0006_shared_publish_limits.sql; 0007_website_contact_retention.sql; 0008_shared_custom_domains.sql; 0009_shared_release_retention.sql; 0010_shared_release_archive_timestamps.sql; 0011_billing_subscriptions.sql; 0012_website_blog_cms.sql; 0013_website_storefront.sql; 0014_website_store_order_rate_limits.sql; 0015_website_published_origins.sql; 0016_platform_accounts_and_usage.sql; 0017_website_store_tax_settings.sql.
- Test files: 76.
- `package.json`: Vite build and Node test runner; React 19, Supabase JS, JSZip and Lucide dependencies.
- `wrangler.jsonc`: production DB binding points to `acu-main-db`; explicit `env.preview` DB binding points to `acu-website-studio-preview-db`, with `PREVIEW_DB_ISOLATED=true`; AI binding in both.

## New source-level observations / findings

### WS-SEC-001 — Owner Key at-rest exposure remains OPEN
- Design document explicitly says it is a design proposal and no browser data has been migrated.
- Ledger/Register end entries still state full project autosave, local project storage, cloud shortcut index and version-history snapshots can persist `ownerKey`.
- Session vault, verifier, resolver and re-entry dialog exist, but latest registered next action still routes only the read-only Cloud Project open path through the verified session vault. Blog, Store, Owner Inbox, publish, shared-release, domain and all persistence writers are not yet confirmed integrated.
- Do not delete/scrub legacy data until complete recovery/migration tests pass.

### WS-SEC-002 — Public origin / tenant boundary is only partially accepted
- `_website-public-origin.js` allows requests with no Origin header (`allowed: true`), allows same-origin requests, and validates cross-origin requests against project-scoped published Pages/shared-domain records.
- Store GET/POST use this helper. Existing ledger explicitly says WS-SEC-002 remains IN PROGRESS; regression coverage recorded so far focused on cross-origin Store POST, not all GET/OPTIONS/contact/tenant API paths.
- No-Origin behavior needs an explicit threat-model decision and targeted tests. Do not label it a confirmed exploit from source review alone.
- Store `archive_product` action returns the plain `reply()` helper instead of the CORS-wrapped `send()` helper used by neighboring actions. This is a concrete response-header inconsistency; test/fix before declaring Store CORS complete.

### Media API
- `functions/api/media.js` creates `acu_media_usage` via `CREATE TABLE IF NOT EXISTS` inside the request path. There is no `acu_media_usage` migration in the 17 migration inventory. This is runtime DDL/schema drift and must be moved into a controlled migration or otherwise explicitly justified/tested.
- Media quota IP selection falls back from Cloudflare `CF-Connecting-IP` to caller-supplied `X-Forwarded-For`; when trusted edge IP is absent, caller-controlled fallback can undermine per-IP quota integrity. Prefer fail-closed behavior as Store checkout already does, or a trusted platform rate limiter.
- IP is SHA-256 hashed without a secret salt in this helper; assess privacy/guessability and retention.
- Video-job polling by interaction ID is not visibly bound to an authenticated user/session in the inspected GET handler. Review whether the interaction ID is intended as a bearer capability and ensure it is not exposed/logged; add ownership/capability tests if needed.
- Image uses Cloudflare Workers AI; video/voice use Gemini interactions. Code paths exist, but live provider model availability, credentials, output and no-cost behavior are not verified. Do not infer provider readiness from the API route.

### Account and identity
- `functions/api/account/me.js` performs an INSERT ... ON CONFLICT UPDATE on GET. It mutates profile state on a read endpoint; review semantics, retries, cache expectations and split into explicit upsert if appropriate.
- `_platform-auth.js` validates JWT signature and key material, issuer, audience, role and expiry. Still needs tests for JWKS key rotation/cache behavior, malformed/unknown key, token claim edge cases and runtime identity provider configuration. This source inspection does not establish live Supabase account availability.

### Other inspected paths
- Cloud project route includes bounded streaming JSON parsing, owner-key hash verification, project size limit and deletion/hosting cleanup guards. Continue auditing every action branch and D1 batch atomicity/tenant constraints; source excerpt alone is not final acceptance.
- Contact submission validates HTTPS published origin, project owner inbox activation, size/fields, honeypot and atomic per-hour rate limit. Need full abuse, PII retention, owner inbox auth and deletion/retention acceptance.
- Custom-domain and shared-domain source require Owner Key and Cloudflare API token; real Cloudflare API configuration, DNS/TLS, account eligibility and runtime behavior remain unverified.
- Store COD order flow uses trusted CF-Connecting-IP and rejects when absent, has per-project/IP rate limits, validates product/project ownership and relies on DB batch/trigger stock protection. Test concurrent stock race, rollback atomicity, COD settings, tax rounding, PII and order lifecycle against isolated Preview.
- Blog source has Owner Key/platform-user authentication and project-scoped SQL; continue checking all actions and content rendering/Markdown sanitization.
- Shared publishing source remains feature-flagged and requires DB, SITE_ASSETS/R2 and domain config. Existing account R2 activation blocker remains; no activation attempted.

## Cloudflare Access policies now inspected (read-only)
App:
- ID `2bbd8d13-14e6-4143-85dd-e88007747a50`
- Name: `ai-creation-universe - Cloudflare Pages`
- Domain: `*.ai-creation-universe.pages.dev`
- Type: self_hosted; session duration 24h.
Policies:
1. `Allow Members - Cloudflare Pages`, decision allow, include exact email `bs309796@gmail.com`, precedence 1.
2. `CI Service Auth - Website Studio Preview`, decision non_identity, include service token ID `ba1bf708-1a16-4646-b10d-3158353d6966`, precedence 2.
- Policy existence/configuration is now confirmed. Actual browser challenge, CI token validity/rotation, branch coverage and whether all preview hostnames are correctly protected still need runtime verification. No token value was accessed.

## Current state of key security task register
- WS-SEC-001: IN PROGRESS.
- WS-SEC-002: IN PROGRESS.
- WS-SEC-003: IMPLEMENTED — CI VERIFIED; manual host/binding acceptance and unknown-host classification still open.
- Unknown external/custom-host default-allow D1 classification remains open in the register.

## No writes / safety
This pass used GitHub reads and Cloudflare GETs only. No code, tests, migrations, DB rows/schema, Cloudflare settings, secrets, Access policies, deployments, PRs or production resources were changed. Strict ₹0 maintained.

## Next exact audit queue
1. Finish full action-by-action source review of all 24 API files, starting with Store/Blog/Media/Cloud Project/publish/contact.
2. Add/reconcile focused tests for the concrete Media runtime DDL, trusted-IP quota, job-poll authorization, Store archive CORS and no-Origin origin policy.
3. Complete WS-SEC-001 persistence-writer integration and all owner-only flows; keep legacy records intact until migration acceptance.
4. Reconcile 17 migrations with actual migration ledgers across all four D1 databases and all PR branches.
5. Inspect all 76 tests for coverage gaps and map each API action to a test and isolated runtime proof.
6. Complete remaining 197-blob source review, workflows/scripts/config/docs and branch/PR diff reconciliation.
7. Verify Access behavior, live providers, publishing and custom-domain flows only on verified isolated Preview.
8. Finish real Android/desktop/screen-reader, ZIP round-trip and end-to-end acceptance before declaring Website Studio feature-complete.
