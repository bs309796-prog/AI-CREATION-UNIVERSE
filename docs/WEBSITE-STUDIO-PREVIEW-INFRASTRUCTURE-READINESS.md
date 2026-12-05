# Website Studio — Preview Infrastructure Readiness

Status: Pages Preview D1 is provisioned and verified. Shared Hosting Preview automation is now committed, but R2 activation is blocked at the Cloudflare account level.

## Verified on 2026-12-02

- Pages Preview D1 `acu-website-studio-preview-db` was created and its identity checked against Production.
- Migrations `0001`–`0010` were applied and recorded in `d1_migrations`.
- Cloudflare Pages Preview `DB` binding was read back successfully; Production `DB` binding remained unchanged.
- GitHub Actions run `46810790249` attempt 2 passed both the D1 provisioning and build jobs.
- A separate Worker Preview provisioner was added in `scripts/provision-preview-shared-hosting.mjs`. Its first run reached the R2 inventory call but Cloudflare returned HTTP 403: `Please enable R2 through the Cloudflare Dashboard.`
- The provisioner is now manual-dispatch only, so it will not repeatedly attempt account-level resource creation on every code push.
- No shared-hosting Worker route, customer DNS record, or Production resource was created or changed by the failed R2 attempt.


## Safety rules

1. Keep all work on `website-studio-preview-infrastructure-prep` until reviewed.
2. Never point Preview at the Production D1 database `acu-main-db`.
3. Do not run mutating Preview API tests until the Preview D1 binding is verified as a separate database.
4. Do not enable shared hosting until the Preview D1 schema, private R2 bucket, Worker, secrets, and hostname routing have all passed their isolated runtime checks.
5. Keep the existing Pages publishing path available until shared hosting is proven in Preview and a separate rollout is approved.
6. Never commit API tokens, account secrets, database credentials, or real customer data.

## Resource inventory to provision in Cloudflare (Preview only)

| Resource | Required value | Safety requirement |
|---|---|---|
| Pages Preview D1 | Dedicated database name and ID | Must not be `acu-main-db` or share Production data |
| Pages Preview D1 binding | `DB` | Bind only the dedicated Preview database |
| Shared Hosting Preview D1 | Dedicated database name and ID | Separate from Production; use only for the Preview shared Worker |
| Private Preview R2 bucket | Bucket name for `SITE_ASSETS` | Private; no public bucket URL |
| Preview shared-sites Worker | `acu-published-sites-preview` | No Production route or customer hostname |
| Preview Worker bindings | `DB`, `SITE_ASSETS` | Both point to Preview-only resources |
| Preview Worker variables | `SHARED_HOSTING_ENABLED=false` initially; Preview hostname | Keep disabled until readiness gates pass |
| Preview API secrets | Gemini and least-privilege Cloudflare credentials as needed | Store as encrypted Cloudflare secrets, never in Git |
| Preview access protection | Cloudflare Access policy | Protect branch Preview before enabling owner-only workflows |

Do not copy the Production D1 ID from the root `wrangler.jsonc` into any Preview configuration.

## Migration sequence

The repository contains migrations `0001` through `0010`. Apply them sequentially to the dedicated Preview D1 database only, after verifying the database identity and binding:

1. `0001_website_contact.sql`
2. `0002_website_cloud_projects.sql`
3. `0003_website_generation_limits.sql`
4. `0004_contact_rate_limits.sql`
5. `0005_shared_site_hosting.sql`
6. `0006_shared_publish_limits.sql`
7. `0007_website_contact_retention.sql`
8. `0008_shared_custom_domains.sql`
9. `0009_shared_release_retention.sql`
10. `0010_shared_release_archive_timestamps.sql`

After migration, verify every expected table, index, foreign key, and column against the SQL files and the Worker/API readiness checks. A checked-in migration file is not evidence that it has been applied remotely.

## Configuration gates

### Pages Preview

- Add a Preview-specific `DB` binding to the dedicated Pages Preview D1 database.
- Confirm the Preview deployment cannot write to Production D1.
- Keep `PREVIEW_DB_ISOLATED` unset until the separate binding and all required migrations are verified. Set it to `true` only after that verification.
- Add only the Preview secrets needed by the Pages Functions.
- Protect branch Preview with Cloudflare Access before using real owner/project data.

