# ACU Audit Checkpoint 077 — Master roadmap reconciliation and live Website Studio state
Date: 2026-12-14

## Scope and limitation
- Continued from Checkpoint 076; read the live Unified Master Roadmap v1.1, Master Product Plan v2.0, Website Studio Completion Plan, Development Control Ledger, Granular Master Task Register, Final Six-Step Tracker, active branch source/tests, GitHub PR/Actions, Cloudflare Pages and D1.
- The standalone original file titled "ZERO TO FINAL MASTER DEVELOPMENT ROADMAP" dated 25 Nov 2026 was not found in the active Step 1 branch tree or the searched personal Library results. The Unified Master Roadmap v1.1 says it consolidates that original and preserves any requirement not repeated. Therefore this is a strong consolidated-plan audit, but a line-by-line comparison to the original standalone file cannot yet be certified.
- This checkpoint is a focused roadmap/state reconciliation, not a complete line-by-line review of all 213 tree entries or all Cloudflare APIs.

## Roadmap authority and sequence
- Active consolidated roadmap: docs/AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md, Version 1.1, updated 2 Dec 2026; 56,458 characters.
- Supplemental plan: docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md, Version 2.0, updated 30 Nov 2026. It explicitly supplements and does not replace/shrink the 25-Nov original.
- Website Studio sequence is eight product workstreams: (1) Editor & Visual Building, (2) Media & Blog CMS, (3) Store & E-commerce, (4) Accounts & Cloud Projects, (5) Real AI Generation, (6) Publishing & Hosting, (7) Export & SEO, (8) Security & Development Readiness.
- Step 1 Editor & Visual Building is the active priority. Do not formally advance to Step 2 until Step 1 acceptance is complete; preserve source already present in later steps without rebuilding it.
- After all Website Studio development: separate final acceptance/regression and defect-fix phase; then separate Nexus Esports tournament website and monetization; then Game Studio and later roadmap phases. Strict ₹0 and explicit approval gates remain binding.

## Current GitHub and Preview evidence
- Active Step 1 branch: website-studio-step1-editor-accessibility.
- Active Step 1 HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd.
- PR #13: OPEN, DRAFT, unmerged, base website-studio-completion, 138 changed files, mergeable=false.
- Exact-head GitHub Actions run #2624 / ID 49129124295: completed SUCCESS for HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; regression tests, production build and Preview smoke steps passed. This does not prove all feature acceptance.
- Exact Step 1 Cloudflare Pages Preview deployment 27166c16-36fb-421d-93d2-5afee9252b00: deployment SUCCESS; branch website-studio-step1-editor-accessibility; same HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; alias https://website-studio-step1-editor.ai-creation-universe.pages.dev. Its deployment snapshot has DB binding d353b7b8-01b4-4cd4-a779-7a5eefdc2729 and PREVIEW_DB_ISOLATED=true.
- Active branch wrangler.jsonc explicitly maps preview DB to d353b7b8-01b4-4cd4-a779-7a5eefdc2729 and production DB to 7748e174-b1ff-4d00-ae99-33155bd2dafb.
- Current Pages project-level settings readback unexpectedly shows both preview and production DB bindings mapped to 7748e174-b1ff-4d00-ae99-33155bd2dafb. This differs from the exact Step 1 deployment snapshot and branch wrangler.jsonc. Treat as configuration drift to reconcile before any future Preview deployment; current exact Step 1 deployment snapshot is isolated. Do not change configuration without authorization.

## D1 schema evidence
- Dedicated Website Studio Preview DB d353b7b8-01b4-4cd4-a779-7a5eefdc2729 has 34 observed tables and 27 applied migrations (0001–0027) in d1_migrations, including Blog, Store, Cloud Projects, Media, billing and platform account tables.
- Production DB acu-main-db 7748e174-b1ff-4d00-ae99-33155bd2dafb has 15 observed tables; it has Website Contact messages/owners and Nexus tables, but no d1_migrations table and no Website Cloud Projects, Blog CMS, Store or media tables in the observed inventory.
- This confirms Website Studio's full Preview schema is not present in Production D1. PR #13 is not merged and Production is unchanged; do not run Website Studio write tests against Production.

