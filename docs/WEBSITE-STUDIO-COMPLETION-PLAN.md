# Website Studio Completion Plan

Repository: bs309796-prog/AI-CREATION-UNIVERSE
Baseline branch: main
Baseline commit: 90894b0bf00f9abb8256423eb32df022d85ce210
Current implementation branch: website-studio-completion
Original feature branch: website-studio-completion

## Current architecture verified from source

- `src/main.jsx` keeps `src/WebsiteStudio.jsx` as the active Website Studio and lazy-loads it when opened. `src/studio/WebsiteBuilderV2.jsx` remains disconnected because it has a separate, less-complete schema/editor.
- The active editor includes multi-page/section editing, page and section drag/drop reorder, editable page slugs, 50-snapshot Undo/Redo, optimized image upload/URL support, per-section icon upload/URL support, custom WOFF2/WOFF/TTF/OTF font upload and embedding, global and per-page SEO settings, editable global header/footer, responsive preview, local Save/Load, JSON import/export, safe existing-HTML import, static multi-page ZIP export, mobile-safe file downloads, Advanced Code Editor, and a sandboxed rendered-export preview.
- AI generation supports structured multi-page websites (`fullWebsite`) and source-code output (`fullCode`) through `functions/api/generate.js`. The endpoint includes daily quota enforcement, bounded request-body parsing, schema normalization, safe URL/image validation, and a provider-neutral adapter boundary. Gemini is the only active provider adapter; additional providers remain in the later Multi-AI phase.
- Database/API integration options now include a Supabase browser client using a public publishable/anon key and a same-origin HTTPS REST helper. The UI explicitly prohibits service-role keys, database passwords, and private API secrets in browser code; private credentials must remain on a secured backend.
- Cloud project source supports Owner-Key-authenticated save/load/rename/delete and version restore through `functions/api/cloud-project.js`; duplication creates a new project and Owner Key. Owner Keys are hashed in D1; project JSON is capped at 1.5 MB and up to 20 versions are retained. A separate device-local directory remembers up to 50 cloud projects for reopening; account-wide listing/sync is deferred to Phase G. Actual availability depends on the correct D1 binding and migrations being applied in the target environment.
- Publishing source supports the per-project Cloudflare Pages publisher and Pages custom domains, plus shared Worker/R2 publishing, immutable releases, rollback, shared custom-hostname lifecycle, canonical URL selection, and scheduled retention cleanup. Pages publishing still has the account's per-project limit; shared hosting is the intended scalable path.
- Owner Inbox source includes per-message read/delete, formula-safe CSV export, a configurable 30/90/180/365-day retention policy (90-day default), scheduled cleanup, and tenant-isolated contact routing with Origin/verified-host checks and spam/rate protections.
- Shared-hosting source remains disabled. The dedicated Worker Preview D1 (`acu-shared-hosting-preview-db`) is now identity-checked and all 11 migrations are applied; the separate Pages Preview D1 is also provisioned and verified. Remaining gates are account-level R2 activation, private R2 bucket and Worker deployment, Cloudflare for SaaS fallback-origin configuration, DNS/TLS, secrets/Access setup, and end-to-end runtime verification.
- GitHub Actions feature-branch validation is enabled for pull requests targeting `main`, `website-studio-completion`, and `website-studio-generation-quotas`. It runs Node.js 22 regression tests and the Vite production build; the Cloudflare Preview smoke test remains manual and requires configured Access secrets. Main-branch CI remains active.
- No production deployment, migration application, shared-hosting infrastructure provisioning, or claim of end-to-end Website Studio completion is implied by source-level implementation.

## Verified source capabilities (not all end-to-end tested)

1. AI structured website generation and AI HTML/CSS/JS/React source generation.
2. Up to 8 pages and 20 sections per page in the active Builder.
3. Page create, rename, duplicate and delete.
4. Section add, edit, delete, duplicate, move and drag reorder.
5. Section image upload and compression; animated GIF preservation within configured limits.
6. Theme colors, font, SEO and social metadata controls.
7. Desktop, tablet and mobile preview.
8. Local Save/Load and local project management.
9. JSON project import/export.
10. Static multi-page HTML ZIP export.
11. Advanced source editor and sandboxed rendered export preview.
12. Owner-Key-authenticated D1 cloud project save/load/rename/delete/version restore; duplicate creates a new cloud project. A device-local directory can list/open up to 50 remembered projects; account-wide cloud listing/sync remains a Phase G dependency (requires configured D1/migrations).
13. Cloudflare Pages publishing and Pages custom-domain management (requires Cloudflare credentials and target environment configuration).
14. Shared-hosting Worker/R2 release publishing and rollback source (requires isolated Preview resources, migrations, DNS/TLS and deployment).
15. Owner Inbox retention controls and scheduled message/release cleanup (requires migrations 0007/0009 and the Preview Worker Cron).
16. Editable header/footer settings and Database/API integration setup (Supabase public key and public REST API; private secrets remain server-side).
17. Shared custom-domain lifecycle source (requires migration 0008, Cloudflare for SaaS eligibility, API secrets, fallback origin and DNS/TLS).

## Known gaps / risks

- Real Gemini generation, Cloudflare Pages publishing, custom-domain verification, cloud persistence and contact delivery need runtime verification against the actual Preview environment; mocked CI tests do not prove provider credentials or Cloudflare bindings are correct.
- The active Builder's ZIP export is static output; it does not itself host or deploy a site. Android extracted-ZIP navigation still requires the planned final browser audit.
- Shared-hosting Preview is only partially provisioned: the dedicated Worker Preview D1 exists and all 11 migrations have been applied. The private R2 bucket and Worker deployment remain blocked until account-level R2 activation; wildcard routing/DNS/TLS, Cloudflare for SaaS fallback origin, Access/secrets configuration, and platform/custom-hostname runtime checks remain outstanding. Keep both shared-hosting feature flags off and preserve Pages publishing.
- Cloudflare Pages custom-domain management and the shared Cloudflare for SaaS custom-hostname lifecycle now have source implementations. The shared zone, fallback origin, credentials, DNS/TLS, migration 0008 and runtime verification are still outstanding.
- Cloud project features require D1 migrations/bindings and Owner Key handling; they are not an account-login system. User accounts/subscriptions/billing remain outside Website Studio completion scope.
- The active Builder and V2 have different data shapes. Active Builder uses `seo`; V2 uses `settings.seo`. Do not mix them without an explicit migration/normalization layer.
- Desktop/tablet parity, accessibility, browser-specific ZIP behavior, generated-code sandbox behavior and complete end-to-end Preview flows remain in the final audit.
- Overall Website Studio completion is not declared until the full sequence and final audit are complete.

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


## Runtime verification recorded in development preview

The following user-observed tests have passed on the website-studio-completion Cloudflare preview:

- API health endpoint returned a successful API-connected response.
- AI generated a five-page Hindi bakery website (Home, About, Products, Gallery, Contact).
- Local project Save and Load were tested; the user confirmed the saved project loaded.
- JSON export downloaded; JSON import reported success.
- Website ZIP export downloaded with index.html, about.html, products.html, gallery.html, contact.html, and README.txt.
- Page rename, duplicate and delete actions were tested; a new page was added.
- FAQ section add, edit, reorder and delete were tested.
- Image section add and image upload were exercised.
- Theme and SEO settings were edited and reflected in preview.
- Item/card add, independent edit and delete were tested.
- Section duplicate was tested; the duplicate was renamed to Gallery Image Copy, shown in Live Preview, then saved and recovered after reload and Load.
- Mobile editor layout/readability update was build-tested successfully (commit 64b6cb0c94887efe8a31525792bca30e349ee0b8) and the user confirmed the development preview now displays the mobile layout clearly without zoom.

These are development-preview tests, not production deployment verification. Desktop/tablet visual parity, accessibility, generated ZIP behavior in external browsers, and other edge cases still require additional testing.

## Store catalog CSV export increment — 2026-12-02

- Added a safe CSV export action to Store Manager for the full product catalog, including product name, slug, SKU, description, currency, price/compare-at minor units, inventory quantity, category ID, active state and image URL.
- The export uses UTF-8 BOM, the shared CSV cell-quoting/formula-neutralization helper, and the existing mobile-safe blob download helper. It does not export customer data.
- Added regression coverage for quoted fields, spreadsheet formula neutralization, multiple CRLF-separated rows and empty input. CI verification is tracked by the associated Website Studio Build Check.


## Store catalog management increment — 2026-12-02

- Added Product Catalog search across product name, slug, SKU, description and category ID, plus All/Active/Archived filters in Store Manager.
- Added full catalog CSV export using UTF-8 BOM, shared CSV quoting/formula-injection protection and the safe blob-download helper. The export contains product catalog fields only, not customer order data.
- Regression coverage includes search fields, active/archive combinations, malformed data, formula-leading product names and CRLF row boundaries.
- GitHub Actions run `46914800094` completed successfully: **263 tests passed, 0 failed; Vite production build passed**. Isolated Pages Preview D1 and no-R2 Shared Hosting Preview D1 jobs passed. Cloudflare Access and R2/Worker deployment remained skipped/gated; no Production resources changed.


## Store category management increment — 2026-12-02

- Added category search across category name, slug and ID in Store Manager.
- Added category CSV export with UTF-8 BOM at download, shared CSV quoting and formula-injection neutralization. Export includes category name, ID, slug and creation timestamp where available.
- Regression coverage verifies search, case-insensitive IDs, empty/malformed inputs, quoted commas, formula-leading names and CRLF row boundaries. GitHub Actions verification is pending for this increment.


## Store category export refinement — 2026-12-02

- Category search now exports only the currently filtered categories; an explicit empty-state message appears when there are no matches or no categories.
- Corrected the category CSV timestamp field against the actual Store API: `list_categories` now returns `created_at`, and the CSV formatter supports the API's snake_case field (with camelCase compatibility).
- Regression test now asserts that the creation timestamp is present in exported CSV. The UI, API and test changes are awaiting the associated GitHub Actions verification.


## Current status

- Initial source audit: completed.
- Active Builder selection: keep src/WebsiteStudio.jsx active for now.
- Build verification: successful for the latest mobile-readability commit.
- Development-preview runtime checks: several core workflows passed as listed above.
- Production main branch: intentionally unchanged; no merge or production deployment authorized.
- Active development branch: `website-studio-completion`; PR #8 integration and PR #12 Builder stabilization are merged into this branch. Production `main` remains unchanged.
- Feature-branch automated validation is active for PRs and manual dispatch. This is development CI, not the final browser/Cloudflare runtime acceptance audit.
- Overall Website Studio source implementation: complete for the currently approved Phase B scope after the 2026-12-01 final source audit updates. The consolidated WS-06 acceptance, bug-fix, build, Preview/runtime, Cloudflare/D1/R2, Android/desktop, and launch-readiness phase has not started and remains required. Do not describe Website Studio as end-to-end or production complete until that phase passes.


## Follow-up work recorded — 2026-11-30

- Fixed `functions/api/contact-submit.js` GET health check: it no longer references an undefined `request` variable and now returns a JSON health response with CORS headers.
- Added Node's built-in test runner and eight regression tests covering the contact API health response, CORS preflight, missing D1 binding, invalid email, unactivated inbox, honeypot handling, successful message storage, and rate limiting.
- Added the regression test command to the Website Studio GitHub Actions workflow before the production build.
- Verification: latest CI run for commit `a9b9f4f8901b242f5e5e8290e4ad0b1284b74072` completed successfully; regression-test step and Vite production build both passed.
- Changes are confined to `website-studio-completion`; production `main` remains unchanged.
- Remaining deployment verification: confirm the Cloudflare Preview deployment picks up the latest branch commit and verify the D1 binding/migration in the actual Preview environment.


### Exported-form regression coverage — 2026-11-30

- Extended contact API regression coverage to 10 tests, including the URL-encoded native form used by exported website ZIPs and the HTML confirmation response.
- Latest verification commit: `b41bcd4a1288827ea243ac25409bdf8874267567`.
- GitHub Actions run `46373916822`: all 10 regression tests passed and the Vite production build passed.


## Advanced source-code editor and AI code generation — 2026-11-30

- Added an Advanced Code Editor to Website Studio for custom HTML, CSS, JavaScript and React JSX.
- Added a sandboxed Rendered Website preview mode for the actual exported HTML output. The iframe grants scripts only for the editor's internal page navigation; it does not grant same-origin or form permissions. Custom JavaScript and live Supabase/REST integrations are disabled in preview, and custom HTML is sanitized before rendering. External images, fonts and CSS resources may still load.
- Extended the ZIP export with editable `source/custom.html`, `source/styles.css`, `source/script.js`, and (when React code is supplied) a runnable Vite React starter under `react-source/`.
- Added `mode: "fullCode"` to the Gemini generation endpoint and a matching UI action to generate HTML/CSS/JS/React code from the user's website idea.
- Added API validation so incomplete AI code responses fail with a clear 502 response instead of being saved as a successful result.
- Added four generator API regression tests (successful source generation, missing API key, empty prompt, incomplete AI response).
- Verification: commit `be4de16b41ad348324804fdafbe702cab45cf2a2` passed the full regression suite and Vite production build in GitHub Actions run `46374321912`.
- Important limitation still requiring real Preview verification: the generated code mode has been tested with a mocked Gemini provider in CI; a real Gemini request and the rendered iframe need a runtime test on Cloudflare Preview.


## Cloud projects, publishing and custom domains — 2026-11-30

- Added D1 migration `migrations/0002_website_cloud_projects.sql` for cloud project records and version snapshots. Wrangler now explicitly points to `migrations/`.
- Added authenticated cloud save/load/rename/duplicate/delete and restore-version actions. The private Owner Key is stored only as a SHA-256 hash; it is not included in cloud project JSON. Up to 20 cloud versions are retained. A single cloud project JSON is limited to 1.5 MB.
- Added local version history with up to five device-only snapshots.
- Added Cloudflare Pages direct publishing/update API. It creates a separate Pages project for each Website Studio site, uploads static HTML assets, and returns its `pages.dev` URL. Publishing first saves the project to D1.
- Added a custom-domain API and UI. It attaches a fully qualified domain to the Pages project and returns DNS/verification information; HTTPS activation still depends on Cloudflare completing validation.
- Added SEO language selection, Open Graph/Twitter metadata, `sitemap.xml`, and `robots.txt` to exported and published websites.
- GitHub Actions checks are in place for contact forms, AI code generation, cloud project security/versioning, Cloudflare Pages publishing and custom-domain attachment. The individual API tests use mocked D1/Cloudflare/Gemini responses; real provider/runtime verification remains required.
- Required Cloudflare configuration before runtime verification: apply migrations `0001_website_contact.sql` and `0002_website_cloud_projects.sql` to D1 database `acu-main-db`; confirm the Pages Functions `DB` binding; add encrypted `CLOUDFLARE_API_TOKEN` (Pages Write permission) and `CLOUDFLARE_ACCOUNT_ID` secrets to Preview and Production. Never paste the token into chat.
- Hosting capacity note: this first publishing implementation creates one Pages project per site. Cloudflare Pages currently limits an account to 100 projects; a larger public multi-user platform will need a shared Workers/Workers for Platforms hosting architecture.
- Production `main` remains unchanged; all new code is isolated to `website-studio-completion`.


## Final local-project, accessibility and verification pass — 2026-11-30

- Added a My Projects panel for opening, renaming, duplicating and deleting device-saved projects. Local deletion explicitly leaves cloud copies and published sites untouched.
- Cloud save now also activates/updates the public contact-inbox owner record using the same hashed Owner Key. Generated, previewed and exported contact forms use the origin of the active Website Studio deployment, so Preview forms reach Preview Functions and Production forms reach Production Functions. The private Owner Key is never embedded in public HTML.
- Added editable image alt text and a pre-publish check for SEO title/description, H1 presence, common image-alt omissions, and theme text/button contrast.
- Uploaded PNG/JPG/WebP images are resized and compressed to WebP/JPEG (up to 300 KB); animated GIFs are preserved but limited to 300 KB to help keep D1 cloud projects within the 1.5 MB project limit.
- Custom-domain controls now support add, status refresh and verification retry, with DNS/TXT details shown in the UI.
- Fixed Pages publishing project identity to remain stable if a user renames the website. The account project limit is checked before creating a new Pages project.
- Latest verified CI commit: `aa465d9e5c348794f68efe8b33051fa10797a1a6`; GitHub Actions run `46376649320`: **40 tests passed, 0 failed; production build passed**.
- Still not considered launch-verified until the Cloudflare Preview runtime is checked with the actual D1 binding/migrations, Gemini key, and Pages API secrets. Production `main` has not been changed.


### Canonical SEO URLs and latest CI — 2026-11-30

- Published HTML now emits canonical URLs for each page, preferring a verified active custom domain and otherwise using the site's Pages URL.
- Sitemap and robots.txt use the same verified canonical base URL.
- Latest branch commit `e98de271184e2020b2840ed16bde52fad6d68ad0` passed GitHub Actions run `46376900181`: all 40 regression tests passed and the Vite production build passed.


### Additional hardening — 2026-11-30

- Added dedicated contact-inbox regression tests for owner claim, idempotent activation, wrong-key rejection, and message privacy.
- Added custom-domain status refresh and verification retry controls; the API now enforces an 8 KB request limit and returns clear malformed/oversized request errors.
- Added custom-domain status/retry tests and Cloudflare Pages 100-project-limit protection tests.
- Fixed Cloudflare Pages Direct Upload manifest generation to use relative asset paths and to validate the same `index.html` key.
- Added canonical URL and Open Graph URL metadata per page. Verified active custom domains are preferred as canonical origins; otherwise the site's Pages URL is used.
- Image uploads now optimize PNG/JPG/WebP to WebP/JPEG (maximum 300 KB output), preserve small animated GIFs, and enforce a 900 KB total embedded-image budget to reduce D1 cloud-save failures.
- Project switching/import now refreshes publish/domain panel state and resets inbox activation where a new project identity is loaded.
- Remaining external checks: Cloudflare Preview runtime, actual D1 migration/binding, Gemini request, Pages API token, live publish/update, real contact submission, and DNS verification. These require the Cloudflare account configuration; GitHub CI mocks do not prove the live services.


### Contact-inbox restore consistency — 2026-11-30

- Restoring a cloud project version now also synchronizes the Owner Inbox display name with the restored website name.
- Latest verified commit: `2bdd850`; GitHub Actions run `46377100461`: **40 tests passed, 0 failed; Vite production build passed**.


### Starter templates and latest build verification — 2026-11-30

- Added six ready-to-edit starter templates: Business/Agency, Personal Portfolio, Restaurant/Cafe, SaaS/App Landing Page, Blog/Publication, and Online Store Showcase.
- Applying a template asks for confirmation, keeps the current Website ID/Owner Key and published domain identity, and creates normal editable sections that can be saved, previewed, exported, or published.
- Latest verified commit: `a61b0e84d32b2acdd415795565af6f6dcbb95769`; GitHub Actions run `46377200447`: all regression tests passed and the Vite production build passed.
- Published/exported contact form actions now resolve against the active Website Studio origin: branch-preview sites use the Preview API, and sites generated from Production use the Production API. After the feature branch is merged, previously preview-published websites should be republished from Production so their form endpoint points to Production.


### Starter templates and final code status — 2026-11-30

- Added six editable starter templates: Business/Agency, Personal Portfolio, Restaurant/Cafe, SaaS/App Landing Page, Blog/Publication and Online Store Showcase.
- Template sections remain editable in the visual editor and are included in preview/export/publishing.
- The latest template commit `d32f6c8` passed the Website Studio regression suite and Vite production build.
- The implementation branch currently contains the editor, AI website/code generation, custom code/React source export, local and cloud projects, version history, Owner Inbox/contact forms, SEO/accessibility checks, optimized images, ZIP/JSON export, Cloudflare Pages publish/update and custom-domain management.


## Independent launch-risk audit — 2026-11-30

The latest branch head at the time of this audit is `867626feb401d4537ef69b981f4d7ca6505e92c7`. GitHub Actions run `46377299812` completed successfully: all 40 Node regression tests passed, and the Vite production build completed successfully.

The following are explicitly **not** treated as verified or launch-ready until they are closed with real-environment evidence:

