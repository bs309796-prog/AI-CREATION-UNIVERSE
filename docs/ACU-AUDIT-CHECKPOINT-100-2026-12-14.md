# ACU Audit Checkpoint 100 — 2026-12-14

## WS-MICRO-010 — Retention implementation and security evidence review (IN PROGRESS)

### Source snapshot
- Feature branch: website-studio-step1-editor-accessibility
- Exact feature HEAD: 00e1fbe0031d865414809fef484b769375b9d915
- Historical exact-head CI reference: Run #2631 / ID 49321200520 SUCCESS. No fresh CI/test run is claimed.

### Newly verified findings
- Owner Inbox retention:
  - migrations/0007_website_contact_retention.sql — 2c22c5d1ad6c3c4cf50bce1cb41b503d0e6a9bdd
  - functions/api/contact-inbox/messages.js — 5e4c16e1e80dc1c2a68ec103c9f6cfdd75ab801b
  - Per-project setting supports 30/90/180/365 days; default 90 days; API applies expiry cleanup on setting update and inbox retrieval.
  - tests/contact-inbox.test.js has 12 named test cases; no dedicated retention/expiry test name was found.
- Cloud project version retention:
  - functions/api/cloud-project.js — bb2a5e27b8862c07d17724ee19f864ef4d84751b
  - tests/cloud-project.test.js — 9bb13f5ef9b3de732cd9536c0521a331e942ec21
  - MAX_VERSIONS=20 and newest-20 retention assertion verified.
- Shared release retention:
  - migrations/0009_shared_release_retention.sql — 898db1cc1ded1400c5dea1605bd61c272edf9988
  - migrations/0010_shared_release_archive_timestamps.sql — ea03405e7213f5e6bba5cf16b8d7720c1fcea341
  - Cleanup lock and 30-day archive timestamp metadata exist; scheduled cleanup execution and disaster-recovery drill remain unverified.
- Dependency/security scanning:
  - package.json — d30ed5da053f480b98167acf7337ba7668dd1e96
  - Build/validation workflows use npm install --no-audit --no-fund.
  - No Dependabot or CodeQL workflow/configuration was found in the inspected active branch tree. This is scoped repository evidence only.
- Audit log, incident handling and production runbook: no dedicated matching source/doc/test was identified in the inspected active branch tree. This remains an evidence gap, not proof no external process exists.
- Evidence Matrix commit: 88375e11b4bf48fbdc9ea38e84353a45280cd30a; blob: 032e8a647181a0d38b0c7caa8d24aa73147bdc8f.

### Boundaries and safety
- Retention implementation is present; coverage is incomplete. Do not mark privacy/retention task DONE from schema/API presence alone.
- No fresh tests, runtime/device acceptance, live D1/R2 mutation, deletion, domain change, production deployment or paid service action occurred.
- No original task status changed; no task marked DONE.
- Only audit documentation changed. Production/main, Production D1, secrets, DNS and Cloudflare settings untouched. Strict ₹0.

### Step pointer
- WS-MICRO-010: IN PROGRESS.
- Last completed: WS-MICRO-009.
- Authoritative next pointer: WS-MICRO-010.
