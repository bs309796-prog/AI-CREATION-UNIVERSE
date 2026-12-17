# Website Studio — Load Success and Project Identity Audit

**Micro-step:** WS-MICRO-026  
**Date:** 17 December 2026  
**Review branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** inspect local saved-project loading, project-library opening and cloud loading for success feedback and project identity preservation. Source-only audit; no saved project was loaded or changed.

## Verified source behavior

| Load path | Source evidence | Success behavior | Identity handling / limits |
|---|---|---|---|
| Local quick-load | `src/WebsiteStudio.jsx`, `loadProject()` | Announces “Project loaded from this device.” | Normalizes saved content while explicitly retaining the saved `projectId`; clears the transient Owner Key from editor payload; resets editor undo/redo history; selects first page; clears selected section and Owner Inbox activation. |
| Project library open | `src/WebsiteStudio.jsx`, `openSavedProject(name)` | Announces `Opened "name" from this device.` | Normalizes the selected saved project with its stored `projectId`; clears transient Owner Key; resets history; selects first page; clears selected section and Inbox activation. |
| Cloud project load | `src/WebsiteStudio.jsx`, `loadCloudProject()` | Announces `Cloud project loaded — version N.` | Normalizes server-returned project, retains the returned `projectId`, blanks Owner Key in editor state, records cloud-project shortcut metadata, activates Inbox, resets history and selects first page. Cloud loading flag is cleared in `finally`. |
| Account cloud project open | `src/WebsiteStudio.jsx`, account-load effect | Announces the opened cloud project name. | Replaces editor state with normalized server-returned project; cancellation guard prevents stale async completion from replacing the editor after unmount. |
| Cloud version history | `src/WebsiteStudio.jsx`, `loadCloudHistory()` | Announces count of valid versions loaded. | Filters invalid/duplicate version IDs and malformed timestamps; does not itself replace the active project. |

## Identity and privacy notes

- Local load uses the saved project's identity rather than generating a new Website ID.
- Cloud load uses the project returned by the authenticated cloud action rather than synthesizing a new project identity.
- The client passes `ownerKey: ""` into normalized editor state; credential access is handled separately by the existing session credential mechanism. Do not expose Owner Key in user-facing success messages or project metadata.
- Loading resets undo/redo history for the newly loaded document, avoiding cross-project history contamination.
- A success message is emitted only after the project has been normalized and installed in editor state.

## Existing related regression evidence located

- `tests/cloud-project.test.js` contains server API coverage for cloud save/version behavior and project identity/authorization boundaries. It is not a direct browser-level test of the React editor's local-load UI.
- Earlier private-backup implementation records document strict UUIDv4 Website ID and private Owner Key validation before editor replacement; invalid import must leave the current editor unchanged. This is adjacent import protection, not proof of every local/cloud load path.
- No dedicated client-level test for `loadProject()` / `openSavedProject()` preserving the exact active Website ID was identified in the inspected test paths. Add this as a final integrated regression requirement.

## Gaps / final validation

1. Add focused client/source tests proving local quick-load and library open preserve the exact saved Website ID and never mint a replacement ID.
2. Add a cloud-load integration test proving returned project identity remains unchanged and the previous editor is not replaced on failed load.
3. Verify owner credential/session-vault behavior without exposing or logging secrets.
4. Execute focused and full tests on the final integrated candidate; test in isolated Preview.
5. Verify success announcements and project switching on desktop and Android/TalkBack; ensure no stale loading state remains.

## Decision

- Source-level success feedback and identity-preserving normalization are present in local, library and cloud load paths.
- Existing server cloud tests and private-backup protections provide adjacent coverage, but a direct client load identity regression test was not identified; it remains a follow-up test gap.
- This is not a runtime/CI pass. No tests were executed on this commit; Preview/browser/device/screen-reader acceptance remains for final integrated validation.
- No user project, Production/D1, Cloudflare settings/secrets/DNS, paid resource or Nexus resource changed.
- **WS-MICRO-026 source audit completed with client-regression gaps recorded.** Next: WS-MICRO-027 — verify load failure leaves the current project intact.
