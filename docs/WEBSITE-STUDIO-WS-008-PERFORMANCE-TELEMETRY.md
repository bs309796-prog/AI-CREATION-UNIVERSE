# Website Studio WS-008 — Performance budgets, privacy-safe telemetry and diagnostics

Status: **IN PROGRESS — local diagnostics UI, core operation instrumentation, and advisory gzip reporting are implemented; source review, measured operation feedback, consolidated validation and device acceptance remain open.**  
Branch: `website-studio-step1-editor-accessibility`  
Budget: ₹0. No external telemetry vendor, paid monitoring, network transmission, or persistent diagnostics storage.

## Product performance budgets

These are engineering targets, not claims that the current build already meets them.

| Area | Target |
|---|---:|
| Editor usable / ready | ≤ 2.5 s |
| Worst observed interaction duration (local proxy; not official INP) | ≤ 200 ms |
| Cumulative layout shift | ≤ 0.10 |
| Save feedback | ≤ 1.0 s |
| Quality Check for an ordinary project | ≤ 2.0 s |
| Initial JavaScript gzip | ≤ 250 KiB |
| Website Studio lazy chunk gzip | ≤ 350 KiB |

Measure on a representative mid-range Android device and desktop browser in the final consolidated test phase. Keep cold-load and warm-load measurements distinct. Large projects and slow networks must be reported separately rather than hidden by averages.

## Privacy rules

- No telemetry is transmitted to a server or third-party provider by this foundation.
- Diagnostics are in-memory only until the user explicitly chooses to copy a report.
- Allowed operation names: editor ready, project save/load, quality check, import, export and publish.
- Allowed attributes: coarse area, success/error/cancelled outcome, bounded duration and fixed reason code.
- Never collect project/site content, prompts, source code, project names/IDs, Owner Keys, email, account identifiers, cookies, tokens, IP addresses, URLs, form contents, or raw error messages.
- No automatic analytics beacon, fingerprinting, session replay, or hidden diagnostic upload.
- Any future remote telemetry requires a separate explicit product/privacy decision, disclosure, retention policy and opt-in design.

## User-safe diagnostics

A copied report must identify itself as local/not sent and include only aggregate browser performance timings, budget status and allowlisted operation metadata. The UI must explain exactly what is included/excluded before the user copies it. A clear action must discard the in-memory buffer.

## Implementation foundation

- `src/studio/performance-diagnostics.js` defines measurable budgets, bounded allowlisted events, aggregate browser timing observation (TTFB, FCP, LCP, Event Timing interaction proxy, CLS and long tasks) and a privacy-filtered report builder. TTFB/FCP are context metrics only; no unverified pass threshold is assigned.
- Integrated into `src/WebsiteStudio.jsx`: editor-ready timing, aggregate browser metrics, in-memory operation events, a local diagnostics panel, explicit copy/clear actions, and Tool Guide privacy disclosure. Major local/cloud save/load, JSON/HTML/ZIP/folder import, Website ZIP export, Cloud Version Restore, Quality Check and Publish operations are instrumented.
- The diagnostics panel shows the latest Save and Quality Check duration/outcome against advisory targets, plus the latest Project Load/Restore, Website Import, Website Export and Publish/Update outcome and duration. Save operation duration is explicitly a proxy for feedback latency, not a measurement of UI paint or screen-reader announcement timing.
- Build-time gzip reporting is wired through `scripts/website-studio-performance-budget.js`; it reports initial static JS and Website Studio lazy chunk totals without failing the build.
- Remaining development: finish source review, confirm instrumentation covers cancellation/error paths consistently, review measurement semantics and the diagnostics UI, then update the task register and traceability. Consolidated testing/bug fixing and manual browser/device acceptance remain separate gates after Website Studio development is complete.
- Do not mark WS-008 complete until the integration is implemented. Consolidated testing and bug fixing remain deferred until the Website Studio development scope is complete, as directed by the owner.


## Measurement interpretation

- The current browser observer reports the maximum observed Event Timing entry duration as `worstInteractionMs`. This is a conservative local proxy, not the official INP percentile metric. Do not describe it as measured INP or use it as a substitute for a field-data Web Vitals assessment.
- `editorReadyMs` is measured from the Website Studio component mount to its first effect, a local readiness proxy. It is not a full navigation-to-interactive measurement.
- Save/Quality Check duration records are operation timings. The 1s/2s budgets remain targets until measured during the final consolidated acceptance phase.


## Build-time bundle budget reporting

- `scripts/website-studio-performance-budget.js` adds an advisory Vite production-build plugin. It gzip-compresses emitted JavaScript chunks and reports the initial static-import graph against 250 KiB and the chunk containing `src/WebsiteStudio.jsx` against 350 KiB.
- The plugin is advisory and does not fail builds. It emits only size totals/status in build logs; it does not upload reports or include source contents/project/user data.
- A final build is still required to establish actual sizes. If Website Studio is not emitted as its own chunk, the plugin reports that the Studio-specific budget could not be measured rather than inventing a value.


