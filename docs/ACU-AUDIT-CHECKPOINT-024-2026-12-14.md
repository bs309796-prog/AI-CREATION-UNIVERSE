# ACU Audit Checkpoint 024 — 2026-12-14
## Extended branch-topology, credential-flow, D1-parity, media and payment audit

### Scope and limitation
Read-only continuation of the ACU/Website Studio audit. Re-read current feature source and relevant divergent branches; inspected active editor credential callsites, persistence writers, API routes, migrations, tests, CI histories, roadmap/traceability documents, Cloudflare Pages project environment configuration, deployments, Access policies and D1 schema/migration state. This checkpoint adds findings; it does not claim the full 197-blob repository has been read line-by-line.

### GitHub baseline and workstream divergence
- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`.
- `main`: `c32960650dac9eae2e090fe61e84fbf76b81aa57`.
- Active Website Studio branch `website-studio-step1-editor-accessibility`: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`; 197 blobs, 24 API files, 17 migrations, 76 test files.
- Exact-head Actions run #2624 / ID `49129124295`: 688/688 tests, 0 failed/skipped; Vite build and protected Preview smoke succeeded.
- PR #13 remains OPEN/DRAFT/UNMERGED, mergeable=false, with 138 changed files. Its base branch `website-studio-completion` is materially divergent from the active feature branch (compare reported 472 commits ahead / 1,633 behind when comparing completion to active). Do not merge or rebase blindly.
- The completion branch currently has 182 blobs, 52 test files and migrations 0001–0025; its tree still contains Nexus admin/player/tournament API routes. PR #13 integration must explicitly preserve the PR #17 Nexus separation already merged to main on 11 Dec.
- Payment workstream `website-store-financial-ledger` has 186 blobs, 53 test files and migrations 0001–0027. Its follow-up `website-store-refund-write-ack-hardening` has 190 blobs, 55 test files and migrations 0001–0027. It contains Website Media Library API, Razorpay/payment/refund/webhook code, but remains a separate unmerged branch family and still includes older Nexus routes.
- Security workstream `security/ws-sec-001-session-owner-key-vault` has 188 blobs, 72 test files and migrations 0001–0017. It contains a more complete session-only Owner Key vault, persistence sanitization and public-export scanner, but it is not integrated into the active feature branch. Latest observed run #2565 was cancelled at commit `caab9ec`; an earlier commit had a successful run, so exact current-head validation is not established.
- Payment hardening branch latest observed validation run #1420 failed at commit `082e8e4`; Build Check #1212 passed on that SHA. Do not call the payment branch runtime-accepted.
- PR #14 is documentation-only in its changed-file list; PR #15 contains payment/migration work; PR #16 is the follow-up webhook/refund hardening workstream. Their base/dependency order and migration ownership must be reconciled before any merge.
- The four workstreams are not a single integrated codebase. Active Step1, completion/media/payment, refund hardening, and session-vault security changes need a deliberate integration plan.

### WS-SEC-001 — stronger confirmation of active-branch gap
- On active Step1, `src/WebsiteStudio.jsx` imports owner credential/session helpers, but the current `website-autosave.js` persistence writers still serialize the full project. The local current-project snapshot, pagehide flush, cloud-project index, saved-project map and local version-history snapshots can retain `ownerKey`.
- The helper `owner-credential-persistence.js` exists on this branch but is not wired into the active `WebsiteStudio.jsx` persistence writers.
- Several Blog, Store, Owner Inbox, media, shared-release and publishing requests still read `website.ownerKey` directly; they do not consistently resolve the session vault key. Therefore the session-only credential flow is not end-to-end accepted.
- The security branch has a stronger alternative: `session-owner-key-vault.js` keeps keys in module memory; `website-autosave.js` strips Owner Keys from current-project and version snapshots and supports explicit legacy-index migration; `WebsiteStudio.jsx` uses `getWebsiteOwnerKey` for Blog, Store, Inbox, publish and cloud actions; `public-export-security.js` scans actual ZIP text entries. This is candidate work, not integrated/accepted.
- The payment/refund branch's `website-project-storage.js` helper does not strip Owner Keys; its `WebsiteStudio.jsx` still writes raw project and cloud index values to localStorage. Do not assume payment branch resolves WS-SEC-001.
- Preserve all legacy local/cloud data until a tested recovery path and explicit migration acceptance exist.

