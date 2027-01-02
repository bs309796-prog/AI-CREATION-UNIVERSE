# WS-MICRO-187 — External database/API public-secret boundary acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE

## Public browser configuration
- Website Studio exposes only Supabase Project URL and a Supabase publishable/anon key in the browser integration panel. The UI explicitly states that the key is public and requires RLS policies.
- Public REST integration stores only an HTTPS base URL; private credentials must remain on a server/Worker secret and are not part of the browser helper configuration.
- `/api/account/config` returns only `configured`, presence flags, Supabase URL and anon key. It does not return `SUPABASE_JWT_SECRET` or service-role values.
- New Supabase `sb_publishable_` keys and legacy JWTs with `role=anon` are accepted. `sb_secret_` keys, legacy `role=service_role` JWTs, unknown roles, malformed keys and oversized values are rejected from Website Studio storage and generated public site output.
- Server-side session verification continues to read the JWT signing secret only from Worker environment configuration. No service-role key is required or exposed by the browser auth flow.
- Updated `docs/WEBSITE-STUDIO-API-INTEGRATIONS.md` remains the user-facing setup guidance: enable RLS, never use service_role/database passwords in the editor, and proxy private API credentials through a narrowly scoped server-side Worker secret.

## Regression evidence
- Added `src/studio/website-api-integrations.js` and tests for publishable/anon acceptance, service-role/secret rejection, malformed/oversized keys, editor sanitization, generated-site output, and public account config response shape.
- Exact tested feature-branch HEAD: `bb976eb19ef68632f8285b70473bf7ffd44ff0b1`.
- GitHub Actions push run `52368942475`: SUCCESS.
- GitHub Actions PR run `52368950079`: SUCCESS.
- Regression tests: **1074 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Safety
- Tests use synthetic public/secret sentinel values; no real credentials were read or recorded.
- No Supabase service-role key, database password, Worker secret, Production config or customer data was changed.
- No Production/main merge/deploy, paid service, DNS or Nexus eSports change.

**Next sequential task:** WS-MICRO-188 — verify contact forms submit to the correct isolated Owner Inbox.
