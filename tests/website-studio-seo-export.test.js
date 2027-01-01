import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("exported and published pages emit one robots directive that respects page noindex", () => {
  const robotsTags = [...source.matchAll(/<meta name="robots" content=/g)];
  assert.equal(robotsTags.length, 1, "page HTML template must emit exactly one robots directive");
  assert.match(
    source,
    /<meta name="robots" content="\$\{page\.noIndex === true \? "noindex, nofollow" : "index,follow"\}">/
  );
  assert.match(source, /filter\(page => page\.noIndex !== true\)/, "noindex pages must remain excluded from sitemap.xml");
});


test("each exported page gets a canonical URL derived from the selected public base and its own slug", () => {
  assert.match(source, /const canonicalPath = page\.slug === "index" \? "\/" : `\/\$\{slugify\(page\.slug\)\}\.html`/);
  assert.match(source, /const canonicalUrl = `\$\{canonicalOrigin\}\$\{canonicalPath\}`/);
  assert.match(source, /<link rel="canonical" href="\$\{escapeHTML\(canonicalUrl\)\}">/);
  assert.match(source, /canonicalOverride \|\|/);
});

test("each page uses its own SEO title and description with website-level fallbacks", () => {
  assert.match(source, /const pageSeoTitle = page\.seoTitle\?\.trim\(\) \|\|/);
  assert.match(source, /const pageSeoDescription = page\.seoDescription\?\.trim\(\) \|\| website\.seo\?\.description \|\| ""/);
  assert.match(source, /<title>\$\{escapeHTML\(pageSeoTitle\)\}<\/title>/);
  assert.match(source, /<meta name="description" content="\$\{escapeHTML\(pageSeoDescription\)\}">/);
  assert.match(source, /<meta property="og:url" content="\$\{escapeHTML\(canonicalUrl\)\}">/);
});

test("Open Graph and Twitter cards use page-specific social metadata and safe HTTPS image URLs", () => {
  assert.ok(source.includes("const socialImageCandidate = page.socialImageUrl || socialImageSection?.heroBackgroundImage || socialImageSection?.image || \"\""));
  assert.ok(source.includes("safeImageSource(socialImageCandidate)"), "social image URLs must pass through the safe image URL validator");
  assert.ok(source.includes("socialImageCandidate"), "social image candidate must be selected from page metadata");
  assert.match(source, /<meta property="og:type" content="website">/);
  assert.ok(source.includes('<meta property="og:title" content="${escapeHTML(pageSeoTitle)}">'));
  assert.ok(source.includes('<meta property="og:description" content="${escapeHTML(pageSeoDescription)}">'));
  assert.ok(source.includes('<meta property="og:image" content="${escapeHTML(socialImage)}">'));
  assert.ok(source.includes('<meta name="twitter:card" content="${socialImage ? "summary_large_image" : "summary"}">'));
  assert.ok(source.includes('<meta name="twitter:title" content="${escapeHTML(pageSeoTitle)}">'));
  assert.ok(source.includes('<meta name="twitter:description" content="${escapeHTML(pageSeoDescription)}">'));
});

test("sitemap includes only indexable page URLs and robots.txt points to the public sitemap", () => {
  assert.ok(source.includes("website.pages.filter(page => page.noIndex !== true).map(page =>"));
  assert.ok(source.includes("const path = getWebsitePageSitemapPath(page.slug)"));
  assert.ok(source.includes("escapeHTML(baseUrl + path)"));
  assert.ok(source.includes("Sitemap: ${baseUrl}/sitemap.xml"));
  assert.ok(source.includes('sitemap: `<?xml version="1.0" encoding="UTF-8"?>'));
});

test("robots.txt allows public crawling and advertises only the selected public sitemap", () => {
  assert.ok(source.includes('robots: `User-agent: *\\nAllow: /\\nSitemap: ${baseUrl}/sitemap.xml\\n`'));
  assert.ok(source.includes('<meta name="robots" content="${page.noIndex === true ? "noindex, nofollow" : "index,follow"}">'));
  assert.ok(source.includes("website.pages.filter(page => page.noIndex !== true).map(page =>"));
  assert.ok(!source.includes("Disallow: /"), "public exports must not accidentally block the whole website");
});


