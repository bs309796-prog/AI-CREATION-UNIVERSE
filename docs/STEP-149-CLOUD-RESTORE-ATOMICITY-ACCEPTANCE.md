# WS-MICRO-149 — Failed cloud restore atomicity acceptance

Date: 2026-12-26
Status: COMPLETE — isolated D1 failure-injection test

## Verification

Existing test: `cloud restore batch failure rolls back project, inbox owner and version snapshot together` in `tests/cloud-project.test.js`.

- [x] Create a valid cloud project and two version snapshots in the isolated in-memory D1 test database.
- [x] Snapshot the active project row, version list, and `website_contact_owners` row.
- [x] Inject a failure after the restore's project UPDATE but before its inbox-owner update inside the D1 batch.
- [x] Verify the API returns HTTP 500.
- [x] Verify active project JSON/current version remains unchanged.
- [x] Verify both prior version snapshots remain unchanged and no partial restored snapshot is retained.
- [x] Verify inbox owner metadata and Owner Key hash remain unchanged.
- [x] Confirm restore updates the project, inbox-owner metadata, and new version snapshot atomically through one D1 batch.

The test is an isolated failure-injection drill; no existing Preview D1 rows or real inbox records were modified.

## CI evidence

GitHub Actions run **51985462468 SUCCESS**, commit `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`: 985/985 tests passed, build passed, Chromium keyboard/accessibility checks passed, and Cloudflare Preview smoke passed.

**WS-MICRO-149: COMPLETE.** No Production or live Preview database writes were performed.
