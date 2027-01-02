# Step 226 — Website Studio Performance Budgets Review

**Date:** 2027-01-02  
**Scope:** Read-only source, test and existing CI-evidence review on `ws-micro-140-account-session-recovery`. No live Production or Preview browser session, customer project, external telemetry, paid monitoring, or deployment was used or changed.

## Evidence reviewed

- `package.json`
- `vite.config.js`
- `scripts/website-studio-performance-budget.js`
- `tests/website-studio-performance-budget.test.js`
- `src/studio/performance-diagnostics.js`
- `docs/WEBSITE-STUDIO-WS-008-PERFORMANCE-TELEMETRY.md`
- `.github/workflows/website-studio-validation.yml`

## Existing targets and instrumentation

| Metric | Target | Current evidence |
|---|---:|---|
| Editor ready | ≤ 2.5 s | Local component-mount-to-first-effect proxy; no current device baseline |
| Interaction duration | ≤ 200 ms | Maximum Event Timing entry duration proxy; not official INP |
| CLS | ≤ 0.10 | Browser Layout Shift session-window aggregation |
| Save feedback | ≤ 1.0 s | Operation duration proxy; not proof of visible feedback paint |
| Quality Check | ≤ 2.0 s | Operation duration; final measured baseline not established |
| Initial static JS gzip | ≤ 250 KiB | Historical CI build reports within target |
| Website Studio lazy chunk gzip | ≤ 350 KiB | Historical CI build reports within target |

- The Vite plugin measures the entry chunk and its static-import graph separately from the WebsiteStudio lazy chunk. It gzip-compresses emitted JS and logs aggregate sizes only.
- The build plugin is advisory: it warns when a target is exceeded and does not fail the build. It also warns if the Studio chunk cannot be identified.
- The test suite verifies static dependency graph accounting, lazy chunk detection, missing chunk warnings and advisory over-budget behavior.
- Local diagnostics observe TTFB, FCP, LCP, CLS, Event Timing interaction proxy and long tasks. Operation events use allowlisted names, coarse outcomes and bounded durations in a bounded in-memory buffer.
- The copied diagnostics report explicitly says data is not sent and excludes project content, prompts, IDs, Owner Keys, account identifiers, email, cookies, tokens, IPs, URLs and form contents.
- The CI workflow runs regression tests and a production asset build. The reviewed workflow does not run Lighthouse, WebPageTest, a repeatable mobile performance lab, or a cold/warm device benchmark.

## Historical build evidence (not a current commit measurement)

The existing WS-008 evidence records earlier exact-head CI build results:
- Initial static JavaScript: approximately 89.24 KiB gzip against 250 KiB.
- Website Studio lazy chunk dependency graph: approximately 127.51 KiB gzip against 350 KiB in one documented run; other earlier builds report different Studio totals.
- These values are historical snapshots from December 2026 and are not proof of the current Feature Branch artifact or live runtime performance. The emitted Studio chunk and its dependency-graph total are different measurements and must not be conflated.

## Gaps and risks

1. **Budgets are not enforced:** Exceeding either gzip target only warns; CI can still pass. A missing Studio chunk also warns rather than failing the measurement gate.
2. **Incomplete asset budgets:** No reviewed automated thresholds cover CSS, fonts, images, total transfer size, third-party resources, request count, compression headers, cache policy or largest asset.
3. **No reproducible runtime gate:** No repeatable CI/browser run establishes cold and warm load, throttled network/CPU, LCP, CLS and interaction metrics on representative devices.
4. **No mobile baseline:** Mid-range Android and desktop baselines remain explicitly pending. Large projects, slow networks and low-memory devices are not separately benchmarked.
5. **Metric semantics:** Editor-ready and save-feedback values are proxies. Event Timing maximum duration is not official INP. TTFB/FCP are context metrics without pass thresholds. These must not be represented as verified Core Web Vitals or user-perceived readiness.
6. **Operation coverage:** Existing documentation notes that cancellation/error instrumentation and measurement semantics still need consolidated review. Averages or latest-operation values can hide tail latency and outliers.
7. **No regression trend:** Build logs provide point-in-time totals but no durable, privacy-safe trend comparison or budget-delta gate across commits.
8. **No user-facing service SLO:** No availability/latency objective or alerting path was established by this performance-budget foundation. Privacy-safe local diagnostics are not remote production monitoring.

## Recommended next actions

1. Keep current targets explicitly labelled engineering targets until measured. Record exact commit, browser/device, viewport, CPU/network profile, cold/warm state, project-size class and repeat count for every baseline.
2. Add a reproducible browser performance job for a representative editor workflow. Capture LCP, CLS, interaction responsiveness and editor-ready proxy separately; never label the local proxy as official INP.
3. Add budgets for CSS/fonts/images/total compressed transfer and oversized assets. Make critical bundle regressions fail CI only after the baseline is stable and an owner-approved threshold is set.
4. Treat a missing Studio lazy chunk as a failed measurement gate once code splitting is an invariant; first verify the current build graph.
5. Benchmark common and large projects, import/export, quality checks, cloud save/load and publish flows under throttled and normal conditions. Report p50/p75/p95 and failures rather than a single average.
6. Audit instrumentation for cancellation, thrown errors and all terminal outcomes; distinguish operation completion from UI feedback being painted.
7. Keep diagnostics local and opt-in. Any remote telemetry requires a separate explicit privacy/product approval, retention/access policy and consent design.

## Acceptance

**PARTIAL — meaningful privacy-safe local diagnostics, engineering targets, an advisory JavaScript gzip budget plugin and regression tests exist. Historical CI build artifacts were below the documented JS targets. However, this review does not establish current exact-HEAD bundle sizes, full asset budgets, enforceable CI thresholds, or representative cold/warm Android and desktop runtime performance. Final runtime and device acceptance remains open.**

This is a repository evidence review only. No production/preview resource, user data, database, secret, deployment, paid service, main branch, or unrelated project was changed.

**Next sequential task:** WS-MICRO-227 — privacy-filtered telemetry review.
