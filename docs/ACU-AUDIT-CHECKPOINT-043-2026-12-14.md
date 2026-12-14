# ACU Master Technical Audit — Checkpoint 043
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
Website renderer, Website Studio rendered-preview iframe, custom HTML preview sanitizer, Blog Markdown renderer/tests, Preview Access policy helper/tests.

## Confirmed positive controls
1. Website Studio rendered preview iframe uses `sandbox="allow-scripts"` only and `referrerPolicy="no-referrer"`; it does not grant allow-same-origin, forms, popups, or top-navigation. This is a meaningful isolation boundary for user custom code.
2. The simpler website renderer escapes HTML text/attributes, validates colors, rejects unsafe/credentialed URLs and traversal/encoded separators in navigation/image paths, and uses normalized schema. Tests cover common script text and unsafe-link cases.
3. Blog Markdown rendering uses DOM text nodes/textContent rather than assigning user-authored Markdown into innerHTML; external links use noopener/noreferrer; image URLs require credential-free HTTPS and use lazy loading/no-referrer. Tests are source-level assertions.
4. Preview custom HTML sanitizer removes scripts, embedded frames/objects, event handlers and unsafe URL schemes when DOMParser exists; fallback is regex-based and weaker. The final iframe sandbox remains defense in depth.
5. Preview Access policy helper/tests verify owner email policy and service-token policy identifiers/verification logic. No live Access login/session was performed.

## Risks / gaps
1. `allow-scripts` means custom JavaScript can execute inside the opaque-origin sandbox. This is isolated from parent origin by omission of allow-same-origin, but browser behavior, navigation/popups/downloads, resource loads and mobile interaction still need real-browser acceptance.
2. If DOMParser is unavailable, preview sanitizer falls back to regex-based stripping; regex sanitization is not equivalent to a full HTML parser. The sandbox mitigates but does not replace robust parsing. Test the fallback explicitly or fail closed.
3. Main renderer generates a fixed minimal site template; custom HTML is handled elsewhere. This renderer test does not cover the full editor preview path or all generated website page types.
4. Blog renderer tests inspect source strings and do not execute browser DOM, test malformed Markdown, DOM clobbering, accessibility announcement behavior or real XSS payloads.
5. No Content-Security-Policy or security header was proven from source/live response in this batch. Need identify Pages deployment header configuration and fetch live headers.
6. Preview Access service token/owner policy code was source-reviewed only; actual Cloudflare Access application/policies and owner mobile browser acceptance remain to be reconciled with account configuration.

## Safety
Read-only source/test review. No tests run, no browser login, no live requests, no Cloudflare policy changes, no deployment/config/secret/PR changes or spending. Production untouched; ₹0.

## Remaining
- Find and verify deployed security headers/CSP and live response headers.
- Review all remaining UI helpers/routes/tests, exact PR diffs and ancestry, D1 schemas/migrations and live binding mappings.
- Manual mobile/browser acceptance and roadmap completion traceability remain.
- Full audit remains NOT COMPLETE.
