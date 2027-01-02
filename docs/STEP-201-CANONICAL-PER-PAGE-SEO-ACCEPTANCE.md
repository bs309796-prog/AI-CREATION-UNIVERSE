# Step 201 — Canonical URL and per-page SEO metadata

## Result
Verified on the Website Studio feature branch. The CI run for commit `8b0190d6034a34a0af0643da12b0f3dbd861292c` passed.

## Verified behavior
- Each generated page gets a canonical URL based on the selected public canonical base and that page's own slug.
- The index page uses the root path; other pages use their normalized `.html` paths.
- Page-specific SEO title and description are used when present.
- Website-level SEO title and description are fallbacks.
- Canonical URLs and page metadata are HTML-escaped before output.
- Open Graph URL follows the same canonical URL.

## Automated evidence
- Regression suite: 1,112 passed, 0 failed.
- Production asset build: passed.
- Generated HTML/CSS/JavaScript Chromium checks: passed.
- Cloudflare Pages Preview smoke test: passed.

## Scope and safety
Feature branch only. No PR merge, Production deploy, or Production database mutation.
