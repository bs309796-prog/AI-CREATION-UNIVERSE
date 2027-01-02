# WS-MICRO-143 — Team roles, project permissions, sharing and revocation specification

Date: 2026-12-26
Status: SPECIFICATION COMPLETE — implementation is a later task
Environment boundary: isolated Preview only; ₹0/free-tier assumptions

## 1. Goal and default security posture

Define a least-privilege team-access model for future Website Studio collaboration. Projects remain private to their owner unless the owner explicitly invites another verified ACU account. No public sharing links, anonymous guest access, or implicit access through possession of a Website ID.

No earlier owner-approved role matrix or invitation policy was found in the available project decisions. The role matrix below is therefore a proposed secure baseline for later implementation, not a claim that collaboration is already enabled or an owner-approved production policy.

## 2. Roles

Each project has one immutable current owner identity and zero or more active memberships.

| Capability | Owner | Admin | Editor | Viewer |
|---|---:|---:|---:|---:|
| View project and preview | Yes | Yes | Yes | Yes |
| Edit content and save new versions | Yes | Yes | Yes | No |
| View version history | Yes | Yes | Yes | No |
| Restore an older version | Yes | Yes | No | No |
| Publish/update the site | Yes | Yes | No | No |
| Manage project members | Yes | Limited | No | No |
| Invite Admin role | Yes | No | No | No |
| Change security/domain settings | Yes | No | No | No |
| Delete project / transfer ownership | Yes | No | No | No |
| Access billing or account credentials | No project role grants this | No | No | No |

Admin may invite/remove Editors and Viewers, and may change Editor/Viewer roles. Only the Owner may grant/revoke Admin, transfer ownership, change security/domain settings, or delete the project. A project role never grants access to the user's ACU account, other projects, subscription, credits, private Owner Key, or personal profile.

## 3. Membership and invitation lifecycle

1. Projects are private by default. Membership is created only by an explicit owner/admin invitation and acceptance.
2. Invitations target a specific verified ACU account identity; matching a display name or knowing a Website ID is insufficient.
3. Invitation records store a hash of a high-entropy, single-use token, not the raw token. Tokens expire after a short bounded period (proposed 24 hours), are invalidated on revocation, and are bound to one project, one intended email/account, and one role.
4. Invitation acceptance requires an authenticated, active, email-verified Supabase session whose current account identity matches the invitation target.
5. Admin invitations can only be issued by the Owner. Admins cannot invite another Admin or change the Owner.
6. Re-sending an invitation invalidates the previous unused token. Acceptance is atomic and single-use; concurrent accepts cannot create duplicate memberships.
7. No email delivery provider or paid service is assumed. A later implementation may use a secure copyable invitation link for the owner/admin to share manually, but the link is still a one-time, expiring, account-bound invitation—not a public project link.
8. Declined, expired, revoked, and accepted invitations have explicit states and safe user-facing messages.

## 4. Authorization model

- Authorization is evaluated server-side on every project API operation. Never trust client role labels, user metadata, localStorage, a Website ID, or a client-supplied `owner_user_id`.
- Resolve access from the validated active account identity plus current D1 owner/membership records. Do not rely on stale role claims embedded in JWTs.
- Owner access is based on the immutable project owner identity. Non-owner access requires an active membership row with the required permission.
- Use prepared statements, bound parameters, strict project/role validation, no-store responses, and fail-closed behavior when membership data cannot be read.
- Every route—load, save, history, restore, rename, publish, domain management, export, inbox, and delete—must use the same centralized authorization policy. No route may accidentally bypass it.
- Account-wide My Projects shows projects the user owns and projects shared with them, with a clear **Owned by me** / **Shared with me** distinction. The device-local shortcut index remains separate and is not an authorization source.
- PostgreSQL RLS is not available for D1. If a future feature stores collaboration data in Supabase Postgres, enable RLS on exposed tables with explicit owner/member policies and least-privilege grants before exposing them.

## 5. Revocation and ownership lifecycle

- Owner/admin membership removal or role downgrade takes effect on the next server request; every request re-reads current membership rather than trusting cached JWT role claims.
- Revoke outstanding invitations and prevent further acceptance immediately.
- Clear the affected user's local account-project directory/editor state after a 401/403 or membership revocation notification; do not delete the underlying project.
- Existing published public websites are a separate delivery surface: revoking editor access must not silently unpublish the public site. Only an authorized Owner/Admin publish or suspension action changes public delivery.
- A project always has exactly one Owner. Owner transfer is a separate explicit, re-authenticated action: current Owner selects an existing verified member, confirms the transfer, and the server atomically changes owner identity and demotes/promotes roles. The former Owner loses Owner-only capabilities immediately.
- Prevent removing/demoting the last Owner. Prevent Admins from removing or demoting the Owner or another Admin.
- Keep a bounded, append-only audit trail for invitation creation/acceptance/revocation, role changes, member removal, and ownership transfer. Record actor, target account ID, project ID, action, timestamp, and outcome only; never log invitation tokens, Owner Keys, session tokens, website content, or customer messages.

## 6. Privacy and security invariants

- No public-by-default projects, anonymous editing, or reusable bearer share links.
- No Owner Key or Supabase access/refresh token is shared with collaborators or stored in membership records.
- A collaborator receives only project capabilities allowed by their role; no account-wide access or access to unrelated projects.
- Account IDs and roles are never accepted from user-editable metadata.
- Invitation tokens are single-use, short-lived, hashed at rest, rate-limited, and bound to intended identity/project/role.
- Membership lookup outages fail closed; stale local UI never overrides server authorization.
- Changes are preview-only until the owner explicitly approves a separate Production rollout.

## 7. Later implementation acceptance checklist

- [ ] Owner can invite a verified ACU account to one project with a selected allowed role.
- [ ] Invite token is high-entropy, hashed at rest, single-use, expiring, project-bound and account-bound.
- [ ] Wrong account, unverified account, expired token, revoked token, reused token and malformed token are rejected.
- [ ] Role matrix is enforced on every API route, including direct requests that bypass the UI.
- [ ] Admin cannot grant Admin, transfer ownership, delete the project, or change protected security/domain settings.
- [ ] Editor can edit/save but cannot publish, restore, manage members, delete, or transfer.
- [ ] Viewer is read-only and cannot retrieve private backup/Owner Key or mutate project state.
- [ ] Revocation/demotion takes effect on the next API request, including existing browser sessions.
- [ ] Former Owner loses Owner-only access after confirmed ownership transfer; exactly one Owner remains.
- [ ] Shared-with-me and owned-by-me project lists are correctly scoped across two accounts/devices.
- [ ] No member can enumerate or access projects without ownership or active membership.
- [ ] Audit trail contains no tokens, Owner Keys, website content, or personal secrets.
- [ ] All tests run in isolated Preview with no paid invitation/email dependency and no Production writes.

## 8. Explicit non-goals

This document specifies roles and project access only. It does not implement collaboration, invitation delivery, project sync, billing, organization workspaces, or public sharing. Cross-device account directory specification is WS-MICRO-142. Project trash/restore/retention is WS-MICRO-144.

**WS-MICRO-143: SPECIFICATION COMPLETE.** No code, database schema, membership records, secrets, or Production resources were changed.
