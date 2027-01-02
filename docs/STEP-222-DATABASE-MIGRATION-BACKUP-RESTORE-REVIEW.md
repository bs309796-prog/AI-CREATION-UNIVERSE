# Step 222 — Database Migration, Backup and Restore Drill Review

**Date:** 2027-01-02  
**Scope:** Read-only review of the Website Studio Feature Branch `ws-micro-140-account-session-recovery`. This review does not run migrations or touch Production/Preview database records.

## Evidence reviewed

- `wrangler.jsonc` and `tests/d1-migration-environment-isolation.test.js`
- Versioned migrations `migrations/0001_website_contact.sql` through `migrations/0021_website_store_payment_webhook_events.sql`
- `scripts/provision-preview-d1.mjs` (as referenced by the isolation test)
- `tests/cloud-project.test.js` and `tests/website-studio-json-backup-roundtrip.test.js`
- `docs/STEP-145-BACKUP-RETENTION-RESTORE-ACCEPTANCE.md`
- `docs/STEP-184-BACKUP-CUSTOMER-DELETION-ACCEPTANCE.md`
- `docs/STEP-191-PREVIEW-PRODUCTION-D1-MIGRATION-SEPARATION-ACCEPTANCE.md`

## Controls verified from repository evidence

1. **Separate database identities:** Wrangler declares Production `acu-main-db` and Preview `acu-website-studio-preview-db` with distinct database IDs. Preview alone sets `PREVIEW_DB_ISOLATED=true`.
2. **Preview provisioning guardrails:** the existing provisioning design checks the Preview database ID against Production, uses a temporary Preview-only Wrangler config, verifies the Production Pages binding before/after, and is gated to the designated provisioning branch with Cloudflare credentials. Feature-branch validation does not provision or migrate databases.
3. **Versioned migration files:** 21 numbered SQL migration files are present (0001–0021). The existing automated test verifies unique, ascending numeric prefixes. The reviewed test does not establish that all migrations are contiguous, reversible, or successfully applied to a clean database in the current CI run.
4. **Atomic cloud project changes:** cloud save/restore tests exercise D1 batch rollback boundaries for project, inbox-owner and version-snapshot updates. Invalid or mismatched snapshots are rejected without changing the active project.
5. **Application-level version recovery:** cloud project history retains the newest 20 snapshots; restore creates a new latest version rather than rewinding the counter. Tests cover retention boundary, restore, and failure rollback.
6. **Private project backup:** private JSON backup round-trip tests preserve the nested project object and reject malformed/unsupported input; size limit is 10 MiB. This is a user-held project recovery file, not a server-side D1 backup.
7. **Earlier isolated restore drill:** Step 145 documents a restore through the real cloud-project handler using an in-memory D1 test double, preserving project identity and Owner Key hash. It is not a database-level D1 restore.
8. **Preview inventory:** Step 145 documents SELECT-only inspection of the isolated Preview D1 migration history and table counts. No records were selected or changed. This is historical inventory evidence, not a current live backup/restore proof.

## Gaps / unverified controls

- No repository evidence in the reviewed files establishes a scheduled, automated D1 backup export with retention, encryption, access control and restore-point inventory.
- No current D1 Time Travel restore or backup-import restore drill was performed or evidenced. The isolated application-level project snapshot test does not prove whole-database recoverability.
- No clean-database end-to-end migration rehearsal for all 21 migrations was evidenced in the reviewed CI workflow. The migration test checks filename prefix ordering/uniqueness and environment separation, not schema application success, data compatibility, or rollback.
- No explicit down-migration/rollback scripts or tested forward-fix procedure were verified. SQLite/D1 schema changes may not be safely reversible by simply undoing SQL.
- No documented pre-migration backup gate, approval, maintenance window, post-migration schema/data verification, or abort criteria was found in the reviewed material.
- No measured recovery point objective (RPO), recovery time objective (RTO), backup retention schedule, or owner/access policy was verified for the D1 database as a whole.
- R2 release recovery, Supabase Auth/profile recovery, and coordinated D1/R2/identity restoration have not been demonstrated as one consistent recovery exercise.
- Production migration application must remain a separately reviewed and explicitly approved operation. Preview CI or Preview provisioning is not authorization to migrate Production.

## Recommended safe acceptance gates

1. Add a CI job that creates a disposable local D1 database, applies every migration from an empty state, and verifies expected schema and migration history. Keep it isolated from Cloudflare remote databases.
2. Add migration compatibility checks for existing data and document forward-fix/rollback strategy per migration; do not assume every D1 migration can be reversed.
3. Document backup owner, schedule, retention, encryption, access controls, restore-point verification and evidence location without exposing customer data.
4. Run a restore drill only against a newly created disposable database or an explicitly approved isolated Preview clone; never overwrite the existing Preview DB or Production DB for testing.
5. Verify restored schema, migration history, representative synthetic tenant rows, indexes, foreign-key behavior, and application health. Record elapsed restore time and achieved recovery point.
6. Define RPO/RTO and a separately approved Production change checklist before any Production migration or recovery.

## Acceptance

**PARTIAL — migration isolation and application-level project snapshot recovery are supported by tests and prior evidence, but full D1 backup/restore, clean migration rehearsal, and database disaster-recovery readiness are not verified.**

No migration command was run. No D1 data or schema was changed. No Production or Preview binding, R2 object, Supabase resource, credential, domain, paid service, main branch, or unrelated project was modified. PR #32 remains open, draft and unmerged.

**Next sequential task:** WS-MICRO-223 — operational runbooks review.
