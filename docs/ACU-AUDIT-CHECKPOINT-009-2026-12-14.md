# ACU Audit Checkpoint 009 — 2026-12-14
**Audit branch:** `acu-master-audit-2026-12-14`  
**Scope:** Production-main Website Studio and dashboard code review, with direct comparison to the active feature branch. No source changes or live writes.

## 1. Production-main Website Studio is an older implementation
- Production main SHA `c32960650dac9eae2e090fe61e84fbf76b81aa57` contains `src/WebsiteStudio.jsx` at 2,156 lines / 119,021 bytes.
- Active PR #13 head `95fc48f...` contains `src/WebsiteStudio.jsx` at 5,902 lines / 400,275 bytes.
- The active feature branch has substantial additional implementation and test coverage (media library, reusable components, import/export safety, improved editor controls, session credential flow, Store/Blog/admin surfaces, quota/access guards, diagnostics, etc.). These are not present in Production main until merged/deployed.
- Production main UI includes starter templates for Blog and Store but its Functions tree does not contain `website-blog.js`, `website-store.js`, or webhook/ledger endpoints. Do not describe Blog CMS or Store Manager as live Production capabilities on the current main deployment.

## 2. Production-main editor capabilities and credential exposure
- Production main includes AI website generation, full code generation, template/page/section editing, HTML/ZIP export, local saved projects/history, Cloud Project save/load, Owner Inbox activation/read, Pages publish and custom-domain request paths.
- Main `src/WebsiteStudio.jsx` persists the entire `website` object to `acu-website-current-project` and local saved-project/history records. The object includes `ownerKey`; the code passes it directly to Cloud Project, Inbox, publish and custom-domain APIs.
- Main editor has no session-vault re-entry flow. The active feature branch has introduced a session-only verification path for the Cloud Project shortcut, but the overall migration is still incomplete.
- Production main preview iframe has `sandbox="allow-scripts allow-forms"` and injects user-provided custom HTML and custom JS into the preview document. It does not grant same-origin access, but scripts/forms execute in the sandbox. The active feature branch's safer preview path disables custom JS in its editor Preview. This difference needs explicit product/security acceptance; do not silently assume the feature-branch behavior is already in Production.

## 3. Production-main public contact endpoint
- Main `functions/api/contact-submit.js` validates fields, checks `website_contact_owners`, rate-limits 5 submissions per project/IP per hour, then stores contact messages.
- It does not check the request's Origin against the currently published website/domain. A third-party site that knows a project ID may submit spam through browser form POSTs, subject to the rate limit. No request was sent.
- Active PR #13 adds a published-origin allowlist and an atomic hourly rate limiter, but this is not deployed to Production yet.
- Production contact tables exist in `acu-main-db`; therefore this older contact endpoint may operate for already-activated inboxes even though cloud-project migrations are missing. Do not conflate it with the newer active-branch contact-submit implementation, which additionally queries the cloud-project table.

## 4. Production-main runtime dependencies
- `cloud-project.js` main handler expects Website Cloud Project and version tables that are absent from Production D1. Cloud save/load/restore cannot be considered functional against the current Production DB schema.
- Main `media.js` writes `acu_media_usage` and invokes Workers AI/Gemini; the `AI` binding exists and the Production `GEMINI_API_KEY` secret name is present, but the secret value/provider response and free-tier availability were not tested.
- Main `publish-website.js` requires `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and D1; these variables are not listed in the current Pages Production environment read-back. Publishing readiness is therefore not established.
- Main `custom-domain.js` similarly requires Cloudflare API token/account ID. These are not listed in the current Pages Production environment read-back.
- Production Pages branch has only migrations 0001–0002 in source, and the live Production D1 lacks the cloud project tables from migration 0002. No migration was applied in this audit.

## 5. Confirmed product status boundary
- Production main is not the same product build as the unmerged Website Studio development branch. Current Preview screenshots/builds from PR #13 do not establish that those changes are live.
- Game Studio and App Studio remain concept/blueprint surfaces; WorkspacePages explicitly states the full Game builder and APK/AAB workflow are in development.
- AI Assistant is not an operational multi-model chat agent; provider selection cards and the dashboard's "AI core online" label do not prove actual connected multi-provider execution.
- AI generation backend implements Gemini adapter only; other named providers are not implemented in the active generate API.
- Paid subscription checkout is explicitly not configured. No live paid checkout should be attempted.

## 6. Status and next review
- Production-main file inventory/source comparison: partially reviewed in detail; not every line of all 49 main files has been semantically audited.
- Active feature branch code: still under line-by-line audit.
- Preview/Production D1 isolation: release-blocking and not verified; no write test.
- Full project audit and original roadmap acceptance: NOT COMPLETE.
