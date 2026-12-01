# Website Studio — Phase B implementation traceability

Date: 2026-12-01  
Repository: `bs309796-prog/AI-CREATION-UNIVERSE`  
Implementation branch: `website-studio-android-workspace` (active Android/export source work)  
Production branch: `main` — intentionally unchanged

This checklist maps the approved Master Product Plan's Phase B requirements to source implementation. **Source implementation is not the same as verified completion.** The source implementation pass is now complete; the consolidated acceptance suite, actual Preview integrations, exported-site browser checks, and owner approval are the next phase and have not been run.

| Phase B requirement | Source implementation | Current state / remaining work |
|---|---|---|
| Prompt-to-website and multi-page generation | `functions/api/generate.js`, `src/WebsiteStudio.jsx` | Implemented in source; real Gemini behavior remains for final audit |
| Business, portfolio, gaming, e-commerce, blog/news, landing-page templates | `WEBSITE_TEMPLATES` in `src/WebsiteStudio.jsx` | Business, portfolio, restaurant, SaaS/landing, blog, dedicated news/magazine, online-store showcase, and gaming templates exist |
| HTML/CSS/JS editor and React source | Advanced Code Editor and full-code generation | Implemented in source; generated code is user-controlled and must be reviewed before publishing |
| Header/footer editing | Website model, Theme Settings, visual preview and HTML renderer | Editable brand, nav visibility, sticky header, footer text and visibility |
| Text, image, CTA, color, font, spacing, layout and theme editing | Active Website Studio section controls | Implemented in source |
| Visual editing and drag/drop | Active section/page editor | Implemented in source |
| Desktop/tablet/mobile and rendered-site preview | Preview controls and sandboxed rendered export | Implemented in source; browser/device acceptance remains deferred |
| Undo/redo and safe editing history | 50-snapshot local history | Implemented in source |
| Image, icon and custom-font upload | Image handling, section `iconImage`, optimized raster uploads, and embedded `.woff2` / `.woff` / `.ttf` / `.otf` custom fonts in `src/WebsiteStudio.jsx` | Image upload/URL, icon upload/URL and custom font upload are implemented in source; files are size-limited and included in preview/export. Browser, ZIP, cloud-size and cross-device acceptance remains deferred |
| Contact/lead forms and real backend submission | `functions/api/contact-submit.js`, exported native forms, shared Worker route | Implemented in source; Pages submissions validate the browser Origin against the saved published domains; shared-hosted forms route through the verified-host Worker. Real D1 runtime remains unverified |
| Owner Inbox, spam/rate protection, privacy, retention, delete/export | Contact Inbox APIs, migrations 0001/0004/0007, Worker Cron | Implemented in source; migration and Cron runtime setup remain |
| Generated-site login/registration | Dedicated `login` and `register` section types in the active Website Studio and AI schema; exported forms use the configured Supabase Auth public client | Implemented in source; actual email/password sign-up, sign-in, confirmation redirects and RLS remain final Preview/runtime acceptance items. Platform account authentication for AI Creation Universe itself remains a separate Phase G dependency |
| Database/API integrations and secret safety | Supabase public client and HTTPS REST helper in Website Studio | Public-key/public-API options implemented. Private credentials must be stored on a separately secured server/Worker; see `WEBSITE-STUDIO-API-INTEGRATIONS.md` |
| Local save/load and authenticated cloud projects | Local project store and `functions/api/cloud-project.js` | Implemented in source; Owner Key authentication and D1 migrations/binding required |
| List/open/rename/duplicate/delete and version history/restore | Cloud project API, Studio UI and device-local cloud-project directory | Current project supports cloud load/rename/duplicate/delete/history/restore; this device can remember/open up to 50 cloud projects using locally stored Owner Keys. Account-wide cross-device listing remains a Phase G dependency |
| JSON import/export and HTML/CSS/JS/source ZIP | Local project and ZIP export, `src/studio/zip-download.js` | Implemented in source; ZIP uses an attached download anchor and delayed object-URL cleanup for mobile browsers; Android extracted-ZIP navigation remains a known final-audit item |
| Import and edit an existing HTML website | `Import Existing HTML` in `src/WebsiteStudio.jsx` | Single-page HTML file import creates a fresh isolated project and loads markup/styles into Advanced Code Editor; unsafe scripts, embedded frames, inline event handlers, and unsafe links/images are stripped; JavaScript is not auto-imported |
| Independent exported-site validation | Not run during source implementation | Required in the consolidated acceptance phase before Website Studio can be described as end-to-end complete |
| Stable publish/update URL | Pages publisher and shared R2 publisher | Implemented in source; real provider setup/runtime evidence remains |
| Custom-domain add/status/verification/retry | Pages custom-domain API plus Cloudflare for SaaS shared-domain API | Implemented in source; shared SaaS zone, fallback origin, migration 0008, secrets, DNS and TLS are not provisioned |
| SEO, canonical, Open Graph, sitemap and robots | Export/publish renderer and SEO file builder | Website-wide defaults plus optional per-page title/description overrides; audit checks missing/duplicate page metadata and common length guidance; canonical, Open Graph, sitemap and robots generated from the publish target |
| Pre-publish content/link/accessibility/SEO/contrast checks | `auditWebsite` | Checks SEO fields, slugs, page content, button destinations, image alt text, text contrast, custom HTML links, unsafe new-tab links, external CSS imports, custom forms, risky custom code and likely private secrets; error-level findings automatically block publishing while warnings remain reviewable; accuracy/false-positive review remains in final audit |
| Usage quotas, authentication, rate limits and cost controls | Daily IP-hashed generation quota, Owner Key checks, contact and shared-publish rate limits | Source controls implemented; full user-account authentication is Phase G and remains a public multi-user launch dependency |
| Production-scale hosting beyond one Pages project per site | Shared Worker + private R2 immutable releases, rollback and scheduled retention | Source architecture implemented; isolated Preview D1/R2, Worker deployment, migrations 0005–0010, DNS/TLS and Cron provisioning remain |
| Shared release retention and rollback coordination | Migration 0009 cleanup locks, migration 0010 archive timestamps, Worker Cron and rollback guards | Source implemented; archived releases are retained 30 days from archive time and interrupted cleanup resumes safely. Preview D1/R2 and Cron runtime verification remain |

