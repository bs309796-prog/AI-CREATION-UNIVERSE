# Website Studio — Scalable Hosting Architecture

Status: design approved for implementation planning; infrastructure is NOT provisioned and the current Pages publisher remains active.

## 1. Current implementation and scale limit

- `functions/api/publish-website.js` creates one Cloudflare Pages project per Website Studio project, named `acu-site-<project-id-prefix>`.
- Each publish uploads the site's files to that Pages project and creates a deployment.
- The publisher checks the account's Pages project count and returns an explicit error when it reaches 100 projects.
- This is a workable early-stage path, but it is not the long-term multi-tenant hosting architecture for a SaaS product.
- Existing custom-domain support is coupled to each individual Pages project. Do not assume it can be transferred to a shared Worker without a separate domain-routing and certificate design.

## 2. Target shared-hosting architecture

Use one shared Cloudflare Worker for published websites, one shared R2 bucket for immutable site assets, and D1 records for tenant routing and release metadata.

### Request flow

1. A visitor requests a published hostname and path.
2. The shared Worker normalizes the hostname and path and looks up an active hostname-to-project mapping in D1.
3. The Worker resolves the current published release for that project.
4. It reads the matching object from R2 using an immutable key:
   `sites/<project-id>/releases/<release-id>/<normalized-path>`.
5. It returns the stored bytes with the recorded content type, safe cache headers, and an appropriate not-found response.
6. Contact form submissions are routed to the platform's existing contact API logic; the tenant's project ID is derived from the trusted hostname mapping, not accepted as an arbitrary visitor-supplied project ID.

### Data model (proposed; not migrated)

- `website_site_releases`: project ID, release ID, status, created time, and published manifest metadata.
- `website_site_domains`: normalized hostname, project ID, verification state, TLS state, and primary-domain flag.
- `website_site_settings`: project ID, current release ID, site visibility/status, and optional platform subdomain.
- R2 object keys are immutable per release. A publish creates a new release and then atomically switches the project's active release pointer. Rollback changes that pointer; it does not overwrite the prior release.

## 3. Domain strategy

- Platform subdomains should be provisioned under one platform-owned zone and routed to the shared Worker.
- Customer-owned custom domains need explicit hostname ownership verification and managed TLS.
- Before implementing external customer domains, confirm Cloudflare account eligibility and configuration for Cloudflare for SaaS / Custom Hostnames (or the selected supported multi-tenant product). A normal Pages custom-domain binding is not equivalent.
- Never mark a domain active until ownership verification and certificate status are confirmed.
- Prevent hostname takeover by enforcing unique normalized hostnames and checking ownership during every domain lifecycle transition.

## 4. Security and reliability requirements

- Keep the R2 bucket private; public access must pass through the Worker.
- Require Owner Key authentication for publish, rollback, domain changes, and deletion.
- Validate every uploaded relative path; reject traversal, encoded separators, duplicate normalized paths, and reserved platform/API paths.
- Enforce per-site file-count, per-file, and total-release size limits before writing to R2.
- Store content type and optional content hash with each object; do not trust visitor-supplied metadata.
- Use immutable release keys, a D1 active-release pointer, and rollback support.
- Add rate limits to publish and domain-verification endpoints.
- Keep visitor contact messages isolated by project and retain the current owner-authenticated inbox controls.
- Add a retention/cleanup process for expired releases and abandoned uploads; do not delete the active release or the rollback window.
- Log operational identifiers and status codes, not Owner Keys, raw IP addresses, or message contents.

## 5. Safe migration plan

1. Confirm Cloudflare account capabilities, Workers/R2 limits, and the selected customer-domain product.
2. Provision a dedicated R2 bucket and a separate shared Worker environment. Do not reuse or mutate the Production D1 binding during setup.
3. Create isolated Preview D1 and R2 resources and bind them only to Preview.
4. Add D1 migrations for release metadata and hostname mappings.
5. Implement and test R2 upload, path normalization, host routing, cache behavior, 404 handling, and rollback in Preview.
6. Add a feature flag so new test projects can use shared hosting while existing Pages-hosted sites continue to work.
7. Verify platform subdomains and one controlled test custom domain end-to-end.
8. Add migration tooling to copy existing Pages site assets and metadata to R2 without changing their public URLs prematurely.
9. Only after complete verification, plan a separately approved gradual production rollout.

