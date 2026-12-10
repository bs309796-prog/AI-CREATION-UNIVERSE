# Live D1 preservation baseline

Captured 10 December 2026 by read-only Cloudflare D1 queries.

ACU source database: `acu-main-db` (`7748e174-b1ff-4d00-ae99-33155bd2dafb`), bound as `DB` in ACU `wrangler.jsonc`.

Live ACU D1 tables (15): `acu_media_usage`, `admin_audit_logs`, `match_results`, `matches`, `notifications`, `player_sessions`, `players`, `team_members`, `teams`, `test_check`, `tournament_players`, `tournament_registrations`, `tournaments`, `website_contact_messages`, `website_contact_owners`.

Observed Nexus-related row counts: players 5; player_sessions 2; tournaments 2; tournament_players 5; legacy tournament_registrations 1; teams 1; team_members 2; matches 2; match_results 3.

The checked-in migration `0002_website_cloud_projects.sql` defines `website_cloud_projects` and `website_cloud_project_versions`, but neither table appears in the live D1 table list. Investigate separately; do not assume migration application.

## Independent target provisioned

A new empty Cloudflare D1 database was created for the extracted Nexus app:
- Name: `nexus-esports-db`
- UUID: `4f49f12c-27b9-4ba5-9798-5b2c74046894`
- Primary region: APAC
- Read replication: disabled
- Current state at creation: 0 tables, 0 data rows.

This is an empty destination only. It is not yet bound to any Worker/Pages project and contains no copied records. No source rows were moved, changed or deleted. The source `acu-main-db` remains bound to ACU.

## Safety notes

The discovery queries were SELECT-only; D1 metadata reported `changed_db=false` and `rows_written=0`. The D1 export API warns that an in-progress export may make the source database unavailable while running. Because ACU must remain available, no potentially blocking export was started. Before cutover, use a controlled backup/export window or another verified non-disruptive copy procedure, then verify all row counts and relationships. Player records and session hashes are sensitive; never publish row contents or plaintext session tokens.

## Next steps

1. Recover full schema, indexes, triggers and foreign keys for all Nexus-owned tables; inspect `test_check` and `acu_media_usage` before assigning ownership.
2. Capture a verified source backup without interrupting ACU, then import schema and records into `nexus-esports-db`.
3. Compare every source/target table count and validate foreign-key relationships.
4. Build and test an independent Nexus deployment using the new DB binding and separately configured secrets.
5. Only after end-to-end acceptance, remove Nexus-only imports/routes/API from ACU in the separation branch. Preserve the original ACU D1 unchanged as rollback until approved cutover.
