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

## 2026-12-05 — Preview Access Service Auth policy gap fixed in code
- Root-cause review found a configuration mismatch: Preview smoke sends `CF-Access-Client-Id` / `CF-Access-Client-Secret`, while the manual Access provisioner previously configured only the interactive owner-email allow policy. Cloudflare's documented machine-to-machine policy requires `decision: "non_identity"` with an Include `service_token.token_id` rule (official reference: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/common-policies/).
- Added `scripts/preview-access-policy.mjs` to build and verify the owner-email allow policy and a separate exact-token CI Service Auth policy. Provisioner now requires `CF_ACCESS_CLIENT_ID`, verifies the Service Auth policy on read-back, and fails closed for Bypass or additional/broad/empty Service Auth rules. Workflow `provision-preview-access` remains **manual workflow_dispatch only** and now requires `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`; no Cloudflare Access policy was changed or provisioner job executed in this session.
- Added `tests/preview-access-policy.test.js` for policy shape, exact-token verification, Bypass/broad-policy rejection, and manual-only workflow wiring. Feature validation now syntax-checks both Access provisioning modules.
- Exact feature-branch head `4431e54276cf2ea5e9990c852880ab69bad711ce`; Actions run `47459886609`, job `145482563228`: syntax check PASS; **476/476 tests PASS, 0 failed, 0 skipped**; Vite production build PASS (2.16 s). Preview smoke still returns HTTP 403 from Cloudflare Access (cf-ray `a64f3088dedc208e-IAD`) because the new manual provisioning job has not been authorized/run; this is not an app-runtime failure result.
- WS-ED-018 remains IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING. WS-ED-016 and WS-ED-017 still need interactive editor acceptance. No browser/device runtime pass is claimed.
- PR #13 remains OPEN/DRAFT/UNMERGED; head/base divergence remains unresolved. Production `main`, live D1, Access policies/secrets, and deployment unchanged; no paid services or spending.
- Exact next action: after the owner verifies the required protected GitHub secrets and Cloudflare API token permission `Access: Apps and Policies Write`, obtain explicit approval before manually dispatching `website-studio-build.yml` → `provision-preview-access`. Then rerun Preview smoke and perform browser/device acceptance. Never run that mutating job without approval.


## 2026-12-05 — Preview health, manual-job isolation, and zero-budget lockout
- Added read-only `GET /api/preview-health` to report only Preview hostname status, DB-binding availability, and the verified `PREVIEW_DB_ISOLATED` flag; no DB identifiers or secrets are exposed. Updated `scripts/preview-smoke.mjs` to validate this endpoint after Access and Preview D1 setup instead of querying legacy `/api/tournaments` (which would fail once Preview D1 is correctly enabled because the smoke expectation was contradictory).
- Added endpoint tests for isolated Preview readiness, missing DB binding, disabled isolation, Production labeling, and middleware gating. Smoke config tests now assert the isolated health endpoint.
- Manual workflow now has explicit `validate` and `preview-access` choices; Preview D1 provisioning is push-only; the Shared Hosting/R2/Worker provisioning job is hard-disabled (`if: false`) under the zero-budget rule. Only the explicitly selected Preview Access operation can run from that workflow; no provisioning job was executed.
- Latest code head `42957aa47360a29c3c4d81fc22a7b228262f6088`; Actions run `47460373957`, job `145484222116`: Preview provisioner syntax PASS; **482/482 tests PASS, 0 failed, 0 skipped**; Vite production build PASS (3.27 s). Preview smoke remains blocked at the first request by Cloudflare Access HTTP 403 (cf-ray `a64f372ef8b5fc48-DFW`); the new health endpoint has not yet been reached in the deployed Preview.
- GitHub default branch `main` does not contain `.github/workflows/website-studio-build.yml` (verified 404). GitHub requires a `workflow_dispatch` workflow file to exist on the default branch before it can be manually triggered; do not merge the whole draft PR merely to run provisioning. Reference: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow.
- PR #13 remains OPEN/DRAFT/UNMERGED. Current comparison against `website-studio-completion`: feature head is **746 commits ahead / 472 behind**; do not merge until a deliberate divergence/conflict review. Production `main`, live D1, Cloudflare Access policies/secrets and deployment remain unchanged.
- Exact next action: owner must add the specific GitHub CI Service Token to the Cloudflare Access application as a **Service Auth** policy (decision `non_identity`, Include → Service Token matching the `CF_ACCESS_CLIENT_ID` secret), retain the owner-email allow policy, and ensure no Bypass/broad Service Auth policy exists. Only after verifying the dedicated Preview D1 binding should `PREVIEW_DB_ISOLATED=true` be enabled. No paid resources, R2 upgrades, or Shared Hosting provisioning.
