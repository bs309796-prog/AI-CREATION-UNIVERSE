# ACU Master Technical Audit — Checkpoint 038
Date: 14 December 2026
Source branch: `website-studio-step1-editor-accessibility`, reviewed HEAD `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`

## Scope
- `functions/api/_platform-auth.js` full authentication helper.
- `functions/api/account/me.js`, `account/projects.js`, `billing/plans.js`.
- `tests/account-api.test.js`, `tests/billing-plans.test.js` cross-checked against handler behavior.

## Findings
1. Platform auth accepts HS256 only when `SUPABASE_JWT_SECRET` is configured, or ES256/RS256 with a matching JWKS key. It verifies signature, exact issuer, authenticated audience, authenticated role, expiry, and UUID-like subject. Access token length is bounded 80–16,384 chars.
2. JWKS is cached in module memory for five minutes. There is no explicit forced refresh/retry when a cached JWKS no longer contains a rotated `kid`; a newly rotated key can cause temporary auth failures until cache expiry.
3. Public config returns only Supabase URL and anon key when both are present; private JWT secret is not returned. Config endpoint currently reports configured=false if either public value is missing.
4. `getPlatformUser` returns null if Authorization is absent; malformed non-Bearer authorization throws 401. Email verification is derived from `email_confirmed_at` or `email_verified`.
5. Account profile GET performs an UPSERT on every successful request (write-on-read), updating email verification and timestamp; this is confirmed as a write side effect, not read-only.
6. Profile display name only updates from metadata when stored display_name is empty; later metadata name changes do not update an existing non-empty name.
7. Account project listing is scoped by `owner_user_id`, returns a bounded maximum 100 and does not expose Owner Key. Tests currently cover unauthenticated and Preview isolation only, not a verified user’s ownership filter.
8. Public billing plan handler projects only public fields and omits provider secrets/raw entitlements. It validates plan code and safe nonnegative amounts/credits, and uses 30-second public cache. No billing checkout/payment processor is wired by this endpoint.
9. These handlers are protected from Preview using shared production D1 by `previewDatabaseIsolated`; unit tests verify the guard, not live deployment bindings.
10. Project claim race from Checkpoint 036 remains: SELECT verification is followed by conditional UPDATE, but handler does not verify changed-row count; concurrent claim can return success even if the update changed zero rows.

## Safety
Read-only source/test review only. No tests executed in this batch; no DB writes, secrets/config changes, migrations, provider calls, PR merges, deployment, or spending.

## Remaining
Full audit remains NOT COMPLETE. Continue with full UI caller/dataflow map, all unreviewed routes/helpers/tests, schema migration reconciliation, PR review, Cloudflare deployed config, browser/mobile acceptance, and authoritative 25-Nov roadmap reconciliation.