## 6. External prerequisites and current safety boundary

Not yet provisioned or changed:
- R2 bucket and its exact name.
- Shared Worker deployment and route.
- Preview-only D1 database and bindings.
- Cloudflare for SaaS / Custom Hostnames eligibility and configuration.
- Any production hostname or DNS records.

No bucket name, account feature entitlement, database ID, route, or DNS record is assumed. Do not create or apply these resources without the user's explicit approval. Existing Pages publishing must remain available until shared hosting passes Preview verification and a controlled migration is approved.


## 7. Shared Worker runtime — implementation update

Draft runtime code now exists at `workers/published-sites/index.js` and its D1 schema is in `migrations/0005_shared_site_hosting.sql`.

Implemented in source:
- Resolve an incoming hostname only when its domain record is verified, TLS is active, and the website is published.
- Resolve the active release and serve site objects from the private `SITE_ASSETS` R2 binding.
- Normalize root and trailing-slash routes to `index.html`; reject malformed paths, encoded separators, and traversal segments.
- Add MIME types, ETags, cache policy, and basic security response headers.
- Route contact submissions through the existing contact handler using the verified hostname's project ID, overriding any visitor-supplied project ID; support CORS preflight.
- Add worker tests for published asset delivery, nested routes, unknown domains, unsafe paths, missing bindings, tenant-isolated contact submission, and CORS preflight.

Implemented in source but not runtime verified:
- R2 upload/publish endpoint, immutable release manifests, atomic activation, owner-authenticated release history, and rollback.
- Domain registration, ownership/TLS state transitions, platform-subdomain routing, and release rollback now have source implementations; they have not been exercised against a real Cloudflare for SaaS zone or live DNS/certificates.
- The Preview Worker configuration template exists, but actual Preview D1/R2 resources, bindings, secrets, Worker deployment, routes, wildcard DNS/TLS, and migration application remain outstanding.
- Runtime test execution and end-to-end verification remain deferred to the final Website Studio audit.

This runtime is not connected to Production and cannot serve sites until the external bindings, database migration, domain records, and deployment are configured in isolated Preview.


## 8. Shared R2 publishing endpoint — implementation update

Draft endpoint: `functions/api/publish-shared-website.js`.

Implemented in source:
- Require both D1 and the private R2 `SITE_ASSETS` binding; return 503 when either is absent.
- Authenticate publishing with the existing project Owner Key hash stored in `website_cloud_projects`.
- Enforce the 20 MB total upload limit, 100-file limit, valid relative paths, duplicate-path rejection, reserved `api/` path protection, and mandatory `index.html`.
- Derive content types from validated file extensions instead of trusting caller-supplied MIME values.
- Upload immutable per-release objects under `sites/<project-id>/releases/<release-id>/...`.
- Record the release manifest, then use a D1 batch to archive the previous published release, mark the new release published, and switch the active release pointer.
- Mark a failed release and remove partial R2 objects when upload or the D1 activation batch fails. If activation committed but a concurrent publish/rollback wins or final verification is unavailable, retain immutable objects; deleting them could race with a rollback that has already checked those objects.
- Add regression tests for successful activation, wrong Owner Key, traversal/reserved paths, missing index, and R2 failure.

Remaining before this path is usable:
- Provision isolated Preview D1 and R2 resources; bind the private R2 bucket as `SITE_ASSETS` to both the Pages Functions publisher and shared Worker.
- Apply migrations 0005–0010 to Preview only and verify all required tables and indexes.
- Configure the Cloudflare for SaaS fallback origin, platform hostname zone, wildcard DNS/TLS, Worker routes, and Preview-only API secrets.
- Deploy the shared Worker in Preview, then execute the automated suite and verify publish, contact routing, domain lifecycle, retention and rollback under runtime conditions.

