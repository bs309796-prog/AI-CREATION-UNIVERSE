# ACU Audit Checkpoint 051 — Live Cloudflare Pages deployments and D1 schema/migration reconciliation
Date: 2026-12-14
Scope: Read-only Cloudflare API inspection of account inventory, ACU Pages Production/Preview deployments and D1 table/migration metadata.

## Live account / Pages inventory
- Cloudflare account ID: `94fbf9113e64d6d3c5f6aa4a6d9bb511`.
- Pages inventory returned 7 projects, including `ai-creation-universe`, separate `nexus-esports`, and older `acu-website-test`.
- ACU Pages project is GitHub-connected to `bs309796-prog/AI-CREATION-UNIVERSE`, production branch `main`; Preview setting is `all` with branch include `*`. Build command `npm run build`, output `dist`.
- ACU latest Production deployment: `78370b62-a0c6-4e43-9b00-e7f267c3a87b`, created 2026-12-11, main commit `c32960650dac9eae2e090fe61e84fbf76b81aa57`, status success.
- Current latest audit-branch Preview deployment: `b5e9dbab-8751-42cd-9ae9-0ef274eadde5`, audit branch commit `228fcb81f5f8833b68ad4459e81db52b56362e62`, status success. Multiple earlier audit checkpoint commits also have successful Preview deployments.
- **Important binding finding:** the exact current audit-branch Preview deployment reports D1 binding `DB` = Production `acu-main-db` ID `7748e174-b1ff-4d00-ae99-33155bd2dafb`, not the isolated Website Studio Preview DB. It has AI binding `AI`; deployment vars list empty. Preview middleware isolation guard must therefore remain relied upon; do not run write-capable Preview acceptance against this deployment. This confirms the project-wide Preview/Production D1 exposure configuration.
- Production deployment reports DB binding to the same Production DB, AI binding, and variable names `ADMIN_PASSWORD`, `GEMINI_API_KEY` (values not inspected or recorded).

## Live D1 read-only results
- Four D1 databases listed: `acu-main-db`, `acu-website-studio-preview-db`, `acu-shared-hosting-preview-db`, and `nexus-esports-db`.
- Read-only `sqlite_master` query on ACU Production D1 shows legacy Nexus tables, `website_contact_messages`, `website_contact_owners`, plus `test_check`; no `d1_migrations` table was present. Thus the live Production DB is not migrated to the Website Studio Preview schema.
- Website Studio Preview D1 has all migration ledger entries 0001–0027, including 0026 webhook processing lease and 0027 webhook claim token.
- Shared Hosting Preview D1 has migration ledger entries only 0001–0025; 0026 and 0027 are absent. This remains a deployment/schema mismatch for webhook processing changes.
- D1 API query metadata for these SELECTs reported `changed_db:false` and `rows_written:0`. No writes occurred.

## Critical implications
1. The current broad Preview deployment binds the Production D1. Middleware guard is a safety barrier, not evidence of database isolation. Avoid any API mutation tests on this Preview URL.
2. The dedicated Website Studio Preview DB exists and is fully migrated to 0027, but the active protected feature-preview deployment's exact binding must be individually rechecked before any write-capable test.
3. Shared Hosting Preview is behind Website Studio Preview by two migrations.
4. Production DB lacks Website Studio schema and migration ledger; Website Studio APIs cannot be assumed Production-ready from Preview tests.
5. Nexus remains a separate Pages project/repository/D1. The Nexus Pages project has Production deployments enabled in live settings, consistent with the previously recorded separate production deployment.

## Limits / safety
- Only GET API and D1 SELECT statements used. No D1 mutations, migrations, secret values, Pages settings changes, deployments, R2 activation, DNS changes or paid resources.
- ₹0 spent. Production untouched.
- Full audit remains INCOMPLETE: route/test matrix, exact protected feature Preview binding, Access/security headers, authoritative 25-Nov roadmap and user-operated mobile acceptance remain.
