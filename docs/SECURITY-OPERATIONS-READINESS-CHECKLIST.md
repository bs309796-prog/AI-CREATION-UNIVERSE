# Security Operations Readiness Checklist

Status: OPEN — owner confirmation and operational evidence required
Scope: AI-CREATION-UNIVERSE / Website Studio
Branch: ws-micro-010-retention-regression-tests
Budget: ₹0

This checklist is a planning record only. Blank or UNKNOWN fields are not verified controls. Do not place passwords, API tokens, recovery codes, private phone numbers, or other secrets in this repository.

## 1. Incident ownership

- Primary incident commander: UNKNOWN — requires repository owner confirmation.
- Backup incident commander: UNKNOWN — requires explicit confirmation.
- Decision authority for Production containment: repository owner approval required.
- Emergency communication channel: UNKNOWN — choose a private channel outside this public repository.
- Escalation contact and expected response window: UNKNOWN.

## 2. Cloudflare resource and operator inventory

Complete only from verified Cloudflare account evidence; do not infer resource IDs or access levels.

| Resource / area | Verified identifier / location | Responsible operator | Access level | Last verified |
|---|---|---|---|---|
| Pages project (ACU) | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |
| Workers / API services | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |
| D1 databases | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |
| R2 / object storage | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |
| DNS / zones | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |
| Account members / tokens | UNKNOWN | UNKNOWN | UNKNOWN | NOT VERIFIED |

Never record token values or secrets here. Record only a safe identifier or secret-manager reference where appropriate.

## 3. Backup and restore evidence

- Backup source and scope: UNKNOWN.
- Backup frequency and retention: UNKNOWN.
- Backup storage location and access owner: UNKNOWN.
- Most recent successful backup timestamp: UNKNOWN.
- Restore target / isolated test environment: UNKNOWN.
- Restore test date and operator: NOT TESTED.
- Restore result and integrity checks: NOT TESTED.
- Recovery time / recovery point objectives: NOT DEFINED.

A backup is not considered verified until a restore has been performed in an isolated, non-production environment and the restored data has passed integrity checks. Do not run a restore against Production without explicit approval.

## 4. Incident notification and closure

- User/customer notification requirements: UNKNOWN.
- Legal/privacy escalation requirements: UNKNOWN.
- Evidence retention and redaction procedure: documented in SECURITY-INCIDENT-RESPONSE-RUNBOOK.md; operational validation pending.
- Closure approver: UNKNOWN.

## 5. Acceptance gates for WS-MICRO-010

- [ ] Primary and backup incident owners explicitly confirmed.
- [ ] Private emergency channel confirmed (do not publish its address here).
- [ ] Cloudflare resource/operator inventory verified.
- [ ] Backup and restore process documented from actual account configuration.
- [ ] Isolated restore test completed and evidence recorded.
- [ ] Notification/escalation requirements reviewed.
- [ ] Repository owner acceptance recorded.

Until these gates have evidence, WS-MICRO-010 remains IN PROGRESS.


## 6. Read-only Cloudflare inventory check — 2026-12-16

Checked through the connected Cloudflare account using read-only API requests. No configuration, secrets, access, deployment, or database data was changed.

| ACU resource | Verified observation | Limit |
|---|---|---|
| Pages project | `ai-creation-universe`; production branch `main`; public Pages hostname `ai-creation-universe.pages.dev` | Account API inventory only; not a full security-settings review |
| Pages Preview | Latest deployment for this isolated branch commit `efed1471748faa99aa0a671936a1767e3e6083c5` completed its Cloudflare Preview deploy stage successfully | CI Preview smoke/browser/device acceptance remains unperformed |
| ACU production D1 binding | Pages production config names the binding `DB` and references database `acu-main-db` | No SQL or data access performed; backup/restore not tested |
| ACU Preview D1 binding | Pages Preview config names the binding `DB` and references database `acu-website-studio-preview-db`; Preview config sets `PREVIEW_DB_ISOLATED=true` | No SQL or data access performed; isolation behavior not runtime-tested in this inventory check |
| R2 | List-buckets request returned Cloudflare error 10042: “Please enable R2 through the Cloudflare Dashboard.” | R2 inventory is BLOCKED/NOT VERIFIED. Do not enable or subscribe to R2 without explicit approval; no paid upgrade attempted |
| DNS zones | Account-filtered zone list returned zero zones | This only covers zones visible to this account/API request; custom-domain and external DNS ownership not established |
| Account members/tokens | NOT INSPECTED | Requires separate least-privilege/access review; token values must never be copied into this repository |

