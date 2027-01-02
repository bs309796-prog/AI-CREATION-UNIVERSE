# WS-MICRO-160 — Schema normalization and request/message size bounds acceptance

Date: 2026-12-26
Status: COMPLETE — strict boundary and normalization regression acceptance
Environment: branch Preview CI with deterministic Gemini response fixtures; no live provider call

## Request and prompt bounds

- [x] Request JSON body is capped at **64 KiB**. The stream reader enforces the cap even when `Content-Length` is absent or understated.
- [x] A declared body larger than 64 KiB is rejected with HTTP 413 before provider execution.
- [x] A streamed body larger than 64 KiB is rejected with HTTP 413 even without `Content-Length`.
- [x] A valid body exactly 64 KiB is accepted.
- [x] Prompt/idea length is measured in Unicode code points, not UTF-16 code units.
- [x] Exactly 5,000 Unicode characters are accepted; 5,001 are rejected with HTTP 413 before quota/provider work. Prompts are no longer silently truncated.

## Full-code output bounds

- [x] HTML: maximum 100,000 characters.
- [x] CSS: maximum 100,000 characters.
- [x] JavaScript: maximum 50,000 characters.
- [x] React source: maximum 100,000 characters.
- [x] Each field is checked independently; an oversized field is rejected with HTTP 502 instead of silently truncating source and potentially breaking syntax.
- [x] Regression coverage injects over-limit output into each of the four fields.

## Website schema normalization bounds

- [x] At most 8 pages and 20 sections per page.
- [x] At most 12 list items per section; each item is limited to 300 characters.
- [x] Page title 100 characters; section title 150; subtitle 500; content 3,000; button text 80.
- [x] SEO title 150 characters and description 300.
- [x] Page/section IDs are unique; generated slugs are unique even when all source slugs collide.
- [x] Invalid theme color/font values fall back to safe defaults.
- [x] Website links longer than 2,048 characters and image URLs longer than 1,500 characters are rejected rather than truncated into a different URL.
- [x] Existing scheme validation continues to reject unsafe `javascript:`, protocol-relative, non-HTTPS image and credential-bearing URLs while preserving safe HTTPS, local relative, mailto, tel and fragment links.

## CI validation

GitHub Actions run: **51988658853**  
Commit: `000516b8d09bf22a16a7cc8f84c08e4cf8910792`

- [x] **999/999 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime check passed.
- [x] Generation progress/cancel/retry Chromium acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Completion and safety

**WS-MICRO-160: COMPLETE** for request, prompt, full-code output and normalized website schema bounds under deterministic fixtures. No live Gemini provider call was made because Step 155 remains blocked by the absent Preview-only API key.

No Production environment, secrets, main branch, paid services, or unrelated projects were changed. PR #32 remains open, draft and unmerged.
