# WS-MICRO-147 — Contact inbox ownership isolation acceptance

Date: 2026-12-26
Status: COMPLETE — Preview code/schema verification
Environment: read-only isolated Preview D1 schema inspection + in-memory D1 regression tests

## 1. Verified ownership model

- Website contact inbox ownership is stored separately in `website_contact_owners` with `project_id`, `site_name`, `owner_key_hash`, and `created_at`.
- The live isolated Preview schema has no `owner_user_id` column in `website_contact_owners`. Account linking does not rewrite or broaden the inbox Owner Key boundary.
- Account ownership is recorded separately in `website_cloud_projects.owner_user_id`.
- `account/claim-project.js` updates only the cloud-project account owner after verifying the original Owner Key; it does not transfer, replace, or expose the contact inbox Owner Key.
- A linked account can continue to use the original Owner Key to access its own inbox. The account session alone does not replace the inbox Owner Key credential.
- This is intentional least-privilege separation: account ownership grants cloud project access; the private Owner Key remains a separate capability for the contact inbox.

## 2. Route-level isolation verified

- [x] Inbox claim hashes the submitted Owner Key and binds it to one project ID; repeated claim with the same key is idempotent, a different key for the same ID is rejected.
- [x] Inbox reads authenticate the Owner Key against that project's `website_contact_owners` row.
- [x] Read, mark-read, delete, retention cleanup, and pagination queries all scope by `project_id`.
- [x] Public contact submission requires an activated project inbox and validates the request Origin against that project's currently published domain.
- [x] Contact submission rate limits are scoped by project ID and edge-derived IP hash.
- [x] No inbox route accepts a project ID alone as authorization.

## 3. Added regression coverage

- [x] Duplicate project inbox test: two project IDs receive different Owner Key hashes and separate messages; each key reads only its own inbox; cross-project key reuse returns HTTP 401.
- [x] Account-link integration test: after a verified account claims a project, the original contact inbox Owner Key hash remains unchanged; the original key still reads that project's inbox, and a wrong key returns HTTP 401.
- [x] Existing contact-inbox tests continue to cover wrong-key rejection, pagination, mark-read, delete, retention, idempotent claim, and Preview isolation.
- [x] Existing Step 140 manual cross-account test confirms the second account cannot list or claim the first account's cloud project.

## 4. Read-only Preview schema verification

- [x] Queried `PRAGMA table_info(website_contact_owners)`: only the four fields above exist.
- [x] Queried `PRAGMA table_info(website_cloud_projects)`: includes `owner_user_id` for account ownership.
- [x] No inbox message rows, sender emails, message bodies, Owner Key hashes, or project JSON were read.
- [x] No DDL, migration, INSERT, UPDATE, DELETE, inbox action, R2 action, or Production operation was performed.

## 5. CI validation

GitHub Actions run: **51985462468**  
Commit: `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`

- [x] 985/985 regression tests passed; 0 failed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/accessibility, responsive and touch checks passed.
- [x] Cloudflare Preview smoke test passed.
- [x] Workflow concluded SUCCESS.

## 6. Completion and safety

**WS-MICRO-147: COMPLETE.** Duplicate and account-linked projects retain isolated inbox ownership. Account linking does not convert the inbox to account-session authorization; it preserves the original Owner Key boundary. This distinction is documented so future cross-device inbox UX cannot silently broaden access.

No live inbox messages were accessed or modified. No D1 schema, existing Preview project, Production resource, main branch, R2 object, paid service, or unrelated project was changed. PR #32 remains open, draft and unmerged.
