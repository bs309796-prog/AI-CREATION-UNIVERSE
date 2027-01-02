# WS-MICRO-246 — Security, privacy and tenant-isolation acceptance record

**Date:** 2027-01-02  
**Branch reviewed:** `ws-micro-140-account-session-recovery`  
**Status:** PARTIAL — strong existing authentication and tenant-scoping controls have regression evidence; privacy lifecycle and cross-origin/abuse-control findings remain open.

## Scope and safety

Read-only review of the Website Studio feature branch's authentication, account APIs, Owner Key handling, contact/inbox boundaries, Preview isolation, privacy/telemetry documentation and existing regression tests. This acceptance did not run a live penetration test or query live user/customer data. No source implementation, database, secrets, Cloudflare settings, DNS, deployment, Production branch, unrelated project or paid resource was changed.

## Evidence inspected

- `functions/api/_platform-auth.js`, `functions/api/account/me.js`, `functions/api/account/projects.js`, and `functions/api/account/claim-project.js`.
- `functions/api/_contact.js`, `functions/api/contact-submit.js`, and `functions/api/contact-inbox/messages.js`.
- `src/studio/owner-credential-vault.js`.
- `tests/platform-auth.test.js`, `tests/account-api.test.js`, `tests/platform-account-recovery.test.js`, `tests/contact-inbox-privacy-export.test.js`, and `tests/preview-access-policy.test.js`.
- Prior records: Steps 182, 189, 212, 216, 218 and 227.

## Controls with source/test evidence

1. **Platform session validation:** Bearer tokens are checked for signature/algorithm and trusted issuer, audience, role, time claims, UUID subject and session identifier. The active-session RPC is checked, then the live Supabase user identity is compared with the token subject. Invalid, expired, revoked or unverifiable sessions fail closed. Unit tests cover malformed/expired/wrong-claim tokens, signature failure, revoked sessions and session-RPC outage.
2. **Account API boundary:** Account profile, project listing and project claim require a verified platform session, use `Cache-Control: no-store`, and are gated to opted-in branch Preview hosts with `PREVIEW_DB_ISOLATED=true`. Tests reject Production hostname, non-Preview host, HTTP and missing isolation opt-in.
3. **Tenant ownership:** Account project listing scopes SQL by the verified session subject rather than caller-supplied identity. Project claim checks email verification and the exact private Owner Key, then uses a conditional ownership update to prevent reassignment of a project already linked to another account. Prior Step 212 documents the cross-tenant adversarial matrix and its isolated regression evidence.
4. **Owner Key handling:** The browser vault is module-memory-only; the reviewed implementation does not persist Owner Keys in localStorage, sessionStorage, IndexedDB, cookies or URLs. Account sign-out clears the in-memory vault (covered by account recovery tests).
5. **Inbox isolation and export:** Inbox operations authenticate the project Owner Key and scope reads/deletes by project ID. CSV export is limited to visitor message fields, paginated and CSV-cell escaped; fixed error messages avoid copying raw exception text into logs. Retention is project-scoped and its UI does not promise inactive scheduled cleanup.
6. **Preview access and telemetry:** Preview access policy tests reject bypass/broad service-token policies. Prior Step 227 found the reviewed diagnostics module local-only, allowlisted and privacy-filtered, with no remote telemetry transport in that module; this is not a whole-repository or deployed-runtime guarantee.
7. **Existing CI evidence:** Prior Step 212 records successful push workflow run 53275812336 for tested commit `dab075aeb2f0d7207983932a314892c5f0660879`. This is historical feature-branch regression evidence, not a live Production penetration test and not a claim that this Step 246 documentation commit has passed CI.

## Open findings — acceptance blockers

### A. Cross-origin and CSRF policy

Prior Step 216 found that contact CORS currently returns `Access-Control-Allow-Origin: *` and broad POST/OPTIONS allowances. Actual contact POST checks that the HTTPS Origin belongs to a currently published origin for the project, but preflight does not validate the requesting Origin. Reviewed account mutations use explicit Bearer authentication rather than ambient cookies, reducing classic cookie-CSRF exposure; however, there is no shared Origin/Referer or Fetch Metadata policy for browser-facing mutations. Keep the Bearer-only assumption explicit and do not introduce cookie authentication without a CSRF design. **Open:** design and test least-privilege preflight behavior and a consistent state-changing-request origin policy without breaking legitimate server-to-server use.

### B. Abuse and rate-limit coverage

Contact submission has an atomic project/IP-hash/hour limiter, a five-request threshold and fail-closed storage behavior. The fallback salt can be deterministic when neither dedicated salt nor Cloudflare account ID is configured. Prior Step 216 also did not establish a common API-wide limiter, independent read/list request limits, publish/media abuse limits, or consistent 429 plus bounded Retry-After behavior for every generation quota rejection. **Open:** verify and close these endpoint-specific abuse gaps; configure a dedicated high-entropy rate-limit salt through approved secret management (never commit it).

### C. Account privacy lifecycle and consent

Prior Step 218 found no reviewed account-wide data export endpoint/UI, no account deletion/offboarding endpoint/UI, and no general consent preference manager. Project-level deletion and Owner Inbox export are not a complete account export or account erasure. Retention/legal exceptions for orders, billing/credits and provider-side records remain unresolved. The store marketing-email flag is narrow order-level consent, not global analytics/cookie/telemetry consent. **Open:** define a complete data inventory/export contract, retention and erasure rules, user request/status path, and explicit consent scope before implementing destructive or provider-facing workflows.

### D. Privacy disclosures and external verification

Prior Step 227's local diagnostics finding does not establish the behavior of every repository path, deployment instrumentation or external provider. Support-channel retention for copied diagnostic reports and authoritative provider data-handling disclosures remain outside the reviewed module. **Open:** reconcile product privacy notices with actual data flows and provider configuration before launch.

### E. Live security acceptance

No live multi-tenant Production penetration test, deployed CORS/preflight test, external-origin adversarial test, real rate-limit concurrency/outage exercise, or full privacy export/deletion exercise was performed for this step. Mock-backed/source-contract tests cannot establish deployed behavior. **Open:** execute safe isolated Preview tests only after the authorized isolated target and test accounts/data are available; Production testing remains out of scope without explicit approval.

## Result

**PARTIAL — do not mark security/privacy/tenant-isolation fully accepted.** Authentication, account Preview gating, project ownership checks, Owner Key memory handling and project-scoped inbox controls have substantial source and regression evidence. The open findings above must be resolved and the relevant isolated regressions rerun before full acceptance. No destructive privacy workflow, secret change, Preview provisioning, Production operation or unrelated project change was performed.

**Next sequential plan item:** WS-MICRO-247 — performance, resilience and recovery acceptance. This does not waive the Step 246 blockers or authorize Production release.
