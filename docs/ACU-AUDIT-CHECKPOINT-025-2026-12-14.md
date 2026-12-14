# ACU Audit Checkpoint 025 — 2026-12-14
## Extended Website Studio functional, import/export, publishing, media and data-deletion audit

### Scope
Read-only continuation after Checkpoint 024. Reviewed active feature branch Website Studio media library, ZIP/folder import, HTML sanitization, Blog CMS, cloud-project API, publishing/custom-domain APIs and the separate shared-published-sites Worker. Also reviewed the completion branch's Website Media API and migration 0018. This is additional evidence; it is not a declaration that every file/line has been reviewed.

### Confirmed functional scope gaps

#### Media Library and asset persistence
- Active Step1 branch `website-studio-step1-editor-accessibility` has `src/studio/media-library.js`, which builds a local project-JSON library from image/video/audio/font references. It caps library assets at 50 and embedded data URL characters at 900,000; this is not durable cloud media storage and is a tight size ceiling for a full site.
- Active Step1 API tree has no `functions/api/website-media.js` route and no migration 0018. The active UI therefore does not have a persistent server/R2 Media Library API.
- The completion branch contains `functions/api/website-media.js`, `tests/website-media.test.js` and migration `0018_website_media_library.sql`. This is a separate unmerged workstream. It requires the `SITE_ASSETS` R2 binding; account R2 activation remains blocked by HTTP 403/error 10042 and strict ₹0. Even on that branch, upload/list/delete is not operational in the inspected account without R2.
- The completion-branch media route stores objects under `website-media/<projectId>/<assetId>`. Cloud-project deletion cleanup in `cloud-project.js` only removes the shared release prefix `sites/<projectId>/`; it does not remove `website-media/<projectId>/` objects. If integrated, project deletion would cascade-delete D1 media metadata but orphan R2 media objects. Add tenant-prefix media cleanup before accepting deletion.

#### Blog CMS
- Active Blog API supports draft, published and archived statuses. Migration 0012 has no scheduled timestamp/queue column and `normalizePost` rejects any status other than draft/published/archived. Scheduled publishing is not implemented, despite roadmap scope including scheduling.
- Blog CRUD, public published-post listing, pagination, category filters and Markdown rendering exist in source. Browser/runtime acceptance remains pending. Content renderer uses DOM-created text nodes for Markdown rather than injecting raw article HTML in the inspected path.
- Blog image/cover upload depends on a valid HTTPS image URL; persistent Media Library integration is not in the active Step1 branch.

#### ZIP and folder import
- ZIP/folder import has strong safety controls: archive and uncompressed limits, file count/path validation, stream decompression limits, CRC verification, removal of scripts/iframes/objects, disabled imported forms, and safe image/CSS asset embedding.
- However, the importer explicitly imports only one HTML entry page. Other HTML pages and local navigation links are not imported; scripts and form actions are removed. It creates one custom-code page. Therefore full multi-page HTML/CSS/JS ZIP/folder round-trip is not complete. The roadmap requirement for HTML/CSS/JS import/export needs a clear accepted compatibility scope or additional multi-page/JS import support.
- Limits: compressed archive 10 MB, aggregate uncompressed contents 10 MB, HTML/CSS each 100 KB, embedded assets 900 KB. This constrains large websites and should be documented in the product UX.

#### Store and payments
- Active Step1 Store API is COD-focused and still has the archive_product CORS-wrapper inconsistency.
- Online Razorpay/payment/refund/webhook source is on the separate completion/payment/refund branch family, not the active Step1 head. No live payment gateway, credentials or merchant runtime acceptance was verified.
- Store orders contain customer name/email/phone/address. No Store-order retention/deletion policy or scheduled cleanup was found in the inspected active migration/API scope. Contact-message retention does not automatically cover Store PII. Define retention, owner access, deletion/export and customer privacy handling before Store acceptance.
- Public COD order submission permits no-Origin non-browser requests and relies on per-project/IP rate limiting. No Turnstile/bot challenge was found in the inspected Store route. Add abuse testing/controls or explicitly accept the risk.

