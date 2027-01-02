# WS-MICRO-146 — Duplicate project identity and Owner Key lineage acceptance

Date: 2026-12-26
Status: COMPLETE — Preview code/test validation
Environment: isolated test harness + isolated Preview branch; no Production writes

## 1. Duplicate identity behavior verified

- [x] Cloud duplicate creates a fresh cryptographic Website ID using `crypto.randomUUID()`.
- [x] Cloud duplicate creates a fresh 32-byte random Owner Key using `crypto.getRandomValues()` and URL-safe base64 encoding.
- [x] Duplicate starts at version 1 with a new Owner Key hash; the original project's ID, version history, Owner Key hash, inbox ownership and saved content remain unchanged.
- [x] Duplicate clears published URL, custom domain and shared domain metadata so it does not claim the original site's publication identity.
- [x] The duplicate becomes the active editor project after a successful cloud save; the new Owner Key remains available in the in-memory vault and UI for a private backup.
- [x] Local duplicate also receives a fresh Website ID and Owner Key, but the saved local project object is persisted without the key. Its new key is held only in the memory vault for the current browser session.

## 2. Owner Key persistence boundary fixed

The review found older local persistence paths were serializing the root `ownerKey` field. This violated the previously agreed rule that Owner Keys are session-memory-only. The following fixes are now in the Preview branch:

- [x] Current-project autosave and page-exit flush strip the root Owner Key before writing to localStorage.
- [x] Device-local Save, Duplicate, Rename and Delete paths sanitize the entire saved-project map before writing.
- [x] Local version-history append, restore and rename paths strip Owner Keys from every stored snapshot.
- [x] Startup migration scans the current project, saved-project map and local history keys; legacy Owner Keys are moved to the module-scoped memory vault for this browser session and removed from localStorage.
- [x] Private JSON backup explicitly rehydrates the original key from the memory vault (or active editor memory) and refuses to export a recovery backup when the key is unavailable. The private backup intentionally retains the key.
- [x] Cloud-project metadata index remains metadata-only.
- [x] Supabase sign-out/auth-state loss clears the in-memory Owner Key vault. No Owner Key is stored in sessionStorage, IndexedDB, cookies, URLs, local project index, autosave, or local history.

## 3. User-facing recovery behavior

- [x] Local Save and Duplicate explain that the Owner Key stays only in this browser session and that a Private JSON Backup must be downloaded before closing.
- [x] Existing legacy keys are migrated to memory and removed from persistent device storage; the user receives a warning to download a private backup before ending the session.
- [x] A new browser session does not restore an Owner Key from localStorage; the user must re-verify the original key or import the private JSON backup.
- [x] Public website ZIP export remains separate from private JSON recovery backup and does not include Owner Keys.

## 4. Regression coverage

- [x] Cloud duplicate test asserts distinct project IDs and distinct Owner Key hashes, original hash unchanged, independent version histories and independent inbox ownership.
- [x] Added local autosave tests for Owner Key stripping and one-time migration of legacy keys.
- [x] Added local version-history tests proving prior and new snapshots omit Owner Keys without mutating the in-memory source objects.
- [x] Added local-project lifecycle assertions for sanitized Save/Duplicate paths and session-only key storage.
- [x] Added private-backup assertions proving export obtains the Owner Key from the memory vault.
- [x] Added sign-out regression coverage proving the in-memory Owner Key vault is cleared.

## 5. CI validation

GitHub Actions run: **51985178845**  
Commit: `000fe2e57654283eae07de2e18cf574fd9a6f6bd`

- [x] 982/982 regression tests passed; 0 failed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/accessibility, responsive and touch checks passed.
- [x] Cloudflare Preview smoke test passed.
- [x] Workflow concluded SUCCESS.

## 6. Completion and safety

**WS-MICRO-146: COMPLETE** for duplicate identity lineage and the agreed session-only Owner Key persistence boundary. The fix also performs a one-time safe migration of legacy local storage values.

No existing Preview D1 project was changed by this step. No Production data, main branch, paid service, custom domain, R2 asset, or unrelated project was changed. PR #32 remains open, draft and unmerged.
