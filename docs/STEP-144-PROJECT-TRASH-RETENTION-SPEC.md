# WS-MICRO-144 — Project trash, restore, export/delete and retention specification

Date: 2026-12-26
Status: SPECIFICATION COMPLETE — implementation is a later task
Environment boundary: isolated Preview only; ₹0/free-tier assumptions

## 1. Goal and current behavior

Define a safe lifecycle for Website Studio projects so users can recover accidental removals, export their work, understand what is permanently deleted, and avoid losing published releases or private recovery credentials.

Current implementation already supports private JSON export/import, HTML/CSS/JS ZIP export, cloud version history/restore (up to 20 snapshots), and cloud project deletion with hosting/inbox cleanup safeguards. Current cloud deletion is a permanent delete operation; a user-facing Trash lifecycle and restore-from-trash flow are not yet specified/implemented.

No earlier explicit owner-approved trash duration, irreversible-deletion policy, or retention period was found. The proposed 30-day Trash window below is a design recommendation only and requires owner approval before implementation. Do not silently apply it to Production or existing projects.

## 2. Lifecycle states

A project should have explicit lifecycle states:

- **Active:** visible in normal My Projects and eligible for editing.
- **Trash / Pending deletion:** removed from normal project lists, marked with deletion timestamp and actor, but retained for recovery during the approved retention window.
- **Restore in progress:** project metadata and required hosting assets are being validated/restored; it is not yet presented as Active.
- **Permanently deleting:** irreversible cleanup has begun after explicit confirmation or approved retention expiry.
- **Permanently deleted:** project metadata, versions, inbox records, and associated private assets have been removed; only minimal non-sensitive audit evidence remains where legally/operationally required.

A project may not transition to permanently deleted while an active custom hostname or required hosting cleanup remains unresolved.

## 3. Proposed Trash retention policy

- Proposed default retention: **30 days** from the time the project enters Trash. This duration is not an owner-approved policy yet.
- Before implementation, confirm the retention duration, any user notification schedule, and whether a permanent-delete action is offered before expiry.
- No project is automatically deleted merely because it is inactive, unpublished, or old.
- During Trash retention, keep the project JSON, existing Owner Key hash, version snapshots, inbox ownership metadata, and required R2 release assets so a restore can recover the same project identity.
- Trash items do not count as Active projects in the normal project list, but remain visible in a dedicated Trash view to the authorized owner.
- On expiry, permanent cleanup may begin only after the cleanup process verifies ownership/retention state, acquires a per-project cleanup lock, and confirms no active domain or release operation blocks deletion.
- If cleanup fails, keep the project in a retryable pending state; never mark it permanently deleted while D1/R2 resources remain.

## 4. Restore from Trash

- Only the project owner may restore an account-linked project. Legacy/unlinked projects require the original Owner Key. A Website ID alone is never sufficient.
- Restore is allowed only before the approved retention deadline and only when the project is not already permanently deleting/deleted.
- Restore keeps the original Website ID, Owner Key hash, account owner identity, and version history; it never generates a replacement Owner Key.
- Restore validates project JSON, version metadata, hosting release manifest, R2 object presence, D1 ownership records, and custom-domain state before making the project Active.
- Restore should use an atomic D1 state transition and idempotent asset recovery; partial failures remain in a retryable state and must not expose a half-restored project.
- If an active custom hostname or incompatible hostname state exists, require the user to resolve it before public delivery resumes.
- A restore from Trash is distinct from restoring an older version: Trash restore reactivates the project; version restore creates a new current version from an existing snapshot.

## 5. Export and backup rules

### Private JSON recovery backup

- Contains the Website ID, complete editable project data, and original private Owner Key required for recovery of legacy Owner-Key-based projects.
- Must be clearly labelled **PRIVATE — CONTAINS OWNER KEY**.
- Must never be uploaded into public website assets, HTML/ZIP export, Marketplace content, analytics, or logs.
- The user is responsible for storing this file securely. Do not claim ACU has a second copy unless a real encrypted backup system exists.
- Import validates structure, size, Website ID, and presence/format of the original Owner Key. Never generate a replacement key when missing.

### Public website ZIP export

- Contains only deployable website files/assets and required public metadata.
- Must exclude Owner Keys, Owner Key hashes, Supabase tokens, API secrets, private inbox messages, account profile data, internal D1 metadata, and platform credentials.
- ZIP export must be tested after extraction and must preserve multi-page navigation and relative assets.

### Export before deletion

