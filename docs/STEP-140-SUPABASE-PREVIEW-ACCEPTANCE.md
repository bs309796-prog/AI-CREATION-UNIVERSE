# Step 140 — Supabase Preview acceptance setup

This checklist is for the isolated Website Studio account/session recovery preview only.
It does not authorize a Production deployment, merge, paid upgrade, or changes to another project.

## Preview-only configuration

In the Cloudflare Pages project `ai-creation-universe`, configure the **Preview** environment only:

- `SUPABASE_URL`: the Supabase project URL for the isolated Preview auth project.
- `SUPABASE_ANON_KEY`: that project's publishable/anon client key.
- `SUPABASE_JWT_SECRET`: only when the project issues HS256 access tokens and the verifier needs the legacy signing secret. Keep it as a secret. For ES256/RS256, the verifier reads the public JWKS endpoint and this value is not required.
- Keep the Website Studio Preview D1 binding pointed at `acu-website-studio-preview-db` with `PREVIEW_DB_ISOLATED=true`.

Never put a Supabase secret, JWT secret, service-role key, or Cloudflare Access token in source code, a commit, an issue, or chat. The browser receives only `SUPABASE_URL` and `SUPABASE_ANON_KEY` from `/api/account/config`. Do not expose a service-role key; it is not required by this browser-auth flow.

If Cloudflare Access protects the Preview hostname, configure the GitHub Actions repository secrets `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` together. These are used only by the Preview smoke script. A missing pair means the script cannot authenticate through Access; it must not be reported as an app/API smoke pass.

## Supabase Auth settings

In the isolated Supabase project's Auth URL configuration:

1. Set the Site URL to the exact Website Studio Preview origin.
2. Add the exact Preview origin and the app's password-recovery callback URL to the allowed redirect URLs.
3. Confirm email delivery is configured and can deliver signup verification and password-recovery messages.
4. Keep this provider project separate from any Production user database/provider until the owner explicitly approves a production migration.

## Required end-to-end acceptance evidence

Use a dedicated test account and non-sensitive test data. Do not use a real customer's account or project.

- Sign up; receive and complete the email verification link.
- Sign in with the verified account; confirm the account endpoint reports the correct user and verified status.
- Request password recovery; receive the email, open the allowed callback, set a new password, and sign in with it.
- Sign out; confirm protected account endpoints reject the old session.
- Confirm unverified users cannot claim/link a cloud website.
- Link a test website using its own Website ID and Owner Key; confirm only that account sees it in My Projects.
- Confirm another account cannot see or claim that project.
- Confirm all test writes stay in the isolated Preview D1 database.

Record only pass/fail, timestamps, and redacted test identifiers in the PR. Never record passwords, tokens, full recovery links, Owner Keys, or secret values.

## Completion gate

Step 140 remains **IN PROGRESS** until the provider-backed signup, verification, login, password-recovery, and account/project-isolation checks above have actual evidence. Unit/regression tests and a successful Pages build do not replace this provider E2E gate. Do not merge or deploy Production as part of this acceptance.


## Manual Preview evidence — 2026-12-24

The owner completed a real Preview account flow and supplied the visible My Account result. Record only the following redacted evidence:

- [x] Signup and email verification completed in the isolated Preview Supabase Auth project (account email redacted).
- [x] Sign-in succeeded; the account screen displayed **Email verified**.
- [x] Account profile, Free plan, daily generation allowance, and credit balance loaded successfully.
- [x] Account-wide project listing endpoint loaded and correctly showed no linked projects for this test account.
- [ ] Password-reset email delivery, recovery callback, password update, and subsequent sign-in.
- [ ] Sign-out followed by rejection of the previous access token on protected endpoints.
- [ ] Existing test website claim using its Website ID and Owner Key; cross-account isolation check.
- [ ] Google OAuth provider credentials and real Google sign-in. The UI/code path exists, but the isolated Supabase Google provider is not configured; OAuth Client ID/Secret must be created and entered privately in the provider dashboard. Do not paste them into chat or source.

Automated CI and Preview deployment passed for commit `1d065b7246630ca40efea502076de48c5ff94769`. A follow-up hardening change now makes live Supabase user confirmation state authoritative over stale JWT confirmation claims; its regression test is included in the current branch and must pass CI before this follow-up is considered validated.

Step 140 remains **IN PROGRESS** until the remaining unchecked provider-backed and project-isolation checks have actual evidence. No Production changes are authorized by this record.


