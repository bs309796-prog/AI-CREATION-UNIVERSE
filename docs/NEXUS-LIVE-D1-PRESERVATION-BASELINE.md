# Live D1 preservation and migration baseline

Captured 10 December 2026 by read-only Cloudflare D1 queries and a one-way source-to-target data copy.

## Databases

- ACU source: `acu-main-db` (`7748e174-b1ff-4d00-ae99-33155bd2dafb`), bound as `DB` in ACU `wrangler.jsonc`.
- Nexus target: `nexus-esports-db` (`4f49f12c-27b9-4ba5-9798-5b2c74046894`), APAC primary, read replication disabled. Bound in the extraction workspace config only; no live Pages project is deployed yet.

## Source schema discovery

The live ACU D1 contained 15 user/application tables: `acu_media_usage`, `admin_audit_logs`, `match_results`, `matches`, `notifications`, `player_sessions`, `players`, `team_members`, `teams`, `test_check`, `tournament_players`, `tournament_registrations`, `tournaments`, `website_contact_messages`, `website_contact_owners`.

The live database did not list `website_cloud_projects` or `website_cloud_project_versions`, despite checked-in migration `0002_website_cloud_projects.sql`. This remains an ACU-side discrepancy to investigate separately.

## Nexus data copied and verified

The standalone target contains the 11 Nexus-owned tables: `players`, `player_sessions`, `tournaments`, `tournament_players`, `tournament_registrations`, `teams`, `team_members`, `matches`, `match_results`, `notifications`, `admin_audit_logs`.

| Table | Source rows | Target rows |
|---|---:|---:|
| players | 5 | 5 |
| player_sessions | 2 | 2 |
| tournaments | 2 | 2 |
| tournament_players | 5 | 5 |
| tournament_registrations | 1 | 1 |
| teams | 1 | 1 |
| team_members | 2 | 2 |
| matches | 2 | 2 |
| match_results | 3 | 3 |
| notifications | 0 | 0 |
| admin_audit_logs | 8 | 8 |

All 11 source/target row counts matched. Target `PRAGMA foreign_key_check` returned no violations. Total copied records across these tables: 31. This copy includes password hashes/salts and hashed player-session tokens, but no plaintext passwords or session tokens were exposed in the audit output.

## What remains in ACU

The source database was read only during copying; no source rows were deleted or updated. The original `acu-main-db` remains unchanged and bound to ACU. ACU-only tables `acu_media_usage`, `test_check`, `website_contact_messages` and `website_contact_owners` were not copied into Nexus.

## Important migration caveats

- Player session hashes were copied, but the cookie is host-only; players should sign in again after the Nexus hostname changes.
- The player media API uses `env.PROFILE_MEDIA`. Cloudflare R2 bucket listing currently returns a response that R2 must first be enabled in the dashboard. Do not enable R2 or incur any cost; identify a free-compatible storage binding or explicitly defer this feature.
- Admin auth uses `ADMIN_PASSWORD`; configure a distinct Nexus secret before deployment.
- This is a data/schema copy, not cutover. The new Pages app is not deployed. Continue to preserve the source ACU database and reconcile any registrations or admin changes made after this snapshot before final cutover.
- The Cloudflare D1 export endpoint warns that a running export can temporarily make the source database unavailable. No export was started, to avoid interrupting ACU. Source data was copied with SELECTs into the new target, with no source writes.

## Safety status

No ACU source code, production bindings, secrets, deployments or source D1 records have been changed. All extraction code changes remain on `separate-nexus-from-acu`; the live ACU deployment remains protected.


## Isolated preview deployment

Cloudflare Pages project `nexus-esports` (ID `e758f01d-4f4c-4ad2-997b-5bea8c3c0617`) was created with root directory `/nexus-extraction`, D1 binding `DB` pointing only to the new Nexus database, and production deployments disabled. Preview deployment `ee56d8c5-949c-4eac-a0f5-a27bcb6d178c` completed successfully at https://ee56d8c5.nexus-esports-bs7.pages.dev. It is built from branch `separate-nexus-from-acu`; ACU Pages configuration was not changed.

The deployment build log confirms Vite built the app and Cloudflare compiled the Pages Functions bundle. End-to-end browser/API testing remains pending; successful deployment is not full functional acceptance.


## Player profile media storage

Cloudflare R2 is not enabled for this account, so no R2 bucket was created. To preserve avatar/cover upload without paid services, a separate Workers KV namespace `nexus-profile-media` (`bebf2c53e635407fa946add0aae60fa1`) was created and bound as `PROFILE_MEDIA` in the Nexus Pages preview and production configs. The extracted player media API was adapted to use KV `put` / `getWithMetadata`; the original ACU media source was not modified. The latest source change still needs its own preview deployment and functional upload/read test. This stays within the free KV allowance; do not upgrade or purchase if limits are approached.
