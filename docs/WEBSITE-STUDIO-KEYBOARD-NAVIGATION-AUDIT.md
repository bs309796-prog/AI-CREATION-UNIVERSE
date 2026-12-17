# Website Studio — Keyboard-Only Navigation Audit

**Date:** 17 December 2026  
**Micro-step:** WS-MICRO-040 — Run keyboard-only navigation from app entry through all editor panels.  
**Status:** IN PROGRESS — runtime keyboard traversal not yet executed.  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Inspected branch:** `ws-micro-016-defect-origin-crosswalk`  
**Source:** `src/WebsiteStudio.jsx`, blob `fe59eb4e76d8b73be306e915bf2de1604562f383`.

## Static inspection completed

1. The workspace is rendered as a normal React document flow. The Quick Start, Tool Guide and diagnostics disclosures use native `<details>/<summary>`; the summaries have a 44px minimum height and are keyboard-operable by browser-native behavior.
2. The main toolbar actions are native `<button>` elements. Form controls use native `input`, `select` and `textarea` elements. The source contains no custom positive `tabIndex` values in the inspected workspace, so no authored positive tabindex order was found.
3. Hidden file inputs are paired with visible toolbar buttons that call their respective input refs' `.click()` methods. Keyboard traversal must verify that the visible trigger is reachable and that focus returns sensibly after file selection/cancellation.
4. Pages Manager includes native page-selection and reorder buttons. The Layers & Structure tree includes native expand/collapse, page selection, section selection and move buttons. Section selection documents Ctrl/Cmd+Space; source handlers implement that shortcut on the section buttons.
5. Page/section drag-and-drop containers are not themselves focusable, but visible keyboard alternatives exist: labelled Move page up/down and Move section up/down buttons.
6. Three explicit `onKeyDown` handlers were found in the component: bounded-number input Enter-to-commit, and Ctrl/Cmd+Space multi-select handlers in the layer tree and section manager.
7. The source includes a few focusable preview controls and preview forms; the rendered keyboard order and whether the preview's controls interfere with editor navigation cannot be established from static source alone.
8. No Playwright configuration or dedicated keyboard-navigation test file was found at the inspected branch paths. The repository's package scripts expose Node's test runner and Vite build; this alone is not evidence of an end-to-end browser keyboard pass.

## Runtime test still required

A real browser session must start at the Website Studio entry point and use only Tab, Shift+Tab, Enter, Space and arrow keys as appropriate. Record the focused control at each stage, verify visible focus, confirm all editor panels can be reached, confirm hidden file inputs are not unexpectedly tabbable, verify no focus loss/trap, and test keyboard page/section selection and reorder buttons. Repeat with a narrow viewport if the available browser permits.

## Current result

Static preparation completed; **WS-MICRO-040 remains IN PROGRESS** because an actual browser keyboard traversal was not available through the connected repository tools in this session. Do not mark this step complete or advance the authoritative pointer until runtime keyboard traversal evidence is recorded.

## Safety boundary

No application source/UI changes, tests, Preview or Production deployments, main merge, D1 operation, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource. Strict ₹0 preserved.


## Additional static review — 2026-12-17

A second pass inspected the complete current src/WebsiteStudio.jsx and src/studio/accessibility-css.js source:

9. The KEYBOARD_FOCUS_CSS rule (:focus-visible with a 3px outline) is interpolated into generated/published website HTML. It is not applied to the editor workspace's own style block. Do not count this generated-site rule as proof of editor focus visibility.
10. Two Section Manager / Layers section-selection buttons set an inline outline: none when the section is not selected (or when it is not the active selection). Inline styling can suppress the browser's default focus outline. This is a concrete focus-indicator risk and needs a workspace-level :focus-visible rule plus browser verification.
11. The Owner Key re-entry panel is the only role=dialog / aria-modal=true element found in the component. Static review did not find dialog-open focus placement, a focus trap, or focus restoration in the surrounding component code. This requires runtime keyboard testing and likely remediation; do not claim modal keyboard accessibility from the ARIA attributes alone.
12. Source includes deliberate programmatic focus return for the section manager after page/section changes, and a separate blog-editor cursor restoration after inserting image Markdown. These are useful targeted focus behaviors, but do not substitute for whole-workspace Tab-order testing.
13. The contact-preview honeypot input is intentionally tabIndex=-1 and placed off-screen with aria-hidden=true on its label; the only other explicit tabIndex values are -1 on the Pages Manager and Section Manager headings to permit programmatic focus. No positive tabIndex was found in the complete source scan.

## Updated result

The second pass adds two actionable accessibility risks: workspace focus visibility on section-selection controls, and focus management for the Owner Key modal. No code change was made in this audit-only continuation. WS-MICRO-040 remains IN PROGRESS: a real browser session is still required to record Tab/Shift+Tab order, visible focus, modal entry/exit behavior, file-picker focus return, and keyboard reorder/selection behavior.
