# Nexus Esports — extraction workspace

This is a non-production standalone app workspace on the protected `separate-nexus-from-acu` branch. It contains source snapshots of the Nexus Player Account, Admin Dashboard, Match Manager, Results Manager and their Pages Functions APIs, with an independent React/Vite app shell and Pages configuration.

## Data migration status

A separate Cloudflare D1 database `nexus-esports-db` (`4f49f12c-27b9-4ba5-9798-5b2c74046894`, APAC) has been created. Its Nexus schema and indexes were applied from `migrations/0001_nexus_schema.sql`. Current records were copied from ACU `acu-main-db` without changing the source. All 11 table row counts match the source and `PRAGMA foreign_key_check` returned no violations. The original ACU database still contains all original records and remains bound to ACU.

## Remaining before deployment

- A separate preview deployment exists, but it is not current with the latest Website Studio integration changes and is not ready for public cutover.
- Player profile media now uses a dedicated Workers KV namespace (`nexus-profile-media`) bound as `PROFILE_MEDIA`, avoiding R2 activation and paid storage. This uses the free KV allowance; monitor usage and never upgrade or purchase automatically.
- `ADMIN_PASSWORD` must be configured as a separate Nexus secret; do not blindly reuse the ACU secret.
- Player session hashes were copied, but cookies are host-only. Players should expect to sign in again after Nexus moves to its own hostname.
- Reconcile live writes at cutover, re-run all row-count and relationship checks, test player/admin flows, and only then consider removing Nexus routes from ACU.

Build from this directory with `npm install`, `npm test` and `npm run build`. Cloudflare Pages can later use this directory as its root once the independent repository/project configuration is finalized.


## Isolated Cloudflare Pages preview

- Project: `nexus-esports` (ID `e758f01d-4f4c-4ad2-997b-5bea8c3c0617`)
- Preview deployment: https://ee56d8c5.nexus-esports-bs7.pages.dev
- Deployment ID: `ee56d8c5-949c-4eac-a0f5-a27bcb6d178c`
- Cloudflare Pages build and deploy stages: success.
- Production deployments are disabled. The project only accepts the `separate-nexus-from-acu` preview branch.
- This Pages project is currently connected to the ACU GitHub repository with root directory `/nexus-extraction`; source code is isolated by directory and project, but a separate GitHub repository has not yet been created.


KV namespace: `nexus-profile-media` (`bebf2c53e635407fa946add0aae60fa1`), bound to preview and production configs. Player media uses KV `put` and `getWithMetadata`; the latest deployment must be rebuilt before this binding and implementation are active in the preview.


## Public tournament website

The standalone entrypoint now includes a responsive Nexus public landing page with the esports hero, tournament cards loaded from `/api/tournaments`, Player Login, how-to-compete steps, and the legacy quick-registration form posting to `/api/register`. The Player Account and Admin Dashboard remain separate screens inside the standalone Nexus app. Because the original exported Website Studio HTML was not present in Git or available from the phone, the public landing page is reconstructed from the tracked API/UI source and the historical design brief; it is not claimed to be a byte-for-byte copy of the missing export.


Latest verified preview deployment (10 Dec 2026): `ee56d8c5-949c-4eac-a0f5-a27bcb6d178c`, built from commit `fb596ee28e53f2b68b3d609e8a087c54dbeb1a58`. Cloudflare confirms its build and deploy stages succeeded. It is older than the current PR head, so it must not be treated as containing the latest Website Studio card/integration changes. Trigger a fresh preview build before end-to-end acceptance. Production deployments remain disabled.


## Nexus Admin secret setup (required before Admin E2E)

The Admin login function reads only the Pages secret binding named `ADMIN_PASSWORD`. It is intentionally not stored in Git, the project manifest, or this chat. Configure a unique Nexus-only value in Cloudflare Pages → `nexus-esports` → Settings → Environment variables → Preview → Add variable → mark as Secret. Configure Production separately only when a production release is explicitly approved; production deployments remain disabled for now. After configuring the Preview secret, trigger a new preview deployment and test Admin login. Never reuse an ACU secret, and never paste the password into GitHub or source files.
