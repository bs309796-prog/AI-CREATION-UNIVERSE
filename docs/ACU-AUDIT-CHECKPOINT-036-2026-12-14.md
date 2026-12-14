# ACU Audit Checkpoint 036 — 14 December 2026
## Focus: Account, billing, inbox claim and custom/shared domain source review

Source ref: `website-studio-step1-editor-accessibility`
Source SHA baseline: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`

### Files reviewed
- `functions/api/account/config.js`
- `functions/api/account/me.js`
- `functions/api/account/projects.js`
- `functions/api/account/claim-project.js`
- `functions/api/billing/plans.js`
- `functions/api/contact-inbox/claim.js`
- `functions/api/custom-domain.js`
- `functions/api/shared-domain.js`
- `functions/api/preview-health.js`
- `tests/custom-domain.test.js`
- `tests/shared-domain.test.js` (initial retrieval batch returned NOT_FOUND; exact path must be confirmed from tree)
- `tests/account.test.js`, `tests/account-projects.test.js`, `tests/billing-plans.test.js` (initial retrieval batch returned NOT_FOUND; exact paths must be confirmed from tree)

### Account and billing observations
1. `account/config.js` returns `publicPlatformAuthConfig(env)` with no-store. Confirm helper returns only public Supabase URL/anon key and never service-role/secret values; helper was reviewed separately in prior auth source audit.
2. `account/me.js` GET requires platform JWT and isolated Preview DB, but performs INSERT ... ON CONFLICT UPDATE of profile on every read. This is deliberate write-on-read and must be covered by isolation, rate/abuse and update semantics; do not use as a harmless read-only health probe.
3. `account/projects.js` scopes project list to authenticated `owner_user_id`, returns max 100 and excludes Owner Key.
4. `account/claim-project.js` requires verified email and valid Owner Key hash. It SELECTs current owner, then UPDATEs with a conditional owner-null/same-user predicate but does not inspect D1 changed-row count. A concurrent claim could win after the SELECT while this request's UPDATE changes zero rows; handler may still return success. Add atomic conditional claim with RETURNING/changed-row acknowledgement and concurrency test.
5. `billing/plans.js` exposes only active public plan fields (code/name/order/INR amounts/credits), validates nonnegative safe integers and uses no-store/short public cache. No payment secrets/customer IDs/raw entitlements are selected.

### Contact inbox claim
- Bounded 8 KB body, valid project UUID and Owner Key format; hashes key and inserts owner activation.
- Duplicate activation is idempotent only for same hash; conflicting key returns 409 with restore guidance.
- DB insert race is caught and existing owner re-read; same key succeeds, different key fails. This is safer than a blind overwrite.
- No live D1 claim test was run.

### Custom domain (Pages per-site)
- Requires isolated Preview, Account ID/API token/D1, valid hostname, project Owner Key and Cloudflare Pages API response matching requested hostname/status.
- Supports add/status/retry/remove; rate limits preserve Retry-After; 5xx maps to 503. Remove removes domain from Pages project but deliberately leaves website published.
- Tests mock Cloudflare fetch and fake D1; they cover pending add, status, retry, 429, 503, invalid URL/JSON/oversize, missing credentials and mismatched/missing provider result. They do not prove live API permissions, DNS/TLS, Pages deployment or actual account limits.

### Shared custom domain (Cloudflare for SaaS)
- Separate from Pages per-site custom-domain route. Requires shared hosting enabled, zone ID/token, CNAME target, D1 and migration 0008; new additions/primary changes require explicit creation flag.
- Requires owner-key hash and a shared-hosted published site; blocks platform/reserved Pages hostnames; caps 5 custom domains per project; checks global hostname conflict.
- Compensates provider hostname creation by deleting it if D1 persist fails; status/retry refresh provider and persist verification/TLS state; primary requires verified+TLS active and platform fallback.
- Need finish reading remaining action branches and test inventory. Provider API/D1 compensation is only statically inspected; no actual API request or D1 mutation.

### Preview health
- Reports database availability and isolation status; non-production Pages branches/local are identified as preview. This is a readiness signal only, not owner authentication or proof every route is correctly isolated.

### Important distinction
Pages custom domains and Shared Hosting custom domains are separate implementations, separate Cloudflare APIs/configuration and separate persistence. Do not conflate their readiness or UI status.

### Next queue
- Confirm exact account/billing/shared-domain test filenames and inspect them.
- Review complete shared-domain remove/primary action branches and all D1 changes.
- Test atomic claim-project race and account GET write-on-read behavior.
- Verify public auth config output shape and environment-specific auth settings.
- Finish remaining route and UI audit; verify exact Preview D1 and Cloudflare bindings; reconcile 25-Nov master plan.

### Safety
No tests executed, no account/project claim, no D1 write, no Cloudflare API/domain mutation, no provider call, no migration, no PR/merge/deployment/config/secret/Access/DNS change and no spending. Full audit remains **NOT COMPLETE**.
