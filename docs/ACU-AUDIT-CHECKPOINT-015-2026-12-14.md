# ACU AUDIT CHECKPOINT 015 — 14 December 2026

## Scope
Continued source-level audit on feature branch `website-studio-step1-editor-accessibility`. No production mutation, deployment, merge, D1 write, paid resource, or credential access performed.

## Repository inventory verified
- `migrations/`: 17 SQL files, numbered 0001–0017. Exact latest files:
  - 0013_website_storefront.sql
  - 0014_website_store_order_rate_limits.sql
  - 0015_website_published_origins.sql
  - 0016_platform_accounts_and_usage.sql
  - 0017_website_store_tax_settings.sql
- `functions/api/`: 18 top-level files/dirs enumerated. Top-level handlers/helpers include cloud-project, contact-submit, custom-domain, generate, media, preview-health, publish-shared-website, publish-website, rollback-shared-website, shared-domain, website-blog, website-store, auth/quota/origin helpers; nested dirs account (4 handlers), billing (1), contact-inbox (2).
- `workers/published-sites/`: index.js and wrangler.preview.example.jsonc.
- `scripts/`: 6 scripts (preview Access policy/smoke/provisioning, Preview D1 provisioning, shared-hosting provisioning, performance budget).
- `.github/workflows/`: website-studio-build.yml and website-studio-validation.yml.
- `tests/`: 76 test files enumerated on feature branch.

## Store migration and checkout findings
- Migration 0013 creates tenant-scoped categories, products, settings, orders, and order items with foreign keys, uniqueness and value checks.
- Migration 0013 contains a BEFORE INSERT order-item trigger that rejects inactive/missing/out-of-stock products and an AFTER INSERT trigger that decrements finite inventory. It also contains an order-cancel trigger that restores stock when an order first transitions to cancelled.
- Migration 0014 creates per-project/IP-hash 15-minute order rate-limit storage.
- Migration 0015 creates verified published-origin allowlist.
- Migration 0016 adds platform owner user identity and account-based generation usage tables.
- Migration 0017 adds tax settings and tax snapshots on orders.
- Store handler builds order + order-item inserts into D1 batch; trigger guards stock at insert time, covering a race between earlier availability read and checkout insert. This is a stronger control than the earlier source-only review could establish.
- Store regression test asserts checkout server-side totals and stock reservation; a verified-origin checkout test asserts quantity decrements. Test DB mock emulates the decrement itself, so it does not prove the actual SQLite trigger or D1 batch atomicity. Cancellation restock trigger has no identified direct migration/runtime test in the inspected test file.
- Confirmed source-level CORS defect: `archive_product` returns raw `reply(...)` on success and not-found, bypassing the `send(...)` wrapper that adds verified-origin CORS headers. Other owner operations use `send`. This can cause cross-origin Store Manager archive requests to fail browser CORS checks. Not yet runtime reproduced.
- Store checkout writes the rate-limit attempt before cart validation; malformed requests can consume the caller's 5-attempt allowance. This is an abuse-resistance/UX policy concern, not a confirmed security exploit.
- Order records contain customer name, email, phone and shipping address. Retention/deletion/export/access audit policy remains to be checked.

## Preview isolation / CI configuration
- `_contact.js` still uses substring hostname matching for Pages preview and returns true by default for other unknown hostnames. This needs strict hostname policy review; Preview D1 binding identity mismatch remains release-blocking.
- Build workflow runs `npm test` and `npm run build`; on `website-studio-completion`, it can provision Preview D1 if Cloudflare secrets exist. Shared-hosting D1 setup is D1-only; Worker/R2 provisioning job is explicitly disabled under zero-budget rule. Preview Access provisioning requires secrets and manual workflow_dispatch.
- package scripts: dev/build/preview/test only; test uses Node built-in test runner.

## Open verification items
1. Run exact-head tests/build from the current feature branch and reconcile reported CI run against current HEAD.
2. Test actual SQL migration 0013 triggers and cancellation restock on isolated Preview D1, not only mocks.
3. Fix/test Store archive CORS response.
4. Review Store PII retention and rate-limit placement policy.
5. Finish all API handler/helper audits, published-sites Worker, all provisioning scripts and both workflows.
6. Reconcile 17 source migrations against deployed Preview D1 migration ledger (prior inspection reported 27 applied records; determine whether branch/config/database history differ).
7. Locate and trace the authoritative 25 Nov 2026 Zero to Final Master Roadmap; consolidated roadmap is supplementary only.
8. Verify effective deployed Preview D1 UUID from Cloudflare deployment binding metadata before enabling any Preview write path.

## Evidence boundary
This checkpoint records source inspection and repository inventory only. It does not certify full system completion, live Store behavior, database trigger execution, or Preview isolation.

## Additional verification after initial checkpoint save
- Current feature-branch HEAD `95fc48f117dcd23eccbe19f7da0652ac23a1eadd` has a successful GitHub Actions push run `49129124295` (13 Dec 2026 15:40 UTC). Job steps passed: dependency install, provisioner syntax checks, regression tests, Vite production build, deployed Cloudflare Preview smoke test. This is CI evidence for that exact HEAD, not a substitute for manual mobile acceptance or proof of effective Preview D1 UUID.
- Located `docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md` (30 Nov 2026) and `docs/AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md` (2 Dec 2026). Both explicitly preserve the original owner-approved 25 Nov “ZERO TO FINAL MASTER DEVELOPMENT ROADMAP”; the original raw 25 Nov document itself was not found in this repository search. Unified roadmap reinforces Website Studio completion → full acceptance/fixes → Nexus website milestones → Game Studio later.
- Published-sites Worker source reviewed: hostname/path normalization, verified+TLS-active domain lookup, published release check, object lookup, no-sniff/referrer headers, and retention cleanup with lock/retry behavior are present. Live Worker/R2 operation is disabled by configuration and cannot be validated without isolated infrastructure; R2 provisioning remains blocked by zero-budget policy.
- CP015 content updated; source-level inventory/audit only. No production or D1 changes.
