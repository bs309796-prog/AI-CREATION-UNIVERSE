# ACU + Nexus Separation — Preservation and Scope Lock

Updated: 11 December 2026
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

Current verified state (11 December 2026): Nexus has an independent private GitHub repository `bs309796-prog/nexus-esports`, branch `nexus-preview`; an independent Cloudflare Pages project `nexus-esports`; dedicated D1 database `nexus-esports-db`; and dedicated KV namespace `nexus-profile-media`. The standalone Preview deployment is https://nexus-preview.nexus-esports-bs7.pages.dev. Its production deployment remains disabled. ACU's separation branch removes the embedded Nexus runtime and keeps only the managed-project relationship. This is an isolated preview state, not yet a production cutover.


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

These paths identify the historical ACU coupling and remain recoverable in Git history on baseline `main`. On branch `separate-nexus-from-acu`, the Nexus-specific UI and API runtime has been removed after the standalone Nexus repository, Pages project, D1 and KV were provisioned. Do not delete or rewrite baseline history. The feature branch includes regression coverage to prevent Nexus runtime paths from returning to ACU.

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
2. Verified the independent Nexus repository, Pages project, D1 database, KV namespace and standalone Preview deployment.
3. Copied the standalone source and provisioned independent resources; Nexus production remains disabled.
4. Recorded a baseline row-count comparison for 11 core Nexus D1 tables and eight orphan-reference checks returning zero at comparison time. This is not row-by-row equivalence or ongoing synchronization. Changes after that snapshot still require reconciliation before any production cutover.
5. Removed Nexus-specific UI/routes/APIs from ACU on this feature branch while retaining the Website Studio managed-project card and manifest.
6. ACU separation-branch CI passed dependency installation, regression tests and production build. Cloudflare Pages also reports successful preview deployment for the current branch HEAD.
7. Remaining acceptance gates: make the ACU Preview accessible for owner review (the branch alias previously returned Cloudflare Access login), verify the managed-project card opens standalone Nexus Preview, complete direct HTTP/API smoke checks, and reconcile post-snapshot data. Player/admin E2E tests are deferred until requested; no production launch is authorized by this checklist.
8. Obtain explicit owner approval before merge or production deployment. Production remains unchanged until the gates are satisfied.

## Current action boundary

Current checkpoint (11 December 2026):
- PR #17 remains OPEN, DRAFT and UNMERGED; head `eb3491b3b7b6eb178c03f9c3c28a458f57f21b3f`.
- The feature branch removes Nexus runtime code from ACU and retains the Website Studio managed-project link/manifest.
- ACU separation-branch GitHub Actions build/regression workflow passed at the preceding code HEAD; the documentation-only checkpoint commit is currently deploying to Cloudflare Pages Preview.
- The ACU Pages project's Preview and Production configurations still bind `DB` to the existing ACU D1 database. No ACU production database migration or mutation has been made.
- ACU `main`, the live URL and its production D1 records remain unchanged. Nexus production deployment remains disabled.
- Cloudflare Access protects `*.ai-creation-universe.pages.dev` with an allow policy for the configured account email. The preview is not public; use the authorized Access identity to review it. Do not bypass Access or weaken security to force access.
- Standalone Nexus preview and its isolated D1/KV are provisioned.
- Read-only D1 comparison on 11 December 2026 checked all 11 core Nexus tables in both the original ACU D1 and the independent Nexus D1. Every source ACU row ID was present in Nexus (zero source IDs missing). Nexus currently has preview-only additions: +1 player, +1 tournament-player row, +1 registration and +1 tournament, matching the known Preview QA activity. No source ACU rows were written or changed by this check (Cloudflare query metadata reported zero rows written and changed_db=false). Preserve these preview additions; do not copy them back into ACU.
- This ID-presence check verifies the original rows were carried forward, but it is not a full column-by-column checksum. Any later source-side changes must be reconciled before production cutover.
- User has asked to proceed with separation. This authorizes preparation, validation and safe work on the feature branch; production merge/cutover remains gated on preview access, acceptance and data reconciliation. Do not mark the websites fully separated for production until those gates are complete.


## Verification addendum — 11 December 2026

This addendum supersedes earlier statements above that the ACU Preview owner review and managed-project link verification were still pending.

- Owner manually confirmed the ACU Preview Overview and Website Studio open correctly.
- Owner confirmed the Website Studio Nexus managed-project link opens the independent Nexus Preview.
- Latest ACU feature branch HEAD at this checkpoint: `cfa232a87cbf1e49744584a37697258e6edf820e`.
- GitHub Actions workflow run `48720727346` completed successfully on that exact HEAD. Dependency installation, Website Studio regression tests and production build all passed.
- Cloudflare Pages Preview deployment for that exact HEAD (`36bf5098-741f-43a0-81f0-e60cd59ecde8`) completed successfully. The protected alias remains behind the existing Cloudflare Access policy.
- Feature branch is 121 commits ahead and zero commits behind ACU `main`; PR #17 remains OPEN, DRAFT and UNMERGED.

### Read-only D1 schema review

- Compared SQLite table definitions in the ACU D1 and independent Nexus D1 using read-only `sqlite_master` queries.
- All 11 core Nexus tables are present in both databases and their column/constraint structures align; formatting/whitespace differs between the SQL definitions.
- ACU retains four additional non-Nexus tables: `acu_media_usage`, `test_check`, `website_contact_messages`, and `website_contact_owners`. These remain ACU-side and were not copied into Nexus.
- Cloudflare query metadata for both schema reads reported `changed_db=false` and `rows_written=0`.
- This is a schema comparison plus the previously recorded source-ID presence check. It is still not a full column-by-column row-content checksum or proof of continuous synchronization.

### Remaining release gates

1. Recheck ACU source-side changes and repeat row-level reconciliation immediately before cutover.
2. Complete any final direct HTTP/API smoke checks that do not require player/admin E2E testing.
3. Keep both databases and the Nexus Preview QA additions intact.
4. Keep PR #17 Draft/unmerged until the final data/source review is complete. Production merge and cutover require explicit owner approval; ACU Live and Nexus Production remain untouched.
