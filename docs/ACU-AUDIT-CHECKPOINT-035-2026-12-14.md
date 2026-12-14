# ACU Audit Checkpoint 035 — 14 December 2026
## Focus: media API, Pages publishing and cloud-project lifecycle

Source ref: `website-studio-step1-editor-accessibility`
Source SHA baseline: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`

### 1. Media API — high-priority issues
Reviewed full `functions/api/media.js` (292 lines).
- Request size check trusts Content-Length only, then calls `request.json()`. If Content-Length is absent or understated, there is no streamed byte cap. A caller can submit a much larger body than the intended 16 KB limit. Add bounded streaming JSON reader and test missing/false Content-Length.
- Quota is consumed before checking Cloudflare AI binding or Gemini key/provider readiness. Missing credentials/binding or provider errors still consume daily quota.
- IP identity falls back to caller-controlled `X-Forwarded-For` when `CF-Connecting-IP` is absent; a client can spoof the fallback and evade quota. Use only trusted edge IP or a safer account/session quota.
- Quota table is created dynamically in request path via CREATE TABLE IF NOT EXISTS rather than a versioned migration.
- Provider/model names and Interactions API revision are hard-coded; current provider compatibility, model availability, free-tier eligibility, video completion behavior and voice response format have not been verified live. Do not promise image/video/voice generation operational from code presence.
- Media output GET polling has no Preview database guard (it does not currently mutate D1) and no owner/session authorization; interaction ID is the only selector. Review privacy/rate exposure and retention semantics.
- No provider call or quota mutation was performed.

### 2. Pages publish route
Reviewed full `functions/api/publish-website.js` (332 lines).
- Requires isolated Preview guard, Cloudflare Account ID/API token/D1, valid project UUID and Owner Key hash, bounded 20 MB request, 1–100 files, safe relative path segments and index.html.
- Uploads assets via Cloudflare Pages API, creates one Pages project per website using deterministic `acu-site-<8-char-id>`, then creates deployment on branch main. A successful deployment attempts to record the published origin; registry failure is logged but publish still reports success, leaving cross-origin APIs closed until registry is repaired.
- File paths are not explicitly deduplicated before manifest/assets creation. Duplicate same-path entries can overwrite manifest entries while duplicate hashes/assets are submitted; add explicit duplicate path rejection and regression test.
- Project limit logic lists only `per_page=100`; if API pagination semantics return only first page, the 100-project ceiling logic must be checked against real API behavior. No live Cloudflare API call was made.
- Deployment status `idle`/`active` is returned as success:true although `isLive=false`; UI must distinguish accepted/pending from live. Do not tell user a pending deployment is live.
- This per-site Pages route is distinct from shared-hosting R2 route. It requires Cloudflare Pages Write credentials and account capacity; live availability was not confirmed in this source review.

### 3. Cloud project lifecycle
Reviewed `functions/api/cloud-project.js` (537 lines), including save/load/history/restore/rename/delete.
- Save strips `ownerKey` from cloud project JSON, writes project/contact owner/version snapshot in one D1 batch, and caps project JSON at 1.5 MB/20 versions.
- Owner Key verification is deliberately separate from platform account fallback; account_load requires linked platform account.
- Delete blocks when a connected custom domain still exists; it attempts to suspend public delivery and delete R2 objects before deleting inbox messages, owner record, version snapshots and cloud project.
- **Potential orphan-record defect:** delete batch does not delete rows in `website_site_domains`, `website_site_releases`, `website_site_settings`, or `website_shared_publish_limits`, despite success text saying hosting records were deleted. R2 assets are deleted, but related shared-hosting D1 metadata appears to remain. Check schema/FK constraints and add safe cleanup transaction/compensation plus tests.
- R2 object deletion happens before D1 metadata deletion. If D1 batch fails after R2 cleanup, project may remain with hosting metadata but missing assets; verify retry and recovery UX.
- Restore returns restored snapshot JSON directly. Current save strips Owner Key, but legacy snapshots may have been created before this projection; check whether restored/loaded historical JSON can reintroduce ownerKey into active UI/local storage.
- Cloud project save/restore concurrency and D1 batch semantics need integration validation; no DB writes were made.

### Next work
- Add tests for oversized media requests without Content-Length, spoofed XFF, quota-not-consumed when provider unconfigured, duplicate publish paths, pending deployment UI state, cloud delete metadata cleanup, R2 cleanup partial failure and legacy Owner Key snapshots.
- Inspect remaining Cloudflare custom/shared domain actions, Store, account routes and active UI handlers.
- Reconcile all route/test coverage, exact Preview D1 and R2 bindings, original 25-Nov roadmap and mobile acceptance.

### Safety
No tests executed, no media generation, no Cloudflare API publish, no D1/R2 writes, no project deletion, no migration, no PR/merge/deployment/config/secret/Access/DNS changes and no spending. Full audit remains **NOT COMPLETE**.
