# WS-MICRO-141 — RLS and server-side account/project authorization acceptance

Date: 2026-12-26
Environment: isolated ACU Supabase Preview + Cloudflare Pages branch Preview + isolated D1
Status: COMPLETE for the current Preview architecture

## Scope and architecture boundary

The account identity provider is Supabase Auth. Account profiles, account-linked project ownership, and Website Studio project data are stored in the Cloudflare D1 database and accessed through Cloudflare Pages Functions. D1 is SQLite and does not support PostgreSQL Row Level Security. Therefore this step verifies PostgreSQL RLS exposure in the Supabase project and the equivalent server-side authorization boundary in the D1-backed Worker APIs. It does not claim that D1 has RLS.

## Supabase Preview database audit (read-only)

- [x] Listed tables in the exposed `public` schema: zero application tables.
- [x] Queried PostgreSQL catalogs: zero public tables, views, materialized views, or sequences.
- [x] Queried `pg_policies`: zero public-schema policies because no public application tables exist.
- [x] Checked table grants: no public application table grants/default table grants were present.
- [x] Checked `public.acu_is_current_auth_session()`: `authenticated` can execute; `anon` and `PUBLIC` cannot.
- [x] Reviewed the function body: it returns only a boolean and matches the caller's JWT `session_id` to `auth.sessions.id` and `auth.uid()`; it uses an empty `search_path`.
- [x] No Supabase schema, grants, policies, migrations, Auth settings, or production resources were changed during this audit.

### Supabase advisor findings retained transparently

- The Security Advisor reports `authenticated_security_definer_function_executable` for `public.acu_is_current_auth_session()`. This is the intentionally narrow RPC needed to read the protected `auth.sessions` table. It exposes no session data, is callable only by `authenticated`, denies `anon` and `PUBLIC`, and checks both the current user and current session. Do not remove or broaden its grants without replacing the revocation check with an equally strong design.
- The Advisor also reports leaked-password protection disabled. This pre-existing Auth setting was not changed as part of this authorization audit; no paid upgrade or configuration change was made.

## Server-side account/project authorization review

- [x] `functions/api/_platform-auth.js` validates JWT signature/algorithm, issuer, audience, authenticated role, expiry, not-before time, UUID subject, and UUID session ID.
- [x] Before authorizing a request, it calls the active-session RPC and fails closed on RPC errors; it then checks the live Supabase user and requires the returned user ID to match the JWT subject.
- [x] Account endpoints are gated to HTTPS branch Preview hostnames and `PREVIEW_DB_ISOLATED=true`; they do not accept the Production Pages hostname or shared D1.
- [x] `account/projects.js` derives ownership only from the verified token subject and binds it to `owner_user_id=?`; caller-supplied `userId` is ignored.
- [x] `account/claim-project.js` requires a verified account, validates project ID and Owner Key format, compares the stored Owner Key hash in constant time, rejects a project already linked to a different account, and uses a conditional ownership update to prevent reassignment races.
- [x] `cloud-project.js` requires the exact project Owner Key or the matching signed-in account owner; account loading is scoped by both Website ID and `owner_user_id`. A signed-in different account is rejected when a project is linked to another account. Database access uses prepared statements and bound parameters.
- [x] The existing manual Preview cross-account acceptance showed the second account's project list empty and its attempt to claim the first account's project rejected with **This website is already linked to another account.**

## Added regression coverage and CI

Two additional tests were added to `tests/account-api.test.js`:

1. Account project listing remains scoped to the verified JWT subject even when the request supplies a different `userId` query parameter.
2. A second verified account cannot transfer a project already linked to another account; the API returns HTTP 409 and does not attempt the ownership update.

GitHub Actions run: **51983735810**  
Commit: `aacc6c992c08eccf9a46d4941cfe1ec90ec96d74`

- [x] 973/973 regression tests passed; 0 failed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/accessibility, responsive, and touch checks passed.
- [x] Cloudflare Preview smoke test passed.
- [x] Workflow concluded SUCCESS.

## Completion and safety

**WS-MICRO-141: COMPLETE** for the isolated Preview architecture and the current account/project data model. Supabase RLS was not added to D1; no application tables currently exist in Supabase's public schema. The required equivalent authorization is enforced in the server-side Pages Functions and covered by automated and manual evidence.

Production/main, Production Supabase, Production D1, paid services, and unrelated projects were not changed. PR #32 remains open, draft, and unmerged. This acceptance does not authorize a Production deployment or merge.
