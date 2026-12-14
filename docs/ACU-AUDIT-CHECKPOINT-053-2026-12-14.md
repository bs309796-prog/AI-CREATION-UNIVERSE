# ACU Audit Checkpoint 053 — Repository inventory, Website Studio status baseline and SQL migration review
Date: 2026-12-14
Audit branch: acu-master-audit-2026-12-14

## GitHub audit-record verification
- Existing audit branch HEAD before this checkpoint: 28b53928f8893a3de3b40830b8bfb6a379c190c8 (Checkpoint 052 register commit).
- Docs directory contains Checkpoint 002 through Checkpoint 052 (51 checkpoint files). Checkpoint 052 and Master Technical Audit Register were re-fetched and verified.
- This checkpoint and the master register append record the current findings. GitHub persistence is verified; this does not mean ChatGPT account Memory was changed.

## Current Website Studio feature branch inventory
- Branch: website-studio-step1-editor-accessibility; HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd.
- Recursive Git tree is not truncated: 197 blobs / 16 tree entries (213 total entries).
- Counts: 76 tests; 19 API route files; 5 API helper files; 17 SQL migrations; 45 src files; 2 Worker files; 6 scripts; 18 docs; remaining workflow/config/root/public files.
- 197 is the live tree inventory, NOT a claim that all 197 files have now been reviewed line-by-line.

## Open PR topology
- Six open PRs, all Draft/unmerged: #6 Owner Inbox (fafc32a11698c69b35f61f969528b6fd616776d, base main); #7 mobile ZIP download (23bc51a4b5dd4df03535e597a13641fd542010fd, base main); #13 editor accessibility (95fc48f117dcd23eccbe19f7da0652ac23a1eadd, base website-studio-completion); #14 payment webhook concurrency (67e1036b32ee57726cba7b59aab6499c7e4d2060, base website-studio-completion); #15 Store financial ledger (f66335c9eafd4f4a94b5df922010603f64a1cd72, base website-studio-completion); #16 partial refund reconciliation (b6868db2968a9e5b3255b6e79405aca1540cbe81, base website-store-financial-ledger).
- PR #15/#16 are stacked; #16 base equals #15 head. PR #13 has prior recorded dirty/mergeable=false state. Do not merge/rewrite branches during audit.
- Main production HEAD remains c32960650dac9eae2e090fe61e84fbf76b81aa57 (11-Dec deployment); no production changes.

## Website Studio product/development status from current repository docs
- Active product source is src/WebsiteStudio.jsx; src/studio/WebsiteBuilderV2.jsx is documented as disconnected/less complete and is not the active editor.
- Documented source capabilities: AI structured multi-page and code generation; up to 8 pages/20 sections; visual page/section editing and drag/drop; Undo/Redo; media/font upload; header/footer; SEO/social metadata; responsive preview; local save/load; JSON import/export; safe HTML import; static multi-page ZIP export; advanced code editor; sandboxed rendered preview; Owner-Key D1 cloud save/load/rename/delete/duplicate/version restore; Pages publishing/custom domains; shared Worker/R2 release/rollback source; Owner Inbox; Blog CMS; Storefront; database/API integrations.
- These are source/documentation capabilities, not proof all features work in a real browser or production. Account-wide project listing, Owner Key re-entry integration, real provider generation, D1 persistence, publishing, domains, Store/Blog/Inbox and live runtime need acceptance.
- Final Six-Step Tracker: Step 1 GitHub integration COMPLETE; Step 2 isolated Preview D1/migrations COMPLETE (historical verification 2-Dec; current Preview ledger 0001–0027); Step 3 R2/shared-hosting Preview BLOCKED by account-level R2 activation; Step 4 API/Access environment PREPARED BUT NOT STARTED/gated; Step 5 custom domain/hosting lifecycle PENDING; Step 6 docs/master-plan traceability PENDING.
- This is 2/6 infrastructure steps (33.3%) only, NOT overall Website Studio completion. Do not state one overall percentage until granular task denominator/status is reconciled with exact branch and runtime evidence.
- Historical 134-task snapshot: 19 in progress, 66 implemented-unverified, 2 runtime-pending, 11 CI-validated, 1 CI-verified, 33 pending, 2 blocked; no task marked DONE at that snapshot. Refresh before using for a current percentage.

