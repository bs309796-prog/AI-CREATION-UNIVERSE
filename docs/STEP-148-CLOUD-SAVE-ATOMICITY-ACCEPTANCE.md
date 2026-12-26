# WS-MICRO-148 — Failed cloud save atomicity acceptance

Date: 2026-12-26
Status: COMPLETE — isolated D1 failure-injection test

## Verification

Existing test: `cloud save batch failure rolls back project, inbox owner and version snapshot together` in `tests/cloud-project.test.js`.

- [x] Create a valid cloud project and first version in the isolated in-memory D1 test database.
- [x] Snapshot the active project row, version list, and `website_contact_owners` row.
- [x] Inject a failure into the cloud D1 batch during a subsequent save.
- [x] Verify the API returns HTTP 500.
- [x] Verify project JSON/current version are byte-for-byte unchanged from the pre-failure snapshot.
- [x] Verify version history is unchanged; no partial snapshot is retained.
- [x] Verify inbox owner row and Owner Key hash are unchanged.
- [x] Confirm the route uses a single D1 batch for the project row, inbox owner row, and version snapshot, so a failed batch does not leave partial state.

The test is an isolated failure-injection drill; no existing Preview D1 rows or real inbox records were modified.

## CI evidence

GitHub Actions run **51985462468 SUCCESS**, commit `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`: 985/985 tests passed, build passed, Chromium keyboard/accessibility checks passed, and Cloudflare Preview smoke passed.

**WS-MICRO-148: COMPLETE.** No Production or live Preview database writes were performed.