Separation note: Cloudflare also returned a separate Pages project named `nexus-esports` and a separate D1 database named `nexus-esports-db`. These are explicitly outside ACU scope. No Nexus configuration or resource was modified or used for ACU.

This inventory is an initial read-only snapshot, not a complete Cloudflare operator inventory. Keep responsible operator, account-member permissions, emergency channel, backup/restore, and recovery objectives UNKNOWN/NOT TESTED until separately evidenced.


## 7. D1 recovery-point visibility check — 2026-12-16 (read-only)

Cloudflare D1 Time Travel current-bookmark GET requests succeeded for both ACU databases:
- Production `acu-main-db`: current bookmark returned successfully.
- Preview `acu-website-studio-preview-db`: current bookmark returned successfully.

This establishes that a current D1 bookmark is retrievable for each database at the time of inspection. It does NOT prove a complete backup export, retention duration, recovery-point objectives, restore correctness, application consistency, or tested disaster recovery. No restore, export, import, SQL query, write, or database mutation was performed. Full restore drill remains NOT TESTED and requires an isolated disposable target plus explicit authorization before any restore operation.


## 8. Latest isolated Preview deployment and automated smoke evidence — 2026-12-16

- Commit: `b34c380c0822821b2e6a5ad249018f65cddd50eb` on `ws-micro-010-retention-regression-tests`.
- Cloudflare Pages check run completed SUCCESS; deployment ID `24518d84-c7c8-4802-8c3d-93ae98b714ef`; deployment URL `https://24518d84.ai-creation-universe.pages.dev`; branch alias `https://ws-micro-010-retention-regre.ai-creation-universe.pages.dev`.
- GitHub Actions run #2647 completed SUCCESS: 693 tests passed, zero failures; dependency audit and asset build passed; Preview smoke passed and returned API health HTTP 200, confirming app shell, built bundle and isolated Preview D1 health.
- This closes the previous “Preview smoke skipped” evidence gap for this commit. It does not prove full interactive browser acceptance, restore correctness, or the operational checklist items in Sections 1–5. The user's Android confirmation is limited to homepage visibility.
- Production branch remains `main`; no merge or Production deployment was performed. No live D1 data, secrets, DNS, permissions, paid resources or Nexus resources were changed.

## 9. Read-only Cloudflare credential metadata and audit-log visibility — 2026-12-16

Read-only checks only; no token values, client secrets, API keys, or credentials were retrieved or changed.

- Cloudflare Access service-token inventory returned one record: enabled; no leak report is recorded; last-seen timestamp was 2026-12-16T09:38:10Z; expiry is 2126-11-10T03:27:49Z.
- This is an unusually long validity period. The account owner should confirm whether this service token is still required and, if so, choose an appropriate shorter lifetime through the Cloudflare dashboard. No disable, revoke, rotate, or expiry change was made.
- This endpoint inventories Cloudflare Access service tokens only. It does not establish the inventory or status of Cloudflare API tokens, Global API Keys, OAuth credentials, GitHub secrets, or external integrations. Those remain UNKNOWN / NOT VERIFIED.
- Account audit-log read access succeeded. The first page returned 100 records for the requested period beginning 2026-12-01. Records include broad account activity; this limited page was not treated as a complete audit review, and events were not attributed to ACU without resource-level proof.
- No conclusion of compromise or unauthorized access is made from this limited review.

Owner action still required: identify the purpose and owner of the long-lived Access service token and decide whether its lifetime should be shortened or the token retired. Never share its secret in chat or repository files.


## 10. Cloudflare API-token inventory access limitation — 2026-12-16

A read-only attempt was made to list Account API Tokens using GET `/accounts/{account_id}/tokens` and User API Tokens using GET `/user/tokens`.

- The User API Token endpoint returned HTTP 403 / error 9109 because the connected OAuth session does not carry the required API Tokens Read scope. No API token metadata or values were returned from that endpoint.
- The account-token metadata request was attempted in the same read-only check; the combined request failed because the User endpoint was unauthorized, so no complete account-token inventory is claimed from this attempt.
- No token value, secret, key, or credential was retrieved. No token was created, changed, rolled, or deleted.
- Cloudflare API Tokens, Global API Keys, OAuth credentials, GitHub repository/environment secrets, and external integrations remain UNKNOWN / NOT VERIFIED unless separately inspected through an authorized metadata-only path.

This is an access limitation, not evidence that tokens are absent or compromised. Do not broaden OAuth permissions or connect a new credential without explicit owner approval. If the owner wants this inventory completed, use Cloudflare's dashboard or a deliberately scoped read-only credential; never paste a secret into chat or the repository.