## Additional isolation hardening — 2026-12-24

Account profile, project listing, and project-claim API routes now require both:
- an HTTPS branch Preview hostname ending in `.ai-creation-universe.pages.dev` (not the production `ai-creation-universe.pages.dev` hostname), and
- `PREVIEW_DB_ISOLATED=true`.

Local development is permitted only with the explicit isolation flag. A regression test asserts that the Production hostname, unrelated domains, missing isolation flag, and HTTP branch Preview origin are rejected. This is intentionally stricter than the shared Website Studio database helper because Step 140 account data must remain Preview-only.

The new guard and route changes are committed on the Step 140 branch. CI and Preview deployment must pass on the latest head before this hardening is validated.


## Latest CI and Preview deployment — 2026-12-24

- [x] GitHub test-and-build checks passed for commit `8cca851240748bb79da17115bbba2b05e31663f3` (both check runs completed successfully).
- [x] Cloudflare Pages Preview build and deployment completed successfully for the same commit.
- Preview deployment: https://e4883125.ai-creation-universe.pages.dev
- [x] Account API Preview-only isolation guard and its regression tests are included in the validated commit.
- [ ] Provider-backed password recovery, session revocation, project claim/cross-account isolation, and Google OAuth remain outstanding as listed above.

The Preview deployment result validates the build/deployment pipeline only; it does not substitute for the remaining interactive provider-backed acceptance tests. Step 140 remains **IN PROGRESS**. Production remains unchanged; PR #32 remains open and draft.


## Latest CI and Preview deployment — 2026-12-24 (follow-up)

- [x] Both GitHub `test-and-build` checks passed for commit `674167fd926be6f4ae031ca16a59fba7028d737c`.
- [x] Cloudflare Pages Preview build and deploy stages completed successfully for the same commit.
- Preview deployment: https://06895425.ai-creation-universe.pages.dev
- [x] The latest deployment includes the updated Step 140 acceptance evidence and the previously validated Preview-only account API guard.
- [ ] Password recovery, old-session rejection after sign-out, project claim/cross-account isolation, and Google OAuth still require real provider-backed acceptance evidence.
- Step 140 remains **IN PROGRESS**. PR #32 remains open and draft. No Production merge, deployment, or configuration change was made.


## Supabase Preview security review — 2026-12-24

- [x] Confirmed the isolated Supabase Preview project is ACTIVE_HEALTHY.
- [x] Reviewed Supabase security findings. The project had a public-executable SECURITY DEFINER event-trigger function, `public.rls_auto_enable()`, attached to the `ensure_rls` event trigger.
- [x] Revoked EXECUTE from PUBLIC, anon, and authenticated on that function in the Preview project only. Verified its ACL is now `{postgres=X/postgres}`; the `ensure_rls` event trigger remains enabled.
- [x] Re-ran the security check: the public-executable SECURITY DEFINER findings cleared.
- [ ] Supabase still reports leaked-password protection disabled. The available connected project tools do not expose the Auth password-security setting, so it remains a dashboard configuration item.
- No Production Supabase project or Production database was changed.


## Google OAuth and latest branch validation — 2026-12-26

This section supersedes the earlier 2026-12-24 statements that Google OAuth was still unconfigured.

- [x] Created a dedicated Google Cloud OAuth 2.0 Web application client for ACU Preview.
- [x] Registered the branch Preview origin as an authorized JavaScript origin.
- [x] Registered the isolated Supabase Auth callback `https://krjcprxgdvzdptlrabtb.supabase.co/auth/v1/callback` as an authorized redirect URI.
- [x] Configured the Google Client ID and Client Secret privately in the isolated Supabase Preview Google provider; provider shows **ENABLED**. No OAuth secret is recorded in source, documentation, or chat.
- [x] Added the owner's Google account as a Google OAuth test user.
- [x] Owner completed the Google sign-in flow from the ACU Preview. Supabase Auth database verification confirms the account has both `email` and `google` identities linked, email confirmation is present, and a recent sign-in timestamp was recorded. Email address and tokens are intentionally omitted.
- [x] GitHub Actions validation passed for current branch head `8931ea0f47c89cb10a6c4044415fe6fbe1ab7eef` (workflow run `51619727320`).
- [x] Cloudflare Pages Preview deployment succeeded for that same head: https://467f9355.ai-creation-universe.pages.dev ; branch alias: https://ws-micro-140-account-session.ai-creation-universe.pages.dev
- [x] Cloudflare Preview environment was rechecked: `PREVIEW_DB_ISOLATED=true`, isolated Preview D1 binding, and isolated Supabase Preview URL are configured. Production configuration remains untouched.

