# WS-MICRO-147 — Duplicate project inbox ownership isolation acceptance

Date: 2026-12-26
Status: COMPLETE — isolated regression acceptance
Environment: in-memory D1 test doubles + branch Preview CI; no live inbox/project mutation

## Inbox tenant boundary verified

- [x] Added a two-project inbox test using separate Website IDs, Owner Keys, owner hashes, site names and message records.
- [x] Original Owner Key reads only the original site's inbox message.
- [x] Duplicate Owner Key reads only the duplicate site's inbox message.
- [x] Original Owner Key cannot read the duplicate inbox (HTTP 401).
- [x] Original Owner Key cannot mark a duplicate inbox message as read (HTTP 401).
- [x] Marking the original project's message as read changes only the original message; the duplicate message remains unread.
- [x] The test deliberately uses the same message row ID in both projects to verify every operation is scoped by both message ID and project ID, not by message ID alone.

## Account-linking boundary

- [x] Additional account API regression test verifies linking an existing cloud project to an ACU account preserves the separate Owner Inbox Owner Key boundary.
- [x] Account-linked cloud ownership does not silently replace, expose, or merge the contact-inbox Owner Key.
- [x] Inbox owner authentication continues to bind the presented Owner Key to the requested Website ID.

## CI validation

GitHub Actions run: **51985462468**  
Commit: `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`

- [x] **985/985 regression tests passed; 0 failed.**
- [x] Preview Access provisioner syntax check passed.
- [x] Vite production build passed.
- [x] Rendered Chromium keyboard/focus-order verification passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle, and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Completion and safety

**WS-MICRO-147: COMPLETE** for the project-scoped inbox ownership and message-operation isolation covered by the current account/project model. Tests use in-memory D1 doubles; no existing Preview inbox or customer message was read, changed, or deleted.

Production/main, Production D1, real customer inboxes, R2 assets, custom domains, paid services, and unrelated projects were not changed. PR #32 remains open, draft, and unmerged.
