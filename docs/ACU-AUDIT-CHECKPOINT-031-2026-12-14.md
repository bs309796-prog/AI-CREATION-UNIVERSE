# ACU Audit Checkpoint 031 — 14 December 2026
## Focus: shared publishing route and regression-test coverage review

Development source ref: `website-studio-step1-editor-accessibility`
Source baseline: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`

### Files reviewed
- `functions/api/publish-shared-website.js` (blob `fa9284ea5e7c3f3aceb6c5880115b4752ced5d71`)
- `tests/contact-submit.test.js` (blob `7916b6dafca564e99ba83170c35795e1224b52f2`)
- `tests/contact-inbox.test.js` (blob `4992eafc56105ce891571cf84dcd2be9de1ef896`)
- `tests/website-blog.test.js` (blob `0bb100f902da44cfa69685e6a0a6ca20f4482c03`)
- `tests/generate.test.js` (blob `07b6c7dddf78141df908f4ca360f2742db65c7bc`)

### Source findings: shared publishing
- Health route reports shared hosting readiness only when feature flag, D1, SITE_ASSETS binding, valid base domain and expected schema tables/columns are present.
- POST is feature-flagged; requires project UUID and private Owner Key hash; accepts 1–100 files, validates safe relative paths, rejects api/ paths, requires index.html, caps body and total content at 20 MB, calculates SHA-256 manifest, and consumes per-project publish quota.
- Uploads immutable release objects to SITE_ASSETS, records uploading/published/archived releases, activates pointer with D1 batch, then verifies active pointer from primary session.
- On upload failure before activation batch, attempts to delete uploaded objects and marks release failed. After activation batch commit, it intentionally retains objects even if verification fails to avoid racing a concurrent rollback.
- Important operational dependency: SITE_ASSETS/R2 is required. Current Cloudflare account R2 activation is blocked by 403/error 10042 and strict ₹0 prohibits enabling paid/activation requirements. Therefore this source route cannot be treated as operational in current account state without a free, already-provisioned binding. Existing Pages publishing is a separate route and should not be confused with shared hosting.
- Quota is consumed before R2 upload/activation. Failed uploads may consume a publish attempt; clarify intended attempt-vs-success policy and ensure user-facing error explains retry window.
- No publish request or storage write was executed.

### Test coverage observations
- Contact-submit tests cover Preview write blocking, health/OPTIONS, missing DB, invalid email, inactive inbox, honeypot, wrong/missing/opaque origin and other validation/rate-limit paths. They use fake D1, not a real isolated D1.
- Contact-inbox tests cover Preview guard, claim/auth, owner-only actions and pagination. The fake D1's generic DELETE handler also catches retention cleanup SQL but treats its parameter list as message-id/project-id; it does not faithfully simulate retention cleanup. Thus test pass alone would not validate expired-message deletion or retention boundaries.
- Blog tests cover owner hash, CRUD, public published reads, cursor/search/category filters, tenant-scoped category changes and Preview guard. They use a custom in-memory fake DB. Markdown rendering sanitization is outside this API test and remains unverified at the UI renderer.
- Generate tests mock fetch and quota DB. They cover Gemini-key missing, malformed/oversized request, AI schema/link sanitization, fullCode/fullWebsite and revision preservation. They do not make a real Gemini call, verify current free-tier access, validate actual plan entitlement DB integration, or exercise real D1 concurrency/refund behavior.
- Test file lookup for `tests/shared-website-publish.test.js` and `tests/shared-website-rollback.test.js` returned 404; these exact paths do not exist at this ref. The actual matching test filenames still need identification from the complete tree. This is not proof that no publish/rollback tests exist under other names.
- No tests were executed during this review; only test source was inspected.

### Remaining work
- Identify actual shared publish/rollback test paths from recursive tree and inspect them.
- Review all 24 API route files and all 76 tests against route authorization, tenant scoping, migration, concurrency, CORS and failure handling.
- Inspect Blog UI Markdown renderer and output sanitization.
- Inspect direct Pages publish/delete lifecycle, cloud project save/load/version history and Owner Key writers end-to-end.
- Complete all active branch diffs/PR reviews, docs, Cloudflare environment and exact Preview deployment binding verification, and original 25-Nov roadmap retrieval.
- Keep the audit open until every required source file, test, integration and owner acceptance gate is reconciled.

### Safety
No tests executed, no provider calls, no D1 writes, no R2 upload, no publish/rollback, no production changes, no PR/merge/deployment/config/secret/Access/DNS mutation, and no spending. Full audit remains **NOT COMPLETE**.
