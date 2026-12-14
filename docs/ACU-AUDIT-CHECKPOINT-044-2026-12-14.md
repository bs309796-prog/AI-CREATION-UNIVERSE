# ACU Master Technical Audit — Checkpoint 044
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
Shared custom-domain lifecycle, rollback API, account project APIs, public billing catalogue, complete Website Store API, public Blog API; search for authoritative original 25-November master roadmap in current conversation/Library.

## Confirmed controls
1. Shared-domain hostname validation rejects schemes, paths, ports, credentials and invalid DNS labels; Cloudflare API calls are server-side. Domain mutations are project-scoped and owner-key hash checked; primary-domain switch batches demote/promote; remove deletes provider hostname and D1 record, then restores platform domain as primary where available.
2. Shared rollback validates Owner Key hash, feature flag, D1 and release UUID; reads immutable release manifest and verifies object references before switching active release; final read-after-write uses D1 first-primary session and detects concurrent publish/rollback.
3. Account projects endpoint requires platform JWT and scopes list to owner_user_id, returning only public project metadata. Account config returns public auth config helper. Billing plans returns a public allowlisted set of pricing fields only.
4. Website Store validates public origin for reads and writes, uses bounded streamed 64KB JSON reader, requires CF-Connecting-IP for COD checkout, hashes IP for rate limits, snapshots product/pricing details, scopes all product/order queries by project, validates order transitions and conditional status updates, and restricts payment to COD.
5. Blog API is project scoped, validates Owner Key/platform user, has bounded request size and validation, supports CRUD and public-origin read path; prior checkpoint covered Markdown renderer safety.

## New issues / review gaps
1. `website-store.js` archive_product success and error branches use raw `reply()` instead of origin-aware `send()`; unlike all adjacent actions this can omit CORS headers and make cross-origin owner UI unable to read archive response. Confirm exact browser behavior and fix before acceptance.
2. Account claim-project performs SELECT then conditional UPDATE but does not check D1 changed-row count; race can report success if a different user claims between SELECT and UPDATE. Also body uses request.json without bounded streaming. Add atomic result acknowledgement and body cap.
3. Website Store COD rate limit and customer data (name/email/phone/address) are stored; no end-user privacy/retention/deletion policy verification yet.
4. Store image accepts HTTPS URL without embedded credentials, but does not restrict hostname; external image hotlink/privacy availability should be documented.
5. Shared-domain lifecycle was source-reviewed but not live-tested against Cloudflare Custom Hostnames or DNS/TLS; no domain mutation performed.
6. Rollback tests and domain tests use mocks/fake D1; real R2/D1 transaction and provider eventual-consistency remain unverified.
7. Public billing route's cache policy is short public cache; schema availability on actual deployment DB still not reconciled.
8. Search of current conversation and personal Library for the exact original “AI CREATION UNIVERSE — ZERO TO FINAL MASTER DEVELOPMENT ROADMAP” dated 25-Nov-2026 did not surface the authoritative document; search results were unrelated images/receipts. Repo docs include v2.0 (30-Nov) and unified roadmap but do not substitute for the original. Need locate the original source artifact to perform final requirement-by-requirement traceability.

## Safety
Read-only code review and Files search. No tests run, no DB writes, no Cloudflare domain API calls, no DNS/TLS changes, no deployments, no secrets/config changes, no PR changes, no spending. Production untouched; ₹0.

## Remaining
- Inspect remaining API test pairs and UI action wiring; verify all 24 routes have adequate tests and no orphaned actions.
- Review exact PR diffs/ancestry and CI exact-head status.
- Reconcile deployed D1 bindings, schemas and migrations per exact deployment SHA.
- Verify live security headers and mobile browser acceptance.
- Locate original 25-Nov roadmap.
- Full audit NOT COMPLETE.
