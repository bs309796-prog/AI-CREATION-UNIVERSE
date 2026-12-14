# ACU Audit Checkpoint 055 — Live Cloudflare reconciliation, CI revalidation and migration review 0020–0021
Date: 2026-12-14
Audit branch: acu-master-audit-2026-12-14

## Live Cloudflare account and Pages project
- Read-only Cloudflare account lookup found one account; account ID intentionally recorded only in the private audit file? Do not expose credentials. Account is the existing owner account.
- Pages projects returned: ai-creation-universe, nexus-esports, acu-website-test, global-connect, global-ai-super-hub-2 and other unrelated projects. ACU Pages project is linked to bs309796-prog/AI-CREATION-UNIVERSE; production branch main; build npm run build; output dist; Preview all branches.
- Canonical Production deployment: 78370b62-a0c6-4e43-9b00-e7f267c3a87b, main SHA c32960650dac9eae2e090fe61e84fbf76b81aa57, deploy stage success, created 2026-12-11.
- Latest deployment at audit time is Preview deployment c7df451a-68c4-421b-94dc-6b962266d797 for audit branch SHA 19ce7d5303ed02d1cbf1bbb9ba0e7560da3ea4d8; deploy stage success. Project-level Preview config currently reports DB binding ID 7748e174-b1ff-4d00-ae99-33155bd2dafb (acu-main-db), same ID as Production. Therefore treat generic/audit branch Preview as Production-D1-bound and NEVER run mutating API tests there.
- Historical exact Website Studio feature deployment 27166c16-36fb-421d-93d2-5afee9252b00 for branch website-studio-step1-editor-accessibility at SHA 95fc48f117dcd23eccbe19f7da0652ac23a1eadd is a different deployment and its deployment-level DB binding is isolated D1 d353b7b8-01b4-4cd4-a779-7a5eefdc2729 (acu-website-studio-preview-db). Its URL is https://27166c16.ai-creation-universe.pages.dev and alias https://website-studio-step1-editor.ai-creation-universe.pages.dev. The deployment-specific config overrides generic project Preview config; always inspect exact deployment ID before testing.
- Pages project custom domains list returned empty. Only the pages.dev domain is confirmed.
- Production deployment config exposes secret variable names ADMIN_PASSWORD and GEMINI_API_KEY as secret_text; API read does not reveal actual secret values, so presence/validity must not be inferred from the redacted/empty display.
- Preview config includes AI binding; exact feature deployment also includes AI binding. Generic Preview and Production D1 IDs match main DB at project config level.

## Live D1 inventory — read-only SELECT only
- Cloudflare D1 database list: acu-main-db (7748e174-b1ff-4d00-ae99-33155bd2dafb); acu-website-studio-preview-db (d353b7b8-01b4-4cd4-a779-7a5eefdc2729); acu-shared-hosting-preview-db (3508ed1e-2a55-4209-b2bb-e5d7516bb113); nexus-esports-db (4f49f12c-27b9-4ba5-9798-5b2c74046894).
- Queried sqlite_master on all four DBs. Production acu-main-db contains legacy Nexus tables (players, player_sessions, tournaments, tournament_registrations, teams, team_members, matches, match_results, notifications, admin_audit_logs), ACU contact/media tables (website_contact_messages, website_contact_owners, acu_media_usage) and test_check; no d1_migrations table. Do not mutate or delete legacy Nexus records.
- Nexus standalone D1 contains its own tournament/player tables, confirming a separate target database exists; main DB still retains historical Nexus tables. Continue to preserve both and do not infer data was deleted/moved.
- Website Studio Preview D1 has all 27 migration ledger entries 0001–0027 and corresponding tables including accounts, billing, projects, contact, media, publish, blog and Store/payment/refund tables.
- Shared Hosting Preview D1 has all 25 migration ledger entries 0001–0025 and matching core tables. It does not have 0026/0027. This is now different from prior note that only 25 had been applied; current live SQL query confirms exact names.
- No writes: all D1 query meta showed changed_db=false, rows_written=0.

## Cloudflare Access and R2
- Access app `ai-creation-universe - Cloudflare Pages` exists on `*.ai-creation-universe.pages.dev`; policy inventory embedded in app result shows Owner email allow policy and CI Service Auth policy. This confirms configuration presence, not every browser/client path's enforcement.
- R2 bucket listing returns HTTP 403 code 10042: account-level R2 must be enabled in Dashboard. No bucket list could be read; no activation or spend attempted. Shared Hosting R2/Worker deployment remains blocked under strict ₹0 rule.