### Shared Hosting Preview Worker

Use `workers/published-sites/wrangler.preview.example.jsonc` as a template only. Replace placeholders only after creating the dedicated Preview D1 and private R2 resources. Verify:

- `DB` points to the shared-hosting Preview D1 database.
- `SITE_ASSETS` points to a private Preview R2 bucket.
- `SHARED_HOSTING_ENABLED` remains `false` until all checks pass.
- No Production route, wildcard DNS, customer hostname, or Production secret is attached.
- Worker deployment is isolated and cannot receive Production customer traffic.

### Custom domains

Before configuring Cloudflare for SaaS / Custom Hostnames, confirm account eligibility and the exact fallback-origin design. Do not create customer DNS records or enable public custom-domain onboarding during this preparation stage.

## Runtime acceptance gates (later Final Testing phase)

- Pages Preview health/API checks use the dedicated Preview D1.
- Cloud project save/load/rename/duplicate/delete/version restore work in Preview.
- Contact form submissions appear only in the correct Preview Owner Inbox; rate limits and retention work.
- Real Gemini generation succeeds using an encrypted Preview secret and server-side quota enforcement.
- Shared Worker serves only published Preview tenant assets from private R2; traversal, unknown host, missing binding, and disabled-mode cases fail closed.
- Publish, update, release history, rollback, cleanup, and domain status transitions pass against Preview resources.
- Android extracted ZIP navigation and desktop/tablet browser acceptance pass.
- No test has written to Production D1, Production R2, Production routes, or Production customer domains.

## Current verified source facts

- Root `wrangler.jsonc` binds `DB` to Production database `acu-main-db`; it does not currently define a separate Pages Preview D1 binding.
- `workers/published-sites/wrangler.preview.example.jsonc` is a placeholder template, not a deployable configuration.
- Migrations `0001`–`0010` exist in the repository; remote application has not been verified.
- Shared Worker deployment, Preview R2 bucket, DNS/TLS, and Cloudflare for SaaS routing are not yet verified. The separate Worker Preview D1 provisioning has begun but its migration/deployment completion is gated on R2 activation.
- The Preview API write-isolation guard must remain closed until a dedicated Preview D1 is configured and verified.

## Completion rule

This preparation task is complete only when the Preview resource identifiers and bindings are verified in Cloudflare, migrations are applied to Preview only, and a human-reviewed configuration record confirms no Production resource was reused. Runtime tests remain a separate, later phase.

## Automated Preview D1 provisioning

The development branch includes `scripts/provision-preview-d1.mjs`, invoked by the Preview-only job in `.github/workflows/website-studio-build.yml` when a push is made to `website-studio-completion`. A separate manual-dispatch job invokes `scripts/provision-preview-shared-hosting.mjs` after R2 is enabled.

Required GitHub Actions repository secrets:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with **D1 Write** and **Pages Write** permissions for this account
- `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account identifier

When both secrets are present, the workflow will:

1. Create or reuse the dedicated `acu-website-studio-preview-db` database in the APAC region.
2. Verify its database ID differs from the Production D1 ID in `wrangler.jsonc`.
3. Apply migrations `0001` through `0010` remotely to that Preview database only and verify the `d1_migrations` records.
4. Configure the Pages project's Preview `DB` binding to the new Preview database and read the binding back.
5. Confirm the Production Pages `DB` binding remains unchanged.
6. Leave `PREVIEW_DB_ISOLATED` unset/false until Cloudflare Access protection is configured in a later step.

Do not paste the API token into chat or commit it to the repository. Add it under GitHub repository Settings → Secrets and variables → Actions. The provisioning workflow has been syntax-checked and the repository test/build pipeline passed; its resource-provisioning step was safely skipped because both secrets were absent.

## 2026-12-04 — latest Preview readiness evidence

- Exact-head feature validation workflow `47223550620` on `87ee2501091b5c0d06ab5a9777fb523216538793`: **358/358 tests passed**, Vite build passed.
- Preview smoke reached Cloudflare Access sign-in (`Sign in ・ Cloudflare Access`, no app root element). Because service-token secrets `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are not configured, the script skipped app-shell, JS-bundle and API checks. Do not mark Preview runtime verified.
- Preview D1 workflow `47223550440` succeeded: database `acu-website-studio-preview-db`, ID `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`, 27 migrations, webhook claim-token schema verified, Preview `DB` binding read back; Production D1 ID `7748e174-b1ff-4d00-ae99-33155bd2dafb` remains distinct and Production binding unchanged.
- Remaining owner action: add repository Actions secrets `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`; then manually run **Website Studio Preview Access Setup** and rerun feature validation. Keep `PREVIEW_DB_ISOLATED` unset/false until Access and binding checks pass.


