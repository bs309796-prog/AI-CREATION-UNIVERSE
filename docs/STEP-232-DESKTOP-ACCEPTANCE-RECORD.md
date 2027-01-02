# Step 232 — Desktop Website Studio Acceptance Record

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Desktop acceptance evidence review for core Website Studio create/edit/save/export flows. Existing isolated browser tests are mapped below. No Production or Preview customer target is used.

## Acceptance results

| Desktop flow | Evidence in repository | Result |
|---|---|---|
| Open Website Studio and load editor shell | `scripts/website-studio-focus-order.browser.mjs` starts local Vite preview, opens Website Studio and waits for the editor toolbar. | **Automated Chromium coverage present** |
| Create a page | Browser script adds a page and checks that exactly one row is added. | **Automated Chromium pass assertion present** |
| Edit/rename a page | Browser script renames the new page and checks the rendered title. | **Automated Chromium pass assertion present** |
| Duplicate and reorder pages | Browser script duplicates a page, moves it up/down and checks route/order behavior. | **Automated Chromium pass assertion present** |
| Delete page | Browser script confirms deletion of the duplicate and renamed fixture and checks original fixture count restored. | **Automated Chromium pass assertion present** |
| Edit generated HTML/CSS/JS preview | `scripts/full-code-output.browser.mjs` mocks the provider response and exercises generated HTML/CSS/JS in a sandboxed iframe, including styling, script interaction, navigation, image decode and local form handling. | **Automated Chromium pass assertion present** |
| Save and reload editor project | The inspected desktop browser scripts do not demonstrate a complete user-facing local save → browser reload → restore journey. | **Not established by these scripts** |
| Cloud save/load/version restore | The focus-order script seeds a CI-only local project index and mocks selected publish requests; this is not an end-to-end authenticated cloud persistence acceptance. | **Not established by these scripts** |
| Export ZIP | `scripts/website-zip-local-open.browser.mjs` builds and extracts a multi-page ZIP fixture, opens it through desktop Chrome `file://`, and checks CSS, image decode, JavaScript and relative navigation. | **Automated desktop Chrome ZIP fixture pass assertion present** |
| Export from the actual editor UI | The ZIP script constructs its own fixture using the ZIP library and routing helpers; it does not click the Website Studio export UI to create the archive. | **Not established by this script** |
| Runtime errors | Focus-order and generation scripts collect page errors; ZIP test checks its page error list. | **Covered in the named test paths only** |
| Browser-engine breadth | The inspected scripts launch Playwright Chromium or branded desktop Chrome. | **Chromium/Chrome only; Edge, Firefox and Safari not verified** |

## Existing automated desktop test commands

The repository's `package.json` exposes `npm test` and `npm run build`. The validation workflow installs Playwright and Chrome, then runs:

1. `node scripts/website-studio-focus-order.browser.mjs`
2. `node scripts/full-code-output.browser.mjs`
3. `node scripts/website-zip-local-open.browser.mjs`
4. `node scripts/generation-cancel-retry.browser.mjs`

These are useful automated acceptance components, but they do not collectively prove every item in the master-plan desktop journey. In particular, a real editor-originated export and a full local/cloud save-load-restore round trip need explicit UI-level acceptance.

## Test isolation and safety

- Browser tests use local Vite preview and CI fixtures; the generated-code test uses a mocked provider response.
- The publish-gate checks in the focus-order script intercept API requests and use CI-only fixture identifiers.
- The ZIP test writes to a temporary operating-system directory and removes that directory in its cleanup path.
- No live user project, Production publish, Preview deployment, database mutation or account credential is needed for the documented test paths.
- This record does not assert that the tests were executed during this documentation step. A test's existence and assertions are not a current run result.

## Acceptance outcome

**PARTIAL — desktop acceptance evidence is present for editor opening, page create/edit/duplicate/reorder/delete, generated-code preview, and a desktop Chrome extracted-ZIP fixture.** The repository evidence inspected here does not establish the full user-facing save/reload/cloud-restore flow or export initiated from the editor UI. The inspected desktop automation is limited to Chromium/Chrome and does not prove Edge, Firefox or Safari.

To close the remaining acceptance gaps, run and capture an isolated desktop journey that creates a project, edits it, saves locally, reloads and restores it, performs cloud save/load/version restore against an explicitly authorized isolated test target, then exports through the actual editor UI and opens the resulting ZIP. Record browser name/version, OS, test run URL, and pass/fail output. Do not use Production data or provision paid infrastructure to make the test pass.

No Production/Preview deployment, live customer data access, D1/R2/Worker provisioning, account/billing change, paid service, secret access, main-branch change, PR merge, or unrelated project change was performed.
