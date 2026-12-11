# Website Studio WS-006 — Workflow State Audit

**Date:** 2 December 2026  
**Task:** WS-006 — Loading, empty, success, warning, error and recovery states  
**Branch:** `website-studio-step1-editor-accessibility`  
**Audit base:** `5a158f18ab755a71142c3ed8495cb0e72a7541d5`  
**Status:** Audit pass completed; implementation and acceptance remain OPEN.

## Scope inspected
- Active Builder: `src/WebsiteStudio.jsx` (not the disconnected WebsiteBuilderV2 prototype).
- AI generation/revision/code generation.
- Blog CMS list/save/category operations.
- Store Manager load/settings/category operations.
- Cloud save/load and publishing/release operations.
- Top-level user feedback rendering and Preview image loading.

## Findings

| Workflow | Existing source state | Gap / follow-up |
|---|---|---|
| AI generation | Loading state disables generation actions; polite live progress region; explicit error alert and retry action; success/failure messages | Verify screen-reader announcement, retry behavior, and preserve prompt after all error classes |
| Blog CMS | `blogLoading` state; success/error feedback through shared message; saved-article list already distinguishes no articles from filtered-empty; public renderer has loading and empty-search states | Added explicit polite loading announcement for the admin article list; global message live announcement was the confirmed gap |
| Store Manager | `storeLoading` state; success/error feedback; admin categories/products/orders already distinguish first-use empty from filtered-empty where filters apply | Added a polite loading announcement near the admin catalog; do not duplicate existing empty-state copy |
| Cloud project operations | `cloudLoading` state and operation-specific button labels in parts of toolbar; errors/success via shared message | Audit every save/load/version/restore path for disabled controls, cancellation, and actionable recovery |
| Publishing / rollback | Publish button label changes; pre-publish blocking report; catch feedback; release loading state and rollback confirmation | Distinguish validation-blocked, network failure, deployment failure, and successful publish with actionable recovery and announcement |
| Media | Active section image probe has checking/ready/error state | Confirm the error state is visible and provides a usable replace/retry path in the editor |
| Global feedback | `message` rendered as a plain styled `div` | No `role=status` / `aria-live` / error-specific `role=alert`; message severity is not modeled, so assistive technology may miss important updates |

## Implementation plan (do not mark WS-006 DONE yet)
1. Introduce a small shared feedback-state model (success / info / warning / error) without changing API behavior or masking existing error messages.
2. Render global feedback with appropriate accessible announcement semantics; avoid announcing every transient keystroke.
3. Add explicit empty vs filtered-empty states to Blog CMS and Store Manager admin lists.
4. Audit cloud save/load/version, inbox, export/import and publishing/release actions for loading locks, clear success/failure feedback and safe recovery.
5. Add focused regression tests for feedback semantics and empty-state distinctions.
6. Run the full test/build workflow and verify the deployed Preview in a real browser; keyboard/screen-reader/mobile acceptance remains separate.

## Evidence limits
- This is source inspection only. No interactive browser, screen-reader, touch-device or external Preview acceptance was performed in this audit.
- Existing CI result at the audit base: 276 tests passed and production build passed; this is historical evidence for that exact commit, not evidence for future changes.
- Cloudflare Preview deployment was successful for the audit base, but browser behavior was not verified.
- Production branch, Production D1, DNS, secrets and billable infrastructure were not changed.

## Exact next action
Implement the accessible shared feedback-state model and first-use/filtered-empty states under WS-006. Keep the task OPEN until tests and Preview/browser acceptance are recorded.


## Implementation checkpoint — 2 December 2026
- Shared global feedback now uses `role="status"`, `aria-live="polite"` and `aria-atomic="true"`.
- Blog CMS article list now announces its loading state.
- Store Manager catalog area now announces store-data loading.
- Existing Blog/Store empty-state distinctions were confirmed in source; no redundant empty-state feature was added.
- Source commit: `c5cb859faa4c019362b9b28abdaabd1c8f7def0e`.
- Regression test commit: `ae5e8459a92ef7f7ee544485fbdaeeaf8e2d8d98`.
- Automated workflow for this exact commit: no run/check has appeared yet; validation is PENDING, not passed.
- Browser/Preview/screen-reader/mobile acceptance remains NOT VERIFIED.


## Severity and announcement implementation — 2 December 2026
- Added pure classifier `src/studio/feedback.js` to distinguish success, info, warning and error feedback.
- Active editor now uses `role="alert"` with assertive announcement for errors; warning messages use assertive live status; success/info use polite live status. Severity is exposed as `data-feedback-severity` and the existing message text remains intact.
- Blog CMS and Store Manager loading announcements were added in the preceding implementation checkpoint.
- Helper commit: `57d9ad0eb6d16d64b67d26e9cf3fe64f030c9c3d`; source commit: `c6dacd0a7d650b573479cb6d44b6dcf38eabe0f0`; regex correctness fix: `03f66a4950cb51b0ad43e4f68b3cdad3cbc685de`.
- Regression tests updated in commit `2c6cfad23d4bca775ea36de9a9ec4327f0a215e8`.
- No workflow run/check has yet been returned for latest code commit `03f66a4950cb51b0ad43e4f68b3cdad3cbc685de`; test result is PENDING.
- Browser/Preview, keyboard, screen-reader and mobile acceptance remain NOT VERIFIED.
- WS-006 remains OPEN; continue systematic recovery coverage for cloud, inbox, import/export and publish/rollback paths.


