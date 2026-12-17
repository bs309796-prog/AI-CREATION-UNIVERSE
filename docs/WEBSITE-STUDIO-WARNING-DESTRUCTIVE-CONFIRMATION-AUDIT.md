# Website Studio — Warning and Destructive Confirmation Audit

**Micro-step:** WS-MICRO-033  
**Date:** 17 December 2026  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Working branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** Source/test copy review only; no app source changed.

## Findings

1. **Global warning presentation:** Warnings are shown through the shared feedback component with `role="status"`, assertive live announcement, a warning severity label/style, and contextual recovery guidance. Errors use alert semantics. This gives users visible and announced feedback without exposing credentials.
2. **Destructive confirmation coverage:** Existing confirmations are present before high-impact actions including page/section deletion, cloud-project deletion, local saved-copy deletion, media removal, Blog/Store category deletion, Blog article deletion, Owner Inbox message deletion, product archive, COD payment marking, custom-domain removal/promotion, template replacement, and cloud/local version restore.
3. **Useful impact details:** Some dialogs explain retained data and side effects: cloud deletion distinguishes shared-hosted vs Pages hosting and local backups; category deletion explains articles/products remain but become uncategorized; archive explains existing orders retain product records; local-copy deletion says cloud copy and published website remain; domain removal explains the platform/Pages URL remains and DNS records may need cleanup; page deletion warns that sections are also deleted and recommends a backup.
4. **Short/ambiguous copy:** Permanent Blog article and Owner Inbox message deletion prompts only say the item will be deleted permanently; they do not explain whether recovery is possible or identify downstream impact. Media font removal copy is less explicit about any theme references than non-font media removal. The native browser confirm UI also cannot provide app-specific visual hierarchy or contextual links.
5. **Cancellation behavior:** Confirmation handlers return before starting the destructive request/mutation when the user cancels. Cloud-version and local-history restore cancellation additionally records a cancelled diagnostic; most other confirmations do not record a cancellation event.
6. **Prompt vs confirmation:** Page/project rename and local project selection use native prompts. They are input prompts, not destructive confirmations, and should remain distinct in acceptance testing.

## Existing test evidence

- `tests/website-studio-destructive-action-acceptance.test.js` verifies confirmations for high-impact deletion/archive actions, cloud deletion impact wording, media/category consequences, template replacement, Owner Inbox deletion, domain removal/promotion, COD payment marking, and page/section focus restoration.
- Coverage does not assert every individual confirmation string or every cancellation diagnostic. No tests were executed.

## Follow-up gaps

- Improve permanent article/message deletion copy with explicit permanence and recovery expectations.
- Clarify whether removing a custom font affects theme typography or fallback behavior.
- Add exact-resource and cancellation coverage for every confirmation in the next micro-step, without changing behavior until the target resource is verified.
- Consider a custom accessible confirmation component only if it can preserve keyboard/focus behavior and avoid regressing native confirmation safety.

## Completion boundary

**WS-MICRO-033 audit deliverable: complete.** This confirms source wording and existing assertions only; no live dialog/device acceptance is claimed and no source code changed.

No Production/main merge or deployment, Production D1 write, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was touched.

**Next micro-step:** WS-MICRO-034 — Verify confirmation dialogs identify the exact affected resource.