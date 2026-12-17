# Website Studio — Publish/Update Progress and Failure Audit

**Micro-step:** WS-MICRO-031  
**Date:** 17 December 2026  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Working branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** Source and existing-test audit only. No application source or hosting configuration changed.

## Outcome

The Publish / Update flow has a visible busy state, blocks repeat publishing while cloud work is active, runs a pre-publish quality gate, saves the project to Cloud before deployment, and displays a final message. Both Pages and shared-hosting APIs fail closed for unconfirmed deployment outcomes.

## Evidence and findings

1. **Visible progress:** `publishWebsite` sets `cloudLoading` before asynchronous work and clears it in `finally`. The toolbar button becomes disabled and changes its label to “Publishing...”. It does not expose phase-by-phase progress (cloud save, file preparation, upload, activation).
2. **Pre-publish block:** Empty page list and quality-check errors show clear blocking messages before loading starts. These early returns do not emit a `website_publish` diagnostic event.
3. **Pages deployment:** `functions/api/publish-website.js` rejects skipped, failed/canceled and unknown deployment statuses; only `success`, `idle` and `active` are accepted. A confirmed `success` says the site is live; `idle/active` says deployment was accepted and may need time. Existing tests cover success, skipped deployment, unknown status, missing credentials, missing Cloud project, missing index page and request limits.
4. **Shared hosting:** `functions/api/publish-shared-website.js` validates owner/project, quotas, files and hostname ownership; uploads immutable release objects; atomically activates the release; and verifies the active release using a primary-consistent read. Tests cover upload failure cleanup, activation races, verification uncertainty, quota and configuration failures.
5. **Safe credential handling:** The editor calls `createWebsiteOwnerRequest()` with `credentialMode: "body"`; the existing owner-publish auth test asserts the handler does not inline `website.ownerKey` into the request. Do not expose Owner Keys in UI messages or diagnostics.
6. **Partial-success ambiguity:** After the publish API returns success, the editor immediately updates `publishedUrl` and local website hosting identity, then performs a second Cloud save. If that final Cloud save fails, the catch block records `website_publish:error` and shows “Website publishing failed” even though the remote site may already be live and the editor's URL state has changed. This message can mislead users into retrying a deployment that already succeeded.
7. **Diagnostic classification:** The current handler records success only after the post-deployment Cloud save, and records generic `reasonCode: "unknown"` for all caught failures. It does not distinguish pre-deploy save, API deployment, or post-deploy metadata-save failure.
8. **Device acceptance:** No real browser/Android publish was performed in this audit. Existing API tests and source assertions do not prove UI timing, live Cloudflare account configuration, or end-to-end Preview behavior.

## Recommended follow-up

- Split deployment success from post-deployment Cloud metadata-save status. If deployment succeeds but the metadata save fails, preserve and clearly show the live URL with a “published, cloud sync needs retry” message rather than reporting total publish failure.
- Record safe phase/reason categories (for example preflight_blocked, cloud_save_failed, deployment_failed, published_cloud_sync_failed, published) without content, URLs, project IDs or credentials.
- Add client-handler regression tests for partial success and preflight diagnostics; retain existing API-level failure/race tests.
- Consider phase-level progress text only if it can remain accurate without inventing percentages.

## Completion boundary

**WS-MICRO-031 audit deliverable: complete.** This is a source/test audit, not a code fix or runtime/device acceptance. Existing tests were inspected, not executed; no application source changed and no deployment was attempted.

No Production/main merge or deployment, Production D1 write, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was touched.

**Next micro-step:** WS-MICRO-032 — fetch and follow the exact next item from the authoritative plan before proceeding.