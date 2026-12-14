# ACU Master Technical Audit — Checkpoint 029
**Date:** 14 December 2026  
**Branch under source review:** `website-studio-step1-editor-accessibility`  
**Exact source SHA:** `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`  
**Scope:** Direct source/test review of active Website Studio Owner Key persistence, account profile API, media quota handling, public-origin helper and Store API response paths.

## 1. Safety
Read-only GitHub source/test inspection. No code, test, database, Cloudflare setting, PR, deployment or paid resource changed.

## 2. High-priority security finding — Owner Key still persisted to localStorage
The active editor imports the in-memory vault helpers (`getOwnerCredential`, `hasOwnerCredential`) and the session verification helper, but it does not import/use the existing persistence projection helpers in its autosave and cloud-directory persistence paths.

Direct source evidence:
- `src/WebsiteStudio.jsx` lines 1611–1631: initializes `cloudProjects` from `localStorage["acu-website-cloud-project-index"]`, explicitly requires `item.ownerKey`, and retains it in each state entry.
- `src/WebsiteStudio.jsx` lines 1916–1923: writes `cloudProjects.slice(0, 50)` directly back to `localStorage["acu-website-cloud-project-index"]`; those objects include `ownerKey`.
- `src/WebsiteStudio.jsx` lines 1948–1956: calls `persistCurrentWebsite(..., website)` for autosave.
- `src/studio/website-autosave.js` lines 18–26: serializes the complete website object with `JSON.stringify(website)` and writes it to `acu-website-current-project`, without stripping `ownerKey`.
- `src/WebsiteStudio.jsx` lines 3125–3137: `rememberCloudProject` explicitly copies `project.ownerKey` into the cloud-directory entry.
- `src/studio/owner-credential-vault.js` correctly documents module-scoped memory only and no browser persistence.
- `src/studio/owner-credential-persistence.js` contains `stripOwnerCredential`, `stripCloudProjectCredentials`, and `stripVersionHistoryCredentials`, but the active editor/autosave does not wire these projections into the above writes.
- `tests/website-studio-autosave.test.js` explicitly asserts that autosave writes the complete project including `ownerKey` (test title “autosave writes the complete project…”). Thus the current regression suite codifies the unsafe behavior instead of preventing it.
- `tests/owner-credential-persistence.test.js` tests the projection helpers in isolation; it does not prove that active editor persistence calls them.

**Impact:** A private Owner Key that authorizes cloud-project owner actions can remain recoverable from browser localStorage/device storage, contrary to the in-memory vault design. Treat as a high-priority security/privacy defect. Do not blindly delete existing stored keys: implement a backward-compatible migration that first preserves recovery, then verifies the key/session behavior, removes persistent secrets safely, and updates tests to assert no credential is stored. Existing user projects must not be stranded.

## 3. Existing session-only path — partial implementation, not full resolution
- `src/studio/owner-credential-vault.js` uses a module-scoped Map.
- `src/studio/owner-credential-session.js` caches only after server verification.
- `src/studio/cloud-project-session-load.js` requires a verified session credential and forces the loaded editor project to have `ownerKey: ""`.
- `src/WebsiteStudio.jsx` uses that session-only loader for the cloud-project directory open action.
- However, the direct current-project cloud-load path at approximately lines 3508–3518 rehydrates the project with `ownerKey: website.ownerKey`, and ordinary current-project autosave still persists the full object. The vault work is therefore incomplete and the paths are inconsistent.

## 4. API findings rechecked
### Account profile GET performs a write
- `functions/api/account/me.js` lines 6–12: `onRequestGet` authenticates the user and executes `INSERT INTO acu_user_profiles ... ON CONFLICT DO UPDATE` before returning profile, subscription, credit and usage data.
- This is a write-on-read endpoint. It can update profile timestamps and data on GET. Review whether profile creation/update belongs in a separate idempotent mutation or controlled upsert path; add tests for the intended semantics.

### Public-origin helper allows missing Origin
- `functions/api/_website-public-origin.js` lines 1–3: absent Origin returns `{ allowed: true, origin: "" }`.
- `withWebsiteCors` then adds no Access-Control-Allow-Origin header for an empty origin.
- This is a policy gap to assess per route: browser CORS may limit cross-site reads, but no-Origin clients are not authenticated by this helper. Review public GET/POST/OPTIONS and abuse/tenant exposure separately; do not treat CORS as authentication.

### Media quota and request-path DDL
- `functions/api/media.js` lines 29–47: quota helper falls back from `CF-Connecting-IP` to caller-supplied `X-Forwarded-For`, creates `acu_media_usage` at request time with `CREATE TABLE IF NOT EXISTS`, then increments quota.
- `onRequestPost` lines 91–92 consumes quota before checking whether Workers AI binding or Gemini key/provider readiness exists (for example, missing AI binding returns 503 after quota was debited).
- Review trusted IP source, pre-provision table/migration, and whether failed provider/configuration attempts should refund quota. No quota tests or runtime requests were executed in this audit.

### Store API response-path inconsistency
- `functions/api/website-store.js` uses verified-origin CORS wrapper `send()` for most GET/POST responses.
- The `archive_product` action returns raw `reply(...)` rather than `send(...)`, so a verified cross-origin website may not receive the expected CORS header for this owner action.
- `tests/website-store.test.js` includes verified-origin CORS assertions for public product detail responses and missing product detail, but the inspected test inventory does not show an equivalent archive-product CORS assertion. Add a targeted regression test and make response handling consistent.
- Public COD checkout stores customer name, email, phone and shipping address. Store-specific retention/deletion/privacy controls still require a separate complete audit; do not assume contact-inbox retention covers store orders.

## 5. Current task status
These findings are source-level observations, not fixes. They should be mapped into the append-only Website Studio granular task register with stable IDs and tracked through source fix, tests, isolated Preview and owner acceptance. The Owner Key persistence defect must be resolved before claiming the credential-vault security task complete.

## 6. Next exact source-review queue
1. Inspect every Owner Key writer/reader in `src/WebsiteStudio.jsx`, including local version history, project import/export, backups, current-project restore, cloud directory and all owner actions.
2. Inspect the Owner Key migration/session tests and verify that tests exercise the active wiring, not only standalone helper functions.
3. Continue route-by-route review of all remaining API routes and helper modules, including Blog, Inbox, Store payments/refunds, publish/rollback, domains, quota, platform auth and account APIs.
4. Read all 76 tests and map each test to a requirement and live acceptance gap.
5. Continue with branch/PR/migration and Cloudflare runtime reconciliation from Checkpoints 027–028.

**Conclusion:** A concrete high-priority Owner Key persistence defect and additional API gaps have been directly verified and recorded. The complete audit remains **NOT COMPLETE**. No fixes or production changes were made.
