# ACU Audit Checkpoint 075 — Media API guard and payment-branch integration delta
Date: 2026-12-14

## Scope
- Compared active Step 1 branch `website-studio-step1-editor-accessibility` with PR #16 branch `website-store-refund-write-ack-hardening`.
- Reviewed `functions/api/media.js`, `functions/api/_contact.js`, `functions/api/website-store.js`, `src/WebsiteStudio.jsx`, `tests/media.test.js`, `wrangler.jsonc`, and the Cloudflare Pages project configuration read-back.

## Active Step 1 media API — confirmed issues and safeguards
- Active Step 1 `functions/api/media.js` imports and calls `previewDatabaseIsolated()` before POST media generation; PR #16's version of the same file does not. A wholesale PR #16 merge could reintroduce the missing Preview write guard.
- Active Step 1 media quota still accepts `X-Forwarded-For` when `CF-Connecting-IP` is absent, so the caller can influence the quota identity in that fallback path. Earlier audit finding remains open.
- Quota helper still executes `CREATE TABLE IF NOT EXISTS acu_media_usage` on the request path instead of relying solely on a versioned migration.
- Request body checks declared Content-Length but then calls `request.json()`; actual streamed body bytes are not independently bounded when Content-Length is missing/incorrect. Replace with bounded streaming JSON read before enabling the route broadly.
- Daily quota values in source are 1 video and 5 for other media types per IP/day. Quota storage is D1.
- Video and voice paths require server-side `GEMINI_API_KEY`; current Pages project-wide Preview environment variables are empty. The exact isolated Feature Preview deployment exposes only `PREVIEW_DB_ISOLATED=true` in env_vars. Do not claim video/voice Preview is configured.
- Image path uses the Cloudflare AI binding. Do not assume all usage is free/unlimited; no usage-generating test was run.

## Store/payment integration delta
- Active Step 1 `src/WebsiteStudio.jsx` contains no Razorpay/payment-credential/refund UI references in the inspected current source.
- PR #16 `src/WebsiteStudio.jsx` contains online Razorpay checkout, payment setup, activation/diagnostics, payment ledger and full/partial refund UI; PR #16 `functions/api/website-store.js` exposes 24 Store/payment actions, with 30 Store test cases.
- PR #16 payment activation requires `PAYMENT_ENCRYPTION_KEY`, `PAYMENT_ACTIVATION_ALLOWED=true`, and separate test/live gates (`PAYMENT_TEST_ENABLED`, `PAYMENT_LIVE_ENABLED`); the exact isolated Preview deployment has none of these in its exposed env_vars. The API intentionally keeps activation closed unless the platform gates and owner confirmation pass.
- PR #16's `wrangler.jsonc` still binds `DB` to Production `acu-main-db`; it is a template/source config, not evidence that its Preview deployment is safely configured.
- Payment branch Store API is a separate divergent source set from active Step 1; preserve the active Step 1 Preview isolation guard and do not merge branch files blindly.

## Cloudflare Pages project-level Preview config
- Current Pages project API read-back confirms project-level Preview env_vars are empty and project-level Preview `DB` still points to Production `acu-main-db`.
- Production secret values are redacted by the API; blank returned values do not prove secrets are absent or invalid.
- Audit branch deployments inherit Production D1 unless a specific deployment record explicitly shows the isolated Preview D1 and `PREVIEW_DB_ISOLATED=true`. The current exact feature Preview record remains the safe isolated deployment.

## Safety
- Read-only source/config inspection only; no media generation, provider calls, D1 writes, R2 activation, secrets, Cloudflare configuration, code, tests, PRs, DNS, deployments or paid resources changed.
- Strict ₹0 preserved. Full audit remains INCOMPLETE.

## Next actions
1. Complete PR #16 Store handler route-by-route and compare each payment/refund write against its test and schema.
2. Trace the legacy webhook endpoint and make a documented remediation task before any payment integration/release.
3. Reconcile media API hardening (bounded request body, trusted client IP only, no request-path DDL) on the active Step 1 branch; preserve Preview isolation.
4. Inspect the R2 media-library path and confirm whether a real API/Worker uses migration 0018; keep blocked under ₹0 if it requires R2.
5. Continue all remaining API, source, UI, test, Cloudflare Worker/Pages and original-roadmap traceability checks.
