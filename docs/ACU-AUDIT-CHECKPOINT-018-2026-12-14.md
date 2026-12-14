# ACU Master Technical Audit — Checkpoint 018
Date: 2026-12-14
Scope: GitHub complete-tree inventory, historical control documents, current PR/CI, Cloudflare Pages/Access/D1/R2 read-only reconciliation.

## GitHub repository state verified
- Active Website Studio branch: website-studio-step1-editor-accessibility, HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd.
- Active branch recursive Git tree: 213 entries (including directories); 197 file blobs and 16 directories. Main recursive tree: 61 entries, 49 file blobs and 12 directories. This is inventory evidence, not proof every blob's code has been line-by-line reviewed.
- 22 branches returned by GitHub branch listing. Open draft PRs sampled: #6 and #7 target main and are non-mergeable; #13 targets website-studio-completion, 1,633 commits / 138 files, non-mergeable; #14 one-doc payment webhook concurrency note, mergeable; #15 financial ledger/webhooks, 230 commits / 21 files, mergeable; #16 refund write acknowledgement, 226 commits / 33 files, mergeable. All sampled PRs remain open/draft/unmerged.
- Main is c32960650dac9eae2e090fe61e84fbf76b81aa57; feature branch PR #13 is not in Production.
- Latest exact-head feature CI run #2624 / run ID 49129124295 on 95fc48f117dcd23eccbe19f7da0652ac23a1eadd succeeded. Job test-and-build success. Log confirms 688 tests, 0 failures, 0 skipped; 1,665 modules transformed; Vite build in 2.05s; protected Preview smoke app shell/bundle and /api/preview-health HTTP 200. This does not prove deployed Preview D1 UUID is isolated.

## Historical plan and progress reconciliation
- Current GitHub branch contains AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md, PROJECT-HISTORY-INVENTORY.md, DEVELOPMENT-CONTROL-DB.md, DEVELOPMENT-CONTROL-LEDGER.md, GRANULAR-MASTER-TASK-REGISTER.md, IMPLEMENTATION-TRACEABILITY.md, COMPLETION-PLAN.md and FINAL-SIX-STEP-TRACKER.md.
- Unified roadmap states it preserves and supplements the owner's original 25 Nov ZERO TO FINAL roadmap; original raw text is referenced as conversation/history and was not located as a separate file in the inspected 213-entry feature tree or Library search.
- Owner-facing eight-step Website Studio sequence: Step 1 Editor & Visual Building ACTIVE; Step 2 Media & Blog CMS; Step 3 Store & E-commerce; Step 4 Accounts & Cloud Projects; Step 5 Real AI Generation; Step 6 Publishing & Hosting; Step 7 Export & SEO; Step 8 Security & Development Readiness. Separate final integrated test/fix/launch phase follows the eight development stages.
- Development Control DB states 420–422 historical milestones were followed by 437, then later work. The current PR #13 CI supersedes those totals with 688/688 on exact current head. 422 is not the latest count.
- Latest explicit register count recorded on 13 Dec: 134 requirement rows: 11 IMPLEMENTED—CI VALIDATED; 1 IMPLEMENTED—CI VERIFIED; 2 IMPLEMENTED—AUTOMATED PASS/RUNTIME PENDING; 66 IMPLEMENTED—UNVERIFIED; 19 IN PROGRESS; 33 PENDING; 2 BLOCKED. This is not a weighted completion percentage. Duplicate IDs were previously observed in older register snapshot and must be reconciled before any percentage.
- Development DB says owner-facing Step 1 active and Step 2 not started, despite partial Blog/Store source already being developed additively. Do not confuse owner-facing sequencing with source-code existence.
- Separate six-step infrastructure tracker historically marks GitHub integration and Preview D1/migrations complete, R2/shared hosting blocked, Cloudflare API/env prepared but gated, custom domain pending, documentation traceability pending.