## 2026-12-04 — pagination consistency guard validated

- Exact-head feature validation workflow `47227899901` on `dd46412829c41c6007b7d0afa686e108278696c8` passed **359/359 tests, 0 failed, 0 skipped**; Vite production build passed.
- The new regression confirms the collector rejects inconsistent `total_pages` values across pages.
- Preview D1 workflow `47227889078` succeeded: 27 migrations, webhook claim-token schema and Preview `DB` binding verified; Production D1 remains distinct and unchanged.
- Pull-request validation skipped deployed Preview smoke. App shell, JS bundle and API runtime remain unverified until owner-only Access and service-token setup are completed. Keep `PREVIEW_DB_ISOLATED` unset/false until then.


## 2026-12-04 — WS-SEC-027 reject ambiguous Preview Access applications (CI pending)

- Security review found the provisioning script selected the first Cloudflare Access application matching the Pages Preview hostname. If duplicate matching applications existed, it could modify one arbitrarily while leaving the other in place.
- Added `findUniquePreviewAccessApp`: provisioning now requires exactly one matching application with an ID; missing and duplicate matches fail closed before any policy mutation.
- Added regression coverage for one exact match, no match, and duplicate matches.
- Source commit: `9e897d00e5d847721060ed3ff9e30d723d0aacc5`; test commit: `b58f9f9e0d624c39acb13dc82c5fcf22eb9954ff`.
- Exact-head CI/build has not yet returned; do not count the change as validated until the latest branch-head workflow succeeds.
- Preview Access runtime still requires owner-configured `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`, followed by the manual Access setup and app/API smoke checks. Production `main`, Production D1, live credentials and Razorpay transactions remain unchanged. PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-028 incomplete Preview Access app record guard (validation pending)

- Follow-up review found that filtering matching Cloudflare Access applications by a truthy ID could hide a malformed record for the exact Preview hostname. If one valid matching record and one matching record without an ID were returned, the earlier helper could have selected the valid one without recognizing the ambiguous inventory.
- Updated `findUniquePreviewAccessApp` to count every exact-hostname match first, reject multiple matches, and separately reject a sole match whose ID is missing, non-string, or blank.
- Added regression coverage for missing ID, blank ID, and a valid-plus-malformed duplicate hostname. This adds one test case; the latest previously verified suite remains **361/361** on the earlier commit. Do not claim a new total until exact-head CI completes.
- Source commit: `196875452b324397ca6210728dc34a19498da192`; regression test commit: `c09b7d7d67216e1fba4bdb432d17950f26188831`.
- Found and fixed a CI guard defect: the workflow listened to pushes on `website-store-financial-ledger`, but the build/test job condition excluded that branch. Updated the condition to run syntax checks, `npm test`, and Vite build on this development branch too. Workflow commit: `21ad6ceec6d70809910dd4bc6e85b4dc6946299f`.
- Exact-head workflow result is not yet visible; keep this increment pending validation. Preview runtime remains blocked on owner-configured `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`, plus the manual Cloudflare Access setup and browser/API smoke checks.
- Production `main`, Production D1, live credentials, and Razorpay transactions remain unchanged. PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-028 validated; WS-SEC-029 pending

