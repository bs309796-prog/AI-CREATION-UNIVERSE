# ACU Master Technical Audit — Checkpoint 019
Date: 2026-12-14
Scope: exact current WebsiteStudio.jsx and Owner Credential persistence integration review on feature head 95fc48f117dcd23eccbe19f7da0652ac23a1eadd.

## Confirmed current source behavior
1. `src/studio/owner-credential-persistence.js` exists and provides `stripOwnerCredential`, `stripCloudProjectCredentials`, and `stripVersionHistoryCredentials`. The helpers are pure projections and do not mutate the input.
2. The active `src/WebsiteStudio.jsx` import list does not import/use those projection helpers. No callsite was found in the current file.
3. `src/studio/website-autosave.js` `persistCurrentWebsite()` performs `JSON.stringify(website)` directly. It does not strip Owner Key. `attachCurrentWebsiteFlush()` calls the same persistence function for pagehide/unmount.
4. `WebsiteStudio.jsx` debounced autosave passes the complete live `website` object to `persistCurrentWebsite`; nearby source comment explicitly says current project includes its stable ID and private Owner Key. Therefore automatic current-project localStorage persistence still stores Owner Key.
5. Cloud-project device index effect writes `JSON.stringify(cloudProjects.slice(0,50))`. `rememberCloudProject()` explicitly places `ownerKey: project.ownerKey` into each entry. Therefore automatic cloud shortcut localStorage persistence still stores Owner Key.
6. Local version-history snapshot path uses the full project object; `appendLocalVersionSnapshot` stores `project` by reference, and the local history writer serializes history. This path must be routed through credential-stripping projection before migration can be called complete.
7. New session-only credential vault, verifier, controller and re-entry UI are present. The read-only shortcut open path uses `loadCloudProjectWithSessionCredential` and `getOwnerCredential`. This is useful progress but does not close automatic persistence in other writers or all owner-only actions.
8. Owner-only Blog/Store/Inbox/publish/restore paths still need a complete per-action trace to prove every existing-project operation uses the verified session credential and no fallback project-state Owner Key is persisted.
9. `WS-SEC-001` therefore remains IN PROGRESS. The helper's existence and unit tests are not evidence of integration. Do not delete legacy browser records until a tested recovery/migration plan exists.

## Evidence reviewed
- src/WebsiteStudio.jsx lines 1905–1960 (cloud project index writer, autosave, pagehide flush)
- src/WebsiteStudio.jsx lines 3118–3150 (rememberCloudProject and session-credential shortcut open)
- src/WebsiteStudio.jsx lines 3500–3605 (cloud load/history/restore/rename paths)
- src/studio/website-autosave.js
- src/studio/owner-credential-persistence.js
- src/studio/owner-credential-controller.js

## Current status and restrictions
- Exact current feature head remains 95fc48f117dcd23eccbe19f7da0652ac23a1eadd; CI #2624 succeeded with 688/688 tests, build and protected feature Preview smoke PASS.
- Automated tests do not establish that all live browser storage writers use safe projections; the direct source callsites show they currently do not.
- No code changes, localStorage migration, credential deletion/rotation, Preview/Production DB write, merge, deployment, Access change or spending performed.
- Full audit remains NOT COMPLETE; source review of the full 213-entry tree is still ongoing.