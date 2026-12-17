# Website Studio — Editor Loading and Progress Messaging Audit

**Micro-step:** WS-MICRO-023  
**Date:** 17 December 2026  
**Review branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** source-level verification of the editor's initial lazy-load fallback and the principal asynchronous Website Studio loading/progress states. This is not a browser/device runtime sign-off.

## Verified source behavior

| Area | Source evidence | Observed loading/progress behavior | Current evidence limit |
|---|---|---|---|
| Initial Website Studio entry | `src/main.jsx`, `renderPage()` | Website Studio is lazy-loaded with a React.Suspense fallback: `role="status"`, `aria-live="polite"`, “Loading Website Studio…”. | No measured delay, screenshot or real screen-reader session recorded. |
| AI website generation | `src/WebsiteStudio.jsx`, generation action and status panel | Generate/update actions switch labels while busy; related actions are disabled; progress uses a polite live status and `aria-busy="true"`. Copy explicitly avoids a fabricated percentage and says generation/validation is in progress. A failure alert exposes retry guidance. | Provider latency, cancellation and actual live generation progress were not measured. |
| Cloud/project operations | `src/WebsiteStudio.jsx`, `cloudLoading` | Shared polite, atomic status: “Website Studio operation in progress. Please wait…”. | No exact live network timing or screen-reader announcement capture. |
| Owner Inbox | `src/WebsiteStudio.jsx`, `inboxLoading` | Polite, atomic status text while loading/processing; refresh button changes to “Loading…” and is disabled; CSV action is disabled while busy. | No physical device/browser runtime capture. |
| Shared release history | `src/WebsiteStudio.jsx`, `sharedReleaseLoading` | Polite live status “Loading shared release history…”. | No live release API timing captured. |
| Blog CMS | `src/WebsiteStudio.jsx`, `blogLoading` | Polite live “Loading articles…” status in the CMS workspace. | No real API delay or runtime screenshot captured. |
| Store Manager | `src/WebsiteStudio.jsx`, `storeLoading` | Polite live “Loading store data…” status in the store workspace. | No real API delay or runtime screenshot captured. |

## Existing automated regression coverage located

- `tests/website-studio-workflow-feedback.test.js`:
  - “Cloud, Owner Inbox and shared-release workflows expose loading announcements”.
  - “Blog CMS and Store Manager expose loading announcements”.
  - “every asynchronous Blog, Store, Owner Inbox, Cloud and shared-release loading action clears its busy state after success or failure” checks busy=true, catch handling and finally clearing for the enumerated handlers.
- The same file includes source-contract assertions for accessible feedback severity and recovery guidance.
- These tests are source-contract tests. Their presence is not a claim that they were executed on this commit; execution is deferred to the final integrated regression gate.

## Gaps retained for final integrated validation

1. Run the focused tests and full regression suite against the final integrated candidate SHA.
2. Exercise slow and failed network responses in isolated Preview; verify loading begins promptly, ends on both success/failure, and no stale spinner remains.
3. Verify no false percentage/ETA is shown when provider progress is unavailable.
4. Capture keyboard/focus and TalkBack/screen-reader announcements on supported browser/device combinations.
5. Check loading indicator visibility and layout at desktop/tablet/mobile widths.
6. Confirm retry/cancel behavior for generation and all asynchronous workflows in the final candidate.

## Decision

- Source-level loading/progress affordances and existing regression assertions are mapped and inspected.
- No new app code was necessary for this source-audit micro-step; no unverified feature was declared fixed.
- Automated test execution, Preview runtime, browser/device and assistive-technology evidence remain for final integrated acceptance.
- No Production deployment/data, Cloudflare secrets/settings/DNS, paid resource, or Nexus resource changed.
- **WS-MICRO-023 deliverable: source and existing-test audit completed, with runtime gaps explicitly retained.**
