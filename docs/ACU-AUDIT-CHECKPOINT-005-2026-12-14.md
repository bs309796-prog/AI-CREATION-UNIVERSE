# ACU Audit Checkpoint 005 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Additional review of cloud-project API, account auth, Store/Blog public-origin controls, media APIs, active editor persistence, deployment scripts and published-site Worker. No production writes or infrastructure changes.

## 1. New high-priority cloud-project authorization/data-consistency finding
File: `functions/api/cloud-project.js`, action `save`, lines 278–334.
- The API first tries Owner Key authentication.
- If a syntactically valid Owner Key is supplied but does not match, a signed-in `platformUser` can still be accepted through the `owner_user_id` account-owner fallback.
- Later, `ownerKeyHash` is assigned as `ownerKeyValid ? sha256Hex(ownerKey) : owner.owner_key_hash`.
- Existing cloud project update does not change `website_cloud_projects.owner_key_hash`, but the same batch upserts `website_contact_owners.owner_key_hash` using this selected hash.
- Therefore, an account owner who submits a valid-shaped but incorrect/stale Owner Key while saving can cause the Owner Inbox owner-key hash to be replaced with the wrong key while the cloud project's authoritative owner-key hash remains unchanged. This can lock out the legitimate Owner Inbox key or create inconsistent credentials between the cloud project and Inbox.
- Fix direction (not applied): derive the Inbox hash only from the authoritative stored `owner.owner_key_hash` when access is granted via account ownership; use the supplied key hash only after it independently matches the project Owner Key or during verified new-project creation. Add regression test: account owner + wrong but well-formed Owner Key must not mutate Inbox hash.
- No exploit attempt or Production request was made.

## 2. Public-origin policy review
File: `functions/api/_website-public-origin.js`.
- `verifyWebsitePublicOrigin` returns `{allowed:true, origin:""}` when the request has no `Origin` header.
- Blog and Store public API handlers rely on this helper. Owner/admin actions still require Owner Key or account ownership, but Store `place_order` is intentionally public and does not require owner auth.
- As a result, non-browser clients with no Origin header can submit COD orders, subject to the per-project/per-IP rate limit (5 attempts per 15-minute window) and product/stock validation. This is an abuse/spam surface, not proof of unauthorized data access. Review whether published-site APIs should reject missing Origin for public customer writes, or use a documented server-to-server exception.
- Contact submission uses a stricter independent published-origin check and does not share this missing-Origin allow path.
- No live requests or order writes were made.

## 3. Preview hostname guard review
File: `functions/api/_contact.js`.
- Preview detection currently uses `hostname.includes("ai-creation-universe.pages.dev")` instead of an exact hostname or dot-boundary suffix check.
- This is looser than necessary. Harden to `hostname === root || hostname.endsWith(".ai-creation-universe.pages.dev")` and explicitly handle localhost, with tests for deceptive suffix hostnames such as `ai-creation-universe.pages.dev.attacker.example`.
- The critical live D1 identity mismatch remains unresolved; do not run any Preview writes.

## 4. Owner Key/persistence integration reconfirmed
- `src/WebsiteStudio.jsx` calls `persistCurrentWebsite(..., website)` directly; `website-autosave.js` JSON-stringifies the complete object.
- Local project saves store `website` directly in the `acu-website-projects` record and snapshots store the previous project directly.
- Cloud project directory effect writes `cloudProjects` directly; earlier inspection confirmed those entries include `ownerKey`.
- Legacy `loadCloudProject` calls `cloudProjectAction("load")`, injects current `website.ownerKey` and calls `rememberCloudProject`; the safer session-vault shortcut is not yet universal.
- Multiple API call sites in the active editor continue passing `website.ownerKey` directly to Blog, Store, Inbox, shared hosting, Pages publishing and custom-domain endpoints.
- This reconfirms WS-SEC-001 remains a real integration project, not merely documentation cleanup.

## 5. Active preview and import/export safety observations
- Rendered Preview uses a sandboxed iframe with `sandbox="allow-scripts"` and `referrerPolicy="no-referrer"`; custom HTML preview strips scripts, iframe/object/embed, inline event handlers and dangerous URL schemes. Custom JS is intentionally disabled in Preview.
- ZIP import has explicit archive/file/count/uncompressed-size limits, safe path normalization, rejects path traversal/encoded separators, and only permits a constrained set of HTML/CSS/image/font extensions. Imported forms are disabled until explicitly reconnected.
- Public ZIP/export and private JSON backup are intentionally different artifacts; the private backup is a user-controlled recovery artifact and can include owner credentials. Keep this distinction in tests and UI warnings.
- `websiteRenderer.js` is a separate legacy/simple renderer and is not referenced by active `WebsiteStudio.jsx` preview; do not treat its behavior as the active editor's preview behavior.

## 6. Cloudflare workflow/script safety observations
- `scripts/provision-preview-d1.mjs` checks that Preview D1 UUID differs from Production, applies migrations, verifies migration records, patches Pages Preview DB binding, and reads the setting back. It deliberately does not set `PREVIEW_DB_ISOLATED=true`.
- `scripts/provision-preview-access.mjs` checks Access owner/service policies and the dedicated Preview D1 binding before setting the isolation variable. The current live Pages metadata still reports the Production DB ID for Preview, so this must be reconciled against current script/job history before any writes.
- Shared Hosting provisioning has a deliberate `D1_ONLY=true` mode; full R2/Worker provisioning is explicitly disabled in the workflow under the ₹0 constraint.
- Preview smoke validates app shell, bundle, health HTTP 200 and boolean `previewDatabaseIsolated`; it does not validate the actual DB UUID. It can pass while the live DB identity is misconfigured.
- Build performance budget plugin is advisory: it logs a warning rather than failing the build if budgets are exceeded. Latest observed sizes were within target.

## 7. Review status
- Additional files/areas reviewed: all 25 Functions endpoints at interface/security/DB/API callsite level, key cloud-project API logic in detail, Store and Blog API logic, JWT verification, media quotas/providers, Preview/Access provisioning scripts, shared-hosting Worker request/retention logic, CI workflows, core Owner Credential helpers, autosave/history, ZIP import/export, renderer/schema, active editor Preview and persistence paths.
- Not every line of every API/source file has yet been audited; this is still not a complete full-code audit.
- No code fix, migration, Cloudflare config change, D1 write, R2 action, DNS change, PR merge or Production deployment was performed.

## 8. Next steps
1. Write regression test and reviewed patch for cloud-project account-owner/wrong-key Inbox hash inconsistency.
2. Decide and test missing-Origin behavior for public Store order submissions.
3. Harden Preview hostname suffix validation and add deceptive-host regression cases.
4. Reconcile effective Pages Preview D1 binding identity against current Cloudflare config and deployment build metadata.
5. Continue complete line-by-line review of remaining React editor code, API routes, docs, scripts, workers and branch histories.
6. Keep PR #13 and Store PRs unmerged until base/migration/security reconciliation is complete.