1. **Cloudflare Preview environment:** the latest feature-branch deployment URL and runtime have not been independently verified. The Preview environment must be checked for the Pages Functions deployment and the `DB` D1 binding.
2. **D1 production/preview readiness:** apply and verify both migrations (`0001_website_contact.sql`, `0002_website_cloud_projects.sql`) against the intended D1 database in each environment. A checked-in migration file is not proof that the remote database has been migrated.
3. **Secrets and permissions:** confirm encrypted `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and a least-privilege `CLOUDFLARE_API_TOKEN` with Pages write permission in Preview and Production. Never put secrets in Git or chat.
4. **Live provider calls:** mocked Gemini tests do not prove real AI website generation or full-code generation. Run both against the configured Gemini API and record actual response success, latency, output completeness, and quota/error handling.
5. **Live publish/update:** mocked Cloudflare API tests do not prove project creation, asset upload, deployment, or update in the user's Cloudflare account. Verify a real test site and its returned URL before enabling public launch.
6. **Real contact form:** submit a form from a separately published site and verify the message appears only in the matching Owner Inbox. Test rate-limit behavior on the live D1-backed endpoint.
7. **Public API abuse controls:** the AI generation endpoint currently has no application-level per-IP/account quota or authenticated usage gate. The contact form has a per-project/IP hourly count, but concurrent requests can race the count-then-insert check. Add/verify platform-level rate limits and usage controls before exposing paid or unrestricted public usage.
8. **Hosting scale limit:** the current publisher provisions one Cloudflare Pages project per user website. The code protects against the account's 100-project ceiling, but this architecture is not suitable for an open-ended multi-user website-hosting service. A shared hosting architecture and abuse/quota policy are required before scale-up.
9. **Generated source validation:** CI validates response shape with mocked Gemini output, not whether arbitrary AI-generated HTML/CSS/JS/React is syntactically valid, secure, or functionally correct. Keep the rendered sandbox preview and manual review as required gates; add automated source parsing/security checks before describing generated code as production-safe.
10. **End-user acceptance:** verify the exported ZIP on Android and desktop, page navigation, image rendering, responsive breakpoints, keyboard/screen-reader basics, and contact submission. Existing development-preview checks do not cover every external browser or production environment.

No production merge, production deployment, Cloudflare account mutation, or real customer-site publication was performed by this audit. These are separate launch gates, not assumed successes.


## Follow-up fixes and verification — 2026-11-30

- Cloud project deletion now removes the associated Owner Inbox messages and owner record as well as cloud versions/project data. A regression test covers the cleanup. The UI clears stale inbox state after deletion and explicitly warns that an already-published Pages site/custom domain remains online; its contact inbox is removed.
- Corrected the local-history panel copy so it no longer says cloud version history is disconnected; corrected the image-upload hint to match the actual 5 MB input / 300 KB optimized-output limits.
- Increased the Gemini output-token budget for full website and full-code generation to 16,384 (legacy single-page mode remains 2,048) and added a regression assertion for the full-code setting.
- Latest verified branch head before this documentation update: `fcf1e63b0558ff3473d4dd570ab991a87ddc7b69`. GitHub Actions run `46380927886` passed: **41 tests passed, 0 failed; Vite production build passed**.
- These fixes improve the feature branch but do not close the external Cloudflare Preview/D1/secrets/live-provider/live-publish/contact-form gates or the public API rate-limit and 100-project scaling risks listed above.


## CTA and stable publishing URL improvements — 2026-11-30

- Section buttons now have an editable optional destination. AI website generation includes `buttonUrl`; rendered/exported HTML supports HTTPS, mailto, tel, in-page anchors and safe relative page links. Script/data URLs and traversal-style destinations fall back safely. The pre-publish audit warns when a CTA would point to a missing contact section.
- Extracted CTA URL validation into a small independently tested module. Added regression coverage for allowed destinations, unsafe destinations, fallbacks, and AI-generated CTA preservation.
- Publishing now prefers the stable `<project>.pages.dev` alias when Cloudflare returns both a deployment-specific URL and stable aliases, avoiding canonical/sitemap links changing to a hash URL after each update.
- Latest verified branch head before this documentation update: `d82dd30e759bc68649c0f558824ec1c2ffe27f4f`. GitHub Actions run `46381440231` passed: **45 tests passed, 0 failed; Vite production build passed**.


## Pages asset-cache publishing flow — 2026-11-30

- The publisher now calls Cloudflare Pages `check-missing` with the asset hashes, uploads only assets Cloudflare reports missing, then registers the complete hash set and creates the deployment manifest. This avoids re-uploading unchanged site assets on every update.
- The regression test now verifies the missing-asset check, authenticated upload, hash registration, deployment manifest, and stable project URL.
- Latest verified branch head before this documentation update: `aaa148daea30fdbd3a2c33fc609199d0db09245a`. GitHub Actions run `46381766863` passed: **45 tests passed, 0 failed; Vite production build passed**.


## Preview database isolation finding — 2026-11-30

The current `wrangler.jsonc` defines only a top-level `DB` binding to `acu-main-db` and has no `env.preview.d1_databases` override. Cloudflare Pages Wrangler configuration is shared across environments unless explicitly overridden, so Preview and Production can use the same D1 database. **Before routine Preview testing or public beta, create a separate Preview D1 database, add an `env.preview.d1_databases` binding, and apply the migrations to both databases.** Until then, treat Preview actions as writes to the same database as Production and avoid destructive or real-customer testing there.

**Preview access control:** Cloudflare Pages preview deployments are public by default. Protect the Website Studio completion-branch preview with Cloudflare Access, or disable preview deployments until D1 isolation and runtime checks are complete. Do not treat an unlisted preview URL as private.

**Visitor-data privacy gate:** contact submissions store visitor name, email, message, timestamp and a hashed IP identifier in D1. The Owner Inbox now has source implementations for per-message deletion, CSV export, configurable 30/90/180/365-day retention, and scheduled cleanup. These controls still require isolated Preview D1 migrations and Worker Cron deployment/runtime verification. Before public launch, publish a clear privacy notice/terms and verify the retention and deletion behavior against real data.


## AI generation abuse protection — development update

- Added a D1-backed atomic daily quota for anonymous Website Studio AI generation requests.
- Default limit: 10 successful quota reservations per Cloudflare client IP per UTC day, shared across full-website, full-code, and legacy generation modes.
- Uses the Cloudflare edge-provided `CF-Connecting-IP` header only; does not trust caller-controlled forwarding headers.
- Persists only a salted SHA-256 identifier, UTC date bucket, request count, and update timestamp. Raw IP addresses are not stored.
- Quota reservation uses a single SQLite UPSERT with a conditional update and `RETURNING`, preventing concurrent requests from exceeding the configured cap.
- Returns HTTP 429 with a `Retry-After` header and reset timestamp after the limit; fails closed with HTTP 503 if D1/quota storage is unavailable.
- Added migration `0003_website_generation_limits.sql` and unit coverage for quota cap, concurrency-safe upsert behavior, IP isolation, UTC reset, and missing D1.
- This is an implementation milestone, not yet a runtime/production verification. Migration 0003 must be applied to an isolated Preview database and then Production only during the final rollout. The existing Wrangler configuration still needs Preview D1 isolation before safe Preview runtime testing.


## Owner Inbox privacy and data portability — development update

- Added per-message deletion through the existing private Owner Key authentication flow; the database delete is scoped to both the message ID and the matching website project.
- Added CSV export for currently loaded Owner Inbox messages, with formula-prefix neutralization for visitor-controlled fields to prevent spreadsheet formula injection.
- Added regression cases for owner-authorized deletion, wrong-key rejection, CSV quoting, multiline values, empty cells and formula-like values.
- This improves owner control of submitted visitor data. Automatic retention/deletion schedules and public privacy/terms disclosures remain launch requirements and are not claimed complete.


## Visual section design and Gaming template — development update

- Added editable per-section background color, text color, text alignment, and vertical spacing controls in the active visual editor.
- Normalizes all section design values through a strict allowlist: six-digit hex colors, left/center/right alignment, and bounded 24–160 px vertical spacing.
- Applies those design settings to rendered/exported section HTML, including hero, content, CTA, contact, image and footer sections.
- Added unit coverage for valid values, unsafe color/alignment rejection, and spacing bounds.
- Added a dedicated Gaming / Esports starter template to cover the original roadmap's gaming website category.


## Section image URL support — development update

- Added a direct HTTPS image URL field alongside local image upload in the section editor.
- URL values are validated with the existing safe image-source allowlist before being applied to the section; unsupported schemes are rejected with a clear editor message.
- The field supports both normal section images and hero background images, while preserving the existing upload/optimization path.


## Contact form abuse protection — development update

- Replaced the count-then-insert hourly IP check with one atomic D1 UPSERT and `RETURNING request_count`, preventing concurrent submissions from bypassing the five-message hourly cap.
- Uses only Cloudflare's edge-provided `CF-Connecting-IP`; caller-controlled `X-Forwarded-For` is no longer trusted for rate-limit identity.
- Stores a salted SHA-256 client identifier scoped to the website project, never the raw IP address. The salt can be configured with `CONTACT_RATE_LIMIT_SALT`.
- Adds migration `0004_contact_rate_limits.sql` and regression tests for atomic counter SQL, hourly blocking, and spoofed forwarding headers.
- The new migration has not been applied. Preview D1 isolation remains required before migrations or runtime tests; Production D1 has not been changed.


## Scalable multi-tenant hosting — architecture milestone

- Audited the current publisher: `publish-website.js` provisions one Cloudflare Pages project per customer website and explicitly stops at the 100-project account limit.
- Added `docs/WEBSITE-STUDIO-HOSTING-ARCHITECTURE.md` describing the target shared Worker + private R2 + D1 release/hostname routing design.
- The design includes immutable releases, atomic active-release switching, rollback, private object access, hostname verification, custom-domain/TLS prerequisites, upload/path security, cleanup, and a safe Pages-to-shared-hosting migration.
- This is an architecture/documentation milestone only. No R2 bucket, Worker route, DNS record, custom-hostname product, or database resource has been provisioned or changed.
- Existing per-site Pages publishing must remain active until isolated Preview hosting passes end-to-end verification.


## Shared hosting Worker runtime — development update

- Added `workers/published-sites/index.js`, an initial shared Worker runtime for hostname-based tenant routing and private R2 object delivery.
- Added verified-domain, active-TLS, published-site, and published-release checks before serving site files.
- Added path normalization, encoded-separator/traversal rejection, MIME handling, ETags, cache policy, and basic security headers.
- Routed contact form POST/OPTIONS requests through the existing contact handler, deriving the project ID from the verified hostname instead of trusting visitor-supplied project IDs.
- Added `migrations/0005_shared_site_hosting.sql` and Worker regression tests.
- The runtime is source-only and not deployed. The R2 upload/publish endpoint, Website Studio feature-flag integration, shared custom-domain lifecycle and release-retention safeguards were added in later milestones below. Actual Preview bindings/resources, migrations 0005–0010, DNS/TLS configuration and runtime tests remain outstanding.


## Shared R2 publishing — development update

- Added `functions/api/publish-shared-website.js` for Owner Key-authenticated, immutable R2 releases.
- Enforces the upload size/file-count limits, path traversal and duplicate-path rejection, reserved API paths, and mandatory `index.html`.
- Derives MIME types from validated extensions, stores a release manifest, and activates a new release using a D1 batch that archives the previous release and switches the active pointer.
- Attempts to mark failed releases and remove partial R2 objects when upload/activation fails.
- Added regression tests for successful activation, authentication rejection, unsafe paths, missing entry page, and R2 failure.
- The endpoint was subsequently connected to the Website Studio Publish / Update flow behind the shared-hosting readiness check and feature flag (see hosting architecture section 9). It is not deployed or enabled in Preview/Production. It requires isolated Preview D1 migration 0005 and the `SITE_ASSETS` R2 binding; neither has been applied/provisioned.


## Feature-branch automated validation — development update

- Added `.github/workflows/website-studio-validation.yml` to run the full Node regression suite and Vite production build on pushes to `website-studio-generation-quotas` and relevant pull-request updates targeting `website-studio-completion`.
- The workflow installs dependencies with Node.js 20, runs `npm test`, then `npm run build`.
- Validation initially exposed a D1 test-double mismatch: the readiness handler calls `prepare(sql).first()` directly, while the mock exposed `first()` only after `bind()`. Updated the mock to support both D1 call forms and added an assertion that all three readiness schema checks execute.
- Verification: commit `b164b09acf7e9551e2579ac623d826a6e06a0cd1`, GitHub Actions run `46560670462`: **87 tests passed, 0 failed; Vite production build passed**.
- The workflow emitted a non-blocking Node.js 20 deprecation warning from GitHub Actions runtime dependencies; the build and tests succeeded. Upgrade workflow actions/runtime in a separate compatibility change after confirming supported versions.


## Preview infrastructure preparation — 2026-12-01

- Added `workers/published-sites/wrangler.preview.example.jsonc` as an isolated Worker configuration template with D1 `DB` and R2 `SITE_ASSETS` bindings.
- The template keeps shared hosting disabled, has no Worker route, and uses explicit placeholders for the Preview database and R2 bucket. It is not deployable until isolated resources and routing/TLS prerequisites are provisioned and verified.
- Updated the hosting architecture document with the safety boundary. No Cloudflare resource was created or changed; no migration was applied; Production `main` and its D1 database remain untouched.
- This infrastructure preparation does not mark shared hosting complete. Runtime provisioning, domain verification/TLS, Preview migration application, and end-to-end runtime checks remain outstanding.


## Android ZIP handoff clarification — 2026-12-01

- Updated the exported `README.txt` to tell Android users to extract the complete ZIP into one folder before opening the extracted `index.html`.
- It now warns against previewing `index.html` from inside the ZIP archive, because some Android file managers do not resolve sibling HTML pages in archive-preview mode.
- Verified source commit `d6626e811ecb11d49f9619d16b6ffd0edd204091` with GitHub Actions run `46561011742`: **87 tests passed, 0 failed; Vite production build passed**.
- This clarifies the correct ZIP usage workflow; it does not claim that every Android file manager has been runtime-verified. Final Audit must still test a fully extracted ZIP in a normal browser.


## Shared-hosting schema integrity hardening — 2026-12-01

- Hardened the not-yet-applied migration 0005: release, settings, and hostname records now reference the owning cloud project with cascading cleanup.
- Added a tenant-scoped release-history index on project, status, and creation time to support the Owner release-list query.
- Migration 0005 remains unapplied. These constraints will be validated against an isolated Preview D1 database before any runtime rollout.


## Website Studio loading performance — 2026-12-01

- Changed the app entry point to lazy-load Website Studio only when the user opens that workspace, with an accessible loading status while its chunk is fetched.
- This reduced the main JavaScript bundle from 507.68 kB to 319.57 kB and placed Website Studio in a separate 186.90 kB chunk (gzip 57.34 kB). The previous >500 kB chunk warning is no longer present.
- Verification: commit `6f296188271c565f9b05522e9954e912d0d92f0f`, GitHub Actions run `46561362141`: **87 tests passed, 0 failed; Vite production build passed**.


## Editor history isolation — 2026-12-01

- Confirmed that the active Website Studio already has Undo/Redo with up to 50 snapshots; no duplicate history implementation was added.
- Fixed a project-switching edge case: when a different Website ID is loaded, Undo/Redo stacks are cleared so a user cannot accidentally apply edits from the previous website to the newly opened one.
- The editor also resets the selected page and section to the new project's first page, avoiding stale selection IDs after a project switch.
- Verification: commit `39fcb98e1f58df3d3f9a4bf833b09bff3d4f3958`, GitHub Actions run `46561862889`: **87 tests passed, 0 failed; Vite production build passed**.


## Shared-hosted project deletion cleanup — 2026-12-01

- Cloud Project deletion now suspends the shared-hosted site before attempting R2 cleanup, then lists and deletes every object under the exact tenant prefix `sites/<projectId>/` (including paginated listings).
- D1 project, release, settings, and domain metadata are deleted only after R2 cleanup succeeds. Foreign-key cascade removes shared-hosting metadata with the cloud project.
- If the R2 binding or shared-hosting schema is missing, or object cleanup fails, the API fails closed: it retains the cloud project and leaves a published site suspended so the owner can retry safely.
- Added regression tests for successful R2 cleanup, cleanup failure preserving the project for retry, and missing R2 binding rejection.
- Verification: commit `0df4e2720f45db3a958884267b4b21138a21026a`, GitHub Actions run `46562182008`: **90 tests passed, 0 failed; Vite production build passed**.
- No D1 migration or Cloudflare resource was applied/created; shared-hosting runtime remains Preview-only preparation and disabled by default.


## Cloud deletion confirmation accuracy — 2026-12-01

- Updated the Cloud Project deletion confirmation to distinguish shared hosting from Cloudflare Pages publishing.
- For a shared-hosted project, the confirmation explains that the public site, platform subdomain, and release files will be removed. After successful deletion, the local editor state clears the stale published URL/provider marker.
- For a Pages-published project, the confirmation correctly explains that the Pages site/custom domain remains online while its Owner Inbox is removed.
- Verification: commit `1635b5c3d61c503499b360f3a9eae0ced9bb5fc9`, GitHub Actions run `46562408439`: **90 tests passed, 0 failed; Vite production build passed**.


## Shared publish abuse protection — 2026-12-01

- Added an atomic per-project shared publishing quota: five authenticated publish attempts per UTC hour, keyed by the Website ID rather than a client IP. Migration 0006 links quota rows to the cloud project with cascading deletion; no Owner Key or IP address is stored.
- The endpoint checks ownership and validates release file paths before consuming quota; blocked attempts return HTTP 429 and a precise `Retry-After` value. The quota row is automatically removed when the owner deletes the cloud project.
- Missing quota storage fails closed with HTTP 503. Added migration `0006_shared_publish_limits.sql` and tests for hourly reset, project isolation, limit enforcement, and D1 failure.
- This migration is not applied to any database; Preview-only application and verification remain required.


- Verification: code commit `5559f09a0a7da111ba738e26e2932223fa92a89a`, GitHub Actions run [46562810254](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46562810254): **97 tests passed, 0 failed; Vite production build passed**. The main JS bundle remains 319.57 kB and Website Studio is split into a 187.34 kB lazy-loaded chunk.


## Shared publishing readiness and deletion safety — 2026-12-01

- The shared-publishing readiness endpoint now checks the `website_shared_publish_limits` table from migration 0006 as well as the hosting tables from migration 0005. A partial migration cannot be reported as fully ready.
- Cloud Project deletion now checks for an existing shared-hosting settings record even when the shared-hosting feature flag is off. If that project still has shared-hosting metadata but the R2 binding is absent, deletion fails closed and preserves the project so its public assets are not orphaned.
- A missing `website_site_settings` table is treated as no shared-hosting records only while the feature flag is disabled; unexpected D1 read failures fail closed.
- Added regression tests for missing quota schema readiness and missing-R2 deletion with an existing shared-hosted project. Automated validation is pending for these latest changes.


- Follow-up verification: latest code commit `cee56151156c04f7609d5203218ea61e01308eae`, GitHub Actions run [46563432736](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46563432736): **100 tests passed, 0 failed; Vite production build passed**. This includes project-ID-scoped quota records with cascading project deletion, shared-hosting readiness checks for migration 0006, and deletion compatibility when shared-hosting migrations/R2 are not present.

- Added opportunistic retention cleanup for per-project publish quota windows older than seven days; any remaining quota rows are deleted automatically with their cloud project through the migration foreign key. Regression coverage verifies the retention cutoff.

- Latest code verification after adding seven-day quota-window retention: commit `fd72a45880aff77d460ffe887bcd59b123821fd6`, GitHub Actions run [46563736378](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46563736378): **101 tests passed, 0 failed; Vite production build passed**.


## Shared Worker contact form request hardening — 2026-12-01

- The shared-site Worker now reads contact submissions as a bounded stream with a 16 KiB byte limit, instead of calling `request.text()` on an unbounded request body before forwarding it to the contact handler.
- Rejects oversized declared or streamed bodies with HTTP 413, unsupported media types with HTTP 415, malformed UTF-8/JSON, and non-object JSON payloads before any message insert. JSON and URL-encoded form submissions remain supported.
- Added four regression tests covering declared size, streamed size without Content-Length, unsupported content types, and non-object JSON.
- Verified code commit `e9736ad3c02021f2678d42657c9ded00b119d671`, GitHub Actions run [46564033124](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46564033124): **105 tests passed, 0 failed; Vite production build passed**.

## Validation workflow runtime maintenance — 2026-12-01

- Upgraded GitHub Actions checkout/setup-node from v4 to v5 and the validation Node.js runtime from 20 to 22, addressing the deprecation warning emitted by the previous CI runs.
- The workflow change is source-only and will be confirmed by its own CI run. It does not alter the Cloudflare runtime or production deployment.


## AI-generated website URL safety — 2026-12-01

- The full-website generation schema now validates AI-provided navigation URLs before returning them to the editor. It accepts safe same-site relative page links, fragment links, HTTPS links, `mailto:` and `tel:` links; it strips `javascript:`, `data:`, protocol-relative, malformed, and other unsupported destinations.
- Generated section images and hero background images now accept HTTPS URLs only; data URLs, HTTP URLs, and malformed URLs are removed.
- Added regression coverage for unsafe link schemes, relative page links, HTTPS images, and email links.
- Verification: latest code commit `985fd4643696672f7d07323560dd976b77839a55`, GitHub Actions run [46564430330](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46564430330): **106 tests passed, 0 failed; Vite production build passed**.


## AI generation request body protection — 2026-12-01

- The AI generation endpoint now reads request bodies as a bounded stream with a 64 KiB maximum before JSON parsing. This enforces the limit even when callers omit or falsify `Content-Length` and avoids unbounded `request.text()` buffering.
- Oversized streamed requests return HTTP 413; malformed UTF-8/JSON returns HTTP 400 before quota consumption or provider calls.
- Added regression coverage for oversized streamed requests without a `Content-Length` header.
- Verification: code commit `fa862c84ebe254fe572616cf6f5fe9180e66409f`, GitHub Actions run [46564580986](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46564580986): **107 tests passed, 0 failed; Vite production build passed**.

## Custom-domain lifecycle and imported-project trust hardening — 2026-12-01

- The Pages custom-domain API now supports owner-authenticated removal using Cloudflare's domain DELETE endpoint. A successful removal clears the project's saved custom-domain state while keeping its Pages-hosted website online; the UI requires explicit confirmation before removal.
- Added regression coverage for successful removal, including the exact DELETE method, tenant Pages endpoint, and success response when Cloudflare returns no result object.
- Hardened project import: a domain found in a user-supplied JSON backup is retained only as a syntactically valid hostname with a pending status. Imported JSON can no longer claim that Cloudflare DNS/TLS verification is already active.
- Hardened AI generation: provider-generated data cannot overwrite the current Website ID, private Owner Key, published URL, hosting provider, or trusted custom-domain state.
- Verification: commit `76ff87b1950546bc2504a55cc69ccc9ce7aaaaf1`, GitHub Actions run [46568573127](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46568573127): **117 regression tests passed, 0 failed; Vite production build passed**.
- These are source-level and mocked-API checks. Real Cloudflare domain add/status/retry/remove, D1 persistence, DNS/TLS, and Preview runtime behavior still require isolated Preview credentials/resources and end-to-end verification.

## Cloud project request-body streaming hardening — 2026-12-01

- Replaced the Cloud Projects API's unbounded `request.text()` read with a bounded streaming parser using the existing 1.5 MiB project limit plus 16 KiB request envelope.
- The parser rejects declared oversize requests before reading, enforces the cap while streaming even when `Content-Length` is absent or inaccurate, cancels oversized streams, and rejects malformed UTF-8/JSON before any database operation.
- Added regression tests for an oversized streamed body without `Content-Length` and malformed UTF-8.
- GitHub Actions run [46569620390](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46569620390) completed successfully: **119 tests passed, 0 failed; Vite production build passed**.
- Code commits: `8fcc320b71b8ffe0582ee52978a5a5b2c740faa5` and `8ae24ae225544224c41e83663b6f6670c0be1723`.
- Cloudflare Branch Preview deployment for the API code commit `8fcc320` completed successfully. This is still Preview/source validation; Production `main` and the Production D1 database remain unchanged.

## Shared publishing and rollback request-body streaming hardening — 2026-12-01

- Reused the bounded streaming UTF-8/JSON reader for the shared R2 publishing endpoint (20 MiB maximum) and release history/rollback endpoint (8 KiB maximum).
- Both endpoints now enforce their body limits while streaming, including requests without `Content-Length`, cancel oversized streams, and reject malformed UTF-8/JSON before authentication, quota use, database mutations, or R2 writes.
- Added regression tests for oversized streamed shared-site upload and rollback requests without `Content-Length`.
- GitHub Actions run [46569809204](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46569809204) completed successfully: **121 tests passed, 0 failed; Vite production build passed**.
- Changes are isolated to `website-studio-generation-quotas`; no Preview or Production D1 migration was applied and no shared-hosting feature flag/resource was enabled.

### Shared-hosting readiness schema check — 2026-12-01

- Source audit found the shared-publishing readiness endpoint queried `project_hash` from `website_shared_publish_limits`, while migration `0006_shared_publish_limits.sql` defines `project_id`. This would incorrectly report the Preview shared-hosting schema as unavailable after migration.
- Corrected the readiness query to check `project_id` and aligned the D1 test fixture with the actual migration schema.
- The published-site Worker now independently enforces `SHARED_HOSTING_ENABLED === "true"` before any D1 or R2 access; added a regression test proving disabled mode returns 404 without touching tenant data.
- Validation: GitHub Actions run [46571732689](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46571732689) completed successfully: **122 tests passed, 0 failed; Vite production build passed**.
- Latest code commit at validation: `52ebca9fad670f58d698325044dc0db071574928`. The follow-up documentation change is recorded separately. No Production merge, D1 migration, R2 bucket, Worker route, DNS, or feature-flag activation was performed.


### Contact form payload shape validation — 2026-12-01

- Additional source audit found that the Pages contact-submit endpoint accessed `body.projectId` immediately after JSON parsing. A valid JSON primitive, `null`, or array therefore fell through to an internal error instead of a controlled client error.
- The endpoint now rejects null, arrays, and primitive JSON payloads with HTTP 400 before any D1 access. URL-encoded exported-site forms remain supported.
- Added regression coverage for null, array, string, and numeric JSON bodies; all cases assert that no database calls occur.
- GitHub Actions run [46572379022](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46572379022) completed successfully: **123 tests passed, 0 failed; Vite production build passed**.
- Code commits: `2d737a3241ec530e3515f30a465e42697cdbcbea` and `b5458fbf07f1b0f7db2e88308e722e5c03c68917`.
- This is source/CI validation only; no D1/R2 resources or migrations were provisioned and no Production configuration was changed.


## Shared-site release cache correctness — 2026-12-01

- Source audit found that non-HTML assets were served with a one-year `immutable` cache policy even though their public URLs are stable across releases. Republishing a site can replace the bytes at the same public path, so clients/CDNs could continue serving stale assets after an update.
- Changed HTML caching to `public, max-age=0, s-maxage=60` and non-HTML asset caching to `public, max-age=300, s-maxage=300`; stable public asset paths are no longer marked immutable.
- Added a Worker regression test asserting that a stable asset path is not immutable and updated the HTML cache assertion.
- GitHub Actions runs [46572761462](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46572761462), [46572764757](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46572764757), and [46572768600](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46572768600) all completed successfully. The Vite validation workflow passed.
- Cloudflare Preview deployment for commit `5a8dc423c0fe5cb65d6f4e83133e723b3f2f279d` succeeded: [Preview](https://9018ae2f.ai-creation-universe.pages.dev). Branch Preview alias: [website-studio-generation-qu](https://website-studio-generation-qu.ai-creation-universe.pages.dev).
- This validates the Pages Preview build/deployment only; the shared Worker is not provisioned, no D1 migration or R2 resource was applied/created, and Production remains unchanged.


## Shared-site rollback integrity check — 2026-12-01

- Source audit found that rollback previously checked the target release status but did not verify that its manifest was valid or that every referenced object still existed in private R2 before switching the active release.
- Rollback now fails closed when the private `SITE_ASSETS` binding is missing, validates the release manifest (including `index.html` and safe relative paths), and checks each release object with R2 `head()` before any D1 batch changes the active release.
- Added regression tests for a missing release asset and an unavailable R2 binding; both assert that no D1 batch/activation occurs.
- GitHub Actions validation succeeded for code commit `7a17ecbd911726419a790d6f8084b5d241e00c97` (run [46573104866](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46573104866)) and test commit `78f3f9c5e4d09db6ee1b415ee30234d7d5f488f6` (run [46573111522](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46573111522)): **122 tests passed, 0 failed; Vite production build passed**.
- Cloudflare Pages Preview deployment succeeded for commit `78f3f9c`: [Preview](https://b08c7132.ai-creation-universe.pages.dev). This is a Pages Preview deployment, not a live shared-hosting Worker/R2 end-to-end test.
- Shared Hosting Preview D1/R2/Worker resources remain unprovisioned; no migrations or Production changes were made.


## Concurrency and cloud-version integrity audit — 2026-12-01

- Shared publish and rollback now verify the active release pointer after their atomic D1 activation batch. Verification reads use a D1 `first-primary` session to avoid stale replica reads; if another operation wins, the request returns HTTP 409 rather than reporting a false success.
- A publish that loses the activation race preserves its immutable R2 objects. It does not delete objects after a concurrent rollback may already have checked them. If the activation batch committed but final verification is unavailable, the API returns HTTP 503 and retains the committed release assets instead of corrupting the active site.
- Cloud project saves now increment `current_version`, update the Owner Inbox owner record, create the matching version snapshot, and prune old snapshots in one D1 batch. Restore uses the same atomic version-increment/snapshot pattern. Project deletion now removes D1 owner, inbox, version, and project rows in one batch after shared R2 cleanup.
- Added regression coverage for publish/rollback activation races, preservation of committed R2 objects, D1 primary-session verification, atomic cloud-version advancement, and the 20-version retention limit.
- Verification: commit `2a8324e260ab7db0bd2b041650ecdfb569e81d17`, GitHub Actions run [46575169488](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46575169488): **130 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment succeeded: [Preview](https://4712c17a.ai-creation-universe.pages.dev).
- This is source/CI/Pages Preview build verification, not shared Worker runtime verification. The current root `wrangler.jsonc` still binds `DB` to the Production D1 database without a Preview override; therefore do not run mutating cloud-save, publish, delete, or contact tests on this Preview until a separate Preview D1 is provisioned and bound. Shared Preview R2/Worker, migrations 0005–0010, wildcard DNS/TLS, Cloudflare for SaaS fallback-origin configuration, real Gemini/Pages credentials, and end-to-end runtime checks remain outstanding.
- PR #8 remains open and Draft, targeting `website-studio-completion`; it has not been merged to `main`. The branch is substantially diverged from `main`, so no blind merge is safe.


## Final import and shared-hosting readiness hardening — 2026-12-01

- Imported private project backups now normalize the saved published URL to an HTTPS origin only. Script, data, insecure HTTP, relative, malformed, and credentialed URL values are discarded before they can be rendered as a published-site link or used as the canonical base.
- Shared-publishing readiness now checks all required schema dependencies, including cloud projects/version history, Owner Inbox, contact rate-limit storage, shared release/settings/domain tables, and the shared-publish quota table. It no longer reports the shared backend ready when a contact or project dependency is missing.
- Cloud project authentication, load, history, restore snapshot lookup, and post-save/restore verification now use a D1 `first-primary` session where supported, avoiding stale replica reads immediately after writes.
- Validation for commit `da1a0c850079e3e544a8b3226ca9e29cb024ee38`: GitHub Actions run [46575588383](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46575588383) completed with **134 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment was still building at the time of this note.
- These changes improve source-level safety and regression coverage. They do not replace the outstanding isolated Preview D1/R2/Worker provisioning, real provider credentials, and end-to-end browser/API tests listed in the Known gaps section.


## Preview write-isolation safety gate — 2026-12-01

- The root Pages configuration has no isolated Preview D1 binding, so branch/hash Preview hosts could otherwise write to the Production D1 database. Added a server-side guard to all Website Studio mutating APIs: AI generation/quota, cloud project save/restore/delete, contact submissions, Owner Inbox claim/read/delete, Pages publish, custom-domain changes, shared publish, and rollback.
- The Production Pages hostname and local/custom domains remain available. Branch/hash hosts under `*.ai-creation-universe.pages.dev` now return HTTP 503 for mutations unless the Preview environment explicitly sets `PREVIEW_DB_ISOLATED=true` after a separate Preview D1 binding has been created and verified.
- Added regression tests for hostname detection and blocked Preview writes across AI generation, cloud saves, contact submissions, Owner Inbox, Pages publishing, custom-domain changes, shared publishing, and rollback.
- Verification: commit `eea106c55de678667e6b44370989d90ad3d8ca0a`, GitHub Actions run [46576089614](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46576089614): **145 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment succeeded: [Preview](https://9203ee9a.ai-creation-universe.pages.dev).
- The Preview guard is intentionally active because no isolated Preview D1 is provisioned. Do not set `PREVIEW_DB_ISOLATED=true` until the Preview binding points to a separate database and migrations 0001–0006 have been applied there.


## Website renderer image-source hardening — 2026-12-01

- The static website renderer now accepts HTTPS image URLs without embedded credentials, safe same-origin asset paths, and bounded base64 raster image data (PNG/JPEG/WebP/GIF) for uploaded images.
- It rejects HTTP, protocol-relative, script, SVG data, credentialed URLs, control characters, encoded path separators, and dot-segment traversal.
- Added renderer regression tests for HTML escaping, CTA safety, HTTPS/local image paths, uploaded raster data URLs, and encoded traversal cases.
- Validation commit `f355fe9b7b2ea08f53da2c173ad3dc80682ca85c`: **148 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview build was still in progress at the time of this note.


## Website export and preview image-source hardening — 2026-12-01

- Hardened the legacy Website Studio HTML renderer's image-source handling. External images must be valid HTTPS URLs without embedded credentials; same-origin paths reject encoded separators and decoded traversal segments; only bounded base64 raster data images (PNG/JPEG/WebP/GIF) are accepted for uploaded-image preservation. SVG data URLs, insecure HTTP, protocol-relative paths, malformed URLs, credentials, and path traversal are rejected.
- Added renderer regression tests for HTML text escaping, safe HTTPS/local/data-raster images, credentialed URLs, insecure protocols, SVG data URLs, encoded separators, and traversal paths.
- Validation: commit `f355fe9b7b2ea08f53da2c173ad3dc80682ca85c`, GitHub Actions run [46576681192](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46576681192): **148 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment succeeded: [Preview](https://9acd93b1.ai-creation-universe.pages.dev).
- This verifies renderer source behavior and the Pages build/deployment. It does not replace the required visual/browser checks of uploaded images, extracted multi-page ZIP navigation, iframe preview, and published website behavior on Android and desktop.


## Exported contact form and shared hostname ownership hardening — 2026-12-01

- Exported websites now submit contact forms to the stable Production API endpoint when hosted externally or opened from an extracted `file://` ZIP. When Website Studio is running on a Cloudflare Pages Preview hostname, its generated preview form targets that same Preview hostname instead, so the Preview D1 isolation guard still blocks writes to Production. The exported form still contains only the public Website ID, never the private Owner Key.
- Shared publishing now checks platform-hostname ownership before upload and makes the final D1 hostname upsert fail atomically if another project claims that hostname between preflight and activation. A conflict aborts the entire activation batch, cleans up the uncommitted R2 objects, marks the release failed, and returns HTTP 409.
- Regression tests cover the stable exported contact API URL and platform hostname ownership conflict handling.
- Latest validation at commit `310312e41443f262e7f2ef0aa182492c9687db9b`: **152 tests passed, 0 failed; Vite production build passed** (GitHub Actions run [46577059606](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46577059606)). Cloudflare Pages Preview deployment was still in progress when this note was written.
- Runtime verification of contact submission from an extracted ZIP and the shared-hostname race still requires isolated Preview D1/R2/Worker resources; these are regression/source checks, not live multi-tenant E2E tests.


