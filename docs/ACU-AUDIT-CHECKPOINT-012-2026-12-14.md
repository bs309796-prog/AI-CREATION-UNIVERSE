# ACU Master Technical Audit — Checkpoint 012
Date: 2026-12-14
Branch reviewed: website-studio-step1-editor-accessibility
Exact source reviewed: `src/WebsiteStudio.jsx` at the branch's current fetched version.
Mode: Read-only source/callsite trace. No code edits or runtime tests.

## Callsite trace for Checkpoint 011 helper modules

### Confirmed integration
- `restoreCurrentWebsite` initializes editor state directly from localStorage and passes parsed project to `normalizeWebsite`.
- `persistCurrentWebsite` is called by a debounced effect with the full `website` object.
- `attachCurrentWebsiteFlush` flushes the same full current website object on pagehide/unmount.
- `appendLocalVersionSnapshot` is used when saving a named local project; it stores the prior project snapshot.
- Undo/redo helpers are integrated into editor state transitions.
- `prepareWebsiteZipImport` and `prepareWebsiteFolderImport` are called by their respective import handlers; imported content is applied after helper validation.
- `triggerBlobDownload` is reused for Store CSVs, reusable-component JSON, and private project backup.
- `getContactSubmitUrl` is used in generated/published website form rendering for Pages-hosted flows; shared hosting uses same-host contact endpoint.
- `safeLinkTarget` is passed through import/render/reusable-component pathways.

### Critical confirmed Owner Key persistence gap
- The active editor autosave effect passes the complete `website` object to `persistCurrentWebsite`; nearby source comment explicitly says the object includes stable Website ID and private Owner Key.
- pagehide flush also serializes the complete current website object.
- Local version history appends the prior full website object.
- Cloud-project shortcut state is initialized from localStorage entries containing both `projectId` and `ownerKey`; `rememberCloudProject` writes `ownerKey` into the shortcut entry and the state persistence effect stores the shortcut list.
- Private backup intentionally exports the complete website JSON and displays a warning that it contains Owner Key; this is an intentional sensitive export, distinct from automatic persistence.
- Therefore Owner Key sanitization is not integrated into all persistence writers. WS-SEC-001 / Owner Key migration must remain INCOMPLETE. This is not merely an unverified possibility: active source confirms automatic localStorage persistence of Owner Key through current project, history and cloud shortcut data paths.
- Do not claim the in-memory session-vault migration has secured all device persistence.

### Other helper integration observations
- ZIP importer callsites catch errors, report generic validation diagnostics and reset file inputs. No browser/device execution performed.
- ZIP export helper is used in multiple flows; no mobile browser download acceptance performed.
- Safe URL/link helper integration is partial by callsite category; all callsites and generated output routes still need full trace.

## Required remediation/testing (not performed)
1. Route every automatic local persistence writer through explicit credential-stripping projections, including current autosave, pagehide flush, named project saves, version history and cloud shortcut index.
2. Keep Owner Key only in verified session memory; preserve an intentional, user-confirmed private backup flow if product requirements demand it, with strong warning and explicit action.
3. Add tests that seed Owner Key in current project, saved project, version history and cloud shortcut state, then assert no automatic localStorage value contains the credential.
4. Add migration/recovery tests for existing browser records that already contain Owner Key; ensure old keys are not silently restored into editor state.
5. Trace all owner-only API actions, Inbox/Blog/Store/publish/domain paths and verify credential source is session-only.
6. Run unit tests and browser/mobile acceptance after fixes on isolated branch only.

## Audit status
This callsite trace confirms a security blocker and makes the earlier helper-only finding more concrete. Full codebase audit remains NOT COMPLETE. No tests were executed, no source code changed, no D1 writes, no Cloudflare setting changes, no PR merge/deploy and no spending.
