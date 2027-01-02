# Step 224 — Support Workflow Review

**Date:** 2027-01-02  
**Scope:** Read-only review of the Website Studio Feature Branch `ws-micro-140-account-session-recovery`. This review distinguishes support for a website created by a customer from support for the AI Creation Universe platform itself. No customer messages, Production data, live accounts, or provider resources were accessed or changed.

## Evidence reviewed

- `docs/STEP-188-CONTACT-FORM-OWNER-INBOX-ROUTING-ACCEPTANCE.md`
- `docs/STEP-189-OWNER-INBOX-PRIVACY-EXPORT-RETENTION-ACCEPTANCE.md`
- `docs/STEP-190-CONTACT-SPAM-ABUSE-PROTECTION-ACCEPTANCE.md`
- `docs/STEP-183-HOSTING-DIAGNOSTICS-PRIVACY-ACCEPTANCE.md`
- `docs/STEP-220-INCIDENT-HANDLING-RESPONSE-READINESS-REVIEW.md`
- `docs/STEP-223-OPERATIONAL-RUNBOOKS-REVIEW.md`
- `functions/api/contact-inbox/messages.js`, `functions/api/contact-inbox/claim.js`, `functions/api/contact-submit.js`
- `functions/api/account/me.js`, `functions/api/account/projects.js`
- `src/studio/feedback.js`, `src/studio/performance-diagnostics.js`, `src/PlatformAccount.jsx`
- `tests/contact-inbox.test.js`, `tests/contact-inbox-privacy-export.test.js`, `tests/website-studio-contextual-help.test.js`

## Existing user-facing support capabilities

1. **Website-owner contact channel:** A published website can accept visitor messages into its own Owner Inbox. Routing and tenant isolation have isolated regression coverage (Step 188); owner authentication and project-scoped reads/deletes are enforced.
2. **Inbox privacy and export:** CSV export is limited to visitor name, email, message and received time; it uses formula-safe cell handling and pagination. Owner keys and Website IDs are excluded. Retention is configurable (30/90/180/365 days; default 90), with cleanup on inbox access or retention save. The UI discloses that scheduled daily cleanup is unavailable while the shared-hosting Worker is inactive (Step 189).
3. **Abuse controls:** Honeypot, HTTPS Origin allow-list, per-project/per-edge-IP hourly rate limiting, request-size checks and fail-closed rate-limit storage are covered by isolated tests (Step 190).
4. **In-product guidance:** Website Studio has a dedicated accessible toolbar guide and feedback classification/recovery guidance for selected errors and blocked operations.
5. **Privacy-safe diagnostics:** Performance diagnostics retain a bounded in-memory aggregate event buffer and can be copied by the user. The module does not transmit or persist diagnostics and discards arbitrary text, URLs, project IDs and credentials.
6. **Platform identity basics:** My Account provides sign-in/account data, session refresh/revocation checks and project linking. Account APIs expose the signed-in user's profile/usage and owned project list, but no platform support case workflow was found.

## Platform support workflow gaps

- **No platform-level support intake/ticket system found.** The website visitor contact form and Owner Inbox belong to an individual created website; they are not a support channel to ACU operators.
- No ticket ID, customer-visible status, priority/severity, assignment, ownership queue, conversation history, internal notes, duplicate handling, or closure/reopen workflow was found.
- No documented response-time target, business-hours disclosure, support contact ownership, escalation path, or provider handoff procedure was found.
- No verified safe account-recovery escalation path for a user who cannot access their email/Google identity or loses access to a linked project. Self-service authentication/recovery UI is not equivalent to human support verification.
- No attachment intake/scanning/quarantine workflow was found for platform support. A future intake should not accept arbitrary files until strict type/size checks, storage isolation, malware handling and retention are defined.
- No support-specific privacy notice, data-minimization policy, retention schedule, access-control model, export/deletion process, or audit trail was found.
- No explicit support-form guardrails were found warning users never to submit passwords, Supabase/Google tokens, private Owner Keys, payment details, or other secrets.
- No verified workflow connects support reports to incident severity, security/privacy escalation, incident timeline, or post-incident corrective actions (see Steps 219–220).
- Website contact protections do not prove platform support protections; their tenant-specific Origin and rate-limit controls cannot be assumed to secure a future platform support endpoint.

## Minimum safe platform support workflow before public launch

1. Provide a clearly labelled ACU platform support entry point, separate from each website's visitor contact form.
2. Collect only a reply address, issue category, concise description, and minimum non-secret diagnostic context. Display a prominent warning not to submit passwords, tokens, Owner Keys, payment credentials, or private customer content.
3. Issue a random case reference and show a clear received/under-review/awaiting-user/resolved state. Define who owns each case, priority rules, response expectations, escalation and closure/reopen behavior.
4. Require authenticated access where appropriate; define a separate, privacy-safe identity verification process for account-recovery cases. Never ask users to reveal credentials or private keys.
5. Keep attachments disabled until a separate secure upload design and abuse controls are implemented. If later enabled, enforce server-side size/type/content validation, isolated storage, access checks and deletion rules.
6. Restrict case access by role and tenant, redact secrets from logs, keep a minimal append-only access/status history, and publish a retention/deletion policy.
7. Link suspected account takeover, data exposure, malicious publication and service-wide outage reports to the incident process with an urgent path that does not depend on ordinary ticket response time.
8. Publish support ownership and contact/escalation expectations before accepting public customer cases.

## Acceptance

**PARTIAL — website-owner contact and inbox workflows have meaningful isolated privacy, ownership, export, retention and abuse regression coverage, and Website Studio provides contextual help and privacy-safe diagnostics. However, no separate ACU platform support/ticket workflow, accountable support ownership, response targets, escalation, or secure account-recovery support process was evidenced.**

This is a repository evidence review, not a live service or customer-support readiness test. No production/preview resource, customer message, account, database, secret, DNS, R2 resource, paid service, main branch, or unrelated project was changed.

**Next sequential task:** WS-MICRO-225 — API timeouts, retries and idempotency review.