- Latest branch-head feature validation workflow `47256133681` on `1df1a47126080455512077aea22a73372dff7606` completed successfully: **362/362 tests passed, 0 failed, 0 skipped**; Vite production build passed (1,651 modules transformed). This confirms WS-SEC-028 and supersedes the prior 361/361 count.
- Preview deployed smoke was skipped on this pull-request validation. Cloudflare Access owner-only app/API runtime remains unverified.
- Additional review found that a malformed Access policy read-back selector (for example a numeric or object value instead of an email string) could throw during verification. Updated `isVerifiedOwnerOnlyAccessPolicy` to validate types and return false for malformed/blank owner selectors; added regression coverage. Source commit `69e04f481f22533c4777a8b134a77d94847a8e00`; test commit `fdafe1a140728d8a74bc3cf0c1c4845c33ffa934`.
- New validation runs for the latest code/test head are queued/pending: feature validation `47256382872`, build check `47256382875`. Do not count the added test as passed until these exact-head runs finish successfully.
- Production `main`, Production D1, live credentials, and live Razorpay transactions remain unchanged; PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-029 validated; Preview D1 reverified

- Exact code/test head `fdafe1a140728d8a74bc3cf0c1c4845c33ffa934` passed feature validation workflow `47256382872`: **363/363 tests passed, 0 failed, 0 skipped**; Vite production build passed (1,651 modules transformed). Build Check workflow `47256382875` also succeeded.
- WS-SEC-029 hardens owner-policy read-back: malformed email selector values (null, number, object, array) and blank expected owner email now return false instead of throwing. Regression test added. This is the latest verified total and supersedes 362/362.
- Preview D1 provisioning job in `47256382875` succeeded: reused dedicated `acu-website-studio-preview-db`, verified webhook claim-token schema, read back Pages Preview `DB` binding; Production DB ID remained distinct. `PREVIEW_DB_ISOLATED` intentionally remains unset/false until Access is configured.
- Preview smoke reached Cloudflare Access sign-in page, with `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` empty. App shell, JS bundle and API runtime checks were skipped; Preview runtime is still unverified.
- Access provisioning job was skipped because owner/service-token secrets are not configured. Owner action remains to add `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, then run the manual Preview Access setup and feature validation.
- Production `main`, Production D1, live credentials and live Razorpay transactions remain unchanged. PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-030 exact owner-selector shape verified

- Tightened `isVerifiedOwnerOnlyAccessPolicy` to accept only the exact Cloudflare selector shape `{ email: { email: owner } }`; extra nested selector fields or extra sibling selectors are rejected. Added regressions for both cases.
- Source commit `59bf8754cbe76a2b75ee4365131896a5e2433afa`; test commit `2bdc60cb3b9143125518b71859083909e3036e7d`.
- Exact-head feature validation workflow `47256725474` succeeded: **364/364 tests passed, 0 failed, 0 skipped**; Vite build passed (1,651 modules transformed). Build Check workflow `47256725702` also succeeded.
- Preview smoke attempted the branch Preview URL but encountered Cloudflare Access sign-in HTML. `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` remain unset; app shell, JS bundle and API runtime were not tested. Do not count Preview runtime as verified.
- Isolated Preview D1 provisioning job in `47256725702` succeeded. Keep `PREVIEW_DB_ISOLATED` false until owner-only Access setup and its read-back are verified.
- Owner action remains: configure `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`, then manually run the Website Studio Preview Access Setup workflow and repeat Preview smoke.
- Production `main`, Production D1, live credentials, and live Razorpay transactions remain unchanged; PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-031 Preview deployment configuration preservation

- Hardened the Preview Access setup read-back so it verifies every pre-existing Preview and Production environment variable retains its original type and value after the Pages configuration PATCH. It also verifies the Production D1 binding ID is exactly unchanged, not merely different from the Preview DB. New helper `hasPreservedEnvironmentVariables` and regression tests cover unchanged values, changed secret values, missing keys and invalid input.
- Source commit `ac32c864b9fbc0146faa0ff65f6fea9f01de37f2`; test commit `5aa1ba0064b1c0c3a8f13604786f1716b9e6ed6a`.
- Exact-head feature validation workflow `47256986579` succeeded: **365/365 tests passed, 0 failed, 0 skipped**; Vite build passed (1,651 modules transformed).
- Build Check workflow `47256986281` app build/test job succeeded. Isolated Preview D1 job succeeded: 27 migrations present, webhook claim-token schema verified, Preview DB `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`, Production DB `7748e174-b1ff-4d00-ae99-33155bd2dafb`, Preview `DB` binding read back, Production binding unchanged.
- Preview smoke reached Cloudflare Access sign-in HTML. `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` remain unavailable; app shell, JS bundle and API runtime were not tested. Preview runtime is not verified and `PREVIEW_DB_ISOLATED` remains unset/false.
- Owner still needs to configure `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, then run manual Website Studio Preview Access Setup and rerun runtime smoke.
- Production `main`, Production D1, live credentials and Razorpay live transactions remain unchanged; PR #15 remains Draft/unmerged.


