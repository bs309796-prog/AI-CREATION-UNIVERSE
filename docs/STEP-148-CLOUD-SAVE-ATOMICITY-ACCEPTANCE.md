# WS-MICRO-148 — Cloud save atomicity acceptance

Date: 2026-12-26
Status: COMPLETE — failure-injection regression acceptance
Environment: in-memory D1 batch test double + branch Preview CI; no live D1 writes

## Transaction boundary reviewed

The cloud save handler in `functions/api/cloud-project.js` groups these statements into one D1 `batch()`:

1. Insert a new project row or update the existing project row/version counter.
2. Insert/update the corresponding `website_contact_owners` row and Owner Key hash.
3. Insert the new `website_cloud_project_versions` snapshot.
4. Prune snapshots older than the 20-version retention window.

The API reads the version returned by the first batch statement and does not report a successful save unless it can confirm that version.

## Failure injection coverage added

The test double snapshots the project, version, inbox-owner, inbox-message, and hosting maps before each batch. It injects a failure at a selected statement and restores every map to its pre-batch state, modeling D1 batch atomicity.

- [x] New-project creation: injected failures after statement 1, 2 and 3; each response is HTTP 500 and leaves no project row, inbox owner row, or version snapshot.
- [x] Existing-project update: injected failures after statement 1, 2 and 3; each response is HTTP 500 and leaves the original project JSON/name/version, inbox owner/hash, and complete version history unchanged.
- [x] Existing restore failure regression remains in place: a restore batch failure rolls back project JSON, inbox owner and version snapshots together.
- [x] Existing successful save tests continue to verify first version creation, subsequent version increments, Owner Key hashing, inbox owner creation and 20-version pruning.
- [x] No failure response is reported as a successful cloud save.

The failure-injection tests cover every point after the first, second and third statements of the four-statement save batch. They do not perform writes against the live Preview D1.

## CI validation

GitHub Actions run: **51985741554**  
Commit: `eacbcd666a87e381d6d13ace148bc64e02a9b4b9`

- [x] **986/986 regression tests passed; 0 failed.**
- [x] Preview Access provisioner syntax check passed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/focus-order verification passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle, and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Completion and safety

**WS-MICRO-148: COMPLETE** for cloud save atomicity at project, inbox-owner and version-record boundaries, under the isolated failure-injection test harness. The tests model rollback behavior and verify the Worker submits the complete save as one D1 batch; they do not claim a destructive live-database failure drill.

Production/main, live Preview project rows, inbox messages, R2 assets, custom domains, paid services, and unrelated projects were not changed. PR #32 remains open, draft, and unmerged.
