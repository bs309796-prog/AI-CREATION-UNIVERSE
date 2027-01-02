# Step 234 — Android Real-Device Acceptance Record

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Android real-device acceptance for Website Studio core flows and Website ZIP export. This is an evidence review and a safe test procedure; it does not claim a physical Android test was executed.

## Acceptance matrix

| Android flow | Existing repository evidence | Result |
|---|---|---|
| Narrow mobile layout | `scripts/website-studio-focus-order.browser.mjs` checks 320px layout overflow, toolbar bounds and mobile reorder controls. | **Automated viewport emulation present; not a physical Android run** |
| Touch targets | The script audits visible toolbar/page/layer/section controls against 44×44 CSS-pixel minimums. | **Automated Chromium geometry assertion present; not real-device touch evidence** |
| Touch editor interaction | A Playwright context uses 390×844, `isMobile: true` and `hasTouch: true`; it taps mobile preview mode, a visual-canvas section, rendered preview and returns to visual editor. | **Touch emulation present; not Android Chrome/WebView evidence** |
| Core page editing | Page add/rename/duplicate/reorder/delete and section operations are exercised in the browser suite, but the documented page-management journey is not established on a physical Android device. | **Automated browser coverage only** |
| Media library and upload | Media library logic and UI are covered by source/unit tests; the inspected mobile touch journey does not open the Android system file picker or upload a photo from Files/Gallery. | **Android media-picker/upload not verified** |
| Export Website ZIP from editor | The browser suite clicks the editor's Export Website ZIP button and inspects the resulting archive in Playwright. | **Automated desktop-browser export path present; Android download flow not verified** |
| Extract ZIP in Android Files | No test evidence shows an archive downloaded to Android, extracted with Files, or opened in Chrome. | **Not verified** |
| Open extracted multi-page site | `scripts/website-zip-local-open.browser.mjs` opens an extracted fixture through desktop Chrome `file://`, checks CSS, embedded image, JavaScript and relative navigation. It is not Android Chrome. | **Desktop Chrome fixture only** |
| Browser errors and recovery | Existing scripts collect selected browser errors and check UI outcomes. No Android-specific crash, background/resume, download interruption or storage-permission evidence was found. | **Not verified on Android** |

## Evidence inspected

- `scripts/website-studio-focus-order.browser.mjs`
  - 320px narrow-layout overflow and control-bound checks.
  - 44×44 CSS-pixel touch-target audit for visible editor controls.
  - Playwright mobile/touch emulation at 390×844.
  - Touch taps for mobile preview preset, visual canvas section selection, rendered preview and return to visual editor.
  - Editor ZIP export is initiated in the desktop Playwright page and the downloaded archive is inspected by the test.
- `scripts/website-zip-local-open.browser.mjs`
  - Creates and extracts a multi-page fixture archive.
  - Opens `index.html` using desktop Chrome `file://`.
  - Verifies inline CSS, embedded image decoding, local JavaScript and relative navigation between pages.
- `src/WebsiteStudio.jsx`
  - Exposes `Export Website ZIP`, `Import Website ZIP`, `Media Library`, `Upload to Media Library` and section media upload controls.
- `tests/website-studio-media-library.test.js`
  - Covers media normalization, validation, limits, metadata, reuse and cleanup logic; does not prove Android file-picker behavior.

## Physical Android test still required

Use a disposable project with non-sensitive sample content. On an actual Android phone/tablet, record device model, Android version, Chrome version, date and pass/fail for each item:

1. Open the Website Studio URL in Chrome and enter Website Studio. Confirm the toolbar and editor fit portrait mode; rotate to landscape and back.
2. Add a page, rename it, select a section, edit its title/text, and use undo/redo. Confirm controls remain tappable and no horizontal page overflow appears.
3. Open Media Library, search/filter assets, and select an item. Use the Android file picker to upload a small test image from Files or Gallery; verify preview, alt text/name editing and reuse in a section.
4. Export Website ZIP from the editor. Confirm Chrome completes the download and the ZIP appears in Downloads.
5. Open Android Files → Downloads, extract the ZIP, then open the extracted `index.html` in Chrome. If Android offers an app chooser, select Chrome.
6. Verify the home page, styling, images and JavaScript. Follow a link to another exported page and back to Home.
7. Repeat after rotating the device. Check scrolling, keyboard overlap, back navigation and any download/file permission prompt.
8. Record any error text and sanitized screenshots. Do not share Owner Keys, account tokens, private project content or personal data.

If the Android file manager or Chrome refuses to open local HTML, record the exact message and Android/Chrome versions. Do not infer that desktop Chrome success proves Android local-file support.

## Acceptance outcome

**PARTIAL — meaningful mobile viewport/touch emulation and desktop ZIP export/open coverage exist, but Android real-device acceptance is not evidenced.** This step remains open until the physical Android editor, media picker/upload, ZIP download, extraction and local Chrome navigation journey is performed and recorded. Do not mark this step complete based on Playwright device emulation.

No Production/Preview deployment, live customer data access, D1/R2/Worker provisioning, account/billing change, paid service, secret access, main-branch change, PR merge, or unrelated project change was performed.
