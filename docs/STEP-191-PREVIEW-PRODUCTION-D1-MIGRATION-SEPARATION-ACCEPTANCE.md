# WS-MICRO-191 — Preview/Production D1 migration separation acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE — configuration and workflow safeguards

## Environment separation
- Root Wrangler `DB` binding names the Production database `acu-main-db` with its own database ID and the shared migration directory `migrations`.
- Wrangler Preview `DB` binding names `acu-website-studio-preview-db` with a different database ID and sets `PREVIEW_DB_ISOLATED=true` only in the Preview environment.
- D1 migration history is held by each database separately; applying the same versioned SQL files to Preview does not mark them as applied in Production.
- The Preview provisioning script reads the Production ID only as a safety reference, verifies the proposed Preview database ID is not the Production ID, creates a temporary Wrangler config pointing only at the Preview database, applies migrations using that temporary config, verifies all migration records, and binds only the Pages Preview environment.
- Before and after the Preview binding change, the script checks that the Pages Production D1 binding remains the original Production database ID. It refuses to proceed if the Production binding differs or points to the proposed Preview database.
- The Preview D1 provisioning workflow runs only on pushes to the separately designated `website-studio-completion` branch, requires Cloudflare account/token secrets, and safely skips if credentials are absent. The current feature branch CI only validates; it does not provision databases.

## Regression evidence
- Added `tests/d1-migration-environment-isolation.test.js` to verify distinct Production/Preview IDs and names, Preview-only isolation flag, migration script identity guards and temporary Preview-only config, protected workflow branch/secret gate, and unique ordered migration version prefixes.
- Exact tested feature-branch HEAD: `2160b8097827cc513b10a14b20bcd14a5062291c`.
- GitHub Actions push run `52535675906`: SUCCESS.
- GitHub Actions PR run `52535686481`: SUCCESS.
- Regression tests: **1086 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Production approval boundary
- No Production migration was executed, no Production D1 schema or records were changed, and no Production binding was altered.
- Any future Production D1 migration must be a separately reviewed and explicitly approved operation; Preview CI/provisioning is not authorization to change Production.
- No paid resources, R2, DNS, credentials or Nexus eSports changes.

**Next sequential task:** WS-MICRO-192 — verify migration rollback and recovery procedures are documented and safely scoped.
