# Step 229 — Fail-Closed Configuration and Schema Review

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Read-only source, configuration, migration and test review. No live environment, Production/Preview binding, database, account, secret or provider endpoint was accessed or changed.

## Evidence reviewed

- `wrangler.jsonc`
- `functions/_middleware.js`
- `functions/api/_contact.js`
- `functions/api/_platform-auth.js`
- `functions/api/_ai-provider-contract.js`
- `functions/api/_generation-quota.js`
- `functions/api/generate.js` (request-body and input-normalization paths)
- `functions/api/cloud-project.js`
- `functions/api/publish-website.js`
- `tests/platform-auth.test.js`
- `tests/generation-quota.test.js`
- `tests/cloud-project.test.js`
- `tests/publish-website.test.js`
- `migrations/0001_website_contact.sql`
- `migrations/0002_website_cloud_projects.sql`

## Existing fail-closed controls

1. The Pages middleware blocks API requests when Preview D1 isolation is not explicitly enabled. Branch Preview/local requests require `PREVIEW_DB_ISOLATED === "true"`; the production Pages hostname is separately recognized.
2. Platform authentication rejects malformed/oversized tokens, unsupported algorithms, invalid signatures, wrong issuer/audience/role, expired or not-yet-valid claims, malformed user/session UUIDs and revoked sessions. Missing Supabase URL/anon key and session-provider outages return service-unavailable errors rather than authenticating.
3. Public auth configuration exposes only the Supabase URL and anon key; tests verify JWT and service-role secrets are not returned.
4. AI provider selection is restricted to the supported provider list. An unknown provider is marked unsupported; a missing Gemini API key leaves the provider unconfigured. AI request construction validates prompt, model and output-token bounds.
5. Generation quota returns unavailable/denied when D1 is absent and catches account-quota database failures as unavailable. D1 UPSERT statements enforce the limit atomically. The IP quota uses Cloudflare's `CF-Connecting-IP`, not caller-controlled `X-Forwarded-For`.
6. Cloud project and publish handlers check Preview isolation, bound request-body reads, reject invalid JSON/non-object bodies, validate project IDs and Owner Keys, and return errors when required D1/publishing bindings are absent. Publish tests verify an unisolated Preview is rejected before external Cloudflare API access.
7. Project deletion's shared-hosting cleanup path refuses to proceed when R2/schema state cannot be verified, rather than silently deleting the D1 owner record and orphaning assets.
8. The reviewed migrations define core contact and cloud-project tables with required columns, foreign keys and uniqueness constraints. Existing tests cover auth failures, revoked sessions, provider outage, quota exhaustion/concurrency, malformed publish bodies and Preview isolation.

## Configuration and schema gaps / risks

- `wrangler.jsonc` contains a production/root D1 binding and a distinct Preview D1 binding. Preview explicitly sets `PREVIEW_DB_ISOLATED` and requires `SUPABASE_ANON_KEY`; the file does not establish that every other required secret/binding is present in the deployed environments. This review did not inspect Cloudflare dashboard variables or secret values.
- The Preview D1 configuration does not visibly repeat `migrations_dir`. Confirm through a local configuration/schema validation that the intended migration directory is applied to Preview before enabling Preview writes; do not infer database readiness from the binding alone.
- `_platform-auth.js` normalizes the configured Supabase URL by trimming a trailing slash but does not validate it against an explicit HTTPS URL/host allowlist before using it for JWKS, RPC and user fetches. A malformed or misconfigured value should fail during startup/config validation rather than becoming a runtime network destination.
- JWT verification supports HS256 only when a JWT secret is supplied and ES256/RS256 via JWKS. Tests exercise HS256, expired/revoked sessions and provider outage; explicit malformed-JWKS, oversized key-set, unsupported key metadata, and ES256/RS256 regression coverage was not established in the reviewed test file.
- The JWKS cache is process-local and accepts the returned `keys` array after checking only that it is a non-empty array. Individual JWK structure and key-set size are left to WebCrypto/import behavior. Add bounded schema validation and tests for malformed provider responses.
- The AI provider contract bounds model identifier length but accepts any non-empty model string supplied by configuration. A typo or retired model is discovered only at provider request time. Consider a documented model allowlist or a startup configuration check, while retaining a deliberate upgrade path.
- `consumeGenerationQuota` uses a fallback literal salt when no salt is configured. This does not bypass the quota, but it weakens the intended unpredictability of stored IP hashes. Prefer requiring a configured high-entropy salt or clearly document that the hash is pseudonymization rather than a secret-based control.
- The IP quota path assumes D1 operations succeed after the initial binding check; a thrown query error can propagate to the caller. The account quota path catches errors and denies access. Ensure the generation route consistently converts all quota database exceptions to a safe 503 response and never continues to provider work.
- Cloud project GET readiness probes core tables, but a successful probe does not validate every table/column/index used by all actions. Migration mismatch may therefore surface only on a particular action. Add a migration/schema compatibility check or a generated schema contract test.
- The migration review sampled the first two migrations and runtime query assumptions; it is not a complete audit of all 21 migrations, every runtime SQL statement, or the actual deployed D1 schema. No live schema compatibility was tested.
- Request handlers perform substantial runtime validation, but a shared, explicit schema contract for every action/payload is not evidenced. Keep unknown fields harmless and reject invalid nested structures before writes/provider calls.
- The publish GET readiness check and POST configuration checks cover different required values; ensure health/readiness reports do not imply full publishing readiness when D1 schema, project credentials, and provider access have not been verified. Never expose secret values in readiness output.

## Recommended next actions

1. Add pure configuration validators for Supabase URL, required secrets, D1 bindings and AI provider/model settings. Return safe configuration error codes without echoing values.
2. Validate JWKS response shape and cap key count/field sizes; add ES256/RS256 and malformed-JWKS tests.
3. Remove the silent quota-salt fallback for production configuration, or explicitly document its non-secret pseudonymization role and test missing-salt behavior.
4. Make quota storage exceptions consistently fail closed at the generation route before any AI-provider call.
5. Add schema compatibility tests covering all migration files and representative runtime queries; verify Preview migrations only against its isolated database in a separately authorized, controlled workflow.
6. Add negative tests for missing bindings/secrets, malformed URLs, invalid model settings, schema mismatch, malformed nested request objects and provider configuration errors.
7. Keep Production and Preview credentials/bindings separate. Do not enable Preview writes until the isolated database is provisioned and its migrations are confirmed. No dashboard or live database operation is authorized by this review.

## Acceptance

**PARTIAL — multiple critical paths fail closed for missing authentication, quota, D1 and Preview-isolation conditions, and focused tests cover these behaviors. Remaining gaps include centralized configuration validation, stronger JWKS schema validation, quota-salt policy, consistent quota exception handling, full migration/runtime schema coverage and confirmation of deployed environment variables. This is not a certification of the live Production or Preview configuration.**

Documentation-only review. No runtime code, Production/Preview service, database, secret, main branch, paid resource or unrelated project was changed.

**Next sequential task:** WS-MICRO-230 — paid infrastructure blockers.
