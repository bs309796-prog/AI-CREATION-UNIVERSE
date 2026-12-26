# WS-MICRO-142 — Cross-device account-wide Website Studio project sync specification

Date: 2026-12-26
Status: SPECIFICATION COMPLETE — implementation is a later step
Environment boundary: isolated Preview only; ₹0/free-tier assumptions

## 1. Goal

Define how a verified ACU account can discover and reopen its own cloud-saved Website Studio projects from another browser/device, without treating the device-local shortcut index as the account directory and without synchronizing private Website Owner Keys.

This step is specification only. It does not implement a new sync worker, background polling, cross-studio sync, collaboration, team sharing, trash/retention, billing, or Production behavior.

## 2. Current implementation findings

- Supabase Auth supplies the account identity. The stable authorization subject is the verified JWT `sub`.
- Cloudflare D1 stores Website Studio project rows. `website_cloud_projects.owner_user_id` associates a project with an ACU account; `migrations/0016_platform_accounts_and_usage.sql` adds the column and account index.
- `GET /api/account/projects` returns up to 100 projects for the authenticated `owner_user_id`, with project ID, name, version, and timestamps. It is already server-side account scoped.
- `POST /api/cloud-project` action `account_load` loads a project only when both the project ID and authenticated account owner match.
- `PlatformAccount.jsx` renders an account-wide project list, but the current project cards are read-only and do not expose an Open action.
- `WebsiteStudio.jsx` has a consumer for a one-time `acu-open-account-project-id` marker and calls `account_load`; the current My Account list does not wire an Open action into that consumer.
- Website Studio's `acu-website-cloud-project-index` is explicitly a device-local directory. It stores project IDs/display metadata only, not Owner Keys, and is not synced across devices.
- Legacy/unlinked cloud projects can be linked once using Website ID + original Owner Key. The Owner Key is verified server-side and is not saved by the account-link form.

## 3. Source of truth and identity rules

1. The account-wide directory source of truth is D1 rows where `owner_user_id = authenticated Supabase JWT sub`.
2. The client must never send an authoritative `owner_user_id` or select another user's identity. The Worker derives it only from the validated active session.
3. A Website ID is a locator, not an authorization credential. A project ID alone must never permit listing, reading, saving, restoring, renaming, or deleting a project.
4. A project linked to an account is accessible through that same account's valid active session. A different account must be denied even if it knows the Website ID.
5. An unlinked legacy project remains Owner-Key protected until the owner explicitly links it to an account.
6. Account linking is a one-time ownership transition. It must not silently transfer an already-linked project to another account.

## 4. Two separate directories — never merge their trust models

### Account-wide My Cloud Projects

- Server-backed list fetched after sign-in and on explicit Refresh.
- Visible on every device after signing into the same account.
- Contains only metadata: Website ID, project name, current version, created/updated timestamps, and safe display status.
- Uses `Cache-Control: no-store`; do not persist the authoritative list as a shared or cross-account local cache.
- Project open uses the account-authorized `account_load` action and does not require or return an Owner Key.

### Device-local My Cloud Projects on This Device

- Remains a convenience index for projects remembered on this browser/device.
- Stores only Website ID and safe display metadata; never store Owner Keys, session tokens, or project contents in this index.
- Is not uploaded, merged into the account directory, or treated as proof of ownership.
- Opening an unlinked/legacy project still requires the original Owner Key to be re-verified for the current browser session.
- Forgetting a local shortcut removes only that device's entry, not the server project.

## 5. Intended cross-device user flow

1. User signs in on Device A with the same ACU account used for project ownership.
2. Website Studio cloud save associates the project with `owner_user_id` only when the account is verified and the project is not already owned by another account.
3. User opens ACU on Device B and signs in to the same account.
4. My Account fetches `/api/account/projects` with the current Bearer token and displays the server-backed account directory.
5. User selects **Open in Website Studio** on a project.
6. The UI passes only the non-secret Website ID through one-time same-tab navigation state (preferred) or a short-lived `sessionStorage` handoff that is removed immediately after consumption. Do not put credentials in a URL.
7. Website Studio calls `/api/cloud-project` with `action: account_load` and the active account Bearer token.
8. The Worker validates the active Supabase session and matches `project_id` plus `owner_user_id`; it returns the saved project and version without any Owner Key.
9. The editor loads the project only after the server confirms authorization. If the current editor contains unsaved changes, require an explicit keep/discard decision before replacing it.
10. Saving from Device B updates the same cloud project identity and creates a new version; Device A sees the new version after Refresh/reopen.

## 6. Versioning, stale state, and failure behavior

- The server's current version is authoritative; local shortcut timestamps are display hints only.
- Future save requests should include the version the editor last loaded (`expectedVersion`). If the cloud version changed on another device, return HTTP 409 with a safe conflict response; do not silently overwrite newer cloud content.
- A conflict UI should offer reload latest, keep local copy as a new project, or export a private backup. It must not auto-merge arbitrary project JSON.
- Opening a project must not overwrite a dirty local editor silently.
- Network/offline failures leave the current local editor untouched and clearly report that cloud data could not be refreshed.
- Use bounded pagination/cursors for account directories beyond the current 100-row limit; never switch to an unbounded query.
- Invalid, missing, deleted, or no-longer-owned projects fail closed (401/403/404 as appropriate) and are not added to the device-local index as successfully opened.

## 7. Secret and privacy invariants

- Never store Owner Keys in localStorage, sessionStorage, IndexedDB, browser history, URL query/hash, logs, analytics, or account-directory responses.
- Owner Keys may exist only in the current editor's in-memory credential vault after verification; the user's private JSON recovery backup may contain the key and must be clearly marked private.
- The account-wide project list must not expose Owner Key hashes, project JSON, contact messages, private API credentials, or another account's records.
- Do not trust `user_metadata`, caller-supplied email, project ID, or local index membership for authorization.
- All API reads and writes use authenticated server-side checks, parameterized D1 statements, no-store responses, and the Preview database isolation gate.
- No background synchronization should transmit local-only projects or private website content without a user action.

## 8. Implementation acceptance checklist for the later sync implementation

- [ ] Same account on a second clean browser/device lists its account-linked projects from the server.
- [ ] Selecting a project opens the latest cloud snapshot without requiring an Owner Key for an already account-linked project.
- [ ] A different account cannot list, open, or mutate the project by guessing its Website ID.
- [ ] Caller-supplied `userId` / `owner_user_id` cannot change the account scope.
- [ ] Legacy unlinked projects remain absent from the account directory until explicitly claimed with the original Owner Key.
- [ ] Device-local shortcut index remains device-only and metadata-only.
- [ ] Owner Key and Supabase tokens are absent from browser persistent storage, URLs, account list responses, and logs.
- [ ] Dirty-editor replacement requires explicit confirmation.
- [ ] Stale-version save returns a conflict and never silently overwrites a newer version.
- [ ] Account directory pagination handles more than 100 projects safely.
- [ ] Logout/session revocation clears account directory UI and prevents subsequent account API access.
- [ ] Automated tests cover two accounts, two browser contexts, direct API authorization, version conflict, pagination, and secret redaction.
- [ ] All implementation and acceptance testing stays in isolated Preview; no paid service or Production deployment.

## 9. Explicit non-goals

Team roles/sharing/revocation are WS-MICRO-143. Project trash/restore/deletion retention is WS-MICRO-144. Backup retention drills are WS-MICRO-145. This specification does not implement those lifecycles.

**WS-MICRO-142: SPECIFICATION COMPLETE.** Implementation acceptance checklist remains open for its future implementation task. No code behavior, database schema, secrets, or Production resources were changed in this specification step.