### Cloudflare Pages / environment configuration (read-only)
- Pages project `ai-creation-universe`, ID `f98e3670-75da-4e86-86cb-c7ff1908d501`, production branch `main`, build `npm run build`, output `dist`.
- Latest Pages deployment at this read was audit-branch Preview `76a3e99c-e4c8-4193-a1d9-012e3c6e5dd2`, branch `acu-master-audit-2026-12-14`, commit `1614f3b3e7c7f569af730984db33637f504d482b`; it is not the feature Preview.
- Exact feature Preview deployment `27166c16-36fb-421d-93d2-5afee9252b00`, alias `https://website-studio-step1-editor.ai-creation-universe.pages.dev`, remains the known isolated feature deployment with D1 `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` and `PREVIEW_DB_ISOLATED=true` from its deployment-specific evidence.
- Project-wide Preview default still binds Production D1 `7748e174-b1ff-4d00-ae99-33155bd2dafb`. Audit-branch Preview is also bound to Production D1 and lacks the isolation flag; do not use it for API/write tests. Verify every other branch Preview individually before use.
- Pages project configuration currently lists Production secret names `ADMIN_PASSWORD` and `GEMINI_API_KEY`; Cloudflare redacts secret values, so the returned blank value does NOT prove a secret is empty or invalid. Preview environment config has no listed env vars. No `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID`, `SHARED_HOSTING_ENABLED`, `SHARED_CUSTOM_DOMAINS_ENABLED`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, or `PAYMENT_ENCRYPTION_KEY` appeared in the Pages project environment config at this read. Treat dependent flows as unconfigured/unverified until an approved safe runtime check confirms otherwise.
- AI binding `AI` is present. Feature Preview has no listed Gemini secret in Preview config, so real Gemini generation/media calls are not currently proven available there. Production Gemini secret name exists but value/validity is redacted and not verified.
- Cloudflare Access app is configured for `*.ai-creation-universe.pages.dev` with 24h session. Policies inspected: owner email allow and CI service-token non-identity policy. Exact feature Preview smoke in CI passed; manual browser challenge and all-host coverage remain unverified.
- R2 listing still returns HTTP 403/error 10042 (activation required); strict ₹0 prohibits activation. Worker inventory showed only `bhagat-ai`, no deployed published-sites/shared-hosting Worker. Shared hosting remains non-operational in the inspected account.

### D1 schema and migration parity
- Active feature branch carries migrations 0001–0017.
- Completion/payment branch carries migrations 0001–0025; refund-hardening branch carries 0001–0027.
- Website Studio Preview D1 `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` has 27 applied D1 migrations.
- Shared-hosting Preview D1 `3508ed1e-2a55-4209-b2bb-e5d7516bb113` has 25 applied D1 migrations.
- Production `acu-main-db` has no `d1_migrations` table and does not contain the queried Website Studio cloud-project, platform-user, subscription/credit or Store-payment tables. It still contains legacy Nexus tables and contact data. The Production database therefore does not match the full Website Studio Preview schema; the feature is not deployed/operational in Production.
- The `acu_media_usage` table exists/gets created by request-path DDL in `media.js` but is absent from the 17-migration inventory. Move to controlled migration or justify explicitly.
- Do not apply or roll back migrations until exact PR lineage, checksums/order, backups and owner approval are documented.

