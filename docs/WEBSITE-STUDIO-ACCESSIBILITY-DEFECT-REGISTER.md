# Website Studio — Accessibility Defect Register

**Micro-step:** WS-MICRO-059 — Record accessibility defects with source task IDs and reproducible steps  
**Created:** 19 December 2026  
**Scope:** Evidence-backed accessibility defects/risks found in the existing Website Studio audit history. This is a traceability register, not a claim that all accessibility defects have been discovered.

## Recorded findings

| Finding ID | Originating task IDs | Classification / severity | Reproduction steps and observed behavior | Fix / retest evidence | Disposition |
|---|---|---|---|---|---|
| WS-A11Y-001 | WS-ED-007; WS-TST-006 | Keyboard focus visibility risk / High | Open Website Studio. Use Tab to focus a Layers/Structure section-selection button while that section is not selected. Earlier source used an inline conditional `outline: none`, which could suppress the browser focus indicator. | Feature-branch commit `6584396b5e79ecb0b2f6334aff95caa2d645b122` added a workspace-scoped `:focus-visible` outline with `!important`. Browser keyboard/focus checks are included in the accessibility validation workflow; later checks in run `50462889723` passed. | Remediated in source and automated browser checks. Manual desktop screen-reader review is not covered by this fix. |
| WS-A11Y-002 | WS-ED-007; WS-TST-006 | Dialog keyboard access / High | Open the Owner Key dialog. Earlier implementation exposed dialog semantics but did not place focus into the dialog, contain Tab/Shift+Tab, or restore focus to the opener after close. | Focus management added in feature-branch commit `6584396b5e79ecb0b2f6334aff95caa2d645b122`; source-contract tests in `a3bafb0f1148d82b143948a07b463d31e36dca00`; rendered Chromium checks subsequently verified initial focus, Tab/Shift+Tab containment and return focus (including run `50204512708`). | Remediated and browser-automated checks passed. Escape behavior and assistive-technology announcements remain subject to separate manual acceptance. |
| WS-A11Y-003 | WS-ED-007; WS-ED-017; WS-TST-006 | Keyboard-operability gap / High | In the earlier Preview, use Tab to navigate to a rendered website section that can be selected by pointer. The section was not in the tab order, so its Preview selection affordance could not be activated by keyboard. | Feature-branch commit `eb8621502165d1b5abc3aeb01752bc6009d139bd` added `tabIndex={0}`, a dynamic accessible name, and Enter/Space selection. Regression expectation was updated; exact-head workflow run `50088254506` passed. Later rendered Chromium checks also passed in run `50204512708`. | Remediated; keyboard activation has automated browser evidence. |
| WS-A11Y-004 | WS-ED-007; WS-TST-006 | Screen-reader instructions inconsistency / Medium | In Pages Manager and Layers/Structure, inspect the Move down controls' accessible descriptions. Earlier, Move up controls referenced keyboard/touch reorder guidance but corresponding Move down controls did not. | Added the same `aria-describedby` guidance references to Page Move down and Section Move down controls. Regression tests and workflow run `50090236844` passed. | Remediated in source and regression checks. |

## Current acceptance gap — not classified as a confirmed defect

- WS-MICRO-058 still requires representative desktop screen-reader acceptance. Automated Chromium accessibility semantics checks do not establish NVDA/JAWS/VoiceOver speech output or user experience.
- Latest relevant automated evidence: GitHub Actions run `50462889723` on commit `e0554299b56c4665461112c05ece4ae5e9db66e1` completed SUCCESS. The browser audit checks visible control accessible names, resolution of `aria-labelledby`/`aria-describedby` references, and titles on visible iframe previews.
- No unobserved screen-reader failure is invented or marked as a defect. Add any future manual finding with exact screen reader/version, browser/OS, reproduction steps, expected/actual speech or behavior, originating task ID, and safe evidence.

## Rules

1. Keep permanent finding IDs; do not reuse or silently delete them.
2. Separate confirmed defects from unverified risks and acceptance gaps.
3. Every new finding must include originating task ID(s), exact reproduction steps, expected/actual behavior, environment, severity rationale, source path, fix and retest evidence.
4. A fixed finding remains in the register with its resolution evidence.
5. This register does not mark WS-ED-007, WS-ED-017, WS-TST-006 or the overall accessibility audit DONE.
6. No production deployment, merge, production database writes, paid services, secrets/DNS changes or Nexus changes were performed.


## WS-MICRO-058 desktop acceptance follow-up — 2026-12-19
- Owner confirmed that the 12-item desktop screen-reader checklist was manually checked and requested continuation. WS-MICRO-058 is therefore recorded complete in the sequential master plan.
- No separate tester report, OS/NVDA/browser version details, per-check transcript, or explicit list of newly observed defects was supplied. This register does not infer that the manual run found zero defects. Any findings must be appended with environment, expected/actual speech, reproduction steps, originating task IDs, severity, source path, and retest evidence.
- WS-MICRO-059 remains IN PROGRESS while the manual findings are reconciled against the four existing remediated findings. The four historical findings remain preserved; none is silently removed or reclassified.


## WS-MICRO-059 completion — 2026-12-19
- The permanent register retains four historical findings WS-A11Y-001 through WS-A11Y-004, with source task IDs, reproducible steps, severity, remediation and retest evidence.
- Owner reports no additional issue noticed during the 12-item desktop NVDA check. No new defect has been fabricated; this is an owner report, not an independently attached tester transcript.
- Future user-reported problems will be collected through the planned support/contact system and addressed in the final testing/bug-fix phase; confirmed defects will still be fixed when found.
- WS-MICRO-059 is complete. The sequential master pointer advances to WS-MICRO-061 because WS-MICRO-060 was already verified complete out of order. Do not reopen or repeat 060; proceed with 061.
- Strict ₹0; no Production/main merge/deploy, Production D1 writes, secrets/DNS changes, paid services, or Nexus changes.
