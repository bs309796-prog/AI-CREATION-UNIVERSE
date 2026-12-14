# Website Studio — Task ID Crosswalk
Date: 14 December 2026
Purpose: unique audit reference for every task row without changing or renumbering any original Task ID.

## Source of truth
- Repository: `bs309796-prog/AI-CREATION-UNIVERSE`
- Branch: `website-studio-step1-editor-accessibility`
- Branch head at extraction: `00e1fbe0031d865414809fef484b769375b9d915`
- Source file: `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md`
- Source blob SHA: `4cde83b3fd89f862930a25fce3663b0c05720c06`
- Parsed actual task table rows: 134
- Unique original Task IDs: 131

## Rules
1. `WS-XREF-NNN` is an audit-only row reference, not a replacement Task ID.
2. The Original Task ID column preserves the exact historical ID.
3. Where an Original Task ID appears more than once, each row receives a separate XREF reference and its own source-line locator.
4. Do not update the source register's IDs based on this crosswalk. Any future correction requires explicit traceability and append-only handling.
5. This is a point-in-time crosswalk tied to the source blob SHA above; regenerate only when the source register changes.

## Duplicate-ID groups
| Original Task ID | Crosswalk references | Source lines | Meaning |
|---|---|---|---|
| WS-SEC-001 | WS-XREF-102, WS-XREF-132 | 187, 2468 | Original server-side authz/tenant isolation; appended Owner Key localStorage protection |
| WS-SEC-002 | WS-XREF-103, WS-XREF-133 | 188, 2482 | Original secret management; appended public Store/COD origin protection |
| WS-SEC-003 | WS-XREF-104, WS-XREF-134 | 189, 2504 | Original sandbox boundaries; appended Preview D1 isolation guard |