## 2026-12-12 — Navigation and first-content paint context metrics

- Extended the local performance observer to capture navigation Time to First Byte (TTFB) and First Contentful Paint (FCP), in addition to the existing LCP, Event Timing interaction proxy, CLS and long-task aggregates.
- Added TTFB/FCP to the user-copyable allowlisted diagnostic report and displayed them in the local diagnostics panel as context metrics without assigning an unmeasured target.
- TTFB is derived from the navigation timing responseStart minus startTime; FCP is read only from the buffered paint entry named first-contentful-paint. No URLs, resource names, DOM text or project data are collected.
- This is source development only. No manual browser/device baseline or final performance acceptance is claimed; those measurements remain in the consolidated final test phase.


## 2026-12-12 — Operation outcome summaries and first build baseline

- The local diagnostics panel now exposes the latest Project Load/Restore, Website Import, Website Export and Publish/Update outcome/duration in addition to Save and Quality Check.
- Exact-head Run #2209 (`48922752113`) reported initial static JavaScript at 89.24 KiB gzip / 250 KiB target and Website Studio lazy chunk(s) at 125.41 KiB gzip / 350 KiB target; both were within target. Build time: 2.87 seconds.
- Added dedicated budget-plugin regression coverage for static dependency graph accounting, lazy Studio chunk identification, missing chunk reporting and advisory-only over-budget behavior. This new test addition requires its own exact-head CI.
- These are build artifact measurements only. Do not claim Android/desktop runtime budgets are met until representative cold/warm device baselines and final acceptance are performed.


## 2026-12-12 — Defensive browser timing aggregation

- PerformanceObserver values are now checked for finite, non-negative numbers before entering aggregate metrics. Invalid FCP/LCP timestamps, layout-shift values, Event Timing durations and long-task durations are ignored so a malformed entry cannot poison a running aggregate with NaN or Infinity.
- Added a mock-observer regression test for NaN/Infinity values and verifies that all observers are disconnected on cleanup.
- Exact-head CI pending. This is source hardening, not a claim of measured device performance.


## 2026-12-12 — Non-finite timing guard verification

- Exact-head Run #2214 (`48923632958`) verified the non-finite PerformanceObserver guard: **594/594 tests PASS, 0 failed**; production asset build and protected Cloudflare Preview smoke passed.
- Current CI build reported initial static JS 89.24 KiB gzip / 250 KiB target and Website Studio lazy chunk 125.49 KiB gzip / 350 KiB target; both within target. Build time 1.90 s.
- This does not replace representative Android/desktop runtime baselines or manual acceptance.


## 2026-12-12 — Saved-project chooser operation coverage

- The My Projects saved-project Open action now records success or validation failure using only the allowlisted `project_load` event, coarse area/outcome, and duration.
- Normalization failures are caught before the editor is replaced; the current editor remains unchanged and the UI displays safe recovery guidance. Project names and content are not included in diagnostics.
- Focused regression coverage added; exact-head CI pending.


## 2026-12-12 — Saved-project open recovery verification

- Exact-head Run #2216 (`48923775269`) verified the My Projects saved-project Open instrumentation and malformed-data recovery guard: **595/595 tests PASS, 0 failed**; production asset build and protected Preview smoke passed.
- Current CI build: initial static JS 89.24 KiB gzip / 250 KiB target; Website Studio lazy chunk 125.56 KiB gzip / 350 KiB target; both within target. Build time 2.94 s.
- Manual user-device acceptance and runtime performance baselines remain open.


## 2026-12-12 — CLS regression fixture correction after exact-head CI

- Run #2425 exposed a test-only fixture omission: the non-finite-entry test's valid CLS sample lacked startTime, which the production observer correctly requires and filters. Added finite timestamps to the fixture; production source unchanged.
- Run #2425 result before correction: **639/640 passed, 1 failed**. Corrected commit requires a fresh exact-head CI run; no pass is claimed until then.


## 2026-12-12 — WS-008 CLS session-window fix: exact-head CI validation

