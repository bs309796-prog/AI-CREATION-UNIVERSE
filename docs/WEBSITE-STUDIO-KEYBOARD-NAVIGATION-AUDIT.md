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


## Correction and remediation checkpoint — 2026-12-17

A cross-branch comparison with the active feature branch `website-studio-step1-editor-accessibility` identified that the earlier supplemental note overstated the focus-style gap. `src/style.css` already contains `button:focus-visible`, `textarea:focus-visible`, `input:focus-visible`, and `select:focus-visible` rules with a 2px cyan outline and 3px offset. Therefore it is incorrect to state that the editor workspace has no focus-visible styling. However, the section-selection buttons use an inline conditional `outline` value (including `none` when not active); inline styling can override the global stylesheet. The actual issue is this narrower override risk.

Remediation committed to the active feature branch `website-studio-step1-editor-accessibility`:
- Commit `6584396b5e79ecb0b2f6334aff95caa2d645b122`: added a workspace-scoped `:focus-visible` outline with `!important` so keyboard focus remains visible even when section buttons carry inline outline styles.
- Added Owner Key dialog/input/return-focus refs; opening the dialog focuses the Owner Key input; Tab and Shift+Tab are constrained to enabled dialog controls; closing restores focus to the previously focused connected element.
- Commit `a3bafb0f1148d82b143948a07b463d31e36dca00`: added source-contract regression tests in `tests/website-studio-keyboard-focus.test.js` for the workspace focus override, initial dialog focus, Tab trap, and focus restoration.

The earlier static observation that the dialog had no focus placement/trap/restore remains accurate for the pre-fix source. It is now remediated in the feature branch, but source-contract tests are not browser interaction tests. Real Tab/Shift+Tab traversal, focus cycling, dialog close/restore, file-picker return focus, and all editor panels still require browser/device evidence. Do not mark WS-MICRO-040 DONE yet.


## CI verification checkpoint — 2026-12-17

Feature branch `website-studio-step1-editor-accessibility` now contains the focus remediation and four focused source-contract tests. GitHub Actions workflow `Website Studio feature branch validation`, run #2906 (`50086961468`), on commit `a3bafb0f1148d82b143948a07b463d31e36dca00` completed SUCCESS. Its `test-and-build` job reports successful dependency installation, regression tests, production asset build, and authenticated Cloudflare Preview smoke test. The exact source and new test file were fetched back from GitHub after the commits. This verifies automated regression/build and the existing deployed Preview smoke endpoint only; it does not simulate Tab/Shift+Tab, browser focus cycling, screen-reader behavior, file-picker return focus, or manual interaction across all editor panels. WS-MICRO-040 remains IN PROGRESS pending those runtime keyboard observations.


## Preview section keyboard-selection remediation — 2026-12-17

A further source scan found one non-native click target in the editor Preview: rendered website `<section>` elements selected the active section on click but were not in the keyboard tab order. The Layers and Structure panel already offered a keyboard-operable alternative, but the Preview selection affordance itself was incomplete. Feature branch `website-studio-step1-editor-accessibility` commit `eb8621502165d1b5abc3aeb01752bc6009d139bd` now gives Preview sections `tabIndex={0}`, a dynamic accessible name, and Enter/Space selection. The key handler acts only when the section itself is the event target, so Enter/Space on nested links/buttons is not intercepted. The page-wide static scan found no positive `tabIndex` values; existing programmatic `-1` values remain.

A pre-existing test in `tests/website-studio-multi-selection.test.js` asserted the old exact JSX opening tag and failed after the new attributes were added. Its expectation was updated to assert the keyboard-enabled section and retained click selection. Latest validation run #2910 (`50088254506`) on commit `f88d55cd82a718eda85067442236a4488e0eb571`; workflow `Website Studio feature branch validation` completed SUCCESS, including regression tests, production asset build, and authenticated Cloudflare Preview smoke test. The earlier run #2906 (`50086961468`) validated the Owner Key focus changes. These CI checks do not substitute for manual browser Tab/Shift+Tab traversal or assistive-technology review. WS-MICRO-040 remains IN PROGRESS pending runtime keyboard evidence.


## Drag-and-drop keyboard alternative source checkpoint — 2026-12-17

