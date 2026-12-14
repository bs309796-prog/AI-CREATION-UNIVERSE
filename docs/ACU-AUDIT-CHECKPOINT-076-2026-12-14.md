# ACU Audit Checkpoint 076 — Website Studio source capability and acceptance-gap inventory
Date: 2026-12-14

## Scope
- Continued from Checkpoint 075.
- Re-fetched live GitHub refs: audit branch HEAD 919d904834b0bd9e342121f7f46d2242cdc542ef; active Step 1 branch HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; Production main HEAD c32960650dac9eae2e090fe61e84fbf76b81aa57.
- Re-read current docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md and docs/WEBSITE-STUDIO-COMPLETION-PLAN.md from active Step 1 branch.
- Inspected current active Step 1 source inventory, src/WebsiteStudio.jsx (5,902 lines; 400,275 bytes), core API files, test inventory, migrations, PR #13 and exact-head Actions run.
- This is a focused capability/gap inventory, not a completed line-by-line review of every file.

## Current GitHub / CI state
- PR #13 remains OPEN and DRAFT; head 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; base website-studio-completion; 138 changed files; 19,124 additions / 5,885 deletions; mergeable=false.
- Exact-head Actions run 49129124295 completed SUCCESS. Its single job passed regression tests, production asset build, and deployed Cloudflare Preview smoke test.
- Active Step 1 branch tree: 213 entries, 197 blobs, 16 directories; 24 API route/helper files; 17 migrations (0001–0017); 76 test files.
- Production main remains at c32960650dac9eae2e090fe61e84fbf76b81aa57; PR #13 is not merged.

## Verified source capabilities in active Step 1
- Active editor is src/WebsiteStudio.jsx; V2 file remains disconnected and uses a different data schema.
- Editor/source: multi-page and section editing, page/section reorder, undo/redo history, reusable components, layer/selection tooling, precision controls, advanced code editor, HTML/ZIP import/export, static multi-page ZIP export and rendered preview.
- Design/content: templates, theme/design tokens, custom fonts, image/media library, media folders/metadata/rights manifest, video/audio markup, page/global SEO, social metadata, structured data, language support, header/footer and custom HTML/CSS/JS/React pathways.
- Local/project persistence: autosave/local restore and local versions; Owner-Key/authenticated cloud project save/load/rename/delete/duplicate/version restore; up to 20 server versions and local directory remembers projects. Account-wide cloud project listing/sync remains deferred.
- AI: fullWebsite and fullCode generation endpoint, Gemini adapter, normalized schemas, quotas/credits, request limits, safe URL/image normalization. OpenAI/Claude/DeepSeek or multi-provider fallback is not implemented.
- Publishing: per-project Cloudflare Pages publisher and Pages custom-domain management source; shared Worker/R2 publishing, immutable releases/rollback and shared custom-hostname lifecycle source also exist.
- Owner Inbox: claim/authentication, contact submission, message read/delete, CSV export, retention policy and scheduled cleanup source.
- Blog CMS: blog API/CMS source, admin filters, post validation and published article rendering.
- Store: catalog/category/product/order management source, COD checkout, order rate limits, stock/tax snapshot logic and CSV exports in active Step 1.
- Accounts/usage: account endpoints, platform auth, usage/quota and billing-plan endpoint files exist; source presence does not establish a complete production account/billing system.

