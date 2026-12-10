# ACU + Nexus Separation — Preservation and Scope Lock

Updated: 10 December 2026
Branch: `separate-nexus-from-acu`
Baseline branch: `main`
Baseline commit: `363ebafc52a1ab17ac70d00ec972be2f53f47c65`
Production URL: https://ai-creation-universe.pages.dev
Repository: https://github.com/bs309796-prog/AI-CREATION-UNIVERSE

## Non-negotiable preservation rule

Preserve every existing AI Creation Universe file, source code, test, migration, configuration, roadmap, unmerged feature branch/PR, deployment setting, database record, project record, generated website, asset, and user workflow. Preserve Nexus code, site, registrations, player accounts, tournament records, matches, results, teams, and media too. Do not overwrite, delete, rename, or simplify existing ACU functionality as a shortcut. No production deployment, database mutation/drop, secret change, binding change, or destructive migration without a separately verified migration and owner-approved release.

Git history remains the recovery source. This separation work is isolated on its feature branch and Draft PR; production `main` remains untouched.

## Complete ACU scope — authoritative phases A–M

The authoritative source is `docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md`. This phase index is not a replacement or reduction of that document:

### Phase A — Core platform and infrastructure
### Phase B — Website Studio (current priority; complete this before moving to other studios)
### Phase C — Tournament / Nexus Esports website
### Phase D — Game Studio
### Phase E — App Studio
### Phase F — Multi-AI system
### Phase G — Accounts, identity and user settings
### Phase H — My Projects and cloud workspace
### Phase I — AI Assistant
### Phase J — Marketplace
### Phase K — Payments, subscriptions and monetization
### Phase L — Admin Control Panel
### Phase M — Final platform audit and launch

The roadmap includes core platform/infrastructure; Website Studio; Nexus/Tournament as a separate project; Game Studio; App Studio; Multi-AI provider system; accounts/identity/settings; My Projects/cloud workspace; AI Assistant; Marketplace; payments/subscriptions/credits/monetization/owner finance; Founder/Super Admin and Admin Control Panel; and security, privacy, backups/restore, performance, accessibility, testing, final audit and launch.

The current codebase also names AI Image Studio, AI Video Studio and AI Voice Studio. The owner's requested display order includes Website Studio, App Studio, Image Studio, AI Studio, AI Video Studio, AI Image Studio and AI Voice Studio. The complete inventory may contain more. Reconcile every module against the full master plan, all relevant branches/PRs and source before changing navigation. Do not assume a seven-item list is complete. Resolve possible naming overlap (Image Studio vs AI Image Studio) by inspection; never remove a capability just to simplify the list.

## Nexus boundary

Historical project evidence: Nexus was created/exported from ACU Website Studio as an HTML website artifact; the exported HTML was downloaded to the owner's phone. Earlier implementation notes state that the registration API expected the site to be hosted on the same Cloudflare project, and that the exported HTML called `/api/register` while authenticated tournament joining used `/api/tournament-join`. This explains the current coupling: the website artifact is conceptually a separate customer-created site, but its backend endpoints were hosted inside ACU. No independent Nexus GitHub repository or dedicated Nexus D1 database has been verified in the connected account. Therefore the migration must extract the exported site and its tournament backend/data into an independent Nexus deployment, not assume an already separate repo exists.


Nexus Esports Tournament is a separate website/project that may be created and managed using ACU Website Studio. It is not an ACU built-in platform module. Nexus owns its separate public site/runtime, player accounts, tournament administration, registrations, teams, matches, results, leaderboard, APIs, database and resources. ACU Website Studio remains a general-purpose website builder and can manage Nexus as an independent project artifact.

## Confirmed Nexus-specific source coupling in ACU baseline

The current `src/main.jsx` imports/routes `PlayerAuth` and `AdminDashboard`. Nexus-related source paths include:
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
- `functions/api/team-join.js`
- `functions/api/teams.js`
- `functions/api/tournament-join.js`
- `functions/api/tournaments.js`
- `src/AdminDashboard.jsx`
- `src/AdminMatchManager.jsx`
- `src/AdminResultsManager.jsx`
- `src/PlayerAuth.jsx`

