# WS-MICRO-242 — Preview Publish/Update/Rollback Acceptance

Date: 2027-01-02  
Repository: `bs309796-prog/AI-CREATION-UNIVERSE`  
Feature branch: `ws-micro-140-account-session-recovery`

## Scope

Master-plan item: `WS-MICRO-242 — Run Preview publish/update/rollback acceptance using authorized test target.`

This record assesses whether the current repository evidence supports a real publish → update → rollback journey against an authorized, isolated non-production target. It does not treat mocked Cloudflare API responses or in-memory D1 fixtures as a live Preview deployment.

## Evidence inspected

1. `functions/api/publish-website.js`
   - The Pages publisher requires a valid project ID, Owner Key, D1 project record, Cloudflare account ID and API token.
   - It validates file paths/content, enforces upload limits and requires `index.html`.
   - With valid credentials it can create a Pages project and send a deployment through the Cloudflare API. The project is configured with production branch `main`; therefore a live invocation is an external deployment action and must not be attempted against an unapproved target.
   - Preview requests fail closed unless `PREVIEW_DB_ISOLATED=true`.

2. `tests/publish-website.test.js`
   - Existing tests cover isolation and Owner Key rejection before network access, request validation, and a successful publish path using a mocked `globalThis.fetch`.
   - The successful mock restricts calls to a synthetic account ID and expected Pages endpoints. It does not create a real Pages project or deployment.

3. `functions/api/rollback-shared-website.js` and `tests/rollback-shared-website.test.js`
   - Rollback requires isolated Preview, `SHARED_HOSTING_ENABLED=true`, D1, private asset storage and a valid Owner Key.
   - Existing fixture tests cover release listing, restoring an archived release, immutable asset/manifest preservation, missing assets, incorrect Owner Key, concurrent active-release changes and disabled-hosting behavior.
   - The tests use mock D1 and mock R2-style asset operations; they do not restore a live release.

4. `functions/api/publish-shared-website.js`
   - Shared hosting reports disabled until the feature flag, isolated D1, private R2 binding, valid platform domain and required schema are available.
   - The existing Pages publisher remains the separate publishing path. Shared-hosting publish/rollback is not available while its flag is disabled.

5. Prior acceptance records:
   - `docs/STEP-175-PAGES-PUBLISH-API-ISOLATED-PREVIEW-ACCEPTANCE.md` documents a mocked isolated Pages publish path and explicitly says no real deployment occurred.
   - `docs/STEP-176-PUBLISH-FAILURE-PREVIOUS-RELEASE-PRESERVATION-ACCEPTANCE.md` documents mocked failure/update behavior and previous-release preservation.
   - `docs/STEP-177-IMMUTABLE-RELEASE-HISTORY-ROLLBACK-ACCEPTANCE.md` documents mock-backed release history and rollback invariants, with no live R2 mutation.
   - `docs/WEBSITE-STUDIO-PREVIEW-INFRASTRUCTURE-READINESS.md` records that shared-hosting R2 activation was blocked by Cloudflare account-level R2 enablement.

## Acceptance matrix

| Requirement | Evidence | Result |
|---|---|---|
| Preview publish request is isolated and owner-authenticated | Existing handler tests reject unisolated Preview and wrong Owner Key before external calls | Mock-backed coverage exists |
| First publish and update create valid deployments | Pages handler and mock API tests cover project creation, asset upload and deployment response | Not proven against a real authorized target |
| Failed update preserves previous release | Step 176 mock-backed API and browser evidence | Mock-backed coverage exists |
| Release history is immutable and rollback selects an archived release | Step 177 and current rollback fixture tests | Mock-backed coverage exists |
| Publish → update → rollback succeeds end-to-end on an authorized Preview target | No authorized live target, test credentials or real isolated release data were supplied/verified in this review | NOT VERIFIED |
| Shared-hosting publish/rollback runtime is available | R2 and shared-hosting prerequisites/feature flag remain disabled | BLOCKED |

## Safety boundary

- No Pages project was created and no deployment was sent.
- No live Preview publish/update/rollback request was made.
- No Cloudflare credentials or Owner Key were accessed, copied or changed.
- No D1 migration or database write, R2 operation, Worker route, DNS change, billing action, paid resource or Production/main change was performed.
- No customer website, release or data was accessed or modified.
- No Nexus eSports files or resources were touched.

## Result

**WS-MICRO-242 remains IN PROGRESS / RUNTIME BLOCKED.** Existing automated evidence supports the individual mocked publish, failure-preservation and rollback paths, but it does not satisfy the master-plan requirement for a complete journey using an authorized Preview test target.

To close this step, the owner must explicitly authorize a non-production Pages test target and provide/enable its isolated D1 and least-privilege Preview credentials. The target must be confirmed not to point at Production; the test must then create a synthetic site, publish an update, verify failure preservation where applicable, restore a prior release, and read back the final active release. Shared-hosting rollback additionally remains blocked until its Preview R2/Worker prerequisites are available. Do not use Production credentials or Production data as a substitute.

**Sequential pointer:** Last evidence-backed completed step remains WS-MICRO-241; current active step is WS-MICRO-242. Do not advance to WS-MICRO-243 until the authorized-target runtime evidence exists.