No R2 bucket, database migration, DNS record, or Worker deployment has been created or changed.


## 9. Website Studio feature-flag integration — development update

- The Website Studio Publish / Update action now checks the shared publisher's non-mutating readiness endpoint before selecting a publishing backend.
- If `SHARED_HOSTING_ENABLED=true` and the D1, private R2, and `SHARED_HOSTING_DOMAIN` configuration are present, it publishes immutable files through the shared R2 endpoint and stores the returned platform URL.
- If shared hosting is disabled, the existing per-site Cloudflare Pages publisher remains the default and is unchanged.
- If the feature flag is enabled but configuration is incomplete, publishing stops with a clear error rather than silently falling back to a different backend.
- The shared publisher derives a stable platform hostname from the project ID, checks for hostname ownership collisions, and records the verified platform hostname alongside the active release. This assumes the operator has already provisioned wildcard DNS, Worker routing, and wildcard TLS for the configured platform domain before enabling the feature flag.
- Added regression coverage for disabled mode, readiness detection, platform URL generation, and invalid domain configuration.
- The Website Studio UI is connected to the source-level shared publishing and release-history endpoints. No R2 bucket, Worker, DNS, wildcard certificate, D1 migration, or feature flag has been configured or deployed. Keep the flag disabled until isolated Preview infrastructure and runtime tests pass.


## 10. Owner-authenticated release rollback — development update

- Added `functions/api/rollback-shared-website.js` for restoring a previously published immutable release.
- Requires the project's private Owner Key and checks that the target release belongs to the same project and is already published or archived.
- Requires an active, verified primary platform hostname before changing the release pointer.
- Uses a single D1 batch to archive the current release, reactivate the selected release, and update the active-release pointer.
- Rejects failed or incomplete uploads and returns an idempotent success when the requested release is already active.
- Added regression tests for successful rollback, wrong Owner Key, failed release rejection, missing hostname, idempotency, and disabled feature flag.
- Added an Owner Key-authenticated release-list action in the same POST endpoint; the Owner Key is sent in the request body rather than a URL.
- Connected Website Studio to a Shared Release History panel with Restore controls. Restoring saves the selected release URL/provider back into the cloud project record.
- The release history and rollback UI/API have not been run against a real D1 database. Rollback remains unavailable until isolated Preview migrations and Worker routing are configured and verified.
- Publish and rollback now verify the active pointer after their atomic D1 batch using a `first-primary` D1 session. A concurrent winner produces HTTP 409 rather than a false success. Rollback validates the target manifest and checks every R2 object before changing the pointer.


## 11. Isolated Preview Worker configuration template

- Added `workers/published-sites/wrangler.preview.example.jsonc` as a separate Worker configuration template. It declares the `DB` D1 binding, private `SITE_ASSETS` R2 binding, and keeps `SHARED_HOSTING_ENABLED=false` by default.
- The database ID, database name, and bucket name are intentionally placeholders. The template is not deployable until dedicated Preview resources are created and those placeholders are replaced.
- `workers_dev` is disabled and no route, custom hostname, DNS record, or TLS certificate is declared. This avoids accidentally exposing the draft runtime.
- Do not copy the Production D1 ID from the root Pages `wrangler.jsonc`. Do not apply migrations 0003–0005 to Production. Apply the required migrations only after the isolated Preview D1 database and bindings have been confirmed.
- This config template is preparation only; no Cloudflare resource has been created, deployed, or changed.


## 12. Shared publishing abuse protection

- Added an atomic D1-backed hourly quota for shared website publishes: five authenticated publish attempts per Website ID per UTC hour.
- The counter is keyed by the authenticated Website ID, not a visitor-controlled IP address, so rotating client IP headers cannot bypass it. Migration 0006 adds a foreign key with cascading cleanup when the owner deletes the project; raw Owner Keys and IP addresses are never stored in the limiter.
- The endpoint validates the Owner Key and all release paths before consuming a quota slot. It returns HTTP 429 with `Retry-After`, remaining count, and reset time when the limit is reached.
- If the quota table is missing or D1 is unavailable, shared publishing fails closed with HTTP 503 rather than allowing unmetered uploads.
- Added `migrations/0006_shared_publish_limits.sql` and regression tests for hourly reset, project isolation, blocking, and fail-closed behavior.
- Migration 0006 is not applied anywhere. The quota is source-only until isolated Preview D1 is provisioned and the migration is safely applied there.


