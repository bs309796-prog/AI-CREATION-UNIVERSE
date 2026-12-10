# Live D1 Read-Only Preservation Baseline

Captured: 10 December 2026 (read-only Cloudflare D1 query)
Database: `acu-main-db`
Database UUID: `7748e174-b1ff-4d00-ae99-33155bd2dafb`
ACU Wrangler binding: `DB`

## Live schema discovery

The live D1 database currently contains these 15 user/application tables:
`acu_media_usage`, `admin_audit_logs`, `match_results`, `matches`, `notifications`, `player_sessions`, `players`, `team_members`, `teams`, `test_check`, `tournament_players`, `tournament_registrations`, `tournaments`, `website_contact_messages`, `website_contact_owners`.

The live database did not list `website_cloud_projects` or `website_cloud_project_versions`, despite the checked-in migration `0002_website_cloud_projects.sql`. This discrepancy must be investigated separately; do not assume that migration was applied.

## Read-only row counts captured

| Table / group | Rows |
|---|---:|
| players | 5 |
| player_sessions | 2 |
| tournaments | 2 |
| tournament_players | 5 |
| tournament_registrations (legacy form) | 1 |
| teams | 1 |
| team_members | 2 |
| matches | 2 |
| match_results | 3 |

These are current observed counts at capture time, not historical estimates. Player records and session data are sensitive; do not expose row contents in public documentation or copy session tokens as plaintext. The app stores only hashed player session tokens in the database.

## Critical boundary

The above D1 is the ACU-bound database and currently contains Nexus tournament/player data. This proves the Nexus runtime data is not yet isolated. Do not detach `DB`, rename the binding, change API routing, delete rows, or drop tables until an independent Nexus database has been provisioned and verified.

The discovery queries were SELECT-only. D1 metadata reported `changed_db=false` and `rows_written=0`; no database records were changed by this audit.

## Next safe technical steps

1. Recover all D1 schema definitions, indexes, triggers and foreign keys for the 13 Nexus-related tables (including legacy registrations, sessions, audit logs and notifications); also inspect `test_check` and `acu_media_usage` before deciding ownership.
2. Take a verified D1 export/backup using the supported Cloudflare D1 export mechanism before any migration.
3. Create a standalone Nexus app and independent D1 database only on free resources and only if account limits allow.
4. Import the schema and data into the new database, compare every table count, validate foreign-key relationships, and test login, tournaments, registrations, teams, matches, results and admin flows.
5. Leave original ACU D1 intact as rollback until independent Nexus acceptance and a separately approved cutover.
