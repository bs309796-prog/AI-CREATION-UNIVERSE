# ACU Audit Checkpoint 006 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Live Cloudflare Pages and D1 re-read, active Website Studio editor flow, source-vs-ledger reconciliation, and API/test review. Read-only. No Production or Preview writes, no settings changes.

## 1. Fresh live Cloudflare Pages read-back (14 Dec 2026)
Pages project `ai-creation-universe`:
- Project ID: `f98e3670-75da-4e86-86cb-c7ff1908d501`.
- Connected GitHub repo: `bs309796-prog/AI-CREATION-UNIVERSE`; production branch `main`.
- Production deployment enabled; Preview deployments set to all branches.
- Build: `npm run build`; output: `dist`.
- Production canonical deployment: `78370b62-a0c6-4e43-9b00-e7f267c3a87b`, 11 Dec 2026, commit `c32960650dac9eae2e090fe61e84fbf76b81aa57`, build/deploy successful.
- Latest Preview deployment at time of read: `fb644499-4373-4526-b798-3e3e96462186`, 14 Dec 2026, audit branch commit `dfffe7b7280f0fd41d94fb7eb9152466112312b4`, build/deploy successful. It is documentation/audit branch, not feature acceptance.
- Preview deployment and project-level Preview config both report `DB` binding ID `7748e174-b1ff-4d00-ae99-33155bd2dafb` (Production `acu-main-db`), while dedicated Website Studio Preview D1 is `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`.
- Project-level Preview `env_vars` and the latest audit Preview deployment `env_vars` read back as empty. The active feature branch `wrangler.jsonc` declares a different Preview DB ID and `PREVIEW_DB_ISOLATED=true`, but the Cloudflare effective binding read-back does not reflect the separate DB ID. The Preview API middleware must fail closed when the flag is absent; actual effective runtime flag/binding identity is not proven. No API write was attempted.
- Production config lists secret names `ADMIN_PASSWORD` and `GEMINI_API_KEY` as secret_text; values were not retrieved or exposed. Preview env vars are empty in the project read-back. Never assume a secret is usable solely because its name is listed.
- Cloudflare Access owner allow + CI Service Auth policy exists per earlier read-only inspection; latest CI protected smoke succeeded, but human mobile browser acceptance is still separate.

## 2. Fresh D1 schema read-back
- Production `acu-main-db`: 15 application tables plus Cloudflare internal `_cf_KV` (16 total). Includes Nexus tournament/player/team tables, ACU media usage, and Website contact owner/message tables. It does NOT include Website Cloud Project, Cloud Project Version, Blog CMS, Store, shared hosting, billing or media-library tables.
- Dedicated Website Studio Preview D1: 35 application tables plus `_cf_KV` (36 total). Includes Cloud Projects/Versions, Owner Inbox, Blog, Store, billing scaffolding, media library, shared hosting metadata and quotas.
- Preview `d1_migrations` read-only query confirms migrations 0001–0027 applied, in sequence from 2–3 Dec 2026.
- Active PR #13 branch contains migrations 0001–0017 only; migrations 0018–0027 are on Store-related branches. Production migration status must not be inferred from Preview.
- All D1 operations in this checkpoint were read-only SELECT/schema inspection; zero rows written.

## 3. Active WebsiteStudio.jsx flow review (5,902 lines)
Reviewed all source sections at function/operation map level, including normalization, templates, SEO/quality audit, public Blog/Store bootstrap, preview generation, local autosave/history, cloud project APIs, Owner Inbox, Blog CMS, Store Manager, publishing, custom/shared domains, ZIP/HTML/folder import, media/font upload, export and final sandboxed iframe.
Key confirmations:
- Active editor is `src/WebsiteStudio.jsx`; the separate `src/studio/WebsiteBuilderV2.jsx` is a separate prototype and not the active route.
- Rendered preview uses a sandboxed iframe with `sandbox="allow-scripts"` and no same-origin permission; custom JS execution is disabled in editor Preview.
- Cloud shortcut Open flow now uses `loadCloudProjectWithSessionCredential`, checks exact project ID/key in the session vault, and clears `ownerKey` from the loaded in-memory project. This is a later source implementation than the stale DB diary's final 13 Dec "next task" pointer.
- Other old generic cloud load/restore/rename/save and Owner Inbox/Blog/Store/publish/domain API calls still use `website.ownerKey` or pass it from React project state. The session vault is not universal.
- `rememberCloudProject` still stores the Owner Key in the cloud project index. `website-autosave.js` persists the whole project. Local saved project and history snapshots store the project object. Private JSON backup includes Owner Key intentionally for owner recovery; public ZIP path has separate audit to block private credentials.
- The persistence sanitization helpers are tested as pure functions but have no active writer call sites.
- WebsiteStudio UI offers generation/revision, visual section editing, page/section reorder, undo/redo, layers, media library, reusable components, SEO/accessibility/quality checks, local/cloud save/history/restore, Blog/Store, Owner Inbox, custom/shared domains, publish and ZIP export. These are source features; runtime acceptance remains separate.

