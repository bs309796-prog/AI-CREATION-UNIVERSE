# Step 223 — Operational Runbooks Review

**Date:** 2027-01-02  
**Scope:** Read-only review of the Website Studio Feature Branch `ws-micro-140-account-session-recovery`. No live services were operated, no secrets were accessed, and no Production or Preview resource was changed.

## Evidence reviewed

- `.github/workflows/website-studio-validation.yml`
- `.github/workflows/website-studio-build.yml`
- `scripts/preview-smoke.mjs`
- `scripts/preview-access-policy.mjs`
- `scripts/provision-preview-access.mjs`
- `scripts/provision-preview-d1.mjs`
- `scripts/provision-preview-shared-hosting.mjs`
- `scripts/scan-public-artifacts.mjs`
- `docs/STEP-145-BACKUP-RETENTION-RESTORE-ACCEPTANCE.md`
- `docs/STEP-220-INCIDENT-HANDLING-RESPONSE-READINESS-REVIEW.md`
- `docs/STEP-222-DATABASE-MIGRATION-BACKUP-RESTORE-REVIEW.md`
- Repository `README.md`

## Operational procedures evidenced

1. **Feature-branch validation:** the validation workflow checks out source, installs Node 22 dependencies, runs regression tests, builds assets, scans public artifacts for credential patterns, and runs browser checks.
2. **Preview smoke:** the smoke script validates that the configured URL is HTTPS and belongs to the ACU Pages host, applies request timeouts, retries transient readiness failures, checks the app shell and JavaScript bundle, and checks the Preview health endpoint for isolated D1 readiness.
3. **Preview Access setup:** a separately dispatched workflow operation provisions Access policy only when required GitHub secrets are present. The policy helpers validate owner email and service-token identifiers and check for bypass or unapproved service-token policies.
4. **Preview D1 setup:** the separate provisioning script and workflow are gated to the designated branch and credentials. Step 191 documents identity guards that keep Preview D1 distinct from Production.
5. **Budget boundary:** Shared Hosting Preview R2/Worker provisioning is explicitly disabled in the workflow under the zero-budget constraint.
6. **Project recovery:** application-level project version history and private JSON recovery backup are documented in Step 145; Step 222 records that this is not a whole-D1 backup/restore procedure.

## Runbook gaps

- The root README contains only a short deployment note; no operator handbook or complete step-by-step runbooks were found in the reviewed repository tree.
- No verified operator procedure covers routine deployment approval, release verification, rollback criteria, or recovery from a failed Production deployment.
- No verified runbook covers Cloudflare Pages/Workers/D1/R2 service outage diagnosis, provider escalation, or safe restoration sequencing.
- No verified procedure covers Supabase Auth outage, compromised user session, account recovery escalation, or identity/data consistency checks.
- No documented D1 migration operator checklist specifies preflight, backup confirmation, approval, maintenance window, execution, post-migration validation, abort criteria, and forward-fix/rollback handling.
- No whole-database D1 backup/restore runbook or measured RPO/RTO is evidenced (see Step 222).
- No central incident triage, severity, escalation, customer communication, evidence preservation, or post-incident review procedure is evidenced (see Step 220).
- No support runbook defines safe customer identity verification, privacy boundaries, ticket severity, escalation ownership, or prohibited requests for passwords, Owner Keys, and tokens.
- No documented routine access review, secret rotation calendar, dependency alert triage, or security exception process was verified.
- CI workflow checks are automated validation, not an on-call alerting or production operations process. The Preview smoke script's no-token Access skip is explicitly a skipped runtime check, not a successful application health verification.

## Recommended minimum runbook set

1. Release/deployment and rollback.
2. D1 migration preflight, execution approval, validation, and forward-fix.
3. D1 backup/restore and cross-service recovery (D1, R2, Pages/Workers, Supabase).
4. Incident/security response, credential revocation and customer notification.
5. Availability monitoring, alert triage and provider escalation.
6. Customer support, account recovery and privacy-safe diagnostics.
7. Access/secret management, routine review and rotation.
8. Dependency/security advisory triage and emergency patch release.

Each runbook should name an accountable owner and backup, list prerequisites and required permissions, include exact safe commands and expected outputs, define stop/abort conditions, state rollback/recovery limitations, include verification and escalation contacts, and record the last successful drill date. Examples must use synthetic data and must not contain real credentials or customer records.

## Acceptance

**PARTIAL — operational scripts and CI checks exist for selected Preview and build tasks, but a coherent operator runbook set for Production release, rollback, incident response, database recovery, support and provider escalation is not evidenced.**

No commands were run against Cloudflare or Supabase. No Production/Preview deploy, D1 migration, database mutation, R2/DNS change, credential access or rotation, paid resource, main-branch change, or unrelated project change was performed. PR #32 remains open, draft and unmerged.

**Next sequential task:** WS-MICRO-224 — support workflow review.
