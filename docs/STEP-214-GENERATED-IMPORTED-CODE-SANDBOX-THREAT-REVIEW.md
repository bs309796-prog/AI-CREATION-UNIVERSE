# WS-MICRO-214 — Generated and imported code sandbox threat review

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Review baseline:** `92df899d557f570ebf3e86cd6edd368175893480`

## Scope and threat model

Reviewed the Website Studio generated-code preview boundary and the HTML/ZIP import paths. Treat imported HTML, CSS, URLs, archive paths, media references and user-authored scripts as untrusted input. The review is limited to the editor preview and import pipeline; it does not certify arbitrary custom code as safe for public hosting.

## Existing controls and regression evidence

- Generated-code input is bounded by per-field size limits; preview sanitization removes scripts, frames, objects, embeds, base elements and meta refresh.
- Preview CSP blocks external scripts, network connections, form submission, nested frames and object content. The preview iframe uses an opaque origin with `sandbox="allow-scripts"` only; it does not receive same-origin, form, popup or top-navigation privileges.
- Preview message handling checks the exact iframe source and resolves page identifiers against the active project.
- HTML import removes executable containers, event-handler attributes, `srcdoc`, `srcset`, `ping`, `xlink:href`, nonce/integrity attributes and form action targets. Imported forms are disabled until explicitly reconnected.
- Imported links and media are passed through URL allow-lists; credentialed HTTPS URLs and unsafe schemes are rejected. External HTTPS stylesheets are retained with a warning for review.
- ZIP import rejects traversal, encoded separators, absolute paths, symbolic links, duplicate paths, unsupported file types and oversized archives/files/entry counts. CSS references are normalized and restricted to portable assets.
- Existing tests: `tests/imported-form-safety.test.js`, `tests/html-import-assets.test.js`, `tests/zip-import.test.js`, `tests/website-studio-import-preview.test.js`, plus the Step 171 preview sandbox regression suite.

## Review findings and limitations

- The preview is a review sandbox, not a security guarantee for a published site. The owner remains responsible for reviewing custom JavaScript/React before publishing.
- External visual resources such as HTTPS images, fonts and stylesheets may still be loaded where explicitly allowed; their providers can observe requests.
- Imported forms are intentionally disabled and require an explicit trusted backend integration before they can submit data.
- ZIP archive checks are defensive client-side import validation; they do not replace server-side validation for any future upload endpoint.
- This review does not include live penetration testing against Production or third-party hosted sites.

## CI evidence

- Baseline push run `53276116180` — SUCCESS.
- Regression tests, production build, public-artifact credential scan, Chromium preview/browser checks, desktop Chrome ZIP navigation and Cloudflare Preview smoke test all passed.
- No Production deployment, Production D1/customer data access, merge, paid service or unrelated project changes were performed.

**Conclusion:** The reviewed preview and import controls have automated regression evidence. Step 214 is accepted for the isolated editor-preview/import threat boundary, with the stated external-resource and published-custom-code limitations.
