# ACU Audit Checkpoint 027 — 2026-12-14
## Fresh GitHub + Cloudflare read-only audit continuation

### Scope actually rechecked in this pass
- Re-fetched the active feature branch tree from GitHub: tree SHA `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`, not truncated, 197 file blobs. Inventory includes 24 `functions/api/` files, 17 migrations, 76 test files, 18 docs and the separate `workers/published-sites/index.js`.
- Re-read the complete active-branch `src/WebsiteStudio.jsx` in line windows for initial code and action-map extraction. Identified the principal editor action families and their handlers: project local/cloud save/load/history/restore/delete/duplicate, JSON/HTML/ZIP/folder import, ZIP export, page/section CRUD and reorder, reusable components, AI generate/revise/code, Blog CMS, Store catalog/orders, Owner Inbox, shared/Pages publishing, custom domains, media library, SEO/theme/integrations and diagnostics. This is an action map and static spot-review, NOT a complete line-by-line audit of this 5,902-line file.
- Re-fetched PR metadata for open PRs #6, #7, #13, #14, #15 and #16; enumerated the 21 current branches and the current open PR list.
- Re-read the active feature API route set in static source-signal passes, including middleware, contact helpers, generation quotas, platform auth, origin validation, account APIs, billing plans, cloud-project, contact inbox, contact-submit, custom-domain, generate, media, preview-health, publishing, rollback, shared-domain, Blog, Store and the published-sites Worker.
- Queried Cloudflare account configuration and deployment records through read-only GETs. No writes, deployment changes, database mutations, secrets changes, PR changes or paid activations were performed.

### Fresh verified GitHub state
- Active feature branch remains `website-studio-step1-editor-accessibility` at `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`.
- The recursive active feature tree has 197 blobs and is not truncated.
- Exact-head Actions run #2624 / ID `49129124295` remains successful for the active feature SHA: 688 tests passed, 0 failed, 0 skipped; build and protected Preview smoke passed.
- Current open PRs: #6 and #7 target `main`; #13 targets `website-studio-completion`; #14 and #15 target `website-studio-completion`; #16 targets `website-store-financial-ledger`. All remain draft/open/unmerged. GitHub currently reports PR #13 mergeable=false; #6 and #7 mergeable=false; #14, #15 and #16 mergeable=true. Mergeable=true does not mean safe to merge: dependency/base topology and migration order remain unreviewed. PR #13 changes 138 files (+19,124/-5,885) and its base remains divergent.
- The 21-branch inventory includes separate active Step1, completion, integration, Android, media/premium, Inbox, ZIP, payment race, financial ledger, refund hardening, session-vault security and Nexus extraction/separation branches. They cannot be treated as one integrated release.
- Review-thread API returned no inline review threads for PR #13 in this pass; this does not replace checking all PR conversation comments/reviews/diffs.

