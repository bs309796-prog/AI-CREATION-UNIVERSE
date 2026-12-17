# Website Studio — Save Success and Saved-State Audit

**Micro-step:** WS-MICRO-024  
**Date:** 17 December 2026  
**Review branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** verify current local save/autosave and cloud-save success feedback, plus whether a user-visible saved timestamp/state is available. Source inspection only; no save operation was run against the user's data or Production.

## Findings

| Save path | Source evidence | Success/state currently exposed | Timestamp finding |
|---|---|---|---|
| Manual local Save | `src/WebsiteStudio.jsx`, `saveProject()` | On success announces either “New project saved on this device. It is not cloud-synced.” or “Existing project updated on this device. It is not cloud-synced.” and indicates version history update/recovery. | No saved timestamp is added to the local project-list record or shown in this success message. |
| Automatic local save | `src/WebsiteStudio.jsx`, debounced `persistCurrentWebsite()` effect | Persists after a 250 ms debounce; on failure it warns that the latest changes may not survive reload and recommends a private backup. Successful autosave does not currently expose a visible “Saved” state/timestamp. | No user-visible last-saved timestamp/state on successful autosave. |
| Cloud save | `src/WebsiteStudio.jsx`, `saveCloudProject()` | Busy state starts; successful response announces “Cloud save successful — version N.”; error path announces server error or safe fallback; busy state clears in `finally`. | The immediate success message shows a version, not a timestamp. |
| Cloud version history | `src/WebsiteStudio.jsx`, `loadCloudHistory()` | Reads valid version entries, rejects invalid/duplicate versions, and displays version history. | Parses `savedAt` as a valid timestamp; version-history UI is the only confirmed user-facing timestamp path in this inspection. |
| Cloud project directory | `src/WebsiteStudio.jsx`, local cloud-project index | Sanitizes and persists project metadata including `updatedAt`, excluding Owner Key. | The index has a validated `updatedAt` field; this audit does not assume it is surfaced in every project card without a dedicated UI check. |

## Existing regression coverage located

- `tests/website-studio-workflow-feedback.test.js`:
  - “cloud save and project rename confirmations are classified as success” checks cloud save success and negative wording.
  - “local-only saves are not announced as cloud-synced success” checks local-save wording is classified as a warning and explains it is device-only.
  - “every asynchronous Blog, Store, Owner Inbox, Cloud and shared-release loading action clears its busy state after success or failure” includes cloud save's busy-state cleanup.
- Existing tests cover message classification and some state semantics; they do not establish a visible timestamp for local save/autosave.

## Gap / follow-up

1. Add a clear, truthful local saved-state indicator after successful local persistence and a user-visible last-saved time, without claiming cloud sync.
2. Ensure autosave only announces success after `persistCurrentWebsite` returns success; avoid noisy announcements on every keystroke (debounce and announce meaningful state transitions).
3. Surface cloud saved version and timestamp only from the confirmed server response/history data; never use client time as proof of cloud persistence.
4. Preserve private Owner Key handling: no credential in local project metadata or timestamp state.
5. Add regression tests for successful local save, autosave success/failure, stale/invalid timestamp handling, and cloud version/time semantics; execute on final integrated candidate.

## Decision

- Existing local and cloud success messages are mapped; local-only vs cloud-synced distinction is correctly explicit in current messages/tests.
- A visible last-saved timestamp/state is **not verified for local save/autosave**; this is a real UX gap, not a pass.
- Cloud save reports a server-confirmed version; cloud history parses `savedAt`. Do not claim that the immediate cloud-save success message includes a timestamp.
- This audit does not implement the follow-up UI; preserve it for the appropriate save-state implementation task in the existing Website Studio task register.
- No user data was modified; no Production/D1/Cloudflare setting/secrets/DNS/paid resource/Nexus change.
- **WS-MICRO-024 audit deliverable completed with a documented gap.** Next: WS-MICRO-025 — verify save validation failure feedback and recovery guidance.
