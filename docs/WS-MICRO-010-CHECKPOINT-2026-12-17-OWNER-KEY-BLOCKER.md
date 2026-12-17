# Website Studio STEP 010 — Operational Checkpoint (2026-12-17)

## Current state

- STEP 010: **IN PROGRESS — NOT COMPLETE**.
- Working branch: `ws-micro-010-retention-regression-tests`.
- Verified branch head before this checkpoint: `4e54da0585b397f9cb34d73366983c74a80da54a`.
- Exact-head GitHub Actions Run #2802: `50008528853`, completed **SUCCESS** on the exact branch head.
- Automated regression suite: **772 passed, 0 failed**.
- Dependency audit and Vite production build passed.
- Authenticated Preview smoke passed, including app shell, built bundle, and isolated Preview D1 API health (HTTP 200).
- The measured Website Studio gzip chunk was within the configured performance budget. This is a build artifact measurement, not Android real-device performance acceptance.

## Owner Key / Cloud Save blocker

- The current browser project identity previously shown in the user-provided screenshot was `2389da92-a03e-4040-a2d8-10a588526247`.
- Read-only inspection of the dedicated Preview D1 and shared-hosting Preview database found no Cloud Project row for that ID; Preview project/version tables were empty at the time of inspection.
- The Cloud Project server stores a hash of the Owner Key, not the original secret. The hash cannot be reversed to recover the original key.
- The first-save contract requires the original Owner Key to create the Cloud Project. Existing-project actions require the original key or a valid linked platform-account authorization.
- Therefore the present missing-key state must not be bypassed by weakening authorization or inserting an unverified owner record.
- No Owner Key, hash, private project JSON, or other secret is recorded in this document.

## Safe boundaries

- No Production merge/deployment or Production D1 mutation.
- No Cloudflare account, Access policy, secret, DNS, or Pages configuration change.
- No paid resource or API spend; budget remains ₹0.
- Nexus remains separate and untouched.

## Remaining acceptance gates

1. Establish a safe owner-authorized path to preserve/recover the current browser project content and create or reconnect its Cloud Project identity without bypassing Owner Key authorization.
2. Complete real Cloud Save/Load, version restore, and account-linked recovery acceptance.
3. Complete Blog CMS, Store Manager, Owner Inbox, Publishing, import/export, backup and restore end-to-end acceptance.
4. Complete Android browser interaction, account-switch/sign-out, accessibility and real-device performance acceptance.
5. Complete Preview-only backup/restore drill and record recovery objectives.
6. Verify repository governance and operational ownership, then perform final owner acceptance.

## Next technical action

Continue read-only diagnosis of the current Preview deployment, branch/workflow wiring, and supported recovery paths. Keep the migration helper dormant until a secure recovery design is accepted. Do not change Production or bypass owner authentication.

---
This checkpoint records verified automated evidence and known blockers only. It does not declare STEP 010 complete.


## 2026-12-17 follow-up — safe new-cloud-copy recovery option

- Added an explicit **Create New Cloud Copy (New Key)** action beside Save to Cloud in `src/WebsiteStudio.jsx`.
- The action reuses the existing `duplicateCloudProject` flow: create a fresh UUID project ID and cryptographically random Owner Key, save a separate new cloud project, and switch the editor only after the server confirms success.
- It now asks for confirmation and explains that the old cloud project is not modified, the new copy starts unpublished, and any custom-domain connection is not transferred.
- This provides a recovery route for the currently open local website content when the previous Owner Key is unavailable; it does **not** recover the old cloud project, its inbox, or its versions.
- Commit: `b9e1216cf3a854401d6405cf1c47d18ba3f319b5`.
- GitHub Actions validation Run #2804 on the exact commit: **SUCCESS**.
- Remaining acceptance: use the action in an authenticated Preview browser session, verify new cloud save + version 1 + Owner Inbox creation, confirm Owner Key display/private backup, reload and verify the key is not silently persisted, then test re-entry and load. No production merge/deploy or production D1 write was performed.

## Current status

STEP 010 remains **IN PROGRESS — NOT COMPLETE** until the remaining end-to-end cloud, Android, feature acceptance, and security gates are verified.


## 2026-12-17 follow-up — independent-copy regression coverage

- Added `tests/cloud-project.test.js` coverage for the recovery-copy contract: a second project ID and Owner Key create an independent cloud project at version 1; its Owner Key is stripped from stored project JSON; a separate Owner Inbox owner record is created; original project metadata, version history, and inbox owner remain unchanged.
- Test commit: `c7dc353fb0f3234a381101ef1e209ab5673de204`.
- GitHub Actions validation Run #2806 on the exact test commit: **SUCCESS**.
- This is server-contract regression evidence only. Browser-driven Preview acceptance of the new UI action is still outstanding.


## 2026-12-17 follow-up — recovery control guidance and validation

- Added a Tool Guide entry explaining **Create New Cloud Copy (New Key)** and explicitly noting that the original project's versions, inbox, and domain are not transferred or changed.
- Source commit: `ad191f9a6f1a66b963a74476430d711b5dc1e0cf`.
- GitHub Actions validation Run #2807 on the exact commit: **SUCCESS**.
- The previous backend regression test commit `c7dc353fb0f3234a381101ef1e209ab5673de204` also passed Run #2806.


## 2026-12-17 follow-up — authenticated Preview deployment smoke evidence

- Inspected the complete GitHub Actions job for Run #2807 (`50015788135`), on the code commit containing the recovery control and tool-guide clarification.
- All job steps completed successfully: dependency installation, npm audit, Preview Access provisioner syntax checks, regression tests, production-asset build, and deployed Preview smoke.
- Exact automated test result: **773 passed, 0 failed, 0 skipped**.
- Dependency audit: **0 vulnerabilities** at the configured high-severity threshold.
- Authenticated Preview smoke: app shell title `AI Creation Universe`, root element present, JavaScript bundle fetched, `/api/preview-health` returned HTTP 200, and the endpoint confirmed isolated Preview D1 health.
- This proves Preview app-shell/bundle/isolated-database health; it does not exercise a real user's browser session or create a Cloud Project record.
- Additional code review confirmed the new copy's Owner Key is placed in the session credential vault after successful save, while local project/shortcut persistence strips Owner Keys. The private JSON backup action serializes the active project (including its Owner Key) and warns users to keep it private.
- Run #2807 is on source commit `ad191f9a6f1a66b963a74476430d711b5dc1e0cf`; this checkpoint is documentation-only and does not change runtime code.


## 2026-12-17 follow-up — cloud-copy construction isolated and regression-tested

- Added `src/studio/cloud-project-copy.js` with validated fresh UUIDv4 and Owner Key inputs; it preserves website content while resetting publication URL, hosting provider, and domain bindings for the copy.
- Refactored `duplicateCloudProject` to use this pure helper. The active editor is still replaced only after the cloud save succeeds.
- Added `tests/cloud-project-copy.test.js` for fresh identity, preserved content, no source mutation, unpublished state, cleared custom/shared domains, and invalid-identity rejection.
- Updated the existing Website Studio source-contract tests to assert the extracted helper's behavior rather than the former inline object literal.
- GitHub Actions Run #2815 on exact source/test commit `afb6fb4643a334306078beb63522f20c29c17d3e`: **SUCCESS** — 775 passed, 0 failed, 0 skipped; dependency audit reported 0 vulnerabilities; production asset build passed; deployed Preview smoke passed (app shell, bundle, Preview D1 health).
- No production deployment or database write was performed. Browser-driven creation/download/reload acceptance remains pending.
