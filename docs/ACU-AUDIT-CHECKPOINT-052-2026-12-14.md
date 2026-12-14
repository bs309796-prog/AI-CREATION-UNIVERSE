# ACU Audit Checkpoint 052 — Live Access policy, exact Feature Preview binding and database confirmation
Date: 2026-12-14

## Exact Website Studio Feature Preview
- Re-fetched deployment `27166c16-36fb-421d-93d2-5afee9252b00` for branch `website-studio-step1-editor-accessibility`, exact HEAD `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`.
- Build and deploy succeeded. Deployment-specific `DB` binding is isolated `acu-website-studio-preview-db` (`d353b7b8-01b4-4cd4-a779-7a5eefdc2729`) with `PREVIEW_DB_ISOLATED=true`.
- Important distinction: broad audit-branch Preview deployment uses Production `acu-main-db`, while the named Website Studio Feature Preview uses the isolated Preview DB. Project-level Preview configuration currently reports Production DB, so inspect exact deployment before any write-capable test.

## Cloudflare Access
- Access app for `*.ai-creation-universe.pages.dev` exists: `ai-creation-universe - Cloudflare Pages`.
- Two policies exist: Owner email allow policy and CI Service Auth non_identity policy.
- Policy presence is confirmed; live browser/session enforcement on every Preview hostname remains untested. Preview deployments are enabled for all branches.

## Live D1 schema and migration ledger
- Production `acu-main-db` SELECT returned legacy Nexus tables (players, player_sessions, tournaments, tournament_registrations, teams, team_members, matches, match_results, notifications, admin_audit_logs, tournament_players), ACU contact/media tables and `test_check`; no `d1_migrations` table. Do not delete or mutate legacy Nexus records.
- Website Studio Preview DB migration ledger contains exactly 0001–0027.
- Shared Hosting Preview DB migration ledger contains exactly 0001–0025; 0026 and 0027 are absent. Shared Hosting Preview is behind by two webhook-processing migrations.
- All D1 statements were SELECT only; Cloudflare returned `changed_db=false`, `rows_written=0`.

## GitHub / project state
- Audit branch HEAD at start: `80d07aa475617e65343ab6966ce86432e7d88847` (Checkpoint 051).
- PR #13 remains OPEN, DRAFT, UNMERGED, `mergeable=false`; do not merge.
- Production deployment remains 11-Dec main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57`.

## Safety and remaining work
- No source, Production, DB, Pages settings, secrets, Access policies, DNS, R2, deployment or PR state changed. No migrations; ₹0 spent.
- Full audit remains INCOMPLETE. Remaining: full line-by-line review of active branch files; complete route-handler-test matrix; reconcile source migrations with live ledgers; authoritative 25-Nov roadmap traceability; exact Preview Access browser test; security headers/CSP; browser/mobile/desktop acceptance; publishing/generation/provider runtime tests; all open PR/branch dependency reconciliation.
- Next: continue from the append-only register at remaining NOT AUDITED files; preserve Production and zero-budget restrictions.
