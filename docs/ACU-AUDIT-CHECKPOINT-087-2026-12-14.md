# ACU Audit Checkpoint 087 — 2026-12-14
## WS-MICRO-005 — Preview D1 isolation remediation COMPLETE

### Owner authorization
- Owner instructed: “Toh ise sahi kro” — authorization to remediate the known Preview/Production database binding issue.
- Strict ₹0 policy remains in force.

### Root cause
- Cloudflare Pages project Preview `DB` and Production `DB` both pointed to Production D1 `acu-main-db` (`7748e174-b1ff-4d00-ae99-33155bd2dafb`).
- Repository `wrangler.jsonc` had only a top-level D1 binding to `acu-main-db`; it lacked an environment-specific Preview override.
- Cloudflare Pages deployment metadata proved that changing the dashboard/project setting alone was insufficient: a deployment built from the old Wrangler config still resolved to Production D1.

### Existing isolated database verified
- Existing D1: `acu-website-studio-preview-db`
- UUID: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`
- D1 inventory showed 34 Website Studio tables.
- Read-only `d1_migrations` query showed 27 applied migrations (0001–0027).
- No new D1 database was created.

### Changes applied
1. Cloudflare Pages project-level Preview `DB` binding changed to `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`.
2. Production `DB` binding remained `7748e174-b1ff-4d00-ae99-33155bd2dafb`.
3. Repository `wrangler.jsonc` updated with:
   - `env.preview.d1_databases.DB` -> `acu-website-studio-preview-db` / `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`
   - top-level `d1_databases.DB` preserved as Production `acu-main-db`.
4. Wrangler config commit: `efe348f4e49f88e39862912370c98776f059bf72`.
5. Project settings read-back confirms Preview and Production IDs are distinct; Preview AI binding preserved; Production secret variable names preserved; both `fail_open` settings remain `true`.

### Deployment verification
- A first deployment after the dashboard setting update (`af50e67a-4431-467c-994f-baab66e64461`) still used Production D1 because Wrangler source config remained top-level Production-only. It is superseded and must not be used as the safe Preview.
- After adding the Wrangler `env.preview` override, Cloudflare Pages deployed:
  - Deployment ID: `741c3f32-73b6-406b-99fd-d77fb32d84a0`
  - URL: `https://741c3f32.ai-creation-universe.pages.dev`
  - Branch: `acu-master-audit-2026-12-14`
  - Commit: `efe348f4e49f88e39862912370c98776f059bf72`
  - Queued, initialize, clone, build and deploy stages: SUCCESS
  - Deployment detail `d1_databases.DB.id`: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` (isolated Preview D1)
- This confirms the newly deployed Preview is bound to the isolated Website Studio Preview database.

### Remaining follow-up
- Preview `PREVIEW_DB_ISOLATED` environment variable is still absent. Do not claim it is set. WS-MICRO-006 must inspect source/test expectations and determine whether it is required or only historical evidence.
- WS-MICRO-007 must independently confirm Production D1 is excluded from test/write paths; no Production D1 writes were performed here.
- Existing older Preview deployment URLs that still carry Production D1 must not be used for testing.

### Safety
- Cloudflare API project settings changed only for Preview DB binding (and explicitly preserved matching `fail_open=true`).
- Wrangler config changed only on audit branch `acu-master-audit-2026-12-14`; no main/Production source changed.
- No Production D1 SQL/data writes, no secret value access/change, no PR merge, no DNS changes, no R2 activation, no paid resources, no new database creation.
- Strict ₹0 maintained.

### Step status
- WS-MICRO-005: DONE.
- Last completed: WS-MICRO-005.
- Authoritative next step: WS-MICRO-006 — confirm isolated Preview D1 ID and `PREVIEW_DB_ISOLATED` setting from existing evidence.
