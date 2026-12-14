# ACU Master Technical Audit — Checkpoint 013
Date: 2026-12-14
Branch: website-studio-step1-editor-accessibility
Scope: project build/config, consolidated master-plan review, middleware/Preview D1 isolation, Blog and Store API route review.
Mode: Read-only. No runtime tests, source changes, D1 writes, Cloudflare changes, merge, deployment, or spending.

## 1. Build and package configuration
- `package.json`: Vite 6 / React 19, JSZip, Supabase JS; scripts are dev/build/preview and Node's built-in test runner (`node --test`). No lint, typecheck, or dedicated e2e script is declared here.
- `wrangler.jsonc`: Pages output is `dist`; Production `DB` points to `acu-main-db` UUID `7748e174-b1ff-4d00-ae99-33155bd2dafb`; Preview env declares dedicated `acu-website-studio-preview-db` UUID `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` and `PREVIEW_DB_ISOLATED=true`; Workers AI binding `AI` is declared in both.
- Important reconciliation: source config declares the correct dedicated Preview DB, but earlier direct Cloudflare Pages/deployment metadata read-back reported the Preview `DB` binding as the Production DB. These sources conflict. Actual deployed runtime binding identity remains UNVERIFIED and release-blocking; source config alone does not prove deployed binding.
- Performance budget plugin logs gzip targets (250 KiB initial JS, 350 KiB Studio chunk) but is advisory and does not fail build if exceeded.
- Guessed Wrangler TOML, TypeScript Vite config, tsconfig and guessed workflow filenames were not found. Do not treat these 404s as proof no workflow/config exists; exact workflow paths still need inventory.

## 2. Consolidated product roadmap review
Read the consolidated `docs/AI-CREATION-UNIVERSE-MASTER-PLAN.md` in line ranges through line 540. It explicitly supplements, not replaces, the original user-approved 25 Nov roadmap. It sets a much broader product scope than Website Studio alone:
- Core platform and environment separation/security/backup/recovery.
- Website Studio full Phase B acceptance gates.
- Nexus/tournament, Game Studio, App Studio, multi-AI, accounts, cloud workspace, AI assistant, Marketplace, payments, Admin and final launch phases.
- Website Studio is not 100% until every Phase B feature is evidenced in actual configured Preview, exports work on target devices, publishing/forms/cloud/custom domain are real, security/cost controls are addressed, bugs are fixed and owner approves.
- The 30 Nov consolidated roadmap includes historical status updates through 2 Dec, but does not provide the exact original 25 Nov roadmap. Original requirement-by-requirement traceability remains incomplete.
- The plan itself states the original roadmap remains in scope even if not repeated in the consolidated document. No final completion percentage can be safely calculated until original source and a deduplicated requirement ledger are reconciled.

## 3. Preview isolation code review
- `functions/_middleware.js` gates all paths beginning `/api/` using `previewDatabaseIsolated(request, env)`; requests outside `/api/` pass through.
- `functions/api/_contact.js` isolation logic:
  - Exact production hostname `ai-creation-universe.pages.dev` returns true (production DB is expected there).
  - Any hostname containing `ai-creation-universe.pages.dev`, plus localhost, requires `PREVIEW_DB_ISOLATED === "true"`.
  - Other/unrecognized hostnames return true by default.
- Security follow-up: hostname classification uses substring matching rather than a strict hostname suffix/dot-boundary allowlist, and unknown hostnames fail open. Review whether custom domains or arbitrary hostnames can reach Pages Functions; adopt an explicit known-host policy with fail-closed behavior for unrecognized Preview hosts. This is a source-level concern, not a proven exploit.
- The production hostname bypass is expected for production requests; Preview safety still depends on exact deployed DB binding and env var. Because Cloudflare read-back and source config conflict, do not write to Preview or claim isolation verified.
- Blog and Store handlers call the isolation guard before DB operations on GET/POST paths reviewed. This is useful defense in depth but does not correct a wrong DB binding or the guard's host-classification weakness.

## 4. Blog API review (partial file-level review)
- `functions/api/website-blog.js`: bounded streaming JSON body (96 KiB), strict UTF-8/JSON parse, no-store/nosniff response headers, SHA-256 Owner Key verification with constant-time comparison, optional platform-user identity, tenant-scoped project/category/post operations, bounded text/tag/slug fields, HTTPS cover images, published-only public reads (per plan and handler structure).
- The full 17 KB file has not yet been audited line-by-line in this checkpoint; endpoint-specific authorization/origin/method/SQL and pagination behavior need a separate pass.

## 5. Store API review (partial file-level review)
- `functions/api/website-store.js`: bounded 64 KiB request reader, strict JSON parse, project ID and Owner Key formats, SHA-256 hash verification, constant-time compare, tenant-scoped product/category/settings queries, verified-origin check for public GET, isolation guard before DB access.
- The full 21 KB file has not yet been audited line-by-line in this checkpoint; checkout/COD/order/payment, stock concurrency, origin handling and admin operations require a separate pass.
- Do not enable paid checkout or any paid service under the user's ₹0 constraint.

## 6. Remaining audit work
- Exact GitHub tree/workflow inventory and all 25+ Functions routes line-level review.
- Complete Blog and Store endpoint review and all helper/callsite tests.
- All Worker scripts, migrations, deployment scripts, CI workflows, configuration and docs.
- Original 25 Nov roadmap retrieval and complete requirement traceability.
- Current exact-head CI/run evidence and real runtime/browser/device acceptance.
- Reconcile source wrangler config with Cloudflare deployed Preview binding metadata.
- Nexus separate repository and data preservation review, if authorized access exists.

## 7. Safety and status
- No code changed; no tests executed; no D1 writes; no Cloudflare settings/secrets changed; no PR merged; no deployment; no paid resource or spending.
- Full-system audit remains NOT COMPLETE. Do not call Website Studio complete or provide a percentage based on partial inventory.
