# ACU Audit Checkpoint 003 — 2026-12-14
**Audit branch:** acu-master-audit-2026-12-14  
**Scope:** Deeper code, ledger, CI, branch, D1 and Cloudflare read-only audit.  
**No Production code, D1 rows, settings, DNS, secrets, Access policies or paid resources were changed.**

## 1. Exact active development head and CI
- PR #13 current head remains `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`, branch `website-studio-step1-editor-accessibility`.
- PR #13 is OPEN / DRAFT / UNMERGED, base `website-studio-completion`, GitHub says mergeable=false. PR metadata: 1,633 commits, 138 changed files, +19,124/-5,885.
- Exact-head Actions run #2624 / ID 49129124295 / job 151127816962 completed SUCCESS.
- Full job log independently inspected: Node regression suite **688/688 passed, 0 failed, 0 skipped**; Vite production build PASS; 1,665 modules transformed; performance budget output says initial static JS 89.24 KiB gzip (target 250 KiB) and Website Studio lazy chunk 129.37 KiB gzip (target 350 KiB), both within target.
- Authenticated Preview smoke log confirms app shell title, root element, API health HTTP 200 and script's isolated Preview D1 boolean check passed. CF Access service token values were redacted in logs and not exposed. This does NOT independently prove the exact D1 database UUID used at runtime.

## 2. Git branch / PR divergence and migration history
- PR #13 base SHA stored in PR metadata is `ea64302a4664d9fa7622058ba9af2b5696a6c72e`; that snapshot has 17 migration files (0001–0017).
- Current `website-studio-completion` branch HEAD `b7ac97d67f432ae4d47eed06fd119b2854947a68` has 25 migration files (0001–0025).
- Current `website-store-financial-ledger` HEAD `f66335c9eafd4f4a94b5df922010603f64a1cd72` has 27 migration files (0001–0027).
- Current `website-studio-step1-editor-accessibility` HEAD has only 17 migration files (0001–0017). This is a material source/branch/schema drift to reconcile before any merge or deployment.
- PR #14 (payment race validation): OPEN/DRAFT, 1 file, based on website-studio-completion.
- PR #15 (financial ledger/webhooks): OPEN/DRAFT, 21 files, +2,074/-117, based on website-studio-completion.
- PR #16 (partial refund acknowledgement): OPEN/DRAFT, 33 files, +1,801/-470, based on website-store-financial-ledger.
- Do not merge any of these automatically. PR #13's current base branch has advanced beyond its stored base SHA. Its 1,633-ahead/472-behind divergence and mergeable=false require deliberate reconciliation; do not assume a safe merge.

## 3. Website Studio task-register integrity
- `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md` contains 134 task rows but only 131 unique IDs.
- Three IDs are duplicated and currently represent unrelated requirements:
  - WS-SEC-001: generic server-side tenant authz AND Owner Key localStorage migration.
  - WS-SEC-002: generic secret management AND external-origin protection for Store endpoints.
  - WS-SEC-003: generic sandbox boundaries AND Preview D1 isolation.
- This is a task-ledger integrity defect. Do not silently overwrite or renumber existing records. Assign new permanent unique IDs to the later duplicate requirements and cross-reference historical IDs after owner-approved/maintainer review.
- Current status count across the 134 rows: 19 IN PROGRESS; 66 IMPLEMENTED — UNVERIFIED; 2 IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING; 33 PENDING; 11 IMPLEMENTED — CI VALIDATED; 1 IMPLEMENTED — CI VERIFIED; 2 BLOCKED. These are register statuses, not a completion percentage. All provisional/historical status needs current-head evidence reconciliation.