## Latest source implementation update — 2026-12-01

- Added mobile-safe ZIP download handling: the temporary anchor is attached before clicking and its object URL is retained for 60 seconds so Android browsers have time to hand off the download.
- Added a device-local cloud-project directory for up to 50 known projects, with Open and Forget-on-this-device actions. It stores Owner Keys locally and is explicitly not presented as account-wide or cross-device sync; the full account-wide directory remains tied to Phase G identity.
- Added page-level drag-and-drop reordering and up/down controls, matching the existing section reorder behavior.
- Added editable page URL slugs with duplicate-safe normalization; the first page retains the homepage `/` path when page order changes.
- Added optional per-page SEO titles and descriptions; exported pages use their own metadata or fall back to website-wide defaults.
- Expanded pre-publish review to include unsafe custom HTML link destinations, external links opening new tabs without `noopener`/`noreferrer`, and external CSS imports.
- Hardened contact submission so a public Website ID alone cannot route messages across tenants. The Pages contact endpoint checks the browser Origin against the project's saved published URL/custom domain and verified shared-domain records. Shared-hosted exported forms now post to their own hostname so the Worker can derive the tenant from its verified domain record.
- These source changes have not been tested or deployed; they remain part of the later consolidated final audit.

## Android ZIP export usability — source update (2026-12-01)

