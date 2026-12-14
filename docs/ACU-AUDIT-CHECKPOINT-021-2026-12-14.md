# ACU Master Technical Audit — Checkpoint 021
Date: 2026-12-14
Audit branch: acu-master-audit-2026-12-14
Scope: continuation after Checkpoint 020; fresh GitHub and Cloudflare read-back, exact CI/Preview binding verification, read-only D1 schema queries, and reconciliation of the prior audit checkpoints.
Mode: read-only audit except for saving this audit note and continuity-register update on the dedicated audit branch. No Production code, D1 data, Pages settings, Access policy, secrets, DNS, paid services, PR merge, or production deployment changed.

## 1. Exact GitHub state rechecked
- Repository: bs309796-prog/AI-CREATION-UNIVERSE; public; default branch main.
- Main HEAD: c32960650dac9eae2e090fe61e84fbf76b81aa57.
- Website Studio feature branch HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd.
- Audit branch exists: acu-master-audit-2026-12-14; its latest observed head before this checkpoint was d489c051e43c507ba5c2f4c7ee27cdffbc589851.
- GitHub branch list returned 21 branches, including the dedicated audit branch.
- Active feature branch tree: 213 entries, 197 file blobs, 16 directories; recursive tree response was not truncated.
- Production main tree: 61 entries, 49 file blobs, 12 directories.
- PR #13 remains OPEN / DRAFT / UNMERGED, head website-studio-step1-editor-accessibility, base website-studio-completion; GitHub reports mergeable=false. No merge was attempted.
- Other open draft PRs: #14 (payment webhook concurrency), #15 (Store financial ledger/payment webhooks), #16 (partial refund ledger reconciliation), #6 (Owner Inbox management to main), #7 (ZIP mobile download hardening to main). They remain separate workstreams and need base/migration/dependency reconciliation before any merge.
- PR #17 Nexus separation is CLOSED/MERGED into main on 11 Dec 2026. Nexus runtime extraction is represented in the main commit; preserve the separate Nexus repository/database and do not infer data deletion.
- Exact-head GitHub Actions run #2624 / ID 49129124295 on feature SHA 95fc48f succeeded. Job test-and-build succeeded; run logs report 688 tests passed, 0 failed, 0 skipped; production asset build passed; protected Preview smoke passed. Earlier rapid-push runs were cancelled; they do not override the successful exact-head run.

