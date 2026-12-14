# ACU Audit Checkpoint 030 — 14 December 2026
## Focus: Contact, Inbox, Blog CMS, Generation quota and shared rollback source review

Audit branch: `acu-master-audit-2026-12-14`
Development source ref reviewed: `website-studio-step1-editor-accessibility`
Development source HEAD baseline: `95fc48f117dcd23eccbe19f7da0652ac23a1eadd`
This is static source review only. It does not establish deployed runtime behavior.

### Files reviewed in this checkpoint
- `functions/api/contact-submit.js` (blob `44914cbd9f74c645e36b4851e2f565f0dc43fa8c`)
- `functions/api/contact-inbox/messages.js` (blob `5e4c16e1e80dc1c2a68ec103c9f6cfdd75ab801b`)
- `functions/api/website-blog.js` (blob `bfa1dbaefc9311c22be016984016eb546311139b`)
- `functions/api/generate.js` (full file, same active branch ref)
- `functions/api/_generation-quota.js` (blob `f8858951fd793a62d621a79fe2557f79c3ecd2c5`)
- `functions/api/_contact.js` (blob `96deae6ff8e261e42b3cb8f5bb32e4dcc7506036`)
- `functions/api/rollback-shared-website.js` (full file; active branch)
- `functions/api/publish-shared-website.js` was fetched in the same review batch, but its full line-by-line analysis remains pending because the combined retrieval was truncated.

### Verified source behavior and findings

1. Contact submission:
- Validates bounded body size, required name/email/message, email shape, project UUID and active contact-owner record.
- Checks request Origin against the project's published URL/custom domain/shared domains and verified active domain table.
- Uses only Cloudflare edge-provided `CF-Connecting-IP`, hashes it, and uses an atomic per-project/per-IP/hour UPSERT; requests above five per hour are rejected.
- Stores sender name, email, message, IP hash and timestamp. This is personal data; retention/deletion and privacy disclosure need end-to-end policy review.
- Honeypot submissions are accepted without storage.
- Source presence does not prove correct CORS/runtime behavior on every deployment or custom domain.

2. Owner Inbox messages:
- Requires valid project ID and Owner Key (Bearer token or body field) and compares SHA-256 hash against the project's contact-owner record.
- Supports retention choices 30/90/180/365 days, mark-read, delete, pagination (maximum 100 per request).
- Important behavior: the default/list action performs a DELETE of expired messages before returning the inbox. Opening/refreshing the inbox is therefore not read-only and may mutate data. Confirm this is intended and document it clearly; test retention boundaries and race behavior.
- No runtime or live D1 test was run.

3. Blog CMS:
- Implements public published-post reads with origin verification, pagination, search/category filters, plus owner actions for listing, category CRUD and post CRUD.
- Validates request body size (96 KB), HTTPS cover images, text lengths, tags, status and category ownership; uses project-scoped SQL predicates for updates/deletes.
- Owner authentication accepts a verified platform user matching `owner_user_id` OR a valid Owner Key hash.
- Remaining review: complete route/action authorization matrix, slug uniqueness semantics, Markdown rendering/XSS safety at display layer, publish/unpublish timestamps, category deletion effects, migration parity and tests/runtime on isolated Preview. Do not treat Blog CMS as accepted merely because these handlers exist.

4. AI generation:
- Uses bounded body reading (64 KB), prompt limit (5,000 chars), normalized website schema, capped pages/sections/items, URL/image allowlists, and Gemini request timeout (45 seconds).
- Provider boundary currently implements only `gemini`; other provider values return “not implemented”. The broader multi-provider roadmap is not implemented by this route.
- Provider key readiness is checked before quota consumption. Platform JWT is verified before quota use. Account/network quota logic is atomic at the counter level; paid credits are debited only when account daily allowance is exhausted and balance permits.
- Failed generation attempts refund a reserved credit when applicable. The daily generation counter itself is not refunded after provider/parse failure; confirm whether the policy is attempt-based or successful-generation-based and test accordingly.
- Gemini response body/error text and actual free-tier eligibility/availability have not been verified live. No AI request was sent.

5. Shared rollback:
- Validates project/Owner Key, requires release archive schema, checks stored release manifest paths and required index.html, verifies all R2 assets exist, checks active platform hostname and cleanup lock.
- Uses D1 batch to archive current release, activate selected release and update current release pointer; then verifies pointer from primary session.
- Static review does not prove R2 binding availability, migration compatibility, concurrent publish/rollback safety or actual customer site behavior. Runtime tests must target only the exact dedicated isolated Website Studio Preview deployment and its Preview D1. Never use project-wide/audit Preview because it may bind Production D1.

6. Shared source helper:
- `_contact.js` enforces an explicit opt-in for branch/hash Pages previews and localhost using `PREVIEW_DB_ISOLATED=true`; production `ai-creation-universe.pages.dev` is explicitly allowed. Other hostnames pass this helper, so ensure route-level origin/domain authorization is present before any write. This helper is not itself an authentication boundary.
- Contact helper exposes wildcard CORS for its endpoints; assess whether that is intended given bearer Owner Key and public form semantics.

### New review queue
- Complete full line-by-line review of `publish-shared-website.js`.
- Audit all Blog CMS UI render paths for sanitization and owner actions; inspect `tests/website-blog.test.js` and migration dependencies.
- Test contact retention boundaries, list-side cleanup, CORS, custom-domain origin matching and concurrent rate-limit behavior using isolated Preview only.
- Confirm generation counter/refund semantics and exact plan entitlement values; no real provider call until credentials/free-tier status are verified.
- Test shared rollback/publish concurrency and R2 asset presence on isolated Preview only.
- Continue route-by-route audit of all 24 API routes and 76 test files, then inspect remaining editor/source modules, all PR diffs/reviews, Cloudflare live configuration and full roadmap traceability.

### Safety and completion status
- No tests were executed in this checkpoint.
- No AI provider calls, live contact submissions, inbox actions, Blog writes, publish/rollback actions or D1 mutations were performed.
- No production source, data/schema, secrets, Pages settings, Access policies, DNS, PR state, deployment or paid resource was changed.
- Full system audit remains **NOT COMPLETE**. No completion percentage is claimed.