- Added visible ZIP-compression progress to the Website Studio export action so Android users can tell that a large archive is still being prepared.
- Disabled the export action while a ZIP is being generated to prevent accidental repeated taps and competing large in-memory ZIP jobs on mobile devices.
- The export busy state is reset in a `finally` path after success or failure, and errors now use a safe fallback message when no error text is available.
- This improves feedback and reduces duplicate work but does not establish that Android extraction or local multi-page navigation is fixed. No tests, build, browser checks, Preview deployment or device checks were run.

## Android export entry page — source update (2026-12-01)

- Website ZIP exports now include a responsive `START-HERE.html` file with a large homepage link, direct links to every exported page, and Android guidance for the known `ERR_FILE_NOT_FOUND` case.
- The start page explains that the complete ZIP must be extracted into one folder and that `START-HERE.html` or `index.html` must be opened from the extracted folder, not from the archive viewer. It does not replace or rename the actual `index.html` homepage.
- Page link targets are generated from the same root-level filenames used by the ZIP exporter and are HTML-escaped.
- This is a source-level usability improvement, not proof that Android file-manager/browser navigation now works. No tests, build, Preview deployment or device checks were run.

## Editor accessibility refinements — source update (2026-12-01)

- Added explicit label-to-control associations for the custom HTML, CSS, JavaScript and React JSX source editors.
- Disabled spellcheck in source-code fields to avoid mobile keyboard autocorrection corrupting code while editing on Android.
- Added `aria-pressed` state to Visual Editor, Rendered Website, and responsive device preview selectors so assistive technology can identify the selected mode.
- Source-only update; no tests, build, browser/device checks or deployment were run.

## Mobile ZIP download fallback — source update (2026-12-01)

- After ZIP generation, the exporter now keeps the generated Blob URL available for ten minutes and renders a visible, large-touch-target `Download Website ZIP` link beneath the status message.
- The automatic download remains in place; the manual link is a second user-initiated path for mobile browsers that do not begin a download after asynchronous ZIP compression or whose download UI is delayed.
- This improves recoverability but does not prove the Android download or extraction issue is resolved. No tests, build, browser/device checks or deployment were run.

## Development sequencing

1. Finish any remaining source-level gaps in Phase B without running the acceptance suite.
2. Reconcile all migrations and Worker/API bindings for isolated Preview.
3. Only after source implementation is complete, restore/dispatch the GitHub validation workflows.
4. Run the full regression suite and production build.
5. Complete real Preview integrations and independent exported-site checks on Android and desktop.
6. Fix every discovered issue and repeat affected regression checks.
7. Update this matrix with evidence and ask the owner before any Production merge or deployment.

## Safety state

- No Production deployment or Production D1 migration has been performed by this implementation pass.
- Shared hosting and shared custom domains remain disabled until their isolated Preview infrastructure and secrets are configured.
- Feature-branch CI is set to manual dispatch while implementation continues; main-branch CI remains active.
- Do not mark Website Studio 100% based on this source checklist alone.


## Existing website HTML import — source implementation (2026-12-01)

- Added an `Import Existing HTML` action for `.html` / `.htm` files up to 5 MB. The import creates a fresh Website ID and Owner Key, so it cannot overwrite the source site's cloud identity, published URL, or custom-domain ownership.
- Extracts the document title, description, language, body markup, inline styles, and safe HTTPS stylesheet references into the Website Studio project. The imported markup and styles are editable in Advanced Code Editor and included in the normal preview/export/publish pipeline.
- Removes script elements, embedded frames/objects, base/refresh elements, inline event handlers, unsafe link/image targets, and form submission destinations during import. JavaScript is deliberately not executed or imported automatically; trusted scripts can be reviewed and added manually.
- This source change has not been tested or deployed; validation remains part of the consolidated final audit.


## Additional source hardening — 2026-12-01 (not tested)

