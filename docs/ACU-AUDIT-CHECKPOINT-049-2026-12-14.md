# ACU Audit Checkpoint 049 — Frontend test evidence and API surface inventory
Date: 2026-12-14
Scope: Read-only GitHub tree inspection and targeted test-file review on `website-studio-step1-editor-accessibility`.

## Tree inventory
- `functions/api/` root contains shared helpers and API route groups: account, billing, contact-inbox, plus cloud-project, contact-submit, custom-domain, generate, media, preview-health, publish-shared-website, publish-website, rollback-shared-website, shared-domain, website-blog and website-store.
- `tests/` directory listing contains 76 test files in this feature branch snapshot. Categories include API/auth/quota, Cloud Project/Owner Key, Preview isolation/access, publish/rollback, Blog/Store, import/rendering, accessibility and editor interactions.
- A literal-string scan of active `src/WebsiteStudio.jsx` found 15 distinct API path templates/strings, including Store, Blog, contact submit/inbox, generation, cloud project, shared domain, Pages publish, shared publish/rollback and custom domain. This is an inventory aid, not yet a complete handler-to-route contract matrix.

## Test-quality observations
1. `tests/website-studio-editor-interactions.test.js` tests pure helper behavior (bounded integer normalization and section-selection state), not browser pointer/touch interaction.
2. `tests/website-studio-touch-targets.test.js` reads CSS and asserts 44px mobile target declarations. It does not measure rendered target dimensions or hit-testing on a device/browser.
3. `tests/website-studio-destructive-action-acceptance.test.js` reads `WebsiteStudio.jsx` source and checks handler text/confirmation patterns. It is static source inspection, not an interactive acceptance test.
4. `tests/website-studio-autosave.test.js` unit-tests storage helpers and explicitly asserts that autosave writes the complete project object including `ownerKey`; it also checks active editor wiring. This is a direct regression guard for the credential persistence behavior, not a safe session-only guarantee.
5. `tests/owner-credential-persistence.test.js` tests the credential-stripping helper in isolation. It does not prove the active autosave/local-project/history writers call that helper. Checkpoints 047–048 record active paths that still persist or send the key.

## Current conclusions
- CI's 688/688 pass count is meaningful for automated tests, but the above examples show that portions of mobile/editor acceptance are unit/static source assertions rather than real browser/mobile validation.
- The test suite has dedicated files for many feature areas; this does not establish live Cloudflare, D1, R2, real provider, browser DOM/XSS or Android download behavior.
- API endpoint-to-test traceability remains open; this checkpoint records inventory, not full coverage mapping.

## Verification and limits
- Read-only repository tree and source/test fetches only. No test command executed.
- No live API, browser, mobile device or Cloudflare setting changed.
- No Production/D1 writes, deployments, merges, secrets, DNS or paid resources touched; ₹0.
- Full audit remains INCOMPLETE. Continue with route/test matrix, exact PR/CI review, deployment/binding/schema reconciliation, security headers and manual acceptance.
