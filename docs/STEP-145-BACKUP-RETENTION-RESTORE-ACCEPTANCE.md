# WS-MICRO-145 — Backup/version retention and isolated restore drill acceptance

Date: 2026-12-26
Status: COMPLETE — isolated application-level restore drill
Environment: read-only inventory of isolated Preview D1 + isolated in-memory D1 test harness

## 1. Retention rules verified from implementation

- `functions/api/cloud-project.js` sets `MAX_VERSIONS = 20`: a project retains its newest 20 cloud snapshots.
- The same handler caps one project JSON payload at `MAX_PROJECT_BYTES = 1500 * 1024` bytes (1.5 MiB).
- A cloud save advances `current_version`, stores a snapshot, then prunes versions at or below `current_version - MAX_VERSIONS` inside the same D1 batch.
- A version restore creates a new latest version; it does not roll the version counter backward.
- Private JSON recovery backups are user-downloaded files. The app does not claim to keep a second server-side copy of those files. The 20-entry limit applies to cloud project version snapshots, not to a separate private-backup archive.

## 2. Existing automated retention tests reviewed

- [x] `cloud saves advance versions atomically and retain only the newest 20 snapshots`: after 22 saves, current version is 22 and retained snapshots are exactly versions 3–22.
- [x] `cloud restore at the retention boundary creates a new latest snapshot and keeps 20 versions`: after 22 saves, restoring version 3 creates version 23 and leaves exactly versions 4–23.
- [x] `cloud version history and restore create a new version`: restoring version 1 returns the original saved content as a new version 3 and updates the associated inbox site name.
- [x] Concurrent save/restore regression tests verify that each request reports the version produced by its own atomic D1 batch.

## 3. New isolated restore drill

Added `isolated backup restore drill preserves project identity and Owner Key while restoring a snapshot as a new version` to `tests/cloud-project.test.js`.

The drill uses a fresh in-memory D1 test double, not an existing user's Preview project:

1. Save the original project as version 1.
2. Save changed content as version 2.
3. Restore version 1 through the real `onRequestPost` cloud-project handler.
4. Verify HTTP 200, `restoredFrom=1`, and new current version 3.
5. Verify the original project content is active again.
6. Verify the project Owner Key hash is unchanged and the response contains no raw Owner Key.
7. Verify version snapshots 1, 2, and 3 remain available.

This is an isolated application-level restore drill. It does not claim a live D1 Time Travel/database-level restore was performed.

## 4. Read-only isolated Preview D1 inventory

Queried the isolated `acu-website-studio-preview-db` through the Cloudflare D1 API using SELECT-only statements:

- [x] Confirmed the Website Studio cloud-project and version tables exist.
- [x] Confirmed 27 D1 migrations are recorded.
- [x] Confirmed the Preview database contains 2 project rows and 2 version rows; the highest current snapshot count for any one project is 1.
- [x] No project IDs, Owner Key hashes, project JSON, emails, or customer content were selected or recorded.
- [x] No INSERT, UPDATE, DELETE, DDL, migration, R2 operation, or Time Travel restore was executed. The two existing Preview projects and their snapshots were left untouched.

The low current snapshot count is an inventory observation, not proof that the 20-version cap has been reached in live data. The cap is verified by the isolated regression tests above.

## 5. CI validation

GitHub Actions run: **51984291771**  
Commit: `b19f6b806b8ce39e3504ef85d7dd5662dbb37aa3`

- [x] 974/974 regression tests passed; 0 failed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/accessibility, responsive, and touch checks passed.
- [x] Cloudflare Preview smoke step passed.
- [x] Workflow concluded SUCCESS.

## 6. Completion and safety

**WS-MICRO-145: COMPLETE** for the 20-version cloud snapshot retention rule and isolated application-level restore behavior. A live D1 Time Travel restore was intentionally not run: the Preview D1 already contains two existing test projects, and restoring the whole database would risk rolling back unrelated Preview state. No new D1 database was created.

Production D1, Production Supabase, main branch, R2 objects, custom domains, paid services, and unrelated projects were not changed. PR #32 remains open, draft, and unmerged.
