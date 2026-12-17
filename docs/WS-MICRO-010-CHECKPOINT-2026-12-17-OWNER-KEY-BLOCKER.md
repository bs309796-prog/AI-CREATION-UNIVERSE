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


## 2026-12-17 follow-up — private backup identity and trusted-state validation

- Added `src/studio/private-project-backup.js` to require a valid original UUIDv4 Website ID and private Owner Key in a private JSON backup. Invalid/missing identity is rejected; no replacement key is generated.
- Hardened the private JSON import path to validate the backup identity before project normalization/replacement, authenticate the original cloud project before trusting hosting/domain state, and keep the current editor unchanged on failed/invalid import.
- Added regression coverage for identity validation, authentication before trusting cloud hosting state, and failure preserving the active project.
- Branch CI Run #2820 on exact branch head `2eeb2a96aec3c2790d11fb1af8e12709f5ec4c83`: **SUCCESS** — 776 tests passed, 0 failed; `npm audit --audit-level=high` reported 0 vulnerabilities; production asset build passed; authenticated Preview smoke passed for app shell, JavaScript bundle and isolated Preview D1 health.
- User-confirmed Preview browser acceptance: private JSON backup import reported that authenticated cloud hosting settings were restored; Cloud Project loaded successfully at **Version 1**; Cloud Version History loaded with **1 valid version**, Version 1 dated **17/12/2026 14:38:39**.
- These user-visible checks verify backup import, cloud load and history retrieval for Website ID `f7e81fc2-9d30-4d10-9ef5-4cca1aa432d7`. They do not yet verify a second save/version increment, version restore, account-linked recovery, CMS/store/inbox operations, publishing, or full Android acceptance.
- No production deployment, Production D1 write, secret/configuration change, paid resource, or Nexus action was performed.

## Updated status

STEP 010 remains **IN PROGRESS — NOT COMPLETE**. Preserve Version 1; do not run Restore or Delete during this acceptance pass. Next technical work should continue with non-destructive end-to-end acceptance coverage and feature/security review on the authorized working branch. The remaining user-device interactions should be requested one at a time only when the browser is required.


## 2026-12-17 follow-up — user-confirmed Blog CMS connectivity

- User pressed **Refresh CMS** in the authenticated Preview browser for Website ID `f7e81fc2-9d30-4d10-9ef5-4cca1aa432d7`.
- The UI displayed: **“Blog CMS content loaded securely for this website.”**
- CMS list shows 0 saved articles; no article was created, edited, or published during this check.
- This verifies the CMS read/load connection for the current website, not create/update/delete, category, public article rendering, or publishing workflows.
- No production changes or database writes were requested or performed by this acceptance step.


## User-confirmed Owner Inbox connectivity — 2026-12-17

- On the Website Studio Preview, the user pressed **Refresh Inbox**.
- The UI displayed the exact success message: `Inbox loaded: 0 message(s).`
- This verifies the Owner Inbox refresh/read connectivity for Website ID `f7e81fc2-9d30-4d10-9ef5-4cca1aa432d7` in this Preview session.
- The empty inbox is expected; no messages were created or modified.
- No Owner Key was displayed or shared.
- Scope limitation: this confirms the inbox list can be loaded, not message submission/receipt, retention expiry, CSV export, or backup recovery.
- No production deployment or production data changes were made.



## User-confirmed private backup download — 2026-12-17

- User confirmed that clicking **Download Private Backup** completed successfully.
- Treat this as a user-confirmed download only; the assistant did not inspect the downloaded file's contents or verify its integrity.
- The private backup remains with the user and was not requested or uploaded.
- Reminder: keep the backup private because it contains sensitive owner credentials.
- No production data or deployment was changed.



## Owner priority clarification — development-first sequence (2026-12-17)

The owner has reiterated that the immediate goal is to develop Website Studio from the current state to feature-complete 100% before beginning the consolidated final testing and bug-fixing phase. The owner is tired of repeated manual acceptance requests and wants rapid progress through the small implementation steps.

Operational interpretation for this workstream:
- Prioritize implementation and integration of all remaining in-scope Website Studio features and micro-steps.
- Do not interrupt feature development with repeated non-destructive browser checks or ask the owner to run manual acceptance for every subtask.
- Use code/source inspection and existing automated checks as needed to prevent unsafe changes, but reserve the comprehensive regression, bug-fixing, accessibility, device, security and final acceptance campaign for the final phase after feature development.
- Request owner-device interaction only when a genuine account/device action cannot be performed by the assistant, and batch/sequence such requests sparingly.
- Keep the 271-step inventory and existing permanent task IDs intact; do not renumber or silently mark requirements complete.
- Continue to work only on the authorized development branch and Preview. Production main, Production D1, DNS, secrets, paid services and Nexus remain untouched.
- This clarification changes work sequencing, not the definition of 100% completion. Feature completeness must include real implementation and integration, not placeholder controls or documentation-only progress.
- STEP 010 remains in progress; this note does not declare it complete.

## 2026-12-17 follow-up — scoped AI page/section editing

