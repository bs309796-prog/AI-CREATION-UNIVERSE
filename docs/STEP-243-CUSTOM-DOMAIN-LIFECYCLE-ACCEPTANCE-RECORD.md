# WS-MICRO-243 — Custom-Domain Lifecycle Acceptance

Date: 2027-01-02  
Repository: `bs309796-prog/AI-CREATION-UNIVERSE`  
Feature branch: `ws-micro-140-account-session-recovery`

## Scope

Master-plan item: `WS-MICRO-243 — Run custom-domain lifecycle acceptance only when safe test prerequisites exist.`

This is a prerequisite-gated acceptance review. It determines whether a real non-production domain lifecycle test can safely be run and records the available isolated API evidence. The step must not create DNS records, attach an unowned domain, or use a customer/Production hostname merely to manufacture a test.

## Prerequisite decision

**No authorized non-production DNS zone is currently evidenced as available.** The prior Step 179 record documents a read-only Cloudflare zone-list check returning zero zones. That record therefore did not attempt a live ownership challenge, DNS change, or hostname attachment.

The Preview infrastructure readiness record also says Cloudflare for SaaS/custom-hostname setup is gated on account eligibility, fallback-origin design, isolated resources and Preview configuration. Shared-hosting R2 activation was blocked at account level. The root `wrangler.jsonc` still binds the default environment to Production D1 `acu-main-db`; that is not a permissible target for lifecycle tests.

Accordingly, live custom-domain acceptance prerequisites are **NOT MET**. No live domain operation was attempted.

## Repository evidence inspected

1. `functions/api/custom-domain.js`
   - Requires the Preview D1 isolation guard, Cloudflare account ID/token and D1 binding before making a Pages API request.
   - Requires a valid project ID, private Owner Key and normalized domain.
   - Supports add, status, retry and remove operations against the Pages project's domain endpoint.
   - Does not automatically mutate DNS records. It validates Cloudflare's returned domain name/status before reporting confirmation.
   - Handles rate limits (including a safe Retry-After response), upstream failures and malformed/mismatched status records.
2. `tests/custom-domain.test.js`
   - Uses an in-memory D1-style owner fixture and mocked `globalThis.fetch`; no real Cloudflare Pages project, zone or domain is touched.
   - Covers Preview isolation, add, status, retry, rate limiting and retry behavior; the test file also contains lifecycle/error cases beyond the inspected excerpt.
   - This is mocked API coverage, not live DNS/ownership/TLS acceptance.
3. `functions/api/shared-domain.js`
   - Shared-hosting custom hostnames have a separate readiness gate requiring shared hosting, zone ID, API token, CNAME target, D1 and the custom-domain schema.
   - New custom-domain creation has an additional feature flag. Existing-domain checks/removals are separately gated.
   - The handler persists provider ownership and SSL validation metadata in D1. Its runtime is not proven available by source presence alone.
4. `migrations/0008_shared_custom_domains.sql`
   - Adds provider hostname ID, ownership verification JSON, SSL validation JSON and updated timestamp columns. The migration itself does not prove remote Preview application.
5. `docs/STEP-179-CUSTOM-DOMAIN-OWNERSHIP-VERIFICATION-ACCEPTANCE.md`
   - Records zero zones in the connected Cloudflare account's read-only inventory at that time.
   - Records 1056 passing regression tests and a mocked Pages API path; Preview smoke was skipped, not passed.
6. `docs/WEBSITE-STUDIO-PREVIEW-INFRASTRUCTURE-READINESS.md`
   - Requires a dedicated Preview D1, verified migrations, private Preview R2, isolated Worker/configuration and account eligibility before shared-hosting custom domains can be enabled.

## Acceptance matrix

| Requirement | Evidence | Result |
|---|---|---|
| Domain normalization and invalid-domain rejection | Handler and regression-test coverage | Mock-backed |
| Owner authentication and Preview isolation | Handler guard and tests | Mock-backed |
| Add/status/retry/remove Pages-domain lifecycle | Mocked Pages API test suite | Mock-backed; no live provider lifecycle |
| DNS ownership challenge and verification | Step 179 found no available zone | NOT RUN — prerequisite unavailable |
| Real DNS propagation and HTTPS/TLS activation | No authorized test zone/hostname | NOT RUN — prerequisite unavailable |
| Shared-hosting provider hostname lifecycle | Feature/resource readiness gates not proven in runtime | BLOCKED |
| Confirm no Production/customer domain mutation | No live API/DNS call performed | Preserved by this review |

## Safety boundary

- No domain was added, retried, queried or removed against Cloudflare.
- No DNS record, nameserver, zone, Pages project, Worker route or customer hostname was changed.
- No Preview or Production deployment, D1 mutation, R2 operation, credential access, billing action or paid resource was performed.
- No Production database or customer data was used.
- No main-branch update, PR merge or unrelated repository/resource change was performed.

## Result

**WS-MICRO-243 — CONDITIONALLY BLOCKED / SAFE PREREQUISITES UNAVAILABLE.** The repository contains mocked Pages custom-domain lifecycle coverage, but a real lifecycle acceptance cannot be performed without an authorized non-production zone and isolated Preview credentials/resources. The step's own “only when safe test prerequisites exist” condition is not satisfied. Do not mark live DNS, ownership, propagation or TLS acceptance complete.

To reopen: verify an authorized non-production zone through a read-only inventory; confirm isolated Preview D1 and required migration state; provision least-privilege Preview credentials; use a synthetic hostname under that zone; then test add → ownership/DNS verification → status/TLS → retry if needed → remove, verifying DNS cleanup only where explicitly authorized. Never use a real customer hostname or Production zone as a substitute.

**Sequential pointer:** WS-MICRO-243 remains conditionally blocked. WS-MICRO-244 is the next plan item, but this record does not claim Step 243's live lifecycle was executed.
