# WS-MICRO-177 — Immutable Release History and Rollback Acceptance

Date: 2026-12-28
Feature branch: `ws-micro-140-account-session-recovery`
Exact tested HEAD: `e922e8105b108ef096b08a5c6539f5be240f77dc`

## Immutable release history
- Added a publish test with an existing release and existing R2 objects. A new publish receives a different release UUID and writes new objects only under `sites/{projectId}/releases/{newReleaseId}/...`.
- Verified the previous release's R2 objects remain unchanged, the previous published release is archived, and the new release becomes the active pointer through the D1 batch.
- Release history listing now has assertions for currentReleaseId, the active published row, the archived previous row and its archived timestamp.

## Rollback behavior
- Extended rollback tests to verify the selected archived release becomes the active pointer after the atomic D1 batch.
- Rollback performs only R2 `head` checks; it does not put/delete release assets and does not update the immutable `manifest_json`.
- Verified the release history UI distinguishes Active release from Previous release, disables Restore for the current release, asks for confirmation before rollback, posts the Owner Key in the request body, and reloads history after restore.

## Verification
- GitHub Actions push run: [52284535390](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52284535390) — SUCCESS.
- GitHub Actions PR run: [52284542887](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/52284542887) — SUCCESS.
- Regression tests: **1053 passed, 0 failed** in both runs.
- Vite production build: passed in both runs.
- Chromium keyboard focus, generated-code runtime, generation progress/cancellation/retry and Preview smoke: passed in push run; Preview smoke skipped by workflow condition in PR run.

## Boundaries
Release history, D1 and R2 behavior were tested with isolated mock fixtures. No live shared-hosting activation, real R2 mutation, Production/main merge/deployment, Production D1/customer writes, paid resources, real credentials or Nexus changes.

## Result
WS-MICRO-177 is VERIFIED COMPLETE based on the immutable release and rollback test evidence above.