## Roadmap completeness
- Current repository contains AI-CREATION-UNIVERSE-MASTER-PLAN.md (consolidated 30-Nov-2026), AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md, history, traceability and completion ledgers.
- Repository master plan says it supplements and does not replace/reduce the original ZERO TO FINAL MASTER DEVELOPMENT ROADMAP.
- Original 25-Nov source document was not located in this current repository tree. Locate it in user-supplied/Library records and reconcile every requirement; do not treat the 30-Nov consolidated plan as its replacement.

## Cloudflare facts carried forward from verified checkpoints 051–052
- Pages project ai-creation-universe linked to this repository, production branch main, build npm run build, output dist; Preview all branches.
- Production deployment remains 11-Dec main SHA c32960650dac9eae2e090fe61e84fbf76b81aa57.
- Broad audit branch Preview binds Production D1; do not run mutating API tests on it.
- Exact Website Studio feature Preview deployment 27166c16-36fb-421d-93d2-5afee9252b00 at feature HEAD 95fc48f uses isolated acu-website-studio-preview-db with PREVIEW_DB_ISOLATED=true.
- Cloudflare Access wildcard app exists with Owner email and CI Service Auth policies; live browser enforcement remains unverified.
- Production acu-main-db has legacy Nexus + ACU contact/media tables and test_check, no D1 migration ledger. Do not alter legacy Nexus records.
- Website Studio Preview D1 ledger 0001–0027; Shared Hosting Preview D1 0001–0025 (0026/0027 absent).

## Two-file SQL source review — migrations 0016 and 0017
1. migrations/0016_platform_accounts_and_usage.sql, blob 7c8edcdb9a35a24746d0f09df6d1caf8692282c5: adds nullable owner_user_id to website_cloud_projects and index (owner_user_id, updated_at DESC); creates acu_user_profiles with user_id PK, email_verified CHECK 0/1, timestamps/defaults; creates acu_user_generation_limits with composite PK (user_id, window_start), nonnegative request_count CHECK and window_start index. Static review found no obvious SQL syntax/constraint defect. It does not itself establish identity authentication, ownership backfill, deletion behavior or API authorization; no identity-provider FK is declared.
2. migrations/0017_website_store_tax_settings.sql, blob 7c619a835467f6db5110512e7fd32df5ad6cef41: adds tax_rate_bps constrained 0–10000, tax_label default Tax, tax_shipping_enabled constrained 0/1 to website_store_settings; adds tax_minor >=0, tax_rate_bps 0–10000 and tax_label to website_store_orders for per-order tax snapshot. Static review found defaults/constraints coherent; SQL does not calculate tax or prove shipping-tax behavior. Follow up against Store checkout/refund code and tests for snapshot/rounding/shipping semantics.
- Both migrations are present in Website Studio Preview ledger 0001–0027 and Shared Hosting Preview ledger 0001–0025. Production has no Website Studio migration ledger. No schema mutation was performed.

## Remaining audit work
- Continue two source files per batch and save each batch with exact paths, blob SHAs, findings, tests and follow-up.
- Complete remaining source files, all 17 migrations, route-handler-test matrix, 76 test files, workflows/config/scripts/Workers/docs review.
- Refresh 134-task statuses; report separate source-implementation, CI-validation and runtime-acceptance percentages, never blend them.
- Reconcile original 25-Nov roadmap; test Preview Access browser enforcement, headers/CSP, Android/mobile/desktop, real Gemini/provider generation, D1 persistence, publish/update/rollback, custom domains, Blog/Store/Inbox.
- Track security/data concerns: Owner Key local persistence/session migration; account profile GET write; account claim race/unbounded JSON; media forwarded-IP/body-size/quota/status-owner checks; Store archive CORS; Pages duplicate paths/MIME/origin-registry/pagination handling; COD PII retention; Production schema readiness; shared hosting R2 and migration lag.
- No source, PR, branch, production, D1, Pages settings, Access policy, secret, DNS or R2 mutation; no migration applied; ₹0 spent.
- Audit INCOMPLETE. Continue from this checkpoint, not from scratch.