# ACU Main-Branch Nexus Coupling Audit

Audit target: `main` (read-only inspection)
Audit date: 2026-12-11
Purpose: define the exact Nexus runtime removal scope after an independent Nexus repository and Preview have passed acceptance.

## Confirmed Nexus-specific paths on ACU main

### Pages Functions API
- `functions/api/admin/login.js`
- `functions/api/admin/logout.js`
- `functions/api/admin/matches.js`
- `functions/api/admin/registrations.js`
- `functions/api/admin/results.js`
- `functions/api/admin/tournaments.js`
- `functions/api/admin/verify.js`
- `functions/api/leaderboard.js`
- `functions/api/player/_auth.js`
- `functions/api/player/login.js`
- `functions/api/player/logout.js`
- `functions/api/player/matches.js`
- `functions/api/player/me.js`
- `functions/api/player/media.js`
- `functions/api/player/profile.js`
- `functions/api/player/signup.js`
- `functions/api/player/tournaments.js`
- `functions/api/register.js`
- `functions/api/team-join.js`
- `functions/api/teams.js`
- `functions/api/tournament-join.js`
- `functions/api/tournaments.js`

### Nexus-specific UI components
- `src/AdminDashboard.jsx`
- `src/AdminMatchManager.jsx`
- `src/AdminResultsManager.jsx`
- `src/PlayerAuth.jsx`

### Main application references to review during cutover
- `src/main.jsx` imports the Nexus admin/player components and includes Player Account and Admin Dashboard navigation/routes.
- `wrangler.jsonc` currently binds ACU's own D1 database as `DB`; do not replace or repoint it to the Nexus D1 database.
- `src/managed-projects/nexus-esports.json` is the intended retained metadata record, not Nexus runtime code.
- `src/WebsiteStudio.jsx` imports that metadata record to show the managed project. Keep this relationship/card; do not import Nexus React components, APIs, auth, or database code into Website Studio.

## Required cleanup behavior (future PR only)

After independent Nexus repository, preview, login flows, API routes, and D1/KV persistence have been verified:
1. Remove only the Nexus-specific imports, navigation entries, routes, UI components, and Pages Functions listed above from ACU.
2. Retain `src/managed-projects/nexus-esports.json` as a project relationship/launch metadata record. Update its source repository/root fields only after the independent repository is live and verified.
3. Retain Website Studio's normal builder/editor, project save/load, import/export, publishing flow, and all other ACU modules.
4. Keep ACU's `acu-main-db` binding and all unrelated API routes/data unchanged.
5. Add regression tests proving ACU has no Nexus player/admin login or tournament API routes while Website Studio still lists Nexus as a separately managed project.
6. Review diff and all CI before requesting owner approval. No merge or production deploy without explicit approval.

## Safety finding

This is an inventory only. No main-branch files were changed or deleted. The Nexus-specific paths remain in ACU main today, so complete separation has not yet happened. The existing PR remains draft and unmerged.


## Standalone extraction checkpoint — 11 Dec 2026

The independent private repository now exists: `bs309796-prog/nexus-esports` (repo ID `1492163566`). Its `nexus-preview` branch contains the standalone React/Vite application, Pages Functions API routes, CI workflow, D1 migration and managed-project manifest.

Cloudflare Pages project `nexus-esports` is connected to that repository. Preview deployment `b647d50b-dec9-4201-98c9-1a126940dd41` completed queued, initialize, clone, build and deploy stages successfully. Preview alias: https://nexus-preview.nexus-esports-bs7.pages.dev. Deployment reports both D1 binding `DB` and KV binding `PROFILE_MEDIA`, and `uses_functions=true`. Production deployments remain disabled.

GitHub Actions run `48714297550` for the `nexus-preview` branch completed successfully. A second branch run `48714250050` also succeeded.

The separate Nexus D1 currently contains the 11 expected core tables. The recorded row counts for those tables matched the ACU source snapshot at the time of comparison, and eight orphan-reference checks returned zero. This is a snapshot/count integrity check, not proof of ongoing bidirectional synchronization or full row-by-row equivalence after later registrations.

Acceptance is still incomplete: direct browser/API HTTP smoke testing could not be performed from the current tool network, player signup/login/join flows have not been exercised against the live Preview, and Admin E2E remains blocked until a unique `ADMIN_PASSWORD` is configured as a Cloudflare Preview secret. Do not claim functional acceptance until these are verified.

The Nexus project manifest in the standalone repository now identifies the separate repo and Preview deployment while preserving the ACU Website Studio managed-project relationship. Keep the ACU runtime cleanup and production cutover gated on acceptance and explicit owner approval. This PR remains Draft and unmerged.