## 4. Owner Key security — concrete current-source gap
Inspected exact source on PR #13 head:
- Session vault, server verifier, explicit re-entry UI and read-only cloud shortcut loader exist.
- `openCloudProjectEntry` calls `loadCloudProjectWithSessionCredential`, requires a verified key for the exact project, and the loader forces `ownerKey: ""` in returned editor state.
- However, `src/studio/owner-credential-persistence.js` sanitization functions have no call sites in the repository code search. The helper is currently unused.
- `src/studio/website-autosave.js` serializes the complete project object. The editor autosave passes `website` directly, while comments explicitly say current project including Owner Key is persisted.
- `acu-website-cloud-project-index` persists `cloudProjects` records containing Owner Keys. `rememberCloudProject` writes `ownerKey` to each shortcut. `acu-website-projects` and `acu-website-history-*` save full project/snapshot objects that may include Owner Key.
- Other owner-only API paths still use `website.ownerKey` directly: Blog CMS, Store, Owner Inbox activation/list/read/delete/retention, shared release actions, publishing, Pages/shared custom-domain actions. The session vault is not yet the universal credential source.
- The old generic `loadCloudProject` path still calls `cloudProjectAction("load")`, carries the current `website.ownerKey`, and remembers the loaded project. The newer cloud-shortcut path is safer but does not complete the overall migration.
- Private JSON backup intentionally includes the original Owner Key as a user-controlled recovery artifact; public ZIP/export must not include it.
- Therefore WS-SEC-001 remains IN PROGRESS. Do not delete legacy browser records/keys until the migration/recovery protocol and all affected API flows are tested.

## 5. Active ACU platform module reality
Source review of `src/main.jsx` and `src/WorkspacePages.jsx` shows:
- Website Studio is the main substantial creation product and is lazy-loaded from `src/WebsiteStudio.jsx`.
- Game Studio and App Studio in `main.jsx` are currently concept/brief/blueprint workspaces. Their action buttons show alerts; there is no game engine/editor or APK/AAB build pipeline in those components. `WorkspacePages.jsx` explicitly says full Game/App builders and exports are still in development.
- AI Studio shows provider cards (Gemini/OpenAI/Claude/DeepSeek) and a prompt form, but the action only prepares a brief via alert; it does not call a provider. Multi-provider routing/fallback is not complete.
- AI Assistant is a local session mock: it returns a fixed message saying provider execution is not connected.
- Earnings Dashboard shows no verified transactions; Premium Plans explicitly says checkout is not configured.
- Templates, Marketplace, Analytics and persistent Settings are described in `WorkspacePages.jsx` as in-development/unconnected workspaces.
- My Projects has local project discovery and an account API path; account runtime still depends on configured Supabase/Auth environment.
- AI Image/Video/Voice are separate media flows: image uses Cloudflare Workers AI; video/voice use Gemini API credentials and quotas. Runtime provider readiness must be tested independently.
Thus menu presence is not evidence those modules are complete. The full platform roadmap remains far from complete; Website Studio is the current priority.

## 6. Live Cloudflare / D1 findings (read-only)
- Cloudflare Pages project `ai-creation-universe`; production branch main; build `npm run build`, output `dist`.
- Production deployment remains commit `c32960650dac9eae2e090fe61e84fbf76b81aa57` from 11 Dec 2026; no production deploy was initiated by this audit.
- Audit branch created a successful Preview deployment `3e3b93e5-70e4-4de7-ae08-3b16ce0a49bf` (14 Dec 2026) with alias `https://acu-master-audit-2026-12-14.ai-creation-universe.pages.dev`. It is an audit-docs branch preview, not the active Website Studio feature preview.
- Production D1 `acu-main-db` (UUID 7748e174-b1ff-4d00-ae99-33155bd2dafb) is 180,224 bytes. Read-only sqlite_master query found legacy Nexus tables (players, tournaments, registrations, matches, etc.), ACU contact tables and `acu_media_usage`; it did not find `website_cloud_projects`, `website_cloud_project_versions`, or `d1_migrations`. No production D1 data was read beyond schema metadata and no writes were made.
- Dedicated Website Studio Preview D1 `acu-website-studio-preview-db` (UUID d353b7b8-01b4-4cd4-a779-7a5eefdc2729) is 544,768 bytes. It has 35 non-system tables and 27 applied migration records, 0001 through 0027.
- Shared Hosting Preview D1 exists (UUID 3508ed1e-2a55-4209-b2bb-e5d7516bb113). Independent Nexus D1 exists (UUID 4f49f12c-27b9-4ba5-9798-5b2c74046894). No data was modified.
- R2 bucket listing returns Cloudflare 403 / code 10042: “Please enable R2 through the Cloudflare Dashboard.” R2/shared-hosting provisioning remains blocked; no bucket was created.
- Cloudflare Access application for `*.ai-creation-universe.pages.dev` exists, with owner email allow policy and a CI service-token policy. This is newer than the 5 Dec blocker note. Latest CI log confirms service-token auth worked for the smoke check. No Access policy or token was changed.

