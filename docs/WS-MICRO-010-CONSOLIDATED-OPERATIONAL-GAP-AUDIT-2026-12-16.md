# WS-MICRO-010 — Consolidated Operational Gap Audit
Date: 2026-12-16
Branch: `ws-micro-010-retention-regression-tests`
Scope: Website Studio operational readiness, CI evidence, repository governance, Cloudflare Access and recovery readiness.
Budget: ₹0. No production, paid, or Nexus changes authorized or performed.

## Executive result

**WS-MICRO-010 remains IN PROGRESS.** Automated build/test and isolated Preview smoke are green, but production governance and operational recovery are not yet accepted. GitHub repository rulesets listing returned an empty array; however, the connected integration's fresh classic `main` branch-protection read returned HTTP 403. Therefore current `main` protection status is **UNKNOWN / NOT VERIFIED** in this session. An earlier successful read had reported `protected=false` and required-check enforcement off; retain that only as historical evidence, not a fresh confirmation. The active feature branch has no associated pull request.

## Verified evidence

| Area | Latest evidence | Status |
|---|---|---|
| Regression suite | GitHub Actions run #2666, ID `49802547801`, exact branch head `d072d8d895498fe5482de6a45345c7d730ca0fac`: 698 tests passed, 0 failed; npm audit, build, smoke all successful | VERIFIED for this run |
| Preview runtime smoke | Run #2666: Preview API health HTTP 200; app shell, built bundle, isolated Preview D1 health verified | VERIFIED by automated smoke only; not full interactive acceptance |
| Main branch governance | Latest classic branch-protection read returned HTTP 403; rulesets list empty. Earlier successful read reported `protected=false`, enforcement off | UNKNOWN / NOT VERIFIED now; owner must inspect GitHub settings |
| Feature branch governance | Active branch API reports `protected=false` | EXPECTED for working branch; no merge authorization implied |
| Pull request | No PR found with head `ws-micro-010-retention-regression-tests` | NO PR / no review trail |
| Workflow permissions | Both Website Studio workflows declare `permissions: contents: read`; validation workflow uses concurrency cancellation; privileged provisioning is separate/manual or restricted to `website-studio-completion` push | WORKFLOW FILE REVIEWED |
| Cloudflare Access token | One Preview service token; expiry 2126-11-10; owner review needed for unusually long lifetime | OWNER DECISION REQUIRED |
| Cloudflare account membership | One accepted Super Administrator; no visible backup operator | BACKUP COVERAGE GAP |
| Cloudflare API tokens | API Tokens Read scope unavailable through current connector | NOT VERIFIED |
| MFA | Previously read as disabled | OWNER ACTION REQUIRED |
| D1 recovery | Bookmarks previously retrievable; restore/export/import drill not performed | NOT TESTED |
| RPO/RTO | No approved targets or measured recovery time | NOT DEFINED |
| Incident response | Runbook exists, but named incident commander, backup and private channel not established | NOT OPERATIONALIZED |
| Browser/device acceptance | Automated smoke only; full editor journey and Android acceptance not evidenced | NOT ACCEPTED |
| Customer notification/legal review | No approved incident notification/legal review evidence | NOT VERIFIED |

## CI run #2666 details

- Commit: `d072d8d895498fe5482de6a45345c7d730ca0fac`
- Run: `49802547801` (run number 2666)
- Job: `test-and-build`, ID `153438207279`, conclusion `success`
- `npm audit --audit-level=high`: passed
- Regression tests: **698 passed**
- Production asset build: passed
- Preview smoke: passed; API health HTTP 200
- Smoke confirms app shell, built bundle and isolated Preview D1 health. It does not prove full editor workflows, restore capability, or owner acceptance.

## Required owner decisions/actions

1. Enable branch protection/rules on `main`: require pull requests and the appropriate passing CI checks before merge; decide review requirements and prevent force pushes/deletion. This is a GitHub settings change and has **not** been performed.
2. Decide whether the Preview Access service token is still required and set a short, operationally justified expiry/rotation schedule. No token operation has been performed.
3. Enable account MFA and nominate a backup operator through Cloudflare. No account settings or membership changes have been performed.
4. Approve a Preview-only D1 restore drill. Before execution, freshly verify the Preview database UUID and Pages binding; never use Production or Nexus databases.
5. Set RPO/RTO targets and measure them during the approved isolated restore drill.
6. Name incident commander and backup, establish a private emergency channel, and approve customer notification/legal escalation steps.
7. Complete browser-based Website Studio editor acceptance and owner sign-off.

## Safety boundaries

- Do not merge this branch or deploy to Production as part of this audit.
- Do not modify Production `main`, Production D1, secrets, DNS, Cloudflare Access policies, service tokens, account members, or paid resources without explicit owner approval.
- Do not touch Nexus repositories, Pages projects, databases, or runtime.
- Do not request or expose secret values. API token inventory remains unknown until an owner-approved read-only credential path is available.
- A Preview-only restore drill does not prove Production disaster recovery capability.

## Next action

Continue with the read-only verification and documentation of the open governance gates. Ask the owner only for actions that require their account-level authority. **Do not mark WS-MICRO-010 complete until every operational gate and owner acceptance has evidence.**


## Follow-up CI confirmation — Run #2670

- Exact commit: `948d7578408168800ceb0d291ba7b44e7d7ecffe`.
- GitHub Actions run #2670, ID `49803158155`, completed SUCCESS.
- Regression tests: **698 passed, 0 failed**; `npm audit --audit-level=high` passed; Vite production build passed.
- Preview smoke passed; Preview API health returned HTTP 200 and the smoke verified app shell, built bundle and isolated Preview D1 health.
- This validates the documentation-only checkpoint at that exact head; it does not close main branch protection, owner actions, recovery drill, or interactive acceptance gates.

## Follow-up CI confirmation — Run #2673 (latest branch head)

- Exact branch head: `80e9ef60958ae00f90736dffc8add279ae746814`.
- GitHub Actions run #2673, ID `49804060757`, event `push`, conclusion `success`; job `test-and-build`, ID `153443427884`.
- `npm audit --audit-level=high`: passed; **0 vulnerabilities found**.
- Regression suite: **698 tests, 698 passed, 0 failed**.
- Vite production asset build: passed.
- Authenticated Cloudflare Preview smoke: passed; API health returned HTTP 200 and app shell, built bundle, and isolated Preview D1 health were verified.
- This is the latest exact-head automated validation. It does not close owner/browser acceptance, recovery, or governance gates.

## Governance access re-check — 16 December 2026

- Repository rulesets collection returned an empty array (`[]`).
- A fresh read of the classic `main` branch-protection endpoint was denied by the connected GitHub integration with HTTP 403 (`Resource not accessible by integration`). Therefore this session cannot freshly verify the current classic protection payload or apply a protection change.
- Earlier read-only evidence recorded `main` as unprotected and required-check enforcement off. Treat that as the last successful classic-protection observation, not as a newly re-verified result.
- No branch-protection or ruleset mutation was attempted. No Production branch, deployment, database, secret, or Nexus resource was changed.

## Exact-head revalidation — Run #2674 and Cloudflare Preview

- Latest branch head at re-check: `7233bbfd7aab398ed357633376e37d027c28b859`.
- GitHub Actions run #2674, ID `49807335588`, job `test-and-build`, ID `153454816648`: completed SUCCESS on the exact head.
- Dependency audit: **0 vulnerabilities**; regression suite: **698/698 passed, 0 failed**; Vite production build passed.
- Preview smoke passed on this run; Preview API health returned HTTP 200 and the app shell, built bundle, and isolated Preview D1 health endpoint were live.
- Cloudflare Pages deployment `d68addeb-33e2-4bbf-8e17-b4689f0b7bc4` completed with stage status `success`; environment `preview`; trigger branch `ws-micro-010-retention-regression-tests`; deployed commit exactly matches `7233bbfd7aab398ed357633376e37d027c28b859`.
- Read-only Cloudflare inventory returned both named D1 databases (`acu-website-studio-preview-db` and `acu-main-db`). This confirms the database resources exist, but does not independently prove the Pages binding points to the Preview UUID; binding-level confirmation remains open.
- No D1 writes, restore, export/import, Production changes, or Nexus changes were performed.
- The latest-head CI and Preview deployment are now VERIFIED. Remaining owner, governance, recovery-drill, and interactive/device acceptance gates remain open.

