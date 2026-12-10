# Nexus Historical Origin and Separation Log

Date: 10 December 2026
Branch: `separate-nexus-from-acu`
This is a source-history reconstruction from the GitHub commit history and prior project handovers. Dates below are commit timestamps (UTC).

## What the history establishes

The Nexus tournament experience was not a later independent repository that was merely linked to ACU. Its first tracked implementation was committed directly into the ACU repository. The earliest identifiable Nexus-specific components and APIs were created there in November 2026. Therefore the source of truth currently available is the ACU repository history; an exported HTML/ZIP from the phone is not required to identify or extract the code already tracked in Git.

## Reconstructed milestones

- 24 Nov 2026 20:23 — `functions/api/register.js` added as the tournament registration API (commit `aaeea93586261eec03aeaca81c92ce3d0ba9ae5b`).
- 24 Nov 2026 21:03 — `src/AdminDashboard.jsx` first created (commit `8994662963dc8884417cc424ec39263d9d5067be`). The first commit's patch is effectively empty; later commits populated the feature.
- 26 Nov 2026 20:46–20:48 — team APIs `functions/api/teams.js` and `functions/api/team-join.js` added (commits `0b04e339203e02c3c9d04742d84653c550b56a63`, `394b043615419f64feb84b42b87d7418cf1142d4`).
- 27 Nov 2026 17:34 — `src/PlayerAuth.jsx` created (commit `035c3659bf3d9044087d371a516dd9d826bf6435`); main workspace integration followed at 17:41 (commit `124502f869822c9681958789ccd3460872cafec6`).
- 28 Nov 2026 08:27 — player dashboard built (commit `833d70d33825c13ddb7ff3e1797f176be4c6b243`).
- 28 Nov 2026 08:33 — admin tournament manager added (commit `382d760624eecf1685b921e0379cc170dac0737f`).
- 28 Nov 2026 09:58 — leaderboard API added (commit `a10d767a304151e9047c629125e5ea3366d80b9e`).
- 28 Nov 2026 10:13–10:49 — admin match management, match manager UI, and results manager integrated (commits `64a37a69d88caefc3e73795ee8c2f963373804f6`, `7e49384314173d16c97c74be1b332d623714e928`, `386145d26877218ee468215cd509ffd1349e794f`, `dd348808582e3de76f27c45009dc2ff0ab417897`, `db23f36858994e03ca74a9b5250337ded0cc93ac`, `a64cbaf9a5c9e20a1e883a838d010eee871f023e`).
- 29 Nov 2026 — player-specific tournament history, matches, teams, profile editing and image upload features were added (including commits `d67a39b0a56203d460e08488e120acb46d898e75`, `0dba30c338d7fa57a0ccc8c4de004503c0d665a1`, `b9b9e69e04b07d5c7ad901b57896951789855f4b`, `8d53e8b66d09f0ba4bc564cb3703a2f288c9b84d`).
- 28–29 Nov 2026 — Website Studio gained multi-page builder and complete website ZIP export (commits `ba7ca12ade2edba54a8e7eda2b2c77f8675452cf`, `9590facab59f274f5e76c2be2969289088325bd1`, `0ff9dc675e8846fe584a04c61eec06e01fd233b4`, `593c6b3f6b5ace03ba4f55ddeabb5c0f45a5c41e`). This is a separate general-purpose ACU capability; it should remain in ACU. Historical handover records that Nexus was also being built as a Website Studio-created/exported website, but its actual export artifact is not available in the current Git tree.
- 30 Nov 2026 — player account/admin updates were synchronized with Website Studio/dashboard work (commits `f315cf24926a12620f44f5940e1281b0cc2f95a4`, `31bd3b19ebfe9ef9881af7cd35d6ddce3471851f`). This requires careful inspection because the commits are described as mixed updates.
- 1 Dec 2026 — generated-site login/registration integration was documented (commit `b5f5ad1eef6e51defbd337790f5d88a78a8acb1a`).

Prior test evidence from 28 Nov: admin created “Nexus Test Championship” (BGMI/Solo, ₹0 entry/prize, 10 slots); a player joined successfully; duplicate joining was blocked; admin view showed one registration approved. Prior handover from 29 Nov records a live Nexus Player Area with tournaments, teams, leaderboard and profile, and a successful registration flow. These are historical tests, not a claim that the present deployment has just been re-tested.

## Current source boundary found in `main`

Nexus-specific frontend components:
- `src/PlayerAuth.jsx`
- `src/AdminDashboard.jsx`
- `src/AdminMatchManager.jsx`
- `src/AdminResultsManager.jsx`

Nexus-specific Pages Functions/API families:
- `functions/api/register.js` (legacy public registration)
- `functions/api/tournaments.js`, `functions/api/tournament-join.js`
- `functions/api/player/**` (player authentication/session/profile/media/matches/tournaments)
- `functions/api/admin/**` (admin authentication, tournaments, registrations, matches, results)
- `functions/api/teams.js`, `functions/api/team-join.js`
- `functions/api/leaderboard.js`

Shared integration points needing surgical edits only after extraction is proven:
- `src/main.jsx` imports, route/screen state and navigation entries for the player area and admin dashboard.
- `src/style.css` may contain styles shared with ACU and Nexus components; do not delete broad CSS ranges without class-level dependency analysis.
- `wrangler.jsonc` currently binds ACU `DB` to `acu-main-db`; Nexus endpoints also use `env.DB`. The binding cannot simply be renamed or removed while Nexus endpoints remain active.
- D1 schema is not represented by the two current checked-in Website Studio migrations. Recover the full live Nexus schema and data before moving APIs or records.

## Separation policy / immediate sequence

1. Treat `main` and the live ACU deployment as read-only protected production. All work happens in `separate-nexus-from-acu` until tests and explicit acceptance.
2. Preserve an exact source snapshot of all Nexus frontend/API files and their history before removing any imports/routes.
3. Reconstruct the original Website Studio-created Nexus site from the Website Studio project records/export implementation if present in ACU D1; the phone's ZIP is not a prerequisite. Search D1 cloud project records and published website artifacts for Nexus project name/slug and recover exact stored project JSON. Do not invent missing artifact contents.
4. Recover and map the full Nexus D1 schema, row counts, relationships, legacy registrations, player accounts/sessions, tournament/match/team/result/audit data and media. No record is deleted or moved in this discovery stage.
5. Build the independent Nexus deployment/database from the preserved source and recovered schema. Copy data only after source/target mapping and backups; verify counts and sample relationships.
6. Only after the new Nexus app passes end-to-end tests, remove Nexus-only UI/API from ACU in the separation branch. Keep ACU Website Studio and its general-purpose website export/publish features intact.
7. Compare ACU branch against protected `main`, run all ACU regression tests, verify production build and preview manually, and do not merge/deploy if any ACU test regresses.

## Status

History and current tracked source have been identified to a meaningful extent. The repository history proves Nexus functionality was developed inside ACU's repo. No app source, D1 data, production bindings, secrets or live deployments have been changed by this historical audit. The next blocking technical requirement is read-only access to the live D1 schema/data and recovery of the stored Nexus Website Studio project/export artifact; the user does not need to provide a phone ZIP for this repository-source extraction.
