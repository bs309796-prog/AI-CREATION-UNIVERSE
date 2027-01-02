# Step 244 — SEO, crawler, link, sitemap and metadata acceptance record

## Result
PARTIAL — source and regression-test evidence reviewed on the feature branch. Live crawler/indexing acceptance is not established.

## Scope reviewed
- `src/WebsiteStudio.jsx`: generated-page canonical URL selection, page-level SEO title/description fallbacks, Open Graph/Twitter metadata, validated social-image/favicon URLs, JSON-LD integration, sitemap/robots generation, and pre-publish SEO checks.
- `src/studio/structured-data.js`: conservative Schema.org WebSite/WebPage JSON-LD generation; HTTPS URL validation; bounded metadata strings; HTML-sensitive character escaping.
- `src/studio/website-links.js`: CTA destination allowlist for HTTPS, mailto, tel, fragment and local page paths; unsafe schemes, protocol-relative paths, traversal and credential-bearing URLs fall back safely.
- `tests/website-studio-seo-export.test.js`: source-level regression assertions for canonical URLs, page-specific metadata, Open Graph/Twitter, sitemap/noindex filtering, robots.txt, favicon validation and pre-publish SEO checks.
- `tests/structured-data.test.js`: JSON-LD structure, script-breaking character escaping, invalid URL rejection and metadata bounds.
- `tests/website-links.test.js`: accepted/rejected CTA destinations and contact endpoint origin selection.
- Prior records `docs/STEP-201-CANONICAL-PER-PAGE-SEO-ACCEPTANCE.md` and `docs/STEP-203-SITEMAP-PUBLIC-URL-ACCEPTANCE.md` document earlier feature-branch CI evidence for canonical metadata and public sitemap behavior.

## Source/test evidence
- Each generated page derives a canonical URL from the selected canonical base and its own normalized page path.
- Page SEO title/description use page-specific values with website-level fallbacks; Open Graph URL follows the canonical URL.
- Open Graph and Twitter card metadata are generated from page metadata; social images and favicons pass through safe-image validation.
- Sitemap generation filters pages with `noIndex === true`; robots.txt allows public crawling and advertises the selected public `/sitemap.xml`.
- JSON-LD emits generic `WebSite` and `WebPage` types only, requires HTTPS website/page URLs, bounds strings, and escapes characters that could break script embedding.
- CTA links are restricted to supported destination forms; unsafe schemes and traversal paths are rejected.
- Pre-publish audit checks missing/duplicate page SEO titles and descriptions, slug validity and duplicate slugs, plus related page content warnings.

## Acceptance gaps
- This review did not run a live crawler, search-engine inspection, external link checker, sitemap fetch, robots.txt fetch, rich-results validator, or real deployed-site metadata inspection.
- Existing tests inspected here are automated regression assertions; their source does not by itself prove that the current commit's CI ran successfully.
- No live published test target was authorized or used. Search-engine indexing, canonical resolution at the deployed host, sitemap reachability, external link health, and third-party crawler interpretation remain unverified.
- Duplicate/redirect behavior across actual hosting aliases and custom domains remains dependent on live hosting configuration and is not proven by source inspection alone.

## Safety
Documentation-only acceptance record on `ws-micro-140-account-session-recovery`. No source code, Production deployment, DNS, database, customer site, or main branch was changed. No credentials or secrets were accessed.

## Status
Keep Step 244 PARTIAL until an authorized isolated Preview target is available and live crawler/URL checks can be run safely. Do not represent this record as full SEO or indexing sign-off.
