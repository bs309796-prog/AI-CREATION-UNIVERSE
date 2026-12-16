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
