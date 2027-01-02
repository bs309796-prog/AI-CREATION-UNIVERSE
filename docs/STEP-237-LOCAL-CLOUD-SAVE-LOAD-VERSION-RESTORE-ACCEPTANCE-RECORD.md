# WS-MICRO-237 — Complete Local/Cloud Save-Load-Version-Restore Acceptance Record

## Scope

Master-plan item: `WS-MICRO-237 — Run complete local/cloud save-load-version-restore acceptance.`

This record reviews existing local persistence, local project lifecycle, version-history, cloud project API and session-credential test coverage. It does not claim that one complete UI-driven local-and-cloud lifecycle has been executed.

## Environment and safety boundary

- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`
- Working branch: `ws-micro-140-account-session-recovery`
- Review target: source and automated-test evidence only.
- Cloud behavior is assessed through repository test fixtures/mocks, not a live Preview or Production project.
- No Production or Preview deployment was performed.
- No live customer projects, credentials, or production data were accessed or changed.
- No database migration, D1/R2 provisioning, Worker configuration, route, DNS, billing, paid service, or secret was changed.
- No main-branch update or pull-request merge was performed.

## Evidence inspected

1. `src/studio/website-autosave.js`
   - Implements current-project local persistence and restore.
   - Strips Owner Key from persisted project snapshots and local version history.
   - Provides pagehide/beforeunload flush, scheduled autosave, bounded local history snapshots (up to five entries), and project-shape validation.
2. `src/studio/cloud-project-directory.js`
   - Normalizes a bounded device-local cloud project directory (up to 50 entries).
   - Persists non-secret project metadata and discards legacy Owner Keys.
3. `src/studio/cloud-project-session-load.js`
   - Requires a verified Owner Key for the exact project in current in-memory session before cloud load.
   - Rejects malformed responses and ensures the returned editor project does not retain Owner Key.
4. `functions/api/cloud-project.js` and `tests/cloud-project.test.js`
   - Cloud API test fixture exercises project create, update, load, version history, restore and deletion-related paths, including transactional rollback behavior.
   - These tests use an in-memory D1-style fixture; they do not prove live D1 behavior or a UI-driven round trip.
5. `tests/website-studio-autosave.test.js`, `tests/website-studio-local-project-lifecycle.test.js`, `tests/website-studio-malformed-local-project.test.js`, `tests/website-studio-project-history-isolation.test.js`, `tests/website-studio-project-identity.test.js`
   - Existing focused tests cover autosave/restore helpers, local project lifecycle, malformed local data, history isolation and project identity.
6. `tests/cloud-project-directory.test.js` and `tests/cloud-project-session-load.test.js`
   - Existing focused tests cover directory normalization and session-credential-gated cloud loading.

## Acceptance matrix

| Required workflow | Available evidence | Result |
|---|---|---|
| Local autosave and reload/restore current project | Autosave helper and focused lifecycle tests exist | Logic coverage; full UI reload flow not established |
| Local named project save and reopen | Local project lifecycle tests exist | Logic coverage; full UI flow not established |
| Local version snapshot creation and restore | Bounded history helper and history-isolation tests exist | Logic coverage; full editor interaction not established |
| Corrupt local project/history recovery | Malformed-project tests and defensive helpers exist | Logic coverage |
| Owner Key exclusion from persistent local project/history | Explicit stripping helpers and isolation tests exist | Logic coverage |
| Cloud project create/save/update | Cloud API tests use an in-memory D1-style fixture | Mocked API coverage |
| Cloud version history and restore | Cloud API tests include version/restore paths | Mocked API coverage |
| Cloud directory shortcut normalization | Directory unit tests exist | Logic coverage |
| Cloud load with exact project's verified session credential | Session-load tests exist | Logic coverage |
| Cloud load failure leaves current editor state unchanged | Session loader rejects malformed response; complete UI state-preservation path not demonstrated by inspected focused tests | Partial |
| Full UI workflow: create → local save → reload → edit → local version restore | No single complete browser acceptance run evidenced by inspected files | Not verified |
| Full UI workflow: cloud create/save → reload → verify Owner Key → load → edit → save new version → restore prior version | No single complete browser acceptance run evidenced by inspected files | Not verified |
| Live Preview/Production D1 behavior | Not tested and not accessed | Not verified |

## Required follow-up to close this step

Implement and run a dedicated browser acceptance using isolated deterministic test fixtures:

1. Create a multi-page test project in the actual editor UI; edit content and confirm local autosave.
2. Reload the local app context and verify the project, page order and content are restored.
3. Save a named local copy, change its content, create a new version and restore the prior version; verify the expected content after each transition.
4. Use a mocked cloud-project API and isolated in-memory database fixture to create and save a cloud project, simulate a fresh browser session, require re-verification of the project Owner Key, and load the cloud project.
5. Edit and save a second cloud version, list versions, restore the first version, and verify project name, pages, slugs and section content.
6. Assert Owner Keys are absent from localStorage, local version history, project JSON rendered into ordinary editor state, logs and exported diagnostics.
7. Inject load, save and restore failures; verify clear feedback and that the currently open editor project is not silently replaced or corrupted.
8. Keep all requests mocked or local and isolated. Do not use a live customer project, Production D1, paid provider, or real Owner Key.

## Outcome

**PARTIAL — not accepted as complete.**

The repository contains meaningful helper, local lifecycle, identity, history-isolation, cloud API fixture and session-credential tests. However, these do not demonstrate one complete browser-driven local and cloud save/load/version/restore lifecycle, nor live provider behavior. Keep WS-MICRO-237 open until the dedicated isolated browser acceptance is implemented and successfully run.

## Non-impact statement

This record is documentation-only. No application code, test behavior, data, infrastructure, deployment, billing, or production resource was changed.