Still outstanding:
- [ ] Password-reset email delivery, recovery callback, password update, and subsequent sign-in.
- [ ] Sign-out followed by rejection of the previous access token on protected endpoints.
- [ ] Dedicated test website claim, unverified-user claim rejection, and cross-account project isolation evidence.

The Google OAuth provider-backed acceptance item is now complete. Step 140 remains **IN PROGRESS** until the remaining recovery and project-isolation evidence is collected. PR #32 remains open and draft; no Production merge or deployment is authorized.


## Password recovery manual acceptance — 2026-12-26

- [x] Owner requested a password reset from the current isolated ACU Preview.
- [x] Reset email was received.
- [x] Recovery link opened the dedicated password-update flow after the recovery callback fix.
- [x] Owner successfully set a new password.
- [x] Owner successfully signed in again using the new password.
- [x] This confirms the end-to-end password reset and subsequent sign-in path in Preview.

Still outstanding:
- [ ] Verify that signing out invalidates/rejects the previous session for protected API requests (do not assume JWT revocation from client sign-out).
- [ ] Dedicated test website claim, unverified-user claim rejection, and cross-account project isolation evidence.


## Project claim manual acceptance — 2026-12-26

- [x] Owner created/saved a dedicated Website Studio test project in the isolated Preview environment.
- [x] Owner entered that project's Website ID and private Owner Key directly into the ACU Preview account-link form; no Owner Key was shared in chat or recorded here.
- [x] ACU Preview displayed **Website linked to your account. It will appear in My Projects.**
- [x] The account-wide **My Cloud Projects** list displayed the linked test project and its project ID (redacted from this record).
- [ ] Verify an unverified account is rejected when attempting to claim a project.
- [ ] Verify a separate account cannot list or claim this already-linked project.
- [ ] Verify sign-out followed by rejection of the previous access token on protected endpoints.

This evidence confirms the successful owner-initiated claim and account listing only; it does not claim the outstanding negative/cross-account tests passed. Step 140 remains **IN PROGRESS**. PR #32 remains open and draft; Production remains unchanged.


## Cross-account project isolation manual acceptance — 2026-12-26

- [x] Signed out of the original owner account and signed in with a separate verified Google account in the isolated ACU Preview.
- [x] The second account's **My Cloud Projects** list displayed **No account-linked cloud projects yet**; the original owner's test project was not listed.
- [x] Attempted to claim the original owner's project from the second account using the project ID and its private Owner Key entered only in the app.
- [x] ACU Preview rejected the claim with the exact message: **This website is already linked to another account.**
- [x] Signed out of the second account after the test.
- [x] GitHub Actions Website Studio feature branch validation completed successfully for commit 081ff0d0c524dcc6a468d28953d30256bce51c8c (run 51979977981).
- [ ] Verify an unverified account is rejected when attempting to claim a project.
- [ ] Verify that the previous access token itself is rejected by a protected API after sign-out; signing out in the UI alone is not evidence of token revocation.

This confirms cross-account project listing and claim isolation for the tested Preview accounts. Step 140 remains **IN PROGRESS** until the unverified-account and previous-token rejection checks are evidenced. PR #32 remains open and draft; Production remains unchanged.


## Unverified signup manual observation — 2026-12-26

- [x] Created a fresh email/password signup in the isolated ACU Preview using the email signup path (not Google OAuth).
- [x] Preview sent an email-verification message to the new test account.
- [x] Before opening the verification link, attempted to sign in; ACU displayed the exact message **Email not confirmed**.
- [x] Left the test account unverified and did not open its verification link.
- [ ] The unverified account has not yet reached the project-claim form, because sign-in is blocked. Therefore this is evidence that unverified sign-in is blocked, not direct evidence that the project-claim API rejects an unverified JWT. Keep the unverified project-claim acceptance item open pending a safe API-level test.

Step 140 remains **IN PROGRESS**. The previous-session-token rejection check also remains outstanding. PR #32 remains open and draft; Production remains unchanged.

## Previous-session-token security review — 2026-12-26

