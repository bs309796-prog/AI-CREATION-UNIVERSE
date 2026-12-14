# ACU Audit Checkpoint 090 — 2026-12-14
## WS-MICRO-008 — Historical Website Studio task register reconciliation

### Canonical source
- Active development branch: `website-studio-step1-editor-accessibility`
- Branch head at inspection: `00e1fbe0031d865414809fef484b769375b9d915`
- File: `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md`
- Blob SHA: `4cde83b3fd89f862930a25fce3663b0c05720c06`

### Row and ID reconciliation
- Actual task table rows: 134.
- Baseline rows: 126.
- Append-only rows after baseline: 8.
- Unique IDs: 131.
- Exactly three ID collisions:
  - `WS-SEC-001`: original line 187 and appended line 2468.
  - `WS-SEC-002`: original line 188 and appended line 2482.
  - `WS-SEC-003`: original line 189 and appended line 2504.
- The appended SEC rows contain distinct requirements, not duplicate text. Do not delete or renumber either occurrence. A stable crosswalk is the next step.
- Five appended unique IDs: `WS-ACC-023` through `WS-ACC-027`.
- Total append-only rows reconcile: five new unique ACC tasks plus three SEC ID collisions = eight appended rows.

### Current status distribution (134 rows)
- IN PROGRESS: 19
- IMPLEMENTED — UNVERIFIED: 66
- IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING: 2
- PENDING: 33
- IMPLEMENTED — CI VALIDATED: 11
- BLOCKED: 2
- IMPLEMENTED — CI VERIFIED: 1
- DONE: 0

### Correction to WS-MICRO-006
- The earlier Step 006 audit incorrectly said `PREVIEW_DB_ISOLATED` was absent/not required because it inspected only the smaller audit branch.
- Active development branch `website-studio-step1-editor-accessibility` has `env.preview.vars.PREVIEW_DB_ISOLATED = "true"` in `wrangler.jsonc`.
- `functions/api/_contact.js` checks exact `env.PREVIEW_DB_ISOLATED === "true"` for hash/branch Preview hosts. `tests/preview-database-isolation.test.js` and `tests/preview-db-guard.test.js` assert the flag and isolated D1 configuration.
- Cloudflare Access application `*.ai-creation-universe.pages.dev` has an owner-email Allow policy and CI Service Auth policy.
- Cloudflare project-level Preview `env_vars` is empty, and no deployment from the active development branch was found in the current deployment list. The source config is verified; active-feature-branch runtime deployment proof remains pending. Checkpoint 088 and the master plan were corrected to reflect this distinction.

### Safety and scope
- The task register itself was read only; no row or ID was changed.
- No application source, Production/main, D1 data, Cloudflare binding, secret, DNS or paid resource changed during this step.
- Strict ₹0 maintained.

### Step status
- WS-MICRO-008: DONE.
- Last completed: WS-MICRO-008.
- Authoritative next step: WS-MICRO-009 — create a unique-ID crosswalk for every existing WS task without renumbering history.
