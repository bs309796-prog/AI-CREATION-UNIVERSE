# Website Studio — Exact Resource in Confirmation Dialogs Audit

**Micro-step:** WS-MICRO-034  
**Date:** 17 December 2026  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Working branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** Read-only confirmation-copy audit; no source changes.

## Findings

**Resource identity is inconsistent.** Some confirmations identify the exact target; others rely on the currently selected row/panel and use generic wording.

| Action | Confirmation identifies target? | Finding |
|---|---|---|
| Delete local saved project | Yes | Includes the saved project name and clarifies cloud/published copies remain. |
| Remove media asset | Yes | Includes asset/font name; non-font copy also reports managed reference count. |
| Remove custom domain / make primary | Yes | Includes the domain name and relevant DNS/TLS consequence. |
| Restore cloud/local version | Partial | Version number is shown, but no timestamp or project name in the dialog. |
| Delete page / section | No | Says “this page/section”; does not include page title or section title. |
| Delete cloud project | No | Says “this cloud project”; does not include project name or website ID. |
| Delete Blog/Store category | No | Says “this category”; does not include category name. |
| Delete Blog article | No | Says “this article”; does not include article title. |
| Archive Store product | No | Says “this product”; does not include product name/SKU. |
| Mark COD payment collected | No | Does not identify order number/customer/amount. |
| Delete Owner Inbox message | No | Does not identify sender/subject/date or another safe short label. |
| Apply template | No | Does not identify selected template name. |
| Restore shared release | No | Says “this website release”; does not include release identifier/date. |
| Duplicate cloud project | Partial | Explains it creates a separate copy, but does not identify the source project by name. |

## Existing test coverage

`tests/website-studio-destructive-action-acceptance.test.js` verifies confirmation presence and several consequence descriptions, but does not assert exact target names for the generic prompts above. Tests were inspected, not executed.

## Recommended follow-up

- Before showing each confirmation, resolve the current target record and include a safe human-readable label (page/section/category/article/product/order/message/template/release/project).
- For customer messages, avoid exposing full email/phone in confirmation; use a safe truncated sender/subject/date label.
- Ensure the displayed target is the same ID passed to the mutation request, preventing selection drift.
- Add regression tests asserting target labels and mutation IDs match.

## Completion boundary

**WS-MICRO-034 audit deliverable: complete.** Multiple confirmation dialogs currently do not name the exact affected resource; this gap is documented for a later targeted implementation. No source changes or runtime/device acceptance claimed.

No Production/main merge or deployment, Production D1 write, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was touched.

**Next micro-step:** WS-MICRO-035 — Verify cancel actions preserve data and do not partially mutate state.