## Current GitHub/CI revalidation
- Audit branch before Checkpoint 055 was 19ce7d5303ed02d1cbf1bbb9ba0e7560da3ea4d8; previous Checkpoints 002–054 (53 files) were listed and register re-fetched.
- Production main remains c32960650dac9eae2e090fe61e84fbf76b81aa57; main tree has 49 blobs.
- Current Step 1 branch `website-studio-step1-editor-accessibility` HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; PR #13 remains OPEN/DRAFT/UNMERGED and mergeable=false, base `website-studio-completion` at ea64302a4664d9fa7622058ba9af2b5696a6c72.
- Latest exact-head workflow run 49129124295 on 95fc48f is SUCCESS. Retrieved job log confirms 688/688 tests passed, 0 failed, 0 skipped; Vite build passed. Build reports initial static JS gzip 89.24 KiB within 250 KiB budget; Website Studio lazy chunk gzip 132.80 KiB within 350 KiB budget.
- Crucially, the same CI log shows Preview smoke test passed: app shell title AI Creation Universe, root present, API health HTTP 200, and isolated Preview D1 health live. This supersedes older checkpoint statements that the same feature Preview was blocked by Access HTTP 403. Exact deployment-level binding was separately verified above.
- PRs #6, #7, #13, #14, #15, #16 remain open draft/unmerged at inspection. #15/#16 are stacked; #16 base is website-store-financial-ledger. No merge performed.
- New branch inventory discovered: `security/ws-sec-001-session-owner-key-vault` HEAD caab9ec5e1e88e5a15c70788d43f882af07cf012 has 188 blobs; `website-studio-android-workspace` HEAD 326494de1c0c4ffc7631f6f946ff3dfcf3f49477 has 108 blobs; `full-platform-completion` HEAD 08dda993b46d1147d185c3980c2b9b95a9adaf65 has 60 blobs. These branches are additional audit targets; do not assume the Step 1 197-blob tree is the only active code branch. The `full-platform-completion` branch includes legacy Nexus source files and must be assessed for its branch purpose before use.

## SQL source review — migrations 0020 and 0021 (website-store-financial-ledger)
1. `migrations/0020_website_store_payment_events.sql`, blob 3c702c80091edba1259d91cc01f4a8622263c3b0: creates tenant/project-scoped payment attempts with order/project FKs, provider/method allowlist razorpay, positive amount, 3-character currency, bounded status enum, tenant-scoped unique gateway order/idempotency/payment IDs and project/status index. Creates webhook event table with tenant/project FK, nullable order FK, processing status enum, 64-character payload SHA-256 check, globally unique provider/provider_event_id and project/received index. Static structure appears coherent; application must verify actual currency format (uppercase ISO code), signature validation, raw-body hashing, payload privacy/retention, cross-tenant webhook event identity assumptions and transactionality.
2. `migrations/0021_website_store_webhook_tenant_idempotency.sql`, blob fc4b46ed76ba244acbe8e2444dccd79e4494e783: renames v1 webhook table, recreates it with UNIQUE(provider,project_id,provider_event_id), copies all rows, drops old table and recreates project index. This correctly changes event uniqueness to per-tenant scope; migration copy is not guarded with explicit collision remediation and relies on existing rows satisfying new constraint. Validate with migration execution in isolated DB and duplicate-event fixtures before production.
- Both migration names 0020 and 0021 are present in Website Studio Preview D1 ledger and Shared Hosting Preview D1 ledger. No schema mutation performed during this review.

## Audit status and next actions
- This checkpoint is a live resource/configuration reconciliation plus 2 more SQL migration reviews. It is NOT a full repository line-by-line audit.
- Next continue in two-file batches, prioritizing migrations 0022/0023, then security branch, current Step 1 branch, all API routes/helpers, active Builder, tests, workflows/config/docs and other relevant branches.
- Reconcile source migration chain and exact deployment bindings; investigate why generic Pages Preview config uses main D1 while the protected Step 1 deployment uses isolated D1. Keep generic Preview read-only.
- No source code, production, database, settings, secrets, Access, DNS, R2, PR, branch or deployment mutation. ₹0 spent.
- Full audit remains INCOMPLETE; continue from Checkpoint 055, not from scratch.