test("favicon metadata is emitted only for a validated safe image URL", () => {
  assert.ok(source.includes('const faviconUrl = safeImageSource(website.seo?.faviconUrl || "");'));
  assert.ok(source.includes('${faviconUrl ? `<link rel="icon" href="${escapeHTML(faviconUrl)}">` : ""}'));
  assert.ok(source.includes('value={website.seo.faviconUrl || ""}'));
  assert.ok(source.includes('onChange={e => updateWebsite({ seo: { ...website.seo, faviconUrl: e.target.value.slice(0, 2048) } })}'));
});


test("pre-publish audit reports missing image alt text and custom HTML accessibility findings", () => {
  assert.ok(source.includes("findSectionsMissingImageAltText(website.pages)"));
  assert.ok(source.includes('add("warning", "Add descriptive alt text to this image.", finding.location)'));
  assert.ok(source.includes("auditCustomHtmlAccessibility(customHTML)"));
  assert.ok(source.includes("customAccessibilityFindings.forEach(finding =>"));
  assert.ok(source.includes('add("warning", finding.message, "Accessibility / Custom HTML")'));
});


test("pre-publish audit checks global and section text contrast against WCAG AA guidance", () => {
  assert.ok(source.includes("function colorLuminance(hex)"));
  assert.ok(source.includes("function contrastRatio(first, second)"));
  assert.ok(source.includes("textContrast < 4.5"));
  assert.ok(source.includes("buttonContrast < 4.5"));
  assert.ok(source.includes("sectionContrast < 4.5"));
  assert.ok(source.includes('add("warning", `Text/background contrast is'));
  assert.ok(source.includes('add("warning", `Section text/background contrast is'));
});

test("pre-publish audit identifies pages without content and a main heading", () => {
  assert.ok(source.includes('if (!page.sections.length) add("warning", "Add at least one content section to this page."'));
  assert.ok(source.includes('if (!hasH1) add("warning", "Add a clear main heading (H1)."'));
});

test("pre-publish report distinguishes blocking errors from advisory warnings", () => {
  assert.ok(source.includes('const blockingErrors = report.filter(item => item.level === "error")'));
  assert.ok(source.includes('if (blockingErrors.length)'));
  assert.ok(source.includes('Publishing blocked: fix'));
  assert.ok(source.includes('const errors = report.filter(item => item.level === "error").length'));
  assert.ok(source.includes('const warnings = report.filter(item => item.level === "warning").length'));
  assert.ok(source.includes('Pre-publish check complete: ${errors} error(s), ${warnings} warning(s).'));
  assert.ok(source.includes('add("warning", "Keep the SEO title near 60 characters where practical.", "SEO")'));
  assert.ok(source.includes('add("error", "Add an SEO title.", "SEO")'));
});

test("Website Studio responsive layout stacks editor panels and keeps touch targets usable", () => {
  assert.ok(source.includes("@media (max-width: 900px)"));
  assert.ok(source.includes(".website-studio-workspace .studio-columns { grid-template-columns: minmax(0,1fr) !important; }"));
  assert.ok(source.includes(".website-studio-workspace .studio-panel { padding: 16px; }"));
  assert.ok(source.includes(".website-studio-workspace .studio-layers-tree button,"));
  assert.ok(source.includes(".website-studio-workspace .studio-multi-select-toolbar button { min-width: 44px; min-height: 44px; }"));
  assert.ok(source.includes("grid-template-columns: repeat(auto-fit,minmax(220px,1fr))"));
});

test("exported websites include mobile viewport and responsive layout rules", () => {
  assert.ok(source.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
  assert.ok(source.includes("@media(max-width:600px)"));
  assert.ok(source.includes("grid-template-columns:repeat(auto-fit,minmax(180px,1fr))"));
  assert.ok(source.includes("max-width:100%"));
});