- AI generation now has explicit retry actions and a live 5,000-character prompt counter/limit in addition to the indeterminate progress indicator.
- Pre-publish audit detects the exact private Owner Key anywhere in public page content and common API-secret patterns in exported website content/custom code. Error-level findings block publishing; warnings remain reviewable.
- Page SEO audit now checks missing and duplicate titles/descriptions as well as common length guidance. Public HTTPS hero/content images supply Open Graph and Twitter sharing-image metadata.
- Visual and rendered contact-form previews are disabled to prevent accidental writes to a real inbox. Published shared-hosting forms use the same-host Worker endpoint; Pages forms use the central Origin-checked endpoint.
- Private JSON backups now use the mobile-safe download helper. Local/cloud duplicates receive new project identities and do not inherit old hosting/custom-domain state.
- Imported provider/domain status is restored only from D1 after the backup's Owner Key authenticates the original cloud project; offline/non-cloud backups have provider status reset and require re-publishing/re-verification.
- Cloud project opening now preserves the already-active Owner Inbox state instead of resetting it after a cloud load.
- Added a dedicated News/Magazine template and removed sample SaaS/store copy that implied account, billing or order-management features not provided by the template.
- These changes remain source-only. No tests, build, Preview deployment, migration or runtime checks were run for this update.


## Existing HTML import asset transparency — source update (2026-12-01)

- The single-file HTML importer now counts relative image/media references and warns that those local files are not bundled by a single-file import. Users are told to upload the assets separately and update paths before publishing.
- This is a source-only usability safeguard; no tests, build, browser preview, or deployment were run. It remains queued for the consolidated final audit.


## Existing HTML import wiring review — source update (2026-12-01)

- A follow-up source inspection found that the new HTML import button and file input referenced a React ref that had not been declared. Added the missing `existingHtmlImportRef` hook so the button and hidden file input share the same ref.
- Reconciled every `*.current` ref usage in the active Website Studio component against its `useRef` declarations; no remaining undeclared ref names were found in that source inspection.
- This was a static source review only, not a test or build. Full behavior validation remains deferred until the Website Studio implementation phase is complete.

## Master roadmap gap review and iterative AI editing — source update (2026-12-01)

- Reconciled the original Website Studio roadmap capabilities against the active Website Studio component and the current completion plan. Confirmed the active builder includes structured multi-page AI generation, full HTML/CSS/JS/React generation, templates, visual editing, section/page management, responsive preview, undo/redo, local/cloud project operations, version history, ZIP/JSON export, contact forms/inbox, API integrations, SEO, Pages publishing/domains, and shared Worker/R2 publishing/rollback source.
- Found a meaningful source-level omission: the AI prompt could create a new website or generate code, but could not revise the currently open structured website from a follow-up prompt while preserving its existing project identity.
- Added the reviseWebsite generation mode. It accepts a bounded current-site schema, strips private project credentials and local binary image payloads, validates and normalizes the AI response through the existing website schema builder, and uses the same provider-neutral adapter, daily quota, request-size limits and Preview write-isolation guard.
- Added the Website Studio action Update Existing Website with AI. The user can describe targeted changes; the editor applies the returned site structure while preserving Website ID, Owner Key, published URL, hosting/domain state, custom code, global header/footer and existing image assets. A matching retry action is included.
- Bounded the revision payload to 40 KB in the client and 42 KB after server normalization so large projects fail with a clear message rather than silently exceeding the API request limit.
- Updated docs/WEBSITE-STUDIO-API-INTEGRATIONS.md and docs/WEBSITE-STUDIO-COMPLETION-PLAN.md to document the feature and reconcile roadmap scope.
- Existing-site import is currently a safe single-file HTML import, not a complete multi-file ZIP/folder asset importer. Relative local media references are detected and surfaced as a warning; assets can be uploaded separately. Do not mark full-site ZIP import complete.
- Remaining external/operational items (real Gemini credentials, Preview D1/R2/Worker, migrations, Cloudflare for SaaS/DNS/TLS, Pages credentials, runtime publishing/contact checks, extracted ZIP/browser/Android behavior, accessibility and cross-device visual parity) remain in the single final verification phase. Separate Master Product Plan phases for multi-AI, user accounts, billing, Game/App Studio and marketplace are outside Website Studio scope.
- Source-only work: no tests, builds, browser previews, deployments, Cloudflare changes, migrations or Android checks were performed.

