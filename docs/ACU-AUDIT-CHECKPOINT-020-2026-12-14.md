# ACU Master Technical Audit — Checkpoint 020
Date: 2026-12-14
Scope: static inventory pass across the remaining top-level API route modules on the active Website Studio feature branch.

## Routes inventoried in this pass
- functions/api/_generation-quota.js (153 lines)
- functions/api/_shared-publish-quota.js (57 lines)
- functions/api/cloud-project.js (537 lines)
- functions/api/contact-submit.js (223 lines)
- functions/api/custom-domain.js (154 lines)
- functions/api/generate.js (833 lines)
- functions/api/media.js (292 lines)
- functions/api/preview-health.js (30 lines)
- functions/api/publish-shared-website.js (332 lines)
- functions/api/publish-website.js (332 lines)
- functions/api/rollback-shared-website.js (230 lines)
- functions/api/shared-domain.js (365 lines)

## Initial route-level observations
- Cloud Project, publish, shared-publish, rollback, custom-domain and shared-domain routes include Preview isolation guards and project/owner authorization checks; deeper SQL/authorization/edge-case review is still required.
- Contact submit has explicit HTTPS Origin normalization and rejects missing Origin for published contact submissions; tenant/project origin checks are present.
- Generation route uses bounded request-body reading, Gemini REST provider endpoint, account/network quota helper, and credit refund path on failed generation. Actual Gemini credential/provider availability and production limits are not tested.
- Media route uses Workers AI for image generation and Gemini REST for video/voice, with request limits and per-IP usage counters. Actual provider availability, media output quality, response-size behavior and quotas are not runtime-verified.
- Publish routes cap payload at 20 MiB and files at 100; shared publish/rollback paths query release/settings/domain/cleanup records and require deeper concurrency/tenant review.
- Preview health returns the isolation flag/DB availability; HTTP 200 alone cannot prove the actual DB UUID. Exact active branch deployment metadata is the authoritative evidence for its binding.

## Important audit boundaries
- This was a route inventory/static signal pass, not a full line-by-line security audit of all 12 route modules. No exploit, provider request, publish action, or mutation was attempted.
- No D1 writes, migrations, Cloudflare config changes, deploy, merge or spending occurred.
- Full audit remains NOT COMPLETE. Next: deep review every route, all remaining source modules, tests, scripts, workflows, Worker code, and cross-check every route against its tests and migration schema.