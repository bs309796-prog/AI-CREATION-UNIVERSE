# WS-MICRO-247 — Performance, resilience and recovery acceptance record

**Date:** 2027-01-02  
**Branch reviewed:** `ws-micro-140-account-session-recovery`  
**Status:** PARTIAL — meaningful performance instrumentation, bounded retries, local recovery and isolated regression coverage exist; current-head runtime baselines, end-to-end idempotency and full database disaster recovery remain unverified.

## Scope and safety

Read-only source, test and prior evidence review. No performance browser run, external provider request, live health probe, database migration, backup/restore operation, Preview provisioning or Production operation was performed. No customer data, credentials or secrets were accessed. No source code, deployment, database, DNS, paid service, main branch or unrelated project was changed.

## Evidence inspected

- Performance: `scripts/website-studio-performance-budget.js`, `src/studio/performance-diagnostics.js`, `tests/website-studio-performance-budget.test.js`, `tests/website-studio-performance-diagnostics.test.js`, and prior review `docs/STEP-226-PERFORMANCE-BUDGETS-REVIEW.md`.
- Health: `functions/api/preview-health.js`, `tests/preview-health.test.js`, and `docs/STEP-228-LOCAL-DIAGNOSTICS-REVIEW.md`.
- Recovery: `src/studio/website-project-backup.js`, `tests/website-studio-json-backup-roundtrip.test.js`, `tests/website-studio-local-recovery-roundtrip.test.js`, and `docs/STEP-237-LOCAL-CLOUD-SAVE-LOAD-VERSION-RESTORE-ACCEPTANCE-RECORD.md`.
- Resilience: prior `docs/STEP-225-API-TIMEOUTS-RETRIES-IDEMPOTENCY-REVIEW.md`, `tests/generation-quota.test.js`, and `scripts/generation-cancel-retry.browser.mjs`.
- Database recovery: `docs/STEP-222-DATABASE-MIGRATION-BACKUP-RESTORE-REVIEW.md` and `docs/STEP-145-BACKUP-RETENTION-RESTORE-ACCEPTANCE.md`.

## Existing controls with source/test evidence

1. **Privacy-safe diagnostics:** local in-memory event buffer is bounded (maximum 200), accepts fixed event names and enum metadata, clamps durations, and discards arbitrary payloads. The report is user-copied and explicitly says `transmission: not-sent`; it excludes project/customer content and credentials. Observer cleanup and metric aggregation have regression tests.
2. **Performance targets:** documented engineering targets include editor-ready proxy ≤2.5 s, interaction-duration proxy ≤200 ms, CLS ≤0.10, save operation duration ≤1.0 s, Quality Check ≤2.0 s, initial static JavaScript gzip ≤250 KiB and Website Studio lazy chunk gzip ≤350 KiB. These are targets/proxies, not measured current-device SLOs or all official Core Web Vitals.
3. **Build-size measurement:** Vite plugin separately measures gzip size of initial static import graph and Website Studio lazy chunk. Tests cover dependency graph accounting, missing Studio chunk and over-budget output. The plugin is advisory: exceeding targets or missing the chunk warns but does not fail the build.
4. **Preview health:** endpoint reports only coarse Preview/database/isolation flags, uses no-store and nosniff headers, and fails closed when isolated Preview D1 is unavailable. Tests cover missing binding, missing opt-in, Production host classification and secret/host disclosure safeguards. It does not test query execution or dependent provider availability.
5. **Local recovery:** autosave strips Owner Key from persistent project snapshots; corrupt local recovery falls back without overwriting damaged source. Private JSON backup round-trip tests preserve nested project data, reject malformed/unsupported schemas and enforce a 10 MiB limit. Import checks size and parses before replacing the editor project.
6. **Cloud project recovery logic:** prior Step 237 documents local save/load/version logic and mocked cloud API create/save/history/restore coverage, including transactional rollback. It explicitly does not claim one complete live UI-driven cloud round trip.
7. **Generation cancellation/retry:** browser acceptance script uses local Vite preview and intercepted/mock API responses to check progress, abort/cancel, retry and UI error cleanup. This is a scripted Chromium test design, not proof that it was executed on this commit or against a live provider.
8. **Quota and provider retry controls:** prior Step 225 documents bounded Gemini retries for selected 5xx responses, cancellation-aware delays, per-attempt timeout and atomic quota counters. Quota tests cover limit boundaries, isolation, fail-closed storage and concurrent reservations.