## Generated-site login and registration — source update (2026-12-01)

- Compared the explicit master-roadmap requirement for website login/registration against the active section library and found that dedicated auth section types were absent.
- Added `login` and `register` section types to the active Website Studio editor and the AI generation/revision schema.
- Added accessible exported HTML forms wired to the configured Supabase Auth client (`signInWithPassword` and `signUp`); registration includes client-side password confirmation. Missing Supabase configuration leaves forms disabled with an explicit explanation.
- Added a pre-publish quality-check error when auth sections exist without a Supabase Project URL and public publishable/anon key. Added setup guidance for Email/Password provider, Auth Site URL/redirect allowlist and RLS.
- Passwords go directly to the website owner's Supabase Auth project; they are not written to Website Studio D1 or Owner Inbox. No service-role/private key is embedded in generated site code.
- Live Supabase Auth, email confirmation, redirect allowlist, RLS and actual sign-in/sign-up flows remain for the final consolidated runtime audit. No tests/build/preview/deployment were run during this source phase.

- Follow-up source reconciliation: login/register sections are excluded from the generic CTA-link quality warnings because they submit to Supabase Auth rather than navigate to a contact anchor. This keeps the pre-publish audit focused on the correct integration requirement.

- Added the matching disabled login/register form representation to the visual editor preview so the new section types are visible in both visual and rendered/exported website views; authentication remains intentionally unavailable inside the visual-editor mock preview.


## AI revision identity and editor-metadata preservation — source update (2026-12-01)

- A second review found that AI revision previously merged existing section metadata by array index. Inserting, deleting or reordering a section could therefore attach an existing section's visual settings and image alt text to the wrong section; page-level SEO overrides could also be dropped.
- The revision request now includes the existing page and section IDs, page-level SEO fields, image alt text and per-section background/text colors, alignment and spacing. The revision prompt explicitly requires stable IDs for unchanged content and unique IDs only for new content.
- The API validates and preserves safe existing IDs and normalizes the optional editor metadata. The client now matches pages/sections by stable ID first, then by page slug or exact section type/title as a compatibility fallback; page SEO and unchanged image/section metadata remain attached to their original content.
- This is source-only implementation. No tests, builds, previews, deployments, migrations, Cloudflare changes or Android checks were run.

## Image, icon and custom font uploads — source update (2026-12-01)

- Added per-section icon image upload and HTTPS URL support. Icons render in the visual editor preview and generated/exported/published HTML; decorative icons use empty alt text and are hidden from assistive technology.
- Added custom font upload for WOFF2, WOFF, TTF and OTF files, a font selector, font removal, and generated `@font-face` rules in both the visual preview and exported/published pages.
- Upload limits: icons up to 120 KB each and included in the existing 900 KB embedded-image budget; up to four custom fonts, 120 KB each, with 360 KB total embedded font data. Fonts are validated by extension, file signature, and normalized MIME/data URL shape before storage.
- AI website revisions now preserve existing icon URLs and custom font selections; local custom binary assets remain local project data and are not sent to the AI provider.
- Source-only implementation. No tests, builds, previews, deployments, migrations, Cloudflare changes or Android checks were run.


## Rendered preview isolation — source update (2026-12-01)

- The rendered preview now disables custom JavaScript and the live Supabase/REST bootstraps. Supabase login/register forms are therefore visibly disabled in preview; contact submissions remain disabled as before.
- Custom HTML is sanitized for preview by removing scripts and embedded frames/objects, stripping inline event handlers and script-bearing URL attributes, and neutralizing custom forms (their layout remains visible but submit actions are disabled). The published/exported HTML retains the owner's custom code, subject to the pre-publish audit warnings.
- The preview UI now accurately states that external images, fonts and CSS resources may still load; it no longer claims that all network requests are blocked. The iframe remains sandboxed without same-origin or form permissions.
- AI revision normalization now omits invalid optional section design values rather than overwriting existing settings with defaults.
- Source-only implementation; no tests/build/preview/deployment were run.


