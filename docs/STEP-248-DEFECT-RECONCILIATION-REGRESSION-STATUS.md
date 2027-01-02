# WS-MICRO-248 — Defect reconciliation and linked regression status

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Result:** PARTIAL — known findings are inventoried and assigned a disposition, but source fixes and fresh linked regression execution are not complete. No defect is silently marked fixed.

## Scope and method

Read-only reconciliation of the current feature-branch records for Steps 244–247 and the permanent accessibility defect register. The review distinguishes confirmed historical defects, unresolved implementation risks, and missing acceptance evidence. It does not treat missing evidence as proof of a product defect.

The repository has a Node test command (`node --test`) and focused regression tests, but this documentation-only pass did not execute them. No current-head successful CI run was established for this step. Therefore this record is not a test-pass report.

## Reconciled findings

| ID | Source / linked area | Classification | Current disposition | Required closure evidence |
|---|---|---|---|---|
| WS-A11Y-001 | Step 245; focus-indicator tests | Historical confirmed keyboard-focus defect | Remediated in prior source commit; historical browser evidence retained in accessibility register. Not re-run at current head in this step. | Current-head focused test and browser focus check. |
| WS-A11Y-002 | Step 245; Owner Key dialog focus tests | Historical confirmed dialog focus defect | Remediated in prior source commit; historical browser evidence retained. Escape/AT announcement acceptance remains separate. | Current-head dialog regression plus manual assistive-technology evidence. |
| WS-A11Y-003 | Step 245; Preview section keyboard tests | Historical confirmed keyboard-operability defect | Remediated in prior source commit; historical browser evidence retained. | Current-head Enter/Space and natural tab-order regression. |
| WS-A11Y-004 | Step 245; reorder accessibility tests | Historical confirmed accessible-instructions inconsistency | Remediated in prior source commit; historical regression evidence retained. | Current-head page/section reorder accessibility regression. |
| WS-SEO-001 | Step 244; SEO export, structured-data and links tests | Acceptance gap, not confirmed defect | No live crawler, sitemap/robots fetch, deployed canonical inspection, external-link check or rich-results validation was evidenced. | Authorized isolated published target plus crawler, URL, metadata and sitemap/robots results. |
| WS-A11Y-GAP-001 | Step 245; desktop screen-reader checklist | Acceptance evidence gap | Defect register records an owner-reported NVDA check, but checklist remains NOT EXECUTED and no transcript/environment/per-item evidence is attached. Conflict preserved. | Reconcile checklist and provide browser/OS/AT version and observed speech/results; test mobile AT separately. |
| WS-A11Y-GAP-002 | Step 245; touch/mobile acceptance | Acceptance evidence gap | No physical Android/iOS touch or mobile assistive-technology run evidenced. | Representative physical-device results with viewport/device/browser and reproducible outcomes. |
| WS-SEC-001 | Step 246; contact CORS/preflight and mutation origin policy | Open security design/implementation risk | Wildcard contact CORS and broad POST/OPTIONS preflight remain documented; shared Origin/Referer/Fetch Metadata policy is absent. Not fixed in this step. | Least-privilege preflight and state-changing origin tests, including legitimate server-to-server compatibility. |
| WS-SEC-002 | Step 246; API abuse/rate limiting | Open security/resilience risk | Contact limiter exists, but fallback salt and endpoint coverage gaps remain; common API-wide/read/publish/media limits and consistent 429/Retry-After behavior are not established. | Dedicated high-entropy salt configured via approved secret management; concurrency/outage and endpoint-specific limit regressions. |
| WS-PRIV-001 | Step 246; account export/deletion/consent | Open privacy lifecycle requirement | Account-wide export, account deletion/offboarding and general consent manager are not evidenced. Project export/deletion and order marketing flag do not close these requirements. | Approved data inventory, retention/legal exceptions, export/erasure workflow and consent scope with isolated tests. |
| WS-PRIV-002 | Step 246; privacy notices/provider data flows | Open disclosure reconciliation | Existing local diagnostics review does not prove all repository/deployment/provider data flows. | Reconcile published privacy disclosures against actual configured provider and deployment flows. |
| WS-PERF-001 | Step 247; current performance baseline | Acceptance evidence gap | No reproducible current-head browser/device baseline or p50/p75/p95 evidence; no mid-range Android run. | Reproducible current-head benchmark with device/browser, viewport, project class, cold/warm state, CPU/network profile and repeated samples. |
| WS-PERF-002 | Step 247; build budgets | Open quality-gate risk | Bundle/chunk budgets are advisory warnings, not CI enforcement. | Measure stable baseline, approve thresholds, then add and test CI enforcement. |
| WS-RES-001 | Step 247; generation/publish/contact/save/restore | Open resilience risk | End-to-end deadline and durable idempotency are not established for provider generation, Pages/shared publishing, contact submission and save/restore. | Defined timeout/retry/idempotency contracts and regression tests for lost responses, retries and concurrency. |
| WS-DR-001 | Step 247; D1/R2/Supabase recovery | Open disaster-recovery acceptance gap | Full backup inventory, retention/encryption/access policy, clean migration rehearsal, coordinated restore drill and measured RPO/RTO are not evidenced. | Approved recovery runbook and isolated restore/migration exercise with measured recovery objectives. |
| WS-HEALTH-001 | Step 247; Preview health/diagnostics | Scope limitation / acceptance gap | Health endpoint checks coarse binding/isolation flags, not actual D1 query or dependent services; diagnostics are local-only. | Define and test the intended health contract and safe support/monitoring approach without unapproved telemetry. |

