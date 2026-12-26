# WS-MICRO-162 — AI revision project identity and user-settings preservation acceptance

Date: 2026-12-26
Status: COMPLETE — deterministic revision response regression acceptance
Environment: branch Preview CI with mocked Gemini adapter; no live provider call

## Identity and secret boundary

- [x] The revision request sends only bounded website content/settings needed by the AI. It does not send the Website ID, raw Owner Key, published URL, custom domain, shared domain or hosting-provider identity.
- [x] Regression test asserts the Owner Key, Website ID, published URL and custom-domain values do not appear in the Gemini prompt.
- [x] The normalized AI response contains only website content/schema; it does not return a Website ID or Owner Key.
- [x] Client revision merge explicitly retains the current `projectId`, in-memory `ownerKey`, `publishedUrl`, `hostingProvider`, `customDomain`, `sharedDomain`, `customCode`, header and footer. Other current settings such as custom fonts remain through the `...current` merge.

## User-settings preservation when the model omits fields

- [x] Server revision source captures the current theme, custom font allow-list, SEO settings, page settings and section design controls as bounded defaults.
- [x] If AI omits theme fields, existing background/surface/text/accent colors and custom font are preserved.
- [x] If AI omits SEO fields, existing title, description, favicon and language are preserved.
- [x] If AI omits page metadata, page ID/slug/title, page SEO title/description, social share image and no-index setting are preserved.
- [x] If AI omits section settings, existing section ID, subtitle/content, CTA label/link, image/hero image/image alt, items, colors, text alignment, padding, corner radius, shadow, overlay opacity and hero background position are preserved.
- [x] Explicitly supplied safe AI edits still apply; invalid URLs and invalid design values cannot replace existing safe settings.
- [x] Client merge matches pages by ID/slug and falls back to the same page index; sections match by ID/type/title and fall back to the same section index while preserving the original IDs.

## Automated acceptance

- [x] Added API regression test with a deliberately minimal AI revision response that changes only a hero title; it verifies all omitted user settings survive and private identity values do not leak.
- [x] Added source-level regression test that verifies the client revision merge retains project identity/hosting state and page/section fallback matching.

## CI validation

GitHub Actions run: **51989817260**  
Commit: `371a7c975e29a13bd7e3ba3f6db977ac9e275385`

- [x] **1005/1005 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime check passed.
- [x] Generation progress/cancel/retry Chromium acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Scope qualification and safety

**WS-MICRO-162: COMPLETE** for identity and user-settings preservation under deterministic revision fixtures. This is not a live Gemini revision request; Step 155 remains blocked by the absent Preview-only `GEMINI_API_KEY`.

No Production environment, secrets, main branch, paid services, or unrelated projects were changed. PR #32 remains open, draft and unmerged.
