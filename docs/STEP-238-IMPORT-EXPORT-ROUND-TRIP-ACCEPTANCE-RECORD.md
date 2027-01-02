# WS-MICRO-238 — Complete import/export round-trip acceptance

**Date:** 2027-01-02  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Feature branch:** `ws-micro-140-account-session-recovery`  
**Status:** PARTIAL — existing automated coverage confirms important import/export components, but a single end-to-end Website Studio export → download → re-import → compare workflow has not been demonstrated in this acceptance record.  
**Production:** untouched. PR #32 remains Draft and Unmerged.

## Evidence inspected

- `src/WebsiteStudio.jsx`: ZIP export builds every website page using the offline-page builder, adds sitemap/robots and editable source files, blocks export when the audit finds private credentials, and downloads the archive. ZIP import parses and validates the selected archive before applying the imported project; failed imports do not replace the active project.
- `src/studio/zip-import.js`: validates archive paths, duplicate names, symlinks, supported file types, per-file/total sizes and CRC; resolves local assets safely; restores ACU multi-page manifests and rejects generic multi-HTML archives without a valid manifest.
- `tests/zip-import.test.js`: covers archive validation, unsafe paths, integrity and asset handling, plus ACU multi-page manifest restoration and rejection of invalid/mismatched manifests.
- `tests/website-multipage-zip-export.test.js`: checks multi-page export filenames/navigation, SEO files, editable source, React source, embedded media/fonts, offline navigation and credential blocking.
- `tests/website-studio-import-preview.test.js`: checks successful ZIP/folder import preview routing and that failed/cancelled imports preserve the active project/history.
- `tests/zip-download.test.js`: checks download anchor attachment, click, cleanup scheduling and object-URL revocation.
- `scripts/website-zip-local-open.browser.mjs`: creates and extracts a multi-page ZIP fixture, then verifies local-file navigation, CSS, embedded image and JavaScript in desktop Chrome.
- Earlier acceptance record `docs/STEP-198-MULTI-PAGE-ZIP-ROUND-TRIP-ACCEPTANCE.md` records successful CI for multi-page manifest restoration and related regression tests. `docs/STEP-194-DESKTOP-CHROME-ZIP-LOCAL-OPEN-ACCEPTANCE.md` records desktop Chrome local-open verification.

## Remaining acceptance gaps

1. The inspected tests do not establish that a real ZIP Blob produced by the current Website Studio export handler is passed directly into the current ZIP importer and then compared page-by-page against the original project in one end-to-end test.
2. No current-session Android Chrome export/download → Files extraction → re-import evidence was available.
3. No fresh CI run for this documentation commit is claimed here.

## Safety boundary

No production deployment, merge, main-branch update, production database mutation, paid resource, secret access, customer data change, unrelated repository or Nexus eSports change was performed.

**Next sequential task:** WS-MICRO-239 — Run Blog CMS end-to-end acceptance using isolated data.
