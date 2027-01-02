# Step 217 — Personal, Project, Message and Media Data-Store / Retention Map

**Scope:** Read-only source and migration inventory on the Feature Branch. No user data was queried, no Production database was accessed, and no deletion, migration, R2 operation, or deployment was performed.

## 1. Data inventory

| Data class | Store / tables or service | Data observed in schema/code | Retention / deletion evidence |
|---|---|---|---|
| Platform identity | Supabase Auth (external project) | Auth user identity, email, verification state, JWT/session identifiers; current user is fetched by the token verifier. | Supabase Auth lifecycle is external to this repository. No ACU-wide account deletion workflow was verified in this review. |
| Account profile | D1 `acu_user_profiles` | User ID, email, display name, avatar URL, email verification flag, created/updated timestamps. | No profile-specific expiry or account-erasure workflow identified in reviewed migrations/handlers. |
| Cloud project | D1 `website_cloud_projects` | Project ID, Owner Key hash, project name, editable `project_json`, current version, account owner ID, timestamps. | Cloud project deletion handler removes project records after hosting cleanup; no Trash/soft-delete lifecycle is implemented in the reviewed code. |
| Project versions | D1 `website_cloud_project_versions` | Version number, full project JSON snapshot, timestamps. | Cloud project handler retains newest 20 snapshots; project deletion removes all snapshots. |
| Contact inbox | D1 `website_contact_owners`, `website_contact_messages`, `website_contact_retention` | Owner-key hash, site name, visitor name/email/message, IP hash, read state, timestamps, retention preference. | Default 90 days; supported choices 30/90/180/365 days. Inbox reads and scheduled cleanup delete expired messages. Project deletion removes inbox records. |
| Abuse counters | D1 `website_contact_rate_limits`, `website_generation_limits`, `acu_user_generation_limits`, runtime-created `acu_media_usage`, store order rate-limit table | Hashed IP/account identifiers, time window/day, request counters, media type. | Windowed counters exist; no comprehensive documented expiry/cleanup policy was verified for all counter tables. |
| Published website assets | R2 binding `SITE_ASSETS`; D1 `website_site_releases`, `website_site_settings`, `website_site_domains`, related hosting tables | Release files and manifests, project/release identifiers, hostname/TLS/publication state. | Archived release cleanup runs daily and retains archived releases for 30 days. Project deletion suspends delivery and removes release objects before D1 metadata. |
| Blog/CMS | D1 `website_blog_categories`, `website_blog_posts` | Tenant-owned categories/posts, markdown content, author, cover image URL, tags, status and SEO fields. | Cascades from cloud-project deletion; no independent post/category retention or account export/deletion workflow identified. |
| Store/catalog/orders | D1 `website_store_categories`, `website_store_products`, `website_store_settings`, `website_store_orders`, `website_store_order_items`, webhook-event table | Product/catalog data, customer name/email/phone, shipping address JSON, order and item snapshots, payment/order states, webhook metadata. | Project deletion cascades project-owned records; no specific customer/order retention schedule or customer-level erasure/export workflow verified. Financial/legal retention requirements are not specified in this code inventory. |
| Billing and credits | D1 `user_subscriptions`, `billing_orders`, `billing_webhook_events`, `credit_ledger`, `subscription_plans` | User ID, plan/status/provider references, order/payment IDs and amounts, event hashes/status, credit movements. | No billing/account retention or erasure schedule identified in reviewed migration. Do not delete financial/audit records without an approved legal and operational policy. |
| Generated media | `functions/api/media.js` provider calls and response payload | Generated image/video/audio data is returned in the API response; this route does not itself write the generated payload to D1/R2. | No server-side media-output retention was found in this route. If the user saves media into project JSON/assets, that content follows project storage/export/deletion paths. |
| Local editor data / private backups | Browser-side Website Studio state and user-downloaded private JSON backup | Editable project content; private JSON recovery file may contain the Owner Key. | Private backup is user-held; no server-side second copy is claimed. Browser storage lifecycle and device backup behavior are outside this D1/R2 inventory. |

## 2. Lifecycle controls verified

- Cloud project versions are capped at 20 in the cloud-project handler; restore creates a new latest version rather than rewinding the counter.
- Contact inbox supports per-project retention of 30, 90, 180, or 365 days, defaults to 90 days, and deletes expired messages during inbox access and scheduled cleanup.
- Scheduled published-site cleanup removes eligible archived releases after 30 days and uses a cleanup lock to coordinate with rollback.
- Project deletion checks shared-hosting cleanup prerequisites, suspends public delivery, removes release objects, and then deletes project/version/inbox records. If cleanup cannot safely finish, it returns an error and keeps the project for retry.
- Private JSON recovery backups are user-downloaded and may contain Owner Key material; they must not be treated as public exports or as a server-held backup.
- The project Trash/restore specification explicitly says current cloud deletion is permanent and the proposed 30-day Trash policy is only a design proposal requiring owner approval. It is not implemented by this review.

## 3. Gaps and policy decisions still required

1. Define and implement a complete account offboarding workflow covering Supabase Auth, `acu_user_profiles`, account-linked projects, project versions, contact inboxes, media/assets, and connected services. Define exceptions for billing/audit records before deleting anything.
2. Decide retention and export rules for blog content, store customer/order records, billing/webhook records, profile data, and all rate-limit counters.
3. Add a user-visible data inventory/export manifest that distinguishes editable project data, public website assets, visitor messages, customer/order records, billing records, and private Owner Key backup material.
4. Review media quota IP handling: the current media route falls back to caller-provided `X-Forwarded-For` when `CF-Connecting-IP` is absent. Do not treat that fallback as a trustworthy abuse identity; prefer a trusted edge value or a stable safe fallback.
5. The media quota table is created at request time in the handler rather than through a versioned migration. Consider moving it to a tracked migration and define counter expiry/cleanup.
6. Add automated retention tests for every data class that has a deletion schedule, and verify project deletion does not orphan R2 assets or remove records outside the intended tenant.
7. Document which provider-side data (Supabase, Cloudflare AI, other model APIs) is stored or retained by those providers; this repository alone cannot establish their contractual retention behavior.

## 4. Status

**Step 217 inventory is documented; acceptance is partial / policy gaps remain.** This is a source-and-schema inventory, not a production data audit, provider retention certification, or account-deletion drill. No user content or personal records were read. No Production or Preview database was changed.