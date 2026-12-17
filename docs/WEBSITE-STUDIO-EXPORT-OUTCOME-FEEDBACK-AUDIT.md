# Website Studio — Export Outcome Feedback Audit

**Micro-step:** WS-MICRO-030  
**Date:** 17 December 2026  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Working branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** Source/test audit only. No application source or user data changed.

## Outcome

Export initiation, visible success/error messages, diagnostics, and temporary download-resource cleanup were inspected for the main Website ZIP, private JSON backup, reusable-component package, Store CSV exports, and Owner Inbox CSV export.

## Findings

| Export path | Success feedback | Failure feedback / diagnostics | Cancellation |
|---|---|---|---|
| Website ZIP | Visible success message after ZIP generation and download helper returns; emits `website_export:success`. | Generation/helper exceptions show a visible error and emit `website_export:error`. A security-blocked export shows a blocking message but returns without a dedicated `blocked` diagnostic. | Browser save-dialog cancellation/completion is not observable through the current anchor-download API. |
| Private project JSON (main editor) | Visible private-backup message; emits `website_export:success`. | Catches synchronous serialization/download initiation errors, shows recovery message and emits `website_export:error`. | Browser cancellation cannot be detected. |
| Private backup (Owner Inbox area) | Visible message after download helper returns; emits success diagnostic. | Catches errors and emits error diagnostic. | Browser cancellation cannot be detected. |
| Reusable-component JSON | Visible success message; package intentionally contains section data only, not project credentials. | Catches errors and displays message. No matching `website_export` diagnostic is emitted. | Browser cancellation cannot be detected. |
| Store orders/products/categories CSV | Visible success message after download helper returns. | No local try/catch or export diagnostic; synchronous Blob/helper failures may escape without export-specific feedback. | Browser cancellation cannot be detected. |
| Owner Inbox CSV | Visible success message, including a warning when the 5,000-message cap leaves older records; loading state is cleared in `finally`. | Fetch/build/download exceptions are caught and shown. No `website_export` diagnostic is emitted. | Browser cancellation cannot be detected. |

## Download lifecycle and test evidence

- `src/studio/zip-download.js` creates an object URL, attaches a temporary anchor, invokes its click, removes the anchor, and schedules URL revocation after 60 seconds. If scheduling fails, it revokes immediately.
- `tests/zip-download.test.js` covers successful initiation, click exceptions, anchor creation/attachment failures, and cleanup-scheduler failure. These are helper-level tests, not proof that a browser actually saved a file.
- `tests/private-backup-export.test.js` asserts that the Owner Inbox private-backup handler reports success only after the helper call and does not claim success in its error handler.
- `tests/website-store-admin-filter.test.js` covers CSV content/formatting and spreadsheet-formula neutralization, not download feedback.
- Owner Inbox CSV uses its own object-URL/anchor code. The anchor is appended before the inner try/finally that removes the anchor and revokes the URL; if `appendChild` itself throws, that cleanup block is not entered. This is a narrow cleanup gap to address with focused regression coverage.
- Reusable-component and Store CSV exports do not currently emit the same sanitized export diagnostics as the main ZIP/private JSON paths.

## Accurate cancellation boundary

The browser's native download UI does not report whether a user later cancels, saves, or fails to save the file to the device. Current success messages therefore mean the app successfully generated the Blob and initiated the browser download—not that the file is confirmed saved. Do not add or claim a browser-download `cancelled` outcome unless a supported download mechanism can actually observe it.

## Follow-up gaps recorded

1. Add consistent, sanitized export diagnostics for reusable-component, Store CSV, and Owner Inbox CSV paths.
2. Record the Website ZIP security gate as a distinct blocked outcome.
3. Put Owner Inbox CSV object-URL cleanup around every operation after URL creation, including anchor attachment failure.
4. Consider wording all current download success messages as “download started” where appropriate, since file persistence is not observable.
5. Add focused regression tests for the above. Physical Android/desktop download acceptance remains part of final device validation.

## Completion boundary

**WS-MICRO-030 audit deliverable: complete.** This does not mark export feature tasks as DONE, and does not claim browser/device download acceptance. No tests were executed in this documentation-only audit; cited test files were inspected.

No Production/main merge or deployment, D1 write, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was touched.

**Next micro-step:** WS-MICRO-031 — Verify publish/update progress, outcome and safe failure messaging.
