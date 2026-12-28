# WS-MICRO-167 — Prompt History and Reusable Prompts

Date: 2026-12-28
Repository: `bs309796-prog/AI-CREATION-UNIVERSE`
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `a31f002b9e68dc76472962173739a82c1314d8e0`

## Delivered
- Added a versioned, bounded prompt-library model in `src/studio/prompt-library.js`.
- Prompt history is **off by default** and records prompts only after the user opts in.
- When enabled, history stores prompt text, mode and timestamp in browser localStorage only; it is not sent to ACU servers as history telemetry.
- History supports 7-, 30- and 90-day retention, automatic expiry pruning, de-duplication, a 20-entry cap and a Clear History action.
- Turning history off clears saved history.
- Reusable prompts are saved only after the user enters a name and presses **Save Current Prompt**. They are capped at 20 and can be loaded into the editor or deleted individually.
- Reusable prompts remain on the device until deleted; no background sync or cloud storage is used.
- The UI warns users not to store passwords, API keys or customer secrets. Storage failures are handled with a visible notice and prompts remain usable in the current session.
- History tracking is wired to website generation, website revision, selected page/section editing, code generation and AI quality review. The quality review records its actual fixed review prompt.

## Automated evidence
- Added six pure-model tests for opt-in behavior, de-duplication, retention, clear-on-disable, reusable prompt save/delete, caps and malformed stored data.
- Added five UI regression tests for local-only storage, opt-in/retention controls, workflow tracking, reusable prompt save/use/delete and privacy warnings.
- Exact tested HEAD: `a31f002b9e68dc76472962173739a82c1314d8e0`.
- GitHub Actions push run `52257254334`: SUCCESS; Preview smoke PASS.
- GitHub Actions PR run `52257260344`: SUCCESS; Preview smoke SKIPPED by workflow condition.
- Regression tests: **1036/1036 passed**, 0 failed, 0 skipped.
- Vite production build: PASS.
- Existing Chromium keyboard/focus, generated-code runtime, and generation progress/cancel/retry checks: PASS.

## Boundaries
- Prompt history/reusable prompts remain browser-local and are not synchronized to the account or cloud.
- No Production/main merge/deployment, Production D1/customer writes, paid service, credential change or Nexus eSports change.

## Status
**WS-MICRO-167 implementation and exact-head automated validation: COMPLETE.**