## Complete row crosswalk
| Crosswalk Ref | Original Task ID | Source line | Requirement | Status |
|---|---|---:|---|---|
| WS-XREF-001 | WS-001 | 49 | Reconcile all original product requirements and preserve scope | IN PROGRESS |
| WS-XREF-002 | WS-002 | 50 | Define non-technical creator end-to-end journey | IMPLEMENTED — UNVERIFIED |
| WS-XREF-003 | WS-003 | 51 | Define complete Website Studio information architecture/navigation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-004 | WS-004 | 52 | Premium consistent design system, tokens, typography, spacing, themes | IMPLEMENTED — UNVERIFIED |
| WS-XREF-005 | WS-005 | 53 | Responsive desktop/tablet/mobile shell and editor layout | IMPLEMENTED — UNVERIFIED |
| WS-XREF-006 | WS-006 | 54 | Loading, empty, success, warning, error and recovery states | IN PROGRESS |
| WS-XREF-007 | WS-007 | 55 | Clear onboarding, contextual help, tooltips and safe confirmations | IN PROGRESS |
| WS-XREF-008 | WS-008 | 56 | Performance budgets, telemetry policy and user-safe diagnostics | IN PROGRESS |
| WS-XREF-009 | WS-ED-001 | 61 | Stable active Builder architecture; avoid disconnected schema mixing | IMPLEMENTED — UNVERIFIED |
| WS-XREF-010 | WS-ED-002 | 62 | Multi-page create/rename/duplicate/delete and ordering | IMPLEMENTED — UNVERIFIED |
| WS-XREF-011 | WS-ED-003 | 63 | Page slug, navigation and route integrity | IMPLEMENTED — UNVERIFIED |
| WS-XREF-012 | WS-ED-004 | 64 | Section add/edit/duplicate/delete/reorder | IMPLEMENTED — UNVERIFIED |
| WS-XREF-013 | WS-ED-005 | 65 | Broad section/component library and configuration | IMPLEMENTED — UNVERIFIED |
| WS-XREF-014 | WS-ED-006 | 66 | Drag/drop with stable identity and no accidental data loss | IMPLEMENTED — UNVERIFIED |
| WS-XREF-015 | WS-ED-007 | 67 | Keyboard alternatives, focus management and visible focus | IN PROGRESS |
| WS-XREF-016 | WS-ED-008 | 68 | Touch alternatives and mobile-sized controls | IN PROGRESS |
| WS-XREF-017 | WS-ED-009 | 69 | Undo/redo with correct history boundaries | IN PROGRESS |
| WS-XREF-018 | WS-ED-010 | 70 | Global header/footer, brand and navigation controls | IMPLEMENTED — UNVERIFIED |
| WS-XREF-019 | WS-ED-011 | 71 | Theme colors, typography, spacing, backgrounds and layout | IMPLEMENTED — UNVERIFIED |
| WS-XREF-020 | WS-ED-012 | 72 | Buttons, links, interactions and section-specific content controls | IMPLEMENTED — UNVERIFIED |
| WS-XREF-021 | WS-ED-013 | 73 | Advanced HTML/CSS/JS/React code editing | IMPLEMENTED — UNVERIFIED |
| WS-XREF-022 | WS-ED-014 | 74 | Existing website import with explicit supported-format limits | IN PROGRESS |
| WS-XREF-023 | WS-ED-015 | 75 | Full multi-file ZIP/folder website import with assets and safe mapping | IN PROGRESS |
| WS-XREF-024 | WS-ED-016 | 76 | Reusable components, symbols, global styles and design tokens | IN PROGRESS |
| WS-XREF-025 | WS-ED-017 | 77 | Multi-selection, alignment, layers/tree and precision editing | IN PROGRESS |
| WS-XREF-026 | WS-ED-018 | 78 | Editor autosave/recovery and unsaved-change protection | IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING |
| WS-XREF-027 | WS-PERF-003 | 84 | Defer platform authentication/account code from the initial app entry | IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING |
| WS-XREF-028 | WS-MED-001 | 89 | Image upload, URL, compression and preview | IMPLEMENTED — UNVERIFIED |
| WS-XREF-029 | WS-MED-002 | 90 | Image alt text, optimization and responsive variants | IMPLEMENTED — UNVERIFIED |
| WS-XREF-030 | WS-MED-003 | 91 | Icon upload/URL and rendering | IMPLEMENTED — UNVERIFIED |
| WS-XREF-031 | WS-MED-004 | 92 | Custom font upload/embed with safe file limits | IMPLEMENTED — UNVERIFIED |
| WS-XREF-032 | WS-MED-005 | 93 | Central media library, folders, search, reuse and deletion | IN PROGRESS |
| WS-XREF-033 | WS-MED-006 | 94 | Video/audio media handling, embed validation and previews | IN PROGRESS |
| WS-XREF-034 | WS-MED-007 | 95 | Blog articles, drafts, publish/schedule and editing | IMPLEMENTED — UNVERIFIED |
| WS-XREF-035 | WS-MED-008 | 96 | Blog categories, tags, slugs, search, pagination and details | IMPLEMENTED — UNVERIFIED |
| WS-XREF-036 | WS-MED-009 | 97 | Blog safe Markdown, images and SEO metadata | IMPLEMENTED — UNVERIFIED |
| WS-XREF-037 | WS-MED-010 | 98 | Blog archive/category/detail templates and navigation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-038 | WS-MED-011 | 99 | Content revisions, preview, scheduling and rollback | IMPLEMENTED — UNVERIFIED |
| WS-XREF-039 | WS-MED-012 | 100 | Media licensing/ownership, orphan cleanup and storage quotas | IN PROGRESS |
| WS-XREF-040 | WS-STORE-001 | 105 | Product/category create, edit, delete and images | IMPLEMENTED — UNVERIFIED |
| WS-XREF-041 | WS-STORE-002 | 106 | Storefront product listing, search and filtering | IMPLEMENTED — UNVERIFIED |
| WS-XREF-042 | WS-STORE-003 | 107 | Cart state, quantity and totals | IMPLEMENTED — UNVERIFIED |
| WS-XREF-043 | WS-STORE-004 | 108 | Checkout validation and order creation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-044 | WS-STORE-005 | 109 | Order management and immutable order-item snapshots | IMPLEMENTED — UNVERIFIED |
| WS-XREF-045 | WS-STORE-006 | 110 | COD and payment state lifecycle | IMPLEMENTED — UNVERIFIED |
| WS-XREF-046 | WS-STORE-007 | 111 | Payment gateway, verified webhooks and idempotency | PENDING |
| WS-XREF-047 | WS-STORE-008 | 112 | Refunds, cancellations, disputes and reconciliation | PENDING |
| WS-XREF-048 | WS-STORE-009 | 113 | Shipping, delivery status and carrier integration | PENDING |
| WS-XREF-049 | WS-STORE-010 | 114 | Tax rules, invoices/receipts and jurisdictional compliance | PENDING |
| WS-XREF-050 | WS-STORE-011 | 115 | Inventory, stock reservation and low-stock alerts | PENDING |
| WS-XREF-051 | WS-STORE-012 | 116 | Storefront policies, notifications and order emails | PENDING |
| WS-XREF-052 | WS-ACC-001 | 121 | Local save/load and recovery | IMPLEMENTED — UNVERIFIED |
| WS-XREF-053 | WS-ACC-002 | 122 | Private JSON import/export with validation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-054 | WS-ACC-003 | 123 | Cloud save/load with Owner Key authorization | IMPLEMENTED — UNVERIFIED |
| WS-XREF-055 | WS-ACC-004 | 124 | Rename, duplicate, delete and version restore | IMPLEMENTED — UNVERIFIED |
| WS-XREF-056 | WS-ACC-005 | 125 | Cloud project directory and project identity continuity | IMPLEMENTED — UNVERIFIED |
| WS-XREF-057 | WS-ACC-006 | 126 | Account registration/login/session recovery | IMPLEMENTED — UNVERIFIED |
| WS-XREF-058 | WS-ACC-007 | 127 | Cross-device account-wide project sync | PENDING |
| WS-XREF-059 | WS-ACC-008 | 128 | Roles, permissions, team collaboration and sharing | PENDING |
| WS-XREF-060 | WS-ACC-009 | 129 | Project trash, restore, export/delete and retention | PENDING |
| WS-XREF-061 | WS-ACC-010 | 130 | Project backups, version limits and disaster recovery | IMPLEMENTED — UNVERIFIED |
| WS-XREF-062 | WS-ACC-011 | 131 | Cloud duplication isolation: fresh project identity/Owner Key, clear deployment/domain associations, and preserve active editor on failed save | IMPLEMENTED — UNVERIFIED |
| WS-XREF-063 | WS-ACC-012 | 132 | Server-side cloud duplicate isolation: independently authorize and persist a duplicated project under its own Website ID, Owner Key hash, inbox owner and version lineage without changing the original | IMPLEMENTED — CI VALIDATED |
| WS-XREF-064 | WS-ACC-013 | 133 | Cloud save transaction failure recovery: project row, inbox-owner record and version snapshot remain consistent when any D1 batch statement fails | IMPLEMENTED — CI VALIDATED |
| WS-XREF-065 | WS-ACC-019 | 134 | Cloud restore transaction failure recovery: project row, inbox-owner record and version snapshot remain consistent when a D1 batch statement fails | IMPLEMENTED — CI VALIDATED |
| WS-XREF-066 | WS-ACC-020 | 135 | Cloud project deletion guard: refuse deletion while an active Cloudflare for SaaS custom hostname is attached, before suspending/removing shared-hosting assets | IMPLEMENTED — CI VALIDATED |
| WS-XREF-067 | WS-ACC-021 | 136 | Cloud project deletion fail-closed behavior when shared custom-domain schema is unavailable while the feature is enabled | IMPLEMENTED — CI VALIDATED |
| WS-XREF-068 | WS-ACC-022 | 137 | Cloud project deletion recovery when R2 assets are removed but the following D1 metadata batch fails; preserve suspended project and allow safe retry | IMPLEMENTED — CI VALIDATED |
| WS-XREF-069 | WS-AI-001 | 142 | Prompt to structured multi-page website generation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-070 | WS-AI-002 | 143 | Full HTML/CSS/JS/React source generation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-071 | WS-AI-003 | 144 | AI revision of existing project preserving identity/settings | IMPLEMENTED — UNVERIFIED |
| WS-XREF-072 | WS-AI-004 | 145 | Generation progress, cancellation and useful errors | IMPLEMENTED — UNVERIFIED |
| WS-XREF-073 | WS-AI-005 | 146 | Schema normalization, request bounds and safe output validation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-074 | WS-AI-006 | 147 | Quotas, rate limits and idempotent credit/refund behavior | IMPLEMENTED — UNVERIFIED |
| WS-XREF-075 | WS-AI-007 | 148 | Provider-neutral interface and provider health handling | IMPLEMENTED — UNVERIFIED |
| WS-XREF-076 | WS-AI-008 | 149 | Additional AI providers and reliable fallback | PENDING |
| WS-XREF-077 | WS-AI-009 | 150 | AI edit selected section/page from natural language | PENDING |
| WS-XREF-078 | WS-AI-010 | 151 | AI quality review, accessibility suggestions and repair | PENDING |
| WS-XREF-079 | WS-AI-011 | 152 | Prompt history, reusable prompts and generation versions | PENDING |
| WS-XREF-080 | WS-AI-012 | 153 | Model/provider cost controls and abuse protection | IMPLEMENTED — UNVERIFIED |
| WS-XREF-081 | WS-PUB-001 | 158 | Publish/update workflow with clear state and validation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-082 | WS-PUB-002 | 159 | Pages publishing integration and safe rollback | IMPLEMENTED — UNVERIFIED |
| WS-XREF-083 | WS-PUB-003 | 160 | Shared-hosting Worker and isolated D1/R2 architecture | BLOCKED |
| WS-XREF-084 | WS-PUB-004 | 161 | Immutable releases, release history and rollback | IMPLEMENTED — UNVERIFIED |
| WS-XREF-085 | WS-PUB-005 | 162 | Custom domain ownership and verification | IMPLEMENTED — UNVERIFIED |
| WS-XREF-086 | WS-PUB-006 | 163 | SSL issuance, renewal, failure and domain removal | PENDING |
| WS-XREF-087 | WS-PUB-007 | 164 | Hosting quotas, tenant isolation and abuse prevention | IMPLEMENTED — UNVERIFIED |
| WS-XREF-088 | WS-PUB-008 | 165 | Hosting health, logs, uptime and customer-facing diagnostics | PENDING |
| WS-XREF-089 | WS-PUB-009 | 166 | Backup, restore, retention and customer deletion | IMPLEMENTED — UNVERIFIED |
| WS-XREF-090 | WS-EXP-001 | 171 | Multi-page static HTML/CSS/JS ZIP export | IMPLEMENTED — UNVERIFIED |
| WS-XREF-091 | WS-EXP-002 | 172 | ZIP integrity, relative paths and local open on desktop | IN PROGRESS |
| WS-XREF-092 | WS-EXP-003 | 173 | Android ZIP download, extraction and local open | IN PROGRESS |
| WS-XREF-093 | WS-EXP-004 | 174 | React starter export and documented setup | IMPLEMENTED — UNVERIFIED |
| WS-XREF-094 | WS-EXP-005 | 175 | Private project JSON round-trip fidelity | IMPLEMENTED — UNVERIFIED |
| WS-XREF-095 | WS-EXP-006 | 176 | Per-page/site SEO, canonical and social metadata | IMPLEMENTED — UNVERIFIED |
| WS-XREF-096 | WS-EXP-007 | 177 | Sitemap, robots, favicon and social preview assets | IMPLEMENTED — UNVERIFIED |
| WS-XREF-097 | WS-EXP-008 | 178 | Broken-link, missing-alt, metadata and quality checks | IMPLEMENTED — UNVERIFIED |
| WS-XREF-098 | WS-EXP-009 | 179 | Accessibility, contrast, responsive and performance audits | IMPLEMENTED — UNVERIFIED |
| WS-XREF-099 | WS-EXP-010 | 180 | External database/API integration configuration | IMPLEMENTED — UNVERIFIED |
| WS-XREF-100 | WS-EXP-011 | 181 | Contact forms, Owner Inbox, CSV and message lifecycle | IMPLEMENTED — UNVERIFIED |
| WS-XREF-101 | WS-EXP-012 | 182 | Analytics/consent/privacy-friendly tracking integrations | PENDING |
| WS-XREF-102 | WS-SEC-001 | 187 | Server-side authz and project/tenant isolation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-103 | WS-SEC-002 | 188 | Secret management; no private keys in browser/export | IMPLEMENTED — UNVERIFIED |
| WS-XREF-104 | WS-SEC-003 | 189 | HTML/JS/CSS/import/generated-code sandbox boundaries | IMPLEMENTED — UNVERIFIED |
| WS-XREF-105 | WS-SEC-004 | 190 | URL, image, upload, MIME and size validation | IMPLEMENTED — UNVERIFIED |
| WS-XREF-106 | WS-SEC-005 | 191 | CSRF, Origin, CORS, rate-limit and abuse controls | IMPLEMENTED — UNVERIFIED |
| WS-XREF-107 | WS-SEC-006 | 192 | Privacy notices, consent, retention and deletion | PENDING |
| WS-XREF-108 | WS-SEC-007 | 193 | Audit logs and security incident handling | PENDING |
| WS-XREF-109 | WS-SEC-008 | 194 | Dependency, vulnerability and supply-chain scanning | PENDING |
| WS-XREF-110 | WS-SEC-009 | 195 | Backups, restore drills, migrations and rollback safety | IMPLEMENTED — UNVERIFIED |
| WS-XREF-111 | WS-SEC-010 | 196 | Production readiness, runbooks, support and incident response | PENDING |
| WS-XREF-112 | WS-TST-001 | 201 | Reconcile historical 114/116 and earlier 4-pass/1-fail reports | IN PROGRESS |
| WS-XREF-113 | WS-TST-002 | 202 | Full automated regression and production build on final candidate | PENDING |
| WS-XREF-114 | WS-TST-003 | 203 | Browser acceptance: Chrome/Firefox/Edge/Safari where supported | PENDING |
| WS-XREF-115 | WS-TST-004 | 204 | Android real-device acceptance incl. ZIP extraction | PENDING |
| WS-XREF-116 | WS-TST-005 | 205 | Desktop/tablet/mobile visual and functional acceptance | PENDING |
| WS-XREF-117 | WS-TST-006 | 206 | Keyboard, screen-reader, focus and touch accessibility audit | PENDING |
| WS-XREF-118 | WS-TST-007 | 207 | Full AI generation/edit/retry/quota/provider-failure acceptance | PENDING |
| WS-XREF-119 | WS-TST-008 | 208 | Full account/cloud/version/tenant-isolation acceptance | PENDING |
| WS-XREF-120 | WS-TST-009 | 209 | Blog/store/contact/auth integration end-to-end acceptance | PENDING |
| WS-XREF-121 | WS-TST-010 | 210 | Publish/update/domain/SSL/rollback acceptance | PENDING |
| WS-XREF-122 | WS-TST-011 | 211 | SEO/crawler, link, sitemap and metadata acceptance | PENDING |
| WS-XREF-123 | WS-TST-012 | 212 | Security/privacy threat model and penetration-style checks | PENDING |
| WS-XREF-124 | WS-TST-013 | 213 | Performance, load, resilience and recovery acceptance | PENDING |
| WS-XREF-125 | WS-TST-014 | 214 | Fix all defects, retest, close evidence and final sign-off | PENDING |
| WS-XREF-126 | WS-TST-015 | 215 | Owner-approved Production release and live verification | BLOCKED |
| WS-XREF-127 | WS-ACC-023 | 2253 | Cloud project deletion must paginate R2 cleanup and delete every object across pages beyond the 1,000-object list limit | IMPLEMENTED — CI VALIDATED |
| WS-XREF-128 | WS-ACC-024 | 2264 | Cloud project deletion must fail closed when an R2 page is truncated but has no valid continuation cursor | IMPLEMENTED — CI VALIDATED |
| WS-XREF-129 | WS-ACC-025 | 2275 | Cloud project deletion must detect repeated R2 continuation cursors and stop instead of looping indefinitely | IMPLEMENTED — CI VALIDATED |
| WS-XREF-130 | WS-ACC-026 | 2276 | Cloud project deletion must reject malformed R2 listing pages and object keys outside the current tenant prefix | IMPLEMENTED — CI VALIDATED |
| WS-XREF-131 | WS-ACC-027 | 2277 | Cloud project deletion must remain safely retryable if an R2 batch partially deletes objects and then throws | IMPLEMENTED — CI VALIDATED |
| WS-XREF-132 | WS-SEC-001 | 2468 | Prevent private Website Owner Keys from being persistently stored in browser `localStorage`, while preserving cloud project recovery, Owner Inbox, save/load/publish flows and private backup recovery. | IN PROGRESS |
| WS-XREF-133 | WS-SEC-002 | 2482 | Ensure public Store reads and COD checkout cannot be invoked from an unregistered external origin for another project's data; verified published Pages/shared domains remain functional; owner-only Store actions still require Owner Key or valid platform account. | IN PROGRESS |
| WS-XREF-134 | WS-SEC-003 | 2504 | Prevent Website Studio Preview hostnames from using shared Production D1 through database-backed API reads, writes, quota endpoints or preflight checks; allow canonical Production Pages host; require explicit isolated Preview D1 opt-in. | IMPLEMENTED — CI VERIFIED |