## Pages D1 binding isolation — read-only configuration verification

- Re-read the live Cloudflare Pages project deployment configuration.
- Production environment binding `DB` points to the D1 resource named `acu-main-db`.
- Preview environment binding `DB` points to the separate D1 resource named `acu-website-studio-preview-db`.
- The two environments therefore have distinct database UUIDs in the current Pages configuration. No binding was changed.
- This closes the previously open *binding identity check* only. It does not prove backup/restore readiness, data correctness, or RPO/RTO; the approved Preview-only restore drill remains pending.


## CI trigger-scope review — 16 December 2026

- Read-only review of `.github/workflows/website-studio-validation.yml` (blob `e892298593dd0b2ccf3e8854d66b391a1c21f3aa`) confirms the workflow listens for pull requests targeting `main`, `website-studio-completion`, and `website-studio-generation-quotas`; the `test-and-build` job is therefore the appropriate required status check for a PR into `main`.
- The Cloudflare Preview smoke step has an explicit condition limited to `workflow_dispatch` or `push` events on `ws-micro-010-retention-regression-tests`. It does **not** execute on pull_request events. PR CI therefore validates dependency audit, Preview Access script syntax, regression tests and production asset build, but does not itself validate a deployed Preview URL or isolated Preview D1 health.
- Exact-head push run #2676 did execute the smoke step successfully (app shell/bundle and isolated Preview D1 health; API HTTP 200). This push evidence must not be represented as a PR-required check.
- Recommended follow-up: decide whether a protected, authenticated Preview smoke should be added to the PR workflow after a safe Preview deployment is available for that PR. Keep secrets out of fork PRs; use least-privilege credentials and never point smoke tests at Production. No workflow code was changed in this audit.
- This is a newly documented CI coverage distinction, not a new test failure. Branch protection, PR workflow execution, Preview smoke-on-PR, and owner/device acceptance remain separate gates.

## Exact-head validation of the CI-coverage audit — Run #2678

- Documentation commit under test: `9ecf01990c498fa083d0c9e21eb290679e0b7490` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2678, ID `49809169902`, event `push`, completed SUCCESS. Job `test-and-build`, ID `153461307743`, completed SUCCESS.
- Dependency audit: `npm audit --audit-level=high` reported **0 vulnerabilities**.
- Regression suite: **698 tests passed, 0 failed, 0 skipped**.
- Preview Access policy/provisioner syntax checks passed.
- Vite production build passed. Performance budgets passed: initial static JavaScript 89.24 KiB gzip / 250 KiB target; Website Studio lazy chunk 129.37 KiB gzip / 350 KiB target.
- Authenticated Cloudflare Preview smoke passed on the same commit: app shell and root element detected; Preview API health HTTP 200; built bundle and isolated Preview D1 health verified.
- This closes the documentation commit's exact-head push-CI evidence gap. It does not make Preview smoke a PR-required check, enable branch protection, test restore, or complete browser/device and owner acceptance.
- No Production, D1 data, secrets, DNS, account settings, paid resources, or Nexus resources were changed.


## Exact-head CI confirmation — Run #2679

- Commit: `5a41ec3c2cf6bb5063d5f62ab967cf63d5e06ed6`.
- GitHub Actions run #2679, ID `49810144926`, event `push`, completed SUCCESS; job `test-and-build`, ID `153464742629`, completed SUCCESS.
- Dependency audit: **0 vulnerabilities**.
- Regression suite: **698 passed, 0 failed, 0 skipped**.
- Preview Access provisioner syntax checks passed; Vite production asset build passed.
- Performance budgets passed: initial static JavaScript 89.24 KiB gzip / 250 KiB target; Website Studio lazy chunk 129.37 KiB gzip / 350 KiB target.
- Authenticated Preview smoke passed: app shell/root detected, API health HTTP 200, built bundle and isolated Preview D1 health verified.
- This validates the exact documentation commit by push CI. It does not prove PR-required Preview smoke, branch protection, restore readiness, or interactive/browser/device acceptance.

## Preview Access automation fail-closed review — 16 December 2026

Read-only review of `scripts/preview-smoke.mjs` and `scripts/provision-preview-access.mjs` identified two operational-safety issues requiring correction before treating the Preview Access automation as fully hardened:

1. **Smoke can exit successfully without checking the app.** If Cloudflare Access returns its login page and neither service-token secret is present, `preview-smoke.mjs` logs that the check was skipped and calls `process.exit(0)`. A green workflow can therefore mean “smoke skipped,” not “Preview healthy,” unless the job separately enforces that both secrets exist and that the smoke reached the app/API assertions. Recent exact-head runs did reach the app/API and verify isolated Preview D1; this is a latent fail-open reporting path, not evidence that those runs skipped.
2. **Provisioner replaces every existing Allow policy.** `provision-preview-access.mjs` gathers every policy with decision `allow` and sends a PUT with the same owner-email policy body to each policy ID. If the Preview Access app contains unrelated Allow policies (for example, other approved identity/group conditions), this can overwrite their conditions. The script should instead identify a uniquely managed policy by stable name/ownership marker, preserve unrelated policies, and fail closed on ambiguous pre-existing policies. Do not run this provisioning script again until reviewed/fixed.

Recommended safe remediation: make smoke fail (non-zero) when Access blocks the app and credentials are missing; add an explicit preflight assertion for both secrets on the authenticated smoke path; make the provisioner create/update only its uniquely identified managed policy and refuse ambiguous policy inventories. Add unit tests for missing-token skip, duplicate/unrelated Allow policies, and preservation of existing policy bodies. Keep any future Cloudflare writes behind explicit owner approval and Preview-only read-back checks.

No workflow, script, Access policy, credential, Cloudflare setting, D1 data, Production resource, or Nexus resource was changed during this review.

## Preview Access fail-closed hardening — exact-head validation Run #2683

- Code changes committed on the active working branch:
  - `scripts/preview-smoke.mjs`: authenticated Preview smoke now requires both Access service-token secrets before starting. An Access login page is a hard failure; it can no longer exit successfully as a skipped smoke.
  - `scripts/preview-access-policy.mjs`: added a deterministic owner-policy change planner. It updates only the uniquely named policy managed by this workflow, creates it only when no Allow policy exists, and refuses unrelated Allow policies or duplicate managed policies.
  - `scripts/provision-preview-access.mjs`: uses the planner; it no longer overwrites every Allow policy on the Preview Access app.
  - `tests/preview-access-policy.test.js` and `tests/preview-smoke-config.test.js`: added regression coverage for fail-closed behavior, unique managed-policy updates, and refusing ambiguous/unmanaged Allow policies.
- Initial CI run #2682 exposed two stale source-assertion tests after the behavior change. Those assertions were updated in commit `7afdeaa83d461d011057ae993901b52123d4fb72`; no runtime rollback was needed.
- Final validation on exact commit `7afdeaa83d461d011057ae993901b52123d4fb72`: Actions run #2683, ID `49812298631`, job `test-and-build`, ID `153472268684`, completed SUCCESS.
- Regression suite: **702 passed, 0 failed, 0 skipped**. `npm audit --audit-level=high`: **0 vulnerabilities**. Preview Access script syntax checks passed. Vite build and both performance budgets passed (initial JS 89.24 KiB gzip / 250 KiB target; Website Studio lazy chunk 129.37 KiB gzip / 350 KiB target). Authenticated Preview smoke reached the app shell, bundle, and isolated Preview D1 health; API returned HTTP 200.
- These are code/test changes only. The Cloudflare provisioner was not run; no Access policy, credentials, account settings, D1 data, Production resource, paid service, or Nexus resource was changed.
- Remaining: PR-required Preview smoke and branch governance; MFA/token/operator owner decisions; approved Preview D1 restore drill and measured RPO/RTO; incident response owner/channel; interactive editor and Android acceptance.