## WS-SEC-032 — Preview Access policy decision fail-closed validation
- Provisioning rejects all policy decisions other than `allow` and `deny`; `non_identity` and unknown decisions fail closed. Read-back applies the same decision allowlist. Regression tests cover both unsupported cases.
- Commits: `c92b9f9471d3d425b3ab88d108461c95211eedbe`, `f7373c583af37092c2a00081ed4ad2ed6403f4c3`.
- CI `47257556678`: 366/366 tests pass and Vite build passes. Preview smoke skipped because `CF_ACCESS_CLIENT_ID` / `CF_ACCESS_CLIENT_SECRET` are not configured. Do not mark Preview runtime verified or enable `PREVIEW_DB_ISOLATED` until owner-only Access policy and read-back are completed.


## 2026-12-04 — Preview Access provisioning diagnosis

- The latest guarded setup run confirms GitHub Actions secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, and PREVIEW_ACCESS_EMAIL are present (values remain masked). The Preview smoke workflow also received non-empty CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET; never expose or paste these values.
- First setup attempt exposed a valid Cloudflare empty Access app inventory (total_pages=0) that the collector previously rejected. WS-SEC-033 now accepts this exact empty first-page case while continuing to fail closed on incomplete/invalid pagination.
- After the fix, the provisioner reports the actionable prerequisite: Pages Preview Access is not enabled. Enable Access policy for Preview deployments in Cloudflare Pages, ai-creation-universe, Settings, General. The setup script stops before policy or Pages environment writes when the app is absent.
- Once enabled, rerun the guarded Access setup workflow. It will only configure the unique Pages Preview app, enforce the owner-only policy, verify the isolated Preview D1 binding, preserve existing Preview/Production variables and confirm Production D1 is unchanged before enabling PREVIEW_DB_ISOLATED.
- Latest Build Check 47261217381: 369/369 tests pass, Vite build passes. Feature Preview smoke returned HTTP 403, so app shell/JS/API runtime remains unverified.
- Production Pages, Production D1, Production routes and live Razorpay transactions remain untouched. R2 activation and any billable shared-hosting resources remain off pending explicit approval.

### 4 Dec 2026 — WS-SEC-034 Preview Access verification result

- The Cloudflare Access app is associated with primary hostname `ai-creation-universe.pages.dev`; the Preview wildcard is a separate destination, not the app's `domain` field.
- The repository verifier now uses read-only destination-aware matching and does not mutate Access policies or Pages configuration.
- Automated evidence: 363/363 regression tests passed and Vite production build passed in Actions run `47263427575` (commit `49fb0ba62fd81ddf32ae4f0ab368fe8f7faafd6a`).
- **Blocked:** authenticated Preview smoke returned HTTP 403 even though the two service-token headers were sent. Do not mark Preview runtime readiness complete. The app shell, JS bundle and Preview API/D1 isolation have not been authenticated and verified in this run.
- No change was made to Production/Preview Access policies, hostnames, D1 bindings or deployment environment variables. PR #16 remains Draft; no merge/deployment to `main`.

### WS-SEC-034 follow-up — current Preview readiness

- The repository's Access verifier is now read-only. If the Access Apps API does not return a unique exact root-hostname match, it reports manual verification required and exits without changing configuration. This is not an automated verification of the Pages Preview tab.
- The owner-provided Preview-tab settings are retained as manual evidence. The existing `Legacy` policy and `Allow Members - Cloudflare Pages` Preview policy remain untouched.
- CI's service-token request received HTTP 403. Cloudflare documents that Strict Service Token Authentication accepts only Service Auth policies and ignores Allow policies. The reported Preview policy is an Allow policy, which may explain the denial. Confirm whether a Service Auth policy can be attached to the Pages Preview-only scope before making any policy change.
- Preview runtime status remains **blocked / not verified**: app shell, JS bundle and isolated Preview API/D1 checks did not complete successfully.