- Exact feature-branch HEAD tested: `17f00f7d430baef69e0f7016ffda12bf9b8fbb17` (commit `17f00f7`). GitHub Actions Run #2426 (ID `49008351321`) completed SUCCESS on this exact HEAD.
- Inspected the actual workflow job log (job ID `150741207419`): **640/640 regression tests PASS**, 0 failed, 0 cancelled, 0 skipped. The corrected non-finite-entry fixture and both CLS session-window regressions are included in the passing suite.
- Production asset build PASS (1,660 modules; initial static JavaScript gzip 89.24 KiB / 250 KiB target; Website Studio lazy chunk 130.89 KiB / 350 KiB target). Protected Cloudflare Preview smoke PASS: app shell and bundle served; isolated Preview D1/API health HTTP 200.
- Cloudflare Pages check run `150741333959` reports deployment SUCCESS for this same commit. Branch Preview: `https://website-studio-step1-editor.ai-creation-universe.pages.dev`.
- WS-008 CLS session-window source/test increment is now **IMPLEMENTED — CI VALIDATED**. This validates automated regressions only; it does not establish real Android/desktop device baselines, field Web Vitals, or manual browser/mobile acceptance. The observer uses the 1-second gap and 5-second maximum session rules and reports the largest session rather than lifetime accumulation.
- The earlier Run #2425 failure (639/640) was isolated to a test fixture lacking finite timestamps; the fixture was corrected without changing production source in that corrective commit. Run #2426 supersedes that failed checkpoint.
- WS-008 overall remains IN PROGRESS pending the remaining privacy/operation audit and real-device/runtime measurement/acceptance requirements. Owner-facing Step 1 Editor & Visual Building remains ACTIVE; Step 2 remains NOT STARTED until Step 1 acceptance gates are met.
- PR #13 remains OPEN/DRAFT/UNMERGED. Production `main`, Production D1 and live deployment unchanged. Strict ₹0: no merge, paid resources, DNS, secrets, or production changes.


## 2026-12-12 — WS-008 exact-head documentation validation (Run #2427)

- Documentation-only HEAD `ec1d1300867b050e779b5e317c594d9c687e2a0d` validated by GitHub Actions Run #2427 (ID `49008494725`): SUCCESS. Actual job log confirms **640/640 tests PASS**, 0 failed, 0 cancelled, 0 skipped.
- Preview provisioner syntax check PASS; production asset build PASS (1,660 modules); protected Cloudflare Preview smoke PASS; app shell and built bundle served; isolated Preview D1/API health HTTP 200. Cloudflare Pages deployment for this same commit SUCCESS: `https://website-studio-step1-editor.ai-creation-universe.pages.dev`.
- Actual gzip budget report: initial static JavaScript 89.24 KiB / 250 KiB target; Website Studio lazy chunk(s) 127.51 KiB / 350 KiB target. Both within advisory build budgets. The emitted WebsiteStudio chunk itself is 130.89 KiB gzip in the Vite artifact listing; the plugin's 127.51 KiB figure is the Studio-specific dependency-graph total. Keep these measurements distinct.
- CLS session-window fix and the corrected fixture remain CI validated. WS-008 overall remains IN PROGRESS: final source/privacy review, any remaining operation instrumentation gaps, and real Android/desktop cold/warm runtime measurements/acceptance remain open. Event Timing duration is a local interaction proxy, not official INP; operation duration is not proof of visual feedback latency.
- PR #13 remains OPEN/DRAFT/UNMERGED. Production `main`, production D1 and live deployment unchanged. Strict ₹0; no paid services, merge or production change.


## 2026-12-12 — WS-008 documentation checkpoint: exact-head Run #2428 and operation audit

- Documentation checkpoint commit `b392d18842c3d4fee5d92b3bb8cad2da03bbac5f` was validated by GitHub Actions Run #2428 (ID `49008626900`) on that exact HEAD; conclusion SUCCESS.
- Inspected actual workflow job log (job ID `150742121972`): **640/640 tests PASS**, 0 failed, 0 cancelled, 0 skipped. Production asset build PASS (1,660 modules); initial static JavaScript gzip 89.24 KiB / 250 KiB target; Website Studio lazy chunk(s) 127.51 KiB / 350 KiB target. Protected Preview smoke PASS: app shell and built bundle served; isolated Preview D1/API health HTTP 200. Cloudflare Preview URL: `https://website-studio-step1-editor.ai-creation-universe.pages.dev`.
- Read-only operation instrumentation audit of `src/WebsiteStudio.jsx` confirms allowlisted diagnostic records are present for editor readiness, Quality Check, project save/load and restore flows, website import/export and publish/update flows. Cancellation and error outcomes are recorded in relevant handlers; diagnostics keep only bounded enum metadata and duration values. This is a source audit, not proof that every real-world path has been manually exercised.
- The UI explicitly labels Event Timing as a worst-observed interaction proxy, not official INP; Save duration is explicitly described as operation-time proxy, not UI paint timing. Keep these caveats visible in future reporting. No official field INP or real-device baseline is claimed.
- WS-008 remains IN PROGRESS pending remaining source/privacy review, real Android/desktop cold/warm measurements, and manual acceptance. Owner-facing Step 1 Editor & Visual Building remains ACTIVE; Step 2 remains NOT STARTED until Step 1 acceptance gates are met.
- PR #13 remains OPEN/DRAFT/UNMERGED. Production `main`, Production D1 and live deployment unchanged. Strict ₹0: no merge, paid resources, DNS, secrets or production changes.