## GitHub Actions privileged-workflow guard review — 16 December 2026

Read-only review of both repository workflows found that repository permissions are declared as `contents: read`; the validation workflow's deployed Preview smoke is restricted to the trusted micro-step branch push/manual dispatch; Cloudflare D1 provisioning is restricted to pushes on `website-studio-completion`; Access policy provisioning is manual-dispatch-only; and the shared-hosting/R2 deployment job remains disabled (`if: false`). Neither workflow uses `pull_request_target`. This avoids exposing Preview Access credentials to fork pull-request code through the current validation workflow.

Added `tests/workflow-security-guards.test.js` to lock these boundaries with regression tests: read-only workflow permissions, no privileged fork-PR trigger, trusted-branch smoke gating, D1/Access provisioning event restrictions, manual validation isolation, and disabled paid/shared-hosting deployment. This is a static configuration guard, not proof that GitHub branch protection or Actions secrets are correctly configured in the account.

Owner-controlled branch protection on `main` and governance for pushes to `website-studio-completion` remain required. No workflow execution with provisioning inputs, Cloudflare write, secret read, deployment, Production change, paid service, or Nexus operation was performed as part of this review.

## GitHub Actions workflow-boundary regression guards — exact-head validation Run #2687

- Added `tests/workflow-security-guards.test.js` to preserve the reviewed workflow boundaries:
  - Both workflows declare read-only `contents: read` repository permissions and do not use `pull_request_target`.
  - Authenticated deployed Preview smoke is restricted to trusted micro-step branch push/manual dispatch, not pull requests.
  - Preview D1 provisioning remains restricted to `website-studio-completion` pushes.
  - Cloudflare Access policy provisioning remains manual-dispatch-only with the explicit `preview-access` input.
  - Shared-hosting/R2 deployment remains disabled; manual validation dispatch does not invoke Cloudflare provisioning.
- The first two CI attempts exposed an assertion-formatting defect in the new test itself; the assertions were corrected. Final exact-head validation is commit `9c48745a813fb07c3a3b21389d5f67312fa27491`, Actions run #2687 (ID `49815928442`), job `test-and-build` (ID `153485084254`), completed SUCCESS.
- Final suite: **706 passed, 0 failed, 0 skipped**; dependency audit: **0 vulnerabilities**; production build and performance budgets passed (initial JS 89.24 KiB gzip / 250 KiB target; Website Studio lazy chunk 129.37 KiB gzip / 350 KiB target); authenticated Preview smoke passed, API health HTTP 200, app shell/bundle/isolated Preview D1 verified.
- These are static workflow regression guards and automated Preview checks. They do not configure GitHub branch protection, inspect secret values, prove account permissions, or replace owner/device acceptance. No Cloudflare write, provisioning operation, Production change, paid service, or Nexus operation was performed.


## Follow-up operational regression work — 17 December 2026

- Exact-head CI Run #2688 (documentation checkpoint), #2689 (contact-inbox retention tenant-scope guard), #2692 and #2693 (shared release-retention lock regression correction), and #2696 (ZIP download cleanup regression correction) completed successfully on their respective exact branch heads. Historical test counts differ as the suite grew; do not treat an earlier count as the current total.
- ZIP download handling was hardened in `src/studio/zip-download.js`: temporary anchors are removed in cleanup; object URLs are revoked after a handoff delay; scheduling failure falls back to immediate revocation. Regression tests cover anchor creation/attachment failures and timer scheduling failure. An intermediate test assertion defect caused Run #2695 to fail; corrected in commit `27d43ed8cdcb515e2674b7d6f749504bc46d3f5a`, with exact-head Run #2696 successful.
- Private owner-backup download error reporting was corrected in commit `9a4cc09d54918e6208a00641349903f890559608`: a failed download no longer reports success. Regression guard added in commit `1e80f24cf4c047dc3f9ee72d4d2ff60b9e776a5f`.
- Exact-head GitHub Actions Run #2697 (ID `49885007449`) completed SUCCESS; job `test-and-build` passed.
- Exact-head GitHub Actions Run #2698 (ID `49885226600`) completed SUCCESS; job `test-and-build` passed.
- These runs validate automated checks on their respective commits. They do not satisfy owner-only account governance, D1 restore approval, RPO/RTO, incident-response ownership, or interactive Android/browser acceptance.

## STEP 010 completion decision — 17 December 2026

**STEP 010 remains IN PROGRESS — NOT COMPLETE.** The following mandatory gates remain open and cannot be truthfully self-certified by automated CI:

1. Owner must configure and verify `main` branch protection: PR required and `test-and-build` required. Current protection state is UNKNOWN / NOT VERIFIED because the connected GitHub integration cannot read the classic protection endpoint; empty rulesets response alone is not enough to prove protection state.
2. Owner must decide whether to add protected Preview smoke to PR validation. Current authenticated Preview smoke runs on trusted branch push/manual dispatch, not PR; fork-PR secrets must remain protected.
3. Owner must enable Cloudflare MFA and review the unusually long-lived Preview Access service token; the connected integration cannot inspect all Cloudflare API-token metadata.
4. Owner must nominate a backup Cloudflare operator and confirm incident commander, backup, private emergency channel, and customer notification/legal escalation.
5. Owner approval is required before a synthetic-data restore drill against the freshly reverified isolated Preview D1 only. No restore, write, Production D1, or Nexus database operation is authorized or performed. RPO/RTO must be set only after a measured drill.
6. Full interactive Website Studio editor journey and Android visual/device acceptance plus owner sign-off remain outstanding.

**Safety:** no Production merge/deploy, Production D1 write, Cloudflare account/Access/MFA/token modification, paid resource, or Nexus resource change was performed. Keep STEP 010 open until every listed gate has evidence and owner acceptance.


## Additional import-preservation and latest CI verification — 17 December 2026

- Reviewed `src/WebsiteStudio.jsx` import transaction flow. ZIP and folder imports call `prepareWebsiteZipImport` / `prepareWebsiteFolderImport` first and only call `applyImportedWebsite` after preparation resolves. The shared apply function constructs and normalizes a new project before `replaceWebsiteAndResetHistory`; validation exceptions are caught without invoking project replacement.
- Existing `tests/website-studio-import-preview.test.js` includes regression guards for failed ZIP and folder imports preserving the active project, and for project replacement clearing undo/redo history. `tests/zip-import.test.js` covers archive path safety, symlinks, duplicate paths, size/count limits, corrupt/encrypted archives, unsafe data URLs, and local asset handling. This is automated source/logic evidence, not a substitute for interactive browser and Android testing.
- Private backup handler regression coverage exists in `tests/private-backup-export.test.js`: success is recorded only after download invocation; failure is recorded as error and cannot claim successful download.
- GitHub Actions Run #2699 (ID `49885458011`) completed SUCCESS on exact head `34b803b4fb4b83063e5955fdf9a06c4ebff528f3`; job `test-and-build` concluded success. The current suite's precise test count is not asserted in this record because the run summary inspected here exposed the job conclusion but not the per-test total.
- The import-preservation checks and Run #2699 close an automated evidence gap only. Interactive browser/device acceptance and owner-only security/recovery gates listed above remain OPEN; STEP 010 remains IN PROGRESS.


## Private backup import trust-boundary regression — 17 December 2026

- Added `tests/private-backup-import-security.test.js` to guard the private JSON backup restore path.
- Regression checks cover the 10 MB size guard before file reading, required UUIDv4 project ID and 40–64 character Owner Key format, authenticated cloud lookup using the original project identity, refusal to trust hosting-provider/shared-domain state from an unauthenticated local backup, pending status for an imported custom domain without authenticated cloud state, and no active-project replacement on invalid import.
- Exact commit: `e7594431ce08b6a1012ab5c964a21e79bd63d199`.
- GitHub Actions Run #2701 (ID `49886086000`) completed SUCCESS on that exact commit; `test-and-build` workflow run conclusion: success.
- This is regression-test evidence, not a live browser restore drill. Private backup JSON intentionally contains the Owner Key and remains sensitive plaintext: store it privately, do not upload it to public repos, share it, or include it in public Website ZIPs.
- STEP 010 remains IN PROGRESS; owner-only recovery, account-security, governance, device acceptance and sign-off gates remain open.


