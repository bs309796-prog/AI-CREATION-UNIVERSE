# Nexus Esports — extraction workspace

This is a non-production standalone app workspace on the protected `separate-nexus-from-acu` branch. It contains source snapshots of the Nexus Player Account, Admin Dashboard, Match Manager, Results Manager and their Pages Functions APIs, with an independent React/Vite app shell and Pages configuration.

## Data migration status

A separate Cloudflare D1 database `nexus-esports-db` (`4f49f12c-27b9-4ba5-9798-5b2c74046894`, APAC) has been created. Its Nexus schema and indexes were applied from `migrations/0001_nexus_schema.sql`. Current records were copied from ACU `acu-main-db` without changing the source. All 11 table row counts match the source and `PRAGMA foreign_key_check` returned no violations. The original ACU database still contains all original records and remains bound to ACU.

## Remaining before deployment

- The app has not been deployed and is not ready for public cutover.
- Player profile media now uses a dedicated Workers KV namespace (`nexus-profile-media`) bound as `PROFILE_MEDIA`, avoiding R2 activation and paid storage. This uses the free KV allowance; monitor usage and never upgrade or purchase automatically.
- `ADMIN_PASSWORD` must be configured as a separate Nexus secret; do not blindly reuse the ACU secret.
- Player session hashes were copied, but cookies are host-only. Players should expect to sign in again after Nexus moves to its own hostname.
- Reconcile live writes at cutover, re-run all row-count and relationship checks, test player/admin flows, and only then consider removing Nexus routes from ACU.

Build from this directory with `npm install`, `npm test` and `npm run build`. Cloudflare Pages can later use this directory as its root once the independent repository/project configuration is finalized.


## Isolated Cloudflare Pages preview

- Project: `nexus-esports` (ID `e758f01d-4f4c-4ad2-997b-5bea8c3c0617`)
- Preview deployment: https://0165c9ab.nexus-esports-bs7.pages.dev
- Deployment ID: `0165c9ab-8350-4b71-9ed9-ffa2831d5e3f`
- Cloudflare Pages build and deploy stages: success.
- Production deployments are disabled. The project only accepts the `separate-nexus-from-acu` preview branch.
- This Pages project is currently connected to the ACU GitHub repository with root directory `/nexus-extraction`; source code is isolated by directory and project, but a separate GitHub repository has not yet been created.


KV namespace: `nexus-profile-media` (`bebf2c53e635407fa946add0aae60fa1`), bound to preview and production configs. Player media uses KV `put` and `getWithMetadata`; the latest deployment must be rebuilt before this binding and implementation are active in the preview.
