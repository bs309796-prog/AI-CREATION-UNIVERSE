# ACU Audit Checkpoint 089 — 2026-12-14
## WS-MICRO-007 — Production D1 test/Preview isolation audit

### Scope inspected
- All 10 repository test files:
  - `tests/cloud-project.test.js`
  - `tests/contact-inbox.test.js`
  - `tests/contact-submit.test.js`
  - `tests/custom-domain.test.js`
  - `tests/generate.test.js`
  - `tests/media.test.js`
  - `tests/nexus-separation.test.js`
  - `tests/publish-website.test.js`
  - `tests/website-links.test.js`
  - `tests/website-studio-managed-app.test.js`
- `package.json`, the only repository GitHub Actions workflow `.github/workflows/website-studio-build.yml`, and `wrangler.jsonc`.
- Relevant runtime D1 handlers: cloud-project, contact inbox claim/messages, contact submit, custom domain, media quota, and publish-website.

### Results
- Every D1-dependent test supplies an in-memory/fake database as `env.DB`; static tests read local source/manifest files. Cloudflare API calls in custom-domain and publish tests are mocked.
- No test binds a real Cloudflare D1 instance.
- The only GitHub Actions workflow runs dependency installation, `npm test`, and `npm run build`; no Wrangler D1 CLI execution, migrations, Cloudflare DB credentials, or deployment write commands.
- `package.json` uses `node --test` for tests and `vite build` for builds.
- Wrangler top-level Production binding remains `acu-main-db` (`7748e174-b1ff-4d00-ae99-33155bd2dafb`); `env.preview` explicitly binds Preview to `acu-website-studio-preview-db` (`d353b7b8-01b4-4cd4-a779-7a5eefdc2729`).
- Cloudflare project-level Preview and Production D1 IDs remain distinct.
- Production application runtime APIs intentionally use `env.DB` for live user operations. This is expected and must not be confused with test or Preview access.

### Safety
- All checks were read-only. No D1 SQL, Production DB reads/writes, migrations, binding changes, deployment actions, secret access, or paid resource changes were performed.
- Strict ₹0 maintained.

### Step status
- WS-MICRO-007: DONE for CI/test and Preview isolation.
- Last completed: WS-MICRO-007.
- Authoritative next step: WS-MICRO-008 — reconcile the current historical task register with all appended task rows and duplicate IDs.
