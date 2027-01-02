# Step 218 — User Consent, Privacy, Data Export and Deletion Review

**Scope:** Read-only review of the Website Studio Feature Branch `ws-micro-140-account-session-recovery`. This is source/schema evidence only. No personal records were queried, no live account was changed, and no database, R2 bucket, Supabase project, Preview or Production deployment was modified.

## Evidence reviewed

- `src/PlatformAccount.jsx`: account UI supports Google/email sign-in, password recovery, profile/usage display, sign-out, and linking an existing cloud project. It does not expose account-wide data export, account deletion, consent preferences, or a privacy-request workflow.
- `functions/api/account/me.js` and `functions/api/account/projects.js`: authenticated profile/plan/usage and account-linked project listing endpoints. No account export or deletion endpoint is present in these reviewed account routes.
- `functions/api/cloud-project.js`: project-level cloud save/load/history/restore/rename/delete actions. Deletion is project-scoped and requires the project's Owner Key or linked account ownership; hosting cleanup must complete before D1 records are finalized. This is not equivalent to deleting a platform identity or all account-associated data.
- `functions/api/contact-inbox/messages.js`: project-owner authenticated inbox access, scoped message deletion and retention choices of 30/90/180/365 days (default 90). Earlier Step 189 documents a CSV export containing visitor Name, Email, Message and Received At, with pagination and CSV safety escaping.
- `src/studio/website-project-backup.js` (reviewed by prior backup acceptance): private JSON recovery backup preserves full project data and may contain the Owner Key. It is user-held, not an account-wide server export. Public ZIP export is a separate artifact and does not replace the private recovery backup.
- `migrations/0020_website_store_email_consent.sql`: adds an optional `marketing_email_consent` flag defaulting to 0 and a consent timestamp for store orders. This is a narrow order-level marketing email field, not a global privacy/analytics consent manager.
- `docs/STEP-217-DATA-STORES-AND-RETENTION-MAP.md`: identifies account profile, cloud projects/versions, visitor messages, published assets, CMS/store orders, billing/credit records, counters and provider-side data as separate data classes with differing lifecycle evidence.

## Verified controls

1. Project owner can delete individual inbox messages; query is scoped by both message ID and project ID.
2. Inbox retention is project-specific and supports 30, 90, 180 or 365 days; expired inbox messages are removed during inbox access or when retention is saved.
3. A project owner can delete an individual cloud project through the guarded project-deletion workflow; project deletion is not an account-wide erasure operation.
4. Store marketing-email consent is represented separately from transactional order handling and defaults to not consented.
5. The private project recovery backup and public website ZIP are distinct; neither should be advertised as a complete account-data export.
6. Account profile/project endpoints require a platform session and return no-store responses; the UI offers sign-out but not account deletion.

## Gaps / required decisions

1. **Account-wide export is not verified.** There is no reviewed endpoint/UI that assembles profile, account-linked project data and versions, inbox messages, CMS/store records, billing/credit records, and relevant asset manifests into a documented export package.
2. **Account deletion is not implemented in the reviewed account surface.** A safe offboarding flow must coordinate Supabase Auth, D1 profile/usage records, linked projects and versions, contact inboxes, R2 releases/assets, and any connected services. It must define ownership confirmation, re-authentication, retries, partial-failure handling and an auditable completion result.
3. **Retention/legal exceptions are unresolved.** Store customer/order and billing/webhook/credit records may require retention; do not erase these blindly. Define legal/financial retention and deletion/anonymization rules before implementation.
4. **Consent scope is incomplete.** The order marketing flag does not establish consent for analytics, optional cookies, telemetry, or third-party media/AI providers. No general consent preference UI or enforceable analytics opt-in was established by this review.
5. **Privacy notices and provider disclosures need an authoritative product-level inventory.** This repository review cannot certify Supabase, Cloudflare, or model-provider retention terms. Publish accurate notices only after provider settings/contracts are checked.
6. **Data export safety needs explicit separation.** Private Owner Key recovery material must be clearly marked sensitive and excluded from ordinary/public exports; exports should be authenticated, tenant-scoped, bounded, auditable, and protected against CSV formula injection.
7. **Deletion status and support path are missing.** Users need a clear way to request/track data access, correction, export and erasure, with a documented route for records that cannot immediately be deleted.

## Acceptance

**PARTIAL — review complete; product controls not complete.** Existing project-level and inbox-level controls are real but do not constitute comprehensive account privacy, consent, export or erasure. No production or preview data was accessed or changed. No live account deletion/export test was performed.

**Recommended next implementation sequence:** first define the account data-export manifest and tenant-scoped export contract; then design account deletion as a separately approved, retry-safe offboarding workflow with explicit retention exceptions. Do not implement destructive deletion or touch production data as part of this review.
