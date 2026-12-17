# Website Studio — Load Failure Preservation Audit

**Micro-step:** WS-MICRO-027  
**Date:** 17 December 2026  
**Audit scope:** failed local saved-project load, primary cloud load, and cloud-shortcut load.  
**Source branch:** `ws-micro-016-defect-origin-crosswalk`.

## Findings

### 1. Local saved-project load

- Source: `src/WebsiteStudio.jsx`, `loadProject` handler (around line 4148 at audit time).
- The handler reads/parses the local project index, validates the selected name, normalizes the selected record, and only then calls `replaceWebsiteAndResetHistory(loaded)`.
- Parse, validation, or normalization failure reaches the catch path, which records a sanitized `project_load` error and displays a recovery message. The catch path does not call the project/history/page/name replacement setters.
- Therefore the inspected synchronous failure path does not intentionally replace the active editor project before successful normalization.
- Existing dedicated local-project React/component failure-preservation test was not located in the inspected test paths. No browser runtime failure injection was performed.

### 2. Primary cloud load

- Source: `src/WebsiteStudio.jsx`, `loadCloudProject` handler (around line 3758 at audit time).
- The handler awaits the API response and normalizes the candidate before calling `replaceWebsiteAndResetHistory`, changing project identity/name, or resetting the active page.
- API/network/invalid-response/normalization errors go to the catch path; it records a sanitized error and updates only the user-facing message. `setCloudLoading(false)` runs in `finally`.
- No state replacement is visible in the failure branch. This is source-order evidence, not a mounted-React or live-Preview failure-injection result.

### 3. Cloud shortcut load

- Helper: `src/studio/cloud-project-session-load.js`.
- The helper validates UUID, session Owner Key, API response shape, and normalized project before returning a candidate. It is side-effect-free with respect to editor state; the caller in `openCloudProjectEntry` calls `replaceWebsiteAndResetHistory` only after the awaited helper resolves.
- Existing tests: `tests/cloud-project-session-load.test.js` verifies no API call without the exact session credential, exact project-key use and credential stripping, and rejection of malformed API response.
- Existing tests do not mount the editor and assert the previous page/name/undo history remain unchanged after a rejected cloud load.

## Security and data-preservation notes

- Owner Key is not included in returned cloud-shortcut editor state.
- Error diagnostics record area/outcome/reason code/duration, not raw project contents or credentials.
- Failed local/cloud loads do not show a source-level mutation before candidate normalization/validation succeeds.
- No failure injection was sent to Production or Production D1.

## Evidence gap / final acceptance

- Exact source and helper tests are mapped, but no direct mounted-component regression test currently proves preservation of the active editor's project ID, content, page selection and undo/redo history for each failure mode.
- No real browser/Android Preview failure injection was performed.
- Add/confirm a focused component-level preservation test and run it on the final integrated candidate during the final regression phase; then exercise isolated Preview failure cases where safe.
- Do not describe this audit as proof of full browser/runtime acceptance.

## Result

WS-MICRO-027 audit deliverable is complete: all three load paths were inspected and their failure-state mutation boundaries documented. The direct UI preservation regression and real Preview failure-injection remain explicit final-acceptance gaps; underlying task rows remain unchanged and are not marked DONE.

**Production impact:** none. No source code changed; no tests executed; no Production/D1/Cloudflare settings/secrets/DNS/paid resources/Nexus resources changed.