### WS-SEC-034 final status — 4 Dec 2026

- Read-only/manual Access verification and build workflow: **success** in run `47263800507` (commit `c286ad4f0fc788412b08290cb88debfc758f8df1`); 363/363 tests and production build passed.
- Access Apps API does not expose a matching Pages-managed app in the returned list; job records manual verification required. The owner's Pages Preview-tab screenshot remains manual evidence only.
- Authenticated Preview runtime: **blocked**. Run `47263800371` received HTTP 403 with service-token headers. Cloudflare strict service-token authentication requires a Service Auth policy; an Allow policy is not sufficient under strict mode. The reported `Allow Members - Cloudflare Pages` policy may be the reason, but verify using Access logs and the Preview-only policy UI before making changes.
- App shell, JS bundle and Preview API/D1 isolation are not yet verified. No Access policy, Pages configuration, hostname or database binding was changed. PR #16 remains Draft; Production remains untouched.

## 2026-12-04 — Preview Access audit clarification

- Latest Build Check `47270398193` passed **377/377 tests, 0 failed, 0 skipped**, and Vite build passed.
- The read-only Access application audit job succeeded, but it could not enumerate policies: Cloudflare policy-list endpoint returned HTTP 403 for the configured API token. The API Apps listing also did not independently return the Pages-managed Access application. Therefore the current CI audit cannot determine whether a Service Auth policy is configured.
- Feature Validation `47270398178` confirms the Preview homepage still returns HTTP 403 even with configured service-token headers.
- Required next diagnostic: grant the Cloudflare API token read-only Access application/policy read permission (or inspect the policy in dashboard) and verify the Service Auth policy includes the already-created service token. Do not change or delete policies until this evidence is available.
- No Cloudflare policy, Pages setting, hostname, environment variable, D1/R2 resource or Production configuration was changed.

## 2026-12-04 — latest Preview validation

- Latest Build Check `47270595712`: **377/377 tests passed, 0 failed, 0 skipped; Vite build passed**. App entry is 55.39 kB; Supabase session client is dynamically loaded only when My Projects is opened.
- Latest Feature Validation `47270595710`: Preview homepage HTTP 403 even with service-token headers. Access policy inventory remains unavailable because Cloudflare policy-list API returned HTTP 403 for the current API token.
- Do not infer the missing policy from the HTTP 403 alone. Next required diagnostic is read-only Access policy visibility via a token with Access application/policy read permission, or user inspection of the existing Preview Service Auth policy in dashboard.
- No policy, Pages setting, hostname, environment variable, D1/R2 resource or Production configuration changed.

## 2026-12-04 — WS-SEC-035 Preview 403 source diagnosis

- Exact-head Build Check `47271359877` at `985d035541eb86872a489ea1be484a31829019f7`: **368/368 tests passed, 0 failed, 0 skipped; Vite build passed**.
- Feature Validation `47271359893` reports HTTP 403 with response title `Error ・ Cloudflare Access`, server `cloudflare`, and a Cloudflare Ray ID. The safe diagnostic now confirms this is a Cloudflare Access denial, not an unidentified HTTP 403.
- The read-only policy-list API continues to return HTTP 403 with the current `CLOUDFLARE_API_TOKEN`; therefore the actual policy inventory cannot yet be inspected. This is not evidence that a Service Auth policy is absent.
- Required owner action: update the existing Cloudflare API token used by GitHub Actions to include Account-level **Access: Apps and Policies — Read**, then rerun the read-only audit. Do not create extra tokens or alter Access policies yet. Verify that the existing Service Auth policy includes the already-created service token and covers the Pages Preview hostname.
- Preview app shell, JS bundle and isolated API/D1 remain unverified until the Access denial is resolved. No Access policy, Pages setting, hostname, secret, environment variable, D1/R2 resource or Production configuration was changed.