## Additional credential-at-rest review — 17 December 2026

- Reviewed `src/studio/owner-credential-vault.js`: its module-scoped Map keeps Owner Keys in memory only, and its comment explicitly excludes localStorage, sessionStorage, IndexedDB, cookies and URLs.
- Reviewed `src/studio/owner-credential-persistence.js`: it provides projections that strip `ownerKey` from local-project, cloud-directory and version-history records, with unit tests for those helpers.
- **Open security design inconsistency found:** `src/WebsiteStudio.jsx` currently initializes the project from localStorage and its autosave effect calls `persistCurrentWebsite(..., website, ...)`; `src/studio/website-autosave.js` serializes the supplied project directly with `JSON.stringify(website)`. The current Website Studio comment also explicitly says the current project including its private Owner Key is kept on-device. The credential-stripping projection helper is not imported by the main component in the inspected import list. Therefore the module-vault's “memory only” guarantee does not describe the complete application persistence path.
- This may be an intentional device-recovery trade-off, but it means the Owner Key is persisted in browser localStorage as part of the current project, not only in the in-memory vault. It is also present by design in explicit private JSON backup. This must not be described as “never persisted”.
- No code change was made: removing the key from autosave without a coordinated re-authentication/recovery design could break same-device cloud-project access after reload. Required next engineering decision: define whether Owner Keys may persist in local browser storage; if not, update autosave, pagehide flush, cloud project index and version snapshots consistently to strip credentials and require explicit re-entry/verification after reload. Add integration tests proving the chosen behavior across all persistence paths.
- Until that decision and implementation are completed, mark Owner-Key at-rest protection as **OPEN / NEEDS DESIGN DECISION**, not closed. STEP 010 remains IN PROGRESS.


## Expanded Owner Key at-rest exposure map and safe-remediation dependency — 17 December 2026

A deeper call-site audit confirms the earlier finding affects multiple browser persistence paths, not only the current-project autosave:

1. **Current project autosave:** the debounced autosave passes the full `website` object to `persistCurrentWebsite`; `website-autosave.js` serializes it directly. The pagehide flush also uses the full current website object.
2. **Manual local project save:** the Save Local handler writes the full `website` object into `acu-website-projects`.
3. **Local version history:** `appendLocalVersionSnapshot` receives the unprojected previous/current website object, then its returned history is serialized to `acu-website-history-*`.
4. **Cloud-project shortcut index:** initialization currently requires and loads `item.ownerKey`; the cloud-project index effect serializes the full `cloudProjects` array, and the save shortcut entry includes `project.ownerKey`.
5. **Explicit private JSON backup:** separately and intentionally contains the Owner Key; it is sensitive and must remain user-controlled/private.

The repository already contains `stripOwnerCredential`, `stripCloudProjectCredentials`, and `stripVersionHistoryCredentials`, with unit tests, but the inspected WebsiteStudio persistence call sites do not currently apply these projections. This is a concrete integration gap, not just a theoretical concern.

**Why no quick sanitization patch was applied:** the UI currently has numerous feature requests that read `website.ownerKey` directly (Blog CMS, Store Manager, Owner Inbox, publishing, shared domains/releases and other owner actions). The existing session vault and re-entry flow can verify/cache a key in memory, but do not yet consistently supply it to all those API request paths. Cloud shortcut loading intentionally returns a project with an empty Owner Key. Simply stripping the key from browser persistence without first completing a centralized session-credential resolver for every owner API call would risk breaking existing cloud-owner features after reload or cloud load.

**Required safe remediation sequence:**
- Inventory and route every owner-protected API action through one resolver that obtains the key from the in-memory vault for the exact Website ID, prompts for re-entry when missing, and verifies before use.
- Ensure the active editor project itself does not need to hold the secret; avoid copying the key back into React project state.
- Apply the existing safe projection helpers to current autosave, pagehide flush, Save Local, local version history, and cloud shortcut index; remove legacy stored keys during a safe migration.
- Keep explicit private JSON backup as a clearly labelled secret-bearing export, with warning and no automatic cloud/public upload.
- Add integration tests for all storage keys and feature API paths, including reload, session expiry, project switching, and missing/invalid Owner Key.
- Only then close the at-rest gap after automated CI and browser/Android acceptance.

Status: **OPEN — cross-cutting credential architecture/remediation required.** No production data, local user browser data, Cloudflare settings, D1 or Nexus resources were touched. STEP 010 remains IN PROGRESS.


## Owner Key request-path dependency inventory — 17 December 2026

Before changing the project-state credential model, the Website Studio component was scanned for direct credential dependencies. At least these 12 call sites/flows currently read `website.ownerKey` or `project.ownerKey` directly:

- Blog CMS API request.
- Store Manager API request.
- AI generation identity-preservation merge (copies the field back into generated project state).
- Owner Inbox claim.
- Cloud-project shortcut creation (copies key into directory entry).
- Shared release actions.
- Shared hosting publish.
- Pages publish.
- Shared custom-domain actions.
- Custom-domain setup.
- Custom-domain removal/update action.
- Cloud load merge (copies the current editor key into the loaded project).

This list is the minimum direct-use inventory from the inspected component, not a claim that it covers every API call in all modules. The existing explicit Owner Key re-entry dialog verifies the submitted key and caches it in the in-memory vault; the cloud shortcut loader already retrieves the key from the vault and returns a project with an empty `ownerKey`. However, the other listed request flows are not yet consistently routed through a single resolver.

**Implementation boundary:** do not strip keys from the current project autosave or local shortcut directory in isolation. First refactor every owner-protected request and project transition to resolve a verified key by exact Project ID from the in-memory vault, with a re-entry path when absent. Then integrate safe projections and legacy-storage migration. This order avoids silently disabling Blog, Store, Inbox, publishing, domains, and release-management after reload or project switching.

Status remains **OPEN**. The next safe code change should be a small shared owner-authenticated request adapter plus unit tests, followed by incremental adoption by each feature; no bulk replacement until request semantics and platform-account auth fallback are preserved.


## First shared Owner-authenticated request adapter prototype — 17 December 2026

Added `src/studio/owner-authenticated-request.js` and `tests/owner-authenticated-request.test.js`.

The adapter:
- Requires a caller-provided session credential resolver and resolves by the exact Website Project ID for each request.
- Accepts only same-origin absolute API paths and valid UUIDv4 project IDs.
- Fails closed before network access when a credential is missing or malformed.
- Supports body, Bearer-header, and dual credential placement to accommodate the current mix of API contracts.
- Forces the supplied Project ID into the JSON body, preserves caller data immutably, preserves additional headers, and never writes credentials to storage or logs.
- Does not create credentials, prompt the user, or change API authorization policy.

Seven unit tests cover the request modes, project binding, immutability, invalid IDs, invalid credentials, path/mode rejection, and per-request project-specific resolution.

**Integration status:** prototype only; not yet wired into WebsiteStudio feature calls. Existing direct Owner Key consumers remain active. Do not describe the at-rest exposure as fixed. Next work is to connect the adapter to the UI's verified in-memory vault and safe re-entry flow, then migrate one API feature at a time while preserving platform-account Authorization fallback. STEP 010 remains IN PROGRESS.


## Blog CMS first-path migration — 17 December 2026

Updated `src/WebsiteStudio.jsx` so Blog CMS requests use the shared Owner-authenticated request adapter when platform-account Authorization is unavailable.

