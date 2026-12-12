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
- The diagnostics panel now shows the latest Save operation duration/outcome and Quality Check duration/outcome against their advisory targets. Save operation duration is explicitly a proxy for feedback latency, not a measurement of UI paint or screen-reader announcement timing.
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