## 2026-12-16 — GitHub repository protection visibility follow-up

- Repository ruleset listing via the connected GitHub integration returned no visible rulesets.
- Reading `main` branch protection returned HTTP 403 because the integration lacks access to that endpoint. Branch protection is UNKNOWN / NOT VERIFIED; this is not evidence that protection is disabled.
- Repository Environments and GitHub Actions secret inventory could not be read through the connected integration. Environment-scoped settings and secret inventory remain NOT VERIFIED; no secret values were requested.
- No repository security settings, branch protections, rulesets, environments, secrets, or workflows were changed.


## 2026-12-16 — D1 restore-drill safety procedure (planning only; not executed)

Cloudflare D1 API schema was reviewed read-only. The documented Time Travel restore operation is a POST to `/accounts/{account_id}/d1/database/{database_id}/time_travel/restore`, with either a `bookmark` or a `timestamp`. This operation restores the selected database; it is not a harmless read. The export endpoint is a separate POST workflow, and D1 import is also a write operation.

### Mandatory safe drill sequence

1. Obtain explicit repository-owner approval for a restore against the isolated Preview database only. This checklist does not authorize the operation.
2. Reconfirm the target by both database name and immutable database UUID from a fresh read-only account inventory. The only permitted target for this drill is `acu-website-studio-preview-db`; reject any mismatch. Never target `acu-main-db` or any Nexus resource.
3. Confirm the Pages Preview binding still points to the same isolated Preview database and `PREVIEW_DB_ISOLATED=true`. If either fact cannot be verified at execution time, stop.
4. Record the selected bookmark/timestamp, current bookmark, target UUID, operator, approver, start time and rollback/abort criteria in a private operational record. Do not put secrets or customer data in Git.
5. Use a pre-agreed disposable/synthetic test dataset or an explicitly approved Preview snapshot. Do not use customer data as test fixtures.
6. Perform the restore only after a second-person/owner target confirmation. Poll for completion and stop on any unexpected target or API response.
7. Verify schema/table inventory, row counts and agreed synthetic sentinel records using read-only queries. Compare against the recorded expected values. Confirm the Preview application can read/write only the expected synthetic records after approval.
8. Record duration, integrity results, errors and residual limitations. Do not claim Production recovery capability from a Preview-only drill.
9. Do not delete the isolated target or its evidence until the owner confirms retention and cleanup.

### Recovery objectives — owner decision required

- RPO (maximum acceptable data loss): NOT SET. Owner must select a target based on the actual business/data criticality and verified backup frequency.
- RTO (maximum acceptable restoration time): NOT SET. Owner must select a target after measuring a successful isolated restore; do not promise a time before a drill.
- Backup/export cadence, retention window, storage location, encryption/access owner and restore operator: NOT VERIFIED.

**Current status:** bookmark retrieval was previously verified for Production and Preview, but no SQL export, import, Time Travel restore, isolated integrity check or recovery-time measurement has been performed. Restore drill remains NOT TESTED and the WS-MICRO-010 gate remains OPEN. No API write, database mutation, resource creation, paid service or Production action occurred during this documentation pass.


## 2026-12-16 — Refreshed Cloudflare Access and operator inventory (read-only)

- Fresh GET of account Access service-token list returned exactly one token: `AI-CREATION-UNIVERSE-PREVIEW`, created/updated `2026-12-04T03:27:49Z`, expiry `2126-11-10T03:27:49Z`. Its detail endpoint confirms the same metadata. This is an unusually long lifetime (nearly 100 years); token owner must confirm it is still required for Preview and choose a shorter rotation/expiry policy. No token was refreshed, rotated, modified, or deleted.
- The token detail response did not return a client secret. No credential material was retrieved or exposed. Prior observation of last-seen time (2026-12-16T09:38:10Z) is retained as historical evidence only; the current detail endpoint did not provide a refreshed last-seen value.
- Fresh GET of account members returned exactly one accepted member, with role `Super Administrator - All Privileges`. No backup human operator is present in the visible account membership list. Owner must nominate a backup operator and grant only the minimum required role through Cloudflare's UI; do not add anyone without approval.
- These reads confirm the earlier findings; no account, Access, MFA, membership, token, secret, DNS, D1, Pages or Worker settings were changed. Strict ₹0.
- Cloudflare API token inventory remains UNKNOWN because the connected OAuth integration lacks API Tokens Read scope; do not broaden permissions without owner approval.
