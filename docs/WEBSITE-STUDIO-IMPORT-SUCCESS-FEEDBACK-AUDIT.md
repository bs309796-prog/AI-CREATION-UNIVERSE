# Website Studio — Import Success Feedback Audit

**Micro-step:** WS-MICRO-028  
**Date:** 17 December 2026  
**Scope:** success feedback for supported project/import package formats in the editor.

## Supported import paths and observed success feedback

| Import type | Source path / handler | Success feedback | Success-state effects | Notes |
|---|---|---|---|---|
| Private project JSON backup | `src/WebsiteStudio.jsx`, `importProject` | Authenticated cloud restore: “Backup imported. Verified cloud hosting settings were restored from your authenticated project.” Local-only: “Backup imported locally. Saved hosting/domain status was not trusted; re-publish and re-verify before using the old URL.” | Replaces editor only after parsing, UUID/Owner Key validation and normalization; restores trusted hosting state only after cloud authentication; resets history and active page. | Two distinct success outcomes correctly explain trust boundary. |
| Existing HTML file | `importExistingHTML` | “Existing HTML imported into a new project. Open Advanced Code Editor to edit its HTML/CSS.” plus parser warnings. | Creates a fresh project, sets rendered preview, active page and clears published/domain UI state. | Clear that import creates a new project. |
| Website ZIP | `importExistingWebsiteZip` → `applyImportedWebsite` | “Website ZIP imported as a new project…” plus embedded asset count, media-rights manifest result and warnings. | Applies normalized new project, clears old publish/domain state and reports asset embedding. | Detailed success feedback; archive parsing happens before state replacement. |
| Website folder | `importExistingWebsiteFolder` → `applyImportedWebsite` | “Website folder imported as a new project…” plus embedded asset count, media-rights manifest result and warnings. | Same normalized new-project path as ZIP. | Folder selection cancellation is separately recorded as cancelled. |
| Reusable component package JSON | `importReusableComponent` | “Imported ‘[component name]’. Its semantic design-token references use this project's token palette.” | Adds component only after parse/validation; creates unique ID and respects 30-component cap. | Success message exists, but unlike the main website import handlers this path does not record `website_import` success diagnostics. This is a telemetry consistency gap, not missing visible success feedback. |

## Cross-cutting observations

- Main project import handlers use a consistent user-facing `setMessage` success path and emit sanitized `website_import` success diagnostics.
- JSON backup feedback differentiates authenticated cloud restore from local-only restore and explicitly warns that saved hosting/domain status was not trusted.
- HTML/ZIP/folder imports explicitly identify that the result is a new project.
- ZIP/folder share a helper that reports imported local asset count, media-rights restoration counts and parser warnings.
- Reusable-component import has visible success feedback, but its success/error/cancel paths do not emit the same diagnostics event. Record as a follow-up for telemetry consistency; do not misrepresent it as no success message.
- File-picker cancellation for JSON, HTML, ZIP and folder imports is recorded as cancelled. Reusable-component cancellation returns silently; this belongs to the next cancellation-outcome audit, not this success-feedback step.

## Evidence limits

- Source-level inspection only. No browser/Android import was executed and no tests were run in this documentation audit.
- Exact user-visible message rendering, screen-reader announcement and successful end-to-end asset fidelity still require final integrated Preview acceptance.
- No underlying feature task is marked DONE by this audit.

**Result:** WS-MICRO-028 audit deliverable complete. Next: WS-MICRO-029 — verify import cancellation outcome is recorded accurately.  
**Production impact:** none; no source/runtime/database/settings/secrets/DNS/paid/Nexus changes.
