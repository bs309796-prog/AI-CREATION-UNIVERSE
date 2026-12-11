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