## Regression mapping for the next execution pass

- Accessibility: `tests/website-studio-focus-indicator.test.js`, `tests/website-studio-keyboard-focus.test.js`, `tests/website-studio-reorder-accessibility.test.js`, `tests/website-studio-touch-targets.test.js`, `tests/accessibility-audit.test.js`, `tests/accessibility-css.test.js`.
- SEO and links: `tests/website-studio-seo-export.test.js`, `tests/structured-data.test.js`, `tests/website-links.test.js`.
- Security/privacy: `tests/platform-auth.test.js`, `tests/account-api.test.js`, `tests/platform-account-recovery.test.js`, `tests/contact-inbox-privacy-export.test.js`, `tests/preview-access-policy.test.js`, `tests/contact-submit.test.js` (if present; verify exact path before invocation).
- Performance/recovery: `tests/website-studio-performance-budget.test.js`, `tests/website-studio-performance-diagnostics.test.js`, `tests/preview-health.test.js`, `tests/website-studio-json-backup-roundtrip.test.js`, `tests/website-studio-local-recovery-roundtrip.test.js`, `tests/generation-quota.test.js`.

The list is a test map, not evidence that these tests were run or passed. Before running, verify every path and use the repository's full test command in an isolated checkout. Any test that requires live credentials, Production resources, paid services or customer data must remain excluded absent explicit authorization.

## Closure decision

- Four historical accessibility findings remain in the permanent register with prior remediation evidence; none is deleted or downgraded.
- The open security, privacy, resilience and recovery risks above remain unresolved.
- SEO, screen-reader, physical touch and current performance items are explicitly classified as missing acceptance evidence rather than invented defects.
- No source-code fix is claimed. No fresh regression pass is claimed. No defect is considered fully closed solely by this reconciliation.
- Step 248 remains **PARTIAL / NOT ACCEPTED** until fixes are implemented where required and linked current-head regressions plus safe acceptance evidence are recorded.

## Safety boundary

Documentation-only change on `ws-micro-140-account-session-recovery`. No source implementation, main branch, PR merge, Production/Preview deployment, D1/R2/Supabase data, secrets, DNS, customer data, paid service or unrelated project was changed. Nexus eSports remains untouched.

**Next plan item:** WS-MICRO-249 — prepare owner sign-off evidence pack, with all unresolved blockers clearly visible. Production release remains blocked pending explicit owner approval.
