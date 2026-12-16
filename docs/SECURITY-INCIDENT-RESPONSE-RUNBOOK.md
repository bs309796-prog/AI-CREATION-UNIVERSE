# ACU Security Incident Response Runbook

Status: Initial operational procedure — owner/contact and platform-specific recovery details require confirmation.
Scope: AI Creation Universe (ACU) Website Studio and its supporting GitHub/Cloudflare resources.
Budget: ₹0. This document does not authorize paid services, production changes, credential rotation, data deletion, or deployments.

## 1. Trigger and severity

Treat an event as a suspected security incident when there is credible evidence of:
- exposed API keys, Worker secrets, Owner Keys, session credentials, or private repository data;
- unauthorized access to an account, project, inbox, database, deployment, or publishing workflow;
- unexpected data disclosure, modification, deletion, or abuse;
- a suspected vulnerability being actively exploited.

Record the time observed (with timezone), affected feature/resource, observed symptoms, and evidence source. Do not include secret values, personal data, or raw credentials in an issue, commit, screenshot, or chat transcript.

## 2. Immediate safe response

1. Stop the affected test or development activity. Do not continue reproducing an incident against live users or Production.
2. Preserve evidence: record timestamps, relevant request/CI identifiers, affected commit/branch, and redacted logs. Do not overwrite or delete evidence.
3. Notify the repository owner through the owner's already-established private contact channel. The repository must have a confirmed owner and a reachable private escalation channel before launch; this repository inspection did not establish either detail.
4. If a credential may be exposed, treat it as compromised. The authorized account owner should revoke/rotate it through the provider's official dashboard, then update only the relevant server-side secret store. Never paste the credential into source code or logs. Do not perform rotation without the owner's authorization.
5. If containment requires disabling a live feature, changing access, modifying DNS, touching D1, or deploying code, obtain explicit owner approval and use the provider's documented controls. This runbook itself grants no such permission.

## 3. Triage and containment record

Create a private incident record with:
- incident identifier and reporter;
- first observed and last observed timestamps;
- affected environment (local, isolated Preview, or Production);
- affected repository, branch, commit, API route, and provider resource identifiers (never secret values);
- suspected impact and evidence links;
- containment action, approver, operator, and timestamp;
- whether credentials, customer data, or availability may be affected.

Use least-privilege access. Do not broaden repository or Cloudflare permissions while investigating.

## 4. Recovery and verification

1. Identify the vulnerable change or access path and review the smallest relevant diff.
2. Prepare a fix on an isolated development branch.
3. Run relevant regression tests and build checks; record exact CI run URL, commit, job conclusions, and any skipped checks.
4. Test only in an authorized isolated Preview. Do not claim runtime recovery when Preview checks were skipped or blocked.
5. Obtain owner approval before merging, deploying, changing Production secrets/access/DNS, or modifying live data.
6. After approved recovery, verify the affected workflow, review logs for recurrence, and document residual risk.

## 5. Closure and lessons learned

Close only when impact is assessed, containment and recovery evidence are recorded, required credential actions are confirmed by the authorized owner, and follow-up tasks have owners. Record what happened, root cause (if known), affected versions/resources, user impact (if known), evidence retained, and preventive actions. Do not speculate where evidence is unavailable.

## 6. Open operational details requiring owner confirmation

- Named incident commander / backup: not established by this repository inspection.
- Private emergency contact channel and response expectations: not established.
- Cloudflare account/resource inventory and authorized operators: not established here.
- Backup/restore procedure and tested recovery point: not established by this repository inspection.
- Customer/user notification and legal escalation requirements: require owner review.

These are explicit launch-readiness gaps. Do not invent names, contact details, recovery guarantees, or notification obligations.


### D1 restore safety gate

A D1 bookmark lookup is read-only; a Time Travel restore, SQL import, or SQL query that mutates data is not. Before any recovery drill, follow the mandatory isolated-target procedure in `docs/SECURITY-OPERATIONS-READINESS-CHECKLIST.md`. Require explicit owner approval, verify the Preview database UUID and Preview binding immediately before the operation, and stop if target identity or isolation is uncertain. Never use the Production `acu-main-db` or Nexus databases for a drill. A Preview-only drill does not establish Production recovery capability. No restore is authorized by this runbook.
