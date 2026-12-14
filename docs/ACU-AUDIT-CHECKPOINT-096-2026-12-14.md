# ACU Audit Checkpoint 096 — 2026-12-14

## WS-MICRO-010 — account, export and security assertion mapping continued (IN PROGRESS)

### Source snapshot
- Active implementation branch: `website-studio-step1-editor-accessibility`
- Source HEAD: `00e1fbe0031d865414809fef484b769375b9d915`
- Audit branch before this checkpoint: `ed59a8a00d799e5c094f90dd3352862fa831ca56`
- Evidence matrix update commit: `e4b51b6d1575cd6dbde4f85df4a41daa2e652203`
- Evidence matrix blob SHA: `cec0d00d328931b6a2e0031e1fd96c9a77603721`

### Exact source and assertion mapping added
- Account/cloud lifecycle: nested account routes `functions/api/account/me.js`, `projects.js`, `claim-project.js`; `functions/api/cloud-project.js`; focused tests `account-api.test.js`, `cloud-project.test.js`, `cloud-project-session-load.test.js`.
- Owner Key: persistence, session, controller and vault tests inspected; assertions cover projection without key persistence, explicit server verification before cache, project-key isolation, malformed/rejected credential handling and session clearing.
- Export/SEO: `zip-download.js`, `structured-data.js`; tests inspected for download anchor/object URL cleanup, JSON-LD stable IDs/escaping/canonical validation/bounds and page noindex robots directive.
- Security boundaries: platform auth token verification, public-origin/CORS verification, imported form submission disabling, and Preview D1 guard tests inspected.
- Exact paths, blob SHAs, named assertions and limitations recorded in the evidence matrix.

### Gaps retained
- Cross-device account sync, team roles/sharing, trash/retention UX, disaster recovery drills and full Owner Inbox end-to-end remain unaccepted.
- ZIP anchor/object URL tests do not prove desktop extraction/local-open or Android extraction.
- SEO unit tests do not prove full crawler/sitemap/canonical/social-preview acceptance; analytics/consent integration has no dedicated assertion found.
- Focused security tests do not replace full threat model, penetration-style review, dependency/supply-chain scanning, audit-log/incident-retention review or complete sandbox proof.
- No original task status changed; no task marked DONE.

### Safety
- Only audit documentation changed. No application source/tests, original task register, Production/main, D1 data, Cloudflare settings/bindings, secrets, DNS, customer data, paid resources or deployment settings changed.
- Audit-doc commit may automatically trigger Pages Preview; Preview D1 remains isolated and Access-protected. This is not active feature-branch runtime acceptance.
- Strict ₹0 maintained.

### Step pointer
- WS-MICRO-010: IN PROGRESS.
- Last completed: WS-MICRO-009.
- Authoritative next pointer: WS-MICRO-010.
