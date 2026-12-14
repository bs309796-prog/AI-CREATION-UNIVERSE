# ACU Audit Checkpoint 008 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Compare exact Production main source with active Website Studio feature source, and correlate Preview deployment D1 binding with deployed code. Read-only; no API write or mutation test performed.

## 1. Critical Preview-to-Production D1 write risk (code + live config correlation)
Evidence:
- Cloudflare Pages project Preview configuration and latest Preview deployment read back the `DB` binding as Production D1 UUID `7748e174-b1ff-4d00-ae99-33155bd2dafb`, not dedicated Preview D1 `d353b7b8-01b4-4cd4-a779-7a5eefdc2729` (Checkpoint 006).
- The latest audit-branch Preview was created from main plus audit documentation only; its source still contains the Production-main implementations of:
  - `functions/api/cloud-project.js`: performs INSERT/UPDATE/DELETE to `website_cloud_projects`, `website_cloud_project_versions`, `website_contact_owners`, and messages; no `previewDatabaseIsolated` guard.
  - `functions/api/media.js`: performs quota-table DDL/UPSERT writes; no Preview D1 guard.
  - `functions/api/contact-inbox/messages.js`: no Preview D1 guard in main.
  - `functions/api/publish-website.js` and `functions/api/custom-domain.js`: no Preview D1 guard in main.
- Therefore a mutating API request to an unguarded Preview deployment can target the Production D1 binding. This is a concrete environment-isolation hazard based on the effective Preview binding plus the deployed main-source handlers. No such request was sent and no Production row was modified.
- Active PR #13 adds `previewDatabaseIsolated` guards to multiple routes, but the live Preview DB UUID still is not isolated/verified. If the flag is absent, guarded endpoints should fail closed; if a Preview deployment has `PREVIEW_DB_ISOLATED=true` while bound to Production DB, the boolean guard alone is insufficient.
- Immediate rule: do not perform any Preview write/Save/Publish/Store/Inbox/Media/Quota test until effective DB binding is proven to be the dedicated Preview D1 and all Preview handlers are guarded. Do not set the isolation flag until binding identity is verified.

## 2. Production main vs active feature branch
Production Pages main commit is `c32960650dac9eae2e090fe61e84fbf76b81aa57`; it has 49 files and only migrations 0001–0002. Active PR #13 branch has 197 files and migrations 0001–0017. The active feature branch is not merged or deployed to Production.
- Production main Functions include `_contact.js`, `cloud-project.js`, Inbox claim/messages, contact-submit, custom-domain, generate, media, publish-website.
- Production main does not contain the newer `website-blog.js`, `website-store.js`, `website-store-webhook.js`, shared-domain, shared-publish/rollback, generation quota/account APIs and several new security helpers found on the feature branch.
- Production main contact-submit uses older validation/rate limiting and does not verify the published origin. Active PR #13 adds a published-origin check and a stricter per-project/IP atomic rate limit. The active implementation is not yet in Production.
- Production main cloud-project handler has no Preview D1 isolation guard. Active PR #13 adds one.
- Production main custom-domain/publish handlers depend on Cloudflare API token/account credentials not present in current Pages Production environment read-back.
- Production D1 has not applied even migration 0002 cloud project schema; the cloud-project handler therefore cannot be treated as working against the current Production D1 schema.
- Production main source/UI and active Website Studio feature source must be tracked separately. A feature present in PR #13 does not exist in the live production build until merged/deployed.

## 3. Production contact endpoint distinction
- Production main `contact-submit.js` uses `website_contact_owners` and `website_contact_messages`, both present in Production D1, and does not require `website_cloud_projects`. It has a per-IP/project 5-per-hour count but no published-origin allowlist check.
- Active feature branch contact-submit adds project JSON lookup from `website_cloud_projects` and verified domain checks. That newer path depends on the missing Production cloud-project schema until migrations are safely applied.
- Do not claim contact submission is broken solely because the feature-branch implementation queries the absent table; production currently serves the older main handler. Conversely, do not claim the production main handler has the new origin protection.

## 4. Security and rollout implications
1. The Preview D1 mismatch is now elevated to a release-blocking safety issue, not just a documentation discrepancy.
2. Do not test writes against the latest audit Preview, older branch Previews, or Production until binding and route isolation are verified.
3. Do not apply migrations to Production or change Pages bindings in this audit; require owner approval and a reviewed rollback/backup plan.
4. The feature branch's additional security guards should not be assumed to protect the Production main code or every older Preview branch.

## 5. Status
- Exact source/config correlation: verified read-only.
- Actual Preview write exploit: NOT attempted; no data mutation observed.
- Effective Preview runtime DB identity: not isolated; Pages metadata reports Production DB.
- Full system audit: NOT COMPLETE.
