# Website Studio — Save Validation Failure and Recovery Audit

**Micro-step:** WS-MICRO-025  
**Date:** 17 December 2026  
**Review branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** source and existing-test inspection of local/cloud save validation failures, safe recovery wording, cancellation and preservation boundaries. No save was attempted against user data or Production.

## Verified failure paths

| Failure / outcome | Source behavior | Recovery guidance / evidence |
|---|---|---|
| Empty local project name | `saveProject()` rejects before writing and records a validation error. | “Please enter a project name before saving.” The feedback classifier treats required-field prompts as warnings with completion guidance. |
| Existing-name overwrite cancelled | Confirmation cancellation exits before replacing the saved entry and announces that the existing saved project was kept unchanged. | Cancellation is recorded separately from failure; no overwrite occurs on cancel. |
| Local storage quota exceeded | Local save catch distinguishes `QuotaExceededError`; autosave helper reports failure and editor warns that latest changes may not survive reload. | Advises keeping editor open, exporting a private JSON backup if possible, checking storage and not clearing browser data. |
| Other local save failure | Generic catch announces save failure and recommends a JSON backup/retry. | Recovery guidance preserves current editor content and recommends private backup rather than clearing browser data. |
| Invalid saved-project list | Save validates parsed local storage shape before writing. | Invalid state reaches safe save-failure handling; no silent success is claimed. |
| Cloud project exceeds 1.5 MB | `saveCloudProject()` measures serialized project size and returns before network save when over limit. | Advises reducing embedded images/icons/fonts/custom code; quality check also warns near the limit. |
| Cloud size cannot be estimated | Size calculation failure returns before cloud request. | Recommends keeping editor open and exporting a private JSON backup before retrying. |
| Cloud API save failure | `saveCloudProject()` catches the server error/fallback and always clears busy state in `finally`. | Error feedback is assertive; cloud-specific recovery guidance avoids claiming the save succeeded. |

## Existing regression coverage located

In `tests/website-studio-workflow-feedback.test.js`:

- “Cloud Save size limits and estimation failures have safe recovery guidance”.
- “device storage quota failures recommend backup before cleanup”.
- “local-only saves are not announced as cloud-synced success”.
- “duplicate project-name conflicts are actionable warnings”.
- “delayed and currently incomplete operations are never classified as success”.
- “negated success wording is never announced as a success”.
- Additional local storage error cases require guidance not to clear browser data.
- Feedback component assertions require error severity to use alert/assertive semantics and non-error messages to use status semantics.

In `src/studio/feedback.js`, recovery branches are ordered to prioritize specific Owner Inbox, local-only, storage quota, Cloud Save limit, and project-size-estimation cases before broad fallback patterns.

## Preservation and safety boundaries

- Local save validates before mutation and records cancelled overwrite distinctly.
- Cloud size guard exits before network request when size exceeds limit or cannot be estimated.
- No evidence in this audit authorizes clearing local storage, deleting projects, overwriting user content, or modifying Production.
- Private JSON backups contain sensitive owner credentials and must remain private; recovery text must not encourage public sharing.

## Gaps / final integrated validation

1. Execute focused tests and full suite on the final integrated candidate SHA.
2. Simulate empty name, malformed local saved-project JSON, quota failure, overwrite cancellation and Cloud API errors in isolated tests.
3. Confirm the previous saved project and current editor remain unchanged for each failure/cancel path.
4. Confirm assertive error announcements and actionable recovery on actual supported browsers and TalkBack/screen-reader.
5. Verify Cloud size guard is tested immediately below/at/above 1.5 MB and no network request occurs when blocked.
6. Verify no private Owner Key is exposed in recovery messages, logs or exported public artifacts.

## Decision

- The main local/cloud save validation and failure paths are present in source and mapped to existing recovery regression assertions.
- No obvious unsafe recovery instruction (such as clearing browser data or publicly sharing a private backup) was found in the inspected save-specific branches.
- This is source/test inspection, not a test pass: tests were not executed on this commit, and Preview/browser/device/security acceptance remains for final integrated validation.
- No app source, user data, Production/D1, Cloudflare settings/secrets/DNS, paid resource or Nexus resource changed.
- **WS-MICRO-025 audit deliverable completed with final-validation gaps retained.** Next: WS-MICRO-026 — verify load success feedback and project identity preservation.
