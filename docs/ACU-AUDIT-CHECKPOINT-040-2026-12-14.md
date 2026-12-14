# ACU Master Technical Audit — Checkpoint 040
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
- Active `src/WebsiteStudio.jsx` local cloud-directory initialization and writer, current-project autosave writer, remember/open cloud-project flows, regular cloud load.
- `src/studio/website-autosave.js`, `owner-credential-persistence.js`, `owner-credential-vault.js`, `cloud-project-session-load.js`.

## Confirmed findings
1. High-priority credential-at-rest defect is confirmed in active UI integration: cloud directory is loaded from `localStorage["acu-website-cloud-project-index"]` and explicitly retains `item.ownerKey`; the active effect writes `JSON.stringify(cloudProjects.slice(0,50))` directly. `rememberCloudProject` copies `project.ownerKey` into each entry. The safe `stripCloudProjectCredentials` helper exists but is not wired into this active writer.
2. Current-project autosave also serializes the entire `website` object using `JSON.stringify(website)` in `persistCurrentWebsite`; active WebsiteStudio calls this helper directly and comments confirm current Website includes the private Owner Key. The safe `stripOwnerCredential` helper is not wired into this writer. The helper's tests alone cannot prove safe integration.
3. The module-scoped credential vault itself stores keys only in memory and the session-load helper forces the returned editor project Owner Key blank. This protection applies to the shortcut session-load path, not to the other active localStorage writers above.
4. The normal cloud-load path explicitly reconstructs editor state with `ownerKey: website.ownerKey`, then calls `rememberCloudProject`, which writes the key into local cloud directory. Thus re-entering or retaining the key can lead to browser persistent storage writes.
5. Existing project persistence tests need an integration-level assertion against actual active writer behavior, not only unit tests for safe projection helpers.
6. This confirms the prior high-priority finding; it is not a newly discovered isolated issue. Do not fix by blindly clearing storage: preserve user recoverability and migrate credentials to in-memory session flow, with a clear re-entry/recovery path and regression tests.

## Safety
Read-only source review. No user browser data accessed, no test execution, no file modifications on source branch, no D1/R2/config/deployment/PR changes, no spending.

## Remaining
- Audit all other project persistence channels: local version history, explicit ZIP/JSON backup/export, import, HTML import, account_load and restore.
- Complete UI caller/dataflow and remaining API/test coverage, live Cloudflare binding reconciliation, PR review, and manual acceptance.
- Full audit remains NOT COMPLETE.
