# Nexus Technical Extraction Audit

Date: 10 December 2026
Branch: `separate-nexus-from-acu`
Status: discovery only; no production changes

## Confirmed from the ACU `main` source

1. `wrangler.jsonc` names the Cloudflare Pages project `ai-creation-universe` and binds `DB` to D1 database `acu-main-db`. This is the ACU database binding.
2. Nexus endpoints currently use `env.DB`, including public tournament listing, player signup/login/session, tournament registration/join, teams, match results/leaderboard and admin management. They are therefore hosted in the ACU Pages Functions runtime and coupled to the ACU D1 binding.
3. `src/main.jsx` imports and routes `PlayerAuth` and `AdminDashboard`; the menu exposes Player Account and Admin Dashboard within ACU.
4. `src/PlayerAuth.jsx` calls `/api/player/*`, `/api/tournaments`, `/api/teams`, `/api/leaderboard`. `src/AdminDashboard.jsx` calls `/api/admin/*` and labels its admin panel Nexus Esports.
5. `functions/api/admin/registrations.js` reads both modern `tournament_players` joined to `players` and legacy `tournament_registrations`. These are distinct registration pathways and both must be inventoried and preserved.
6. Player sessions are stored in `player_sessions`; the session cookie is named `acu_player_session`. Admin sessions use `acu_admin_session`. When moved, cookie names, scope, secrets and origin behavior need deliberate review, not blind copy.
7. The checked-in migrations `0001_website_contact.sql` and `0002_website_cloud_projects.sql` create Website Studio tables only. They do not define the Nexus tables queried by the API. The Nexus schema/migration source is therefore not present in these two migration files and must be recovered from the live D1 schema and/or the original Nexus project/export before any new database is created.
8. `functions/api/register.js` implements a legacy public registration path that inserts into `tournament_registrations`; authenticated joining uses `/api/tournament-join` and inserts into `tournament_players`. The separate Nexus website export is needed to determine which UI path is actually in use and must remain supported if existing players rely on it.

## Nexus functional inventory to extract intact

- Public tournament listing and legacy registration.
- Player signup, login, logout, session verification, profile, media/avatar, tournament history and match views.
- Tournament join and registration status.
- Teams, invite codes, team membership and team join.
- Leaderboard and verified match results.
- Admin login/logout/verification, tournament CRUD, registration review, match management, results management and audit logs.
- Any associated uploads/media, secrets, environment variables, D1 records, indexes, constraints and scheduled/automation behavior found in the deployed configuration.

## Safe extraction architecture

- ACU keeps its own Website Studio, general-purpose project workspace, platform identity and Founder/Admin control plane. Nexus is an independent customer-created project, not a built-in ACU player/admin module.
- Nexus receives its own repository/source snapshot, Cloudflare Pages or Workers deployment, independent D1 database, bindings, secrets, and public URL.
- Keep the ACU Website Studio project artifact/export intact. The Nexus standalone website should be importable/maintainable as a separate project without making ACU runtime APIs a dependency.
- Preserve a verified source-to-target data map for every Nexus table. Copy data first, verify row counts and representative relationships, then test Nexus against the new database. Keep the original ACU data untouched as rollback until explicit acceptance.
- Do not delete or disable Nexus files/routes in ACU until the independent Nexus deployment has passed tests and the owner approves the cutover.

## Blockers before implementation/cutover

1. Obtain the Nexus exported HTML/ZIP currently saved on the owner's phone; inspect all pages, assets, forms, endpoints and configuration references.
2. Identify and inspect the actual current Nexus live URL and Cloudflare Pages/Workers projects. The separate Nexus deployment/repository/database have not yet been verified.
3. Read the live `acu-main-db` schema and counts for every Nexus table, including legacy `tournament_registrations`, and make a backup/export. Historical counts are not a substitute for a fresh check.
4. Recover the exact Nexus schema/migrations, media storage locations, and all required secret/binding names from source and deployment settings.
5. Build and test the independent Nexus target using copied data; only then plan a controlled cutover.

## Preservation / safety statement

This audit adds documentation only. It does not edit ACU application source, remove Nexus routes, change Cloudflare settings, create a database, copy or mutate records, alter secrets, or deploy anything. The existing ACU main branch and production remain unchanged.