A focused source scan of `src/WebsiteStudio.jsx` located two draggable row types: Pages Manager page rows and Layers/Structure section rows. Both retain native keyboard-operable action buttons alongside drag handlers: page rows expose labelled Move page up/down controls; section rows expose labelled Move section up/down controls. The UI help text explicitly describes these as keyboard/touch-friendly alternatives. This confirms the source offers a non-drag reorder route; it does not prove the controls work in a live browser or that focus order is usable. The Layers section selection controls also use native buttons and advertise Ctrl+Space / Meta+Space for multi-selection. No `role="button"` custom widgets or pointer-down-only handlers were found in the inspected component. Runtime verification of reorder actions and focus order remains outstanding; WS-MICRO-040 remains IN PROGRESS.


## Keyboard reorder regression-test checkpoint — 2026-12-17

Added source-contract regression tests for keyboard alternatives to drag-and-drop in Pages Manager and Layers/Structure. The first CI run exposed assertion mismatches (including handler arguments and Hindi punctuation); these were corrected. Final GitHub Actions run #50089888551 on commit `2261c713ff85f5c6c3eaec3cd993a6b407fa6887` succeeded: 696 tests passed, 0 failed; Vite production build succeeded; isolated Cloudflare Preview smoke test passed (app shell, built bundle, Preview D1 health HTTP 200). This is automated source/build/API-health evidence, not a manual browser keyboard traversal test. Actual Tab/Shift+Tab focus order, reorder interaction, dialog/file-picker focus behavior, and assistive-technology checks remain pending. WS-MICRO-040 remains IN PROGRESS.


## Reorder-button accessible guidance follow-up — 2026-12-17

A focused review found that the Move up buttons referenced the keyboard/touch reorder guidance, but the corresponding Move down buttons did not. Added the same `aria-describedby` guidance reference to both Page Move down and Section Move down buttons. Added two regression tests to verify all four up/down controls reference their respective help text. GitHub Actions run #50090236844 on commit `2985571d2a5034766b337b3c96f9b910b50d5d84` succeeded: 698 tests passed, 0 failed; production build passed; isolated Cloudflare Preview smoke passed, including Preview D1 health HTTP 200. This automated validation does not verify actual rendered keyboard traversal, focus order, or screen-reader output. WS-MICRO-040 remains IN PROGRESS.


## Remaining manual acceptance checklist — WS-MICRO-040

The source review and CI do not establish the real browser tab sequence. Complete this checklist in a real browser with a physical/Bluetooth keyboard before marking the step VERIFIED:

1. Open the app and enter Website Studio using only Tab/Shift+Tab and Enter/Space; confirm the visible focus indicator is always apparent and no focus disappears.
2. Traverse Quick Start, Tool Guide, diagnostics, toolbar actions, save/load/import/export controls, Media Library, and every visible editor panel in DOM order; confirm collapsed disclosures do not expose hidden descendants to Tab.
3. Open Pages Manager and Layers/Structure; use the page/section select controls and Move up/Move down buttons without a pointer; verify disabled boundary controls are skipped and order changes correctly.
4. In Preview, Tab to each selectable section and select with Enter and Space; confirm nested interactive controls retain their own keyboard behavior.
5. Open the Owner Key dialog; confirm initial focus enters the input, Tab and Shift+Tab remain inside, Escape/Cancel behavior is understandable, and closing restores focus to the opener.
6. Open each import/upload picker (JSON, HTML, ZIP, folder, media, section image/icon, custom font); test both selecting a file and cancelling, and confirm focus returns to a sensible visible control and the next Tab continues in order.
7. Repeat at narrow/mobile viewport and check there is no keyboard trap outside intended dialogs, no clipped focus outline, and no inaccessible panel.

Evidence required: browser/device name, keyboard used, pass/fail per item, and any defect details. Browser automation is not available in this connected environment, so this is intentionally left for real-device acceptance. Do not mark WS-MICRO-040 complete until all applicable items pass and failures are fixed/retested.


## Android-friendly source checks — 2026-12-17

Added three source-contract regression checks in commit `edb0fda9a4dcbb708df78be7451fd619f77191bf`: (1) visible native toolbar buttons trigger the hidden JSON/HTML/ZIP/folder/media file pickers; (2) mobile toolbar and page/section reorder controls retain 44px minimum touch height with manipulation touch-action; (3) Website Studio controls retain a high-contrast focus-visible outline. GitHub Actions run #50092240616 succeeded: 701 tests passed, 0 failed; production build passed; isolated Preview smoke passed and Preview D1 health returned HTTP 200. These are static/source-contract checks and do not prove real Android TalkBack, touch interaction, file-picker cancellation focus, or physical keyboard traversal. Step 040 remains IN PROGRESS.