## Confirmed blockers / incomplete acceptance
1. End-to-end Website Studio acceptance remains incomplete; source presence and mock-D1 tests do not prove real Preview/Production integration.
2. Account-wide cloud project listing/sync is deferred; current Owner Key cloud project capability is not a full user account/project workspace.
3. Real Gemini generation needs a valid Preview secret/provider configuration and a real request test; current audit evidence does not establish that.
4. Real Pages publishing/update requires correctly scoped CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and isolated D1; no successful user-owned publish/update acceptance evidence is established in this checkpoint.
5. Custom domain: source exists, but Cloudflare API permissions, DNS verification, HTTPS/TLS and runtime acceptance remain outstanding.
6. Shared hosting: Worker/R2 publishing source exists, but R2 bucket/Worker, Cloudflare for SaaS fallback origin, wildcard DNS/TLS, secrets/Access and runtime verification remain blocked. Keep disabled under strict ₹0; do not activate paid resources.
7. Contact forms/Owner Inbox source exists, but full published-origin submission, owner authentication, message lifecycle and retention acceptance still needs end-to-end Preview evidence.
8. Media API: active branch has Preview database isolation, but previously recorded open findings remain: X-Forwarded-For fallback influences quota identity; request-path CREATE TABLE IF NOT EXISTS; JSON body actual streamed bytes not independently bounded when Content-Length is missing/incorrect. Video/voice require GEMINI_API_KEY; do not claim configured. R2 media persistence is blocked.
9. Store active Step 1 is COD-only. Online Razorpay/payment/refund/webhook implementation is on separate PR #15/#16 branches, not active PR #13. Those PRs remain draft/unmerged; exact isolated Preview has no verified payment activation secrets/gates. Do not count online payment as complete.
10. Store automated tests use mocked D1; full UI-to-handler mapping, isolated Preview checkout, concurrent stock, cancellation/restock/refund, customer PII lifecycle and manual Store Manager acceptance remain pending. User previously confirmed Blog CMS opens in Preview; Store Manager and remaining mobile/editor acceptance checks remain pending.
11. ZIP export source exists and a prior user test downloaded it, but Android extracted ZIP navigation had ERR_FILE_NOT_FOUND in the historical plan; final Android + desktop extracted-site verification remains pending.
12. Accessibility has extensive source/test coverage and CI pass, but complete keyboard/screen-reader/contrast/responsive and real-device acceptance is not yet established.
13. Active Step 1 migration set is 0001–0017. Website Studio Preview D1 has 0001–0027 applied, Shared Hosting Preview D1 has 0001–0025; this schema/branch divergence must be resolved deliberately. Production has no d1_migrations table; do not infer its schema from Preview ledger.
14. Original 25-Nov master roadmap to all implemented features traceability and authoritative task denominator/percentage remain incomplete.

## Current classification
- SOURCE PRESENT / CI PASS: many editor, blog, Store, Owner Inbox, cloud project, AI, publishing, SEO, accessibility and import/export features.
- PREVIEW VERIFIED: feature Preview deployment exists; prior user-observed checks include Website Studio open, Blog CMS open, and several earlier editor flows. Not every current feature has Preview acceptance.
- PRODUCTION VERIFIED: production main/deployment remains stable on old main SHA; PR #13 changes are not in Production. No claim that full Website Studio is production complete.
- Overall Website Studio: NOT COMPLETE / final acceptance pending. Do not calculate a completion percentage until the authoritative requirement/task denominator and evidence matrix are reconciled.

## Safety
- Read-only inspection only. No source, tests, migrations, D1 schema/data, Cloudflare configuration, secrets, R2, DNS, PR state, deployment, Production resource or paid resource changed.
- Strict ₹0 preserved.
- Full file-by-file audit and original-roadmap traceability remain INCOMPLETE.

## Next audit actions
1. Finish route-by-route review of active Step 1 Store and Blog APIs with tests and UI callers.
2. Finish account/cloud project, publish/shared hosting, Owner Inbox, media, generation, and custom-domain route/test review.
3. Compare active Step 1 files with PR #14/#15/#16 and document safe integration deltas; never merge automatically.
4. Inspect Cloudflare Preview UI flows on the exact isolated deployment, prioritizing Store Manager, Blog CMS, cloud save/load, generation, inbox and ZIP.
5. Reconcile original 25-Nov roadmap, all historical ledgers/PRs/commits and create a task-by-task DONE/PENDING/BLOCKED register.
