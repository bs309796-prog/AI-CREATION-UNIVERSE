# Website Studio Completion Plan

Repository: bs309796-prog/AI-CREATION-UNIVERSE
Baseline branch: main
Baseline commit: 90894b0bf00f9abb8256423eb32df022d85ce210
Work branch: website-studio-completion

## Current architecture verified from source

- `src/main.jsx` routes the Website Studio menu to `src/WebsiteStudio.jsx`.
- `src/WebsiteStudio.jsx` is the active, more feature-rich editor. It includes AI generation via `POST /api/generate`, page and section management, section reordering, image upload as data URLs, theme settings, SEO settings, device preview, local-device save/load, JSON import/export, and ZIP export.
- `src/studio/WebsiteBuilderV2.jsx` exists but is not imported by the app entry point. It is not the active Builder.
- V2 uses a separate schema and renderer (`websiteSchema.js`, `websiteRenderer.js`). Its current editor has fewer section editing controls than the active Builder. Do not switch the app to V2 until feature parity and migration tests are complete.
- `functions/api/generate.js` contains a Gemini-backed website generation endpoint and schema normalization. The endpoint and real AI generation have not yet been runtime-tested as part of this audit.
- `package.json` includes React, Vite and JSZip. Supabase client is installed, but installation alone does not prove that project storage/auth is configured.

## Verified source capabilities (not yet end-to-end tested)

1. AI website generation request from the active Builder.
2. Up to 8 pages and 20 sections per page in the active Builder.
3. Page create, rename, duplicate and delete.
4. Section add, edit, delete, move and drag reorder.
5. Section image upload, limited to 2 MB in the active Builder.
6. Theme colors and font controls.
7. SEO title and description controls.
8. Desktop, tablet and mobile preview.
9. Save/load in browser localStorage on the current device only.
10. JSON project import/export.
11. Static multi-page HTML ZIP export.

## Known gaps / risks

- Project save/load is local to one browser/device; there is no verified cloud project persistence or account ownership integration.
- The active Builder's contact/form preview and static export are demo-only; they do not submit to a real backend.
- ZIP export produces static HTML. It does not deploy or publish a live site.
- AI generation, export output, responsive behavior and import compatibility still require runtime/build testing.
- The active Builder and V2 have different data shapes. Active Builder uses `seo`; V2 uses `settings.seo`. They must not be mixed without an explicit migration/normalization layer.
- V2 is incomplete relative to the active Builder (for example, narrower section editing UI and fewer editing controls); keep it disconnected for now.
- No claim of completion is made by this source audit.

## Completion sequence

### WS-01 — Stabilize current active Builder
- Preserve existing functionality.
- Resolve data-shape inconsistencies and validate AI response normalization.
- Verify page/section limits and unique slugs.
- Verify image size/type handling and preview behavior.
- Verify ZIP page paths and navigation links.

### WS-02 — Complete editing experience
- Improve section-specific controls and component settings.
- Add undo/redo, duplicate section, and safer reorder behavior.
- Improve mobile editor usability and preview accuracy.
- Add accessibility and validation checks.

### WS-03 — Project management
- Keep local save/import/export reliable.
- Implement authenticated cloud save/load only after confirming a configured database/storage provider.
- Add project listing, rename, duplicate, delete, and version history.

### WS-04 — AI creation
- Test generation endpoint against configured provider.
- Add robust validation, clear error handling, retry behavior, and safe limits.
- Preserve a provider-neutral interface for future multi-AI support.

### WS-05 — Publish and production features
- Add real publishing/deployment workflow with user consent.
- Implement real form submission integrations where requested.
- Add SEO/social metadata, custom domain guidance, and production checks.

### WS-06 — Final verification
- Run production build.
- Test each editor action, AI generation, save/load, import/export, preview breakpoints, and generated ZIP.
- Record actual pass/fail evidence before marking any item complete.

## Status

- Initial source audit: completed.
- Active Builder selection: keep `src/WebsiteStudio.jsx` active for now.
- Runtime/build verification: pending.
- Overall Website Studio completion: not complete.
