# ACU Master Technical Audit — Checkpoint 028
**Date:** 14 December 2026  
**Audit branch:** `acu-master-audit-2026-12-14`  
**Previous audit checkpoint:** 027  
**Scope:** Fresh read-only reconciliation of roadmap documents, Website Studio task register, GitHub branch/test inventory, Cloudflare Pages/Access/D1/Worker/R2 inventory, and migration parity.

## 1. Audit boundary and safety
This is a continuation checkpoint, not a declaration that the complete audit is finished. All Cloudflare calls in this checkpoint were GET or SELECT-only D1 queries. No application code, tests, migrations, D1 rows/schema, secrets, Cloudflare configuration, Access policy, DNS, PR state, deployment, billing or paid resource was changed. All D1 queries returned `changed_db=false` and `rows_written=0`. Strict ₹0 remains in force.

## 2. Roadmap and project-history documents recovered
Read from GitHub:
- Main-branch `docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md`: Product Plan v2.0, updated 30-Nov-2026, 23,005 characters. It explicitly says it supplements, and does not cancel or shrink, the owner-approved original 25-Nov “ZERO TO FINAL MASTER DEVELOPMENT ROADMAP”.
- Active Website Studio branch `docs/AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md`: v1.1, updated 2-Dec-2026, 56,458 characters. It records the owner's required sequence: finish all Website Studio development; then full acceptance/testing and bug fixing; then the separate Nexus tournament project and its monetization; only later Game Studio and subsequent roadmap phases.
- Active branch `docs/AI-CREATION-UNIVERSE-PROJECT-HISTORY-INVENTORY.md`: 28,234 characters. It distinguishes source presence from runtime acceptance and records the platform modules, active Website Studio architecture and historical Nexus context.
- Active branch `docs/WEBSITE-STUDIO-COMPLETION-PLAN.md`: 184,218 characters.
- Active branch `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md`: 418,683 characters.
- Active branch `docs/WEBSITE-STUDIO-FINAL-SIX-STEP-TRACKER.md` and `docs/WEBSITE-STUDIO-API-INTEGRATIONS.md` also read.

**Historical-source gap:** the original 25-Nov roadmap was not located as a separate standalone file in the inspected current docs tree. The unified roadmap states that it consolidates that original document, but requirement-by-requirement reconciliation against the owner's exact original source remains open. Do not mark scope reconciliation complete yet.

## 3. Active feature-branch inventory and Website Studio task register
Exact active branch SHA inspected: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`.
Recursive Git tree: 213 entries, 197 file blobs, not truncated. Within those blobs: 76 test files, 24 Pages API route files, 45 `src/` files and 17 migration-related paths.

The granular Website Studio task register currently contains 134 rows with these statuses:
- 19 IN PROGRESS
- 66 IMPLEMENTED — UNVERIFIED
- 2 IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING
- 11 IMPLEMENTED — CI VALIDATED
- 1 IMPLEMENTED — CI VERIFIED
- 33 PENDING
- 2 BLOCKED

No row in the parsed 134-row table currently has status DONE. These categories are not a reliable single “percentage complete”: many tasks have source/CI evidence but still lack real runtime, browser/device, security or owner acceptance. Therefore no overall Website Studio completion percentage is asserted from this register.

Exact-head GitHub Actions run #2624 / ID `49129124295` is recorded as successful on this feature SHA: 688/688 tests passed, zero failed and zero skipped; Vite build and protected Preview smoke passed. Automated CI success is not the same as full user acceptance.

Current open draft PRs, all still unmerged:
- #6 Owner Inbox management → main
- #7 mobile ZIP download hardening → main
- #13 Step 1 editor accessibility follow-up → website-studio-completion
- #14 payment webhook race validation → website-studio-completion
- #15 Store financial ledger/payment webhooks → website-studio-completion
- #16 refund write-ack hardening → website-store-financial-ledger

The PRs are separate workstreams and must not be treated as one integrated release. The Website Studio task register and all PR base/dependency/migration relationships still require reconciliation.

## 4. Fresh Cloudflare inventory — 14-Dec-2026
### Pages projects
The account API currently lists 7 Pages projects. Relevant projects:
- `ai-creation-universe`: connected to `bs309796-prog/AI-CREATION-UNIVERSE`, production branch `main`, build `npm run build`, output `dist`.
- `nexus-esports`: separate repository `bs309796-prog/nexus-esports`, separate Pages project and D1/KV bindings.
- `acu-website-test`: older standalone test Pages project with an ad-hoc deployment and no Functions.
- Other unrelated Pages projects in the account are not ACU modules.

ACU production deployment remains successful on main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57`, deployed 11-Dec-2026. Latest Pages deployment is a successful Preview for audit branch SHA `bfc4d398c6004a4c1f0c2f1e074b50b7cd78fef6`, not Production.

### Critical Preview database isolation
The current ACU Pages project-wide Preview configuration still binds `DB` to Production `acu-main-db` (D1 ID `7748e174-b1ff-4d00-ae99-33155bd2dafb`). Production uses the same DB binding. The 14-Dec audit-branch Preview deployment record also carries the Production D1 binding. Never run mutating/API acceptance tests on that audit Preview.

The protected Website Studio Step 1 feature Preview has previously been independently verified against dedicated Preview D1 `acu-website-studio-preview-db` (ID `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`). Keep this distinct from project-wide Preview. Reconfirm exact deployment binding before any write-capable manual acceptance.

### Cloudflare D1 database inventory and schema evidence
Four D1 databases currently exist:
1. `acu-main-db` — `7748e174-b1ff-4d00-ae99-33155bd2dafb`
2. `acu-website-studio-preview-db` — `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`
3. `acu-shared-hosting-preview-db` — `3508ed1e-2a55-4209-b2bb-e5d7516bb113`
4. `nexus-esports-db` — `4f49f12c-27b9-4ba5-9798-5b2c74046894`

