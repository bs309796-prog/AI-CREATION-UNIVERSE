# ACU Audit Checkpoint 034 — 14 December 2026
## Focus: exact active-branch API/test inventory and deeper Website Studio safety tests

Source ref: `website-studio-step1-editor-accessibility`
Source SHA baseline: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`
GitHub recursive tree was fetched for this exact SHA; `truncated=false`, 197 blobs.

### Exact API route inventory (24)
1. `functions/api/_contact.js`
2. `functions/api/_generation-quota.js`
3. `functions/api/_platform-auth.js`
4. `functions/api/_shared-publish-quota.js`
5. `functions/api/_website-public-origin.js`
6. `functions/api/account/claim-project.js`
7. `functions/api/account/config.js`
8. `functions/api/account/me.js`
9. `functions/api/account/projects.js`
10. `functions/api/billing/plans.js`
11. `functions/api/cloud-project.js`
12. `functions/api/contact-inbox/claim.js`
13. `functions/api/contact-inbox/messages.js`
14. `functions/api/contact-submit.js`
15. `functions/api/custom-domain.js`
16. `functions/api/generate.js`
17. `functions/api/media.js`
18. `functions/api/preview-health.js`
19. `functions/api/publish-shared-website.js`
20. `functions/api/publish-website.js`
21. `functions/api/rollback-shared-website.js`
22. `functions/api/shared-domain.js`
23. `functions/api/website-blog.js`
24. `functions/api/website-store.js`

### Exact test inventory
Recursive tree returned 76 `tests/*.test.js` files. Coverage areas include account/billing/platform auth, cloud project session, contact/inbox, custom domains, generation/quota, media, preview/access/database isolation, shared publishing/rollback, published sites worker, Owner Key vault/session/persistence/controller/verifier, Blog validation/rendering/admin filtering, Store/admin filtering/payment, editor accessibility/interactions/undo-redo/performance, import safety, ZIP, SEO/export, language and renderer.
This is an inventory, not evidence that all tests were run in this audit session.

### Additional test-source review
- `tests/publish-shared-website.test.js` (356 lines): fake D1 and fake SITE_ASSETS; covers Preview guard, missing binding readiness, hostname ownership collision/race, immutable object upload, activation race, quota/schema failures, upload errors and request validation. It cannot prove real R2/D1 semantics.
- `tests/rollback-shared-website.test.js` (212 lines): fake D1 and fake SITE_ASSETS; covers Preview guard, owner auth, invalid/failed release, hostname requirement, concurrent pointer mismatch, disabled feature and oversized body. It cannot prove real R2 object existence/production routing.
- `tests/website-blog-rendering.test.js` (52 lines): static source assertions for safe DOM textContent, no innerHTML, safe external-link rel, HTTPS image validation, lazy images, no-referrer, preview and cursor-aware image insertion. This is not browser DOM/XSS execution.
- `tests/owner-credential-persistence.test.js` (57 lines): helper-only tests prove projection functions strip Owner Key and preserve project data. They do not prove active editor/autosave/cloud-directory/history writers call those helpers. Active writer integration remains a high-priority security gap from Checkpoint 029.
- `tests/website-renderer.test.js` (95 lines): exercises generated HTML output for escaping, blocked script URLs/traversal, safe HTTPS/local/data PNG images and media controls. Actual browser execution/CSP remains separate.
- `tests/zip-import.test.js` (712 lines): broad path traversal, file limits, archive entries, symlink, raster/CSS asset embedding and unsafe URL cases using JSZip/fakes; browser import/large-memory/device acceptance remains outstanding.
- `tests/imported-form-safety.test.js` (49 lines): verifies imported forms and controls are disabled in a fake DOM; browser behavior and explicit form re-enable workflow need acceptance.

### Newly confirmed nuance
- Exact publish/rollback test paths do exist; the earlier guessed filenames were wrong. Correct paths are `tests/publish-shared-website.test.js` and `tests/rollback-shared-website.test.js`.
- The shared publish/rollback tests are mock-based. They do not overcome the R2 binding/activation blocker and are not runtime acceptance.
- Blog Markdown test uses source inspection, not an executing DOM security test. Renderer appears designed to build text nodes safely, but browser-level verification is still needed.
- Owner Key helper tests do not close the active localStorage persistence issue; active wiring must be fixed and tested before calling the issue resolved.

### Next audit queue
- Review all remaining 24 route handlers in full, especially `publish-website.js`, `cloud-project.js`, `contact-inbox/claim.js`, `account/config.js`, `shared-domain.js`, `custom-domain.js`, `media.js`, `website-store.js`.
- Review corresponding test code and exact CI workflow for all test groups; execute tests only in a safe isolated workspace, not Production D1.
- Inspect full editor/autosave/history/cloud-directory credential data flow and ZIP/HTML import, publish, delete and restore workflows.
- Confirm actual feature Preview binding before any write-capable browser test.
- Recover authoritative 25-Nov master roadmap and perform requirement-by-requirement traceability.

### Safety
No tests were run, no D1/R2 writes, no browser submissions, no provider calls, no migrations, no PR/merge/deployment/config/secret/Access/DNS changes and no spending. Full audit remains **NOT COMPLETE**.