## Feature and gap findings
- Active Step 1 branch tree: 213 entries, 197 blobs, 16 directories; 24 API route/helper files; 17 migrations (0001–0017); 76 test files.
- Active editor is src/WebsiteStudio.jsx; V2 editor remains disconnected and schema-incompatible.
- Source exists for multi-page/section editor, drag/drop reorder, undo/redo, reusable components, layer/selection/precision tools, code editor, templates, themes, custom fonts, media library, video/audio markup, SEO/social/schema, language settings, header/footer, HTML/ZIP import/export, local autosave/history, Owner-Key cloud CRUD/version restore, Gemini generation, Pages publish/custom-domain APIs, Owner Inbox, Blog CMS, COD Store Manager, and shared-hosting source.
- Store API currently supports COD only. It rejects online payment method. Product/category management, storefront reads, cart/order creation, server-calculated price/tax/shipping, stock reservation via migration triggers, order snapshots, order status transitions and COD paid confirmation have source/tests. Online gateway/webhooks/refunds remain separate Draft PRs #14/#15/#16 and are not integrated into active PR #13. Shipping/carrier, automated tax, invoices/receipts, low-stock alerts, notifications/order emails and complete refunds/disputes remain pending.
- Blog API supports draft/published/archived states, categories, posts, search, cursor pagination and public published article detail. Current source sets published_at to current time when status becomes published; a scheduled publishing engine is not evidenced. Scheduling/rollback/revision lifecycle acceptance remains open.
- Store tests: 20 named test cases in tests/website-store.test.js; they use a mocked D1 implementation, not live D1.
- Blog tests: 9 named test cases in tests/website-blog.test.js; they use fake D1, not live D1.
- Account-wide cross-device cloud project listing/sync, team roles/sharing and full account lifecycle remain pending; Owner-Key cloud CRUD is not the same as full user-account project workspace.
- Current task register records Owner Key persistence in browser localStorage as WS-SEC-001 IN PROGRESS; preserve compatibility and migrate safely, do not blindly delete/rotate existing keys.
- Media API previously recorded open findings: quota identity fallback involving X-Forwarded-For; request-path CREATE TABLE IF NOT EXISTS; actual streamed request-body size must be bounded independently of Content-Length. Video/voice depend on provider key; R2 persistence remains blocked.
- Gemini is the only active Website Studio provider. Real Preview generation request/configuration not proven by this audit. OpenAI/Claude/DeepSeek and automatic fallback remain pending.
- Pages publisher/custom-domain source exists, but real user-owned publish/update, custom-domain DNS/TLS/SSL lifecycle and rollback acceptance are not proven.
- Shared Worker/R2 hosting source exists but remains blocked by R2 activation, fallback-origin/DNS/TLS/secrets and runtime requirements. Do not enable under strict ₹0.
- ZIP export source exists; Android extraction/local-open issue ERR_FILE_NOT_FOUND is a historical unresolved test lead; final Android and desktop extracted-site acceptance remains pending.
- Accessibility source and automated coverage exist; manual keyboard/screen-reader/touch and real-device acceptance remains pending.

## Granular register quality
- Granular Master Task Register currently contains 126 task rows across Editor, Performance, Media/Blog, Store, Accounts, AI, Publishing, Export/SEO, Security and final testing.
- Current status distribution in those rows: 62 IMPLEMENTED—UNVERIFIED; 15 IN PROGRESS; 33 PENDING; 2 BLOCKED; 11 IMPLEMENTED—CI VALIDATED; 1 IMPLEMENTED—CI VERIFIED; 2 AUTOMATED PASS / RUNTIME PENDING. There are no rows labelled DONE.
- The register reuses WS-SEC-001, WS-SEC-002 and WS-SEC-003 for later appended tasks, violating the permanent-unique-ID rule. Correct by assigning new unique IDs in a controlled documentation-only reconciliation; do not renumber historical IDs silently.
- These are register classifications, not a certified overall completion percentage. Do not invent a denominator or percentage.

## Safety
- Read-only inspection of product source, GitHub PR/Actions, Cloudflare Pages and D1; only this audit checkpoint/register documentation is to be written on audit branch.
- No product source/tests/migrations changed; no PR merged; no Production D1/config/deployment/DNS/secrets/R2/payment/paid resources changed.
- Strict ₹0 preserved.

## Next audit tasks
1. Continue route-by-route review of active Store and Blog API implementation, test doubles vs real D1 schema/triggers, UI callers and edge cases; capture findings without activating payments.
2. Continue Account/cloud-project, Owner Inbox, media, generation, Pages publish/custom-domain and shared-hosting API/test review.
3. Reconcile Preview Pages project-level DB setting with exact deployment snapshot/wrangler preview binding before any future Preview deployment; keep production untouched.
4. Reconcile duplicate task IDs and build full immutable requirement traceability.
5. Recover the standalone 25-Nov original roadmap if owner has a copy; compare line by line to Unified Roadmap and all approved conversation additions.
6. Resume active Step 1 from the first not-DONE acceptance task; preserve existing source and avoid moving to Step 2 before Step 1 acceptance.