## First CI regression findings and correction — 2 December 2026
- First CI run for code commit `03f66a4950cb51b0ad43e4f68b3cdad3cbc685de` failed: 279 passed, 2 failed out of 281.
- Failures were test expectation still requiring the previous static role/status markup, and classifier not treating plural "errors" as an error keyword.
- Updated regression assertion for severity-driven role/live semantics: test fix commit `09c8d5dc4152f11d0c257dac502bb120df04ba3f`.
- Updated classifier to recognize singular/plural error: helper fix commit `e394da9a5fa939bcb3dd4f2324cf10e7cc3cb206`.
- These fixes have been committed; a fresh CI run for latest code is not yet visible, so retest status is PENDING.


## Corrected CI evidence — 2 December 2026
- Corrected code/test commit: `09c8d5dc4152f11d0c257dac502bb120df04ba3f`.
- GitHub Actions run: `46936639785`, job `143659948740`, completed SUCCESS.
- Test result: **281 passed, 0 failed**.
- Vite production build: SUCCESS (built in 3.38s).
- Existing nonfatal chunk-size warning remains; performance work stays in the performance task/backlog.
- The Cloudflare Pages check was not present on this exact corrected code commit at verification time; Preview deployment is NOT VERIFIED.
- Browser, keyboard, screen-reader and mobile acceptance remain NOT VERIFIED.


## Contextual recovery guidance implementation — 2 December 2026
- Added `getWebsiteStudioRecoveryGuidance` in `src/studio/feedback.js` for publishing/release/rollback/domain, cloud project/version, Owner Inbox, export/import/ZIP/download, and general errors.
- Guidance is shown only for warning/error feedback and explicitly avoids asking users to disclose private Owner Keys. For uncertain publish state it directs users to check the published URL/release history before retrying.
- Helper commit: `9f44e124559545acb9fbd4c5b34bdb592f7b73b7`.
- UI commit: `70d1feb7f07d567e85763fe6526f4e5a131a2220`.
- Regression tests commit: `9042babd21ad015516194766eee86c9ca9b27020`.
- CI for this latest code/test head has not yet been checked; pending.


## Loading announcement follow-up — 2 December 2026
- Source inspection confirmed cloud project save/load/history/restore, publishing, domain management and shared-release controls already lock their relevant actions while requests are active; Owner Inbox actions also use an inbox-specific loading lock. However, these workflows exposed changing button text but did not provide a dedicated live-region announcement while the request was in progress.
- Added polite, atomic live announcements for the shared cloud/publishing/domain operation state, Owner Inbox loading/processing, and shared-release history loading.
- Source commit: `11acd8978c8918a10e5e66d3712cf07fbd5511f3`.
- Regression coverage added in `tests/website-studio-workflow-feedback.test.js`; test commit: `bbe3a3ca1e472ae59743f1bc48fa0647e4036832`.
- Prior exact-head CI for `5c12d10b1c5150ab2ed1a925235fad5f9396be20`: 282 tests passed, 0 failed; Vite build succeeded. Workflow job later completed successfully; Preview smoke step was skipped because the run was not a manual dispatch.
- Current head including the new loading announcements requires fresh CI/build and Cloudflare Preview verification. Screen-reader, keyboard, touch and browser acceptance remain NOT VERIFIED. WS-006 remains OPEN.
- Production `main`, Production D1, live deployment, DNS, secrets and billable infrastructure remain unchanged.


## 2026-12-11 — Filtered empty-state announcement validation

- Added polite, atomic live-region semantics to the dynamic no-results / first-use messages for Blog articles, Store categories, Store products and Store orders.
- The filter logic, visible wording, records and API behavior are unchanged; the change only announces the existing state when it appears.
- Regression test: `tests/website-studio-workflow-feedback.test.js` now asserts all four live regions.
- Exact source/test commit `e31b1bb9b0fad4312b0359d75f562e2422151524`: **581/581 tests passed, 0 failed; Vite build passed** (GitHub Actions run `48828872401`).
- Preview Build Check run `48828872477`: SUCCESS. Cloudflare Preview deployment `0564bfb8-caf8-422f-bb96-10db25333e1d` deployed successfully with isolated Preview D1.
- Manual browser, keyboard, touch and screen-reader acceptance remains NOT VERIFIED; this task remains OPEN. Preview Access gate / smoke-test availability must be resolved or owner-assisted browser checks recorded before acceptance.
- Production and NEXUS remain untouched; no paid resource or merge/deploy to Production.