- A session-vault credential is used by exact project ID.
- If the vault is empty but the active editor still has a legacy Owner Key, that candidate is verified against the same project before it is cached in memory and sent.
- If neither is available, the existing Owner Key re-entry UI is opened and the operation fails closed with a retry instruction.
- Existing platform-account Authorization fallback is preserved as a separate path.
- This migration is limited to Blog CMS; Store Manager, Inbox, cloud/project, publishing, release and domain calls still require separate review/migration.
- No persisted Owner Key cleanup was attempted.

Commit `a507b4be6b79c38467828f08e10c19d7edca0b31` completed GitHub Actions run #2709 with SUCCESS. This validates the repository workflow for the commit; it is not evidence of a live end-to-end Blog CMS session test. STEP 010 remains IN PROGRESS.


## Store Manager first-path migration — 17 December 2026

Updated `src/WebsiteStudio.jsx` so Store Manager API requests use the shared Owner-authenticated request adapter when platform-account Authorization is unavailable.

- Uses the in-memory Owner Key vault scoped to the active Website Project ID.
- If the vault is empty, verifies the active project's legacy key before use and caches it only in session memory.
- If the key is missing or verification fails, opens the existing Owner Key re-entry UI and fails closed.
- Preserves the existing platform-account Authorization fallback.
- This change covers the shared `storeRequest` function, therefore product, category, order and settings operations that call it.
- No browser persistence cleanup or Production change was made.

Commit: `6c5e718016ff0f9e0c4573ada8079a9637d86ba9`. Awaiting exact-head CI evidence at time of this audit entry. STEP 010 remains IN PROGRESS.


## Owner Inbox owner-authentication migration — 17 December 2026

Migrated all Owner Inbox owner-protected browser requests in `src/WebsiteStudio.jsx` to the shared verified Owner Authentication Adapter.

- Inbox claim uses `credentialMode: "body"`, matching `functions/api/contact-inbox/claim.js`, which reads and hashes `body.ownerKey`.
- Inbox message listing, pagination, retention updates, mark-read and delete use `credentialMode: "bearer"`, matching `functions/api/contact-inbox/messages.js`, which authenticates from the Bearer token (with legacy body-key support retained server-side).
- All requests resolve the credential by exact Website Project ID from the session-memory vault; legacy active-editor key is verified before caching.
- Missing credentials open the existing Owner Key re-entry UI and fail closed.
- A source scan confirmed no remaining direct browser `fetch("/api/contact-inbox/...")` calls in `WebsiteStudio.jsx`.
- No database, message data, Production deployment, or persisted Owner Key cleanup was performed.

Code commit: `3bbb8fcfa79c22a76ff73edfb98d09a3acb2e8c1`. CI evidence is pending exact-head run. STEP 010 remains IN PROGRESS.


### Owner Inbox migration CI correction

The first test run for the Inbox migration exposed one stale source-guard assertion that expected the former direct `fetch` call. Updated the destructive-action guard to assert that the delete confirmation occurs before `requestOwnerInboxApi`. The exact resulting commit `5a28b858a7d5f3f7b7194e4f455f5233d6f453ff` passed GitHub Actions run #2716 (`test-and-build`: SUCCESS). The earlier run #2715 failure was limited to that stale test assertion; no deployment or data mutation occurred.


## Cloud Projects first-path owner-auth migration — 17 December 2026

Updated the shared `cloudProjectAction` in `src/WebsiteStudio.jsx`.

- When platform-account Authorization exists, the existing account-authenticated path is preserved.
- When neither platform Authorization nor a special `account_load` / `verify_owner_key` action applies, the shared Owner Authentication Adapter supplies the verified project-scoped key in the request body.
- Credential resolution uses the session-memory vault first, then verifies the active/selected identity's legacy Owner Key against the exact project ID; missing credentials open the existing re-entry UI and fail closed.
- `account_load` remains platform-account-only; explicit `verify_owner_key` remains on its dedicated verification path.
- No cloud data, D1 binding, Production resource, or persisted credential was modified by this code change.

Code commit: `bef8fd2c8fbced9f73b7bd60361550409e4c7118`. CI evidence pending exact-head run. STEP 010 remains IN PROGRESS.


## Shared Release Management owner-auth migration — 17 December 2026

Updated `sharedReleaseAction` in `src/WebsiteStudio.jsx` to use the shared Owner Authentication Adapter for `/api/rollback-shared-website`.

- The adapter resolves the verified Owner Key by exact Website Project ID from session memory, or verifies the active editor's legacy key before caching.
- Missing/invalid credentials fail closed and open the existing Owner Key re-entry UI.
- Uses `credentialMode: "body"`, matching the endpoint's current contract: it reads `body.ownerKey`, validates the key and compares its hash against the project's stored owner hash.
- Both release listing and rollback actions use the migrated shared function.
- No shared-hosting feature flag, D1, R2, release data, Production deployment, or stored credentials were changed.

Code commit: `f2ce601d9294dcb1267ee88f70011198ff1aa071`. CI pending exact-head evidence. STEP 010 remains IN PROGRESS.


## 2026-12-17 — Publishing and custom-domain Owner Key migration

- Client requests for `/api/publish-website` and `/api/publish-shared-website` now use the shared project-scoped Owner Authentication Adapter. The adapter resolves the verified key from the in-memory vault or verifies the active editor's key before caching it; the request body receives the credential only at the adapter boundary.
- Client requests for `/api/custom-domain` (add/status/retry/remove) and `/api/shared-domain` (add/status/retry/remove/primary) now use the same adapter.
- Server contracts were inspected before migration: all four handlers read `projectId` and `ownerKey` from the JSON body and verify the key against the matching project's stored hash. Client adapter mode is therefore `body`.
- Publishing still saves the project to Cloud first. The platform-account auth fallback in Cloud Project operations remains unchanged.
- Shared hosting remains disabled unless the existing server feature flag is enabled; no feature flag, R2 binding, D1 data, Cloudflare resource, secret, Production deployment, or Nexus resource was changed.
- Added `tests/website-studio-owner-publish-domain-auth.test.js` to prevent direct Owner Key payload regressions across publishing and custom-domain handlers.
- Code commit: `0319f0d51bf9b91b6e566d850261fba818e67894`; regression guard commit: `74e5bb028a36eb399e4973bb0ad582f7beb5717`.
- CI evidence for the latest test commit is pending verification; do not mark this migration CI-verified until an exact-head run succeeds.
- Remaining Owner Key exposure work is still open: AI generation identity merge, cloud-load identity merge, cloud shortcut index, autosave/pagehide, Save Local, and local version-history persistence. Do not strip persisted credentials until all dependencies and reload/project-switch recovery tests are addressed.


## 2026-12-17 — Cloud-load and shortcut-index credential boundary

- Cloud project load now forces `ownerKey: ""` after normalization, so the loaded React editor project does not inherit the previously active project's credential. The separately verified credential remains in the in-memory vault scoped by exact project ID.
- Cloud shortcut index migration now reads legacy entries by valid project ID and display metadata only; any legacy `ownerKey` is ignored. The next local index write serializes entries with `ownerKey` explicitly projected out.
- `rememberCloudProject` no longer requires or stores a credential. Reopening a shortcut without a session credential requests Owner Key re-entry for that exact project, then requires the user to retry opening it.
- The device-local list UI now explains that it stores IDs/metadata only and that each project's key must be verified again after a new browser session.
- Added regression guards for credential-free cloud-load state and shortcut-index persistence. CI #2729 passed on commit `5afd8294fda268abe0047aeaa11f6641cf90398c` (the cloud-load assertion update). Shortcut-index code and its new regression guard are on later commits; exact-head CI remains pending.
- No localStorage of a user's live browser was inspected or changed from this automation; no D1, Production, Cloudflare setting, R2, paid service, or Nexus resource changed.
- Remaining local persistence work: current-project autosave/pagehide, Save Local, and local version-history snapshots. Explicit private JSON backup remains intentionally secret-bearing and user-controlled.

## 2026-12-17 — Local browser persistence Owner Key projection

Completed the first code-and-CI-verified pass for credential-free local browser persistence on the Website Studio feature branch.