- Added a client-side serialized project-size estimate to the pre-publish audit and Cloud Save action. It warns near 1.35 MB and blocks publish/Cloud Save above the server's 1.5 MB project limit, with guidance to reduce embedded assets or custom code.

- AI revision requests now identify locally uploaded image/icon assets without sending their binary data to the provider. Explicit remove flags let the AI clear an image, hero background or icon when requested while preserving existing local assets for ordinary edits.

- Custom fonts are also copied into the optional Vite React source ZIP export under `public/fonts/`, with matching `@font-face` rules in the React starter stylesheet.
- Fixed the initial full-website AI schema so it retains the unique page-level SEO title and description fields requested by the generator prompt; previously those fields were normalized only for iterative revisions.


## 2026-12-01 — Owner Inbox complete paging and CSV export source update

- The Owner Inbox API now supports bounded cursor pagination (maximum 100 rows per page), ordered by descending message ID, with `hasMore` and `nextBeforeId` metadata.
- Website Studio now provides a Load Older Messages action and resets pagination state when the active project changes.
- CSV export now fetches all remaining pages before generating the download, up to a defensive 5,000-message cap; if older messages remain beyond the cap, the UI reports that the export is partial instead of claiming it exported everything.
- Existing per-message read/delete actions and per-project retention settings remain owner-key authenticated and project-scoped.
- Source implementation only. No tests, build, Preview/runtime, D1 migration, deployment, or Production changes were run. Acceptance evidence is still pending the later consolidated testing phase.


## Acceptance phase started — 2026-12-01

- Re-enabled the Website Studio validation workflow for pull requests targeting `website-studio-generation-quotas`; it runs the Node.js regression suite and Vite production build only. It does not deploy or run the Preview smoke step on pull-request events.
- Added focused Owner Inbox cursor-pagination regression cases for newest-first paging, cursor continuation, terminal-page metadata, and invalid cursors.
- Actual CI execution and all runtime/browser acceptance evidence remain pending; no Production deployment or merge is authorized by this change.


## First automated acceptance run — 2026-12-01

- GitHub Actions run `46607662027` on the Owner Inbox acceptance branch completed successfully after updating stale test expectations/mocks uncovered by the first run.
- Regression suite: **179 passed, 0 failed**.
- Vite production asset build: **passed** (`vite v6.4.6`, build completed successfully).
- The run was pull-request-triggered, so the Cloudflare Preview smoke-test step was skipped by design. This result does not verify Cloudflare D1/R2 bindings, real Gemini credentials, publishing/custom-domain services, contact delivery, Android ZIP navigation, or desktop/mobile browser behavior.
- No Production deployment, D1 migration, Preview resource provisioning, or PR merge was performed.

## Android-first Website Studio workspace refinements — 2026-12-01 (source-only)

- Added a horizontally scrollable mobile project-action toolbar with an accessible toolbar label, keyboard focus support, and a visible swipe hint; all existing actions remain available.
- Made the Website Studio workspace and editor columns fit narrow screens without horizontal page overflow.
- Increased mobile input, select, textarea, page/section reorder, and editor action touch targets to at least 44px; mobile text inputs use 16px to avoid browser auto-zoom.
- Kept the project action toolbar sticky below the mobile application header while scrolling, with safe-area-aware top/bottom spacing.
- Clarified that page/section up/down controls are the touch-friendly reorder method on phones; drag-and-drop remains available where supported.
- Updated the document viewport to support edge-to-edge safe areas and Android Chrome's resize-content behavior when the software keyboard opens.
- These are source-level layout/accessibility improvements only. Android portrait/landscape, keyboard overlap, touch interactions, preview sizing, and ZIP extraction remain unverified and must be included in the later acceptance phase. The earlier Android ZIP ERR_FILE_NOT_FOUND report is not claimed resolved.

