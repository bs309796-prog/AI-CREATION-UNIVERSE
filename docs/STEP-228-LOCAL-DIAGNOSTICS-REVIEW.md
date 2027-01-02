# Step 228 — Local Diagnostics Review

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Read-only review of local Website Studio diagnostics, Preview health endpoint, tests and prior operational evidence. No live health endpoint was called and no Production/Preview resource or user data was accessed or changed.

## Evidence reviewed

- `src/studio/performance-diagnostics.js`
- `src/WebsiteStudio.jsx` — diagnostics lifecycle, panel, copy and clear handlers
- `tests/website-studio-performance-diagnostics.test.js`
- `tests/website-studio-diagnostics-ui.test.js`
- `functions/api/preview-health.js`
- `tests/preview-health.test.js`
- `docs/STEP-183-HOSTING-DIAGNOSTICS-PRIVACY-ACCEPTANCE.md`
- `docs/STEP-223-OPERATIONAL-RUNBOOKS-REVIEW.md`

## Existing local diagnostics

1. Website Studio exposes a collapsible **Performance and privacy-safe diagnostics** panel.
2. The panel shows budget status for editor readiness, worst observed interaction proxy and CLS; context timings for FCP and TTFB; latest save/load/import/export/publish outcomes; and quality-check duration.
3. Save feedback and Quality Check are labelled as operation-duration measurements, not UI-paint timing. Interaction is explicitly labelled a proxy, not official INP.
4. The diagnostics module keeps a bounded in-memory buffer (default 100, maximum 200), validates event names and enum fields, clamps durations, and discards arbitrary payloads.
5. The user can explicitly copy a filtered report or clear the local buffer and displayed metrics. Copy reports `transmission: not-sent`; no automatic upload or persistence is present in the reviewed diagnostics module.
6. Tests cover allowlists, bounded buffer, duration validation, clear, report filtering, capped event count, cancellation paths, import/export and project restore outcomes, browser observer teardown, invalid performance entries and CLS session windows.
7. Preview health is a separate operational endpoint. It returns only coarse readiness booleans and fails closed when the Preview D1 binding/isolation opt-in is missing. Its tests ensure hostnames and secret sentinels are not returned. It does not inspect customer project content or establish end-user service health.

## Gaps

- The panel is a diagnostics display, not a guided troubleshooting flow. It does not explain how a user should resolve common network, permission, quota, validation, timeout or unsupported-browser failures.
- No single local self-check validates editor storage availability/quota, browser capabilities, clipboard access, local project recovery readiness, or the current API connection in a user-actionable checklist.
- No safe user-facing correlation/reference ID links a failed operation to server-side diagnostics. Avoid adding one that embeds account, project or customer identifiers.
- Browser performance APIs vary by browser. Unsupported observers are silently skipped; the panel does not clearly say which metrics are unavailable because an API is unsupported versus not yet measured.
- The diagnostic report does not include browser/version, device class, network profile or app build identifier. This protects privacy but limits reproducibility; if any coarse environment context is added, it needs explicit minimization and tests.
- Preview health checks binding/isolation readiness only. It does not test D1 query execution, Supabase availability, generation-provider reachability, or actual publish service readiness. Do not expand it into a public dependency probe without a separate security review.
- No documented support playbook maps the panel's reason codes to safe next steps, escalation, or what information users must never share. Step 224 and Step 223 already identify broader support/runbook gaps.
- The copy action places a report on the clipboard. The panel warns that it is not uploaded, but the user still needs guidance to inspect the destination and share it only through an approved support channel.
- No automated test evidence here proves the live deployed UI behaves identically to the reviewed branch.

## Recommended next actions

1. Add a concise local troubleshooting guide for common allowlisted reason codes, with safe user actions and clear stop/escalation conditions.
2. Show metric availability explicitly (measured, not yet measured, unsupported) without collecting additional identifying context.
3. Add a local self-check for browser capabilities and storage/clipboard availability. Keep it read-only and avoid sending project contents or secrets.
4. Define a privacy-safe support reference mechanism only if the platform later has an approved support workflow; never expose Owner Keys, tokens, project content or personal details in diagnostics.
5. Keep Preview readiness checks internal and coarse; document what they do not validate.
6. Add tests for each new diagnostic state, unavailable browser APIs, storage failures and user-facing troubleshooting instructions.

## Acceptance

**PARTIAL — local bounded diagnostics, explicit copy/clear controls, regression tests and a coarse fail-closed Preview readiness endpoint exist. However, guided troubleshooting, local capability/storage self-checks, metric availability explanations and an approved support escalation playbook are not yet evidenced.**

This is a documentation-only review. No code behavior, Production/Preview service, database, account, secret, paid resource, main branch, or unrelated project was changed.

**Next sequential task:** WS-MICRO-229 — fail-closed configuration and schema review.
