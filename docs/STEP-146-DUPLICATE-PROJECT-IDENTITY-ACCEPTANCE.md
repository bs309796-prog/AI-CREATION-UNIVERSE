# WS-MICRO-146 — Duplicate project identity and Owner Key lineage acceptance

Date: 2026-12-26
Status: COMPLETE — source and isolated regression acceptance
Environment: branch Preview CI + in-memory D1 test doubles; no live project mutation

## Identity generation

- [x] Extracted project identity creation into `src/studio/website-project-identity.js` so secure generation is directly testable.
- [x] New Website IDs use `crypto.randomUUID()`; the helper fails closed when the browser cryptographic API is unavailable.
- [x] New Owner Keys use 32 cryptographically random bytes (256 bits), encoded as a 43-character URL-safe base64 string; the helper fails closed when `crypto.getRandomValues` is unavailable.
- [x] Added unit tests that request two IDs and two keys, verify they are distinct, verify the Owner Key format, and verify secure-crypto absence is rejected.

## Duplicate action review

- [x] Cloud duplicate action generates a new Website ID and Owner Key before creating a separate cloud project.
- [x] Local duplicate action generates a new Website ID and Owner Key, stores the credential only in the browser session vault, and persists a sanitized project record without the raw Owner Key.
- [x] Both duplicate paths clear `publishedUrl`, custom domain, and shared-domain bindings so a duplicate cannot impersonate the original published website.
- [x] Cloud duplicate creates a new version-1 project and resets editor history to the duplicate project.

## Isolated D1 regression evidence

Existing test `duplicated cloud projects keep independent IDs, Owner Keys, inbox ownership and version histories` in `tests/cloud-project.test.js` uses a fresh in-memory D1 test double and verifies:

1. Original and duplicate are saved as separate project rows with separate Website IDs.
2. Each has an independent Owner Key hash; the original hash remains unchanged.
3. The contact-inbox owner hash is independent for the duplicate.
4. Each project starts with its own version-1 snapshot and can be loaded only with its corresponding Owner Key.
5. The raw Owner Key is absent from stored cloud project JSON.

New tests in `tests/website-studio-project-identity.test.js` cover secure ID/key generation and both cloud/local duplicate handlers.

No existing Preview project was duplicated or changed during the drill.

## CI validation

GitHub Actions run: **51985178845**  
Commit: `000fe2e57654283eae07de2e18cf574fd9a6f6bd`

- [x] **982/982 regression tests passed; 0 failed.**
- [x] Preview Access provisioner syntax check passed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/focus-order verification passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle, and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

The same exact-head run also includes the ongoing session-only Owner Key persistence hardening; the new Step 146 tests passed in that run.

## Completion and safety

**WS-MICRO-146: COMPLETE** for secure duplicate identity generation, independent Owner Key lineage, and isolated cloud-project duplication behavior. This acceptance is based on code review and automated isolated tests, not a live mutation of an existing Preview project.

Production/main, Production D1, real customer projects, R2 assets, custom domains, paid services, and unrelated projects were not changed. PR #32 remains open, draft, and unmerged.
