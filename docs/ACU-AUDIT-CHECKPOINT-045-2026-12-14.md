# ACU Master Technical Audit — Checkpoint 045
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
API-route-to-test traceability for account, Store, custom domain, shared rollback, Pages publishing, Blog, public-origin helper, Preview D1 isolation, and published-sites Worker.

## Confirmed test coverage
- Account API tests cover public config shape, verified platform session, project list authentication, claim auth ordering and Preview D1 guard. They do not test a concurrent account claim or changed-row acknowledgement.
- Store tests cover project validation, owner auth, category/product CRUD, unsafe images/negative price, settings, COD totals/tax/stock, trusted IP, CORS for product detail, category tenant scope, order line snapshots, status compare-and-set, delivered-vs-paid behavior, unverified origin, cross-project isolation and Preview guards. No test specifically asserts archive_product CORS behavior.
- Custom-domain tests cover Preview block, Pages project attach, verification/retry, 429/503, hostname validation, malformed/oversized requests, missing credentials and mismatched/unknown provider records, plus removal.
- Shared rollback tests cover feature flag/Preview guards, owner auth, archived release activation, invalid/incomplete release, missing platform hostname, already-active release, concurrent pointer change, oversized stream, missing R2 assets and missing R2 binding.
- Pages publishing tests cover Preview guard, JSON validation, successful mock deployment, account project limit, credentials, cloud project existence, index requirement, skipped/unknown deployment statuses and streamed body cap.
- Blog tests cover public ID, owner auth, tenant-owned category/post CRUD, draft privacy, search/cursor pagination, malformed cursor, category archive filtering and Preview guard.
- Public-origin helper tests cover same-origin, verified/unverified cross-origin, CORS echo, preflight and no-Origin server-to-server.
- Preview D1 isolation tests cover Production vs branch/hash/local host and fail-closed malformed URL.
- Published-sites Worker tests cover current immutable release reads, cache control, nested routes, unknown host, encoded separators, missing bindings/feature flag, verified-host contact routing, CORS preflight and contact body/content type validation.

## Coverage gaps / risks
1. No route behavior test for the account claim race; add two concurrent claimants and require only winner to receive success based on D1 changes/atomic RETURNING semantics.
2. Store archive_product path is absent from named Store tests and source returns raw reply() rather than CORS-aware send(); add success/404 origin-CORS tests and fix helper usage.
3. Pages publish tests do not cover duplicate path names, MIME spoofing, origin-registry D1 failure after deployment, or project listing pagination. Add regression tests before production acceptance.
4. Tests are mostly fake D1/fake Cloudflare API/fake R2. They provide useful logic coverage but do not prove deployed schema migrations, provider behavior, D1 concurrency semantics, DNS/TLS or browser acceptance.
5. Published-sites Worker tests are good for route/path/tenant checks, but live deployment/binding and real object consistency remain unverified.

## Safety
Only read source and test files. No tests executed in this batch, no D1/R2/API mutation, no Cloudflare changes, no deployment, no PR merge or spending. Production untouched; ₹0.

## Remaining
- Review remaining 15+ route/helper tests and frontend UI action wiring; exact full test inventory still needs per-file read.
- Review PR diffs and branch ancestry; verify CI exact-head for all relevant PRs.
- Reconcile deployed DB bindings/migration state and public security headers.
- Locate original 25-Nov roadmap and perform full requirement traceability.
- Manual mobile acceptance.
- Full audit NOT COMPLETE.