### Confirmed cloud-project / publishing data-deletion gap
- `publish-website.js` creates a separate Cloudflare Pages project per customer website, named `acu-site-<first 8 hex chars of project UUID>`, and deploys files there. It has a 100 Pages-project cap check.
- `cloud-project.js` delete action removes shared-hosting R2 releases and D1 cloud/inbox/version records, but it does NOT delete the per-site Cloudflare Pages project created by `publish-website.js`, and it does not block deletion when a direct Pages site is still published. Thus deleting a cloud project can leave its public Pages website and custom-domain association live without an owner D1 record, and it does not free the Pages project slot. This is a high-priority deletion/privacy/data-ownership gap. Add an explicit unpublish/delete provider workflow or block project deletion until all Pages deployments/domains are removed and verified.
- The per-site Pages architecture is capped at 100 projects and is not an unlimited multi-tenant hosting solution. Shared-hosting Worker/R2 architecture is the later alternative, but no Worker is deployed and R2 is not enabled.
- Pages publishing and custom-domain endpoints require `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; those names were not listed in the inspected Pages project env config. Runtime publishing/custom-domain operations are therefore not verified and likely return configuration-required until approved credentials are configured.
- Custom domain endpoint verifies Owner Key against `website_cloud_projects`, calls Pages API, and returns DNS/TLS status. It does not itself prove live DNS/TLS acceptance.

### Confirmed cloud-project Owner Inbox hash inconsistency
- In active `functions/api/cloud-project.js`, an existing project may authenticate through the linked platform account if the supplied Owner Key is absent or wrong.
- During `save`, `ownerKeyHash` is calculated from any syntactically valid supplied Owner Key, even when the project was accepted only because the signed-in platform account owns it. The D1 batch updates `website_contact_owners.owner_key_hash` to that new hash but does not update `website_cloud_projects.owner_key_hash`.
- Result: an account-authenticated save with a wrong-but-valid-shaped Owner Key can desynchronize the Owner Inbox key hash from the actual cloud-project Owner Key. This is a confirmed source-level cause for the previously recorded cloud save / Inbox hash inconsistency. Fix by preserving the existing verified owner hash for existing projects unless a separately authenticated, explicit Owner Key rotation updates both tables atomically; add regression tests for account-auth save with missing/wrong Owner Key.
- Cloud project save strips `ownerKey` from the D1 `project_json` snapshot (good); however browser-side local autosave/index/version writers still retain keys as documented in Checkpoint 024.

### Shared published-sites Worker findings
- Worker source `workers/published-sites/index.js` is present in GitHub but not deployed in the inspected Cloudflare Worker inventory (only `bhagat-ai` was listed).
- In the Worker, the `OPTIONS /api/contact-submit` path calls imported `contactOptions()` with no arguments, although the Pages handler signature destructures `{request, env}`. This will throw before a preflight response; even if arguments were supplied, the Pages handler derives projectId from the URL query while this custom-domain route derives tenant identity from verified hostname and body, so preflight needs a host-based implementation. Fix and add Worker-level OPTIONS tests before deployment.
- The Worker scheduled handler is the intended automatic contact-message and shared-release retention cleanup. Since this Worker is not deployed, scheduled retention is not operational in the inspected account. Inbox listing/set-retention can perform cleanup when an owner opens/updates the inbox, but that is not a substitute for a deployed scheduled job. Store PII has no corresponding retention policy in inspected code.
- Worker routing validates hostname/path, requires verified domain + active TLS + published release, scopes R2 keys by tenant/release and has release cleanup locks. Source review is not live Worker acceptance.

### Safety
GitHub file/tree/PR/Actions reads, Cloudflare GETs and D1 SELECT queries only. No source, tests, migrations, D1 rows/schema, Cloudflare config, Access policies, secrets, DNS, PRs, deployments, R2 activation or paid resources changed.

### Remaining audit queue
1. Finish all 197 active feature blobs and the relevant divergent-branch source/tests line-by-line.
2. Finish the complete 5,902-line WebsiteStudio.jsx review and map every UI action to API routes/tests.
3. Reconcile active Step1 vs completion/media/payment vs security branches and PRs, including Nexus removal and all migration lineage.
4. Fix and test cloud-project/Owner Inbox hash consistency; complete session-only Owner Key migration across all persistence writers and owner-only flows.
5. Design safe deletion/unpublish across Pages projects, custom domains, R2 release and media objects, D1 metadata and Store/Blog PII.
6. Implement or explicitly defer Blog scheduling, multi-page/JS ZIP import, durable media storage and Store retention.
7. Deploy nothing until Access, D1 isolation, R2, secrets, Worker and no-cost runtime eligibility are proven and authorized.
8. Complete real browser/device/screen-reader and end-to-end acceptance before declaring Website Studio complete.
