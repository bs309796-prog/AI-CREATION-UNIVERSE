# ACU Audit Checkpoint 088 — 2026-12-14
## WS-MICRO-006 — Confirm isolated Preview D1 ID and PREVIEW_DB_ISOLATED setting

### Findings
- Cloudflare Pages project-level Preview `DB` binding: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` (`acu-website-studio-preview-db`).
- Cloudflare Pages Production `DB` binding: `7748e174-b1ff-4d00-ae99-33155bd2dafb` (`acu-main-db`).
- Audit-branch `wrangler.jsonc`: top-level D1 binding remains Production `acu-main-db`; `env.preview.d1_databases.DB` points to the isolated Preview D1.
- Latest successful audit-branch Preview deployment checked:
  - ID: `d8654bd2-3540-4518-ba20-d527ddf1dbd8`
  - URL: `https://d8654bd2.ai-creation-universe.pages.dev`
  - Branch: `acu-master-audit-2026-12-14`
  - Commit: `ba95147472ad5227284431e422ec49ead694d87c`
  - Deploy stage: SUCCESS
  - Deployment detail `d1_databases.DB.id`: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`.
- Cloudflare Preview `env_vars` is empty; `PREVIEW_DB_ISOLATED` is absent.
- GitHub code search returned zero hits for `PREVIEW_DB_ISOLATED`. Relevant audit-branch files inspected: `wrangler.jsonc`, `.github/workflows/website-studio-build.yml`, `package.json`, `tests/website-studio-managed-app.test.js`, `tests/cloud-project.test.js`, `tests/publish-website.test.js`, and `functions/api/cloud-project.js`. No use or runtime consumption of this flag was found in these relevant configuration, CI, test, or API paths.

### Interpretation
- Database isolation is provided by the explicit Preview D1 binding and verified successful Preview deployment.
- The `PREVIEW_DB_ISOLATED` variable is currently absent and is not evidenced as a required application setting in the inspected paths. Do not add it speculatively; only add it if a concrete source/test requirement is identified later.

### Safety
- All checks in this step were read-only.
- No Cloudflare setting, D1 data, source code, Production, secret, DNS, or paid resource was changed.
- Strict ₹0 maintained.

### Step status
- WS-MICRO-006: DONE.
- Last completed: WS-MICRO-006.
- Authoritative next step: WS-MICRO-007 — confirm Production DB is excluded from all test/write paths; do not mutate it.


## Correction — 2026-12-14 — Active development branch evidence supersedes earlier flag finding
- The earlier checkpoint inspected only the smaller audit branch and incorrectly concluded that `PREVIEW_DB_ISOLATED` was absent from source. The authoritative active development branch `website-studio-step1-editor-accessibility` (head `00e1fbe0031d865414809fef484b769375b9d915`) contains `env.preview.vars.PREVIEW_DB_ISOLATED = "true"` in `wrangler.jsonc`.
- `functions/api/_contact.js` checks exact `env.PREVIEW_DB_ISOLATED === "true"` for hash/branch Preview hosts. `tests/preview-database-isolation.test.js` and `tests/preview-db-guard.test.js` assert the flag and separate Preview D1 config.
- Cloudflare Access app `*.ai-creation-universe.pages.dev` exists with owner-email Allow and CI Service Auth policies. The documented protection prerequisite is therefore represented in the current Access configuration.
- Cloudflare project-level Preview `env_vars` is empty, and no deployment from the active development branch was found in the current deployment list. Therefore source config is confirmed, but active-branch runtime deployment proof remains pending. The successful audit-branch Preview deployment is not proof of the active feature branch flag.
- This correction supersedes the earlier statement in this checkpoint that the flag was absent/not required. No Cloudflare or source changes were made during this correction.
