# ACU Master Technical Audit — Checkpoint 017
Date: 2026-12-14
Scope: account, billing, contact-inbox route sample; workflows, Preview smoke/provision scripts; published-sites Worker entry.

## Findings
- Nested route inventory: account has claim-project.js, config.js, me.js, projects.js; billing has plans.js; contact-inbox has claim.js and messages.js. Published-sites Worker has index.js plus preview config example.
- Account me GET performs an INSERT ... ON CONFLICT UPDATE to acu_user_profiles while handling a GET request. This is a state mutation on a read-method route; assess HTTP semantics, retry behavior, cache/proxy expectations, and whether profile upsert should be separated into an explicit mutation or idempotent lifecycle hook.
- Account claim-project verifies email-verified Supabase JWT and existing Owner Key hash before linking owner_user_id; concurrency update is guarded by owner_user_id null-or-same. Full race/DB integration tests still needed.
- Public account config returns Supabase URL and anon key only when both configured; this is expected public client configuration, but verify allowed env scope and origin/CSP policy.
- Billing plans route exposes only active public plan fields and does not expose provider identifiers or raw entitlements. Actual billing checkout/webhook routes were not found in the listed billing directory; full payments implementation may live elsewhere and needs route inventory/search.
- Contact inbox claim is idempotent for same key and rejects different key; messages route authenticates owner and supports retention 30/90/180/365 days with deletion of expired messages. Review pagination, rate limits, PII minimization and access logs in full route.
- CI workflows run npm test and npm run build. Feature validation workflow runs preview-smoke only on manual/push for feature branch; PR runs do not run deployed Preview smoke. Build workflow has a separate Preview D1 provisioning job on website-studio-completion push when credentials exist; inspect remaining workflow steps and zero-cost safeguards before treating as safe.
- Preview smoke script uses HTTPS Pages suffix validation and optional paired Access service-token headers. Preview D1 provisioning script requires Cloudflare API token/account ID and Wrangler; this is a paid/permission-sensitive external mutation if executed, and was not run.
- Published-sites Worker begins with hostname/path normalization and imports contact submission handler; full Worker review remains pending.

## Limits
- Source review only; no tests executed, no browser/Worker runtime tests, no Cloudflare API mutation, no D1 writes, no deployment/merge, no spending.
- Audit is still NOT COMPLETE. This checkpoint is a partial review, not acceptance or completion evidence.