### Additional active-branch source findings
- `functions/api/media.js` checks Content-Length but then calls `request.json()` without a bounded streaming reader. If Content-Length is absent or dishonest, a large request can be buffered before prompt-length validation. `generate.js` already has a bounded streaming JSON reader; media should use equivalent protection.
- `media.js` creates `acu_media_usage` via `CREATE TABLE IF NOT EXISTS` during requests; it falls back to caller-controlled `X-Forwarded-For` if trusted `CF-Connecting-IP` is absent; IP hashes use no secret salt. Review quota integrity/privacy and migrate DDL.
- Media video interaction polling accepts a bearer-like interaction ID without user/session ownership or an explicit polling rate limit. Treat the ID as a sensitive capability, add ownership or short-lived scoped capability controls and avoid logs/referrer exposure.
- Media quota is consumed before confirming the requested provider/model is configured/eligible; failed provider setup may consume daily allowance.
- Gemini text generation default `gemini-3.5-flash-lite` is consistent with current Google guidance. Media TTS model `gemini-3.8-flash-lite-tts` is documented by Google staff as Free-tier available; video model `gemini-omni-1.2-flash` is described by Google staff as Paid Tier 1. Under strict ₹0, video generation is externally blocked unless a genuinely free supported alternative exists. Do not call or enable paid-tier video.
- Active Step1 branch does not include `functions/api/website-media.js` or migrations 0018–0027. Those persistent Media Library and Store payment/webhook implementations live in divergent branches, not in the active feature branch/PR #13 head.
- In the payment/refund branch, `functions/api/website-store.js` calls `send()` before its `const send = ...` declaration on rejected-origin paths in both GET and POST handlers (temporal-dead-zone ReferenceError instead of the intended 403). The inspected Store tests cover verified-origin responses but do not visibly cover this rejected-origin path. Fix and add tests before integration.
- The payment/refund branch still has `archive_product` return plain `reply()` rather than the CORS-wrapped `send()` helper.
- Payment branch online checkout inserts the order with hard-coded `payment_method='cash_on_delivery'` even when request `paymentMethod='razorpay'`; response mapping may mask it, but stored ledger data is wrong. Correct and test before accepting payment integration.
- The active branch Store API also retains the archive-product CORS inconsistency. Stock triggers and order concurrency need live isolated-Preview acceptance.
- Generated login/register forms require customer Supabase URL/public key and RLS/auth redirect configuration; no such Pages variables were listed. Source presence is not live auth acceptance.
- Pages custom-domain API and shared-hosting custom-domain flow depend on Cloudflare token/zone/flags not listed in Pages environment config. R2/Worker blockers remain.

### Roadmap and register state
- `AI-CREATION-UNIVERSE-MASTER-PLAN.md` (30-Nov Master Product Plan) and `AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md` (3-Dec) exist and preserve extensive Website Studio requirements.
- The original owner-authoritative 25-Nov “ZERO TO FINAL MASTER DEVELOPMENT ROADMAP” is still not located as a standalone repo file in this branch; recover original source to complete immutable requirement traceability.
- `WEBSITE-STUDIO-DEVELOPMENT-CONTROL-LEDGER.md`, `WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md` and `WEBSITE-STUDIO-IMPLEMENTATION-TRACEABILITY.md` exist. A separate `WEBSITE-STUDIO-DEVELOPMENT-DIARY.md` was not found at the checked path.
- Historical baseline (24-Nov) recorded the early Studio as Gemini prompt generation, editable website name/heading/description/button/colors, live preview and HTML export. This baseline must remain in the zero-to-current history; later implementation cannot erase the early state.
- Website Studio completion definition explicitly separates source scope from final acceptance. Full multi-file import/ZIP, Blog scheduling, Store/payment scope, provider runtime, Pages publishing/custom domains, Owner Inbox, shared hosting, Android/desktop ZIP, accessibility and security require requirement-to-source/test/runtime evidence.

### Safety
Only GitHub GET/fetch operations, Cloudflare GET operations and D1 SELECT queries were used for this pass. No source code, tests, migrations, DB rows/schema, Cloudflare settings, secrets, Access policies, DNS, PR states, deployments or paid resources were changed. Earlier audit branch writes are documentation-only checkpoints/register updates. Strict ₹0 preserved.

### Remaining work before any “full audit complete” statement
1. Review every remaining source/test/config/doc blob on the active feature branch line-by-line; map each of 24 API routes and actions to tests and runtime evidence.
2. Review all relevant divergent branch diffs/commits, including PR #13 base topology, PR #15/#16 media/payment code, security branch Owner Key migration and Nexus removal.
3. Review every test file and all 27 migrations against each D1 migration ledger and schema.
4. Complete full WebsiteStudio.jsx and UI component review; reconcile requirements against the original 25-Nov roadmap.
5. Inspect all Cloudflare Access/service-token behavior, Pages deployment configs, bindings, variables/secrets metadata, Worker/KV/R2/DNS resources and exact branch runtime isolation.
6. Verify Gemini/Workers AI providers only with confirmed no-cost access and no billable calls; disable/mark paid-only video unavailable under ₹0.
7. Perform browser/device/screen-reader/ZIP round-trip, Blog/Store/Inbox/publish/custom-domain/AI runtime acceptance only on verified isolated Preview.
8. Produce final completed/partial/not-started/blocked matrix and evidence-backed completion denominator. Until then audit status remains NOT COMPLETE.