### Exported website mobile defaults — 2026-12-01 (source-only)

- Generated/exported HTML now opts into viewport safe-area support and resize-content behavior for mobile software keyboards.
- Generated websites apply mobile touch-friendly minimum heights to buttons, links, and form controls; form text uses 16px to avoid mobile browser auto-zoom; long headings and text are allowed to wrap safely.
- This is a source implementation update only. Real generated-site Android browser behavior and ZIP extraction have not been checked.
- Touch-specific media rules also apply 44px controls and 16px form text on coarse-pointer devices regardless of viewport width, covering Android landscape and larger touch tablets.


## Android ZIP path consistency — source update (2026-12-01)

- Added `src/studio/website-export.js` as the single source of truth for exported page filenames. ZIP entries, exported-site navigation links, canonical page paths, and `START-HERE.html` links now use the same filename mapping.
- Added `tests/website-export.test.js` for homepage naming, multi-page filename consistency, path traversal resistance, and start-page link mapping.
- This closes a source-level path drift risk that could produce missing sibling-page links after extraction. It does not establish that Android archive extraction or file-URI navigation works on every device; real Android testing remains mandatory.
- Tests/build/device checks have not yet been run for this update.


## Responsive editor panels and disclosure accessibility — source update (2026-12-01)

- Added explicit `aria-expanded` and `aria-controls` state to Theme, Database/API Integrations, SEO, and Advanced Code Editor disclosure controls, with named region containers for assistive technology.
- Improved editor control sizing and narrow-screen behavior: 44px minimum button targets, bounded input/textarea/select widths, and min-width-safe accordion content. Existing one-column mobile editor layout remains in place.
- Added `tests/website-studio-panels.test.js` to check disclosure wiring, named regions, touch targets, and responsive overflow safeguards.
- Source-only change. Automated tests, Vite build, Android device testing, and browser verification have not yet been run. No deployment or Production change was made.


## HTML import relative asset detection — source update (2026-12-01)

- Moved relative image/media reference counting to immediately after HTML parsing and before unsafe-node/path sanitization. Previously, unsupported relative `src` / `poster` attributes could be removed before the warning count, causing the importer to miss assets that cannot be bundled from a single HTML file.
- The import warning now receives the pre-sanitization count, so users are told when relative media files need to be uploaded separately and their paths updated.
- Added a regression assertion that the count happens before sanitization and the warning remains present.
- Source-only; automated tests and Vite build have not been executed. Actual Android file-picker, HTML import, and asset relinking still require device acceptance. No deployment or Production change was made.


## Companion image assets for imported HTML — source update (2026-12-01)

- Added `src/studio/website-assets.js` to normalize relative image paths, reject absolute/URL/traversal paths and unsupported extensions, deduplicate stored assets, and enforce a 900 KB aggregate storage budget.
- HTML import now retains safe relative image `src` / `poster` paths instead of stripping them, allowing matching companion files to resolve after ZIP extraction.
- Advanced Code Editor now includes a multi-file companion image uploader (PNG/JPG/WebP/GIF), a list/removal control, and per-file (300 KB), count (50), and project-total (900 KB) limits. Uploaded files are added to the project model and exported into their relative ZIP paths.
- Added `tests/website-assets.test.js` for path safety, dot-relative paths, deduplication, allowed data URLs, and storage budget enforcement.
- This does not automatically import video/audio, CSS background assets, or non-image files. Browser folder-path behavior and Android multi-file selection still require real-device acceptance. Tests/build have not been run; no deployment or Production change was made.


## Android native file and colour picker controls — source-only update (2026-12-01)

