# WS-SEC-001 — Owner Credential Migration and Re-authentication Design

**Status:** Partial implementation on the Website Studio feature branch. Ordinary browser persistence write paths are now being sanitized and exact-head CI has passed; a transactional one-time migration of every legacy browser record and full runtime/device acceptance remain open.

## Security and compatibility invariants
1. A Website Owner Key is private. It must not remain in ordinary browser persistence (localStorage, sessionStorage, IndexedDB, cookies), public website files, ZIP exports, URLs, diagnostics, or logs.
2. During an active page session, credentials may be held only by the module-scoped in-memory Owner Credential Vault, keyed by the original validated Website Project ID.
3. Project content, project ID, page/section IDs, local version history, published metadata and cloud records must not be silently replaced or discarded during migration.
4. Existing projects must never receive a newly generated Project ID or Owner Key merely because a credential is absent. Re-authentication must use the original Owner Key or a verified account-backed authorization path.
5. The explicit private JSON backup remains an owner-controlled recovery artifact and may contain the original Project ID and Owner Key. It must never be treated as a public website/ZIP export.
6. No bulk credential purge is performed on page load. Existing legacy records are sanitized when restored into the editor or rewritten by the corresponding save/rename/history paths; a transactional one-time migration and rollback protocol remains a separate open gate.

## Credential lifecycle
- New project: generate Project ID and Owner Key once; place the key in the in-memory vault; retain it in React state only as needed for current API compatibility while the session is active.
- Existing project opened in the same tab/session: resolve its key from the vault. If absent, request the original key explicitly; validate Project ID/key shape; verify authorization with the appropriate project endpoint before accepting it into the vault.
- Reload/new tab/new device: the in-memory vault is empty by design. Project content restores without a key; cloud, Owner Inbox, Blog/Store and other owner-only actions remain gated until the owner re-enters the original key or uses verified account-backed recovery. Never auto-mint a replacement key.
- Project switch: credentials remain keyed by Project ID; switching projects must not transfer one project's key to another. Clear a project's key only on explicit sign-out/forget or session teardown policy.
- Private backup import: validate the backup's original Project ID and Owner Key; verify against the server where possible; place the key in the vault and restore trusted cloud state only from authenticated server data.

## Browser persistence surfaces to migrate together
- acu-website-current-project: store a project projection without top-level ownerKey.
- acu-website-cloud-project-index: store shortcut metadata and Project ID only; resolve credentials from the session vault or ask for re-authentication.
- acu-website-projects: store each local project projection without ownerKey.
- acu-website-history-*: strip ownerKey from every historical project snapshot while preserving version number, timestamp, Project ID and content.

The current source also sends Owner Keys to protected cloud, Owner Inbox, Blog and Store APIs. These API requests remain authenticated, but credentials must be sourced from the active session vault/re-authentication state rather than any persisted shortcut. The shared request adapter is integrated for Blog CMS, Store Manager, Owner Inbox, Cloud Projects, release management, publishing and custom domains; each migrated path has handler-contract and regression coverage. Other owner-only endpoints and any remaining direct identity dependencies still require a fresh inventory before claiming complete coverage.

## Migration safety protocol
1. Inventory and parse every affected record before changing storage. Reject malformed records without overwriting them.
2. Build sanitized replacement payloads and collect candidate credentials by Project ID. If the same Project ID has conflicting keys across records, stop and surface a recovery error; do not choose one silently.
3. Stage all sanitized payloads under temporary migration keys and read them back to verify JSON and record counts.
4. Only after every staged payload verifies, replace the original keys. Keep a recoverable migration marker until all replacements are read back successfully.
5. On a detected failure, preserve original records and report that migration did not complete. Do not clear legacy credentials or temporary recovery material automatically.
6. On successful migration, remove temporary material and marker. The next reload intentionally requires re-authentication because the vault is memory-only.
7. Add crash/reload tests for each migration boundary, quota/write failures, corrupt JSON, conflicting credentials, duplicate history versions, project switching, local save/load/rename/duplicate/delete, cloud shortcut reopen, Owner Inbox, Blog/Store requests, backup import/export and public ZIP exclusion.

## Implementation sequence and exit gates
- Gate A — pure helpers: vault and sanitization projections are implemented and CI-tested. Current status: helper code exists; Run 49110774822 passed 668/668 tests, build and protected Preview smoke test on source/test commit 8b3adb8.
- Gate B — session credential controller: add explicit re-entry UI and a single validated resolver used by all owner-only API actions. Test missing, invalid, cross-project and successful credentials.
- Gate C — persistence integration: route all four browser persistence surfaces through sanitized projections; keep private backup export/import explicitly separate.
- Gate D — migration and recovery: stage/verify/rollback protocol, reload recovery and no-data-loss tests.
- Gate E — runtime acceptance: verify cloud reopen, Owner Inbox, Blog/Store, local history, backup restore and public ZIP on a protected Preview; then Android/mobile acceptance.
- Gate C — persistence integration: first code pass now covers current-project autosave/pagehide, Save Local, local version snapshots, cloud shortcut index, credential-free local loads/restores, and rename/duplicate/delete writes. Exact-head run #2745 (`49892928014`) on `b7dfc54cfee38d96102eebab6d524bedbdc23fc4` passed 734/734 tests, build, dependency audit and authenticated Preview smoke. This does not yet complete Gate C: the staged legacy-storage migration protocol, full API inventory, and local-duplicate identity/recovery behavior remain open.
- WS-SEC-001 remains open until every gate passes. A unit-test pass does not close migration, runtime or device acceptance.

## Guardrails
Feature branch and Preview only. PR #13 remains draft/unmerged. Production main, Production D1 acu-main-db, live deployment, DNS, secrets and customer data remain unchanged. Strict ₹0; do not activate paid resources.