## Platform hostname and Preview contact-routing hardening — 2026-12-01

- Shared publishing now treats platform hostname ownership conflicts as an atomic D1 failure. If another project already owns the generated hostname, the release activation batch rolls back, partial R2 uploads are cleaned, and the API returns HTTP 409 rather than reassigning another project's hostname.
- Exported contact forms now use the Production contact API when generated from Production/custom Studio hosts, but route to the matching Pages Preview API when generated from a branch/hash Preview host. This ensures the Preview D1 write-isolation guard cannot be bypassed by a hard-coded Production contact URL.
- Validation commit `8f44dd5fd2749071e9527be865d1ed4566e5cf8b`: **152 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment was still in progress at the time of this note.


## Local/Preview contact API routing verification — 2026-12-01

- Contact form action URLs now follow the Studio origin on Production Pages, branch/hash Preview, and local development. This prevents a Preview/local form from bypassing the D1 isolation guard by posting directly to the Production contact API.
- Non-Pages custom Studio domains continue to use the stable Production contact API.
- Local development mutation endpoints also require `PREVIEW_DB_ISOLATED=true` by default; set it only when using a dedicated local/Preview D1 binding.
- Validation commit `c2c9050b4354e999f7d1729a615751938c960b07`: **152 tests passed, 0 failed; Vite production build passed**.

## Global Preview API isolation middleware — 2026-12-01

- Added `functions/_middleware.js` to block **all** `/api/*` routes on branch/hash Pages Preview and local development hosts until `PREVIEW_DB_ISOLATED=true` is explicitly set. This runs before route handlers, so it also protects API routes outside Website Studio and blocks both reads and writes against the shared Production D1.
- Static website assets and the exact Production Pages hostname remain unaffected. The opt-in is allowed only after a dedicated non-Production D1 binding has been verified.
- Middleware regression tests cover GET, POST, PATCH, DELETE, Preview opt-in, static routes, and Production API routes.
- Validation commit `8b7caec3cd20a258ed26f365743bd2f3ea4e331b`: **155 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment was still in progress at the time of this note.




## Owner Inbox read-state controls — 2026-12-01

- Added owner-authenticated `markRead` action to the private contact inbox API. It updates only the selected message belonging to the authenticated project.
- The Website Studio inbox now shows each message as **New** or **Read** and offers a Mark as Read control for unread messages, alongside existing delete and CSV export actions.
- Regression validation at commit `198a96fadf8d8cdacb47d747c81e96aa54eda1f1`: **156 tests passed, 0 failed; Vite production build passed** (GitHub Actions run [46577572433](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46577572433)).
- Cloudflare Pages Preview deployment for this commit was still in progress when recorded; no Production merge or D1 migration was performed.


## Owner Inbox payload validation — 2026-12-01

- The Owner Inbox messages endpoint now rejects null, array, string, and numeric JSON payloads with HTTP 400 before accessing fields or D1. Claim and message routes have regression coverage for malformed payload shapes.
- Validation commit `f16007178c487fa77f541e44529f56f7ddc554f5`: **157 tests passed, 0 failed; Vite production build passed**. Cloudflare Pages Preview deployment was still building at the time of this note.


## Pages publish request shape validation — 2026-12-01

