# ACU Audit Checkpoint 007 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Branch/PR graph refresh, Store payment branch and migrations, production D1 and Pages environment readiness. Read-only; no changes to product infrastructure.

## 1. GitHub branch and PR refresh
- Repository currently returns **22 branches** (prior checkpoint count of 21 was stale).
- Open Draft PRs:
  - #6 Owner Inbox management: 10 commits, 6 files, base main, mergeable=false.
  - #7 ZIP mobile download hardening: 4 commits, 3 files, base main, mergeable=false.
  - #13 Website Studio Step 1 accessibility/security follow-up: 1,633 commits, 138 files, +19,124/-5,885; base website-studio-completion; mergeable=false; exact current head `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`.
  - #14 payment webhook concurrency: 1 documentation file only, 1 commit, base website-studio-completion, mergeable=true. It is a design note, not the code implementation.
  - #15 Store financial ledger/webhooks: 230 commits, 21 files, +2,074/-117, base website-studio-completion, mergeable=true.
  - #16 partial refund ledger write acknowledgement: 226 commits, 33 files, +1,801/-470, base website-store-financial-ledger, mergeable=true.
- PR #17 Nexus separation is MERGED into main on 11 Dec 2026. Nexus runtime is recorded as a separate private repo; the current GitHub connection previously returned 404 for that private repository. Do not treat Nexus as an ACU Website Studio runtime.
- PR #14 exact-head Actions Run #1149: 333/333 tests pass, build pass, Preview smoke skipped. PR #15 exact-head Actions Run #1339: 366/366 tests pass, build pass, Preview smoke skipped. These are older branch-head CI records from 3–4 Dec, not manual/runtime acceptance. PR #16 exact head has no pull_request workflow run returned. PR #13 exact head's latest run #2624 is 688/688 tests pass, build pass and protected CI smoke pass as Checkpoint 003 states.
- Do not merge based solely on GitHub mergeable=true. PR #15/#16 payment changes and migration dependencies require review and owner approval. PR #6/#7 are older branches and must be checked for changes already included in the active branch before any merge.

## 2. Store/payment implementation branch review
- Active PR #13 branch Store API `functions/api/website-store.js` is 110 lines and currently enables Cash on Delivery only; online payments return an explicit error.
- The Store financial-ledger branch API is 355 lines and includes Razorpay payment setup/verification, payment attempts, full/partial refunds, ledger and webhook integration.
- Reviewed the financial webhook path on the Store refund branch: raw-body signature verification, tenant-scoped event ID, payload hash, 5-minute processing lease, per-event claim token, compare-and-set financial writes, duplicate delivery handling, amount/currency/order matching, and partial/full refund reconciliation are present in source.
- Migrations 0018–0027 were fetched and reviewed on the Store branch:
  - 0018 media library assets;
  - 0019 encrypted per-tenant payment credential storage;
  - 0020 payment attempts and webhook event tables;
  - 0021 tenant-scoped webhook idempotency;
  - 0022 payment retry attempts;
  - 0023 legacy full-refund tracking;
  - 0024 multi-refund ledger;
  - 0025 one active refund per attempt;
  - 0026 webhook processing lease;
  - 0027 webhook claim token.
- The Preview D1 has all 27 migrations applied. Production D1 does not have these tables/migrations.
- The PR #15 and #16 source is not merged. Their older exact-head test/build passes do not verify latest PR #16 head, Cloudflare Preview, real Razorpay credentials, signed live webhooks, settlement, refunds or real-money behavior. No payment credentials or real payment transaction was tested. Paid checkout must remain disabled under the user's ₹0 rule.

## 3. Production D1 — confirmed production feature gap
- Read-only Production D1 schema inventory: `acu-main-db` has Nexus tournament/player/team tables, ACU media usage/admin logs, `website_contact_messages`, `website_contact_owners`, and an empty `test_check` table. It does NOT have `website_cloud_projects`, `website_cloud_project_versions`, Blog CMS, Store, billing, shared-hosting or media-library tables, and has no `d1_migrations` table.
- `test_check` is `CREATE TABLE test_check (id INTEGER PRIMARY KEY AUTOINCREMENT, test_name TEXT)` with **0 rows**. Do not delete it without owner approval and a dependency/history check.
- Because the Production Pages `DB` binding points to this database, the active Website Studio cloud save/load, Blog, Store, billing and shared-hosting APIs cannot be considered production-ready from schema evidence. Their required migrations exist in Preview, not Production.
- This is not a request to apply migrations now. Production D1 must remain unchanged until a formal, reviewed production migration plan, backup/recovery and explicit approval exist.

