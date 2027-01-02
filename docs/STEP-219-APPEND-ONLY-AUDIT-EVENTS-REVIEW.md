# Step 219 — Append-only Audit Events Review

**Scope:** Read-only source and migration review on Feature Branch `ws-micro-140-account-session-recovery`. No customer records were queried, no D1/R2/Supabase data was changed, and no production deployment or migration was performed.

## Evidence reviewed

- `functions/_middleware.js`: applies the Preview database-isolation guard to API requests. It does not create an audit event or attach a request/correlation ID.
- `functions/api/_contact.js`: shared request parsing, project-owner authentication and CORS helpers. No append-only audit writer or event schema is present in this module.
- `functions/api/cloud-project.js`: cloud project save/version, restore, rename, account load and delete operations. Version snapshots record project content and timestamps, but are not a security audit log: they do not consistently capture actor, action, target, outcome, request correlation, or immutable event metadata. The error path emits a console error.
- `functions/api/publish-website.js` and `functions/api/publish-shared-website.js`: publish operations update hosting/release records and emit selected console diagnostics. No shared append-only actor/action/outcome event record was found in the reviewed handlers.
- `functions/api/contact-submit.js` and `functions/api/contact-inbox/messages.js`: contact submission, inbox read, retention update and message deletion paths use operational tables and fixed diagnostic logs. No immutable audit event is written for owner access, retention changes, or message deletion.
- `workers/published-sites/index.js`: scheduled retention and request handling emit selected error diagnostics; no common audit-event writer was found.
- `migrations/0011_billing_subscriptions.sql`: `credit_ledger` is an idempotent business ledger for credit movements, not a general security audit log. `billing_webhook_events` records provider event IDs, payload hashes, processing status and timestamps for billing webhook idempotency.
- `migrations/0021_website_store_payment_webhook_events.sql`: creates a dormant store-payment webhook replay/idempotency table. The migration explicitly states no webhook route/provider is enabled. This is not evidence of a functioning audit trail.
- Existing Step 217 inventory and Step 218 privacy review: account and project lifecycle gaps remain; an audit trail should support approved access, export, deletion and incident workflows without copying sensitive payloads.

## Findings

1. **No shared append-only audit event table or writer was found** in the reviewed source and migrations.
2. **Operational logs are not sufficient.** Console diagnostics are selective and may be ephemeral; they do not provide a durable, queryable, tenant-scoped record of successful and failed sensitive actions.
3. **Project version history is not an audit log.** It stores snapshots and version timestamps, not a reliable record of who performed which action, when, against which target, and with what result.
4. **Billing ledgers are domain-specific.** Credit ledger and webhook idempotency records should retain their business purpose and must not be treated as a comprehensive platform security log.
5. **Important event coverage is missing or unverified:** account sign-in/sign-out and recovery; project claim/link, save, restore and delete; publish/unpublish/domain changes; inbox access, export, retention and deletion; store/order changes; billing and role/permission changes; administrative actions; export and erasure requests.
6. **Sensitive-data minimization is essential.** Audit events must not store passwords, access/refresh tokens, Owner Keys, full contact message bodies, payment secrets, or unredacted customer payloads. Use stable internal actor/target IDs and minimal metadata; hash or redact network identifiers where justified.
7. **Tamper resistance and retention are undefined.** No verified append-only enforcement, restricted writer/reader roles, retention schedule, integrity verification, or safe export mechanism was identified in the reviewed paths.

## Recommended design before implementation

- Define a versioned event schema with event ID, UTC timestamp, actor type/ID, tenant/project ID where applicable, action, target type/ID, outcome, reason code, request/correlation ID, source surface and minimal redacted metadata.
- Use a dedicated insert-only writer. Application identities that emit events should not have update/delete permissions for historical event rows; define a separately controlled retention/administration path if legally required.
- Record both successful and denied sensitive operations, while avoiding duplicate noisy events for ordinary page views.
- Make critical state changes and their audit records transactionally consistent where D1 supports it; define failure behavior explicitly so an operation cannot silently claim an audit record exists when it does not.
- Add tenant-isolation, tamper-attempt, redaction, pagination, retention and failure-mode tests before enabling writes.
- Decide who can read/export audit records and how incident responders obtain them. Keep customer-facing audit views separate from internal security events.

## Acceptance

**PARTIAL — review complete; append-only audit event capability not verified and not implemented by this step.** The current business ledgers and operational diagnostics do not satisfy the platform-wide audit requirement. This is a source/schema review, not a live security audit. No data was read or modified, and no audit table, migration, or production behavior was added.

**Next sequential task:** WS-MICRO-220 — incident handling and response readiness review.