## Cloudflare read-only state verified
- Account contains Pages project ai-creation-universe, project ID f98e3670-75da-4e86-86cb-c7ff1908d501, connected to GitHub bs309796-prog/AI-CREATION-UNIVERSE; production branch main; build npm run build; output dist.
- Current Pages project configuration reports BOTH Preview and Production DB binding DB = Production D1 UUID 7748e174-b1ff-4d00-ae99-33155bd2dafb. Both have AI binding. Preview env_vars is empty; Production has secret names ADMIN_PASSWORD and GEMINI_API_KEY (values are not readable). This directly conflicts with wrangler.jsonc's dedicated Preview D1 UUID d353b7b8-01b4-4cd4-a779-7a5eefdc2729. Treat actual deployed Preview binding as Production DB until proven otherwise; no Preview writes.
- Latest Pages deployment in account at inspection was the audit-branch Preview deployment 6cdf3490-17f9-4693-8eda-fbd3f7640a6d, branch acu-master-audit-2026-12-14, commit cbd7595b9e42c7cc3a84da9d966d8fc22e41b9f8, build/deploy succeeded. It also reports DB=Production D1. Production canonical deployment remains 78370b62-a0c6-4e43-9b00-e7f267c3a87b on main commit c32960650dac9eae2e090fe61e84fbf76b81aa57 (11 Dec).
- Cloudflare D1 read-only schema inventory: Production acu-main-db has 17 SQLite objects including 15 app tables plus system objects; it lacks Website Cloud Project, Blog CMS, Store and billing tables. Dedicated Website Studio Preview D1 has 39 SQLite objects including 27 migrations (0001–0027), Blog/Store/Cloud/Media/Billing tables and Store stock triggers. Shared-hosting Preview D1 also has 27-ish app schema objects but migration history only 0001–0025. Nexus D1 is separate.
- D1 list reports four databases: acu-main-db, acu-website-studio-preview-db, acu-shared-hosting-preview-db, nexus-esports-db. Nexus is separate.
- Access app exists for *.ai-creation-universe.pages.dev with owner allow policy and CI service-token non-identity policy. This confirms app/policy configuration, not that every branch URL is currently accessible or that deployed DB binding is isolated.
- R2 inventory GET returned HTTP 403 error 10042: account-level R2 activation required. No bucket created.
- Workers list in this account returned only bhagat-ai; no standalone published-sites Worker was found deployed under the account's Worker scripts list. Published-sites Worker code/config exists in repository; deployment is not established by source presence.

## Critical inconsistencies / release blockers
1. Preview D1 binding: deployed Pages project + latest Preview deployment point at Production D1 despite source Wrangler Preview env declaring dedicated D1. Preview writes prohibited until effective runtime identity is corrected and read back by approved safe means.
2. Migration drift: active feature branch contains only migrations 0001–0017; dedicated Preview D1 records 0001–0027; shared-hosting Preview DB records 0001–0025. Payment branch migration ownership and merge ordering must be reconciled before any integration.
3. R2/Worker shared hosting remains blocked by R2 account activation; do not enable/pay under strict ₹0.
4. Owner Key security task WS-SEC-001 is still IN PROGRESS: controller/vault/verifier/re-entry pieces exist and CI validation exists, but automatic persistence and all owner-only flows must be checked end-to-end; legacy records must not be deleted without migration/recovery design.
5. Preview smoke HTTP 200 does not establish correct DB identity. CI green is not manual Android/browser/screen-reader acceptance.
6. 25 Nov original roadmap raw file is referenced by unified roadmap but not located in current branch tree/Library search; exact requirement traceability remains incomplete.
7. Current audit has not yet line-by-line reviewed every one of the 197 active-branch blobs; file inventory is complete, code review is ongoing.

## Safety
- All Cloudflare reads in this checkpoint were GET or read-only D1 SELECT statements. No D1 write, migration, binding/config update, Access policy update, R2 activation, merge, deployment or spending was performed by the audit.
- Full audit remains NOT COMPLETE. Do not claim a completion percentage or final ETA until every source area, history record and acceptance gate is reconciled.

## Correction — deployment-specific Preview binding verified (14 Dec 2026)
The earlier statement that the active Website Studio Preview deployment itself uses Production D1 was too broad. Direct read-only GET of the exact active branch deployment `27166c16-36fb-421d-93d2-5afee9252b00` confirms:
- branch `website-studio-step1-editor-accessibility`, commit `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`;
- DB binding is the dedicated Preview D1 `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`;
- `PREVIEW_DB_ISOLATED=true`;
- AI binding exists; deployment succeeded.
The project-wide Preview environment configuration readback still lists Production D1, and the audit-branch docs-only Preview deployment `6cdf3490-17f9-4693-8eda-fbd3f7640a6d` is confirmed bound to Production D1 with no Preview isolation variable. Therefore: the active Website Studio feature Preview is isolated by its exact deployment metadata; the project-level/default Preview config and audit-branch Preview remain unsafe for API writes. Do not use the audit-branch Preview for API/runtime testing. This deployment-specific correction supersedes the broad claim above; no Preview writes were performed.