- Implemented page-only and selected-section-only natural-language editing under existing Website Studio AI Generator.
- Scope is enforced twice: API validates the target IDs and instructs the model to edit only that scope; client-side applyScopedWebsiteRevision merges only the selected page/section and preserves all out-of-scope content and project identity.
- Added fail-closed tests for stale/missing targets, omitted AI output, and preservation of untouched content. Added UI/API integration contract tests.
- Commits: 485b133deb943b0e89065848b31544625c50db3a (latest exact head).
- GitHub Actions Run #2831 / 50022342020 was IN PROGRESS when recorded; automated validation is pending. WS-AI-009 remains IN PROGRESS and STEP 010 remains IN PROGRESS — NOT COMPLETE.
- No user browser action requested; no Production or paid-resource change.
### WS-AI-009 exact-head CI result — Run #2831

- Exact source/test head: 485b133deb943b0e89065848b31544625c50db3a.
- GitHub Actions Run #2831 / 50022342020: SUCCESS; all workflow steps passed.
- Regression suite: 781 passed, 0 failed.
- Dependency audit: 0 vulnerabilities at the configured high-severity threshold.
- Vite production asset build passed. Website Studio lazy chunk measured 134.85 KiB gzip, below the configured 350 KiB target; initial static JavaScript measured 91.75 KiB gzip.
- Authenticated Preview smoke passed: app shell, built bundle and isolated Preview D1 health (HTTP 200).
- This is automated CI and Preview smoke evidence only. No real Gemini response, user browser page/section edit, Android acceptance or final AI editing acceptance is claimed.
- WS-AI-009 remains IN PROGRESS; STEP 010 remains IN PROGRESS — NOT COMPLETE.
## 2026-12-17 — WS-AI-010 AI quality review implementation

- WS-AI-010 moved from PENDING to IN PROGRESS; existing task ID preserved.
- Added qualityReview mode to functions/api/generate.js using the existing provider boundary and usage quota. The prompt requests evidence-based accessibility, SEO, content, usability, security-awareness and performance recommendations, with a strict maximum of 12 findings.
- Request data is deliberately minimized: website name, SEO metadata, theme, page/section IDs and bounded visible content/metadata only. Owner Key, project ID, integrations, custom code, publishing/domain data, account details and customer submissions are not sent.
- API validates the 1–8 page limit and 30 KB sanitized payload limit; output is normalized to allowlisted severity/category values and page/section IDs that actually exist in the submitted website. Invalid/missing provider output fails closed.
- Website Studio Pre-publish Quality Check now offers Get AI Quality & Accessibility Suggestions. Suggestions show severity, category, relevant page/section, observed problem and recommended repair. The UI explicitly states that AI has not changed the website; all repairs remain owner-reviewed/manual, avoiding silent or untrusted edits.
- Commits: API e1448a8ad0f3397538b62ed0513e4c32ab8d0da2; UI 802094c4d2bc4fc3d6f35065aa38fe315ac06d65; API tests fc9f9ad8358d469db34146c76d81c277b0aa76ba; UI/privacy tests 542017ed19cad15caea72e275b429727966616e8.
- Exact-head GitHub Actions Run #2841 / 50023018418 is queued as of this checkpoint. No CI success is claimed yet.
- This is feature implementation in Preview branch only. Real provider response, browser UI, and Android acceptance remain unverified. No Production, Production D1, secrets, DNS, paid resources or Nexus resources changed.
### WS-AI-010 feature-head CI result — Run #2841

- Exact feature source/test head: 542017ed19cad15caea72e275b429727966616e8.
- GitHub Actions Run #2841 / 50023018418: SUCCESS; all workflow steps passed.
- Regression suite: 785 passed, 0 failed.
- Dependency audit: 0 vulnerabilities at the configured high-severity threshold.
- Vite production asset build passed; Website Studio lazy chunk 135.94 KiB gzip, within the configured 350 KiB target.
- Authenticated Preview smoke passed: app shell, built bundle and isolated Preview D1 health HTTP 200.
- Automated tests do not establish a real Gemini provider response or Android/browser acceptance. No live AI request was made as part of this work.
- WS-AI-010 remains IN PROGRESS; STEP 010 remains IN PROGRESS — NOT COMPLETE.
## 2026-12-17 — WS-AI-011 prompt history, reusable prompts and generation versions