- Before permanent deletion, provide a clear option to download private JSON backup and public website ZIP.
- Do not block a deliberate permanent delete forever if export is declined, but require explicit confirmation that the action is irreversible and the user has had an opportunity to export.
- Export failure must not be reported as success and must not silently start permanent deletion.

## 6. Permanent deletion and hosting safety

- Permanent deletion is a separate, explicit action; moving a project to Trash is not the same as permanently deleting it.
- Require re-authentication or a fresh ownership proof for permanent deletion, plus a clear confirmation dialog identifying the project.
- Active custom hostnames must be disconnected through the provider lifecycle before project deletion. Preserve the existing fail-closed behavior: if domain schema/provider status cannot be verified, block deletion.
- Suspend public delivery before removing published assets. Never delete an old release still needed for rollback while the project is Active or within its approved Trash retention window.
- Acquire a per-project cleanup lock before removing R2 assets; block conflicting publish/rollback/delete operations while cleanup holds the lock.
- Paginate R2 deletion safely; validate tenant prefix, cursor shape, no repeated cursor, and no malformed listing. On partial R2 failure, keep a retryable state and cleanup lock as needed; do not delete D1 ownership/version records prematurely.
- Delete project data, version snapshots, inbox messages, inbox owner rows, hosting metadata, and R2 assets in a controlled retryable order only after all dependencies are safely handled.
- A failed D1 metadata deletion after successful R2 cleanup must remain retryable and must not recreate public delivery unexpectedly.
- No raw Owner Key, session token, private project content, or inbox body is written to audit logs.

## 7. Authorization and visibility

- Account-linked project Trash/restore/export/delete is authorized by the active verified account owner identity and current server-side ownership record.
- Legacy/unlinked project operations require the original Owner Key; no fallback or replacement key is permitted.
- A different account cannot list, restore, export, or delete another user's project by guessing the Website ID.
- Collaborator roles are specified separately in WS-MICRO-143; permanent delete and ownership transfer remain Owner-only in that proposed role model.
- Device-local shortcut removal is not a cloud delete or Trash operation. It removes only the shortcut on that device.
- All API operations remain behind Preview isolation until separately approved for Production.

## 8. User-facing status and failure behavior

- Show project name, Website ID, deletion date, remaining retention period, and the available restore/permanent-delete actions.
- Distinguish **Removed from this device**, **Moved to Trash**, **Restored**, **Permanent deletion queued**, **Cleanup retry required**, and **Permanently deleted**.
- Do not show "deleted" until all required D1/R2/domain/inbox cleanup is verified.
- If an active domain, missing schema, missing R2 binding, cleanup lock, malformed cursor, or partial deletion blocks cleanup, preserve the project in a recoverable state and give an actionable message.
- Network interruption must not cause duplicate cleanup, double deletion, or loss of project identity.

## 9. Later implementation acceptance checklist

- [ ] Owner can move an active cloud project to Trash without immediate destructive R2/D1 cleanup.
- [ ] Trash list is account/Owner-Key scoped and never reveals another user's projects.
- [ ] Approved retention period is configurable and displayed accurately.
- [ ] Owner can restore before expiry with the same Website ID, owner identity, Owner Key hash, and version history.
- [ ] Expired/invalid/foreign-owner restore requests fail closed.
- [ ] Private JSON backup contains the original Owner Key; public ZIP and all public outputs exclude it.
- [ ] Exported ZIP is independently extracted and validated; export failure is explicit.
- [ ] Permanent deletion requires explicit fresh owner confirmation and respects active custom-domain safeguards.
- [ ] Cleanup lock prevents concurrent publish/rollback/restore/delete races.
- [ ] R2 pagination, malformed/repeated cursors, tenant-prefix validation, partial deletion, D1 failure and retry paths are tested with test doubles.
- [ ] Inbox messages, project versions and hosting metadata are retained during Trash and removed only during verified permanent cleanup.
- [ ] Failure never reports permanent deletion while resources remain; retry resumes safely.
- [ ] No automatic inactivity deletion and no Production/real R2 cleanup occurs during Preview tests.
- [ ] User-facing status distinguishes device shortcut removal, Trash, restore and permanent deletion.

## 10. Explicit non-goals

This specification does not implement project Trash, deletion, retention timers, R2 cleanup, or database migrations. Backup retention/restore drill is WS-MICRO-145. Team roles and shared project access are WS-MICRO-143. The proposed 30-day duration must not be treated as approved until separately confirmed.

**WS-MICRO-144: SPECIFICATION COMPLETE.** No code, database schema, stored project, R2 object, domain, or Production resource was changed.
