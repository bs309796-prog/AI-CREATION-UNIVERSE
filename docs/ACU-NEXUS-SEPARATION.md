# ACU / NEXUS PROJECT SEPARATION

Status: separation branch opened; production has not been changed.

## Target architecture

- AI CREATION UNIVERSE is the independent platform and owns its own account/workspace, founder controls, Website Studio, App Studio, Game Studio, AI Studio, AI Video, AI Image, and AI Voice modules.
- Nexus Esports Tournament is an independent website/product. Its player identity, tournament administration, registrations, teams, matches, results, leaderboard, and tournament data belong to Nexus, not to the ACU platform.
- Website Studio is the creation tool inside ACU. A website generated with it (including Nexus) is a separate project/deployment with its own runtime, data, and admin surface.

## Confirmed coupling to remove from ACU

The current ACU main application imports and routes to `src/PlayerAuth.jsx` and `src/AdminDashboard.jsx`, and its navigation exposes Player Account and Admin Dashboard. The ACU repository also contains Nexus-specific API routes under `functions/api/player/`, `functions/api/admin/`, and tournament endpoints including `tournaments.js`, `tournament-join.js`, `teams.js`, and `team-join.js`.

## Safe migration order

1. Identify and verify the authoritative Nexus repository/deployment and its Cloudflare database. Do not assume the ACU D1 database is disposable.
2. Preserve and migrate Nexus player/auth, tournament, team, match, result, leaderboard, and registration code plus all existing records.
3. Deploy and test the standalone Nexus site and APIs against the preserved Nexus data.
4. Remove Nexus Player Account/Admin Dashboard navigation, imports, and Nexus-only UI/API routes from ACU.
5. Verify ACU has only platform-owned identity and founder/admin controls; Website Studio remains available as a creation tool.
6. Run ACU and Nexus regression tests independently, then deploy each project independently.

## Data safety

Existing Nexus test records and workflows must be preserved. No destructive D1 migration, table drop, data deletion, production deployment, or credential change is authorized as part of this initial separation branch.

## Acceptance criteria

- ACU navigation has no Nexus Player Account or Nexus Tournament Admin entry.
- ACU's account/admin areas are platform-owned and not branded or backed by Nexus tournament APIs.
- Nexus has its own independent public website, player account, tournament admin, API routes, and database binding.
- A website created through ACU Website Studio can be saved/exported/published as a separate project without becoming a built-in ACU subsystem.
- Both deployments pass independent mobile and desktop tests.