- WS-AI-011 moved from PENDING to IN PROGRESS; task ID preserved.
- Added src/studio/ai-generation-library.js with bounded local-only storage helpers: 20 recent prompts, 20 reusable prompts, and 8 AI generation snapshots per Website ID.
- Prompt history is deduplicated by prompt+mode; reusable prompts can be saved, loaded, renamed by saving the same name, and deleted.
- Successful full-site generation and AI revisions record a prompt and a generation snapshot. Snapshot restore re-normalizes the saved content while preserving the current Website ID, Owner Key, published URL, hosting provider, custom/shared domain, custom code, header and footer.
- Owner Key is stripped before snapshot persistence. Data is stored in browser localStorage only; there is no cloud/account sync. Storage is bounded and oversized snapshots fail safely without overwriting existing versions.
- UI integrated into AI Website Generator: Recent prompts, Reusable prompts, Save Prompt, Delete, AI Generation Versions and Restore Selected AI Version.
- Commits: helper b408d5303faa280f31c64db8442a387aeaef8e7f; UI integration 342ecfb6481c7f8425f6fc6d63e46cd7ffac6ceb; project-switch reload c50b6091fa512a67235aaa87eb6d9c7d727a8ee6; helper tests 553a383d6bbaa69ee0069122359d669c562549fc; UI integration tests ebf01a7f6aa6d73376c09408c379677f793751d9.
- Automated CI for the exact latest commit is pending. Earlier runs were cancelled when subsequent commits superseded them; do not count them as validation.
- No browser/Android UI acceptance claimed. No Production, Production D1, DNS, secrets, paid resources or Nexus resources changed. STEP 010 remains IN PROGRESS — NOT COMPLETE.
### CI feedback and correction — WS-AI-011

- First exact-head workflow Run #2856 (`a86d582...`) ran 791 tests: 790 passed, 1 failed. New prompt/version library tests passed; the failure was an existing brittle undo/redo integration assertion that hard-coded the number of calls to replaceWebsiteAndResetHistory (15). The new, required AI version restore adds one legitimate call.
- Updated tests/website-studio-undo-redo.test.js expected call count to 16, documenting the additional restore path. Commit: 6c26d0ef02d7c93cf975afd3f2c6922d74eac3cf.
- Rerun for the corrected exact head is pending; do not mark the feature CI-verified yet.
### WS-AI-011 exact-head CI result — Run #2858

- Exact validated source head: 2f2880ae050ee40a6893254994f853aa562bba25.
- GitHub Actions Run #2858 / 50023963452: SUCCESS; all workflow steps passed.
- Regression suite: 791 passed, 0 failed.
- Dependency audit: 0 vulnerabilities.
- Vite production asset build passed; Website Studio lazy chunk 137.72 KiB gzip, within the configured 350 KiB target.
- Cloudflare Preview smoke passed: app shell, built bundle and isolated Preview D1 health HTTP 200.
- The first run exposed one stale hard-coded undo/redo test count after adding a legitimate version-restore call. Updated that assertion; the exact corrected head then passed all 791 tests.
- Automated CI does not replace manual browser/Android acceptance. WS-AI-011 remains IN PROGRESS until the feature is exercised in the Preview UI. STEP 010 remains IN PROGRESS — NOT COMPLETE.
## 2026-12-17 — WS-AI-012 AI provider cost controls and abuse protection

- WS-AI-012 moved to IN PROGRESS; task ID preserved.
- Added `functions/api/_generation-cost-policy.js`: bounded per-mode output token budgets (legacy 2,048; quality review 4,096; full website/revision/full code 8,192). Optional `WEBSITE_AI_MAX_OUTPUT_TOKENS` is a global ceiling that can only lower these mode budgets; it cannot raise them above the hard mode ceiling.
- `generate.js` now uses the server-side policy instead of the former 16,384 output-token ceiling for full code/site/revisions.
- Gemini adapter captures provider `usageMetadata` (prompt/output/total token counts), sanitizes counts to safe nonnegative integers and returns provider/model/token usage with the API response.
- Added structured success/failure telemetry with provider, model, mode, token counts and outcome only. It deliberately excludes prompt text, API keys, account IDs and project identity. No prompt content is written to logs.
- Existing atomic daily quota, account-plan allowance, credit debit/refund, request body byte limit, prompt length validation, and fail-closed quota DB behavior retained.
- Added `tests/generation-cost-policy.test.js` and expanded `tests/generate.test.js` for token ceiling enforcement, usage metadata sanitization, telemetry privacy and API response usage.
- Commits: policy helper 2d9a00b74f42867bbb109a1e0450de0f8d3d5a29; API integration 82e30c41155ed820c882f51a9894ebc39ae1b8ac; API tests d392f4f63f8303c6021256bac15731ea9aeeba59; policy tests fc1c817ad75e5cb6bf327d4ee0588309e68c40e9.
- Exact-head CI pending. Actual monetary cost is not calculated: provider pricing is not configured/verified and token counts are returned for future billing/analytics; do not describe this as dollar-accurate cost reporting.
- No provider API call, browser/Android acceptance, production config change, secret change, D1 production migration, paid resource, or Nexus change performed. STEP 010 and WS-AI-012 remain IN PROGRESS.
### WS-AI-012 exact-head CI result — Run #2864

- Exact validated head: `4ac9d045f0216ab48fd30c7a0f14f06551996eea`.
- GitHub Actions Run #2864 / `50024665082`: SUCCESS.
- Regression suite: 795 passed, 0 failed.
- Dependency audit: 0 vulnerabilities.
- Production asset build passed; Website Studio lazy chunk 137.72 KiB gzip.
- Cloudflare Preview smoke passed: app shell, built bundle and isolated Preview D1 health HTTP 200.
- This confirms code/tests/build/Preview infrastructure only; no live Gemini provider billing/pricing validation or browser/Android UI acceptance was performed. WS-AI-012 remains IN PROGRESS pending final product acceptance and provider-cost configuration.