- Shared-hosting readiness now also checks for the publish-quota table introduced by migration 0006. The UI therefore reports the backend as not ready until both hosting schema (0005) and publishing protection schema (0006) are present; it cannot advertise a ready state only to fail the first publish.

- Cloud Project deletion also verifies that no shared-hosting tenant record remains when the R2 binding is absent, even if the feature flag has since been turned off. It retains the cloud project and returns 503 rather than deleting routing metadata while leaving inaccessible R2 objects behind.

- The quota helper also prunes per-project hourly counter windows older than seven days during the next publish attempt. Project deletion cascades any remaining quota rows through the migration's foreign key.

- Shared Worker contact submissions are read with a bounded 16 KiB stream before parsing or forwarding. Unsupported media types, malformed UTF-8/JSON, non-object JSON, and oversized bodies are rejected before the contact-message handler is invoked.

- AI-generated website schema URLs are validated before reaching the editor: navigation targets are restricted to HTTPS, same-site relative links, fragments, `mailto:`, or `tel:`; generated image/background URLs must be HTTPS. Unsafe schemes such as `javascript:` and `data:` are removed.


## 13. Release concurrency and cloud project transaction hardening — 2026-12-01

- Shared publish/rollback activation checks now read from the D1 primary after the atomic batch. This avoids relying on a potentially lagging read replica for the success/conflict decision.
- Publish preserves immutable R2 objects after a committed activation if a concurrent operation wins or verification becomes unavailable; it does not delete data that a rollback may already have preflighted.
- Cloud project save and restore now increment version numbers, update the Owner Inbox metadata, create snapshots, and prune history in atomic D1 batches. Deleting a cloud project also removes its D1 records atomically after shared asset cleanup.
- Validation commit `2a8324e`: 130 regression tests passed, 0 failed; Vite production build passed. Cloudflare Pages Preview build deployed successfully at [Preview](https://4712c17a.ai-creation-universe.pages.dev).
- These checks do not provision or exercise the shared Worker, private R2 bucket, Preview D1, migrations 0005–0010, DNS, or TLS. The root Pages config still has no Preview D1 override; treat Preview D1 writes as potentially Production writes until isolation is provisioned.

## 14. Readiness dependency and imported URL hardening — 2026-12-01

- The shared publisher's readiness endpoint now verifies all prerequisite D1 tables: cloud projects and versions, contact owners/messages/rate limits, shared releases/settings/domains, and shared publishing quotas.
- Imported project backups now discard unsafe or non-HTTPS published-site URLs; only a valid HTTPS origin is retained.
- Cloud project reads and post-write verification use D1 primary sessions where available to avoid stale replica results.
- Latest validation: 134 regression tests passed, 0 failed; Vite production build passed. Preview deployment for the same commit was still in progress at documentation time.
- No Preview D1/R2/Worker resource, migration, DNS, TLS, or Production setting has been provisioned or changed.

## 15. Preview D1 write-isolation guard — 2026-12-01

- Since the Pages Preview environment currently has no separate D1 binding, all Website Studio mutation endpoints now reject requests from branch/hash `*.ai-creation-universe.pages.dev` hosts with HTTP 503 by default.
- The guard permits the Production Pages hostname, local development, and custom domains. A Preview or local development environment may opt in only by setting `PREVIEW_DB_ISOLATED=true` after its D1 binding is verified to be a dedicated non-Production database and migrations 0001–0006 are applied.
- Guarded operations include AI quota/generation, cloud project mutations, contact submissions and Owner Inbox operations, Pages publishing, custom-domain lifecycle changes, shared publish, and rollback.
- Latest validation: 145 tests passed, 0 failed; Vite production build and Cloudflare Pages Preview deployment succeeded. Shared Worker, private R2, Preview D1, migrations, DNS, and TLS remain unprovisioned.

## 16. Static renderer image-source safety — 2026-12-01

- Website HTML rendering now validates image sources before emitting `src`: HTTPS external sources must be credential-free, local asset paths must be same-origin and traversal-free, and uploaded raster data URLs are bounded to 1 MB.
- HTTP, protocol-relative, SVG data, malformed, credentialed, encoded-separator, and traversal image sources are rejected.
- Regression suite: 148 passed, 0 failed; Vite production build passed. Preview build for the same source commit was still in progress at documentation time.

## 17. Hostname ownership and Preview contact routing — 2026-12-01

- The shared publisher's platform-hostname upsert now fails atomically if the hostname is already owned by another project. The failed batch does not switch the active release or reassign the hostname; partial uploaded R2 objects are cleaned and the endpoint returns HTTP 409.
- Contact form HTML generated on a Pages Preview host now posts to that same Preview host, where the D1 isolation guard blocks writes by default. Production and custom Studio hosts continue to use the Production contact endpoint.
- Regression suite: 152 passed, 0 failed; Vite production build passed. Preview deployment for the latest commit was still in progress at documentation time.

## 18. Local/Preview contact API routing — 2026-12-01

- Generated contact forms now use the matching Studio origin for Production Pages, branch/hash Preview, and local development. This prevents a Preview/local form from bypassing the write-isolation guard by sending directly to Production.
- Custom Studio domains continue to route to the stable Production contact endpoint.
- Local development write routes are guarded by the same `PREVIEW_DB_ISOLATED` opt-in as Preview deployments.
- Validation: 152 tests passed, 0 failed; Vite production build passed.

## 19. Global Preview API isolation middleware — 2026-12-01

- A Pages Functions root middleware now blocks every `/api/*` request from branch/hash Preview and local development hosts unless `PREVIEW_DB_ISOLATED=true` is explicitly set after a dedicated non-Production D1 binding is verified.
- This guard executes before individual route handlers and protects all API namespaces, not only Website Studio. Production Pages and static asset requests remain available.
- Regression suite: 155 passed, 0 failed; Vite production build passed. Preview deployment for this source commit was still in progress at documentation time.

## 20. Owner Inbox read-state action — 2026-12-01

- The Owner Inbox API supports an owner-authenticated `markRead` action, and the Studio UI exposes a “Mark as Read” control alongside delete/export.
- The UI marks the message as read only after the API confirms the D1 update.
- Regression suite: 156 passed, 0 failed; Vite production build passed.

## 21. Owner Inbox request-shape validation — 2026-12-01

- Owner Inbox claim and message routes reject non-object JSON bodies (null, arrays, strings, and numbers) with HTTP 400 before reading fields or touching D1.
- Regression suite: 157 passed, 0 failed; Vite production build passed.
## 13. Shared custom-hostname lifecycle — implementation update

- Added `migrations/0008_shared_custom_domains.sql` to retain Cloudflare custom-hostname identifiers and separate ownership/TLS validation records.
- Added `functions/api/shared-domain.js` to manage Cloudflare for SaaS custom hostnames using an owner-authenticated API: create, status refresh, validation retry, removal, and primary-domain selection.
- The API uses the Cloudflare Custom Hostnames API and requires an explicitly configured fallback CNAME target. Hostname ownership activation and certificate activation are tracked separately; a hostname is considered ready only when both provider status fields are `active`.
- The shared Worker already routes only D1 hostnames with verified ownership, active TLS, and published site status. The new API updates those D1 fields after reading the provider status.
- Website Studio now displays both ownership TXT and certificate validation records, CNAME instructions, retry/status controls, primary-domain selection, and removal. Canonical URLs and sitemap generation now prefer a verified, TLS-active primary shared custom domain.
- Required Preview-only settings: `SHARED_HOSTING_ENABLED=true`, `SHARED_CUSTOM_DOMAINS_ENABLED=true`, `CLOUDFLARE_ZONE_ID`, secret `CLOUDFLARE_API_TOKEN` (SSL and Certificates Write), and `SHARED_HOSTING_CNAME_TARGET`. The Cloudflare for SaaS zone must have the correct fallback origin configured before DNS is changed.
- No external Cloudflare resources, secrets, DNS records, certificates, or Production settings were changed. The feature remains disabled until Cloudflare for SaaS eligibility and isolated Preview infrastructure are confirmed.


## 14. Shared release retention and rollback safety — implementation update

- Added `migrations/0009_shared_release_retention.sql` to coordinate release deletion with concurrent rollback attempts.
- The shared Worker daily Cron now cleans archived releases older than 30 days and failed/abandoned uploads older than 24 hours. It never selects the active release pointer.
- Before deleting R2 assets, the Worker acquires a D1 cleanup lock for that exact project/release pair and validates the immutable manifest. Invalid manifests or R2 errors preserve the release metadata and clear the lock so cleanup can be retried.
- Rollback checks for cleanup locks and its final D1 activation statement is conditional on the lock still being absent. This closes the race where rollback could restore a release after the cleanup process had started deleting its assets.
- Shared publishing readiness checks for the cleanup-lock table. The Worker Cron and migration are source-only until isolated Preview D1/R2 resources are provisioned and verified.


## Interrupted retention cleanup recovery

- Release cleanup locks older than 10 minutes can be renewed by the next scheduled run, allowing an interrupted Worker execution to resume idempotent R2 deletion.
- If manifest validation fails before any object deletion, the lock is cleared so rollback remains possible. If R2 deletion or final D1 deletion fails, the lock is retained and rollback remains blocked until a later scheduled retry completes.


## Archive-age retention correction

- Migration `0010_shared_release_archive_timestamps.sql` records when a release is archived; existing archived rows receive a new 30-day grace period on migration.
- Publishing and rollback set/clear `archived_at`; scheduled retention deletes archived releases only after 30 days from that timestamp, while failed/uploading releases still use their creation time for the 24-hour cleanup window.
- Publish readiness and rollback history require migration 0010. No migration has been applied in Preview or Production.


## 15. Architecture and operational boundary review — 2026-12-29

The current implementation and test evidence were reconciled against the target design:

- **Tenant boundary:** D1 routing, release metadata, publish quota and R2 object keys are project-scoped. Owner authentication is checked against the target project before publish; cross-tenant publish and quota-isolation regressions are covered.
- **Delivery boundary:** the published-sites Worker serves only verified hostnames with active TLS and published releases. It resolves the active release through D1 and reads only the matching `sites/<project-id>/releases/<release-id>/...` R2 prefix. The bucket must remain private.
- **Release lifecycle:** publish creates immutable release objects and atomically updates D1 active-release metadata; rollback switches the pointer; retention cleanup excludes the active release and uses a per-release lock.
- **Customer data:** contact messages are routed from the trusted hostname mapping. Owner Inbox data is project-scoped and is removed during verified project deletion after hosting cleanup.
- **Abuse and privacy:** shared publish quota is project-scoped and fail-closed; diagnostic logs use fixed messages rather than raw exception text; health responses expose only coarse readiness flags.
- **Compatibility:** the existing per-site Cloudflare Pages publisher remains the default while shared hosting is disabled. Incomplete shared-hosting configuration must not silently switch backends.
- **Operational prerequisites:** the Preview Worker configuration remains a placeholder template. A real Preview D1 database, private R2 bucket, bindings, Worker deployment/route, platform hostname zone, wildcard DNS/TLS and applied Preview migrations are separate prerequisites. No values or entitlements are inferred.
- **Rollout boundary:** no shared-hosting infrastructure is considered production-ready from mock-backed tests or source presence. Provisioning, live domain/TLS verification, real R2/D1 runtime checks, migration and any Production rollout require a separately approved isolated Preview plan and explicit owner approval for Production.

This is an architecture/control review only. It does not provision infrastructure, apply migrations, enable shared hosting, change DNS, deploy a Worker, or alter the existing Pages publisher.
