# Website Studio — Desktop Screen-Reader Acceptance Checklist

**Related micro-step:** WS-MICRO-058  
**Status:** Prepared; NOT executed; NOT acceptance evidence.  
**Purpose:** Give a desktop tester a repeatable manual speech test. Automated Chromium accessibility-tree and DOM checks do not replace listening to a real screen reader.

## Test setup

- Use a Windows desktop/laptop with NVDA (current stable release) and Chrome or Firefox.
- Open the Website Studio test/Preview environment, not Production admin or database tools.
- Turn on NVDA Speech Viewer so spoken output can be inspected, but also listen to the speech. A DOM snapshot or accessibility tree alone is not a pass.
- Use a keyboard only for the core pass. Do not use mouse during keyboard navigation checks.
- Record browser, NVDA version, date, tester, and the exact Preview URL in the test report. Do not include owner keys, tokens, secrets, or private project content.

## Acceptance checklist

Mark each item PASS / FAIL / NOT TESTED and paste a short, privacy-safe speech excerpt or observation.

| ID | Action | Expected spoken result |
|---|---|---|
| DSRA-01 | Open Website Studio and move focus to the main editor toolbar. | Toolbar controls are announced with meaningful names and roles; no unnamed interactive control. |
| DSRA-02 | Tab through toolbar controls, including Media Library. | Each control's name and button role are announced; Media Library expanded/collapsed state is announced when toggled. |
| DSRA-03 | Open and close “New here? Quick start guide” using Enter and Space. | Disclosure name and expanded/collapsed state are announced; focus proceeds to the next summary and Shift+Tab returns correctly. |
| DSRA-04 | Open “Tool guide: what each Website Studio control does”. | Disclosure state is announced and its help content is available to the screen reader only while expanded. |
| DSRA-05 | Open Diagnostics and move to “Copy privacy-safe diagnostics”. | Diagnostics disclosure and button name/role are announced; Tab and Shift+Tab move in and out without a focus trap. |
| DSRA-06 | Tab from toolbar through Pages Manager, Layers, and Live Preview. | Focus reaches the regions in logical order; each focused control is named and role/state is understandable. |
| DSRA-07 | Use the Page Manager and Layers controls with keyboard activation. | Names, roles, selected/pressed/expanded states, and any status feedback are announced accurately. |
| DSRA-08 | Move to the Visual Editor canvas and select a section using its keyboard-accessible control. | The selected section and corresponding Layers selection are announced or otherwise exposed as an understandable state change. |
| DSRA-09 | Switch between “Visual Editor” and “Rendered Website”. | Selected panel state is announced; rendered preview iframe is identified as “Rendered website preview” (or an equally clear accessible title). |
| DSRA-10 | Trigger a representative dialog, then close it. | Dialog name/role is announced, focus enters the dialog, remains appropriately contained while open, and returns to the invoking control on close. |
| DSRA-11 | Trigger a representative save/status update. | Status is announced once, clearly and without stealing keyboard focus. If the workflow has no safe test save, mark NOT TESTED; do not modify Production data. |
| DSRA-12 | Repeat the core workflow after a page refresh. | No duplicate, missing, or contradictory names/states; no keyboard trap. |

## Pass criteria

- All applicable checklist items pass with actual desktop screen-reader speech heard by the tester.
- No critical or serious issue remains in names, roles, states, focus order, dialog focus, or status announcements.
- Any failure is added to `WEBSITE-STUDIO-ACCESSIBILITY-DEFECT-REGISTER.md` with a permanent finding ID, source task ID, reproducible steps, severity, and retest evidence.
- Attach only privacy-safe observations. Never paste credentials, owner keys, session tokens, or private project content.

## Result record

- Tester:
- Date/time and timezone:
- OS:
- Browser/version:
- NVDA/version:
- Preview URL:
- DSRA-01 through DSRA-12 results:
- Defect IDs created (if any):
- Overall result: NOT TESTED until actual speech acceptance is completed.

**Important:** Completing this document or passing automated Chromium tests does not complete WS-MICRO-058. WS-MICRO-058 remains open until representative desktop screen-reader speech acceptance is genuinely performed and recorded.