## 4. API and test review refinements
- `tests/cloud-project.test.js` tests wrong Owner Key rejection for key-only operations, account owner access, and cloud project save/restore. It does not currently test the combined case of verified account owner + syntactically valid but wrong Owner Key on `save`, which is the specific Inbox hash inconsistency described in Checkpoint 005.
- `website-store.test.js` tests unverified Origin rejection and registered cross-origin checkout. It does not test a no-Origin public COD order. The shared helper currently treats missing Origin as allowed. Decide whether this is an intentional non-browser API exception or an abuse-policy gap.
- `preview-database-isolation.test.js` tests the boolean opt-in, not database identity. `preview-health.test.js` only reports binding availability and boolean isolation. It cannot distinguish Production D1 from Preview D1.
- `_contact.js` classifies non-canonical Pages Preview hostnames using substring `hostname.includes("ai-creation-universe.pages.dev")`; exact/dot-boundary matching is safer and should be tested. The code otherwise requires `PREVIEW_DB_ISOLATED === "true"` for the matched Preview hosts.
- Current active branch `functions/api/preview-health.js` returns 503 unless DB binding exists AND the Preview isolation flag is true. It does not return the bound D1 ID. Because live Pages read-back shows Production DB ID and empty project Preview vars, the effective runtime status must be verified through deployment environment metadata or a safe, non-write binding-identity check before manual acceptance.

## 5. Diary/source reconciliation issue
- The latest end of `docs/WEBSITE-STUDIO-DEVELOPMENT-CONTROL-DB.md` (through 13 Dec) still says next task is to route "Open Cloud Project" through the session vault.
- The current source has already implemented that one read-only shortcut flow. The diary pointer is stale and needs an append-only reconciliation entry; do not redo the completed code.
- Other source findings show this was only a narrow step: legacy autosave/index/history writers and other owner-only flows remain unintegrated. Therefore WS-SEC-001 overall remains IN PROGRESS.
- Unified roadmap `docs/AI-CREATION-UNIVERSE-UNIFIED-MASTER-ROADMAP.md` (571 lines) explicitly consolidates the owner's original 25 Nov roadmap and 30 Nov product plan while preserving all earlier requirements. The raw standalone 25 Nov document was not located in the current branch/Library search; exact verbatim original text remains unavailable for direct line-by-line reconciliation in this audit.

## 6. Verified vs not verified
- Production Pages build/deployment: verified successful at 11 Dec main SHA.
- Current Audit Preview build/deployment: verified successful, but is not a Website Studio feature acceptance Preview.
- PR #13 exact-head CI: 688/688 tests PASS; Vite build PASS; CI authenticated smoke PASS as documented in Checkpoint 003.
- Preview effective DB identity: NOT VERIFIED; Cloudflare config reports Production DB ID.
- Preview isolation boolean at effective runtime for the current audit deployment: NOT VERIFIED from API metadata; middleware should fail closed if absent.
- D1 schema inventory: verified read-only.
- Source code presence: reviewed; full line-by-line audit of every file is NOT COMPLETE.
- Manual mobile/desktop/browser/screen-reader/export/published-site acceptance: NOT COMPLETE.
- No claim that the platform is bug-free or fully complete.

## 7. Next exact steps
1. Safely establish effective Preview D1 binding identity and whether Preview APIs fail closed; no write test.
2. Reconcile stale Development Control DB/ledger pointer to reflect that the cloud-shortcut read-only session-vault flow is implemented, while all other credential paths remain open.
3. Add the missing account-owner + wrong-key regression case and fix the cloud-project save Inbox hash selection.
4. Decide missing-Origin COD behavior and add a no-Origin test.
5. Harden Preview hostname detection with exact/dot-boundary suffix validation.
6. Complete full source review of remaining helper/UI files and all API route lines; inspect every workflow, root config and docs against current branch.
7. Reconcile all branches/PRs and migration sets; no merge until conflict/migration/security review and owner approval.
8. Finish 25 Nov roadmap traceability and requirement status evidence before any completion percentage or acceptance claim.

**Checkpoint 006 is a verified partial audit, not a full audit.**
