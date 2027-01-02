# Step 230 — Paid Infrastructure Blockers Review

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Scope:** Repository-only review of hosting, database, storage, AI-provider, authentication, CI and deployment dependencies against the explicit ₹0 / no-paid-service constraint. No live account billing pages, invoices, provider usage dashboards, secret values, Production or Preview resources were accessed or changed.

## Evidence reviewed

- `wrangler.jsonc`
- `package.json`
- `functions/api/publish-website.js`
- `functions/api/generate.js`
- `functions/api/_ai-provider-contract.js`
- `functions/api/_generation-quota.js`
- `functions/api/_platform-auth.js`
- `workers/published-sites/index.js`
- `scripts/provision-preview-d1.mjs`
- `scripts/provision-preview-shared-hosting.mjs`
- `.github/workflows/website-studio-build.yml`
- `.github/workflows/website-studio-validation.yml`
- `docs/STEP-223-OPERATIONAL-RUNBOOKS-REVIEW.md`
- `docs/STEP-226-PERFORMANCE-BUDGETS-REVIEW.md`

## Current zero-budget-compatible foundations

1. **Static editor delivery:** the Vite/Pages application builds to static assets. The normal build/test workflow does not itself provision a paid hosting product.
2. **Existing basic publishing path:** user website publishing uses Cloudflare Pages Direct Upload and D1 project ownership. The implementation detects the account's 100 Pages-project ceiling and returns a clear limit error rather than silently switching hosting products.
3. **Preview isolation:** the repository defines a separate Preview D1 identity and fail-closed Preview gates. This is a safety boundary, not proof that the remote binding, migrations, or current billing status are healthy.
4. **Shared hosting is intentionally gated:** the Worker checks `SHARED_HOSTING_ENABLED === "true"`; its provisioning workflow job has `if: false`. The workflow comment explicitly says R2/Worker provisioning is disabled under the zero-budget rule pending owner approval of any account-level spending.
5. **AI provider path:** the generation route currently resolves the Gemini provider and requires `GEMINI_API_KEY`. A Cloudflare Workers AI binding is declared in `wrangler.jsonc`, but the reviewed generation path does not demonstrate a working Workers AI fallback. The presence of a binding alone must not be advertised as a free fallback.
6. **Account authentication:** the app uses Supabase Auth and validates current sessions through Supabase endpoints. No repository evidence establishes current account plan, remaining free quota, or billing state.
7. **Dependency and CI foundation:** npm dependencies are declared and GitHub Actions performs tests, builds and browser checks. CI execution is still subject to the repository owner's GitHub plan/usage allowance; repeated browser installation and workflow runs can consume included minutes/storage.

## Paid-infrastructure blockers and exposure

### A. Shared multi-tenant website hosting

- The current publish endpoint creates/uses one Cloudflare Pages project per customer website and explicitly stops at 100 projects in the account.
- The code's error message identifies a shared Workers/Workers for Platforms hosting setup as the next architecture for more than 100 hosted sites.
- The repository has a shared-hosting Worker, D1/R2 provisioning script, scheduled cleanup logic and a disabled provisioning workflow. It is not a currently enabled customer hosting service.
- R2 bucket provisioning, Worker deployment, routes, custom-domain/TLS automation and ongoing storage/egress/operations need a separate plan and verified provider billing assessment. No such cost approval or live entitlement check is present.
- **Blocker:** do not enable shared hosting, provision R2/Worker resources, add routes, or promise unlimited free customer sites under the ₹0 constraint.

### B. AI generation

- Generation depends on Gemini API credentials and provider availability. A key being configured does not establish that the account has a no-cost quota or that requests will remain free.
- The reviewed route does not show an enforced monetary spend cap, provider-side budget check, account billing-state check, or cost-aware per-user token budget. Daily request quotas are abuse controls, not a guarantee of ₹0 provider cost.
- The Cloudflare AI binding is declared, but no verified code path in the reviewed route uses it as a no-cost fallback.
- **Blocker:** do not turn on paid Gemini usage or claim unlimited/free AI generation without confirming provider terms, quota, billing and a hard usage policy. Keep generation disabled or fail closed if the configured provider is not explicitly approved for the zero-budget operating mode.

