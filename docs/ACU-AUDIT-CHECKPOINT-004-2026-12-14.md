# ACU Audit Checkpoint 004 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Complete inventory/read of the 76 automated test files and all 17 migration files on PR #13 head. This remains a partial system audit, not a full line-by-line audit of every application file.

## 1. Test-suite inventory review
- Recursive active-head tree contains 76 test files.
- All 76 test files were fetched and their imports, line counts and test case titles reviewed; selected larger suites were inspected in depth.
- Exact-head CI run #2624 confirms 688 tests passed, 0 failed, 0 skipped. Build and authenticated Preview smoke also passed as documented in Checkpoint 003.
- Test domains cover: accessibility audit/CSS; account auth/project APIs; billing plan catalogue; cloud project API and Owner Key verification; contact Inbox and public contact forms; CSV; Pages custom domains; AI generation/quota; HTML/ZIP/folder import and form safety; image/video/voice media; Nexus source separation; Owner Key controller/persistence/session/vault/verifier; platform JWT auth; Cloudflare Access policy; Preview D1 isolation/middleware/health/smoke; Pages/shared hosting publish/rollback/worker; reusable components; section design/selection; structured data; user quotas; Blog CMS/public rendering; Store catalog/checkout/COD/tax; editor accessibility/labels/touch targets; autosave/local history; contextual help; destructive-action confirmations; performance budgets/diagnostics; undo/redo; workflow feedback; URL safety; ZIP download/import.
- The test suite is substantial and has good coverage of many pure helpers, API handlers, error conditions, quota paths, tenant boundaries and source-level editor behavior.

## 2. Test coverage gaps / evidence limits identified
1. Owner Key persistence tests validate only pure projection helpers. Repository search finds no call sites for `stripOwnerCredential`, `stripCloudProjectCredentials` or `stripVersionHistoryCredentials`; the helpers are not integrated into active browser persistence.
2. `tests/website-studio-autosave.test.js` explicitly verifies complete project serialization and active-editor wiring, but does not prove credentials are removed from localStorage. Current code persists the project as-is.
3. Preview database tests validate helper behavior and assert the Wrangler config contains separate production/preview IDs. They do not compare the live Cloudflare Pages Preview deployment's effective `DB` binding UUID with the dedicated Preview D1 UUID.
4. Preview health tests assert DB presence and the `PREVIEW_DB_ISOLATED` boolean. They do not expose/assert the database identity. This is insufficient to resolve the live binding discrepancy in Checkpoint 003.
5. Accessibility tests are primarily source-pattern/DOM-structure assertions. They do not replace manual keyboard, screen-reader, touch, zoom, Android Chrome, desktop browser and real exported ZIP acceptance.
6. Publish/shared-hosting/rollback tests use mocks for Cloudflare Pages/R2/provider behavior. They do not prove R2 is enabled, Worker routes are deployed, a real shared-hosted website is publicly served, or custom-domain TLS is operational.
7. Store tests validate COD flows and some payment webhook/ledger behavior on their respective branches, but payment gateway credentials, signed real provider webhooks, actual settlement, refunds and customer payments are not enabled/accepted in Production.
8. Account tests verify Supabase JWT handling and API contracts with test doubles; real Supabase Auth URL/keys/email sender and cross-device browser acceptance are not confirmed.
9. AI generation/media tests use mocked providers and verify schemas/quotas. Real Gemini/Workers AI credentials, quota behavior, image/video/voice latency, provider fallback and production cost are separate runtime gates.
10. The exact CI test count (688) is not the number of Website Studio requirements and cannot be used as a completion percentage.

## 3. Migration review — active PR #13 branch
All 17 migration files (0001–0017) were fetched and reviewed:
- 0001–0002: Owner Inbox and cloud project/version storage.
- 0003–0004: privacy-preserving generation/contact rate limits.
- 0005–0010: shared hosting release/domain/retention metadata.
- 0011: subscription, billing order, webhook-event and credit-ledger foundation; plans except Free are inactive.
- 0012: tenant-owned Blog CMS categories/posts.
- 0013–0014: tenant-owned Store catalogue/orders/COD stock triggers and checkout rate limits.
- 0015: verified published origins for tenant-scoped public APIs.
- 0016: platform account ownership and user generation usage.
- 0017: manual tax configuration and immutable order tax snapshots.
- These are source migrations on the active feature branch; they are not applied to Production D1. The dedicated Preview D1 has 27 applied migrations through 0027, including 0018–0027 which exist on separate Store branches, not on PR #13 head.
- Migration 0014 uses `PRIMARY KEY(project_id, ip_hash)` while retaining a `window_start` column; confirm its upsert/reset logic in the Store API and concurrent-window tests before any schema change. Do not alter it based only on schema appearance.
- Shared hosting migrations are source/database scaffolding only; R2 remains disabled at the account level.

## 4. Updated audit confidence
- CI regression/build: verified PASS on exact PR #13 head.
- Automated Preview smoke: verified PASS with redacted Access service token and HTTP 200 app shell/API health.
- Effective Preview D1 UUID: NOT VERIFIED; see Checkpoint 003 safety gate.
- Full test semantics/manual device acceptance: NOT COMPLETE.
- Migration source review on PR #13 head: 17/17 reviewed.
- Full source/API/React editor line-by-line review: IN PROGRESS.
- Full project history and 25 Nov raw roadmap reconciliation: IN PROGRESS.

## 5. Resume pointer
Next source review should focus on:
1. Active editor persistence/credential migration and every owner-only API path.
2. Cloudflare effective Preview DB binding identity and fail-closed proof, without any write request.
3. Store API vs migration 0014 and open PR #14–#16 integration/dependency chain.
4. Remaining 45 src files, 25 Functions files, 6 scripts, 2 Worker files, workflow/config and docs.
5. Manual Preview acceptance and Android/desktop exported-site testing only after database isolation is proven.
