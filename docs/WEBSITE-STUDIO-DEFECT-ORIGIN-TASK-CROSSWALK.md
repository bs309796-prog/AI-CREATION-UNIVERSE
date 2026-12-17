# Website Studio — Defect-to-Originating-Task Cross-Reference

**Micro-step:** WS-MICRO-016  
**Created:** 17 December 2026  
**Purpose:** preserve a traceable link from each confirmed historical defect or QA/test defect to the original Website Studio task, its reproduction evidence, fix, regression coverage and retest boundary.  
**Source baseline:** `docs/WEBSITE-STUDIO-DEVELOPMENT-CONTROL-LEDGER.md` and `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md` on `ws-micro-010-retention-regression-tests`.  
**Rule:** never turn an unconfirmed report or a stale test expectation into a confirmed product defect. Historical records are preserved; no issue is silently deleted or marked closed without evidence.

## Cross-reference

| Defect ID | Originating task | Classification / severity | Reproduction or observed failure | Root cause | Fix evidence | Regression evidence | Current disposition |
|---|---|---|---|---|---|---|---|
| WS-BUG-001 | WS-006 | Test-only assertion drift / Low | CI run `46936639785` initially had a source-level assertion expecting the old static `role="status"` markup after severity-driven accessible feedback was introduced. | Test asserted obsolete markup instead of the intended severity-driven role and `aria-live` behavior. | Test correction `09c8d5dc4152f11d0c257dac502bb120df04ba3f`. | `tests/website-studio-workflow-feedback.test.js`; corrected-head run `46936639785` passed 281/281. | Resolved historically; retained as test maintenance history, not a product runtime defect. |
| WS-BUG-002 | WS-006 | User-facing feedback classification / Medium | Same first CI checkpoint: the classifier treated “blocked” as warning before recognizing plural “errors”. | Generic warning token matched before the more specific error wording. | Helper fix `e394da9a5fa939bcb3dd4f2324cf10e7cc3cb206`. | `tests/website-studio-workflow-feedback.test.js`; corrected-head run `46936639785` passed 281/281. | Resolved historically; no current runtime claim beyond the recorded test/build result. |
| WS-BUG-003 | WS-006 | Recovery guidance / Medium | Run `46938328749`: “Owner Inbox could not be loaded” received generic cloud-load guidance and omitted the Owner Key privacy reminder. | Generic `load` matching ran before the more specific Owner Inbox/message/Owner Key case. | `src/studio/feedback.js` fix `496d0ece53aef7f264df8a12492856171d3abf01`; associated assertion correction `6bc5e1e813c731141d7d0827bc44006d1b3b0116`. | `tests/website-studio-workflow-feedback.test.js`; the historical ledger says retest status was pending at that checkpoint. Do not reuse an earlier CI pass as exact-head evidence. | Fix recorded; exact-head retest at that historical checkpoint was not verified. Recheck only if final integrated acceptance reproduces it. |
| WS-BUG-004 | WS-006 | Feedback matcher implementation / Medium | Source audit on 3 Dec found regex tokens in `feedback.js` with doubled backslashes (examples recorded as `\\b` and `\\s`), interpreted as literal backslash sequences rather than regex word-boundary/whitespace tokens. | Escaping error in regex source caused classification patterns not to match intended message text. | Source correction `1382c4b789f633da2ecee5a015f8ea2297db4408`. | `tests/website-studio-workflow-feedback.test.js`; related test commit `eeb9910a4e8c416f69c3011d0cf3c4494b990867`. The ledger records exact-head CI/build/Preview as not verified at that point. | Source/test correction recorded; do not claim exact-head validation from the historical note. |
| WS-BUG-005 | WS-006 | Test-only contradictory expectation / Low | A stale test expected “Choose a template to continue.” to be both `info` and `warning` in separate tests. | Contradictory test fixture expectations for one message. | Test correction `3e0705d`; corrected the classification expectation to warning and added a distinct neutral informational assertion. | `tests/website-studio-workflow-feedback.test.js`. No exact-head workflow result was recorded in that checkpoint. | Test correction recorded; exact-head CI not established by the cited historical entry. |

## Unconfirmed report — not assigned a WS-BUG ID

| Report | Candidate originating tasks | Evidence and disposition |
|---|---|---|
| ZIP extraction / local-file `ERR_FILE_NOT_FOUND` | WS-ED-015, WS-EXP-001, WS-EXP-002, WS-EXP-003 | The granular register and control ledger preserve this as a historical test lead. A later encoded-traversal fixture investigation found that `../secret.webp` from `pages/index.html` correctly resolves to archive-root `secret.webp`; that fixture expectation was wrong, not proof of an importer vulnerability. A root-level encoded traversal fixture was then corrected. No reproducible current `ERR_FILE_NOT_FOUND` product defect is established by these records. Keep the report unconfirmed until a current reproducible case exists. |

## Required fields for every future WS-BUG

- Permanent ID; originating task ID(s); affected feature/route/API.
- Classification (product, security, accessibility, performance, integration, test-only, or report-only) and severity with rationale.
- Exact candidate commit/build/device/browser and environment (Preview only unless separately approved).
- Reproducible steps; expected and actual behavior; safe logs/screenshots with secrets removed.
- Root cause and affected source path(s).
- Fix commit and regression-test path/name.
- Exact-head CI run/result; Preview/runtime retest; browser/device retest where relevant.
- Closure decision, evidence, and reviewer/owner acceptance where required.

## Coverage and limits

- This cross-reference captures defects and test/fixture failures explicitly described in the inspected historical ledger entries; it is not a claim that every possible defect has been discovered.
- Historical CI failures remain visible even when corrected. A test-only defect is not described as a customer-facing product defect.
- The historical ZIP report remains unconfirmed and has no WS-BUG ID.
- Final integrated-candidate triage and closure still belong to WS-TST-014. This micro-step creates traceability; it does not close WS-TST-014 or mark any underlying feature task DONE.
- No live provider call, Production action, Production D1 change, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was used or changed.