These files and all their history are part of the baseline and must be preserved while moved/isolated into Nexus. Do not delete them before verifying a separate Nexus repo/site/deployment and database, copying and validating data, and passing independent Nexus tests.

## Complete baseline tracked-file inventory

Recursive Git tree from baseline `main`: 66 tracked files. All remain recoverable:
- `.github/workflows/website-studio-build.yml`
- `README.md`
- `docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md`
- `docs/MEDIA_STUDIOS_SETUP.md`
- `docs/WEBSITE-STUDIO-API-INTEGRATIONS.md`
- `docs/WEBSITE-STUDIO-COMPLETION-PLAN.md`
- `functions/api/_contact.js`
- `functions/api/admin/login.js`
- `functions/api/admin/logout.js`
- `functions/api/admin/matches.js`
- `functions/api/admin/registrations.js`
- `functions/api/admin/results.js`
- `functions/api/admin/tournaments.js`
- `functions/api/admin/verify.js`
- `functions/api/cloud-project.js`
- `functions/api/contact-inbox/claim.js`
- `functions/api/contact-inbox/messages.js`
- `functions/api/contact-submit.js`
- `functions/api/custom-domain.js`
- `functions/api/generate.js`
- `functions/api/leaderboard.js`
- `functions/api/media.js`
- `functions/api/player/_auth.js`
- `functions/api/player/login.js`
- `functions/api/player/logout.js`
- `functions/api/player/matches.js`
- `functions/api/player/me.js`
- `functions/api/player/media.js`
- `functions/api/player/profile.js`
- `functions/api/player/signup.js`
- `functions/api/player/tournaments.js`
- `functions/api/publish-website.js`
- `functions/api/register.js`
- `functions/api/team-join.js`
- `functions/api/teams.js`
- `functions/api/tournament-join.js`
- `functions/api/tournaments.js`
- `index.html`
- `migrations/0001_website_contact.sql`
- `migrations/0002_website_cloud_projects.sql`
- `package.json`
- `public/acu-hero-robot.svg`
- `src/AdminDashboard.jsx`
- `src/AdminMatchManager.jsx`
- `src/AdminResultsManager.jsx`
- `src/DashboardHome.jsx`
- `src/PlayerAuth.jsx`
- `src/WebsiteStudio.jsx`
- `src/WorkspacePages.jsx`
- `src/main.jsx`
- `src/studio/WebsiteBuilderV2.jsx`
- `src/studio/website-history.js`
- `src/studio/website-links.js`
- `src/studio/websiteRenderer.js`
- `src/studio/websiteSchema.js`
- `src/style.css`
- `tests/cloud-project.test.js`
- `tests/contact-inbox.test.js`
- `tests/contact-submit.test.js`
- `tests/custom-domain.test.js`
- `tests/generate.test.js`
- `tests/media.test.js`
- `tests/publish-website.test.js`
- `tests/website-links.test.js`
- `vite.config.js`
- `wrangler.jsonc`

## Safe migration sequence

1. Freeze and record ACU baseline commit/tree and open PRs/branches. Preserve Git history; do not rewrite it.
2. Identify every Nexus deployment, repository, Pages/Workers project, D1 database, bindings and existing records. The connected GitHub account's accessible-repository listing returned only the ACU repository; a separate Nexus repository has not yet been verified.
3. Identify the existing Nexus live site and authoritative source before creating or replacing any repo. Do not strand existing site or data.
4. Copy Nexus source with full history where possible; export and verify all Nexus database records and media. Use separate bindings and credentials; never point both apps at one shared database.
5. Deploy Nexus to an isolated preview; test player signup/login, admin login, tournaments, registration, teams, matches, results, leaderboard and persistence against copied data.
6. Only after parity and data verification, remove Nexus-specific UI/routes/APIs from ACU on this feature branch. Keep ACU platform accounts and Founder/Super Admin controls distinct.
7. Run full ACU regression tests (including Website Studio generation/edit/save/load/export/publish and all existing modules) and separate Nexus regression tests.
8. Obtain explicit owner approval before merge or production deployment.

## Current action boundary

This branch currently contains the separation and preservation plan only. No ACU source code or production data has been changed. The Draft PR is intentionally unmerged. Do not claim full separation until both deployments and data boundaries are independently verified.