- The legacy Pages publish endpoint now rejects JSON `null`, arrays, strings, and numbers with HTTP 400 before trying to read project credentials or query D1. This aligns it with the strict object-payload validation already used by Cloud Project, Owner Inbox, shared publish/rollback, custom-domain, generation, and contact APIs.
- Regression validation at commit `833a3011f10c779275f52b38a013b3aaa91eca8a`: **158 tests passed, 0 failed; Vite production build passed** (GitHub Actions run [46577785277](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46577785277)).
- Cloudflare Pages Preview deployment succeeded: [Preview](https://449e2e4c.ai-creation-universe.pages.dev). This is a Pages Preview deployment, not a Production merge or real D1/R2/Worker runtime validation.


## Website image and AI response hardening — 2026-12-01

- Centralized Website Studio image-source validation in `src/studio/website-images.js`. Active editor normalization, image inputs, and exported page HTML now share the same policy: valid HTTPS URLs without credentials or bounded PNG/JPEG/WebP/GIF base64 uploads only. Insecure protocols, SVG data URLs, malformed URLs, control characters, backslashes, and oversized values are rejected.
- Hardened structured AI website normalization against null/primitive page and section entries, malformed theme/SEO values, and non-text feature items. Invalid top-level AI website data now returns HTTP 502 as an upstream response error rather than an internal HTTP 500.
- Added regression tests for the malformed nested AI output and image URL cases.
- Validation at commit `c74a85254dddc42c7b28adedd88ecaa0523bb9cc`: **163 tests passed, 0 failed; Vite production build passed** (GitHub Actions run [46579010829](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46579010829)). Cloudflare Pages Preview deployment succeeded: [Preview](https://d998e8ae.ai-creation-universe.pages.dev).
- A Preview runtime smoke attempt reached a Cloudflare Access sign-in page (`Sign in ・ Cloudflare Access`) instead of the app shell. The smoke script now reports this as an explicit skipped runtime check instead of treating an authentication wall as an application failure. No browser/API runtime test was completed. To enable authenticated smoke checks, configure GitHub Actions secrets `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` with a Cloudflare Access service token authorized for the Preview hostname, or provide an approved accessible Preview URL.
- This work remains on PR #8's feature branch. No Production merge, D1 migration, R2/Worker provisioning, DNS/TLS change, or Production setting change was performed.


## Latest verification snapshot — 2026-12-01

- Current feature-branch head `6358e245443d86bcd38b17bb7436b32b36863efb` passed GitHub Actions: **163 tests passed, 0 failed; Vite production build passed** (run [46579554132](https://github.com/bs309796-prog/AI-CREATION-UNIVERSE/actions/runs/46579554132)).
- Cloudflare Pages Preview deployment for this exact head succeeded: [Preview](https://bee2f881.ai-creation-universe.pages.dev). The smoke workflow correctly detected that Cloudflare Access protects the branch Preview and explicitly skipped the app/API runtime checks because no Access service token is configured.
- PR #8 remains open and Draft against `website-studio-completion`; no merge to `main` or Production deployment was performed.
- Website Studio is **not yet 100% end-to-end verified**. Outstanding blockers are isolated Preview D1/R2/Worker provisioning and migrations, Cloudflare Access service-token setup for runtime smoke checks, real Gemini/Pages credential validation, Android extracted-ZIP navigation, desktop/tablet browser checks, and live custom-domain DNS/TLS and shared-hosting route verification.


## Owner Inbox automatic retention — development update (2026-12-01)

- Added migration `0007_website_contact_retention.sql` with per-website retention preferences (30, 90, 180 or 365 days); websites without an explicit setting use a 90-day default.
- Added owner-authenticated retention updates to the private Owner Inbox API. Loading the inbox removes expired messages for that project before returning the latest messages.
- Added a daily scheduled cleanup handler to the shared published-sites Worker and a daily UTC Cron Trigger to its Preview configuration template. The cleanup is tenant-scoped through each message's project ID and applies the configured retention period.
- Added Website Studio controls to choose and save the Owner Inbox retention period. Existing per-message deletion and CSV export remain available.
- This is source implementation only. Migration 0007 must be applied to the isolated Preview D1 before runtime use; the Worker Cron requires the Preview Worker and D1 binding to be provisioned. Do not apply migrations to Production or enable shared hosting as part of this development step.


## Editable site chrome and database/API integrations — development update (2026-12-01)

- Added editable site-header controls for brand text, brand visibility, page-navigation visibility, and sticky positioning. Added editable global footer text and visibility.
- Header/footer settings are normalized into the Website Studio project model and are rendered in both the visual editor preview and exported/published HTML.
- Added a Database & API Integrations panel with a Supabase browser-client setup (HTTPS project URL plus publishable/anon key) and a public HTTPS REST API helper.
- Exported sites initialize `window.acuSupabaseReady` / `window.acuSupabase` when Supabase is configured, and expose `window.acuApiRequest(path, options)` for same-origin requests to the configured HTTPS API base URL.
- The UI explicitly warns that Supabase publishable/anon keys are public, requires Row Level Security policies, and prohibits service-role keys, database passwords, or private API secrets in browser code. Private credentials must remain in a separately secured server/Worker backend.
- These are implementation updates only. The new integration flows and header/footer output remain queued for the consolidated final testing and audit phase; no tests were run in this development step.


## Shared custom-domain lifecycle — development update (2026-12-01)

- Added migration `0008_shared_custom_domains.sql` to store the Cloudflare custom-hostname ID, hostname ownership-verification record, TLS validation records, and update timestamp for shared-hosted websites.
- Added `functions/api/shared-domain.js` with Owner-Key-authenticated add, status refresh, validation retry, remove, and primary-domain actions through the Cloudflare for SaaS Custom Hostnames API.
- The API requires the explicit feature flag `SHARED_CUSTOM_DOMAINS_ENABLED=true`, `SHARED_HOSTING_ENABLED=true`, an isolated D1 binding, `CLOUDFLARE_ZONE_ID`, the secret `CLOUDFLARE_API_TOKEN`, and the explicit `SHARED_HOSTING_CNAME_TARGET`. The Cloudflare token must have the SSL and Certificates Write permission. No credentials are stored in project JSON or browser code.
- Hostname readiness is persisted separately from TLS readiness. The shared Worker only serves a custom hostname when both D1 statuses are active/verified. A custom domain can become primary only after both hostname activation and certificate activation.
- Connected Website Studio controls to add, refresh, retry, make-primary, and remove shared-hosted custom domains. The UI displays ownership TXT and certificate validation records and the CNAME target.
- Updated generated HTML and sitemap/canonical URL selection to use a verified, TLS-active primary shared custom domain.
- This is source implementation only. Cloudflare for SaaS eligibility, fallback-origin configuration, Preview-only secrets, migration 0008, DNS records, certificate issuance, and real Worker routing are not configured or verified. Keep the feature flag disabled until those prerequisites are provisioned and the consolidated final audit passes.


## Provider-neutral AI generation boundary — development update (2026-12-01)

- Added `callAIProvider({ provider, apiKey, prompt, env, maxOutputTokens })` as the provider adapter boundary in `functions/api/generate.js`.
- The existing Gemini implementation remains the active adapter. `WEBSITE_AI_PROVIDER` selects the adapter; unsupported provider names fail with a clear 503 rather than silently falling back or pretending another model is configured.
- Quota enforcement, prompt construction, response parsing, and Website Studio schema normalization remain provider-independent so future OpenAI, Claude, DeepSeek, or other adapters can be added without rewriting those flows.
- This does not claim that additional AI providers are implemented; multi-provider support remains in the later Multi-AI roadmap phase.


## Shared release retention and rollback coordination — development update (2026-12-01)

- Added migration `0009_shared_release_retention.sql` with per-release cleanup locks.
- The shared Worker daily Cron now removes archived releases after 30 days and failed/abandoned uploading releases after 24 hours, while preserving the active release pointer.
- Cleanup validates stored manifests before deleting the corresponding immutable R2 objects. If validation or object deletion fails, release metadata is retained and the cleanup lock is cleared for a safe retry.
- Updated rollback to reject a release already locked for cleanup and to conditionally activate only when no cleanup lock exists. This prevents a scheduled R2 deletion from racing a rollback and restoring a release whose files are being removed.
- Shared-hosting readiness now requires the cleanup-lock schema. The Preview Worker Cron remains disabled until isolated Preview D1/R2 resources and migrations are provisioned.
- No tests or runtime cleanup were run in this development step; these changes are queued for the consolidated final audit.


## Accessibility, contact transparency and publish-readiness checks — development update (2026-12-01)

- Added keyboard skip links and labelled main navigation to generated HTML; the visual preview now uses semantic navigation and marks the active page.
- Extended the pre-publish audit with duplicate/invalid page slug checks, empty-page warnings, section-level contrast warnings, missing image-alt warnings, and a warning when contact forms are present but the private Owner Inbox has not been activated.
- Custom HTML forms are explicitly identified as not automatically connected to Owner Inbox, avoiding a misleading production-ready claim for unconfigured forms.
- Added a plain-language privacy notice below generated contact forms explaining that contact details are sent to the site owner for a response and asking visitors not to submit sensitive information.
- These changes are source-only and remain queued for the consolidated final audit.


## Shared custom-domain operational safeguards — development update (2026-12-01)

- The shared custom-domain readiness endpoint now reports separate management readiness and creation enablement.
- Turning off `SHARED_CUSTOM_DOMAINS_ENABLED` prevents new custom-domain registrations and primary-domain changes, but existing domains can still be checked, retried, and removed while shared hosting and the Cloudflare credentials remain configured.
- The API enforces a maximum of five custom domains per website, compensates by deleting the Cloudflare hostname if D1 persistence fails after creation, makes provider deletion retryable after an upstream 404, and prevents cloud-project deletion while a provider-managed custom hostname remains attached.
- Website Studio hides/disables unsupported actions when the backend readiness or creation flag is off. The existing Pages custom-domain workflow is unaffected.


## Custom-code security review in pre-publish audit — development update (2026-12-01)

- Extended the pre-publish audit to flag dynamic code execution/document.write, external scripts and embedded content, inline HTML event handlers, and custom JavaScript network requests.
- The audit provides review warnings and does not claim to sandbox or fully prove arbitrary user-authored code safe. The sandboxed preview remains a review aid, not a production security guarantee.


## Contact-form tenant-origin isolation — development update (2026-12-01)

- The central Pages contact endpoint now requires a valid HTTPS browser Origin and confirms it belongs to the saved project's published Pages URL or active custom domain.
- For shared hosting, the endpoint can also consult verified, TLS-active hostnames in `website_site_domains`; the check safely falls back to the saved project domains when the shared-hosting table is not installed in the Pages environment.
- Shared-hosted export now points contact forms at the same published hostname's `/api/contact-submit` route. The shared Worker derives the tenant project ID from its verified hostname mapping and overwrites any visitor-supplied project ID.
- Added regression cases for forged/missing/opaque origins and an active custom domain. These tests were authored but intentionally not run during the implementation phase.


## Contact-form preview and export behavior — development update (2026-12-01)

- Visual and rendered previews now disable contact-form submission and clearly explain that the website must be published before live submissions can be tested. This prevents test clicks from writing to a real customer inbox.
- Published shared-hosting forms post to the same site's Worker route; published Pages forms use the central contact API with the published-origin check.
- ZIP exports explain that the platform Owner Inbox works only from the project's saved platform-published URL or a verified custom domain. Third-party hosting on an unrelated domain requires the site's own configured backend endpoint.


## Device-local cloud project directory — development update (2026-12-01)

- Added a private local directory that remembers up to 50 cloud Website Studio projects known to the current browser.
- Users can reopen a remembered project with its per-project Owner Key or forget the local shortcut without deleting the cloud project.
- The directory stores Owner Keys in this browser's local storage, so it is private to the device/browser profile; the UI explicitly warns that it is not an account-wide or cross-device project list.
- A secure account-wide cloud project library remains dependent on the platform identity/account system in Master Product Plan Phase G and is not claimed as complete here.


## Per-page SEO metadata — development update (2026-12-01)

- Each page now supports an optional SEO title and meta description override in the page editor.
- Published/exported pages use their own metadata when supplied, otherwise fall back to the website-wide SEO defaults. Open Graph and Twitter title/description metadata follow the same per-page values.
- The pre-publish audit warns when page-specific title or description lengths fall outside common search-result guidance.


## Local autosave performance — development update (2026-12-01)

- Device recovery autosave is now debounced by 250 ms. Rapid typing no longer serializes the entire project and embedded images synchronously on every keystroke.
- Cloud saves remain explicit user actions, avoiding a new cloud version for every editor keystroke.


## Social sharing metadata — development update (2026-12-01)

- Published pages now include Open Graph and Twitter image metadata when a page has a public HTTPS hero/content image.
- The image alt text uses the section's descriptive alt text or a safe page/section title fallback; pages without a public image keep text-only sharing metadata.


## AI generation progress feedback — development update (2026-12-01)

- Added an accessible indeterminate progress indicator for website and source-code generation.
- The UI explains that generation time depends on prompt complexity and provider, and intentionally avoids fabricated percentage estimates.
- Reduced-motion preferences are respected.


## Mobile ZIP download hardening — development update (2026-12-01)

- Website ZIP export now uses an attached temporary anchor and retains its Blob URL for 60 seconds before cleanup, improving handoff reliability on Android/mobile browsers.
- ZIP generation uses DEFLATE compression.
- Added regression tests for correct anchor attachment, delayed cleanup, and cleanup when the browser click throws. These tests have not been run during the implementation phase.

## Post-verification source implementation — 2026-12-01 (not yet tested)

Current implementation branch head at the time of this note: `c0503629c62b11af9951f4a6bfe8d53dc64506f8`.

The following source changes were made after the previously recorded 163-test/production-build snapshot:

- Page drag/drop and up/down reordering, unique editable URL slugs, and homepage-path preservation when pages move.
- Device-local directory for up to 50 known cloud projects, with Owner-Key-backed Open and Forget-on-this-device actions. This is not an account-wide or cross-device library; Phase G identity remains a dependency.
- Per-page SEO title/description overrides, duplicate/missing metadata audit, and social sharing image metadata.
- Expanded custom HTML link, target=_blank rel-safety, external CSS import, image-alt, contrast, and risky custom-code audit checks.
- Contact-form Origin validation against saved published domains; shared-hosted forms route through the verified-host Worker. Preview forms are disabled, and ZIP documentation explains the verified-domain requirement.
- Debounced local autosave and accessible indeterminate AI generation progress.
- Dedicated News/Magazine template and mobile-safe ZIP downloads using a temporary attached anchor with delayed object-URL cleanup.
- Shared release-retention/rollback coordination, custom-domain operational safeguards, and associated documentation updates.

**No tests, production build, Preview deployment, D1 migration, or runtime browser/API checks were run for these post-snapshot changes.** The previously recorded 163-test/build result applies only to its recorded earlier commit, not this current branch head. Keep PR #8 in Draft and do not merge or deploy these changes until the agreed final audit.


## Private backup download hardening — development update (2026-12-01)

- The same attached-anchor and 60-second Blob URL cleanup helper is now used for private JSON backups as well as website ZIP exports, improving Android/mobile download handoff reliability.


## Pre-publish security gate — development update (2026-12-01)

- The pre-publish audit now detects the project's exact private Owner Key anywhere in exported page content or custom HTML/CSS/JavaScript/React source and treats it as a blocking error.
- It also flags common API-key/token formats and insecure custom-code patterns for review.
- Publishing now runs the audit automatically and blocks only on error-level findings; warnings remain visible for the owner to review and may be accepted.


## Duplicate project isolation — development update (2026-12-01)

- Local and cloud project duplication now create a fresh project identity and Owner Key, clear the previous published URL and custom domains, and reset the hosting provider to Pages.
- A duplicate therefore cannot accidentally inherit the original project's shared-hosted hostname, custom-domain ownership, or release-routing state.


## AI generation retry experience — development update (2026-12-01)

- Website and code-generation failures now expose an explicit Retry action that repeats the same generation mode with the current prompt.
- Editing the prompt clears the stale retry state; successful generation clears the error.


## AI prompt input limits — development update (2026-12-01)

- The generation prompt field now enforces the same 5,000-character limit as the server and displays a live character count before submission.


## Imported hosting-state trust boundary — development update (2026-12-01)

- Private JSON imports no longer trust a saved claim that a shared custom domain is already verified or TLS-active.
- Imported shared-hosted projects clear the old shared published URL/provider state and require republishing; custom domains are reintroduced as pending and must be checked through the live provider workflow.
- This prevents a user-edited backup file from presenting a fabricated shared hostname as verified in the editor or canonical metadata.


## Existing website HTML import — development update (2026-12-01)

- Added `Import Existing HTML` for `.html` / `.htm` files (maximum 5 MB), creating a fresh project identity and keeping imported content separate from the source website's Owner Key, published URL, and domain ownership.
- Extracts page title, meta description, language, body HTML, inline CSS, and safe HTTPS stylesheet references. Imported markup and styles can be edited through Advanced Code Editor and flow through the existing preview, ZIP export, and publishing renderer.
- Removes scripts, embedded frames/objects, base/refresh elements, inline event handlers, unsafe link/image URLs, and form submission destinations. Scripts are not automatically imported or executed; users can review and add trusted JavaScript manually.
- Source implementation only. No tests, build, browser preview, or deployment were run for this addition; include it in the consolidated final audit.


## Autosave exit flush — development update (2026-12-01)

- The debounced local autosave now also flushes the latest project on browser page-hide and when navigating away from Website Studio inside the app, reducing the chance that the final keystrokes are lost when the debounce timer is cancelled.


## ZIP export security gate — development update (2026-12-01)

- The public website ZIP export now runs the pre-export audit and refuses to create a ZIP if the private Website Owner Key is found anywhere in exported page content or custom code.
- Other audit findings remain visible for review; the private-key leak is the blocking condition for ZIP export.


## Credential detection severity — development update (2026-12-01)

- High-confidence private credential formats (including common OpenAI, Google, GitHub, Slack, AWS and PEM private-key patterns) are now blocking security errors for publishing and public ZIP export.
- Generic values labelled as API keys/secrets/tokens remain warnings for owner review to reduce false positives.

## Master roadmap gap reconciliation — source implementation update (2026-12-01)

The original Master Product Plan's Website Studio requirements were reconciled against the active implementation rather than the disconnected src/studio/WebsiteBuilderV2.jsx prototype. The active implementation remains src/WebsiteStudio.jsx.

### Roadmap capability coverage in source

- Prompt-to-website creation with structured multi-page output: implemented in source.
- Prompt-to-HTML/CSS/JavaScript/React source generation: implemented in source.
- Iterative AI changes to an existing website without starting over: implemented in source in this update through the reviseWebsite API mode and Update Existing Website with AI editor action. The revision path sends a bounded, sanitized representation of the current site, retains project/owner/hosting identity, and preserves existing local image data and editor-only settings while applying the revised structure.
- Ready-made templates and editable section library: implemented in source.
- Page/section create, edit, duplicate, delete, drag/drop reorder, slug controls, section design settings, global header/footer and theme editing: implemented in source.
- Image upload/compression, HTTPS image URLs, alt text, SEO/social metadata and pre-publish quality guidance: implemented in source.
- Desktop/tablet/mobile preview, visual and advanced source editing, rendered export preview: implemented in source; parity, accessibility and browser behavior remain final-audit items.
- Undo/redo, local autosave, local project directory, private JSON backup/import, cloud save/load/rename/duplicate/delete and version restore: implemented in source. Account-wide, cross-device project discovery is deliberately a later account/platform phase, not a blocker for this Website Studio source milestone.
- Multi-page HTML ZIP export, source files and React starter export: implemented in source. ZIP extraction/navigation and Android file handling remain final-audit items.
- Existing website editing: safe single-file HTML import is implemented. It is not a complete multi-file asset-folder/ZIP importer; the current import action clearly warns when relative media files cannot be bundled. Do not represent full multi-file website import as implemented.
- Contact forms and Owner Inbox, Supabase public-key integration and public HTTPS REST integration: implemented in source with documented security boundaries. Arbitrary private API proxying and automatic RLS policy generation are not part of the current Website Studio contract; private integrations require a customer-controlled secure backend.
- Cloudflare Pages publish/update and Pages custom-domain management: implemented in source, but actual credentials, database binding/migrations, DNS/TLS and provider runtime are final infrastructure/audit dependencies.
- Shared Worker/R2 hosting, immutable releases, rollback, platform hostnames and shared custom-domain lifecycle: implemented in source behind disabled feature flags. Dedicated Preview D1/R2, Worker deployment, Cloudflare for SaaS fallback origin, routes, DNS/TLS and migrations remain final infrastructure/audit dependencies.
- Security boundaries, request-size limits, generation/publish/contact quotas, Owner Key isolation, Preview write isolation, retention and cleanup: implemented in source; operational verification remains final audit.

### Explicitly deferred outside Website Studio source completion

- Multi-AI provider selection/fallback, user accounts/identity, subscriptions, billing/credits, account-wide project sync, Game Studio, App Studio, marketplace and platform-wide admin are separate Master Product Plan phases. They must not be pulled into or used to delay the Website Studio-only implementation milestone.
- Real provider credentials, live Cloudflare resource provisioning, migration application, DNS/TLS activation, production rollout, browser/device checks and the consolidated bug-fix pass are reserved for the single final verification/launch phase after source implementation is complete.

### Remaining source-scope decision

The only known limitation in the existing-site import path is that it imports one standalone HTML file rather than a complete multi-file ZIP/folder with all assets. The source importer now warns about missing relative media and allows separate asset upload. Treat full multi-file import as a distinct enhancement unless the Master Product Plan explicitly requires it; do not claim it is complete based only on the single-file importer.

No tests, builds, browser previews, deployments, Cloudflare resource changes, migrations or Android checks were run for this update. All are deferred to the final consolidated phase as explicitly requested.


## Generated-site authentication forms — master roadmap gap closure (2026-12-01)

- The Master Product Plan explicitly includes login and registration as generated website capabilities. The earlier Website Studio section library did not have dedicated login/register section types; this was a real source-level gap, not merely a final test item.
- Added login and register section types to the active visual editor and AI website schema. Users can add them directly or request them through AI generation/revision.
- The static HTML renderer now emits accessible email/password forms and wires them to the configured Supabase Auth client: login uses signInWithPassword; registration uses signUp and browser-side password confirmation.
- Auth forms remain disabled with an explicit configuration message until the website owner supplies a Supabase Project URL and public publishable/anon key. The pre-publish quality check reports missing Supabase Auth configuration as an error.
- Documented the required Supabase Email/Password provider, Site URL/redirect allowlist and Row Level Security configuration. Passwords are sent to the customer's Supabase Auth project; they are not stored in Website Studio or Owner Inbox. Service-role keys remain prohibited in browser code.
- This completes the login/registration source feature only. Real Supabase credentials, redirect settings, email confirmation, auth flows, and data access policies are to be configured and verified in the single final audit/runtime phase.
- No tests, builds, browser previews, deployments, Cloudflare changes or Android checks were performed for this source update.


## Main-branch platform preservation — development update (2026-12-01)

- Synced the merged main-branch dashboard shell, DashboardHome, and shared styles into this feature branch while retaining Website Studio's generation-progress styles.
- Restored the already-merged Media Studio API, its regression tests/setup guide, and the Cloudflare AI binding required by the existing media UI.
- This is a compatibility-preservation change only; it does not expand the Website Studio scope or mark other studios complete. No tests/build were run.

- Added the matching disabled login/register form representation to the visual editor preview so these sections are visible in both visual and rendered/exported website views. The visual editor preview intentionally does not perform real authentication; live sign-in/sign-up is reserved for the final runtime audit on a configured published/Preview origin.


## Rendered preview navigation — development update (2026-12-01)

- Restored page navigation inside the sandboxed rendered preview. Preview links now send a page ID to the parent editor, which accepts messages only from its own iframe and only for pages in the active project.
- Published/exported navigation remains ordinary relative links to the generated HTML filenames.


## Authenticated backup hosting restore — refinement (2026-12-01)

- Refined the import trust boundary: a private backup's original project ID/Owner Key is first authenticated against D1. If the cloud project exists, its saved hosting provider, published URL and domain state are restored from the authenticated cloud record, not from the user-controlled file.
- If the backup is offline or does not match a cloud project, its provider status is not trusted; shared-hosted URLs/domains are cleared and custom domains remain pending until verified.


## Retention cleanup crash recovery — development update (2026-12-01)

- Scheduled release cleanup now resumes stale locks after 10 minutes if a Worker execution was interrupted.
- The lock remains in place when R2 deletion or D1 finalization fails, preventing rollback to a release whose assets may have been partially deleted; a later scheduled run retries idempotently.
- A malformed manifest clears the lock because no R2 assets were touched, preserving safe rollback.


## Rendered preview form isolation — development update (2026-12-01)

- Removed the iframe sandbox permission that allowed form submissions. Rendered preview can still run the website scripts and display forms, but it cannot submit forms or send preview-entered data to live endpoints.
- Published/exported websites retain their configured form behavior.


## Rendered preview network isolation — development update (2026-12-01)

- Added a preview-only Content Security Policy that blocks fetch/XHR/WebSocket connections, form actions, nested frames and object embeds while still allowing the inline website scripts/styles and HTTPS images/fonts needed to render the design.
- The policy is not included in published or exported websites; it applies only to the sandboxed editor preview.


### Additional source implementation — editor assets and AI revision preservation (2026-12-01)

- The active editor now supports uploaded section icons and custom font files, and includes those assets in the visual preview and generated/exported/published website output. Upload limits are enforced to protect cloud project size.
- AI revisions now carry stable page/section IDs and editor metadata, preserve page-level SEO and match sections by identity rather than array position. Existing local icon assets and uploaded custom font family choices are preserved without sending local binary assets to the AI provider.
- This remains source implementation only; the agreed consolidated acceptance and runtime phase has not started.


## AI page-level SEO generation — development update (2026-12-01)

- The full-website generation prompt now explicitly requests unique page-specific SEO titles and descriptions for every generated page, with practical title/description length guidance. The response schema already validates and preserves these fields.


## Generated-site authentication — development update (2026-12-01)

- Website sections now include real Supabase Auth login and registration forms. The published/exported site initializes the configured Supabase client and calls `signInWithPassword` / `signUp`; the rendered preview keeps these forms disabled.
- The pre-publish audit blocks login/register sections until the website owner configures a Supabase Project URL and public publishable/anon key. This is distinct from AI Creation Universe platform account authentication, which remains a later Phase G dependency.


## Archive-age retention correction — development update (2026-12-01)

- Added migration `0010_shared_release_archive_timestamps.sql` with an `archived_at` timestamp. Existing archived releases receive a fresh 30-day grace period when the migration is applied.
- Shared publish and rollback now stamp the time a release becomes archived and clear the timestamp when it is restored.
- Scheduled cleanup now starts the 30-day rollback-retention window from `archived_at`, not the original release creation date. Publish readiness and rollback history require migration 0010.
- This corrects the earlier implementation, which could have removed a long-lived release too soon after it was archived. No tests or migrations were run/applied.


## Owner Inbox pagination and complete CSV export — source refinement (2026-12-01)

- The Owner Inbox API now returns bounded cursor pages (up to 100 messages), ordered by descending message ID, and indicates whether older messages remain.
- Website Studio exposes a Load Older Messages control and clears pagination state when switching projects.
- CSV export now retrieves subsequent pages rather than silently exporting only the initially loaded 100 messages. A defensive 5,000-message cap is enforced and the UI explicitly reports when older messages remain beyond the cap.
- Per-message delete/read actions and project-specific retention remain authenticated with the private Owner Key and scoped to the active project.
- This is source implementation only. Acceptance tests and actual D1/Preview runtime evidence remain pending the agreed final consolidated testing phase.


## Website Studio development continuation — 2026-12-01

- Added editable `products` and `blog` section types to the active Website Studio visual editor. Both use the existing section item editor, duplicate/reorder controls, preview, save, import/export and published HTML rendering paths.
- Updated the AI full-website generation prompt to create product catalog and blog sections and to populate product cards with product name, price and short description, and blog cards with article title and summary.
- Commits: `2fc4080` (editor section types), followed by AI prompt updates in `ca2d2b2` and the subsequent prompt-guidance commit.
- This is development progress only; it has not been runtime tested. Per the agreed plan, comprehensive feature testing and bug fixing remain scheduled for the final Website Studio verification phase.

- Extended the Blog / Publication starter template with editable article cards and upgraded the Online Store Showcase starter with an editable product catalog and sample price/description entries. Commits: `c329d8a` and `83a9de1`.
- These are source-code development changes only; no runtime or end-to-end verification is claimed at this stage.


## Product and Blog rendering completion — 2026-12-01

- Fixed the server-side AI website schema allow-list so generated `products` and `blog` sections are accepted instead of being normalized away.
- Added dedicated responsive catalog/article card markup and styling to the standalone HTML renderer used for exported/published websites.
- Updated the in-editor visual preview to show responsive product/article cards rather than generic inline text items.
- Commits: `75a63b7` (AI schema allow-list), `4104707` (visual preview + static HTML renderer).
- Development-only record. This work has not yet been runtime/build tested; final testing remains deferred as requested.

## Remaining Website Studio development and launch gates

- Advanced design controls: reusable global header/footer configuration, navigation layouts, typography/spacing controls, component-level styling and section-specific settings beyond generic text/items.
- E-commerce depth: product fields (image, price, compare-at price, description, CTA), category/collection organization, cart/checkout/payment integration, order lifecycle and store settings. Current Products section is a presentation catalog only, not a functioning checkout store.
- Blog/CMS depth: individual article records/pages, categories/tags, author/date metadata, article editor and listing/detail navigation. Current Blog section is an editable article-card presentation, not a full CMS.
- Hosting scale and monetization controls: shared multi-tenant publishing architecture, authenticated AI quotas/usage limits, and platform abuse controls before open public usage.
- Privacy/owner operations: per-message inbox export/delete, retention controls and public privacy/terms content.
- Final external verification gates remain: Preview/Production D1 separation and migrations, encrypted provider/publisher secrets, live Gemini calls, live Pages publish/update, real contact submission, custom-domain DNS/HTTPS validation, Android/desktop ZIP checks and accessibility/responsive audit.

Do not describe the Website Studio as complete until the development scope above is implemented and the final verification gates are recorded. Production `main` remains untouched.

- Improved catalog card editing format: Products now accept `Name | Price | Description`; Blog articles accept `Title | Summary | Optional details`. Both the live editor preview and standalone published/exported HTML render the fields as separate headings/details, with product price emphasized. Commit: `de322af`.


## Global Header and Footer Builder — 2026-12-01

- Added backward-compatible `headerFooter` project settings with safe defaults and validation during project normalization/import.
- Added editable brand/logo text, show/hide brand, standard/centered/minimal navigation layout, sticky header toggle, global footer visibility and footer text.
- Wired the global header/footer into the visual editor preview and standalone HTML renderer used by ZIP export and Cloudflare Pages publishing. Header navigation continues to use the existing multi-page page-slug targets.
- Commits: `2a1ac72` (project settings and normalization), `956cf3f` (export/publish renderer), `871b662` (visual preview), `d4b950d` (editor controls).
- Development source changes only. Runtime/build verification is intentionally deferred to the consolidated final Website Studio test phase. Production `main` remains untouched.

- Extended the Global Header/Footer Builder with independent header background/text colors and footer background/text colors. Color values are validated through the existing six-digit theme-color sanitizer and are applied to editor preview plus exported/published HTML. Commits: `a83afdc` (project color settings and HTML styling), `7161730` (editor color controls and preview).


## Advanced Navigation — 2026-12-01

- Added project-level navigation settings with backward-compatible defaults and validation: show/hide page navigation, left/center/right alignment, plain/pill/underline link styles, and adjustable 4–48 px link spacing.
- Applied navigation settings to the standalone HTML renderer used by ZIP export and publishing, including responsive wrapping, and to the visual editor preview.
- Fixed a static HTML footer-color interpolation issue so configured footer background and text colors are emitted as actual sanitized color values rather than literal template placeholders.
- Commits: `515de4b` (settings, exported navigation styles, footer color fix), `5a5bd5c` (editor controls and preview).
- Code inspection confirms settings, normalization, editor controls, preview, export renderer, and CSS are present. Runtime/build tests remain deferred to the consolidated final test phase; production `main` is unchanged.


## Advanced Navigation and Design Controls — 2026-12-01

- Advanced navigation now supports show/hide page links, left/center/right alignment, plain/rounded-pill/underline styles, and adjustable spacing (4–48 px). Settings are normalized for old projects and used by both visual preview and exported/published HTML.
- Fixed exported footer color output to concatenate sanitized color values correctly.
- Expanded Design Controls with independent heading font, body font size (14–22 px), and section spacing (32–100 px); settings apply to both visual preview and exported/published HTML.
- Commits: `515de4b` and `5a5bd5c` (advanced navigation), `4f8098d` and `bde9b9b` (typography and spacing).
- Source-level checks only; full build, browser and export verification remain reserved for the consolidated final test phase. Production `main` remains untouched.


## Product card commerce fields — 2026-12-01

- Extended the backward-compatible product card format to accept `Name | Price | Description | Compare-at Price | CTA URL | CTA Label`.
- Added compare-at price display and a configurable product action link in both the editor's visual preview and standalone HTML used for ZIP export and Cloudflare Pages publishing.
- Product CTA destinations pass through the existing safe-link validator; old three-field product entries continue to render without changes.
- Implementation commit: `4edacd1ab60bf8fc9a12a0c9d09c582ca91c25fa`.
- This is source implementation only. Automated tests, build, Preview rendering and real link behavior have not yet been verified; do not treat this feature as accepted until those checks pass.


## Product catalog image support — source update (2026-12-02)

- Extended product cards with an optional seventh field: `Image URL`, preserving the existing six-field product format and earlier catalog entries.
- Product image sources pass through the existing safe image-source validator before use. The in-editor preview and standalone exported/published HTML now render product images with product-name alternative text, lazy loading, asynchronous decoding, and a consistent 4:3 crop.
- This closes the product-image field gap in the Website Studio catalog source scope. It does not add cart, checkout, payment processing, inventory, or order management; those require separate backend and payment-gateway scope and must not be implied by a display catalog.
- Source-only update on `website-studio-completion`; no tests, build, browser checks, Preview runtime checks, or Production deployment were run, in keeping with the agreed final-testing sequence.


## Subscription and billing foundation — scope update (2026-12-02)

- Added a dedicated Premium Plans screen with six tiers: Free, Basic, Creator, Pro, Master, and Business, plus monthly/yearly presentation. Paid prices and quotas remain unpublished until provider costs and plan economics are calculated.
- Added D1 migration `0011_billing_subscriptions.sql` for plan catalogue, user subscription lifecycle, INR paise-denominated orders, idempotent payment webhook events, and an auditable credit ledger. The migration does not store card numbers, CVVs, UPI PINs, bank passwords, or payment secrets.
- Paid checkout remains intentionally disabled. The current app does not yet have a verified general creator-account identity and payment gateway merchant integration; the existing Player Account is tournament-specific and must not be reused as SaaS billing identity without a separate authorization review.
- Before paid plans can be sold, implement authenticated server-side plan entitlements, gateway order creation, signature/webhook verification, renewals/cancellations, failed-payment handling, invoices/receipts, refunds/disputes, credit-pack purchase and consumption, usage limits, audit logs, and end-to-end payment tests.
- Public launch must include accurate Terms of Service, Privacy Policy, Acceptable Use Policy, subscription renewal/cancellation terms, refund policy, pricing/credit expiry disclosures, support contact and applicable tax disclosures. Drafts require the owner's actual legal/business details and review before publication.
- This update is on the development branch only. It does not enable live payments, activate paid entitlements, alter Production D1, merge to `main`, or deploy Production.


## Billing foundation update — 2026-12-02

- Added `functions/api/billing/plans.js` on `website-studio-completion` as a read-only public plan catalogue endpoint.
- The endpoint reads the subscription plan table and returns only public display fields (plan code/name/order, INR amounts in paise, included credits). It does not expose customer records, provider identifiers, webhook payloads or raw entitlement JSON.
- It fails closed with HTTP 503 when the billing D1 binding/table is unavailable; it does not activate checkout or grant entitlements.
- Added `tests/billing-plans.test.js` for field minimisation, amount/identifier validation, unavailable D1 and response caching.
- GitHub Actions run `46820702664` (catalogue API tests/build) and Cloudflare Preview check `46820699027` were still in progress at the time of this update. Do not mark this change verified until the workflows finish successfully.
- Billing migration `0011_billing_subscriptions.sql` has not been confirmed applied to the Pages Preview D1. The endpoint therefore remains an unverified Preview integration until the migration and runtime request are checked.
- No gateway, live checkout, paid plan activation, customer account billing, bank settlement or production deployment was added by this change.


## Per-section visual design controls — development update (2026-12-02)

- Extended the active Website Studio section-design normalizer with bounded corner radius (0–40 px) and an allow-listed shadow style (none/soft/lifted).
- Added controls to the selected-section editor. Values are normalized during page import/project normalization, then applied to the in-editor preview and standalone HTML renderer used by export/publishing.
- Invalid shadow values fall back to none; radius values are clamped, and no user-supplied CSS string is accepted.
- Updated section-design regression cases for accepted values, invalid values and bounds.
- Source implementation only. The consolidated final browser/export/runtime acceptance phase remains pending as planned; no claim of end-to-end acceptance is made.

## Custom HTML accessibility audit — source update (2026-12-02)

- Added publish-time heuristic checks for custom HTML links and buttons without discernible accessible names, form controls without associated labels or accessible names, and iframes without descriptive titles.
- Integrated these findings into the existing Pre-publish Quality Check as warnings, preserving the existing security-blocking behavior and generated-site checks.
- Added focused Node regression tests for named/unnamed controls, explicit and wrapping labels, hidden inputs, and iframe titles.
- This is a source implementation update. GitHub Actions validation is running; no browser/screen-reader acceptance, Preview deployment, or Production change is claimed.

- Accessibility audit extension: custom HTML now also receives duplicate-ID checks, heading-level skip detection, and multiple-H1 warnings; focused regression tests cover duplicates, skipped levels, multiple H1s and a valid sequential hierarchy. This remains heuristic source validation pending the final browser/assistive-technology acceptance pass.

## Search metadata enhancement — Schema.org structured data (2026-12-02)

- Added safe generic `WebSite` and `WebPage` JSON-LD to generated standalone HTML, ZIP exports and published pages using the existing canonical URL, per-page title/description and configured language.
- Structured data intentionally does not infer a business, person, address, product, rating or other unverified entity type. Metadata strings are bounded, script-breaking characters are escaped, and non-HTTPS/invalid canonical URLs omit the block.
- Added regression tests for entity linkage, malicious closing-script text, invalid URL schemes, bounded fields and language fallback. Browser search-engine validation remains part of final acceptance.

- Automated validation evidence for the accessibility + structured-data code snapshot: GitHub Actions run `46822081783` completed successfully; Node regression suite **199 passed, 0 failed** and Vite production build completed successfully. This is automated source/build evidence only; it does not replace browser, screen-reader, Preview infrastructure, exported ZIP, custom-domain or Production acceptance.

## Hero visual controls — 2026-12-02

- Added a bounded hero image overlay control (0–90%, default 62%) and an allowlisted nine-position background focal-point selector.
- Both settings are normalized through `normalizeSectionDesign`, reflected in the live editor preview, and emitted into generated standalone HTML so ZIP exports and published pages use the same visual settings.
- The controls are only shown for HERO sections; other section types retain their existing behavior. Regression tests cover clamping, defaults, valid focal positions and rejection of unsafe CSS values.
- This is source implementation only; consolidated browser/export/Preview acceptance remains scheduled for the final verification phase as requested.

## Browser-tab favicon support — 2026-12-02

- Added a website-wide Favicon URL field under SEO Settings. The URL is normalized through the existing safe image-source validator, which accepts HTTPS image URLs (or supported image data URLs) and rejects unsafe schemes/credentials.
- Generated HTML now emits a `rel=icon` link on every page when a valid favicon is configured. The setting is part of the normalized project SEO data, so it follows local/cloud project save and JSON export/import.
- This is a source-level feature addition; the final exported-page/browser tab verification remains in the consolidated final test phase.

## Page-specific social sharing images — 2026-12-02

- Added a per-page Social Share Image URL field to the page SEO editor, used for Open Graph and Twitter/X preview metadata.
- The URL passes through the existing safe image-source normalizer; unsafe schemes are discarded. A configured page-specific image takes priority, otherwise the existing hero/section image fallback remains in place.
- Added regression coverage for valid HTTPS and unsafe social-image URLs. Recommended image guidance is 1200 × 630; browser/social crawler preview verification remains in final acceptance.

## Reduced-motion accessibility support — 2026-12-02

- Generated website styles now respect `prefers-reduced-motion: reduce`, disabling most animations/transitions and smooth scrolling for visitors who request reduced motion at OS/browser level.
- The rule is emitted after user custom CSS so the accessibility preference remains effective against ordinary custom declarations; essential layout remains unchanged.
- Added a focused regression test for the media query and key motion-reduction properties. This does not replace final real-browser assistive-technology testing.

## AI revision preservation for new visual/SEO settings — 2026-12-02

- Extended the AI website-revision context/schema to include the website favicon, per-page social share images, section corner radius, shadow, hero overlay opacity and hero background focal position.
- Sanitizes URLs and clamps numeric/allowlisted design values on the server before including them in the revision prompt and again when normalizing the AI response.
- Added an API regression case that requests a hero-title change and asserts the existing IDs, favicon, social image and visual controls remain attached to the correct page/section.
- This closes a data-preservation gap introduced by the new editor controls; final real Gemini/Preview behavior remains in the later full acceptance phase.

## Consolidated source validation and isolated Preview D1 — 2026-12-02

- GitHub Actions run `46823328275` completed successfully for the Website Studio feature snapshot: **203 Node regression tests passed, 0 failed; Vite production build passed**.
- The same run confirmed the dedicated `acu-website-studio-preview-db` identity, applied **11 migrations**, and read back the Pages Preview `DB` binding successfully. Pages Production binding was explicitly left unchanged.
- Cloudflare Access protection and shared-hosting/R2 provisioning were skipped by their guarded workflow conditions; they are not claimed complete. No Production deployment or `main` merge occurred.

- Keyboard accessibility enhancement: generated websites now include a strong `:focus-visible` outline for keyboard navigation, emitted after user custom CSS. A focused regression test verifies the focus indicator and offset.

## Accessibility update validation — 2026-12-02

- GitHub Actions run `46823668283` completed successfully: **204 regression tests passed, 0 failed; Vite production build passed**.
- Dedicated Preview D1 provisioning also completed successfully and confirmed the isolated Preview binding. Cloudflare Access and shared-hosting/R2 jobs remained safely skipped; no Production binding/deployment was changed.

## Page-level search indexing control — 2026-12-02

- Added a page SEO checkbox to emit `noindex, nofollow` for selected pages and exclude them from the generated sitemap, while leaving all other pages indexable by default.
- The `noIndex` setting is normalized as a strict boolean and is included in AI revision context/response preservation so unrelated AI edits do not silently change indexing preferences.
- Added regression coverage for normalization and AI revision preservation. Final browser/crawler validation remains part of the later acceptance phase.

- Page-level `noindex` implementation and AI revision-preservation update passed GitHub Actions run `46823952703`: **205 tests passed, 0 failed; Vite production build passed**. Preview D1 provisioning was also completed by the workflow; Access and R2/shared-hosting jobs remain gated/skipped.

## No-cost shared-hosting Preview preparation — 2026-12-02

- Updated `scripts/provision-preview-shared-hosting.mjs` so the isolated `acu-shared-hosting-preview-db` is identity-checked and its D1 migrations are applied before the script requests R2 bucket inventory/activation.
- This separates the no-cost D1 schema preparation from the R2 billing gate. If R2 is not enabled, the script still stops before bucket creation and Worker deployment; no public route or Production resource is changed.
- The Shared Hosting Preview remains blocked for R2 bucket/Worker deployment until account-level R2 activation is explicitly approved. This change does not activate R2 or incur an R2 charge.

- Added a guarded push-triggered GitHub Actions job that runs the shared-hosting provisioner in `D1_ONLY=true` mode. It can create/verify the dedicated Worker Preview D1 and apply schema migrations without requesting R2 inventory, creating a bucket, deploying a Worker, or adding routes. Full R2/Worker provisioning remains manual-dispatch-only and blocked until the owner explicitly enables R2.

## Shared Hosting Preview D1 successfully prepared — 2026-12-02

- GitHub Actions run `46824290883` completed successfully, including the new no-R2 D1 preparation job.
- Dedicated Worker Preview D1: `acu-shared-hosting-preview-db`, ID `3508ed1e-2a55-4209-b2bb-e5d7516bb113`.
- All **11 migrations** were applied to this isolated Worker Preview D1. The run also reconfirmed the separate Pages Preview D1 and its Production isolation.
- R2 inventory/activation was not requested in D1-only mode. No R2 bucket, Worker deployment, public route, DNS change, or Production resource was created/changed. Step 3 remains partially blocked on R2; the no-cost D1 portion is complete.

## International website language support — 2026-12-02

- Expanded Website Studio SEO language selection from four options to 16 locales, including major Indian languages and international languages (Spanish, French, German, Portuguese, Arabic, Indonesian, Japanese and Simplified Chinese).
- Added a shared allowlist normalizer so imported project language tags fall back safely to English when unsupported. The selected BCP 47 language tag continues into generated page `lang` and Schema.org metadata.
- Added regression tests for supported locale selection and invalid-tag fallback.

- AI revision context now carries the selected BCP 47 language tag and server-side allowlist normalization; unrelated AI edits are instructed to preserve it. The API regression test verifies the selected Japanese locale survives an AI revision.

## International language and AI-revision validation — 2026-12-02

- GitHub Actions run `46824584466` completed successfully: **207 regression tests passed, 0 failed; Vite production build passed**.
- The isolated Pages Preview D1 job and the no-R2 Shared Hosting Preview D1-only preparation job both succeeded. Shared-hosting migrations were applied to the dedicated Worker Preview D1; R2/Worker deployment and Cloudflare Access remained skipped/gated. Production `main` and Production D1 were not changed.

## Blog CMS implementation increment — 2026-12-02

- Added `migrations/0012_website_blog_cms.sql` for tenant-scoped categories and articles.
- Added `functions/api/website-blog.js` with private Owner-Key management actions and public published-only read endpoints.
- Added active Website Studio Blog CMS editor controls for categories, article metadata, Markdown body, tags, author, cover image, SEO metadata, and draft/published/archived status.
- Added four Blog CMS regression tests. GitHub Actions run `46839102880`: **211 tests passed, 0 failed; Vite build passed**. Pages Preview D1 provisioning applied/verified 12 migrations and confirmed the isolated Preview binding.
- Remaining CMS integration: generated-site blog listing and detail-page rendering, safe Markdown rendering/sanitization, media upload workflow, public SEO metadata/canonical handling, and Preview runtime acceptance.
- No Production branch, Production D1, R2 activation, paid service, or public hosting route was changed.

## Storefront and order-management implementation increment — 2026-12-02

- Added tenant-scoped product/category/order schema in migrations 0013 and 0014, including stock-guard/reservation/restock triggers and hashed-IP checkout rate limits.
- Added Owner-Key product/category management, public active-product catalog, server-priced Cash-on-Delivery checkout, immutable order item snapshots, and guarded order status transitions in `functions/api/website-store.js`.
- Added Store Manager UI in the active Builder for product creation/edit/archive, category management, inventory and COD order management.
- COD delivery transitions to paid; cancellation restores reserved stock. Online gateway payments are not enabled and no gateway/paid tier was activated.
- GitHub Actions run `46840794401`: **216 tests passed, 0 failed; Vite build passed**. Pages Preview D1 provisioning applied/verified 14 migrations and read back the isolated Preview binding; Production binding unchanged.
- Remaining e-commerce work: customer-facing cart and checkout pages, verified-origin/CORS integration for separately hosted sites, store settings and shipping/tax rules, online payment gateway/webhooks/refunds/invoices, and full Preview runtime acceptance.

## Published Store/Blog integration increment — 2026-12-02

- Added verified published-origin registry (migration 0015), exact-origin CORS helper, and OPTIONS preflight. Only same-origin, successfully published Pages origins, or active verified shared-hosting domains can call public Store/Blog endpoints.
- Pages publishing now records the published hostname in the registry only after a successful deployment; older environments without migration 0015 fail closed for cross-origin API access.
- Published/exported HTML now hydrates Store product cards and Blog article cards from the real tenant-scoped APIs. Store pages include a cart, quantity/removal controls and Cash-on-Delivery checkout; totals are calculated server-side and inventory is reserved transactionally by D1 triggers. Blog articles open in-page using text-only Markdown source.
- Added owner Store Settings controls for store name, currency, COD availability and shipping fee.
- GitHub Actions run `46843082194`: **225 tests passed, 0 failed; Vite build passed**. Pages Preview D1 applied/verified 15 migrations and the isolated binding; Production binding unchanged.
- Remaining: browser/device acceptance of published cross-origin flows, rich/sanitized Markdown rendering, full SEO/article detail routes, Pages custom-domain origin registration, tax/shipping provider integrations, online payment gateway/webhooks/refunds/invoices, and remaining account/quota dependencies.

## Reusable component library increment — 2026-12-02

- Added save/insert/remove for reusable designed sections within a Website Studio project, with a 30-component limit and normalized/sanitized section data.
- Components are part of the website project JSON, so local/cloud persistence and JSON import/export carry the library.
- Added regression coverage for safe normalization, malformed entries, supported design properties and the 30-item cap.
- GitHub Actions run `46844388406`: **227 tests passed, 0 failed; Vite production build passed**.
- Cross-project reusable component sharing and marketplace distribution remain account/marketplace dependencies.

## Platform identity and account-wide workspace increment — 2026-12-02

- Added Supabase JWT verification for ES256/RS256 JWKS and legacy HS256, with issuer/audience/role/expiry checks.
- Added Creator Account UI, sign-up/sign-in/sign-out, email verification status, plan/credit/usage summary, account project listing and secure claim flow for existing Owner-Key projects.
- Added migration 0016: project owner user ID, profile table and user-based daily generation usage. Cloud saves link to verified accounts; account-only load and cross-device project listing are supported.
- Website Studio generation, cloud, Blog CMS and Store Manager requests include a verified account Bearer token when available.
- Authenticated generation quota is enforced per user and uses active subscription entitlements; anonymous generation retains IP-based quota. Free fallback is 10 generations/day. Credit balance is visible but no credit purchase/debit or paid activation is enabled.
- Run `46847718793`: **238 tests passed, 0 failed; Vite build passed**. Preview D1 applied 16 migrations and verified its isolated binding; Production unchanged.
- Remaining external dependency: configure Supabase Auth environment variables and email confirmation/sender in Preview. Account UI and JWT code are source/CI verified, not yet runtime verified against a real Supabase project.

## Blog detail page increment — 2026-12-02

- Public Blog cards now link to article detail views by slug; detail views include cover, category, author/date, tags, article content, SEO metadata, canonical and Open Graph metadata.
- Added safe text-only Markdown block formatting; raw HTML is inert.
- Blog category name is returned through a tenant-scoped join. Fixed the early CORS rejection path.
- Run `46848635130`: **238 tests passed, 0 failed; Vite build passed**. Preview D1 jobs succeeded; Access/R2 gated jobs skipped safely.


## Public Blog search and pagination — 2026-12-02

- Added bounded public article search across title, excerpt and tags (maximum 100 characters) using parameterized SQL.
- Added keyset/cursor pagination with a maximum of 50 results per request and a 12-article default page. The public listing now provides an accessible search field, Enter/Search action, and Load more articles control; article detail views remain unchanged.
- Cursor structure is validated before querying; malformed cursors return HTTP 400. Search and cursor values are bound parameters, and only published articles are eligible.
- Added regression coverage for search results, cursor continuation, no-match behavior and malformed cursor rejection.
- GitHub Actions run `46881625651` completed successfully: **242 tests passed, 0 failed; Vite production build passed**. Pages Preview D1 and Shared Hosting Preview D1-only jobs succeeded; Access and R2/Worker deployment remained safely skipped.
- No Production `main`, Production D1, R2 activation, paid service or public Worker route was changed.


## Storefront configurable tax increment — 2026-12-02

- Added migration 0017 for per-store tax rate (basis points), tax label, and whether shipping is taxable; each order snapshots the applied tax rate, label, and tax amount so later settings changes do not rewrite historical orders.
- Store Manager now exposes tax label, percentage rate (0–100%), and an apply-tax-to-shipping switch. The public cart shows subtotal, shipping, tax and total. Checkout recomputes tax and the final amount on the server from database prices/settings; client totals are informational only.
- Tax configuration is a manual store-owner setting, not an automatic jurisdictional tax engine or tax/legal compliance determination. Online payments, provider webhooks, refunds and invoices remain external integration work and are not activated.
- GitHub Actions run 46884304833: 243 regression tests passed, 0 failed; Vite production build passed. Pages Preview D1 provisioning reported 17 migrations and confirmed the Preview DB binding; Production binding remained unchanged. R2/Worker and Access jobs remained safely gated/skipped.


## Public Store discovery and Blog content rendering increment — 2026-12-02

- Public Storefront now renders an accessible product search field and category filter from the tenant-scoped catalog/category API; filtering is performed against the fetched active product set and uses text nodes for customer-controlled values.
- Public Blog Markdown rendering now supports bold, italic, safe HTTPS/same-origin/hash links, ordered and unordered lists, headings, blockquotes, fenced code and horizontal rules. Raw HTML remains inert; external links open with `noopener noreferrer`.
- Added a source guard test to ensure the Markdown parser's regular-expression escapes survive the outer exported-page template and the renderer continues using safe DOM text.
- GitHub Actions run 46885783110: **244 regression tests passed, 0 failed; Vite production build passed**. Pages Preview D1 and Shared Hosting Preview D1-only jobs succeeded. Access and R2/Worker jobs remained gated/skipped. Production main and Production D1 were not changed.


## Account credit-backed AI usage increment — 2026-12-02

- Authenticated users now consume one credit-ledger unit when their daily plan generation allowance is exhausted, provided a positive credit balance exists. The debit is a conditional D1 INSERT based on the live ledger balance, with a unique idempotency key to prevent duplicate application of the same ledger entry.
- Generation API responses report whether a credit was used and the remaining credit balance; the Website Studio success notice displays the debit. Daily plan usage remains the first allowance; unlimited-plan entitlements do not consume credits.
- Reserved credits are refunded through an idempotent positive ledger entry when the AI provider fails or returns unusable/incomplete output. Credit purchase, paid activation and gateway integration remain disabled pending owner/provider approval; no live payment service was activated.
- GitHub Actions run 46886922653: **246 regression tests passed, 0 failed; Vite production build passed**. Pages Preview D1 and Shared Hosting Preview D1-only jobs succeeded. Access and R2/Worker jobs remained gated/skipped; Production unchanged.


## Blog inline rich-media rendering increment — 2026-12-02

- Published Blog Markdown now supports inline image syntax `![Alt text](https://...)`.
- Renderer creates DOM image elements only after validating HTTPS, hostname, and absence of URL credentials. Images receive author-supplied alt text, lazy loading, async decoding, `no-referrer`, responsive max-width and automatic height. Invalid image URLs render as inert text; raw HTML remains inert.
- Added CMS editor guidance for the syntax and regression guards for safe URL validation, lazy loading, referrer policy and DOM-text rendering.
- GitHub Actions run `46889580605` completed successfully: regression tests and Vite production build passed; isolated Pages Preview D1 and Shared Hosting Preview D1-only jobs succeeded. Access and R2/Worker jobs remained gated/skipped.
- This is URL-based inline image rendering, not an upload/media library. Direct image upload, asset management/transformation, visual editor preview and browser/runtime acceptance remain pending. Production `main` and Production D1 were not changed.


## Blog CMS live article preview — 2026-12-02

- Added a live preview below the Markdown editor; it updates as the author types and shows article title/excerpt plus formatted content.
- Preview supports headings, paragraphs, ordered/unordered lists, blockquotes, fenced code, horizontal rules, bold/italic, safe links and HTTPS inline images. It creates React DOM elements and never interprets author content as raw HTML.
- Preview image URLs require HTTPS, a hostname and no embedded credentials; images use alt text, lazy loading, async decoding, responsive sizing and no-referrer. Unsafe links/images remain inert text.
- Added regression guards for preview availability, accessible preview region and media URL protections.
- GitHub Actions run 46891241106 succeeded: regression suite and Vite production build passed; Pages Preview D1 and Shared Hosting Preview D1-only jobs succeeded. Access/R2/Worker remain safely gated/skipped.
- This is an editor preview, not final browser/device acceptance. Direct media upload/asset management and published-renderer parity remain pending. Production main and Production D1 unchanged.


## Blog image authoring controls — 2026-12-02

- Added HTTPS image URL and alt-text fields in the Blog CMS. Authors can insert an image Markdown reference into article content or set the same URL as the article cover; cover preview is shown in the editor.
- Validation rejects non-HTTPS, invalid-host and credential-bearing URLs. This feature references externally hosted assets; it does not upload binary files or create an asset library.
- Direct uploads, persistent media management and R2-backed delivery remain pending; R2/Worker infrastructure stays gated pending explicit cost approval.
- GitHub Actions run 46892105513 succeeded: regression suite, Vite build, isolated Pages Preview D1 and Shared Hosting Preview D1-only jobs passed. Cloudflare Access and R2/Worker jobs skipped by safety gates. Production main and Production D1 unchanged.


## Follow-up development — 2026-12-02

- Enhanced the Blog CMS live editor preview to show the selected cover image, author, category, workflow status, URL slug, tags, Markdown body, and SEO title/description together as a complete article preview.
- This is an authoring/preview improvement only; public blog rendering and end-to-end CMS runtime verification remain separate requirements.
- Regression assertions were added. CI verification is pending.


## Blog editor cursor-aware image insertion — 2026-12-02

- The Blog CMS image authoring control now inserts Markdown at the current text cursor or replaces the selected range, rather than always appending to the end of the article.
- The editor restores focus and the caret after insertion. The URL validation, alt-text sanitization, HTTPS-only policy and safe preview remain unchanged.
- Added regression guards for textarea ref, selection start/end handling, accessible editor labeling and cursor-placement feedback.
- Automated workflow verification is pending. This remains external-URL authoring, not direct file upload or a persistent media library.


## Blog CMS article management usability increment — 2026-12-02

- Added client-side article search across title, excerpt, author, slug and tags, plus independent Draft/Published/Archived status filtering and matching-result counts.
- Search is case-insensitive, handles malformed/missing article data safely, and does not alter or delete CMS records.
- Added dedicated regression coverage for search fields, status combinations, empty results and malformed inputs.
- This improves CMS administration only; it does not close the outstanding persistent media-library, payment, hosting or runtime-acceptance requirements.


## Blog CMS authoring validation increment — 2026-12-02

- Added shared article-draft validation before CMS create/update requests: required title, normalized URL slug, supported publication status and HTTPS-only cover-image URLs without embedded credentials.
- Missing slugs are generated from the title; article metadata is trimmed and tags are normalized/capped.
- Added dedicated unit tests for Unicode/punctuation slug handling, required fields, invalid statuses, unsafe cover URLs and tag normalization.
- This is authoring-side validation; server-side enforcement remains authoritative and is not replaced by client checks.


## Store Manager order administration increment — 2026-12-02

- Added client-side Store Manager order search across order number, customer name/email/phone, payment/order status and shipping address fields.
- Added an independent order-status filter covering all supported lifecycle states; search and status filters combine without mutating stored orders.
- Added safe handling for malformed order arrays/records and unknown filter values, plus dedicated regression tests.
- This improves owner-side order administration only. It does not add server-side order pagination, online payment, shipping-carrier integrations, invoices/refunds, or Preview runtime acceptance.
- Development branch only; Production `main`, Production D1, R2 activation and public hosting routes remain unchanged.


## Store Manager order administration — follow-up increment (2026-12-02)

- Store Manager now searches orders by order number, customer name/email/phone, order/payment status and shipping address, and combines search with lifecycle status filtering.
- Invalid/malformed order records are excluded from the displayed result set.
- Owners can export the currently filtered order set as CSV. CSV cells are quoted and formula-leading untrusted values are neutralized to reduce spreadsheet formula injection risk.
- CSV output includes order identity/time, customer contact, order/payment status, currency and minor-unit totals, and shipping address. It is an operational export, not a tax invoice or payment receipt.
- Dedicated regression coverage verifies search/filter combinations, malformed records, CSV quoting and formula neutralization.
- This remains owner-side client functionality; server pagination, formal invoices, online payment/refunds, shipping-carrier integrations and Preview runtime acceptance remain outstanding.

## Store Manager CSV export hardening — 2026-12-02

- Fixed the filtered Store order CSV download to prepend a real UTF-8 BOM for spreadsheet compatibility; previously it emitted the escaped text sequence instead of the BOM character.
- Corrected and expanded the CSV regression test to check real CRLF record boundaries for empty and multiple-order exports.
- Verification: GitHub Actions run `46913546303` passed **260 regression tests, 0 failures**, and the Vite production build. The build emits a non-fatal JavaScript chunk-size advisory for the main bundle; consider code-splitting as a later performance task.
- The two no-R2 Preview D1 jobs succeeded. Access and R2/Worker deployment remain gated; this does not constitute shared-hosting completion or end-to-end runtime acceptance.


## Store COD payment-state accuracy — 2026-12-02

- Corrected the order lifecycle so moving a Cash-on-Delivery order to Delivered does not automatically mark its payment as collected. Delivery status and payment collection are separate facts.
- Added an owner-authenticated, compare-and-set `mark_order_paid` action. It accepts only Delivered orders and requires explicit confirmation in Store Manager before changing payment status.
- Store Manager now shows a payment-confirmation action only for delivered, unpaid orders. Online payment processing and gateway webhooks remain out of scope for this COD-only flow.
- Regression tests cover delivery without false payment settlement, rejection of early payment confirmation, and successful owner confirmation after delivery.
- GitHub Actions run `46916803610` succeeded: **266 tests passed, 0 failed; Vite production build passed**. Pages Preview D1 and no-R2 Shared Hosting Preview D1 preparation passed. Cloudflare Access and R2/Worker deployment remain gated/skipped; Production was untouched.


## Store COD payment and order detail follow-up — 2026-12-02

- Cash-on-Delivery order delivery no longer changes payment state to paid automatically. The owner must explicitly confirm collection after delivery; the API enforces delivered/unpaid state and compare-and-set updates.
- Store Manager order cards display the item snapshot (product name, SKU, quantity and line total) so the owner can review what was purchased.
- GitHub Actions run `46917109147`: **267 tests passed, 0 failed; Vite production build passed**. Isolated Pages Preview D1 and no-R2 Shared Hosting Preview D1 jobs succeeded. Access/R2/Worker jobs remain gated; Production untouched.


## Store exports reflect filtered data — 2026-12-02

- Store order CSV now includes purchased line-item snapshots: item count, product/SKU/quantity summary, and per-line totals in minor currency units.
- Product CSV export now follows the active product search/status filter, matching the already-filtered order and category export behavior. UI messaging and disabled state use the filtered result count.
- Regression coverage verifies order CSV line items and spreadsheet-formula neutralization. GitHub Actions verification for these changes is pending.



## Development control checkpoint — 2026-12-03

Owner-approved sequence: Website Studio development to 100% → separate consolidated testing/audit/bug fixing → complete and publish NEXUS ESPORTS → use tournament revenue to fund further AI CREATION UNIVERSE development. Game Studio is not the next project and must not be started now. The eight-step Website Studio sequence is the active product scope; the six-step tracker is only the nested infrastructure checklist.

- Current development branch head: `0655b6afa3ee374e4e2c8ba781e7572aa00c4cde`. Production `main`: `b5f5ad1eef6e51defbd337790f5d88a78a8acb1a`, unchanged.
- CI `47070434841`: failed after an attempted test correction because the test file had a JavaScript regular-expression syntax error; suite summary 274 pass / 1 fail (275 total). This was a test-harness parse failure, not proof of an editor runtime defect.
- Follow-up commit `0655b6afa3ee374e4e2c8ba781e7572aa00c4cde` replaces fragile regex parsing with literal source checks. CI run `47070828792` was queued/in progress when this entry was written. Result is intentionally not assumed; inspect final jobs/logs before marking the accessibility test green.
- Earlier CI `46941336576` had 276/277 passing because the test's source slice for Section Manager was empty. Keep these historical failures distinct.
- Latest Preview D1 and isolated Shared Hosting Preview D1-only jobs passed; R2/Worker and Access remain gated. No Production or billable infrastructure changes.
- PR #13 remains Draft/open/unmerged and is not the current development branch head. Preview deployment success is not full acceptance.



## CI result confirmation — 2026-12-03

- Follow-up code commit `0655b6afa3ee374e4e2c8ba781e7572aa00c4cde` was validated by GitHub Actions run `47070828792`: **277 tests passed, 0 failed, 0 skipped**; Vite production build passed; Preview D1 provisioning passed; Shared Hosting Preview D1-only preparation passed. Cloudflare Access and full R2/Worker deployment were skipped by their explicit gates.
- This closes the current automated regression/build failure for the reorder-accessibility test only. It does **not** complete the entire Website Studio Step 1 or overall Website Studio. Actual editor interactions, touch/keyboard/browser checks, all remaining scope requirements and later Preview integrations remain to be developed/accepted.
- Run `47070828792` validated code commit `0655b6a`; subsequent commits update only project-control documentation. Production `main` remains unchanged.



## Owner instruction reaffirmed — development-only execution — 2026-12-03

- The owner has explicitly reaffirmed: complete Website Studio DEVELOPMENT to 100% as quickly as reasonably possible first. Only after development scope is closed may the consolidated testing, deficiency discovery, audit and bug-fixing phase begin. Do not interleave the final QA/bug-fix phase into current development. Routine code-integrity CI/build checks required to safely continue development may still run, but are not the final acceptance phase.
- Every small or large completed development step must be entered into this diary/ledger immediately in the same work session, with exact branch/commit and evidence where available. Never leave completed steps to be backfilled later.
- Re-read of Phase B and completion-plan scope identified a remaining source-development gap: a persistent Website Studio media library/direct media upload workflow. Existing section image/icon upload stores bounded embedded data in the project, while Blog CMS currently supports external HTTPS image URLs only; direct persistent Blog/media asset management and R2 delivery are not implemented. This is a development task, not a final test task.
- Current intended next development task: design and implement a secure, tenant-scoped Website Studio media asset upload/list/delete workflow, reusing the existing Owner Key and isolated Preview safeguards, with bounded image types/sizes and private R2 storage. Keep shared-hosting/media flags disabled until the Preview R2 resource exists. Do not enable R2 or any billable Cloudflare feature without explicit owner approval.
- Confirmed code validation: run `47070828792` passed **277/277 regression tests**, Vite production build passed, Pages Preview D1 and Shared Hosting Preview D1-only preparation passed. Cloudflare Access and R2/Worker jobs were skipped/gated. This is routine code-integrity evidence only, not the deferred final Website Studio QA phase.
- Documentation-only checkpoint commit `2a2450a033004213a43e23d9e32563fc138f5027` has documentation workflow run `47071184819` completed successfully. Development branch head is therefore a documentation commit after the tested code commit; no code changes occurred in that docs commit.
- Production `main` remains `b5f5ad1eef6e51defbd337790f5d88a78a8acb1a`, unchanged. PR #13 remains open, Draft and unmerged. No Production database/deployment or billable resource was changed.
- Owner delivery sequence remains: Website Studio development 100% → final testing/audit/bug fixing → NEXUS ESPORTS completion and publication → reinvest tournament proceeds into AI CREATION UNIVERSE. Do not start Game Studio now.


## WS-MEDIA-001 diary link — 2026-12-03

The canonical per-step record is docs/WEBSITE-STUDIO-DEVELOPMENT-DIARY.md. It records the Website Media Library D1 schema, Owner-Key API, UI, tests, corrective commits, CI run 47072704672 (283/283 pass), Preview D1 result (18 migrations applied), and the remaining Preview R2 runtime gate. The feature is in progress, not fully accepted; no Production deployment or billable Cloudflare resource was changed. Owner's mandatory sequence remains Website Studio development 100% → consolidated final QA/bug fixes → NEXUS ESPORTS completion and publication → reinvest revenue into AI CREATION UNIVERSE. Do not start Game Studio now.


## WS-MEDIA-002 — Media optimization increment verified — 2026-12-03

- Browser upload now optimizes raster images to WebP/JPEG with a maximum 1400 px first pass and a 1000 px fallback; upload payload is capped at 300 KB. Animated GIFs remain animated and are capped at 300 KB. Original selection remains capped at 5 MB.
- Source commit: c085c8cfb88ceb50556f1a58fcded627e8820d41.
- GitHub Actions run 47073505521 passed: 283/283 tests, 0 failed, 0 skipped; Vite production build passed; Preview D1 provisioning and Shared Hosting Preview D1-only preparation passed.
- The canonical step-by-step entry is docs/WEBSITE-STUDIO-DEVELOPMENT-DIARY.md. This is source/CI acceptance only. R2-backed runtime upload and public media delivery remain blocked until isolated Preview R2 is provisioned; no R2/billable resource or Production environment was changed.


## Website Studio source-scope reconciliation — 2026-12-03

This update reconciles older checklist text in this document against the active source and the canonical diary (docs/WEBSITE-STUDIO-DEVELOPMENT-DIARY.md). Older statements that Blog CMS, Store Manager or advanced visual controls were still only presentation-level must not override the later verified implementation entries.

**Current source-development increments recorded today:**
- Project-scoped Website Media Library foundation: D1 migration 0018, Owner-Key API, list/upload/delete, Blog CMS library UI, and reuse for Blog cover/article, Store product image and selected section. Browser raster optimization targets <=300 KB; animated GIF remains intact <=300 KB. Source and routine CI passed (283/283 at the media increments). Runtime upload/public delivery remains blocked until isolated Preview R2 is approved and bound; do not claim live R2 storage.
- Existing website ZIP import: safe archive path helpers and tests, index HTML selection, local image embedding and local CSS/style inlining with bounded archive/file/asset sizes; scripts and frames remain stripped, and secondary HTML pages are reported as requiring manual creation. Routine CI passed 287/287 and Vite build passed. Actual browser import is reserved for the consolidated final QA phase.

**Reconciled source capabilities now present:**
- Advanced header/footer, navigation, page/section design settings and responsive editor controls.
- Blog CMS with project-scoped categories/posts, drafts/publishing, metadata, safe Markdown, image insertion, public detail/search/pagination and authoring preview.
- Storefront with project-scoped catalog/categories, cart/checkout, Cash on Delivery order creation, inventory snapshots/stock handling, order lifecycle, tax configuration, order/product/category exports and admin management.
- The storefront payment schema and checkout currently support Cash on Delivery only. A real online payment gateway with secure tenant onboarding, provider credentials, callback/webhook verification and settlement handling is still a product-development gap; do not describe online payments as implemented.
- Existing ZIP import currently imports the primary index document plus bounded local raster assets/CSS; it does not yet convert every secondary HTML file into separate editable Website Studio pages.
- Shared hosting/R2 source is present but external activation/runtime remains gated. Preview D1 has 18 migrations applied; Preview R2/Worker, Cloudflare Access and related account-level setup are not active.

**Next development focus:** continue closing the remaining Website Studio product-development requirements, starting with a secure online payment integration design for the storefront (without storing customer secrets in browser code). Preserve the R2 activation gate. Do not start the consolidated final QA/bug-fix phase until Website Studio development is closed to 100%; routine CI/build checks remain allowed to protect ongoing code changes.


## WS-PAY-001 — Tenant-isolated Razorpay credential vault foundation
**Date:** 2026-12-03  
**Status:** SOURCE COMMITTED — corrected regression run pending.

- Migration commit: 471df497b2d9684a45ac7655324f101b999ad542 — adds a project-scoped website_store_payment_accounts table with encrypted credential columns; payment remains disabled by default.
- Vault helper commit: 8270010c0046897e2be7ab1252cc88b183683314 — validates Razorpay test/live Key ID and applies AES-256-GCM encryption with a fresh 96-bit IV per secret; requires a platform PAYMENT_ENCRYPTION_KEY (base64-encoded 32-byte Cloudflare secret).
- Owner-only API commit: 372c3a8ebfb1d6e36462208cfbac3928d6023389 — supports save/read-status/remove. Raw Key Secret and Webhook Secret are never returned. Missing platform encryption secret fails closed with HTTP 503. Saving credentials explicitly leaves checkout disabled.
- Cryptography tests commit: b1200f1b5b1a9a57c1346e9d17ca3503f6897dec — validates input, randomized IV, successful decryption and wrong/missing key rejection.
- API/UI tests commit: 84604e5d3604bc9b0bf46197d8aaec950b20066a — added owner isolation, encrypted-at-rest and no-secret-response coverage. Its first run failed at test-file parsing because of an escaped newline in the test mock; corrected in commit 918563e4e6def2bd83081d7f3fa5e319f7b40582.
- Website Studio UI commit: 514335e31ad20894924a6f8fc2fec43ba6f89827 — adds the Razorpay credentials panel and shows configured/test/live state without echoing credentials.
- Latest corrected CI run: 47076305449 (commit 918563e4e6def2bd83081d7f3fa5e319f7b40582) was in progress when this entry was added. The UI commit is newer and requires its own CI result as well.
- Scope boundary: this increment only saves credentials encrypted and provides owner controls. Razorpay order creation, payment signature verification, webhook verification/reconciliation, refunds, live/test end-to-end validation, and checkout activation are NOT implemented yet. No payment account has been enabled, no Cloudflare secret has been created, no Production resources have been changed.

- Validation result: corrected code commit 918563e4e6def2bd83081d7f3fa5e319f7b40582 passed workflow 47076305449 — 293/293 tests, 0 failed, 0 skipped; Vite production build passed; isolated Preview D1 and Shared Hosting Preview D1-only jobs passed; Preview DB binding read back successfully and 19 migrations applied. Cloudflare Access/R2/Shared Hosting Preview remain gated/skipped.
- The later six documentation commits (ending at 57877ce96448bcb4fba57ad1dd36251e4f24c5bd) only record this increment; their own CI workflows were still running at the time of this verification. Do not claim those documentation workflows passed until checked.


## WS-PAY-002 — Razorpay order and signature primitives
**Date:** 2026-12-03  
**Status:** SOURCE COMMITTED — routine CI pending.

- Helper commit: 03979f465c022be43a44293878572dd7225fadc8.
- Test commit: 72679126a0d69c1ba322035f070055ea48a8000f.
- Added server-side Razorpay order creation using Basic Authentication, bounded amount/currency/receipt validation, a 15-second request timeout, and strict validation of provider order ID, amount, currency and created status.
- Added HMAC-SHA256 verification helpers for the Razorpay Checkout order/payment signature and the exact raw webhook body; signatures must be 64-character hex values and are compared without early-exit string matching.
- Tests cover correct and incorrect payment signatures, raw-body webhook tampering, server-side auth request shape, invalid amounts/IDs and malformed provider responses.
- CI run 47076778975 was queued at entry time. Payment APIs are not yet wired to these primitives; no online checkout is enabled.

- Validation completed: workflow run 47076778975 passed on commit 72679126a0d69c1ba322035f070055ea48a8000f — 297/297 tests, 0 failed, 0 skipped; Vite production build passed; isolated Preview D1 and Shared Hosting Preview D1-only jobs passed; Preview D1 binding read back successfully and 19 migrations applied. R2, Cloudflare Access and full Shared Hosting Preview remained gated/skipped.

- Validation completed: workflow run 47076778975 passed on commit 72679126a0d69c1ba322035f070055ea48a8000f — 297/297 tests, 0 failed, 0 skipped; Vite production build passed; isolated Preview D1 and Shared Hosting Preview D1-only jobs passed; Preview D1 binding read back successfully and 19 migrations applied. R2, Cloudflare Access and full Shared Hosting Preview remained gated/skipped.


## WS-PAY-003 — Tenant-scoped payment attempts and webhook event ledger
**Date:** 2026-12-03  
**Status:** DATABASE MIGRATION COMMITTED; isolated Preview D1/CI validation pending.

- Migration: `migrations/0020_website_store_payment_events.sql`.
- Commit: `a8bb32bed5c19ace79fc9c03d3cc9b36886c413b`.
- Adds project-scoped Razorpay payment attempt records with unique order binding, gateway order/payment IDs, amount/currency snapshots, explicit created/authorized/captured/failed/refunded states, idempotency key and failure metadata.
- Adds a webhook event ledger with provider event uniqueness, project/order association, payload SHA-256 digest and received/processed/ignored/failed processing states to prevent duplicate webhook application.
- Existing storefront order schema and COD behavior are intentionally preserved in this increment; this migration alone does not enable online checkout or alter Production D1.
- Routine CI and Preview D1 migration application must pass before marking the schema increment validated. No Production deployment or secret provisioning is authorized/performed.


**Validation completed:** workflow run `47077877476` passed on migration commit `a8bb32bed5c19ace79fc9c03d3cc9b36886c413b` — **297/297 tests passed, 0 failed, 0 skipped**; Vite production build passed (existing large-chunk advisory only). Isolated Preview D1 applied migration `0020_website_store_payment_events.sql` successfully and reports **20 migrations applied**; Preview DB binding read back successfully. Isolated Shared Hosting Preview D1 preparation passed. Cloudflare Access and full Shared Hosting Preview remain gated/skipped. Production D1 ID/binding were left unchanged.


## WS-PAY-004 — Server-authenticated Razorpay payment status lookup
**Date:** 2026-12-03  
**Status:** SOURCE AND FOCUSED TESTS COMMITTED; routine CI pending.

- Helper commit: `3ff5a9b465794d97b3ca2a846d5b1ce46c321b9e`.
- Test commit: `72cb6082b66fb3f069bf6baa86a74b172629030e`.
- Added a server-to-server Razorpay payment lookup using Basic Auth and a 15-second timeout. The helper validates the requested payment/order IDs and rejects provider responses whose payment ID, linked order ID, amount or currency differs from the server-side order snapshot.
- The helper returns the provider's payment status and explicit captured flag; a valid Checkout signature alone will not be treated as proof of capture.
- Focused tests cover authenticated GET shape, captured result and order/amount/currency/ID mismatch rejection. Checkout/API wiring is still pending; payment remains disabled.


**Validation completed:** workflow run `47078285791` passed on test commit `72cb6082b66fb3f069bf6baa86a74b172629030e` — **299/299 tests passed, 0 failed, 0 skipped**; Vite production build passed (existing >500 KB chunk advisory). Isolated Preview D1 and Shared Hosting Preview D1-only jobs passed. Cloudflare Access and full Shared Hosting Preview remain gated/skipped. The D1 schema validation for WS-PAY-003 is separately recorded under run `47077877476`; Production remains unchanged.


## WS-PAY-005 — Idempotent server-side Razorpay order creation endpoint
**Date:** 2026-12-03  
**Status:** IMPLEMENTED; automated CI validation in progress.

- API commit: `c6485a4957777e2b2702a0f95cc5b75ca7368c35`; idempotency hardening: `bbaec37775c5e4f85f756c00bbadc5c63954f5d9` and `6b884912f8b04559817768385921efad3c81c1db`.
- Added public-origin-verified `start_online_payment` action. It requires the exact local order ID and customer email, checks project scope, unpaid/non-cancelled order state, server-stored total/currency, encrypted owner credential and explicit account enabled flag, then creates a Razorpay order server-side.
- The local payment-attempt row binds provider order ID, amount, currency and idempotency key. Repeated requests reuse the existing attempt; the idempotency key is also bound to the exact local order, and a single payment attempt is permitted per local order by the schema's unique order constraint.
- Credentials remain decrypted only in the server request path. The API does not accept client-supplied amount, currency, key secret or webhook secret.
- Current owner credential save continues to force `enabled=0`; this endpoint therefore fails closed until the remaining verification/webhook flow is complete and activation is explicitly implemented. It does not activate or charge real payments now.
- Tests added for disabled-account fail-closed behavior, customer-email mismatch and cross-project order isolation. Test source commit: `6dd9b62a7b5aafc4d155614bf120692b27c978bd`. CI result pending at time of entry.


## WS-PAY-006 — Verify Razorpay capture before marking order paid
**Date:** 2026-12-03  
**Status:** API IMPLEMENTED; routine CI validation pending.

- API commit: `7efe65b485ba4a1bde4b1215af1660a4e89d21ca`; email-validation correction: `bde54081a4472d56326741934515d75406040e48`.
- Added `verify_online_payment` endpoint. It binds customer email, project, local order, Razorpay order ID, payment ID and signature; decrypts the stored key secret server-side; verifies the Checkout HMAC signature; then fetches payment details directly from Razorpay.
- The order is marked paid only when provider order ID, payment ID, amount, currency and captured status all match the local immutable order/payment snapshot. Non-captured payments remain unpaid; cancelled orders are rejected. Database updates use compare-and-set conditions and concurrent duplicate callbacks are handled idempotently.
- This is a server API increment only. Browser Checkout integration, signed webhook processing/reconciliation, refunds and owner payment-state UI remain pending; credentials continue to be saved disabled and no live payment is activated.


**WS-PAY-005/006 validation completed:** CI workflow `47080444073` passed on source commit `bde54081a4472d56326741934515d75406040e48`: **301/301 tests passed, 0 failed, 0 skipped**; Vite production build passed. Isolated Preview D1 and Shared Hosting Preview D1-only jobs passed. Cloudflare Access and full Shared Hosting Preview remain gated/skipped. This validates source compilation and current regression suite; it does not claim a live Razorpay transaction or webhook test.


## WS-PAY-007 — Signed Razorpay webhook reconciliation foundation
**Date:** 2026-12-03  
**Status:** ENDPOINT IMPLEMENTED; CI validation pending.

- Initial webhook route: `dfcd97d67853437c6aebac7228094baceab48001`; retry/failed-attempt hardening: `204b21b153af0ea6df84376ca9da74bb709a8115`, `89d9b1eaf16ec40902c4592697a6114c74f730f5`.
- Added `/api/website-store-payment-webhook`: bounded raw-body intake, Razorpay signature verification against the project-scoped encrypted webhook secret, provider event ID deduplication, payload SHA-256 audit digest and project/order mapping by gateway order ID.
- Handles captured payments only after amount/currency/order matching; payment failures are recorded without incorrectly marking an order paid. Failed attempts can be retried on the same Razorpay order without pinning the failed payment ID.
- Unknown/unmatched and unsupported events are ignored. Refund reconciliation is not implemented in this increment and remains pending.
- Follow-up API hardening: verification can accept a retry after a failed attempt (`80245c85632e777fedd40f19b1b5230c473f8073`); owner order listing exposes Razorpay method/status from the payment ledger (`5edb619cdc0061fa3672a531154937c545fc3a99`); cancellation is blocked while a payment is active or captured until refund handling exists (`3a401f669b7648c4c66b5d06b31119f1dc666a2c`).
- Online payment remains disabled by default; no Production deployment, secret provisioning or live payment was performed.


## WS-PAY-008 — Storefront Razorpay checkout integration
**Date:** 2026-12-03  
**Status:** SERVER + STOREFRONT SOURCE IMPLEMENTED; CI validation pending.

- Public payment availability response: `0813c216e8094d7c04076c4f6d09ab2d3f3d111c`; resumable checkout key response: `3b6ba7d5f004a69cc7f7e4781f97ad1343675481`.
- Server checkout integration: `0c20a30aae1371ec3a82fea2749d78bcd02f662b`. Online checkout is accepted only when the website's owner-enabled Razorpay account is active; client amounts are never trusted. Server-calculated order totals are sent to Razorpay, and local order/payment attempt records are linked using a checkout idempotency key. Gateway creation failure cancels the local order so stock-restock triggers run.
- Published storefront integration: `837dee1b0811017752be8f8b18d471f374dcf76a`. Cart now offers COD and (only when enabled) Razorpay, loads Razorpay Checkout, submits signed response to server verification, and allows a dismissed/failed payment to resume the existing order/payment attempt rather than creating another order.
- Payment remains fail-closed because credential save still forces the account disabled. No live checkout can start until remaining webhook/refund/admin controls and explicit activation readiness are complete.


## WS-PAY-009 — Razorpay checkout wiring and webhook regression coverage
**Date:** 2026-12-03  
**Status:** SOURCE + FOCUSED WEBHOOK TESTS COMMITTED; CI validation pending.

- Public Store API now exposes only the payment-enabled flag and publishable Razorpay Key ID when enabled: `0813c216e8094d7c04076c4f6d09ab2d3f3d111c`.
- Storefront checkout can create a Razorpay order directly from the server-priced cart, with per-checkout idempotency and rollback/restock if gateway order creation fails: `0c20a30aae1371ec3a82fea2749d78bcd02f662b`.
- Existing payment attempts return the public Key ID for safe retry: `3b6ba7d5f004a69cc7f7e4781f97ad1343675481`.
- Published storefront now offers COD or Razorpay when enabled, loads Razorpay Checkout, submits the signed callback to server verification, and retries the same local order after modal dismissal/failure: `837dee1b0811017752be8f8b18d471f374dcf76a`.
- Added webhook tests for valid signed capture, invalid signature rejection and duplicate event delivery: `b851a1818d8735f2ae5be589292d311206c44a32`; test mock syntax correction: `616d433bc696c06456ca1961fec7df288d433223`.
- Online payments remain disabled by default. Refund event reconciliation, webhook test-event UX, full owner payment management and final activation gates remain pending.


**WS-PAY-009 validation completed:** workflow `47082479877` passed on webhook test commit `cd0e486d112010567160c6db86e72c08097eaa26` — **304/304 tests passed, 0 failed, 0 skipped**; Vite production build passed. The run also passed isolated Preview D1 and Shared Hosting Preview D1-only jobs. The subsequent COD-vs-Razorpay collection guard is commit `bbee2f247e5dbcd045762ad13d039163768f0725`; its CI run is pending.


**Follow-up validation:** workflow `47082573277` passed on payment-state guard commit `bbee2f247e5dbcd045762ad13d039163768f0725` — **304/304 tests passed, 0 failed, 0 skipped**; Vite build, isolated Preview D1 and Shared Hosting Preview D1-only jobs passed. No Production deployment was performed.


## WS-PAY-005 — Signed Razorpay webhook reconciliation
**Date:** 2026-12-03  
**Status:** SOURCE, TENANT-SCOPED MIGRATION AND FOCUSED TESTS COMMITTED; CI/Preview validation pending.

- Webhook handler commit: `fa955273b4c385dc34184cb844b8b3696811a032`.
- Focused tests commit: `0e0fb4835219e400306f9759d9e35ddcafcfe18a`.
- Tenant idempotency migration commit: `f51325f9af76e4e3180e49e108a73f39089b8058`; migration index-order correction: `12ced28ede320f03a9214e3fd648aec1f89999b9`.
- Added `/api/website-store-webhook`: bounded exact-raw-body read, Razorpay signature validation using the project's encrypted webhook secret, project/order lookup from stored gateway IDs, event payload digest and idempotent event ledger, payment authorized/captured/failed reconciliation, and full-refund reconciliation. Duplicate processed events do not reapply state changes; mismatched amount/currency/order is rejected.
- Corrected webhook event uniqueness to `(provider, project_id, provider_event_id)`, because multiple Website tenants may have separate Razorpay merchant accounts. The table rebuild preserves existing event rows and recreates its index after the old table is dropped.
- Focused tests cover captured-payment reconciliation, duplicate delivery, invalid signatures and amount mismatch. Online checkout remains disabled; no merchant secret or Production deployment was configured.


**Validation completed:** workflow run `47084574873` passed on test commit `0e0fb4835219e400306f9759d9e35ddcafcfe18a` — **307/307 tests passed, 0 failed, 0 skipped**; focused Razorpay webhook tests passed; Vite production build passed (existing >500 KB main bundle advisory). Isolated Preview D1 and isolated Shared Hosting Preview D1-only migration jobs both passed, including migration `0021_website_store_webhook_tenant_idempotency.sql`. Cloudflare Access and full Shared Hosting Preview remain gated/skipped. No Production deployment or live payment activation occurred.


## WS-PAY-010 — Auditable payment retry schema (Migration 0022)
**Date:** 2026-12-03  
**Status:** MIGRATION COMMITTED; CI AND BOTH ISOLATED PREVIEW D1 APPLICATIONS PASSED.

- Branch head at verification: `9b69b2387b61916117d12f73240a61d039c79a15` (parent `a4a894bbc84c543e31664f48a3c2521501645726`).
- Migration: `migrations/0022_website_store_payment_retries.sql`; adds an attempt number to each project/order payment record, replaces the single-attempt-per-order constraint with unique per-order attempt numbering, and retains unique project-scoped gateway order, idempotency key and payment ID constraints.
- Existing payment rows are preserved during the table rebuild and assigned attempt number 1. Indexes support project/status and per-order attempt history.
- CI workflow `47085007827` completed successfully: 307/307 regression tests passed; production build passed. Both dedicated Preview D1 (`acu-website-studio-preview-db`, ID `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`) and isolated Shared Hosting Preview D1 (`acu-shared-hosting-preview-db`, ID `3508ed1e-2a55-4209-b2bb-e5d7516bb113`) applied migration 0022 successfully. Pages Preview DB binding read back successfully; 22 migrations applied.
- Cloudflare Access and full Shared Hosting Worker/R2 deployment remain skipped/gated. No Production D1, Production binding, Production deployment, live payment activation or merchant secret was changed.
- Next implementation increment: finish and verify the full customer retry path against this schema, including failed-attempt retry, unique attempt numbering, webhook/payment verification mapping, and owner-visible payment method/status/attempt history. Do not call the retry feature complete based on the schema migration alone.


**Retry implementation validation:** workflow run `47085316924` passed on test commit `cf19b3c8fc57ac23b1b99711b8fefcc708e7bdea` — **308/308 tests passed, 0 failed, 0 skipped**; failed-payment retry focused test passed; production build passed. Isolated Preview D1 and isolated Shared Hosting Preview D1 migration jobs passed. Migration 0022 was separately validated on run `47085007827`, including both Preview D1 databases and 22 migrations applied. This validates the retry API's focused mocked test and schema application; live Razorpay merchant checkout remains disabled and has not been end-to-end tested.


## WS-PAY-011 — Owner-visible payment method and auditable attempt history
**Date:** 2026-12-03  
**Status:** IMPLEMENTED; CI, BUILD AND ISOLATED PREVIEW D1 VALIDATION PASSED.

- API commit: `ac1bef9ac8bf8e71fc885eb4e675e102e675f057`; Website Studio UI commit: `49e4969c37fcb9152fbcddb8e01bd4fac455732f`; regression test commit: `4eba1b208dfa1a7efa71ae3a6c7f96fe56d3e97f`.
- Owner-authenticated Store Manager order listing now returns up to 20 payment attempts per order, ordered newest-first, with attempt number, gateway order/payment IDs, amount/currency, status, failure code/description and timestamps. It does not return idempotency keys, encrypted credentials or secrets.
- Store Manager now displays the correct payment method (Razorpay or Cash on Delivery), latest gateway status and each Razorpay attempt's auditable status/failure details instead of incorrectly labelling every order Cash on Delivery.
- Added regression coverage for attempt ordering, owner-visible status and failure detail, and exclusion of private idempotency/credential fields.
- CI workflow `47085728348` (run 834) completed successfully: **309/309 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 applied/read back **22 migrations** and Pages Preview DB binding was read back; isolated Shared Hosting Preview D1 preparation passed. Pages Production binding remained unchanged.
- Cloudflare Access and full Shared Hosting Worker/R2 deployment remain gated/skipped. No Production deployment, Production D1 change, credential provisioning or live payment activation occurred.

**WS-PAY-010 clarification:** the retry-capable schema is Migration 0022 (`9b69b2387b61916117d12f73240a61d039c79a15`); the existing server/storefront retry path uses a new gateway order and incremented attempt number for a failed payment while retaining the same local order and stock reservation. It is validated by the 309-test run above. WS-PAY-011 adds the owner-facing audit view; do not recreate the retry flow.

**Next:** WS-PAY-012 — add owner payment operations/readiness and test-mode webhook diagnostics only after inspecting current APIs/UI; keep refund state provider-webhook-controlled, keep activation disabled by default, and do not touch Production.


## WS-PAY-007 — Customer online checkout retry and owner payment history integration
**Date:** 2026-12-03  
**Status:** INTEGRATION CHANGES COMMITTED; latest CI validation pending.

- Payment retry API commit: `73d925b8657065f65de785f6b46977e3823f91e5` — exact gateway-order binding for verification; replay-safe idempotency; create a new auditable gateway attempt only after the latest attempt is failed; owner order list resolves latest attempt.
- Owner order history UI commit: `49e4969c37fcb9152fbcddb8e01bd4fac455732f` — displays Razorpay/COD method, payment/gateway state and per-attempt identifiers/status/failure details.
- Customer retry UI commits: `cb34f0619c7648347b1a7dde3e5a1f6e731fc462` and `6956338f21eb44e1bcb2e8a1875bad54a5afb73a` — each explicit retry uses a fresh idempotency key, while the pending order remains bound to its original customer email.
- Focused retry/API and storefront-source test commit: `274deff362edaeb7969a46abfa8137eee17cc389`.
- Payment setup messaging commit: `2ba64fde76a396ab12472da0c8828743b2884d04` — accurately states that activation remains disabled pending complete end-to-end lifecycle tests and explicit owner activation.
- Test/live merchant transactions, refund initiation/partial refunds and payment activation remain outstanding. No Production configuration was changed.


**WS-PAY-007 validation:** workflow run `47085965990` passed on focused test commit `274deff362edaeb7969a46abfa8137eee17cc389` — **310/310 tests passed, 0 failed, 0 skipped**; both the failed-payment retry API test and storefront fresh-idempotency/original-email test passed. Vite production build passed. Isolated Preview D1 and isolated Shared Hosting Preview D1 migration jobs passed. This remains code/CI validation only; no live Razorpay merchant checkout, refund initiation or Production activation has been performed.

## WS-PAY-012 — Owner-authorized full Razorpay refund lifecycle (implementation; CI passed)

**Implementation recorded from verified branch commits (2026-12-03):**
- Migration `0023_website_store_refund_tracking.sql` adds durable refund lifecycle tracking (`4dc041c0935c06dab386fc730bc823da4452f405`).
- Authenticated Razorpay full-refund helper added in `functions/api/_razorpay.js` (`2e1e73eed817ec8b7cf1975b24c76fb790521b56`).
- Owner-only full-refund action added to `functions/api/website-store.js` (`1ccb09b5f9318c42f019752529d7075687398188`).
- Razorpay refund success/failure webhook reconciliation added in `functions/api/website-store-webhook.js` (`fc948513b19ed51d3fbd4bafa9f1ea67d2e729bf`).
- Regression coverage added for the authenticated helper and full-refund action, including safe pending states (`cc805369abee6a65f142375882eaf0bb1df12b47`, `23714f6145250bc61416097bab2923503ecfeb89`).
- Latest branch head at time of recording: `23714f6145250bc61416097bab2923503ecfeb89`.
- CI workflow run `47086801004` was observed **in progress** on the latest test commit; test totals, build result, and Preview migration result are deliberately not marked passed until the workflow completes and is inspected.
- No live merchant refund transaction, Production deployment, Production D1 migration, or live payment activation is claimed by this entry. This is implementation and automated-test work only; real-money lifecycle verification remains gated on safe merchant test credentials and explicit owner authorization.

**Recordkeeping rule:** every completed development increment must be recorded in this diary and all five companion control documents immediately; preserve pending/blocked status until evidence is verified.


## WS-PAY-008 — Owner-initiated full refunds and webhook reconciliation
**Date:** 2026-12-03  
**Status:** SOURCE, MIGRATION, OWNER UI AND FOCUSED TESTS COMMITTED; CI/Preview validation pending.

- Migration `0023_website_store_refund_tracking.sql` commit: `4dc041c0935c06dab386fc730bc823da4452f405` — records refund ID, full-refund amount, request status, idempotency key and failure details per payment attempt.
- Razorpay refund helper commit: `2e1e73eed817ec8b7cf1975b24c76fb790521b56` — server-authenticated full-refund request; validates provider payment ID, amount, currency and refund response; network uncertainty is fail-closed to prevent automatic duplicate refunds.
- Owner-only API commit: `1ccb09b5f9318c42f019752529d7075687398188` — full refund only for a matching captured payment; idempotency and concurrency guard; does not mark an order refunded until provider reports processed. Unknown network result remains locked for merchant-dashboard reconciliation.
- Webhook commit: `fc948513b19ed51d3fbd4bafa9f1ea67d2e729bf` — handles full refund processed/failed events and reconciles the attempt/order.
- Owner Store Manager refund control commit: `fdb51925c90b35dae27df08609b9f43e66c0c26e` — explicit confirmation before issuing a real full refund.
- Focused tests: Razorpay helper `cc805369abee6a65f142375882eaf0bb1df12b47`, owner refund API `23714f6145250bc61416097bab2923503ecfeb89`, refund webhook `98aad31dbf9f9f9b82a5ca3d541baf2e992ee393`.
- Partial refunds are not supported. CI/Preview D1 validation pending; payment activation remains disabled and Production is unchanged.

**WS-PAY-012 validation update (2026-12-03):** workflow run `47086801004` completed successfully on test commit `23714f6145250bc61416097bab2923503ecfeb89`. Website Studio regression suite: **315/315 passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 `acu-website-studio-preview-db` was identity-checked, has **23 migrations applied**, and Pages Preview `DB` binding was read back successfully. Isolated Shared Hosting Preview D1 migration preparation passed. Cloudflare Access protection and full Shared Hosting Preview deployment were skipped/gated; `PREVIEW_DB_ISOLATED` remains unset/false until Preview Access protection is configured. Pages Production DB binding remained unchanged. This confirms automated regression/build and isolated Preview database preparation, not a live Razorpay merchant refund or Production activation.


**WS-PAY-008 validation:** workflow run `47086976151` passed on test commit `98aad31dbf9f9f9b82a5ca3d541baf2e992ee393` — **316/316 tests passed, 0 failed, 0 skipped**; Razorpay refund helper, owner full-refund action, pending/uncertain refund safety and refund.processed webhook tests passed. Vite production build passed. Isolated Preview D1 and isolated Shared Hosting Preview D1 jobs passed with migration `0023_website_store_refund_tracking.sql` applied. Cloudflare Access and full Shared Hosting Preview remain gated/skipped. No live refund or Production activation was executed.


## WS-PAY-009 — Refund-state visibility and duplicate-refund safety hardening
**Date:** 2026-12-03  
**Status:** CI and isolated Preview D1 validation passed (workflow 47087461389; 318/318 tests).

- Refund provider hardening commit: `beb8794cff5d755c64a704ebfed605e847d065ff` — provider 5xx and malformed successful responses are marked uncertain; the API keeps the refund request locked rather than allowing a duplicate refund.
- Owner API order-history commit: `919f597d9a539cb2f64d78b533590a69456c8bea` — returns refund ID, amount, state and failure details with payment attempt history.
- Owner UI commit: `2c20d5a782b4ddfa6dbc26db536a5cdf50c2f843` — displays refund state and hides the refund action while a request is requested/pending/processed.
- Additional tests: uncertain provider response `6eb1040228cb1aa46789d8dae7786daf7310f379`; refund.failed webhook `1a5c1eaa5076e4684c28ae9cb2a1663a17431a7b`.
- CI/Preview D1 validation pending. Full refund only; partial refunds and live merchant verification remain outstanding.

## Permanent development continuity and recordkeeping rule (confirmed 2026-12-03)

The Git repository's Development Diary, master plan, unified roadmap, Website Studio completion plan, six-step tracker, and implementation traceability are the durable project record and source of truth. Their purpose is to prevent loss of completed work, preserve the agreed development path across unexpected mobile lag/new chats, and make completed, in-progress, blocked, and remaining work recoverable without restarting or guessing.

Mandatory workflow for every development increment, small or large:
1. Before starting, inspect the current development branch HEAD, master scope, latest diary/tracker/traceability entries, relevant source/migrations/tests, and latest CI/Preview evidence. Resume from the exact verified next task; do not rely only on chat memory or stale summaries.
2. After each completed increment, immediately update the Development Diary and all five companion control documents on the active development branch. Record task ID, concise change, source/migration/test files, commit SHA(s), CI run and exact test totals, build result, Preview D1/migration/binding evidence, and Production safety status as applicable.
3. If CI, Preview, or deployment is still pending, record it as pending; if gated/skipped/blocked, state that plainly. Never invent evidence or mark a task complete before verification.
4. Re-fetch all six documents and branch HEAD after writes to verify the entries actually exist on GitHub. Do not tell the user a record is saved until this read-back succeeds.
5. On every new chat or interruption, use these GitHub records and the actual branch state to continue from the recorded next step. Do not restart completed work, change direction, or alter Production main/Production D1 unless explicitly authorized.
6. Preserve an auditable distinction between code complete, automated tests passed, Preview validated, Production deployed, and real merchant/payment activation. These are separate milestones.

This rule is permanent for the AI CREATION UNIVERSE project and applies to every subsequent Website Studio/payment increment.


**WS-PAY-009 validation:** workflow run `47087461389` passed on focused test commit `1a5c1eaa5076e4684c28ae9cb2a1663a17431a7b` — **318/318 tests passed, 0 failed, 0 skipped**; uncertain refund response, refund.processed and refund.failed webhook tests passed. Vite production build passed. Both isolated Preview D1 and isolated Shared Hosting Preview D1 migration jobs passed, including migration `0023_website_store_refund_tracking.sql`. No Production D1, deployment, live refund or payment activation was changed. Cloudflare Access and full Shared Hosting Preview remain gated/skipped.

## WS-PAY-013 — Partial refund ledger foundation (schema + regression guard)

**Status:** MIGRATION AND SCHEMA REGRESSION TEST COMMITTED; CI/Preview validation passed (319/319).

- Migration `0024_website_store_partial_refund_ledger.sql` commit: `71101140f32a2b7997a66fd03bf36379059a6c93` — creates a tenant-scoped ledger supporting multiple refund records per captured payment attempt, with order/payment-attempt foreign keys, per-project idempotency, unique provider refund IDs, bounded INR minor-unit minimum, explicit requested/pending/processed/failed states, and lookup indexes.
- Schema regression test commit: `808b5ad25f189c6695db84f1d8951e41470d941a` — checks tenant ownership, referential links, amount/status constraints, idempotency uniqueness and indexes.
- CI workflow run `47087939657` was queued at the time of this record; automated test totals, build and Preview migration result are pending and must not be treated as passed.
- This increment adds the ledger foundation only. Partial-refund API behavior, cumulative refund-limit enforcement, provider webhook reconciliation, owner UI and merchant test transactions remain not implemented/not validated. Existing full-refund behavior is preserved; Production resources remain untouched.

**WS-PAY-013 validation:** workflow run `47087939657` completed successfully on test commit `808b5ad25f189c6695db84f1d8951e41470d941a`. Website Studio regression suite: **319/319 passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 was identity-checked, **24 migrations applied**, and Pages Preview `DB` binding was read back successfully. Isolated Shared Hosting Preview D1 preparation passed. Cloudflare Access protection and full Shared Hosting Preview remained skipped/gated. Pages Production binding remained unchanged. This validates the schema and migration preparation only; partial-refund API/webhook/UI and merchant transactions remain pending.


## WS-PAY-010 — Platform-gated owner payment activation and credential lifecycle safety
**Date:** 2026-12-03  
**Status:** API/UI/FOCUSED TESTS COMMITTED; CI/Preview validation pending.

- API commit: `b1738ddd31c95f7ef7c33ddbcdbdc3e47eb29cc5` — owner-only enable/disable actions; activation readiness checks require the encryption vault, decryptable key/webhook secrets, `PAYMENT_ACTIVATION_ALLOWED=true`, and separate `PAYMENT_TEST_ENABLED=true` or `PAYMENT_LIVE_ENABLED=true` platform gates. No platform gates or merchant secrets were provisioned.
- Credential-save readiness response: `4400fd0e2c5a3cf0efaf2103f3c2f5538fe3df66`.
- Owner UI commit: `f95caec8e2878eb4f655af0494ad3f514fd6fce9` — readiness reason, gated enable button and disable-new-checkouts control.
- Credential lifecycle safety: API `51ee9b92e7c05d46bd2bcacd90e4d31dc5b5bdda`, UI `fbb44745679e58f1f51fb3b59d97c5132b7ce524` — credentials cannot be removed/replaced while pending, captured or refund-in-progress obligations exist; active checkouts must be disabled before credential removal.
- Focused tests commit: `7380feffb4ab5bf85482fed067e5ebf02316a77d`.
- Refresh fallback consistency commit: `0892e64b01cb35d0c54e4281abae5dea0f4cef56`.
- No payments are enabled by this code alone. Production configuration remains untouched; CI/Preview validation pending.


**WS-PAY-010 validation:** workflow run `47088462670` passed on focused test commit `7380feffb4ab5bf85482fed067e5ebf02316a77d` — **324/324 tests passed, 0 failed, 0 skipped**; gated activation, explicit test-mode platform gate, disable control and unsettled-payment credential protection tests passed. Vite production build passed. Isolated Preview D1 and isolated Shared Hosting Preview D1 migration jobs passed (schema already at 23 migrations). No platform activation gates, payment secrets, live merchant credentials or Production settings were provisioned/changed; online checkout remains disabled by default.

## WS-PAY-014 — Owner partial-refund initiation API (CI passed)

**Status:** API, concurrency migration and focused tests committed; CI validation passed (328/328).

- API commit `af0e0b4921bf1332695d3d4f472b21c061d8448d` adds owner-authenticated partial-refund requests with validated minor-unit amount, per-project idempotency, captured-payment/order matching, cumulative remaining-balance checks, encrypted server-side credentials, and fail-closed handling of uncertain provider responses.
- Migration `0025_website_store_refund_active_guard.sql` commit `43cad93d8d93f0cdfec21dc6ec4021bcf8cdd7e1` adds a unique partial index allowing at most one requested/pending refund per payment attempt while allowing subsequent refunds after processed/failed outcomes.
- Schema guard test commit `9147d89218d7f7d1014ead8189956f732440835a`; API regression tests commit `bff1a311761ca05545711893bf78a69efda24648`, corrected assertion/mock commit `6ee0936393ac911dc2f56424947f1b5fc3eb036e`.
- Latest CI workflow run `47088540372` was queued at record time. Test totals, build and Preview migration evidence remain pending.
- This increment does not yet add partial-refund webhook reconciliation or Store Manager UI; those remain the next dependent steps. No live refund, Production deployment, or Production D1 change is claimed.


**Latest code validation:** workflow run `47088520513` passed on code commit `0892e64b01cb35d0c54e4281abae5dea0f4cef56` — **328/328 tests passed, 0 failed, 0 skipped**; Vite production build passed. Isolated Preview D1 and isolated Shared Hosting Preview D1 jobs passed. This run includes the activation-readiness UI fallback and all preceding payment activation/credential lifecycle changes. Documentation-only workflow for the latest diary commit is separately in progress; Production remains unchanged.

**WS-PAY-014 validation:** workflow run `47088961928` passed on corrected test commit `a54278feb2856184e9753065ffea41caa25deafb`: **328/328 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 was identity-checked with **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Cloudflare Access protection/full Shared Hosting Preview remained skipped/gated. Pages Production binding remained unchanged. The earlier run `47088540372` had 327/328 due to a test mock not mirroring the refund-ledger update; corrected mock/assertion now passes. This is API initiation and automated validation only; webhook reconciliation and owner UI remain pending, and no live refund was made.

## WS-PAY-015 — Partial-refund webhook reconciliation (implementation and CI validated)

**Status:** WEBHOOK RECONCILIATION AND FOCUSED REGRESSION TEST COMMITTED; automated CI/build/Preview D1 validation passed.

- Webhook implementation commit `59ee17adbcbd81515e5b73c84b5d2faf5875f8ec` looks up the matching tenant-scoped refund ledger row by provider refund ID or the refund-record note, validates payment/refund identity, amount and currency, reconciles processed/failed states, and marks an order fully refunded only after cumulative processed refunds reach the captured amount.
- Follow-up binding correction commit `77a452343f042b9070d122e07027789fc60c38a3` scopes cumulative refund aggregation to the correct payment attempt.
- Regression test commit `ff2c07b459bdd5e6b2af129a4c1e3f6116c8f734` covers a processed partial refund without prematurely marking the whole order refunded; test mock cleanup commit `940524a574ce030a62c09c5d04e7081fc161820f` removes duplicate query handling.
- Earlier CI run `47089337990` failed 326/328 because legacy webhook test mocks did not account for the new refund-ledger lookup; the test mocks were updated. Workflow run `47089572481` passed: **329/329 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 reported **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Pages Production binding remained unchanged. Cloudflare Access/full Shared Hosting Preview remained gated/skipped.
- This validates code and automated Preview preparation only; live merchant refunds remain outstanding. Owner UI for issuing/viewing partial refunds was subsequently implemented and validated in WS-PAY-016/019. No Production deployment or live payment activation occurred.

## WS-PAY-016 — Owner partial-refund history and Store Manager controls (CI passed)

**Status:** OWNER API HISTORY AND UI CONTROLS COMMITTED; focused list-history regression test and CI/build/Preview D1 validation passed (329/329).

- Owner order-list API commit `16dd2ef3f8d6c0631db670c0ebdf0b5921e21433` returns tenant-scoped partial/full refund ledger history without exposing secrets or idempotency keys.
- Store Manager UI commit `2e0f2549ead925ca5a6d6d0c9ecdc876fe276926` adds a partial refund amount field and explicit confirmation, refreshes order history after submission, displays each refund record/status/provider ID, and suppresses the legacy full-refund button once partial-ledger history exists to avoid over-refunding.
- Owner order-history regression test commit `8e1d210675ddc4d6592ffb4ce86a4ff61484cc57` verifies refund amount and provider ID are returned to the owner.
- Prior CI run `47090017699` passed on UI commit `2e0f2549`: **329/329 tests passed, 0 failed, 0 skipped**, Vite build passed, Preview D1 had 25 migrations, Pages Preview binding read back, Production binding unchanged. The additional owner-history test was committed afterward; its CI run is pending.
- The UI depends on the partial-refund API/webhook work in WS-PAY-014/015. No live refund, Production deployment, or payment activation is claimed.

**WS-PAY-016 validation:** workflow run `47090298213` completed successfully on the six-document recording commit `16bd38def25318dd6e98760e67a86f5360464388`, including owner partial-refund history test `8e1d210675ddc4d6592ffb4ce86a4ff61484cc57`. Website Studio suite: **329/329 passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Preview D1 had **25 migrations applied** and Pages Preview `DB` binding read back; isolated Shared Hosting Preview D1 preparation passed. Production binding unchanged; Cloudflare Access/full Shared Hosting Preview remain gated/skipped.

## WS-PAY-017 — Block legacy full refunds after partial refund activity (CI passed)

- API hardening commit `94ee18d3a8d2dca5b4c76d5d20943d88fb7453dc` checks the partial-refund ledger before allowing the legacy full-refund endpoint, preventing a second full-value refund after any requested, pending or processed partial refund.
- Regression test commit `fcace47340ad9b59ae1dc2a39a988570287552eb` verifies that the legacy endpoint rejects the over-refund and never calls Razorpay when partial-refund balance is already reserved.
- Workflow run `47090393563` passed with 329/329 tests and Preview D1 validation; no live refund or Production change.

**WS-PAY-017 validation:** workflow run `47090393563` passed on API hardening commit `94ee18d3a8d2dca5b4c76d5d20943d88fb7453dc`: **329/329 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 identity check succeeded with **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Production binding unchanged; Access/full Shared Hosting Preview remain gated/skipped. The legacy full-refund endpoint now fails closed if the partial-refund ledger already reserves any amount.

## WS-PAY-018 — Partial-refund failure and cumulative completion regression coverage (CI passed)

- Added webhook tests for refund.failed state handling and cumulative processed refunds reaching the full captured amount in commit `2711db50da6ccd86d9afea4e773fdeec40c6e9ae`.
- The first CI run `47090787032` failed because the new cumulative-completion test fixture had a missing closing brace (324 passed, one test file failed to parse); corrected fixture commit `ac4731623f17d97ea115ff010c085a069fd9f649` fixes the syntax; the final corrected test run is recorded below.

**WS-PAY-018 test correction:** the corrected fixture then exposed a second test-data issue: a fabricated Razorpay refund ID contained an underscore not allowed by the provider-ID validator (331 passed, 1 failed in run `47090988395`). Fixture commit `9c95e1892c5dd4ea42c0dedb317f578c01e3085d` now uses a valid provider-shaped ID; final workflow run `47091188091` passed 332/332. Application code was not changed by this fixture correction.

**WS-PAY-018 validation:** workflow run `47091188091` passed on corrected fixture commit `9c95e1892c5dd4ea42c0dedb317f578c01e3085d`: **332/332 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 was identity-checked with **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Production binding unchanged; Access/full Shared Hosting Preview remain gated/skipped. Partial-refund processed, failed, and cumulative-full-completion webhook regression tests now pass.

## WS-PAY-019 — Owner refund balance summary and remaining amount guidance (CI passed)

- Owner order-list API commit `3467ac7a48ac60a30d940256e47f7a19fdcaadf9` derives processed, reserved (requested/pending/processed), and remaining refundable minor-unit totals from the refund ledger, with backward-compatible fallback to legacy full-refund fields.
- Store Manager UI commit `f2140bdf68ecf9979dfafdf06b0c207b158b6e86` displays refunded/reserved/remaining balances and constrains the partial-refund input maximum to the remaining amount.
- Regression test commit `b492945c3b6d6a2324062a984accd9d59a3c4d15` checks the 5,000 processed / 5,000 reserved / 15,500 remaining example against a 20,500 captured payment.
- Workflow run `47091554033` passed with 332/332 tests, production build, and 25-migration isolated Preview D1 validation. No live refund or Production change.

**WS-PAY-019 validation:** workflow run `47091554033` passed on regression-test commit `b492945c3b6d6a2324062a984accd9d59a3c4d15`: **332/332 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 reported **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Pages Production binding unchanged; Access/full Shared Hosting Preview remain gated/skipped.

## WS-PAY-020 — Owner payment diagnostics panel (CI pending)

- The existing owner-authenticated `get_payment_diagnostics` API reports safe configuration readiness, vault/webhook configuration flags, payment attempt counts and recent webhook event metadata; it does not return encrypted credentials.
- Store Manager UI commit `69ca0f6486c2ddf961b42aadcf9b1df9bf922334` loads the diagnostics with the Store workspace and adds a refreshable panel for vault readiness, webhook endpoint, attempt counts and recent event statuses/timestamps.
- Regression test commit `57963a6b6d761ea32998b19f0d142e3e2274e7c8` verifies diagnostic status is returned without exposing encrypted key or webhook secret values.
- CI workflow run `47092493210` was queued at record time; test totals, build and Preview migration evidence are pending. This is diagnostics visibility only; it does not perform a merchant transaction or activate payments.

**WS-PAY-020 validation:** workflow run `47092493210` passed on diagnostics regression-test commit `57963a6b6d761ea32998b19f0d142e3e2274e7c8`: **334/334 tests passed, 0 failed, 0 skipped**; Vite production build passed. Dedicated Website Studio Preview D1 identity check succeeded with **25 migrations applied**, Pages Preview `DB` binding read back successfully, and isolated Shared Hosting Preview D1 preparation passed. Pages Production binding unchanged; Cloudflare Access/full Shared Hosting Preview remain gated/skipped. Diagnostics panel is validated as code/UI and automated regression coverage only; no merchant transaction or payment activation occurred.

## WS-PAY-019 — Payment webhook concurrency hardening

**Status:** IMPLEMENTED AND AUTOMATED CI/BUILD VALIDATED.

- A captured Razorpay webhook cannot mark an order paid if the corresponding payment-attempt compare-and-set loses a race.
- The order-paid SQL transition requires a matching captured attempt scoped to the same project/order and excludes cancelled orders.
- Webhook event status is finalized only after reconciliation checks; concurrent conflicts return HTTP 409 for provider retry.
- Regression test covers the zero-change compare-and-set race. PR #14 run `47092308622`: **333/333 tests passed, 0 failed, 0 skipped**; Vite production build passed. Preview smoke was skipped on the PR workflow.
- Real Preview/merchant runtime verification and separate Production approval remain release gates. No Production deployment or live Razorpay processing is claimed.

## WS-PAY-021 — Owner financial transaction ledger

**Status:** IMPLEMENTED AND AUTOMATED CI/BUILD VALIDATED.

- Added owner-authenticated, project-isolated read-only ledger for payment attempts and refunds, linked to Store orders and gateway references.
- Added integer minor-unit totals for captured gross, processed/pending refunds, net captured and pending payments; surfaced in Store Manager with refreshable transaction table.
- Regression test covers refund arithmetic and cross-project data isolation.
- PR #15 run `47094473037`: **335/335 tests passed, 0 failed, 0 skipped**; Vite production build passed. Preview smoke skipped.
- Remaining: actual Preview runtime/merchant transaction verification and external Razorpay settlement-report reconciliation. Production `main`/D1 unchanged.

**Post-CI refinement note:** after run `47094473037` (335/335 pass), ledger summary was refined to include the store currency and the failed-count metric now counts only failed transactions; Store Manager totals now use currency-aware formatting. These small follow-up code changes are present in PR #15 but have **not yet received a fresh CI rerun**, so final-head validation remains pending.


## 2026-12-03 — WS-PAY-021 final-head validation gate

- Regression coverage added for ledger currency and failed transaction count on commit dc5957a7d632e98bcc915a401dbb98fe501c3a91.
- Development diary entry committed in 3871f25e0a11b42b0dd3255e89085c8d567dd486.
- Current status remains IMPLEMENTED; final-head CI/build is PENDING. The workflow-run lookup has not surfaced a run for the new commits, so no pass is claimed. Do not merge to Production or apply Production D1 changes.


## 2026-12-03 — WS-PAY-021 CI trigger correction

- Found that `website-studio-validation.yml` did not include `website-store-financial-ledger` in its push branch filters, so feature-branch commits were not guaranteed to start push validation. The build workflow also excludes this feature branch from its push filters.
- Added `website-store-financial-ledger` to the validation workflow push branches in commit `31b8f1629a26692fbaacc32949a6252a073f3db1`; this workflow runs `npm test` and `npm run build`.
- Validation of the workflow change and WS-PAY-021 final head is pending until a run for the exact new commit completes successfully. Existing 335/335 result is historical and does not validate later refinements.
- PR #15 remains open; no Production merge or D1 mutation.


## 2026-12-03 — WS-PAY-021 final-head CI result and integration gate

- Exact feature head `af0a46bc4363af7923d54ba46fbaed1f1b7a93c7` passed GitHub Actions run `47097010972`: dependency installation, `npm test`, and `npm run build` succeeded.
- Preview smoke was skipped by workflow condition (`workflow_dispatch` only); Preview runtime is still pending.
- PR #15 is not merge-ready: GitHub reports `dirty`; feature branch is 25 commits ahead / 8 behind target `website-studio-completion`. Reconcile target commits and resolve conflicts without force-pushing; then rerun CI and Preview smoke. No merge or Production changes.



### WS-PAY-021 — Latest validation and integration gate (2026-12-03)

- Exact feature head `1d802b6b1361360af9dce2909758a1d9c54fe20e`: workflow run `47097415837` passed; regression test and production asset build jobs succeeded.
- Preview smoke was skipped (workflow condition is `workflow_dispatch` only), so Preview runtime acceptance is still outstanding.
- PR #15 remains open and not mergeable. Compare against `website-studio-completion`: feature branch is 28 commits ahead and 8 behind; histories diverge. Safe reconciliation and fresh CI are required before integration.
- No Production merge, Production D1 mutation, live payment, or credential activation.


**WS-PAY-019 final validation:** workflow run `47092805665` passed **334/334 regression tests** and the Vite production build. Dedicated Preview D1 identity check passed with 25 migrations and Pages Preview `DB` binding read-back; isolated Shared Hosting Preview D1-only preparation passed. Cloudflare Access/full Shared Hosting Preview remained skipped, and `PREVIEW_DB_ISOLATED` remains unset. Production binding unchanged; end-to-end merchant runtime is still outstanding.


### WS-PAY-021 — Integration reconciliation evidence (2026-12-03)

- Safely reconciled the eight documentation-only base commits using merge commit `071993c9a0192c515ad0de667178803b5af9b603`, preserving both branch histories and all six project-record updates.
- PR #15 compare is now **32 ahead / 0 behind** and GitHub reports `mergeable=true` (still open; not merged).
- Exact merge-commit CI run `47099019853` passed: regression tests and Vite production build succeeded. Preview smoke step was skipped; Preview runtime is not yet accepted.
- Production `main`/D1 unchanged; payment activation and live transactions remain disabled/unperformed.



### WS-PAY-021 — Preview smoke routing and access dependency (2026-12-03)

- Smoke URL now follows the selected branch's Cloudflare Pages Preview hostname via `PREVIEW_BASE_URL`; configured-but-rejected Access tokens now fail rather than silently pass. The smoke step runs on feature pushes and manual dispatch.
- CI run `47099627781` passed: **335/335 tests, 0 failures, 0 skipped**; Vite build passed.
- Preview smoke reached Cloudflare Access sign-in, but `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are not configured in GitHub Actions. The script safely skipped app-shell/bundle/API runtime checks. Green job status must not be treated as Preview runtime acceptance.
- Required next dependency: add those two service-token values as GitHub Actions repository secrets, then rerun. PR #15 remains draft/open, 39 ahead / 0 behind, mergeable; Production remains unchanged.



**Latest docs-head CI:** run `47099908594` on `55b6df8b00e96153ddaa21ebc3dab34046b8ead0` passed **335/335 tests** and Vite build. Preview runtime still blocked at Cloudflare Access because service-token secrets are not configured. PR #15 is draft/open, mergeable, 42 ahead / 0 behind; no Production changes.



**Latest CI and workflow gate:** workflow change `0a25ba72edfdb052fa06ab4675e7220aaad031bc` skips app validation for docs-only changes. Exact-head run `47100274161` passed **335/335 tests** and Vite build. Preview smoke still safely skips at Cloudflare Access because `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are not configured; no runtime acceptance. PR #15 remains draft/open, mergeable, 46 ahead / 0 behind; Production unchanged.



### WS-PAY-022 — Complete-history financial ledger accuracy (2026-12-03)

- Corrected summary calculations to aggregate every project-scoped payment attempt and refund in SQL rather than deriving financial totals from the latest 150 displayed rows. The display remains capped; summary transaction count and amounts are all-time. Legacy full refunds are counted in captured gross and refund totals.
- Regression test covers 120 attempts + 120 refunds and verifies full-history totals beyond the display window.
- CI run `47101313952` passed on exact test head `939acd7f0ec6fcc9511a98259b1df4a152909c31`: **336/336 tests**, 0 failures, 0 skipped; Vite build passed.
- Preview runtime remains blocked at Cloudflare Access because repository service-token secrets are absent. PR #15 remains draft/open and mergeable; Production unchanged.



### WS-PAY-023 — Atomic Razorpay webhook processing claims (2026-12-03)

- Added a five-minute atomic processing lease for webhook event IDs. Only one concurrent delivery can claim an event; active duplicates receive 409 for retry. Expired claims can be recovered after worker interruption. Completion/failure clears the lease.
- Migration: `0026_website_store_webhook_processing_lease.sql`. Added regression tests for active duplicate rejection and expired-lease recovery.
- Exact-head CI run `47102193913` passed on `f5f4b1baedacf9bbedfd21f3fe2eaeec53fa9282`: **338/338 tests**, no failures/skips; production build passed.
- Preview runtime is still unverified because Cloudflare Access service-token secrets are absent. PR #15 remains Draft/open; Production unchanged; no live payments.


### WS-PAY-024 — Stale-worker fencing for webhook lease takeover (OPEN / BLOCKING)

- Audit finding: the event completion update is claim-token-fenced, but payment/refund mutation statements are not consistently conditioned on the current `processing_started_at` token. If a worker stalls beyond the five-minute lease and a retry takes over, the stale worker may still attempt financial state mutations.
- Required fix: fence every payment/refund UPDATE (including each statement in D1 batches) with the active event claim token; verify affected-row counts before acknowledging success; ensure a stale claimant cannot mutate payment, order, or refund state after takeover.
- Required regression: orchestrate a lease takeover while the original handler is paused, then prove the stale handler cannot alter payment/order/refund rows or mark the event complete.
- Status: **OPEN — do not claim webhook production safety or enable live payments until fixed, CI-validated, and Preview-tested.**
- Evidence: reviewed PR #15 head `0ae6b542186ceadda9f3ed014c89d5755ad0bf9f`; latest tested code commit `f5f4b1baedacf9bbedfd21f3fe2eaeec53fa9282` has CI run `47102193913` (338/338 + build). The current documentation-only head has no workflow run. Preview runtime remains gated by missing Cloudflare Access service-token secrets.


### WS-PAY-024 — Implementation design checkpoint (2026-12-03)

- Completed a source-level write-path inventory. Every payment/order/refund mutation must be fenced; the existing event-row terminal update alone is insufficient.
- Implementation design: add a dedicated random `processing_claim_token` separate from `processing_started_at` (the latter remains the five-minute lease clock). Include an atomic D1 `EXISTS` check against the exact event/project/token on every financial UPDATE and on terminal event transitions. Fence every statement in D1 batches and validate affected-row counts before returning success.
- Regression plan: deterministic worker-A/worker-B lease takeover test; after B replaces A's token, A must be unable to mutate payment, order, partial-refund, or legacy full-refund state, and must not clear B's claim. Preserve active duplicate rejection and stale lease recovery tests.
- Status: **IN PROGRESS — design verified, code/migration/tests pending**. Do not enable live Razorpay, merge PR #15, or claim production readiness.


### WS-PAY-024 — Stale webhook worker fencing

- Implementation checkpoint: migration 0027_website_store_webhook_claim_token.sql adds a dedicated claim token separate from the lease timestamp. Every payment/order/refund UPDATE after claim is fenced by an atomic exact-event/project/token EXISTS predicate. Terminal event writes are token-conditional and checked for one affected row; stale claim returns retryable 409.
- Added deterministic worker-A/worker-B takeover regression and D1 mock ownership enforcement.
- Exact test-head workflow 47106274546 was still in progress at this checkpoint; validation remains pending until its exact-head test and build results are confirmed. Preview runtime remains blocked by missing Cloudflare Access service-token secrets.
- Release gate remains closed: do not merge PR #15, apply the migration to Production, or activate live payments until exact-head CI passes and isolated Preview runtime is accepted.


**WS-PAY-024 CI update:** exact implementation/test head 8fb255466190b9b99131007df4acb3f6abe65984 passed workflow 47106274546: 339/339 tests, 0 failures/skips; Vite production build passed. The stale-worker takeover regression passed. Preview runtime remains pending: Cloudflare Access service-token secrets are absent, so app shell, bundle and API runtime checks were skipped. Do not merge or activate payments until Preview runtime acceptance and migration verification.


**WS-PAY-024 expanded validation:** exact implementation/test head ecbbc45a212ecd0e27cec839e0cb711c2253b2a8 passed workflow 47106863646 with **342/342 tests, 0 failures, 0 skipped**, plus Vite production build. Race coverage now includes stale payment authorization/failure, captured payment/order, partial refund success/failure, and legacy full refund success/failure. Preview smoke is not accepted: Cloudflare Access service-token secrets are missing, so app/bundle/API checks skipped. Migration 0027 still requires isolated Preview application/verification. Release gate remains closed.


### WS-PAY-025 — Verify financial side-effect row counts before webhook acknowledgement (IMPLEMENTED; PREVIEW GATE OPEN)

- Audit finding in `functions/api/website-store-webhook.js`: claim-scoped batch wrapper checks only the final event-row update. It does not validate each preceding payment/order/refund UPDATE result. Several branches can mark the webhook event processed even when a conditional financial mutation affected zero rows. The standalone partial-refund processed UPDATE also lacks an affected-row check before totals are recomputed.
- Required fix: define branch-specific expected row counts and intentional idempotent outcomes; verify every financial mutation result (including each D1 batch item) before marking the event processed; avoid acknowledging partial/failed state application. Keep stale claim-token fencing from WS-PAY-024.
- Required regression coverage: forced zero-row writes and mixed batch results for payment authorized/failed, partial refund processed/failed, and legacy full refund processed/failed; verify event remains retryable/failed and no inconsistent order/payment state is committed.
- Status: **IMPLEMENTATION + EXACT-HEAD CI VALIDATED (347/347); PREVIEW RUNTIME PENDING**. Do not merge PR #15, deploy Production, apply migration 0027 to Production, or activate live Razorpay until isolated Preview runtime and migration verification gates are cleared.


### WS-PAY-025 — implementation and exact-head CI update (2026-12-03)

- Implemented row-count validation for all webhook financial batch updates and the standalone partial-refund update. Event completion is separated from financial batches and only follows confirmed financial writes; retry handling reconciles partial legacy full-refund updates before acknowledging duplicates.
- Added zero-row, partial-batch and retry regression cases. Exact source/test commit `163ba9784f3a15dac1a81fc6913f954a987559e8` passed workflow `47165700902`: **347/347 tests passed, 0 failed, 0 skipped**, Vite production build passed.
- Preview smoke reached Cloudflare Access sign-in and skipped app/bundle/API runtime checks because Access service-token secrets are missing. Migration 0027 isolated Preview application/verification remains outstanding. Keep release gate closed; no Production merge/deployment or live Razorpay activity.


### WS-PAY-025 — Preview D1 migration verified (2026-12-03)

- Commit `6df57df9939bae300eb0ab9ad4b32420eabeb46a` adds the payment branch to the isolated Preview D1 provisioning trigger.
- Workflow `47166653268` succeeded: Preview D1 `acu-website-studio-preview-db` (`d353b7b8-01b4-4cd4-a779-7a5eefdc2729`) applied and verified migrations `0026` and `0027`; 27 migrations total. Pages Preview `DB` binding read back successfully; Production D1 `7748e174-b1ff-4d00-ae99-33155bd2dafb` remained unchanged.
- Exact source/test validation remains `47165700902`: **347/347 tests passed, 0 failed, 0 skipped**, Vite build passed. Preview Access/runtime checks remain pending; do not merge or activate Production payment flow until those gates pass.


### WS-PAY-025 — live Preview schema verification added (2026-12-03)

- Provisioning script commit `c1c96b992a04004f3ec4d26ca74ccdb7eae3b1a4` now checks the live Preview D1 table shape: nullable `TEXT processing_claim_token` and existing `processing_started_at`.
- Preview D1 workflow `47167158523` passed with 27 migrations verified, schema check passed, Pages Preview binding read back, Production DB unchanged. Same-head CI `47167158216` passed **347/347 tests, 0 failed, 0 skipped**, Vite build passed.
- Preview Access app-shell/bundle/API runtime checks remain blocked by missing Access service-token secrets. Do not merge/deploy Production until this release gate is closed.


### WS-SEC-026 — Non-destructive Cloudflare Preview Access policy hardening (CI pending)

- Audit found the Access provisioning script could overwrite all existing allow policies. Updated it to manage only the dedicated Website Studio owner policy and fail closed on unrelated Allow policies, Bypass policies, or duplicate dedicated policies.
- Added five regression cases covering safe create/update planning and fail-closed policy conflicts.
- Code commit: 97b5366081e5ff6286259a257edca80cb4489f02; test commit / current PR head: 218e515365dbd83ed9a60dc9b2a9e8e73483044c.
- Exact-head workflow 47221259914 was queued/in progress at record time; CI/build result pending.
- Preview runtime remains gated on owner configuration of CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, and PREVIEW_ACCESS_EMAIL, followed by verified Cloudflare Access policy provisioning and app-shell/bundle/API smoke. Keep PREVIEW_DB_ISOLATED false until the Access and isolated D1 checks pass.
- Production main and Production D1 unchanged.


**WS-SEC-026 validation update:** exact source/test head 218e515365dbd83ed9a60dc9b2a9e8e73483044c passed workflow 47221259914: **352/352 tests passed, 0 failed, 0 skipped**, and Vite production build passed. PR validation skipped Preview smoke by design; runtime remains an open release gate. Documentation-only commits follow the validated source/test head. Production unchanged.


**WS-SEC-026 orchestration and final validation:** Added dedicated manual-only Preview Access workflow (commit 249c07ea33555a4adb2b168feec1b0b304cb7d9f) and configured Build Check to ignore docs-only pushes (commit d81028b39c1336701c869f7ba526fe6a6be0484d). Latest code/workflow head d81028b passed run 47221542977: **352/352 tests, 0 failed/skipped; Vite build passed**. Preview D1 run 47221542964 confirmed 27 migrations, claim-token schema, Preview binding and Production separation. Runtime remains unverified: smoke skipped because CF_ACCESS_CLIENT_ID/CF_ACCESS_CLIENT_SECRET are not configured. PR #15 remains Draft/open; no Production changes.


## 2026-12-04 — Security follow-up: strict Preview Access policy verification

The WS-SEC-026 implementation now verifies the complete read-back policy shape, not merely the presence of the owner email: exactly one include selector, exact owner email, and no exclude/require selectors. Three regression tests were added (eight focused policy tests total). Commits: `bd20a273`, `76117fd4`, `8184de59`. CI has not yet reported a run for the latest commit; this change is pending exact-head automated validation. Preview runtime remains gated by owner-configured service-token secrets. Production remains unchanged.


**Validation update (2026-12-04):** Strict Preview Access read-back verifier and three regressions passed exact-head workflow `47222575018` on commit `8184de59`: 355/355 tests, zero failures/skips, Vite production build passed. Preview D1 provisioning succeeded separately; Access/runtime smoke remains pending owner secrets.


## 2026-12-04 — Security follow-up: Cloudflare list pagination

The Preview Access provisioner now retrieves every page of Cloudflare Access app/policy and D1 database list responses, including the policy read-back, and fails closed on invalid or incomplete pagination. This prevents later-page Bypass or unrelated Allow policies from being silently omitted. Added page-two Bypass regression; focused policy suite is now 11 tests. Commits: `a8ac3777`, `2e857f94`, `571ad881`. Exact-head CI/build validation is pending; previous 355/355 result predates this change. Production remains unchanged.


**Pagination validation correction (2026-12-04):** Initial run `47223210727` exposed one failing regression for an empty final page. Fixed in `3afb1476`; follow-up exact-head validation pending. Do not count the initial run as passed.


**Validation update (2026-12-04):** Pagination fail-closed correction `3afb1476` passed workflow `47223346149`: 358/358 tests, zero failures/skips, Vite build passed. Separate Preview D1/Build Check run `47223346088` was still in progress; Access/runtime still pending owner secrets.


**Security follow-up:** Cloudflare list pagination now also requires explicit `result_info.total_pages`; missing metadata fails closed. Added regression. Commits `bfdf61ee`, `87ee2501`. Exact-head CI pending; prior 358/358 result is earlier baseline only.


**2026-12-04 exact-head result — strict Cloudflare pagination metadata:** workflow `47223550620` on code/test head `87ee2501091b5c0d06ab5a9777fb523216538793` passed **358/358 tests, 0 failed, 0 skipped**, and Vite production build passed. Preview D1 workflow `47223550440` succeeded with 27 migrations, verified webhook schema and Preview `DB` binding; Production DB remained distinct/unchanged. The Preview smoke step reached Cloudflare Access sign-in, but service-token secrets were empty, so app shell, JS bundle and API runtime were **not tested**. PR #15 remains Draft/unmerged; Production unchanged.


**Security audit follow-up — inconsistent pagination metadata (2026-12-04):** Cloudflare list responses could report a different `total_pages` on subsequent pages; the collector now requires the value to remain stable and fails closed if it changes. Added a regression for a page-1 total of 3 followed by page-2 total of 1. Source `f25084e1`, test `dd464128`. Exact-head CI `47227899901` is pending. No Production changes.


**Validation update — pagination metadata consistency (2026-12-04):** Exact-head workflow `47227899901` on test commit `dd46412829c41c6007b7d0afa686e108278696c8` passed **359/359 tests, 0 failed, 0 skipped**, and Vite build passed. New regression verifies inconsistent Cloudflare page totals fail closed. Preview D1 workflow `47227889078` succeeded (27 migrations, claim-token schema and Preview binding verified; Production D1 distinct/unchanged). PR validation skipped Preview runtime smoke; Access/service-token gate remains open. Production unchanged.


## 2026-12-04 — WS-SEC-028 validated; WS-SEC-029 pending

- Latest branch-head feature validation workflow `47256133681` on `1df1a47126080455512077aea22a73372dff7606` completed successfully: **362/362 tests passed, 0 failed, 0 skipped**; Vite production build passed (1,651 modules transformed). This confirms WS-SEC-028 and supersedes the prior 361/361 count.
- Preview deployed smoke was skipped on this pull-request validation. Cloudflare Access owner-only app/API runtime remains unverified.
- Additional review found that a malformed Access policy read-back selector (for example a numeric or object value instead of an email string) could throw during verification. Updated `isVerifiedOwnerOnlyAccessPolicy` to validate types and return false for malformed/blank owner selectors; added regression coverage. Source commit `69e04f481f22533c4777a8b134a77d94847a8e00`; test commit `fdafe1a140728d8a74bc3cf0c1c4845c33ffa934`.
- New validation runs for the latest code/test head are queued/pending: feature validation `47256382872`, build check `47256382875`. Do not count the added test as passed until these exact-head runs finish successfully.
- Production `main`, Production D1, live credentials, and live Razorpay transactions remain unchanged; PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-029 validated; Preview D1 reverified

- Exact code/test head `fdafe1a140728d8a74bc3cf0c1c4845c33ffa934` passed feature validation workflow `47256382872`: **363/363 tests passed, 0 failed, 0 skipped**; Vite production build passed (1,651 modules transformed). Build Check workflow `47256382875` also succeeded.
- WS-SEC-029 hardens owner-policy read-back: malformed email selector values (null, number, object, array) and blank expected owner email now return false instead of throwing. Regression test added. This is the latest verified total and supersedes 362/362.
- Preview D1 provisioning job in `47256382875` succeeded: reused dedicated `acu-website-studio-preview-db`, verified webhook claim-token schema, read back Pages Preview `DB` binding; Production DB ID remained distinct. `PREVIEW_DB_ISOLATED` intentionally remains unset/false until Access is configured.
- Preview smoke reached Cloudflare Access sign-in page, with `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` empty. App shell, JS bundle and API runtime checks were skipped; Preview runtime is still unverified.
- Access provisioning job was skipped because owner/service-token secrets are not configured. Owner action remains to add `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, then run the manual Preview Access setup and feature validation.
- Production `main`, Production D1, live credentials and live Razorpay transactions remain unchanged. PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-030 exact owner-selector shape verified

- Tightened `isVerifiedOwnerOnlyAccessPolicy` to accept only the exact Cloudflare selector shape `{ email: { email: owner } }`; extra nested selector fields or extra sibling selectors are rejected. Added regressions for both cases.
- Source commit `59bf8754cbe76a2b75ee4365131896a5e2433afa`; test commit `2bdc60cb3b9143125518b71859083909e3036e7d`.
- Exact-head feature validation workflow `47256725474` succeeded: **364/364 tests passed, 0 failed, 0 skipped**; Vite build passed (1,651 modules transformed). Build Check workflow `47256725702` also succeeded.
- Preview smoke attempted the branch Preview URL but encountered Cloudflare Access sign-in HTML. `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` remain unset; app shell, JS bundle and API runtime were not tested. Do not count Preview runtime as verified.
- Isolated Preview D1 provisioning job in `47256725702` succeeded. Keep `PREVIEW_DB_ISOLATED` false until owner-only Access setup and its read-back are verified.
- Owner action remains: configure `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, and `CF_ACCESS_CLIENT_SECRET`, then manually run the Website Studio Preview Access Setup workflow and repeat Preview smoke.
- Production `main`, Production D1, live credentials, and live Razorpay transactions remain unchanged; PR #15 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-031 Preview deployment configuration preservation

- Hardened the Preview Access setup read-back so it verifies every pre-existing Preview and Production environment variable retains its original type and value after the Pages configuration PATCH. It also verifies the Production D1 binding ID is exactly unchanged, not merely different from the Preview DB. New helper `hasPreservedEnvironmentVariables` and regression tests cover unchanged values, changed secret values, missing keys and invalid input.
- Source commit `ac32c864b9fbc0146faa0ff65f6fea9f01de37f2`; test commit `5aa1ba0064b1c0c3a8f13604786f1716b9e6ed6a`.
- Exact-head feature validation workflow `47256986579` succeeded: **365/365 tests passed, 0 failed, 0 skipped**; Vite build passed (1,651 modules transformed).
- Build Check workflow `47256986281` app build/test job succeeded. Isolated Preview D1 job succeeded: 27 migrations present, webhook claim-token schema verified, Preview DB `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`, Production DB `7748e174-b1ff-4d00-ae99-33155bd2dafb`, Preview `DB` binding read back, Production binding unchanged.
- Preview smoke reached Cloudflare Access sign-in HTML. `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` remain unavailable; app shell, JS bundle and API runtime were not tested. Preview runtime is not verified and `PREVIEW_DB_ISOLATED` remains unset/false.
- Owner still needs to configure `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, then run manual Website Studio Preview Access Setup and rerun runtime smoke.
- Production `main`, Production D1, live credentials and Razorpay live transactions remain unchanged; PR #15 remains Draft/unmerged.


### WS-SEC-032 — Preview Access policy decision validation
- [x] Fail closed on Cloudflare Access `non_identity` and unknown policy decisions before provisioning and on read-back; continue supporting `allow` and restrictive `deny` policies.
- [x] Add regression tests; exact-head CI `47257556678` passed 366/366 tests and production build.
- [ ] Owner must configure `PREVIEW_ACCESS_EMAIL`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, complete manual Preview Access setup, then verify Preview app shell, JS bundle and API runtime. Preview runtime remains unverified; PR #15 remains Draft/unmerged and Production untouched.


## 2026-12-04 — Additional Store and Preview security completion increments

### WS-PAY-026 — Partial-refund reconciliation acknowledgement
- [x] Validate Razorpay's returned payment ID, amount and currency against the requested refund.
- [x] Verify the partial-refund ledger update affected exactly one row; on a zero-row result, read the ledger row back and only continue if the same refund is already recorded.
- [x] For cumulative full refunds, verify both payment status and order payment status are refunded before acknowledging success.
- [x] Convert thrown/uncertain D1 batch results after provider acceptance into HTTP 503 with explicit do-not-retry/reconcile guidance.
- [x] Add regression tests for zero-row ledger write, incomplete finalization and thrown batch.
- Exact-head Build Check 47261217381: **369/369 tests passed, 0 failed, 0 skipped; Vite build passed**.
- This closes the source-level acknowledgement gap; live merchant/provider settlement remains an end-to-end test-phase gate.

### WS-SEC-033 — Empty Cloudflare Access inventory
- [x] Treat an empty first-page Cloudflare list with total_pages=0 as an empty inventory, not a malformed response.
- [x] Preserve fail-closed handling for missing/invalid metadata, excessive pages, inconsistent pagination and empty later pages.
- [x] Regression test added and exact-head Build Check 47261217381 passed 369/369 and Vite build.
- [ ] Enable Cloudflare Pages Preview Access policy for Preview deployments, then rerun owner-only Access provisioning and Preview app/API smoke. Latest Access job reports Preview Access app is not enabled; feature smoke returns HTTP 403. No secret values need to be re-entered based on the latest workflow check; their presence was confirmed without exposing values.
- PR #15 remains Draft/unmerged; Production main, Production D1 and live Razorpay remain unchanged.


### WS-PAY-027 — Legacy full-refund reconciliation acknowledgement
- [x] Validate the Razorpay refund response against the captured payment ID, amount and currency.
- [x] Check the legacy payment-ledger update affected-row result and read back the payment attempt if the update reports zero.
- [x] Guard the order-refunded transition with an EXISTS check requiring the matching payment attempt to be refunded with the same gateway refund ID.
- [x] Verify the order's final payment_status is refunded before acknowledging a processed full refund.
- [x] Return explicit HTTP 503 do-not-retry/reconcile guidance if the D1 batch throws or the provider refund cannot be confirmed in the local ledger.
- [x] Add three regression tests for zero-row payment update, missing order transition and thrown batch.
- Exact-head Build Check 47261941053: **372/372 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview Access policy and app/API runtime verification remain open; Production untouched.


### WS-PAY-028 — Customer payment verification order-state dependency
- [x] Guard the order-paid UPDATE in verify_online_payment with an EXISTS condition requiring the exact tenant/project, local order, gateway order, gateway payment ID, amount and currency to match a captured payment attempt.
- [x] Add a regression guard for the required captured-attempt dependency.
- Exact-head Build Check 47262228559: **373/373 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview app/API runtime remains unverified because the deployed branch Preview returns HTTP 403 until Pages Preview Access is enabled.


### WS-PAY-029 — Provider-declared failed refund response semantics
- [x] Correct partial-refund and legacy full-refund APIs so a Razorpay `failed` refund is represented as `success:false` (HTTP 502), not `success:true`.
- [x] Preserve provider refund ID/status for reconciliation and keep the order/payment state from being marked refunded.
- [x] Add one focused regression test for each refund path.
- [ ] Exact-head CI tests and Vite build pending; do not count this task as validated until green.


### WS-PAY-030 — Failed refund idempotent replay semantics
- [x] Ensure replay of a stored failed partial refund returns `success:false` / HTTP 502.
- [x] Ensure replay of a stored failed legacy full refund returns `success:false` / HTTP 502.
- [x] Add regression tests for both replay paths.
- [ ] Exact-head CI validation pending.


### WS-PAY-031 — Legacy full-refund webhook ledger dependency
- [x] Gate the legacy full-refund webhook order transition on a matching payment attempt already marked refunded with the same project, order, payment ID and refund ID.
- [x] Add regression coverage where the payment-ledger batch statement affects zero rows; order must remain paid and webhook event must remain retryable.
- [x] Build Check `47267442690`: **368/368 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview app/API runtime verification remains blocked by HTTP 403; no production changes.


### WS-PAY-032 — Cumulative partial-refund webhook dependency
- [x] Gate the order-refunded transition on the matching payment attempt being refunded and the exact processed refund ledger entry being present.
- [x] Require cumulative processed refund amount to cover the captured payment amount.
- [x] Add regression coverage for zero-row payment finalization; the order must remain paid.
- [ ] Exact-head test/build validation pending.


### WS-PAY-033 — Legacy refund retry reconciliation race guard
- [x] Recheck the exact tenant/project, order, gateway payment ID, gateway refund ID, `status='refunded'` and `refund_status='processed'` inside the retry-path order UPDATE itself.
- [x] Add a regression that simulates the payment attempt changing after the initial read but before order reconciliation; the order must remain paid and the webhook event retryable.
- [x] Build Check `47268185816`: **370/370 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview app/API runtime remains blocked by HTTP 403; no Production changes.


### WS-PAY-034 — Partial-refund gateway ID collision guard
- [x] Check whether the Razorpay refund ID is already assigned to another refund ledger row in the same project before processing the webhook.
- [x] Reject a conflicting mapping with HTTP 409, leaving the target refund row, existing refund row, and order state unchanged.
- [x] Add a focused collision regression test.
- [x] Build Check `47268585861`: **371/371 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview runtime remains blocked by HTTP 403; app shell, JS bundle and API isolation are not verified.

### WS-PAY-035 — Bidirectional partial/legacy refund ID collision guard
- [x] Reject a partial-refund webhook when its provider refund ID is already owned by a legacy full-refund row.
- [x] Reject a legacy full-refund webhook when its provider refund ID is already owned by a partial-refund ledger row.
- [x] Reject a legacy refund ID mapped to a different gateway payment attempt.
- [x] Add regression coverage for the reverse collision direction and ensure no financial state is mutated.
- [x] Build Check `47269830922`: **373/373 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview runtime remains blocked by HTTP 403; app shell, JS bundle and API isolation are not verified.

### WS-PERF-001 — Route-level and vendor code splitting
- [x] Lazy-load DashboardHome, WorkspacePages, AdminDashboard, PlayerAuth, PlatformAccount and PremiumPlans; preserve Website Studio's existing lazy boundary.
- [x] Add accessible app-level loading fallback.
- [x] Split React and Supabase into dedicated production vendor chunks.
- [x] Add regression coverage for lazy routes and vendor chunk boundaries.
- [x] Build Check `47270398193`: **377/377 tests passed, 0 failed, 0 skipped; Vite build passed**; main entry reduced from 512.15 kB to 55.93 kB and no >500 kB warning.
- [ ] Preview runtime remains blocked by HTTP 403; app shell, JS bundle and API isolation are not verified.

### WS-PERF-002 — Defer Supabase session client
- [x] Remove static app-entry import of the Supabase session client.
- [x] Load the session client on demand from the My Projects library loader.
- [x] Add regression coverage for the deferred import.
- [x] Build Check `47270595712`: **377/377 tests passed, 0 failed, 0 skipped; Vite build passed**; main entry 55.39 kB and Supabase remains a separate async vendor chunk.
- [ ] Preview runtime remains blocked by HTTP 403; app shell, JS bundle and API isolation are not verified.


### WS-SEC-035 — Preview HTTP 403 source diagnosis
- [x] Add safe diagnostic metadata to the Preview smoke test without logging raw response bodies or credentials.
- [x] Add regression tests for Access-branded 403, Cloudflare challenge, and unidentified 403 responses.
- [x] Build Check `47271359877`: **368/368 tests passed, 0 failed, 0 skipped; Vite build passed**.
- [x] Feature Validation `47271359893` confirms HTTP 403 response title `Error ・ Cloudflare Access`; this is an Access denial, not an unidentified WAF/origin response.
- [ ] Read-only Access policy inventory remains blocked because the configured API token receives HTTP 403 from the policy-list endpoint. This does not prove Service Auth policy absence. Add Account-level **Access: Apps and Policies — Read** to the existing API token, rerun the audit, and verify the existing service token is included in the applicable Service Auth policy.
- [ ] After Access is correctly configured, rerun Preview smoke to verify app shell, JS bundle and isolated API/D1 runtime. Production remains untouched.


### WS-SEC-036 — Credentialed external HTTPS link rejection
- [x] Parse external HTTPS CTA links and require a valid hostname with no embedded username/password.
- [x] Reject malformed/backslash-containing HTTPS values while preserving supported HTTPS, mailto, tel, fragment and internal relative destinations.
- [x] Add regression coverage for username-only, username/password, malformed authority and backslash URL forms.
- [x] Build Check `47272061103`: **369/369 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Preview runtime remains blocked by Cloudflare Access HTTP 403; app shell, JS bundle and isolated API/D1 runtime are not verified. Production unchanged.


### WS-SEC-037 — Generated hero-image referrer privacy
- [x] Render generated external hero images with `referrerpolicy="no-referrer"` so third-party image hosts do not receive the visitor's originating website URL through the Referer header.
- [x] Resolve the validated hero image once per section and add asynchronous image decoding without changing the accepted image URL policy.
- [x] Add a renderer regression test for the no-referrer and async-decoding attributes.
- [x] Exact-head Build Check `47272671270` at `fbb2515374dc76d997895ca36ab85d5b04bd1c98`: **370/370 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Feature Validation `47272671335`: regression tests/build passed, but deployed Preview smoke still returns HTTP 403 titled `Error ・ Cloudflare Access`; Preview app shell, JS bundle and API/D1 runtime remain unverified.
- Feature branch only. Production `main`, Pages/Access configuration, Production D1/R2 and live payments unchanged; PR #16 remains Draft/unmerged.


### WS-SEC-038 — Strict raster data-URL Base64 validation
- [x] Tightened Website Studio raster data-URL validation in both image import validation and generated HTML rendering. Base64 payloads must now have structurally valid 4-character groups and legal final padding; malformed/interior/excess padding is rejected.
- [x] Retained supported PNG/JPEG/JPG/WebP/GIF data URLs and HTTPS image URLs; no new protocols or SVG data URLs are allowed.
- [x] Added regression cases for malformed payloads (`A===`, `AA=A`, excess padding, invalid lengths, and data after padding) plus valid padded and unpadded 4-character payloads.
- [x] Exact-head Build Check `47273064939` at `3f1e7b60096a9f43a8795061b85b0b2de721177b`: **372/372 tests passed, 0 failed, 0 skipped; Vite production build passed**.
- [ ] Feature Validation `47273064851`: regression tests/build passed, but Preview smoke remains blocked by HTTP 403 titled `Error ・ Cloudflare Access`; deployed Preview app/API runtime is not verified.
- Feature branch only. Production `main`, Pages/Access configuration, Production D1/R2 and live payments unchanged; PR #16 remains Draft/unmerged.


## 2026-12-04 — WS-SEC-039 image payload canonicalization

The active Website Studio image validator and generated HTML renderer now validate canonical Base64 padding and unused pad bits for raster image data URLs. Regression coverage rejects malformed padding and non-canonical pad-bit encodings. Exact-head Build Check `47273615828` at `7dcb744c04e946d1b2d336c0b81fe7777c718050`: **372/372 tests passed, 0 failed, 0 skipped; Vite production build passed**. Preview runtime remains unverified because Cloudflare Access returns HTTP 403.


## 2026-12-04 — WS-SEC-040 ZIP import metadata validation

ZIP import size metadata is now fail-closed: absent or malformed uncompressed-size values no longer coerce to zero and bypass aggregate/per-entry safety limits. Regression tests cover missing, string, negative and unsafe-integer metadata. Exact-head Build Check `47274476075` at `e96595ddfaa574551077f90d86193092b50c011a`: **372/372 tests passed, 0 failed, 0 skipped; Vite production build passed**. Feature Validation `47274476175` confirms Preview remains blocked by Cloudflare Access HTTP 403; deployed runtime is unverified.


## 2026-12-04 — WS-SEC-041 ZIP import base path

Relative image/CSS asset resolution now rejects unsafe archive HTML entry base paths (absolute, drive-qualified, backslash, control-character and traversal segments). Regression coverage added. Exact-head Build Check `47274831212` at `432a370141ad0d33b7d0f76586ea45f018f7010c`: **373/373 tests passed, 0 failed, 0 skipped; Vite production build passed**. Feature Validation `47274831255` shows deployed Preview smoke is still blocked by Cloudflare Access HTTP 403.


## 2026-12-04 — WS-REC-001 Local autosave reliability

Current Website Studio autosave and final pagehide/navigation flush now use a tested persistence helper. Quota exhaustion or unavailable storage is surfaced to the user with an instruction to export a Private JSON backup; a failed write leaves the previous snapshot intact. Regression tests are added. Exact-head Build Check `47275174558` at `a18895f8d22e8c6047038a231887d5ebcd08b659`: **376/376 tests passed, 0 failed, 0 skipped; Vite production build passed**. Feature Validation `47275174543` confirms Preview smoke remains blocked by Cloudflare Access HTTP 403; deployed runtime is unverified.


## 2026-12-04 — WS-REC-002 Local history and project recovery

Local History now filters damaged restore entries and fails closed for malformed history data. Opening a saved project or restoring a history snapshot catches invalid state and keeps the current editor untouched. Regression coverage added for mixed-validity data, malformed JSON, wrong root type, and retention. Exact-head Build Check `47275432641` at `082e8e432cf0675b0521e6b5dc7d19c1a2c0ca26`: **379/379 tests passed, 0 failed, 0 skipped; Vite production build passed**. Feature Validation `47275432616` confirms Preview smoke remains blocked by Cloudflare Access HTTP 403; deployed runtime is unverified.