### C. D1, Pages, Workers and R2

- D1 is used for project, contact, quota and other Website Studio data. The repository has no automatic account-level spend cap or reliable cost alarm.
- Pages project count is bounded in application code, but that does not bound all deployment, build, request or asset usage.
- Shared hosting requires D1 + R2 + Worker components. R2/Worker activation is deliberately disabled in the workflow.
- A free-tier allowance, if available for a particular account, is not a contractual guarantee that every future usage pattern remains free. Current plan and current usage must be checked in the provider dashboard before any expansion.
- **Blocker:** no scale-up, paid plan upgrade, extra database/storage provisioning, Workers paid feature or public shared-hosting rollout without a separate explicit owner decision.

### D. Supabase Auth and account features

- Auth calls depend on the Supabase project and its service availability. Repository configuration cannot establish whether the project remains within its current free-plan limits.
- No automated billing/usage threshold guard, backup entitlement check, or free-tier exhaustion handling is evidenced.
- **Blocker:** retain the existing project and free-tier assumptions only while verified in the account dashboard. Do not enable paid add-ons, database upgrades, higher quotas or extra projects.

### E. Domain, email, monitoring and other external services

- No paid domain, email delivery service, remote monitoring/telemetry vendor, image generation provider, or commercial support service is established as a free entitlement by the reviewed repository.
- Custom domain/TLS and production-grade email/monitoring may introduce recurring charges or provider-specific limits. No domain purchase or paid service is required for this repository review.
- **Blocker:** keep optional external services off until their no-cost status, limits, privacy terms and operating owner are verified.

### F. CI and developer tooling

- Validation workflows install Node dependencies and browser automation/Chromium/Chrome, run regression tests and build output. They do not intentionally provision Cloudflare resources on the Feature Branch workflow path.
- GitHub-hosted Actions usage can consume included minutes and artifact/storage allowances. The repository does not implement a spend/usage cap or automatic workflow throttling.
- Avoid unnecessary reruns and large artifact retention. No paid runner, paid GitHub plan, or paid developer tool is required for the current documentation review.

## Minimum ₹0 operating rules

1. Keep static editor/build delivery and existing explicitly approved free resources only; do not interpret a free plan label as unlimited capacity.
2. Keep shared R2/Worker hosting provisioning disabled. Do not change the workflow's `if: false` guard in this step.
3. Do not provision a new resource, change account plan, enable paid billing, purchase a domain, or add a paid API/service.
4. Treat AI generation as provider-quota-dependent. Do not claim it is free until the actual provider account's current terms and remaining quota are confirmed; maintain a hard application quota and fail closed on quota/configuration errors.
5. Set usage alerts and billing caps only where the provider actually supports them and only after owner review; do not assume an alert is a hard spending cap.
6. Track resource owner, purpose, region, retention, free allowance, current usage, billing state and shutdown procedure before approving any new infrastructure.
7. Reassess the Pages per-site model before reaching its 100-project limit; do not silently migrate customers to shared hosting.
8. Keep Production and Preview isolated and avoid provisioning Preview-only resources solely to make a test green when the zero-budget rule does not authorize it.

## Acceptance

**PARTIAL — the repository contains a workable static build and a bounded Pages-per-site publishing path, while the next shared-hosting architecture is explicitly disabled under the zero-budget rule. AI generation, provider quotas, Supabase limits, hosting/storage usage and CI allowances are not proven to be permanently free by source code. No billing dashboard or live usage data was inspected, so current account-level costs and entitlements remain unverified.**

This is a repository evidence review, not a provider pricing quote or a guarantee of free operation. No Production/Preview deploy, D1/R2/Worker provisioning, route/DNS change, account-plan change, billing action, secret access, paid service, main-branch change, or unrelated project change was performed. PR #32 remains open, draft and unmerged.

**Step 230 review is complete as PARTIAL. The remaining master-plan work continues after this infrastructure gate; this review does not authorize paid infrastructure.**