- `src/studio/website-autosave.js` now strips top-level `ownerKey` when writing the current-project autosave and pagehide/unmount flush. Recovery normalizes a credential-free project.
- Local Save Project writes `acu-website-projects` through `stripSavedProjectCredentials`; local duplicate, rename and delete writes also use credential-free projections.
- Local version snapshots created by `appendLocalVersionSnapshot` remove `ownerKey` from each stored project. History display and rename-copy paths sanitize legacy snapshots before use/copy.
- Local project open/load and version restore explicitly normalize with an empty Owner Key and the original Project ID, preventing the currently active project's credential from leaking across project switches.
- Explicit private JSON backup export/import remains separate and intentionally retains its owner-controlled recovery credential.
- Added/updated regression assertions for autosave projection, local saved-project collection projection, version-history projection, legacy history handling and source wiring.
- Exact-head GitHub Actions run #2745 (`49892928014`) passed on commit `b7dfc54cfee38d96102eebab6d524bedbdc23fc4`: 734 tests passed, 0 failed; dependency audit, Preview Access syntax, production build and authenticated Cloudflare Preview smoke all succeeded.
- The previous run #2736 exposed stale test expectations (3 failing assertions); those expectations were corrected and the exact later head passed. No test failures are being hidden.
- This is code-side behavior only. Automation did not inspect or mutate any user's live browser localStorage; no D1, R2, Cloudflare account setting, Production deployment, DNS, paid service, or Nexus resource was changed.

Remaining before WS-SEC-001/STEP 010 can close:
1. Finish inventory and migrate any remaining owner-protected API request paths, including any AI generation identity-merge assumptions and any unreviewed endpoint call sites.
2. Resolve local duplicate-project identity/recovery behavior so a newly duplicated project never receives an inaccessible, discarded Owner Key.
3. Add explicit reload/session-expiry, project-switch, missing/invalid credential, and backup-import integration coverage across the complete editor flow.
4. Implement and test the staged legacy-browser-storage migration protocol before any automatic removal of pre-existing stored credentials.
5. Complete protected Preview runtime and Android/mobile owner acceptance, and close the outstanding Cloudflare/GitHub owner-operational gates already documented above.

STEP 010 remains IN PROGRESS. Do not mark it complete or advance to STEP 011.


## Website Owner Key persistence migration — 17 December 2026

- Shared owner-authenticated request adapter migration is recorded as complete for Blog CMS, Store Manager, Owner Inbox, Cloud Projects, shared release management, Pages/Shared Hosting publishing and custom-domain operations. These paths use the in-memory project-scoped credential vault/re-entry flow when platform-account Authorization is unavailable; endpoint-specific body/Bearer modes were checked against their handlers. This does not yet prove all Website Studio owner-only endpoints are migrated.
- Current project autosave and pagehide/unmount flush now serialize a top-level Owner-Key-free projection. Restore strips the legacy key before normalizing editor state.
- Local project save, duplicate, rename and delete write sanitized project collections. Local open/load and version restore explicitly start without an Owner Key, so a key is not inherited from a different active project.
- Local version-history append strips keys from new and retained legacy snapshots; history display/restore and rename-copy paths sanitize records. The explicit private JSON backup/import remains the intentional owner-controlled secret-bearing recovery route.
- Cloud shortcut index remains metadata-only and does not store Owner Keys.
- Exact-head GitHub Actions run #2745, ID 49892928014, commit b7dfc54cfee38d96102eebab6d524bedbdc23fc4: **734/734 regression tests passed, 0 failed; npm audit found 0 vulnerabilities; production build passed; authenticated Cloudflare Preview smoke returned API HTTP 200.**
- Important limitation: this is write-path sanitization and editor-load protection, **not** a transactional one-time purge of every existing legacy browser record. Old records may retain Owner Keys until the corresponding safe rewrite path is used. A stage/read-back/replace/rollback migration with crash/quota/conflicting-key tests remains open, as do end-to-end session-expiry/project-switch tests and Android owner acceptance.
- No user browser data was accessed or modified. No Production branch/deployment/database/secrets/DNS, paid resource, or Nexus resource was changed.

## Updated STEP 010 status

- Owner Key persistence work: **PARTIAL / CI-VERIFIED for the exact commit above**.
- STEP 010: **IN PROGRESS — NOT COMPLETE**. The operational gates remain open: current main branch protection is not verified through this integration; owner-level Cloudflare MFA/token-lifetime/backup-operator decisions remain outstanding; D1 restore drill and RPO/RTO are not approved/measured; incident-response ownership and private channel are not confirmed; full Website Studio and Android acceptance/sign-off are pending.


## Final exact-head confirmation for local credential-free persistence — 17 December 2026

- Local device duplicate now receives a newly generated independent Website Project ID and Owner Key; the new key is placed in the in-memory vault only, the duplicate becomes the active editor project, and the UI prompts the owner to download a private JSON backup before ending the session. The local saved record itself remains Owner-Key-free.
- Regression guards were updated for local duplicate recovery, media-rights preservation and the actual project-history reset call count.
- GitHub Actions run #2761, ID 49893922052, exact branch head e45008f60f3199ffc53756ec96f534cc1295a746: **735 tests passed, 0 failed; npm audit found 0 vulnerabilities; production asset build passed; authenticated Preview smoke passed with API health HTTP 200.**
- This exact-head CI result supersedes the earlier 734-test checkpoint. It still does not close transactional legacy-record migration, complete owner-only endpoint inventory, session-expiry/project-switch end-to-end acceptance, Android device acceptance, or the outstanding STEP 010 operational owner gates.


## Transactional legacy-storage migration helper — exact-head CI confirmation, 17 December 2026

- Added a reusable transaction helper at `src/studio/owner-storage-migration.js` and regression coverage at `tests/owner-storage-migration.test.js`.
- The helper writes and reads back a recovery journal before replacing source keys, attempts rollback on write failure, restores originals after interrupted transactions, and retains the journal when rollback or cleanup cannot be verified.
- Validation rejects duplicate journal keys and empty journals. Tests cover successful migration, malformed/corrupt journals, journal quota/write/read-back failures, target write failures, rollback failures, interrupted multi-key recovery, transform failures, duplicate keys, and cleanup failures.
- Added a Website Studio storage planner at `src/studio/website-owner-storage-migration-plan.js` for only the known current-project, saved-project, cloud-index, and version-history key families. It rejects malformed records, missing/duplicate project identities, and conflicting history identities; unrelated localStorage keys are not planned for rewrite.
- GitHub Actions run #2773, ID `49981579027`, exact commit `ce2a92980b6022fa2f8dbe5f5e2fb7cd9d6fb0af`, completed SUCCESS. Job `test-and-build`, ID `154063685230`, succeeded. Regression suite: **758 passed, 0 failed**. `npm audit --audit-level=high`: **0 vulnerabilities**. Production asset build passed. Authenticated Cloudflare Preview smoke passed; API health returned HTTP 200 and the app shell, built bundle, and isolated Preview D1 health were verified.
- **Security limitation / activation decision:** the current journal contains original serialized records. If a legacy record includes an Owner Key, the journal temporarily contains that credential too. Therefore this helper and planner are **not wired into app startup and have not been run against live browser storage**. Do not enable automatic migration or claim that old browser records have been purged. A shadow-key copy would also duplicate the credential and is not an acceptable resolution by itself. Keep migration dormant until a reviewed recovery design avoids unacceptable secret duplication and end-to-end reload/project-switch/recovery acceptance is complete.
- No live browser localStorage, Production branch/deployment/database/secrets/DNS, Cloudflare account settings, paid resources, or Nexus resources were changed.

## STEP 010 status after Run #2773

- Automated exact-head validation: **VERIFIED — 758/758 tests; audit 0 vulnerabilities; build and authenticated Preview smoke successful**.
- Transactional migration implementation: **TESTED BUT DORMANT**; not startup-enabled and not executed against user data because the journal temporarily retains original serialized records.
- STEP 010: **IN PROGRESS — NOT COMPLETE**. Outstanding gates still include complete owner-only endpoint/integration coverage, secure legacy-record migration decision, browser/Android editor acceptance, current `main` branch-protection verification, Cloudflare MFA/token-lifetime/backup-operator owner decisions, approved isolated Preview D1 restore drill and measured RPO/RTO, and operationalized incident-response ownership.