## 7. Unresolved Preview D1 binding discrepancy — priority safety gate
- Current branch `wrangler.jsonc` defines top-level production DB ID 7748e174... and an `env.preview` override with DB ID d353b7b8... plus `PREVIEW_DB_ISOLATED="true"`.
- Cloudflare Pages project read-back for `deployment_configs.preview` and the actual latest audit-branch Preview deployment `3e3b93e5...` instead report DB binding `DB` ID 7748e174... (the Production D1) and empty deployment `env_vars`.
- The deployed Preview health endpoint and CI smoke test return HTTP 200 and report databaseAvailable=true / previewDatabaseIsolated=true, but they do not return or assert the actual D1 database UUID. Therefore the exact effective runtime binding is NOT conclusively verified.
- The API guard in `functions/api/_contact.js` trusts `PREVIEW_DB_ISOLATED === "true"` for Pages Preview hostnames; it does not independently verify the DB UUID. If that flag is active while the binding is Production D1, Preview API requests could reach Production data. If the flag is absent, the guard should fail closed. Resolve the effective binding/variable mismatch before any Preview write or manual acceptance. Do not alter Cloudflare settings or run any write test until the correct isolated DB binding is proven.
- The older Access HTTP 403 blocker record is superseded for CI smoke by current service-token success, but user/browser acceptance is still separate.

## 8. Original roadmap and history
- `docs/AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md` (571 lines) states it consolidates the owner's 25 Nov original roadmap and 30 Nov Product Plan v2.0 without removing requirements, and explicitly prioritizes Website Studio completion → full acceptance/fixes → separate Nexus business sequence → Game/App later.
- The raw standalone 25 Nov roadmap file was not found in the active branch's 18-document docs tree or the Library search performed in this checkpoint. The consolidated roadmap is available; exact original raw-document reconciliation remains open if the owner can point to the original file.
- Project history inventory covers the 24–25 Nov 2026 foundation, Website Studio implementation and historical Preview tests; its last fully consolidated history review is dated through 13 Dec. It is a working evidence register, not proof of every item accepted.

## 9. Next exact audit tasks
1. Resolve Preview D1 effective binding identity and fail-closed behavior; no writes until proven.
2. Continue WS-SEC-001 in small substeps: session-vault credential source for all owner-only endpoints; sanitized local persistence for all four storage surfaces; crash-safe staged migration; recovery tests; Android/desktop acceptance.
3. Reconcile PR #13 with current base branch and separate Store PRs/migrations 0018–0027; do not merge.
4. Correct duplicate task IDs in a reviewed append-only register update.
5. Continue full line-by-line audit of all 197 active-branch files, especially remaining 76 test files, 17 source migrations, 25 API/Functions files, all editor sections, publishing/store/blog/domain APIs, workflows and scripts.
6. Reconcile complete 25 Nov original roadmap with unified roadmap and implementation evidence before computing any ACU or Website Studio completion percentage.

**Checkpoint 003 is a verified partial audit. Full system audit is NOT COMPLETE.**
