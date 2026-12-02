# Website Studio — Final Six Development Steps

Scope: finish the six agreed development/infrastructure steps before starting the separate final testing and bug-fixing phase.

Production safety: keep all work on `website-studio-completion`. Do not merge to `main` or change the live Production deployment as part of this checklist.

## Step 1 — GitHub Development Integration

Status: COMPLETE

- Reconciled the diverged Website Studio implementation branch with the completion branch.
- Merged PR #8 into `website-studio-completion`.
- Merge commit: `880dd4a24fdf9b81f2721c02cc4a3ec7935197e7`.
- Product/Blog section generation and editor changes were reconciled with the newer auth, custom-font, header/footer, generation-quota, Owner Inbox, and shared-hosting implementation.
- Regression tests and Vite production build passed on the integrated branch before merge.
- The `main` branch was not changed.

## Step 2 — Preview D1 Database and Migrations

Status: COMPLETE — verified in Cloudflare on 2026-12-02

- Dedicated APAC Preview database: `acu-website-studio-preview-db`.
- Preview D1 ID: `d353b7b8-01b4-4cd4-a779-7a5eefdc2729`.
- Production D1 ID retained: `7748e174-b1ff-4d00-ae99-33155bd2dafb`.
- Migrations 0001–0010 were applied remotely and verified in `d1_migrations`.
- Cloudflare Pages Preview `DB` binding was configured and read back successfully.
- Cloudflare Pages Production `DB` binding was read back and left unchanged.
- GitHub Actions run `46810790249`, attempt 2, completed successfully for both jobs (Preview D1 provisioning and build/regression pipeline).
- `PREVIEW_DB_ISOLATED` intentionally remains unset/false until Preview Access protection is configured in Step 4.

The GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are configured. Never put their values in this repository or chat.

## Step 3 — R2 Storage and Shared Hosting Preview

Status: PENDING

- Create a private Preview R2 bucket.
- Bind it only to the Pages Preview environment and the Preview shared-sites Worker.
- Deploy the Preview Worker with `SHARED_HOSTING_ENABLED=false`.
- Keep all Production routes and customer hostnames untouched.
- Verify Worker D1/R2 bindings and isolated resource identifiers before enabling runtime checks.

## Step 4 — Cloudflare API and Environment Configuration

Status: PENDING

- Configure only the required Preview API secrets and environment variables.
- Configure Cloudflare Access protection and service credentials for the Preview hostname.
- Keep API tokens in encrypted Cloudflare/GitHub secrets, never in source files.
- Enable `PREVIEW_DB_ISOLATED=true` only after the dedicated D1 binding and Access protection have been verified.

## Step 5 — Custom Domain and Hosting Lifecycle

Status: PENDING

- Complete Preview-only shared custom-hostname prerequisites.
- Verify ownership/SSL state transitions, fallback origin, domain removal, and safe Pages-to-shared-hosting compatibility.
- Do not create customer DNS records or enable public custom-domain onboarding before the Preview lifecycle is verified.
- Keep shared hosting feature-flagged off until its isolated Preview path is ready.

## Step 6 — Documentation and Master Plan Traceability

Status: PENDING

- Reconcile the master plan, completion plan, implementation traceability, and actual repository state.
- Record exact resource identifiers, migrations applied, bindings, and deployment references after Cloudflare provisioning.
- Mark all six development steps complete only when the source and required Preview infrastructure are genuinely in place.

---

Final testing, browser/device acceptance, extracted ZIP verification, bug fixing, and Production rollout remain a separate phase after these six development steps are complete.
