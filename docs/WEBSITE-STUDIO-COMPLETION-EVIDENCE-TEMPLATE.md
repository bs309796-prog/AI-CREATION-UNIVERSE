# Website Studio — Standard Completion Evidence Record

**Micro-step:** WS-MICRO-017  
**Created:** 17 December 2026  
**Purpose:** one consistent evidence contract for every original Website Studio task and every later defect/retest. This template defines what must be recorded; it does not claim that evidence exists.

## Required task identity

- Original permanent task ID:
- Requirement / acceptance outcome:
- Scope boundary and dependencies:
- Current status:
- Current candidate branch and exact HEAD SHA:
- Record date and last-updated date:

## 1. Source evidence

- Exact source/config/migration/worker/workflow paths:
- Relevant function/component/API route:
- Implementation commit SHA(s):
- Current blob SHA(s), where useful:
- What the code demonstrably does:
- What remains absent, partial, or unverified:

## 2. Automated test and CI evidence

- Exact test file paths:
- Exact test names / assertions:
- Test command and environment:
- GitHub Actions workflow name, run ID and URL:
- Exact checked-out commit SHA (must match the claimed candidate):
- Total / passed / failed / skipped / cancelled:
- Dependency/security audit result and severity:
- Production build result and measured artifact/bundle budgets:
- Failure logs, defect IDs and correction commits:
- If no run exists: write **NOT RUN / NOT FOUND**; never infer PASS from source or an older run.

## 3. Preview and runtime evidence

- Exact Preview URL and deployment identifier:
- Preview deployment commit SHA:
- Date/time and test environment:
- Confirmed isolated Preview database/bindings (include health evidence):
- API/runtime operation and sanitized request/result identifiers:
- Provider/model and configuration state (never include keys or secrets):
- Test data/fixtures and cleanup result:
- Expected vs actual outcome:
- Explicitly state when browser smoke was skipped, Access-blocked, or unavailable.
- Production remains out of scope unless a separate explicit owner approval exists.

## 4. Browser, device and viewport evidence

- Device make/model and OS/version:
- Browser name/version:
- Viewport size, orientation, zoom and display scale:
- Input method: keyboard, touch, pointer, assistive technology:
- Exact candidate SHA and Preview URL tested:
- Workflow and steps performed:
- Pass/fail, screenshots/log references and linked defect IDs:
- Screen-reader/TalkBack/NVDA/VoiceOver evidence where applicable:
- If not physically tested: **NOT TESTED**; do not substitute unit tests or responsive CSS assertions.

## 5. Security, privacy and safety evidence

- Authentication and authorization cases:
- Owner Key / secret handling and redaction:
- Tenant/project isolation and cross-tenant denial:
- Input validation, import/upload boundaries and sandbox behavior:
- Rate-limit/quota/cost and provider-failure handling:
- Data minimization, retention, deletion and consent:
- Logs/telemetry checked for prompts, secrets, personal data and private project content:
- Threat-model or adversarial test references:
- Untested security cases and explicit limitations:
- No secret, credential, private key or raw personal data may be pasted into this record.

## 6. Owner acceptance and decision

- Exact candidate commit SHA presented:
- Preview URL / device/browser context presented:
- Acceptance result: ACCEPTED / REJECTED / NOT REVIEWED:
- Owner confirmation reference and date:
- Accepted limitations or follow-up task IDs:
- Sign-off must not be inferred from silence, a passing CI run, or source presence.

## 7. Final task decision

- Status transition (previous → new):
- Evidence links for each section above:
- Remaining gaps / blocker and reason:
- Related WS-BUG IDs and retest evidence:
- Exact next task ID:
- Production impact: **NONE** unless separately approved and documented.

## Evidence integrity rules

1. Evidence must identify the exact candidate SHA. A result from an earlier commit is historical context, not current-head proof.
2. Keep source, automated CI, Preview/runtime, browser/device, security/privacy and owner acceptance as separate gates.
3. Record **NOT RUN**, **NOT FOUND**, **BLOCKED**, or **NOT APPLICABLE (reason)** explicitly; never fill gaps with assumptions.
4. A unit test does not prove live provider quality, real browser behavior, physical-device behavior, tenant isolation in deployed Preview, or owner acceptance.
5. Keep test-only defects separate from product defects; every WS-BUG links to one or more original task IDs.
6. Never test destructively against Production or Production D1. Use isolated Preview fixtures and clean them up.
7. No paid service, API purchase, plan upgrade, DNS/secret change, R2 activation, or Production release without explicit owner approval.
8. Preserve prior evidence and append corrections; do not erase failed runs or silently rewrite history.

## Relationship to existing canonical records

- Granular requirement/status: `docs/WEBSITE-STUDIO-GRANULAR-MASTER-TASK-REGISTER.md`.
- Per-task source/test/CI/Preview/owner mapping: `docs/WEBSITE-STUDIO-TASK-EVIDENCE-MATRIX-2026-12-14.md`.
- Defect origin and retest traceability: `docs/WEBSITE-STUDIO-DEFECT-ORIGIN-TASK-CROSSWALK.md`.
- Append-only operational history: `docs/WEBSITE-STUDIO-DEVELOPMENT-CONTROL-LEDGER.md`.

This template is a documentation standard, not a claim that any individual Website Studio task is DONE.
