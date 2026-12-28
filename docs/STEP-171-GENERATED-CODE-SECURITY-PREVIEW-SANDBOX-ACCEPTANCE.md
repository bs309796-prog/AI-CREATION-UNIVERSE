# WS-MICRO-171 — Generated Code Security Validation and Preview Sandbox Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `3389ba92fb342eb74dabe61cd7c536b9b916c4e4`

## Security controls verified and strengthened
- The generated-code API requires non-empty string source fields and enforces per-field size bounds: HTML 100 KB, CSS 100 KB, JavaScript 50 KB and React 100 KB.
- Rendered Website Studio preview continues to withhold custom JavaScript and live API/auth integrations. Custom HTML is sanitized before preview: scripts, frames, objects, embeds, base elements and meta refresh/http-equiv elements are removed; event-handler attributes, srcdoc and form-action attributes are removed; forms are disabled and their submission targets removed.
- Preview link filtering blocks javascript:, data:, vbscript:, file: and blob: URLs. Safe image data URLs remain permitted for image sources.
- Preview Content Security Policy now restricts scripts to the required inline editor navigation script only; external scripts are not permitted. connect-src, form-action, frame-src and object-src are none; base-uri is none. External image/font/CSS resources remain permitted for visual fidelity.
- The rendered preview iframe retains sandbox=`allow-scripts` only, without allow-same-origin, allow-forms, allow-popups or top-navigation permissions, and uses no-referrer. Parent navigation accepts messages only from the exact preview iframe and resolves page IDs against the current project.
- Added regression tests for CSP restrictions, opaque-origin iframe sandbox privileges, parent message source validation, sanitizer removal of redirect/base content and unsafe link schemes.

## Verification
- GitHub Actions push run: [52280158204](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52280158204) — SUCCESS.
- GitHub Actions PR run: [52280151410](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52280151410) — SUCCESS.
- Regression tests: **1047 passed, 0 failed** in both runs.
- Vite production build: passed in both runs.
- Chromium rendered keyboard focus order: passed in both runs.
- Generated HTML/CSS/JavaScript runtime verification: passed in both runs.
- Generation progress, cancellation and retry in Chromium: passed in both runs.
- Cloudflare Preview smoke test: passed in PR run; skipped by workflow condition in push run.

## Boundaries and limitations
- These controls isolate the editor preview; they do not certify arbitrary custom JavaScript as safe for a published website. Custom JavaScript/React must be reviewed and tested by the site owner before publishing. External visual resources (images, fonts and CSS) remain allowed in preview.
- No Production/main merge or deployment, no Production D1/customer writes, no paid resources, no credential changes and no Nexus eSports changes. Full manual/device/end-to-end acceptance remains deferred until all 271 micro-steps are implemented. WS-MICRO-155 remains deferred; no live provider request was made.

## Result
WS-MICRO-171 is VERIFIED COMPLETE based on the implementation and CI evidence above.
