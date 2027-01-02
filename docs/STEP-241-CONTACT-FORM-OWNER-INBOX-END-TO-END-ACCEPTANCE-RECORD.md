# WS-MICRO-241 — Run contact form and Owner Inbox end-to-end acceptance using isolated data

## Scope

Master-plan item: `WS-MICRO-241 — Run contact form and Owner Inbox end-to-end acceptance using isolated data.`

This record assesses repository implementation and existing regression-test evidence for public contact submission and private Owner Inbox handling. Existing tests use isolated in-memory D1-style fixtures and source-contract checks. They are not equivalent to a complete browser-driven journey against a separately provisioned isolated D1 database. No live contact form submission or real customer message is claimed.

## Environment and safety boundary

- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`
- Working branch: `ws-micro-140-account-session-recovery`
- Evidence target: source, test definitions and prior acceptance records.
- No Production or Preview deployment was performed.
- No live customer message, email address, contact record or Production D1 data was accessed or changed.
- No isolated D1 resource was provisioned or mutated in this review.
- No Worker configuration, R2 resource, route, DNS, billing, paid service or secret was changed.
- No main-branch update or pull-request merge was performed.
- No email delivery is claimed; the inspected flow stores inbox messages and does not establish a configured notification-delivery service.

## Evidence inspected

1. `functions/api/contact-submit.js`
   - Public submissions require a valid project ID, an activated Owner Inbox, valid name/email/message fields and a matching HTTPS Origin belonging to the project's published URL or verified active hostname.
   - Honeypot submissions are accepted without database writes.
   - The endpoint uses Cloudflare edge client IP information for a salted, hashed per-project rate-limit identity, increments the counter atomically, rejects excess submissions, and fails closed if rate-limit storage is unavailable.
   - Valid submissions are stored against the resolved project ID. Invalid origin, malformed/oversized payloads and missing inbox activation are rejected.
2. `functions/api/_contact.js`
   - Provides Preview database isolation checks, bounded request-body parsing, project-ID validation, hashing and constant-time owner-key verification helpers.
   - Preview writes are blocked unless the environment explicitly confirms an isolated Preview D1 database.
3. `functions/api/contact-inbox/claim.js`
   - Owner Inbox activation stores a hash of the private Owner Key rather than the raw key.
   - Claim is idempotent for the same key and rejects an already-claimed project when a different key is supplied.
4. `functions/api/contact-inbox/messages.js`
   - Inbox reads and mutations require owner authentication and are scoped to the requested project.
   - Supports bounded newest-first pagination, mark-read, per-message deletion and retention selection (30, 90, 180 or 365 days).
   - Expired-message cleanup is applied for the authenticated tenant on inbox refresh or retention save; this is not evidence of scheduled daily cleanup.
5. `tests/contact-submit.test.js`
   - Existing cases cover Preview write blocking, health/preflight responses, missing DB, invalid email, inactive inbox, honeypot no-write behavior, invalid/missing/opaque origins, published/custom/verified hostnames, successful submission, rate limiting, URL-encoded exported forms, spoofed forwarded-IP rejection, atomic counters, fail-closed rate storage, malformed/oversized bodies and tenant/IP counter isolation.
   - The inspected tests use an in-memory D1-style mock; this review does not claim the test file was executed.
6. `tests/contact-inbox.test.js`
   - Existing cases cover Preview isolation, malformed payloads, hashed/idempotent claims, rejection of a different key, owner-authenticated reads, mark-read, tenant separation, incorrect-key rejection, per-message deletion and bounded cursor pagination.
   - Its test database is an in-memory fixture, not a deployed isolated D1 instance.
7. `tests/contact-inbox-privacy-export.test.js` and `tests/contact-inbox-retention.test.js`
   - Source-contract and fixture tests cover project-scoped reads/deletes, limited CSV fields, pagination and formula-safe CSV handling, fixed/redacted error logging, retention choices and tenant-scoped expiry cleanup.
8. `docs/STEP-188-CONTACT-FORM-OWNER-INBOX-ROUTING-ACCEPTANCE.md`, `docs/STEP-189-OWNER-INBOX-PRIVACY-EXPORT-RETENTION-ACCEPTANCE.md` and `docs/STEP-190-CONTACT-SPAM-ABUSE-PROTECTION-ACCEPTANCE.md`
   - Prior records describe isolated mock-D1/Worker regression evidence and historical CI/build results for those earlier commits. Those records do not prove a current full browser journey or a live isolated-D1 run for this step.

## Acceptance matrix

| Area | Available evidence | Result |
|---|---|---|
| Contact form payload validation and safe body limits | API source and mock tests | Logic coverage |
| Published-origin and verified-hostname enforcement | API source and mock tests | Logic coverage |
| Honeypot and per-tenant/IP abuse controls | API source and mock tests | Logic coverage |
| Contact submission stored for the correct project | API source and mock tests | Logic coverage |
| Owner Inbox activation and private-key hashing | API source and mock tests | Logic coverage |
| Owner-authenticated inbox read, pagination and mark-read | API source and mock tests | Logic coverage |
| Tenant-scoped delete and retention cleanup | API source and mock tests | Logic coverage |
| Formula-safe CSV export and privacy-safe diagnostics | Source-contract tests | Logic/source coverage |
| Preview database isolation guard | API source and mock tests | Guard logic covered; no isolated D1 execution evidenced |
| Full browser journey: activate inbox → submit public form → owner opens and reads message → mark read → export/delete | No complete browser-run evidence identified in the inspected test set | Not verified |
| Persistence across a separately provisioned isolated D1 database | No isolated D1 execution evidenced | Not verified |
| Actual published-domain end-to-end submission | No live deployed acceptance performed | Not verified |
| Email notification delivery | No configured delivery evidence | Not verified / not claimed |
| Physical Android browser workflow | No real-device run evidenced | Not verified |

## Required follow-up to close this step

Run a controlled acceptance workflow using a disposable website/project and a separately provisioned isolated Preview D1 database:

1. Activate its Owner Inbox with a fresh test-only private key and verify only the key hash is persisted.
2. Submit a valid message from the test website's allowed HTTPS Origin; verify the message appears only in that project's inbox.
3. Verify invalid and foreign Origins, malformed/oversized requests, honeypot submissions and rate-limit failures behave as expected without unintended message writes.
4. Authenticate as the test owner, list and paginate messages, mark a message read, export the allowed CSV fields, delete a selected message and verify retention cleanup.
5. Attempt cross-tenant reads, deletes and retention changes with a second disposable project and confirm isolation.
6. Capture actual browser and isolated-D1 test output, then clean up only disposable test records/resources.
7. If mobile acceptance is required, separately run the workflow on an actual Android device. Do not represent viewport emulation as a physical-device test.

## Outcome

**PARTIAL — not accepted as complete.**

The repository contains substantial contact-submission and Owner Inbox logic with regression coverage for validation, origin checks, abuse protection, owner authentication, tenant isolation, pagination, deletion, export and retention. However, the inspected evidence does not demonstrate a complete browser-driven public-form-to-private-inbox journey against a separately provisioned isolated D1 database. No live published-domain or physical Android acceptance is claimed. Keep WS-MICRO-241 open until those isolated end-to-end runs are executed and recorded.

## Non-impact statement

This commit adds documentation only. It does not change application code, tests, data, infrastructure, deployment, billing, production resources, or contact/email delivery configuration.