### Fresh verified Cloudflare state
- Pages project `ai-creation-universe` is connected to GitHub repo `bs309796-prog/AI-CREATION-UNIVERSE`, production branch `main`, build `npm run build`, output `dist`, root directory empty.
- Current canonical production deployment remains successful, on main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57`, deployed 11 Dec 2026. The newest audit-branch deployment is a Preview for commit `b06cc9ca3b4a155e931bdd6409ada68fec604e03`, successful.
- **Critical safety confirmation:** Pages project-wide Preview configuration currently binds `DB` to Production D1 `7748e174-b1ff-4d00-ae99-33155bd2dafb`; the production config also binds that same DB. The audit-branch Preview deployment record independently confirms the same Production D1 binding. Do not run mutating/API acceptance tests on the audit-branch Preview.
- The protected Website Studio feature Preview deployment `27166c16-36fb-421d-93d2-5afee9252b00` (branch `website-studio-step1-editor-accessibility`, exact SHA `95fc48f`) remains successful and bound to the dedicated Preview D1 `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`. This is the only inspected Preview deployment in this pass with an evidenced isolated DB binding.
- Project Preview environment variables are empty. Production config lists secret names `ADMIN_PASSWORD` and `GEMINI_API_KEY`, but values are redacted/blank in the API response; this is not proof they are unset or invalid. AI binding exists in both environments.
- Cloudflare account inventory currently lists four D1 databases: `acu-main-db`, `acu-website-studio-preview-db`, `acu-shared-hosting-preview-db`, `nexus-esports-db`.
- Worker inventory still shows only `bhagat-ai`; the ACU published-sites Worker source is not deployed in this account.
- Access application `ai-creation-universe - Cloudflare Pages` exists for `*.ai-creation-universe.pages.dev` with 24h session. Policy and actual browser challenge/owner acceptance still require further review.
- R2 bucket listing remains blocked with HTTP 403 / error 10042 requiring R2 activation. Do not activate under strict ₹0.
- Pages project currently enables preview deployments for all branches (`preview_branch_includes: ["*"]`); preview build churn/retention and Access coverage require review.

### Additional source-level evidence / issues reconfirmed
1. `functions/api/cloud-project.js` save path still permits a signed-in account owner to authenticate via linked account after a supplied, syntactically valid but incorrect Owner Key fails. In that case `ownerKeyHash` is recomputed from the incorrect supplied key; the cloud-project row's hash is not updated in its UPDATE statement, but the batched `website_contact_owners` upsert writes that new hash. This can desynchronize the Cloud Project Owner Key and Owner Inbox authentication. This is a concrete high-priority integrity defect.
2. `functions/api/account/me.js` GET still performs an `INSERT ... ON CONFLICT DO UPDATE` profile write (write-on-read).
3. `functions/api/_website-public-origin.js` explicitly allows requests with no Origin header; public-origin enforcement for no-Origin clients remains a policy question and needs route-specific abuse/ownership analysis.
4. `functions/api/media.js` still has request-path `CREATE TABLE IF NOT EXISTS`, fallback to caller-controlled `X-Forwarded-For`, and quota debit before provider readiness checks; video polling ownership/rate-limit concerns remain. Real provider/model availability is not verified.
5. `functions/api/website-store.js` contains public checkout and owner actions in one route; detailed per-action CORS, origin, ownership, stock/inventory atomicity, payment/refund, PII and status transition review remains incomplete. The archive-product CORS inconsistency is still recorded from prior review.
6. `workers/published-sites/index.js` includes scheduled contact/release retention code, but no corresponding deployed Worker is present in the account inventory; therefore source presence does not establish operational retention.
7. `src/WebsiteStudio.jsx` directly wires many owner-key operations and local persistence flows. The complete data-flow audit from every component writer to the session-vault helpers is still open.

### Current completeness boundary
- This pass improves the source map and verifies current Cloudflare isolation status, but it does not complete the promised full-system audit.
- Not all 197 active-branch blobs have been read line-by-line.
- Not all 76 tests have been read and mapped to every route/UI action.
- Not all commits, full PR patches, branch dependency graphs, review comments and migration diffs have been reconciled.
- Not all Cloudflare Access policies, Pages deployment histories, environment secrets, account entitlements, bindings, domain/zone settings, D1 schemas/data and runtime flows have been verified.
- Browser/mobile/desktop/screen-reader and live AI/Blog/Store/Inbox/publishing flows have not all been accepted on isolated Preview.
- Original owner-authoritative 25-Nov roadmap is still not recovered and traced requirement-by-requirement.
- Therefore the full GitHub + Cloudflare + Website Studio audit remains **NOT COMPLETE**. No overall percentage is claimed.

### Next exact queue
1. Finish `src/WebsiteStudio.jsx` line-by-line, including persistence and owner-key flows, and map every action to tests/routes.
2. Read all active API routes and helpers fully; audit request parsing, auth, tenant predicates, origin/CORS, quota, SQL transactions, errors and privacy.
3. Read all 76 tests and map coverage/gaps; inspect workflow definitions, job logs and exact PR patches.
4. Compare every branch/PR against its base and each other; reconcile schema migrations and determine a safe integration order without merging.
5. Read every active migration and compare schema/ledger state across all four D1 databases; no migration writes without explicit approval.
6. Inspect full Cloudflare Access application and policy objects, Pages deployment configurations/history, zones/domains, bindings and runtime health; keep audit Preview read-only.
7. Perform manual acceptance only on the verified isolated feature Preview and only with safe disposable test data and ₹0 constraints.
8. Recover the 25-Nov authoritative roadmap and create a requirement → implementation → test → Preview evidence matrix.

### Safety record
Read-only GitHub and Cloudflare inspection only. No application code, tests, migrations, D1 rows/schema, Cloudflare configuration, secrets, Access policies, DNS, PR state, production deployment, R2 activation or paid resource was changed.


### Additional direct verification in the same audit session
- Re-read the live Pages project configuration: production branch `main`; production and project-wide Preview both bind `DB` to the same Production D1 and both expose the `AI` binding. Production config lists `ADMIN_PASSWORD` and `GEMINI_API_KEY` as secret_text names, but API values are redacted; do not infer missing/invalid secrets.
- Pages API returned the latest Production deployment as successful on 11-Dec-2026, main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57`; the newest 14-Dec deployment is a successful Preview of the audit branch, not Production.
- Direct SELECT-only query against `acu-main-db` confirmed 15 application tables and these current counts: players 5; player_sessions 2; tournaments 2; tournament_registrations 1; tournament_players 5; teams 1; team_members 2; matches 2; match_results 3; notifications 0; admin_audit_logs 8; website_contact_messages 4; website_contact_owners 2; acu_media_usage 1; test_check 0. Every query reported zero rows written and `changed_db=false`. These are counts, not a row-by-row audit; preserve all data.
- No production write, migration, deployment, secret/config change, PR mutation, Access change, DNS change, paid activation or destructive action was performed.