## Owner Inbox claim authorization correction — 17 December 2026

- Focused endpoint review found that `functions/api/contact-inbox/claim.js` accepted a syntactically valid project ID and Owner Key, then created the inbox owner record without first proving that the supplied key matched the saved Website Studio cloud project's `owner_key_hash`.
- Corrected the claim route to require an existing `website_cloud_projects` row and constant-time compare the supplied key hash to that project's saved owner hash before creating or idempotently accepting an inbox claim. Missing cloud project now returns 404; mismatched key returns 401. A public project ID alone is no longer sufficient to claim the inbox.
- Website Studio's publishing flow was checked: it explicitly saves the project to Cloud before publishing, and the Cloud save transaction upserts the matching `website_contact_owners` record. The stricter claim route therefore aligns with the established ownership lifecycle.
- Added regression coverage for missing cloud project, wrong key, correct key/hash persistence, same-key idempotency, and rejection of a key that differs from the saved cloud owner.
- First CI attempt exposed an outdated test expectation (the stricter cloud-owner check correctly rejects a wrong key with 401 before reaching the already-claimed conflict branch); the test expectation was corrected. No production code rollback was needed.
- GitHub Actions run #2777, ID `49982298253`, exact commit `82b9773b7bab2954252d365b577675f97f6ded2d`, completed SUCCESS. Regression suite: **760 passed, 0 failed**. Dependency audit: **0 vulnerabilities**. Production asset build and authenticated Cloudflare Preview smoke both passed; Preview API health returned HTTP 200.
- Scope: feature branch only. No production deployment, live D1 mutation, Cloudflare settings, paid resource, or Nexus change.

## STEP 010 owner-authenticated endpoint review update

- Owner Inbox claim authorization: **FIXED AND CI-VERIFIED** on the exact commit above.
- Other inspected owner-sensitive handlers (Cloud Project, Blog CMS, Store Manager, Pages/shared publishing, custom/shared domains, shared release rollback, Owner Inbox messages) showed project-scoped owner-key or linked-account checks in the reviewed paths. This is a targeted source review, not a claim that every endpoint and every runtime branch has been exhaustively penetration-tested.
- Continue end-to-end acceptance and remaining operational gates before marking STEP 010 complete.

## Anonymous generation quota trusted-IP fail-closed correction — 17 December 2026

- Follow-up review of the shared generation quota helper found that anonymous requests without the Cloudflare edge IP header were assigned the shared fallback identity `unknown-client`. This did not permit identity rotation, but it could collapse unrelated clients into one quota bucket and obscured a missing trusted-edge context.
- Updated `functions/api/_generation-quota.js` to fail closed with an unavailable network-quota result when `CF-Connecting-IP` is absent or blank; it never falls back to a client-controlled forwarding header or shared placeholder. Authenticated account quota handling remains independent of this network identity path.
- Added a regression test proving a missing trusted edge IP is rejected before any quota database write. Updated AI generation request fixtures to include the Cloudflare edge header, matching the deployed Workers request context.
- The intermediate CI run #2782 exposed seven existing generation-handler fixtures that lacked the edge header; the fixtures were corrected, not the production fail-closed behavior.
- Exact final commit: `4cb52ccee23c2a4835a8d522a61e2ef0dbf80f23`; GitHub Actions run #2783, ID `49986344316`, completed SUCCESS. Regression suite: **763 passed, 0 failed**; dependency audit: **0 vulnerabilities**; production asset build passed; authenticated Cloudflare Preview smoke passed with API health HTTP 200.
- No Production deployment, Production D1 write, Cloudflare setting, paid resource, DNS, secret, or Nexus resource was changed.

## STEP 010 continuation status — 17 December 2026

