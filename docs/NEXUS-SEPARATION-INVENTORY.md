# Nexus Esports Repository Separation Inventory

Status: extraction inventory prepared; standalone GitHub repository is not yet created.
Source repository: `bs309796-prog/AI-CREATION-UNIVERSE`
Source branch: `separate-nexus-from-acu`
Inventory source commit: `28c244dd6e892cf02451ac979df6c0fa5ab5f1bb`
Extraction root: `nexus-extraction/`

## Separation boundary

Nexus is a standalone tournament application. Its frontend, Pages Functions APIs, player/admin authentication, D1 schema, tests, and deployment configuration belong in the Nexus repository. AI Creation Universe must retain only a managed-project record in Website Studio identifying Nexus as a child project created with Website Studio.

The ACU Website Studio application itself, its existing editor, modules, project save/load features, and unrelated ACU infrastructure must remain unchanged.

## Files to transfer

The following 47 files are the complete tracked extraction subtree at the inventory commit. When creating the independent repository, copy the *contents* of `nexus-extraction/` to the new repository root so its `package.json`, `src/`, `functions/`, `migrations/`, and `wrangler.jsonc` paths work without a nested root.

- `nexus-extraction/ARCHITECTURE.md`
- `nexus-extraction/DEPLOYMENT-STATUS.md`
- `nexus-extraction/PREVIEW-DEPLOYMENT-CHECK.md`
- `nexus-extraction/README.md`
- `nexus-extraction/acu-project.json`
- `nexus-extraction/functions/api/admin/login.js`
- `nexus-extraction/functions/api/admin/logout.js`
- `nexus-extraction/functions/api/admin/matches.js`
- `nexus-extraction/functions/api/admin/registrations.js`
- `nexus-extraction/functions/api/admin/results.js`
- `nexus-extraction/functions/api/admin/tournaments.js`
- `nexus-extraction/functions/api/admin/verify.js`
- `nexus-extraction/functions/api/leaderboard.js`
- `nexus-extraction/functions/api/player/_auth.js`
- `nexus-extraction/functions/api/player/login.js`
- `nexus-extraction/functions/api/player/logout.js`
- `nexus-extraction/functions/api/player/matches.js`
- `nexus-extraction/functions/api/player/me.js`
- `nexus-extraction/functions/api/player/media.js`
- `nexus-extraction/functions/api/player/profile.js`
- `nexus-extraction/functions/api/player/signup.js`
- `nexus-extraction/functions/api/player/tournaments.js`
- `nexus-extraction/functions/api/register.js`
- `nexus-extraction/functions/api/team-join.js`
- `nexus-extraction/functions/api/teams.js`
- `nexus-extraction/functions/api/tournament-join.js`
- `nexus-extraction/functions/api/tournaments.js`
- `nexus-extraction/index.html`
- `nexus-extraction/migrations/0001_nexus_schema.sql`
- `nexus-extraction/package.json`
- `nexus-extraction/src/AdminDashboard.jsx`
- `nexus-extraction/src/AdminMatchManager.jsx`
- `nexus-extraction/src/AdminResultsManager.jsx`
- `nexus-extraction/src/PlayerAuth.jsx`
- `nexus-extraction/src/main.jsx`
- `nexus-extraction/src/nexus.css`
- `nexus-extraction/src/style.css`
- `nexus-extraction/tests/admin-security.test.js`
- `nexus-extraction/tests/player-auth.test.js`
- `nexus-extraction/tests/player-routes.test.js`
- `nexus-extraction/tests/structure.test.js`
- `nexus-extraction/tests/team-join.test.js`
- `nexus-extraction/tests/tournament-join.test.js`
- `nexus-extraction/tests/tournament-registration.test.js`
- `nexus-extraction/tests/tournament-team-join-guards.test.js`
- `nexus-extraction/vite.config.js`
- `nexus-extraction/wrangler.jsonc`

## Independent resources already provisioned

- Cloudflare Pages project: `nexus-esports` (production deployment remains disabled).
- D1 database: `nexus-esports-db`; copied schema/data validation previously reported 11 tables, matching row counts, and zero foreign-key violations.
- KV namespace: `nexus-profile-media`.
- The Nexus app uses its own `DB` and `PROFILE_MEDIA` bindings. Do not bind it to ACU's `acu-main-db`.

## Required order before removing anything from ACU

1. Create a separate private GitHub repository named `nexus-esports` (or another owner-approved name).
2. Transfer the 47 files above to the repository root and verify the source commit and file count.
3. Connect the existing `nexus-esports` Cloudflare Pages project to the new repository with root directory `/`; retain the existing independent D1/KV bindings and keep production deployment disabled.
4. Run Nexus tests/build and verify public pages, player signup/login, admin login, tournament registration, team join, and data persistence on Preview. Do not configure secrets without owner authorization; `ADMIN_PASSWORD` remains deliberately deferred.
5. Verify Website Studio's managed-project record points to the independent repository/project and only stores the parent-child relationship. It must not import Nexus runtime code.
6. Only after parity and owner approval, prepare a separate ACU cleanup change removing Nexus-specific login/admin/API/runtime routes from ACU while preserving Website Studio and all other ACU modules.
7. Review the cleanup PR and obtain explicit owner approval before merge or production deployment.

## Current safeguards

- No ACU production deployment or PR merge has been performed.
- No Nexus production deployment has been enabled.
- No source runtime files have been deleted from ACU.
- No paid resource or plan has been authorized.
- The separate repository creation operation is currently unavailable through the connected GitHub actions; do not substitute a branch or subdirectory for a separate repository.