## 2. Exact Cloudflare state rechecked
Pages project:
- Project: ai-creation-universe; ID f98e3670-75da-4e86-86cb-c7ff1908d501.
- Connected repo bs309796-prog/AI-CREATION-UNIVERSE; production branch main; build command npm run build; output dist.
- AI binding exists in both Preview and Production.
- Project-wide Preview configuration read-back currently lists DB binding 7748e174-b1ff-4d00-ae99-33155bd2dafb (Production acu-main-db). This default/project-level setting is unsafe for Preview writes unless a specific deployment overrides it.
- Production DB binding is 7748e174-b1ff-4d00-ae99-33155bd2dafb.
- Production secret names ADMIN_PASSWORD and GEMINI_API_KEY are present in Pages configuration metadata, but API returned empty secret values; this does not prove secrets are populated or usable. Do not expose or change secrets.
- Exact active Website Studio feature Preview deployment 27166c16-36fb-421d-93d2-5afee9252b00 was fetched directly. It is branch website-studio-step1-editor-accessibility at SHA 95fc48f; build and deploy succeeded; DB binding is dedicated Preview DB d353b7b8-01b4-4cd4-a779-7a5eefdc2729; PREVIEW_DB_ISOLATED=true; AI binding exists; alias https://website-studio-step1-editor.ai-creation-universe.pages.dev. This deployment-specific metadata supersedes any broad statement that this exact feature Preview uses Production D1.
- Latest Pages deployment in the account is instead an audit-branch Preview: fb69856e-796e-4bef-a053-89ded41a0130 at commit d489c051 on branch acu-master-audit-2026-12-14. The audit-branch Preview uses the project-level Production DB binding and has no recorded PREVIEW_DB_ISOLATED flag in its deployment metadata. Do NOT use audit-branch Preview for API/write/manual runtime tests. Docs-only audit commits can create further audit previews; keep them read-only.
- Production canonical deployment remains 78370b62-a0c6-4e43-9b00-e7f267c3a87b, branch main, commit c32960650dac9eae2e090fe61e84fbf76b81aa57 (11 Dec).
- Cloudflare Access app exists for *.ai-creation-universe.pages.dev, named “ai-creation-universe - Cloudflare Pages”, type self_hosted, session duration 24h. App presence alone does not establish all policies or manual branch access; inspect policy/rule details and actual access behavior separately.
- D1 database inventory: acu-main-db, acu-website-studio-preview-db, acu-shared-hosting-preview-db, nexus-esports-db. Do not trust list-level num_tables=0; direct read-only sqlite_master queries return schema objects.
- Direct read-only D1 query of dedicated Website Studio Preview DB d353b7b8 returned the Website Studio cloud projects, versions, contacts, publishing, media, blog, store, billing and quota schema; store stock triggers and payment/refund/webhook indexes are present. Query had rows_written=0 and changed_db=false.
- Direct read-only D1 query of Production acu-main-db returned legacy Nexus tables (players, sessions, tournaments, registrations, teams, matches/results, notifications, audit logs) plus older contact tables. This is consistent with a data-preservation boundary; no Production data was altered. Reconcile exact Nexus DB copy/preservation status against the Nexus baseline document before any deletion/migration.
- R2 bucket listing returned HTTP 403 / error 10042: account-level R2 activation required. No R2 bucket exists/was created by this audit. Strict ₹0 means do not activate.
- Workers list in the account showed bhagat-ai only; no deployed published-sites Worker was found in the listed scripts. Repository Worker source/config is not proof of deployment.
- KV list showed nexus-profile-media namespace. No other ACU media KV namespace was found in this read-back.

## 3. Website Studio status and key gaps (reconfirmed)
Owner-facing eight-stage order remains:
1. Editor & Visual Building — ACTIVE.
2. Media & Blog CMS.
3. Store & E-commerce.
4. Accounts & Cloud Projects.
5. Real AI Generation.
6. Publishing & Hosting.
7. Export & SEO.
8. Security & Development Readiness.
After the eight stages: integrated acceptance, bug fixing, accessibility, performance, security, export/publishing/recovery and release tests. Do not start Game Studio ahead of the owner's order.

Important: some Blog/Store/Cloud/AI/Publishing/SEO source code and migrations already exist in the active branch, even though owner-facing sequencing has not advanced. Do not rebuild those features; reconcile their source, test, migration and runtime evidence at the proper stage.

High-priority known findings:
- WS-SEC-001: owner credentials are not fully migrated to session-only storage. Helpers exist but active autosave, pagehide flush, cloud shortcut index and local version history still serialize credential-bearing project objects. Owner-only Blog/Store/Inbox/publish/restore flows need full credential-source tracing. No legacy credential deletion or migration was performed.
- Cloud-project save route has a previously recorded owner-account/wrong-key Inbox hash inconsistency requiring targeted regression/fix.
- Store source audit flagged archive_product CORS wrapper inconsistency; stock reservation/decrement behavior must be reconciled against migrations/triggers/concurrency tests; COD rate-limit ordering and customer PII retention/access controls need review.
- Account me GET performs an INSERT/UPSERT, which is a state mutation on a GET route; review HTTP/cache/retry semantics.
- Preview hostname suffix checks and missing-Origin behavior for public Store submissions need full regression review.
- Published-sites Worker source exists but live Worker/R2 hosting is not deployed/operational in the inspected account; R2 activation is blocked by ₹0.
- Gemini/Workers AI credentials and actual generation/media provider output have not been proven runtime-available. CI mocks and source adapters are not real-provider acceptance.
- Generated site login/registration uses the customer site's Supabase public key/client; RLS, auth redirect and live Supabase flow remain customer/backend acceptance requirements. Private API secrets must never be placed in browser-delivered website code.
- Payment checkout is not configured; do not treat Store source or webhook branches as a live payment gateway. PR #14–#16 and migration ownership/order require integration review.
- Active branch contains migrations 0001–0017; deployed Preview DB schema includes additional later Store/payment migration objects. Exact migration-history parity and PR #14–#16 integration/ordering remain to be reconciled before merging/applying migrations.
- Original raw 25-Nov ZERO TO FINAL roadmap is referenced by consolidated plans but has not yet been located as a standalone file in the repository/Library search. The consolidated roadmap says it supplements, not replaces, the original. Full requirement-by-requirement traceability remains open.