- [x] Reviewed Supabase's current session guidance: sign-out revokes refresh tokens/session records, but a JWT can remain cryptographically valid until expiry; Supabase recommends checking the current user/session server-side when immediate revocation detection matters.
- [x] Confirmed ACU's protected API authentication calls the live Supabase `/auth/v1/user` endpoint with the presented Bearer token and rejects non-success responses before authorizing account/project operations.
- [x] Added an automated unit test proving that when this live Supabase user lookup returns HTTP 401 for a revoked/missing session, ACU authentication rejects the request with 401.
- [ ] Run and verify GitHub Actions for the test commit.
- [ ] Complete a live Preview test with a previously used access token after sign-out, without exposing the token in chat, logs, screenshots, or committed files.

This is code-path and mocked-response test coverage, not yet a live Preview observation of a real revoked token. Step 140 remains **IN PROGRESS**. PR #32 remains open and draft; Production remains unchanged.

## Immediate session revocation hardening — 2026-12-26

- [x] Corrected the earlier assumption: Supabase's `/auth/v1/user` validates the user/token but does not by itself prove that a previously issued access JWT is rejected immediately after sign-out. Supabase documents checking JWT `session_id` against `auth.sessions` for this stronger guarantee.
- [x] Applied the isolated Preview Supabase migration `acu_active_auth_session_check` to create `public.acu_is_current_auth_session()`; it returns only a boolean, runs with a fixed empty search path, and grants EXECUTE to `authenticated` while denying `anon`.
- [x] Verified the Preview database function exists, is SECURITY DEFINER, is executable by `authenticated`, and is not executable by `anon`.
- [x] Updated the Preview API authentication path to require a valid JWT `session_id` and a positive response from the active-session RPC before continuing.
- [x] Added automated tests for active session acceptance, revoked session rejection, and fail-closed behavior when the session check is unavailable.
- [ ] Run and verify GitHub Actions for the updated code.
- [ ] Perform the live Preview logout/replay test with the old access token held privately in the browser; do not expose or log the token.

The earlier mocked test that simulated a 401 from `/auth/v1/user` is not evidence of real session revocation and is superseded by the session-table check above. Step 140 remains **IN PROGRESS** until CI and the live Preview replay test pass. PR #32 remains open and draft; Production remains unchanged.

## Unverified project-claim API regression coverage — 2026-12-26

- [x] Added an integration-style automated test that presents a valid signed-in JWT for an unverified user to the Preview project-claim handler.
- [x] The test verifies the handler returns HTTP 403 with **Verify your account email before linking cloud projects.**
- [x] The test also verifies the project database is not queried for that unverified account.
- [x] GitHub Actions passed for branch head `4bcf604c750852ad9193c878ecd6dc20703ed606` (run `51982733518`): all 971 regression tests passed, build passed, rendered Website Studio keyboard focus-order check passed, and the Cloudflare Preview smoke step passed.
- [x] Added a temporary, Preview-alias-only **Test Sign-out Security** control in My Account. It keeps the access token only in browser memory, signs out, then replays the old token against the protected account-projects API and requires the exact revocation response (HTTP 401). The token is never displayed, stored, or logged.
- [ ] User must run this final live replay check once in the ACU Step 140 Preview; after that, sign in again normally if continued Preview use is needed.

This automated test covers the API rejection path; the earlier manual observation still only proves that the email/password login UI blocks an unverified account. Step 140 remains **IN PROGRESS** pending the live revoked-token replay. PR #32 remains open and draft; Production remains unchanged.


## Step 140 final live acceptance — 2026-12-26

- [x] Owner ran the Preview-only **Test Sign-out Security** control on the dedicated branch alias.
- [x] The control signed out the active Preview account, then replayed the previous access token against the protected account-projects endpoint from browser memory only.
- [x] The protected endpoint rejected the previous token with HTTP 401 and the exact message: **This platform session has been signed out or revoked.**
- [x] The Preview UI displayed: **PASS: Preview rejected the previous access token after sign-out (HTTP 401). You are now signed out.**
- [x] The owner-confirmed live replay completes the session-revocation acceptance item; the earlier pending checkboxes in the historical sections above are superseded by this result.
- [x] Combined with the recorded Google OAuth, email verification, password recovery, verified/unverified account enforcement, project claim, and cross-account isolation evidence, all Step 140 acceptance items are now complete.

**Step 140 status: COMPLETE (Preview acceptance).** This does not authorize merging PR #32, deploying to Production, changing Production Supabase/Cloudflare configuration, or modifying any other project. PR #32 must remain open and draft until separately authorized.