Fresh SELECT from `sqlite_master`:
- Production `acu-main-db` has 15 application tables. It contains legacy Nexus tables (players, sessions, tournaments, registrations, teams, matches/results, notifications, audit logs) plus ACU media usage and website contact/inbox tables. It does not currently contain the Website Studio cloud-project, blog CMS, store, platform-account, billing, or shared-release tables visible in Preview DBs.
- Website Studio Preview D1 has the Website Studio schema, including cloud projects, contact/inbox, generation limits, media assets, blog, store, billing, published origins, shared releases/domains and related tables.
- Shared-hosting Preview D1 has a closely related Website Studio schema.
- Nexus D1 has the separate tournament application schema (players/sessions, tournaments/registrations, teams/members, matches/results, notifications and admin audit logs).

### Migration parity issue — fresh direct SELECT evidence
- Website Studio Preview D1 `d1_migrations` contains migrations 0001 through 0027.
- Shared-hosting Preview D1 `d1_migrations` contains migrations 0001 through 0025 only. Migrations 0026 (`website_store_webhook_processing_lease`) and 0027 (`website_store_webhook_claim_token`) are absent from this database.
- Nexus D1 has no `d1_migrations` table.
- Production ACU D1 has no `d1_migrations` table and does not have the Website Studio Preview schema.

This is a verified schema/migration parity gap, not a request to apply migrations. No migration is to be run until the target DB, branch and approval are explicit.

### Nexus Pages production-setting discrepancy
The current Cloudflare Pages API response for `nexus-esports` shows:
- separate repo `bs309796-prog/nexus-esports`;
- separate D1 `nexus-esports-db` and KV namespace `PROFILE_MEDIA`;
- production branch `main`;
- `production_deployments_enabled: true`;
- latest Production deployment successful on 11-Dec-2026, commit `d6277845d13e0096fccd343a121864c541158ad8`.

This conflicts with the PR #17 description, which says Nexus production deployments remain disabled. Treat the live Cloudflare setting as current observed configuration and resolve the documentation/configuration mismatch before any Nexus release decision. Do not toggle the setting without approval.

### Workers, Access and R2
- Account Worker script inventory returns only `bhagat-ai`; no separately deployed ACU published-sites/shared-hosting Worker is present in this inventory. Source code or Cron cleanup functions do not prove a deployed Worker or operational retention.
- Cloudflare Access application `ai-creation-universe - Cloudflare Pages` exists for `*.ai-creation-universe.pages.dev`, session duration 24h. Current policies include an owner-email allow policy and a CI service-token `non_identity` policy. Actual browser challenge/owner acceptance still needs verification.
- R2 bucket listing returns HTTP 403 / error 10042: “Please enable R2 through the Cloudflare Dashboard.” Under strict ₹0, do not activate R2 or add billing details.
- ACU project-wide Preview config currently has `preview_branch_includes: ["*"]`; preview deployment scope/build churn and Access coverage remain to be reviewed.
- Production Pages configuration lists secret names `ADMIN_PASSWORD` and `GEMINI_API_KEY`; returned values are redacted/blank. This is not evidence that either secret is absent or invalid.

## 5. Confirmed limitations and audit queue
- The 25-Nov standalone source roadmap is not independently recovered yet.
- 134 granular Website Studio rows have not been converted into an independently verified acceptance denominator; no final completion percentage is safe to publish.
- Not every source blob, API route, UI action, test, migration diff, commit, PR patch/comment, branch dependency or Cloudflare history record has been reviewed line-by-line.
- The current production DB schema differs materially from the Website Studio Preview schema; release/migration plan must be reconciled before production.
- Shared-hosting Preview migration ledger is two migrations behind Website Studio Preview.
- The Nexus production-enabled setting conflicts with the PR #17 preservation statement.
- No manual end-to-end acceptance has been completed for every Website Studio workflow (real Gemini generation, account/cloud project save/load/restore, Owner Inbox, Blog, Store checkout/refund, media, ZIP/folder import/export, publish/update/rollback, custom domain, accessibility, mobile/desktop).
- Continue the existing high-priority source findings from Checkpoint 027: Owner Key/Owner Inbox hash desynchronization; write-on-read account profile GET; media request-path DDL and caller-controlled IP fallback/quota ordering; public-origin no-Origin behavior; Store payment/PII/retention audit; ZIP import limits; Pages project deletion vs live site lifecycle; non-deployed scheduled cleanup Worker.

## 6. Exact next audit actions
1. Recover the exact original 25-Nov roadmap from the owner's authoritative source and build a requirement → implementation → test → isolated Preview → owner acceptance matrix.
2. Inspect every remaining active source blob, especially the complete active `src/WebsiteStudio.jsx` persistence/session-vault and owner-key flows, all 24 API routes and all helpers.
3. Read and map all 76 test files to each requirement and route; identify untested paths rather than assuming CI coverage is complete.
4. Reconcile all branch heads, full PR diffs/comments, base-branch topology and migration ordering without merging.
5. Compare all four D1 schemas, migration ledgers, row counts and ownership constraints using SELECT-only queries.
6. Review Access policies and Pages Preview deployment binding per deployment; only use the isolated feature Preview for approved safe manual testing.
7. Review Nexus standalone repo/Pages deployment and resolve the production-enabled discrepancy.
8. Complete manual mobile/desktop/accessibility and real provider/integration acceptance after the safe isolated environment is proven.

**Checkpoint conclusion:** Fresh audit evidence has been saved. The complete GitHub + Cloudflare + Website Studio audit remains **NOT COMPLETE**. No overall Website Studio percentage is asserted. Strict ₹0 and Production safety remain intact.
