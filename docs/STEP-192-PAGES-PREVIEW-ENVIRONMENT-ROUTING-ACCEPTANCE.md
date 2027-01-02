# WS-MICRO-192 — Pages Preview environment overrides and hostname routing acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE — configuration, guards and current Preview smoke

## Environment override checks
- Wrangler Production keeps the root `DB` binding on `acu-main-db`; the Preview environment overrides `DB` with the distinct `acu-website-studio-preview-db` binding and keeps the AI binding explicitly configured.
- `PREVIEW_DB_ISOLATED=true` is configured only in the Preview environment, not in root Production vars.
- The Preview Access provisioner patches only `deployment_configs.preview.env_vars`. It requires a non-empty Production D1 ID distinct from the Preview D1 ID, verifies the Preview D1 binding, and reads back the exact original Production D1 ID after the override. It refuses to enable Preview writes if the exact Production binding is not preserved.
- The Pages middleware applies the D1 isolation guard to every `/api/` route; static Preview assets remain available while Preview API access is blocked until explicit isolation is enabled.
- The Preview health endpoint and smoke script use the actual `.ai-creation-universe.pages.dev` hostname suffix. Wildcard Cloudflare Access application covers Pages Preview subdomains and requires the owner email allow policy plus the specific CI service-token policy; bypass and broad/unapproved Service Auth policies fail closed.
- Hardened the D1 hostname guard to reject lookalike hostnames that merely contain the Pages suffix but end in another domain, while still requiring explicit isolation for legitimate branch, hash and PR Preview hostnames.
- The feature validation workflow smoke-tests the configured Step 140 Preview hostname over HTTPS and confirms the isolated Preview D1 health response.

## Regression evidence
- Added `tests/preview-environment-routing.test.js` and expanded Preview isolation and Access policy tests for environment overrides, all API routes, branch/hash/PR hostname forms, lookalike-domain rejection, wildcard Access, and exact Production/Preview binding read-back.
- Exact tested feature-branch HEAD: `f18b50267feb3d75d48a45b8b59cfbd147e7e08d`.
- GitHub Actions push run `52536413149`: SUCCESS.
- GitHub Actions PR run `52536421295`: SUCCESS.
- Regression tests: **1095 passed, 0 failed, 0 skipped**.
- Vite production build and Chromium keyboard-focus, generated-code runtime, and generation progress/cancel/retry checks: SUCCESS.
- Push Cloudflare Preview smoke: SUCCESS; PR Preview smoke: SKIPPED by workflow condition.

## Limits and safety
- This verifies repository configuration, preflight/read-back safeguards and the current push Preview smoke. It does not run the manual Cloudflare Access provisioning operation or claim a new Preview deployment was created.
- No Production binding, Production D1, Production environment variable, DNS, Access policy, secret or customer data was changed. No R2/paid resource or Nexus eSports change.
- Any future Preview Access or environment binding mutation remains a separately gated operation; Production binding must remain exactly unchanged.

**Next sequential task:** WS-MICRO-193 — verify multipage HTML/CSS/JS ZIP includes all required pages and assets.
