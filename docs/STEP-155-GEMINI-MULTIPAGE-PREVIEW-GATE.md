# WS-MICRO-155 — Gemini prompt-to-multipage Preview gate assessment

Date: 2026-12-26
Status: BLOCKED — real Gemini Preview execution requires a Preview-only API key
Environment inspected: Cloudflare Pages project `ai-creation-universe`, Preview deployment configuration only

## What is verified

- [x] Reviewed `functions/api/generate.js`: generation is gated by isolated Preview D1, configured provider and provider API key before quota reservation and provider execution.
- [x] Gemini is the default provider; the current Gemini adapter sends JSON-mode generation requests and uses a 16,384 output-token limit for full-website generation.
- [x] The full-website prompt instructs Gemini to produce 1–5 useful pages, with Home first and slug `index`, unique routes, and bounded sections.
- [x] Added `fullWebsite mode generates and normalizes a multi-page website response` in `tests/generate.test.js`. The test supplies a mocked Gemini response with Home, Services and Contact pages and verifies page/section output, slugs, CTA links, unique generated IDs, JSON response mode and token limit.
- [x] Existing regression test confirms that when `GEMINI_API_KEY` is missing the API returns HTTP 503 with a clear configuration error before generation proceeds.
- [x] GitHub Actions run **51986116226 SUCCESS** on `84556aea03dafe1ad9c4a7fa5ddf5a826d254679`: **987/987 tests passed**, Vite build, Chromium keyboard/focus verification and isolated Preview smoke passed.

## Preview-only provider gate inspection

A read-only Cloudflare Pages project configuration inspection examined only `deployment_configs.preview.env_vars` and emitted variable names/types, never secret values.

- Preview currently contains `SUPABASE_ANON_KEY` as a secret.
- Preview does **not** contain `GEMINI_API_KEY`.
- Preview does **not** contain `WEBSITE_AI_PROVIDER` (the code default is Gemini).
- Preview has the isolated `DB` D1 binding.
- No Production environment variables or secret values were inspected or changed.

Because the Preview Gemini key is absent, a real Gemini prompt-to-multipage request cannot be run safely or honestly. The mocked integration test verifies normalization and handler behavior, but it is not represented as a live provider call.

## Required user action to unblock live provider acceptance

If the user wants to enable the real Gemini test, they must create/obtain an API key through their own Google AI Studio account and add it privately as a **Preview-only Secret** in Cloudflare Pages:

1. Cloudflare Dashboard → Workers & Pages → `ai-creation-universe`.
2. Settings → Variables and Secrets → Preview.
3. Add a secret named `GEMINI_API_KEY` and enter the value privately in Cloudflare.
4. Save and trigger a new Preview deployment.

Do not paste the key into ChatGPT. Do not add it to Production, GitHub source, Wrangler files, D1, localStorage, or any public environment. No paid plan or paid API usage is authorized; check the provider's current free-tier limits before enabling any live calls.

## Completion state

**WS-MICRO-155 remains OPEN / BLOCKED.** Live Gemini prompt-to-multipage Preview acceptance still requires the Preview-only secret and a successful real provider run. No real Gemini call, credit reservation, or provider charge occurred during this gate assessment. No Production setting or secret was read or changed.