- Added coarse-pointer styles for visible file inputs used by section images, section icons, custom fonts, and imported companion assets: full-width layout, 48px minimum control height, readable text, and a larger styled file-selector button.
- Added 44px minimum colour-picker targets for section and global theme colours. Hidden JSON/HTML import inputs retain their hidden state.
- Extended `tests/website-studio-panels.test.js` with source assertions for these touch styles.
- This improves source-level touch sizing only; browser-native picker UI, multi-file selection, folder path preservation, Android keyboard overlap, and portrait/landscape behavior remain unverified. Tests/build/device checks were not run; no deployment or Production change was made.


## Android page-management dialog refinement — source-only update (2026-12-01)

- Pages Manager rename and delete no longer rely on native `window.prompt` / `window.confirm`; they open a consistent in-app dialog.
- The rename field is labelled and capped at 80 characters; page URL slug uniqueness continues to use the existing helper. Empty names cannot be submitted.
- Delete requires an explicit action and preserves the invariant that at least one page remains.
- Dialog uses `role="dialog"`, `aria-modal`, labelled/description references, Escape cancellation, Enter-to-save, a scroll-bounded panel, and safe-area-aware overlay spacing.
- Added regression source assertions in `tests/website-studio-panels.test.js`. Tests/build and actual Android/assistive-technology checks were not run. No Production changes or deployment were made.


## Android My Projects rename — source-only refinement (2026-12-01)

- My Projects local Rename now reuses the accessible in-app dialog instead of `window.prompt`.
- Project-name validation, duplicate protection, localStorage rename and version-history migration remain intact.
- Added source regression coverage. Consolidated tests/build/device acceptance remain pending; Production is unchanged.


## Template replacement confirmation — source-only refinement (2026-12-01)

- Applying a Website Studio template now uses the accessible in-app dialog rather than native `window.confirm`.
- The confirmation explicitly identifies the destructive scope (current pages and custom code); the existing template normalization and project state update remain in the confirmed handler.
- Added source regression coverage. No test/build/device execution or Production deployment was performed.


## My Projects local deletion confirmation — source-only refinement (2026-12-01)

- Local saved-project deletion now uses the shared accessible mobile dialog instead of native `window.confirm`.
- The message makes the deletion scope explicit: local project and local history only; cloud project and published site remain.
- Added source regression coverage. Consolidated test/build/device acceptance remains deferred.


## Local project selection and cloud action confirmations — source-only refinement (2026-12-01)

- Local saved projects are now selected from a responsive in-app select control rather than typed into a browser prompt.
- Overwrite, release rollback, cloud version restore and cloud project deletion now require explicit confirmation in the shared accessible dialog.
- Cloud project deletion confirmation retains the hosting-specific warning text. Source assertions were added; runtime validation is deferred.


## Custom-domain action confirmations — source-only refinement (2026-12-01)

- Replaced native browser confirms for shared-domain remove/primary and Pages-domain remove with the shared mobile dialog.
- Preserved action routing and DNS/TLS prerequisite language; actual domain lifecycle remains subject to final end-to-end verification.
- Added regression assertion for the in-app confirmation path.


## Owner Inbox and local version dialogs — source-only refinement (2026-12-01)

- Native confirms for deleting an Owner Inbox message and restoring a local history version were replaced with the shared in-app dialog.
- The pending action retains the selected message/version and only runs after explicit confirmation.
- Added source regression coverage; no test/build/device checks were executed.


## Shared modal keyboard behavior — source-only refinement (2026-12-01)

- Added focus cycling within the active dialog, Escape cancellation, and safer initial focus for confirmation versus input dialogs.
- This improves keyboard accessibility at source level; screen-reader behavior and browser-specific focus behavior remain unverified until final acceptance.


## Active editor native-dialog sweep — source-only milestone (2026-12-01)

- Confirmed the active Website Studio component no longer contains native browser prompt/confirm/alert calls.
- Added a regression guard for this property. The check has been authored but not executed, in accordance with the deferred consolidated test phase.