## 4. Historical audit checkpoints reviewed
Read and reconciled audit checkpoints 002–020 on the audit branch. Prior scopes include:
- 002–003: active/main branch scope distinction, branch/PR graph, initial code/security/Cloudflare findings.
- 004: all 76 test files inventoried/read at import/title level and all 17 active-branch migrations reviewed.
- 005–006: API/auth/origin/media/cloud project/publish/owner persistence and 5,902-line active editor review segments.
- 007–010: Store/payment branch reconciliation, Production-vs-feature source differences, Cloudflare and exact audit resume pointers.
- 011–012: autosave/history/URL/link/ZIP helpers and callsite trace; Owner Key persistence gap reconfirmed.
- 013–017: build/roadmap/middleware/Blog/Store/account/billing/contact-inbox/Worker/workflow/script review samples and source-level findings.
- 018: repository/Cloudflare/D1/Access/R2/branch and task register reconciliation; exact active Preview deployment isolation correction.
- 019: detailed Owner Key persistence integration gap.
- 020: initial route inventory of remaining API modules; full route-by-route review still pending.

## 5. Honest audit completion boundary
- Repository inventory is complete for the current active branch tree.
- The 76 test files and 17 feature-branch migration files have been inventoried/reviewed as recorded in earlier checkpoints, but full behavioral semantics, all route-to-test mappings and live integrations are not fully accepted.
- The 5,902-line active WebsiteStudio.jsx has been reviewed in substantial functional sections, not every line/callsite in every module.
- Some API/Worker/script/workflow/config/docs areas have source-level review, but a full line-by-line review of all 197 file blobs is NOT COMPLETE.
- All 21 branches were listed; all historical commits/diffs across every branch have not been fully reconciled.
- Production and Preview schema/config have read-only evidence; no migration write, publish, Store transaction, provider generation, credential migration, or real browser write acceptance was run.
- No reliable overall Website Studio or ACU completion percentage can be claimed yet.

## 6. Exact next audit tasks
1. Continue full line-by-line audit of remaining active branch source modules and every API route, tracing callers, auth, tenant SQL, CORS/origin, rate/quota, concurrency, errors, and matching tests.
2. Complete workflow/script/Worker/config/docs review and branch/PR diff/migration ordering review, especially PR #13 vs #14–#16.
3. Complete WS-SEC-001 design + persistence-writer integration + session credential flow + recovery/migration tests; preserve legacy data until recovery is proven.
4. Reconcile D1 migration ledger across Production, Website Studio Preview, shared-hosting Preview and Nexus DB; no writes until reviewed and owner-authorized.
5. Inspect Access policies and feature Preview behavior; keep audit-branch Preview read-only because its binding is Production D1.
6. Verify provider configuration/actual no-cost runtime availability without triggering billable usage.
7. Recover the raw 25-Nov roadmap from owner-provided original file/history and build immutable requirement-to-source-test-runtime traceability.
8. Reconcile Nexus data copy/preservation and standalone repo/Pages/D1/KV independently; do not mutate or delete existing data.
9. Finish real Android/desktop/browser/screen-reader acceptance, exported ZIP/folder round-trip, Blog/Store/Inbox and publish/update flows only on a deployment whose D1 isolation is proven.
10. Only after the above, publish a definitive per-task completed/incomplete/blocked list and calculate completion from a deduplicated, evidenced denominator.

## 7. Safety record
This checkpoint used GitHub GET/fetch, Cloudflare GET and D1 SELECT only. The only GitHub writes are this audit checkpoint and the append-only continuity-register update on the dedicated audit branch. No source code, Production main, Production D1 rows/schema, Preview D1 rows/schema, Cloudflare project settings, secrets, Access policies, DNS, paid resources, PR state or production deployment were changed.