- Media quota spoofing correction: **CI-VERIFIED** on commit `fb428a014918fc7e7fd67b7c98599fb2afedab29` (run #2780).
- Anonymous generation quota now requires the trusted Cloudflare edge IP: **CI-VERIFIED** on commit `4cb52ccee23c2a4835a8d522a61e2ef0dbf80f23` (run #2783).
- STEP 010 remains **IN PROGRESS — NOT COMPLETE**. Remaining gates include safe legacy Owner-Key migration decision, complete browser/Android editor acceptance, current `main` branch-protection verification, owner-level Cloudflare MFA/token-lifetime/backup-operator decisions, approved isolated Preview D1 restore drill and measured RPO/RTO, and operationalized incident-response ownership.

## Follow-up owner-sensitive API source inventory — 17 December 2026

- Re-read the current feature-branch source for the platform JWT verifier, account profile/projects/claim routes, Cloud Project actions, Blog CMS, Store Manager, Owner Inbox claim/messages, Pages/shared publishing, custom/shared domain actions, shared release rollback, and Media/AI generation handlers.
- Confirmed the Owner Inbox claim correction remains present: a claim must match the saved Cloud Project owner hash before an inbox owner row can be created or accepted idempotently.
- The reviewed project mutation routes continue to enforce a project-scoped Owner Key hash or a linked authenticated account where that fallback is explicitly supported. Public Blog/Store reads remain origin-verified and limited to published/active customer-facing data; owner mutation paths perform owner authentication.
- Media generation continues to require a D1 quota check and trusted Cloudflare edge IP for anonymous network quota identity. The separate video-job polling route uses the opaque provider interaction ID; no new owner-auth bypass or safe, narrowly scoped code defect was established in this pass, so no speculative change was made.
- Scope limitation: this was a targeted source review of the named handlers and key auth paths, not exhaustive penetration testing, live browser testing, or verification of every deployment environment and runtime branch. No API token, secret, live browser data, Production resource, paid resource, or Nexus resource was accessed or changed.
- This follow-up does not close the operational gates listed above. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Session security follow-up and exact-head CI — 17 December 2026

- Owner credential lifecycle boundary added: in-memory Website Studio Owner Keys are cleared when the authenticated platform identity changes (sign-out or account switch); same-user token refresh does not clear the active user's keys.
- Added focused regression coverage for same-user refresh, sign-out, account switch, anonymous initial state and missing clear callback.
- Commit: `3c593c2907299445738e15f8bfe8ea00e49264de`.
- The first validation exposed a pre-existing contact-form test fixture that omitted Cloudflare's trusted `CF-Connecting-IP` header. The endpoint correctly failed closed with HTTP 503; the test fixture was corrected to include the trusted edge header. No production endpoint security check was weakened.
- Follow-up test-only commit: `cf2c615bfa23833938ec4cfde3ec494383c943bd`.
- GitHub Actions run #2793, ID `49998122931`, exact head `cf2c615bfa23833938ec4cfde3ec494383c943bd`: **772 tests passed, 0 failed**; `npm audit --audit-level=high` found **0 vulnerabilities**; Vite production build passed; authenticated Preview smoke passed and Preview API health returned HTTP 200.
- This verifies automated checks for the exact feature-branch head only. It is not Android/browser owner acceptance, D1 restore evidence, branch governance confirmation, Production deployment, or completion of WS-MICRO-010.

### Remaining explicit acceptance gates

1. Owner must perform the Android/browser account sign-out and account-switch journey in the protected Preview, then confirm project access and Owner Key re-entry behave as expected.
2. Owner-authorized Preview-only D1 export/restore drill and RPO/RTO definition remain open.
3. GitHub `main` protection status remains UNKNOWN / NOT VERIFIED because the connected integration cannot read the classic protection endpoint.
4. Cloudflare account MFA, Preview service-token lifetime/rotation and backup-operator designation require owner-level review.
5. Full Website Studio editor journey and device acceptance remain pending.

No Production, paid resource, DNS, secret, Cloudflare account setting, D1 data, or Nexus resource was changed.


## Exact-head documentation validation and Preview deployment — 17 December 2026

- GitHub Actions run #2794, ID `50002849790`, completed SUCCESS on exact feature-branch head `1e986e24d703b94fc550839b6a328046a84ea34a`.
- The `test-and-build` job completed all steps successfully: dependency audit reported **0 vulnerabilities**; regression suite reported **772 passed, 0 failed**; Vite production asset build passed.
- The authenticated Cloudflare Preview smoke test passed: app shell title was `AI Creation Universe`, root element was present, and isolated Preview D1 API health returned HTTP 200.
- Cloudflare Pages read-only deployment inventory independently confirmed deployment `2b67cdbd-a7de-4748-964f-684bf34f041e` at `https://2b67cdbd.ai-creation-universe.pages.dev`, environment `preview`, successful deploy stage, branch `ws-micro-010-retention-regression-tests`, exact commit `1e986e24d703b94fc550839b6a328046a84ea34a`. Project production branch remains `main`.
- The Preview URL is for owner-only manual account/session acceptance; automated smoke is not equivalent to a human Android account-switch journey. The owner-acceptance gate remains OPEN.
- No Production deployment, branch merge, D1 data mutation, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was changed. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Exact-head CI confirmation — Run #2795 — 17 December 2026

- Documentation commit: `71474a8e9629100b6a88de6366a1ccae2a1614eb` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2795, ID `50003618875`, completed SUCCESS; job `test-and-build`, ID `154135616945`, completed SUCCESS on that exact head.
- Dependency audit: `npm audit --audit-level=high` reported **0 vulnerabilities**.
- Regression suite: **772 passed, 0 failed, 0 skipped**.
- Preview Access policy/provisioner syntax checks passed.
- Vite production build passed. Performance budgets: initial static JavaScript **89.24 KiB gzip / 250 KiB target**; Website Studio lazy chunk **130.39 KiB gzip / 350 KiB target**.
- Authenticated Cloudflare Preview smoke passed: app shell title `AI Creation Universe`, root element present, Preview API health HTTP 200, built bundle and isolated Preview D1 health verified.
- The workflow log used branch alias `https://ws-micro-010-retention-regre.ai-creation-universe.pages.dev`; the separately inventoried successful deployment URL remains the exact deployment-ID URL recorded above. Do not treat the alias as independently confirmed by deployment inventory.
- This is automated exact-head validation only. It does not close Android/account-switch acceptance, the Preview-only D1 restore drill/RPO/RTO, main branch governance, Cloudflare owner-level MFA/token/backup-operator decisions, or incident-response ownership.
- No Production merge/deployment, Production D1 data change, DNS/secret/account setting, paid resource, or Nexus resource was changed. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Exact-head CI confirmation — Run #2797 — 17 December 2026

- Documentation commit: `bd1129e524237fcd98051fe4be93f2f7ca259f8b` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2797, ID `50006615210`, completed SUCCESS; job `test-and-build`, ID `154145596859`, completed SUCCESS on that exact head.
- Regression suite: **772 passed, 0 failed**. The test runner reported 772 pass and 0 fail.
- Dependency audit, Preview Access provisioner syntax check, and Vite production asset build all completed successfully.
- Authenticated Cloudflare Preview smoke passed: app shell title `AI Creation Universe`, root element present, built bundle loaded, and isolated Preview D1 API health returned HTTP 200.
- Build output reported Website Studio lazy chunk **133.84 KB gzip**; initial static JS chunk **91.75 KB gzip**. These are measured bundle sizes, not a claim of overall page-load performance on Android.
- The workflow log's branch-alias URL passed its authenticated smoke test. This remains distinct from independently inventory-confirmed deployment-ID URLs; do not present an alias as a deployment inventory record.
- This is automated exact-head validation only. It does not close Android/account-switch acceptance, the Preview-only D1 restore drill/RPO/RTO, main branch governance, Cloudflare owner-level MFA/token/backup-operator decisions, incident-response ownership, or final STEP 010 acceptance.
- No Production merge/deployment, Production D1 data mutation, DNS/secret/account setting change, paid resource, or Nexus resource was changed. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Exact-head CI confirmation — Run #2798 — 17 December 2026

- Audit evidence commit: `28d9f1cca7fc400b51868b07c7f1b813e3954b53` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2798, ID `50006954033`, completed SUCCESS; job `test-and-build`, ID `154146694067`, completed SUCCESS on that exact head.
- Regression suite: **772 passed, 0 failed**.
- Dependency audit, Preview Access provisioner syntax validation, Vite production asset build, and authenticated Cloudflare Preview smoke all completed successfully. Preview API health returned HTTP 200; smoke confirmed app shell, built bundle, and isolated Preview D1 health.
- Measured gzip output: initial static JavaScript **91.75 KiB**; Website Studio lazy chunk **130.39 KiB**, within its **350 KiB** configured target. CSS gzip was **23.41 KiB**. These bundle figures do not replace real-device load/performance acceptance.
- This exact-head automated validation does not close Android/account-switch acceptance, the Preview-only D1 restore drill/RPO/RTO, current main branch governance, Cloudflare owner-level MFA/token/backup-operator decisions, incident-response ownership, or final STEP 010 acceptance.
- No Production merge/deployment, Production D1 data mutation, DNS/secret/account setting change, paid resource, or Nexus resource was changed. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Exact-head CI confirmation — Run #2799 — 17 December 2026

- Exact tested commit: `f4f08fd189b2c002163d7c3a9adaf0ce006a102c` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2799, ID `50007189626`, completed SUCCESS; job `test-and-build`, ID `154147486914`, completed SUCCESS on that exact head.
- Regression suite: **772 passed, 0 failed**.
- Dependency audit: **0 vulnerabilities**. Preview Access provisioner syntax checks passed. Vite production build passed.
- Gzip output: initial static JavaScript **89.24 KiB / 250 KiB target**; Website Studio lazy chunk **130.39 KiB / 350 KiB target**. Both are within configured budgets.
- Authenticated Cloudflare Preview smoke passed: app shell and built bundle verified; isolated Preview D1 API health returned HTTP 200.
- This is exact-head automated CI/HTTP smoke evidence only. It does not close Android/browser account-switch acceptance, owner-authorized Preview D1 export/restore and RPO/RTO, current `main` branch-protection verification, Cloudflare MFA/token-lifetime/backup-operator decisions, incident-response ownership, or final owner acceptance.
- No Production merge/deployment, Production D1 mutation, DNS/secret/account setting change, paid resource, or Nexus resource was changed. STEP 010 remains **IN PROGRESS — NOT COMPLETE**.


## Exact-head CI and Cloudflare Preview confirmation — Run #2800 — 17 December 2026

- Exact tested commit: `2ce63da8eba48545462970b9a1d0adf61f0301be` on `ws-micro-010-retention-regression-tests`.
- GitHub Actions run #2800, ID `50007442868`, completed SUCCESS; job `test-and-build`, ID `154148327804`, completed SUCCESS on that exact head.
- Regression suite: **772 passed, 0 failed**. Dependency audit: **0 vulnerabilities**. Preview Access provisioner syntax checks and Vite production build passed.
- Gzip budgets: initial static JavaScript **89.24 KiB / 250 KiB target**; Website Studio lazy chunk **130.39 KiB / 350 KiB target**. Both within configured targets.
- Authenticated Preview smoke passed: app shell, built bundle and isolated Preview D1 API health verified; API health returned HTTP 200.
- Cloudflare Pages check independently completed SUCCESS for this exact commit and recorded deployment `580641c9-9f4c-434f-9c36-cee14c1eaa32` at `https://580641c9.ai-creation-universe.pages.dev`; branch preview URL also recorded by Cloudflare.
- Automated deployment and HTTP smoke are not a human Android/browser account-switch journey, D1 restore drill, branch governance confirmation or owner acceptance. Those gates remain OPEN; STEP 010 remains **IN PROGRESS — NOT COMPLETE**.
- No Production merge/deployment, Production D1 mutation, DNS/secret/account setting change, paid resource, or Nexus resource was changed.
