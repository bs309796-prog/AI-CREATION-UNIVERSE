# WS-MICRO-194 — ZIP relative paths and desktop Chrome local-open acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE — automated desktop Chrome for Testing

## Desktop local-open checks
- Added `scripts/website-zip-local-open.browser.mjs`. It creates a multipage JSZip fixture using the same `getWebsitePageFileName` and `getWebsitePageHref` helpers as Website Studio, extracts the archive to a temporary folder, and opens the extracted `index.html` through a local `file://` URL in desktop Google Chrome for Testing.
- Chrome verified the first page renders, inline CSS applies, embedded image data loads, local JavaScript executes, relative navigation opens `about-us.html`, and the return link opens `index.html`.
- The workflow now installs Google Chrome for Testing and runs this check as a separate CI step after Chromium installation.
- Temporary extracted files are removed after the browser test.

## CI evidence
- Exact tested feature-branch HEAD: `ee2ee07e7cd2d6475585bd00d7640836a0de74ab`.
- GitHub Actions push run `52537990735`: SUCCESS.
- GitHub Actions PR run `52538002909`: SUCCESS.
- Regression tests: **1100 passed, 0 failed, 0 skipped**.
- Vite production build, keyboard focus, generated-code Chromium checks, desktop Google Chrome ZIP local-open check, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- Verified in automated desktop Google Chrome for Testing on the CI runner, not on the owner's personal computer.
- Android extraction/local-open is not covered here and remains Step 195.
- No Production/main merge/deploy, paid resource, customer data, DNS or Nexus eSports change.

**Next sequential task:** WS-MICRO-195 — verify ZIP extraction and local-open behavior on Android Chrome.
