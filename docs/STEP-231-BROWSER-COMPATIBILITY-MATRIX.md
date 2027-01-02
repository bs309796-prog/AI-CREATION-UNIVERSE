# Step 231 — Website Studio Browser Compatibility Matrix

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Define the supported browser matrix and record evidence currently available in the repository. This is a repository/source-and-CI review; it is not a claim that every browser has been launched or manually accepted.

## Support policy proposed for final acceptance

- Target current stable desktop releases of Chrome, Edge, Firefox and Safari.
- Target current stable mobile Safari on iOS/iPadOS and Chrome on Android for the mobile acceptance steps.
- Recheck the immediately preceding major release where practical; do not promise indefinite support for old browsers.
- A browser is **verified** only after the relevant automated or manual flow has actually run there. Similar browser engines do not count as separate verification.
- If a required platform/browser is unavailable in the free CI environment, record it as manual/runtime pending rather than silently treating it as passed.

The repository does not currently declare a formal Browserslist policy, minimum browser versions, or a browser-support statement in the inspected `package.json` / Vite configuration. The policy above is therefore a proposed acceptance target, not an existing published compatibility guarantee.

## Browser matrix

| Browser / platform | Engine | Current repository evidence | Matrix status | Required acceptance |
|---|---|---|---|---|
| Google Chrome — desktop | Blink | CI installs Playwright Chromium and Google Chrome. The ZIP local-open test launches Chrome and exercises extracted multi-page navigation, CSS, image decoding and JavaScript. | **Partially verified** | Run the full core editor journey in installed stable Chrome; record exact version and OS. |
| Chromium — CI baseline | Blink | CI runs rendered keyboard/focus, generated HTML/CSS/JS sandbox and responsive viewport checks in Playwright Chromium. | **Automated coverage present** | Keep as the fast regression baseline; do not use it as a substitute for branded Chrome/Edge. |
| Microsoft Edge — desktop | Blink | No Edge installation or Edge channel launch is present in the inspected validation workflow/scripts. | **Not verified** | Run editor, preview, save/load, export/download and generated-site navigation in stable Edge; record version/OS. |
| Mozilla Firefox — desktop | Gecko | No Firefox project, browser installation or Firefox launch is present in the inspected validation workflow/scripts. | **Not verified** | Run the same core journey, keyboard/focus, iframe sandbox, file download and local ZIP navigation checks in stable Firefox. |
| Safari — macOS | WebKit | No Safari/WebKit run is present in the inspected validation workflow/scripts. | **Not verified** | Run the same core journey on supported macOS Safari; record macOS and Safari versions. |
| Safari — iPhone/iPad | WebKit | No iOS/iPadOS real-device or Safari automation evidence is present in the inspected workflow. | **Not verified** | Real-device touch, viewport/keyboard, upload, download/share, storage and editor interaction acceptance is required under the mobile steps. |
| Chrome — Android | Blink | The workflow's Chromium viewport presets include a 390×844 mobile viewport, but that is a desktop Chromium emulation and not a real Android device. | **Responsive emulation only** | Real Android device acceptance is separately required by WS-MICRO-234. |
| Other mobile browsers | Varies | No evidence found in the inspected workflow. | **Not in initial target** | Add only if the owner explicitly expands the supported-browser policy. |

## Feature coverage to apply to each target browser

| Feature area | Required browser checks | Current evidence / limitation |
|---|---|---|
| App shell and navigation | Load app, route/sidebar navigation, no uncaught page errors, correct responsive layout. | Chromium rendered browser checks exist; other engines not verified. |
| Editor and controls | Select/edit content, toolbar actions, dialogs, keyboard focus order, visible focus, undo/redo. | Chromium focus-order script exists; cross-engine keyboard behavior is unverified. |
| Preview and generated output | Render HTML/CSS/JS in sandboxed iframe; internal/external links; forms; image assets; no parent-DOM access. | Chromium-only generated-output script exists. Firefox/WebKit sandbox behavior remains unverified. |
| Persistence | Local save/reload, cloud save/load and version restore; storage-denied and private-mode behavior. | Repository regression coverage exists, but cross-browser storage/runtime acceptance is not established by the inspected browser scripts. |
| Media and files | File picker, upload validation, image/font preview, ZIP export/download, extracted `file://` navigation. | Desktop Chrome ZIP test covers a narrow extracted-site path; other browsers and mobile file handling are unverified. |
| Blog and Store | Form controls, filtering, cart/checkout, owner workflows and responsive layouts. | Existing automated tests may cover application logic; this matrix does not treat Node tests as browser-engine verification. |
| Accessibility | Tab/Shift+Tab, focus visibility, dialogs, labels, announcements and touch targets. | Chromium rendered keyboard checks exist; Firefox, Safari and assistive-technology combinations remain unverified. |
| Performance | Initial load, editor readiness, interaction, layout shift and save feedback on representative hardware. | Existing performance review uses repository metrics/proxies; no cross-browser/device performance baseline is claimed. |

## Known compatibility-sensitive areas

1. **Browser-engine coverage:** React/Vite source and Node regression tests do not establish equivalent behavior across Blink, Gecko and WebKit.
2. **Generated-code sandbox:** `iframe[srcdoc]`, sandbox flags, opaque origins, CSP and cross-frame isolation must be checked independently in Firefox and Safari.
3. **Local ZIP output:** The existing test opens extracted output through desktop Chrome `file://`. Local-file URL rules and download UX can differ across browsers and mobile operating systems.
4. **Storage and recovery:** Local storage availability, quota/private-browsing behavior and storage exceptions need runtime checks per target browser.
5. **File and media APIs:** File picker, Blob/object URL, image decoding and download/share behavior need real browser and device verification.
6. **Responsive emulation:** Viewport resizing is useful layout coverage but is not proof of touch, mobile keyboard, browser chrome, orientation or real-device behavior.

## Repository evidence inspected

- `package.json`: React 19, Vite 6, Node test runner; no Browserslist or browser-support metadata.
- `vite.config.js`: React plugin and performance-budget plugin; no explicit build target override.
- `.github/workflows/website-studio-validation.yml`: installs Playwright, Chromium and Google Chrome; runs keyboard/focus, generated-output and ZIP local-open browser scripts.
- `scripts/website-studio-focus-order.browser.mjs`: launches Playwright Chromium and checks editor UI, publish states, page management and desktop/tablet/mobile viewport presets.
- `scripts/full-code-output.browser.mjs`: launches Chromium and checks generated HTML/CSS/JS, sandboxed iframe, navigation, form handling and image assets.
- `scripts/website-zip-local-open.browser.mjs`: launches desktop Chrome and checks extracted ZIP pages via `file://`, CSS, image, script and relative navigation.

## Acceptance and remaining work

**Matrix outcome: CREATED — runtime coverage PARTIAL.** Chrome/Chromium has the only browser-engine evidence in the inspected workflow, with branded Chrome used for the desktop ZIP path. Edge, Firefox and Safari are explicitly marked unverified. Mobile Safari and real Android Chrome require device acceptance; a mobile-sized Chromium viewport is not equivalent.

Before claiming full cross-browser compatibility, capture exact browser/OS versions and pass/fail evidence for each target row and feature area. Do not mark a browser passed based solely on shared engine lineage (for example Chrome does not prove Edge, and Chromium does not prove Safari or Firefox).

No Production/Preview deployment, live customer data access, D1/R2/Worker provisioning, account/billing change, paid service, secret access, main-branch change, PR merge, or unrelated project change was performed.
