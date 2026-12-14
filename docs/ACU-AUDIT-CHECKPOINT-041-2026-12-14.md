# ACU Master Technical Audit — Checkpoint 041
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
Active local project save/load/duplicate/delete, version-history append/restore, explicit private JSON backup, import, and relevant tests in `src/WebsiteStudio.jsx` and `tests/website-studio-autosave.test.js`.

## Confirmed findings
1. The Owner Key persistence exposure is broader than the two channels in Checkpoint 040. Local named project save writes raw `website` into `acu-website-projects`; local duplicate creates a fresh Owner Key and writes the duplicate object into the same localStorage record.
2. Local version history appends `previousVersion` as a full project object via `appendLocalVersionSnapshot`, then writes raw history JSON to `acu-website-history-<slug>`. History restore normalizes `entry.project` without an explicit credential scrub. A prior snapshot may therefore preserve Owner Key.
3. Explicit private JSON backup deliberately exports full project including Owner Key; UI explicitly warns it is private and must not be shared/publicly uploaded. This is an intentional recovery artifact, not the same as silent localStorage persistence. Keep explicit backup behavior unless product/security requirements change.
4. JSON import requires original project UUID and Owner Key, authenticates against cloud when possible, then restores the raw Owner Key into editor state. If cloud unavailable it permits local import but treats hosting/domain state cautiously. This is a deliberate recovery flow, but imported credentials must remain session-only after verification.
5. Existing autosave test explicitly asserts the entire project, including `ownerKey: "private-local-key"`, is written to localStorage. It also source-asserts that the helper is wired to active editor. This test currently codifies the unsafe behavior; update it alongside safe integration, not in isolation.
6. Current local named save, duplicate, history, cloud index, and current autosave paths all require migration to safe projections with a recoverable session-only Owner Key flow. Do not simply drop credentials from existing browser storage without a recovery design. Explicit private export/import remains supported.
7. The source test uses static string assertions for some UI flows; it does not execute a real browser or test actual browser storage security boundaries.

## Safety
Read-only source/test inspection. No tests run, no browser storage accessed, no file edits on source branch, no cloud/database/config/deploy changes or spending.

## Remaining
- Inspect ZIP export/import credential handling and all public/published output paths.
- Review renderer/public bundle, CSP/security headers, all remaining route handlers/tests and PRs.
- Reconcile actual Preview/Production bindings and D1 migration history, then manual browser/mobile acceptance.
- Full audit remains NOT COMPLETE.