## Acceptance gaps and risks

### A. No current-head measured performance baseline

No reproducible current-commit browser/device performance run or live Preview benchmark was evidenced. Historical gzip sizes are not current build measurements. There is no validated mid-range Android baseline, cold/warm network/CPU-throttled run, representative small/large project benchmark, or p50/p75/p95 report. CSS, fonts, images, total transfer size, request count and cache behavior lack reviewed automated budgets. Editor-ready/save-feedback/interaction values are proxies and must not be described as official INP or painted UI feedback.

### B. Performance budgets are not enforcement gates

The build plugin only warns on over-budget bundles and missing Studio chunk. CI may pass despite these regressions. Do not turn warnings into hard failures until the current build graph and stable owner-approved baseline are measured.

### C. End-to-end timeout and idempotency gaps

Prior Step 225 identified no overall generation deadline across provider attempts, ambiguous provider POST retries without evidenced provider idempotency, direct Cloudflare Pages publishing calls without a visible bounded timeout/retry policy, and no durable idempotency key for shared publish. Repeated contact submissions can create duplicate messages; repeated save/restore requests create new mutations/versions. No common API-wide timeout, idempotency or durable operation-status layer was evidenced. These are unresolved resilience risks, not proof of an observed production incident.

### D. Full disaster recovery is not proven

Application-level project snapshots and private JSON backups are not whole-database backups. Prior Step 222 found no evidenced scheduled D1 backup inventory/retention/encryption/access policy, current D1 Time Travel or backup-import restore drill, full clean-database rehearsal of all 21 migrations, coordinated D1/R2/Supabase recovery exercise, or measured RPO/RTO. Production migration/recovery remains separately gated and explicitly approved.

### E. Health checks and diagnostics have limited scope

Preview health verifies binding/isolation flags only; it does not establish actual D1 query, Supabase, AI provider, publish or end-user service health. Local diagnostics have no remote monitoring/alerting or safe support correlation workflow. Browser observer availability varies and unsupported metrics are not always clearly distinguished from not-yet-measured values.

### F. Execution evidence

The reviewed tests and browser scripts establish coverage/design only unless a matching successful CI run or execution artifact is available. No new tests were executed by this documentation-only review. No live provider, Preview, device or database drill is claimed.

## Required follow-up

1. Produce a reproducible current-head build and browser performance report with exact commit, browser/device, viewport, project-size class, cold/warm state, CPU/network profile, repeats and p50/p75/p95; separately label proxies and official metrics.
2. Add full asset/transfer budgets and, after stable baseline approval, make critical bundle/chunk measurement failures enforceable in CI.
3. Define bounded end-to-end request deadlines and explicit retry/idempotency contracts for generation, Pages publishing, shared publishing, contact submission and project save/restore; test ambiguous response loss and concurrency.
4. Add safe operation identifiers and status/reconciliation only after privacy review; do not include customer/account identifiers in diagnostics.
5. Define D1/R2/identity backup owners, schedule, retention, encryption, access, restore inventory, RPO/RTO and runbooks. Add a disposable local D1 clean-migration rehearsal for all migrations and isolated restore drill before any Production recovery decision.
6. Clarify diagnostic metric availability and user troubleshooting guidance without introducing remote telemetry absent explicit privacy approval.

## Result

**PARTIAL — do not mark performance/resilience/recovery fully accepted.** Existing bounded diagnostics, build-size measurement, local recovery, mocked cloud version recovery, quota and cancellation/retry coverage are useful foundations. However, current-head device/runtime baselines, enforceable performance gates, end-to-end idempotency, full D1 backup/restore and coordinated disaster recovery remain unverified or incomplete.

No live Preview/Production operation or data mutation was performed. PR #32 remains open, draft and unmerged.

**Next sequential plan item:** WS-MICRO-248 — reconcile every defect and rerun linked regression tests. This record does not waive the Step 246 security/privacy blockers or authorize Production release.