## 4. Cloudflare Pages environment readiness
Fresh Pages project API read-back (see Checkpoint 006) shows Production env secret names `ADMIN_PASSWORD` and `GEMINI_API_KEY`; values remain redacted and unverified.
- The same project response does not list `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `PAYMENT_ENCRYPTION_KEY`, `PAYMENT_ACTIVATION_ALLOWED`, `PAYMENT_LIVE_ENABLED`, `PAYMENT_TEST_ENABLED`, `SHARED_HOSTING_ENABLED`, `SHARED_HOSTING_DOMAIN`, `SHARED_CUSTOM_DOMAINS_ENABLED`, `CLOUDFLARE_ZONE_ID`, or `SHARED_HOSTING_CNAME_TARGET` in the returned Production environment config.
- Code contracts confirm:
  - `/api/publish-website` requires `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and D1.
  - Supabase account sign-in requires `SUPABASE_URL` and `SUPABASE_ANON_KEY`; server JWT verification requires the Supabase URL/JWKS and optionally legacy JWT secret.
  - Shared domain needs Cloudflare zone/token/CNAME target and explicit enable flags.
  - Online payments require encryption key plus separate platform activation gates and merchant credentials.
  - Shared hosting requires explicit enable flag, base domain, D1 and R2 `SITE_ASSETS` binding; account R2 currently returns 403 and the provisioner is disabled under ₹0.
- The absence of these names in current Pages project environment read-back means those capabilities cannot be called configured from this evidence. Secret values were never read or exposed.
- Workers AI binding `AI` is present in Production and Preview. Gemini secret name exists in Production, but secret contents/provider success are not independently verified. Preview env_vars read-back is empty.

## 5. Additional source / production facts
- Current Production main commit is `c32960650dac9eae2e090fe61e84fbf76b81aa57`; Website Studio active development head is a separate unmerged branch. Do not conflate Preview feature source with Production code.
- Dashboard's UI and module cards overstate readiness if read as working products: Account UI explicitly displays setup required when Supabase is absent; paid plans say checkout not configured; App/Game workspaces say full builder/export still in development; AI Assistant's actual execution is not connected. AI Studio provider cards are not evidence of a multi-provider runtime.
- AI generation currently has Gemini adapter implementation; other providers are not implemented in `functions/api/generate.js`. Media image uses Workers AI; video/voice use Gemini credentials and quotas.
- CSS source includes focus-visible and reduced-motion styles and mobile breakpoints; CSS inspection is not physical-device accessibility acceptance.

## 6. Current verified evidence and open gates
- PR #13 exact-head CI: 688/688 pass and build pass; protected CI smoke pass.
- PR #15 historical exact-head CI: 366/366 pass/build pass; Preview smoke skipped.
- PR #16 latest exact-head CI: no run found in current query.
- Production D1 required Website Studio tables/migrations: absent.
- Preview D1 tables and migrations: present (27 applied).
- Pages Preview DB binding identity: still reports Production D1; effective runtime flag/actual isolation remains unverified.
- No production migration, payment, publishing, custom-domain, R2, Access, DNS, deployment, PR merge or code change was made.

## 7. Next exact tasks
1. Complete all remaining source/API/worker/script/test and branch/PR file review; PR #16 exact-head CI evidence and latest Store branch diff are pending.
2. Reconcile the active branch and Store branch migration/API dependency chain; PR #14 doc-only concurrency design must be mapped to actual source changes in #15/#16.
3. Maintain Production D1 unchanged; prepare a future migration plan only after full source and schema audit, owner approval and verified recovery.
4. Resolve Preview binding identity and fail-closed behavior before any Preview write/manual acceptance.
5. Complete Owner Key migration and cloud-save hash bug fix/test; no key deletion or migration until recovery is proven.
6. Verify actual configuration status for AI generation and media through safe read-only/provider status checks; do not incur paid usage.
7. Finish the complete roadmap traceability and all remaining source review before reporting any overall completion percentage.

**Checkpoint 007 is a verified partial audit. Full system audit is NOT COMPLETE.**
