/**
 * Build conservative Schema.org metadata for every generated website page.
 * WebSite and WebPage are generic types; business/person claims are not inferred.
 */
export function buildWebsiteStructuredData({
  websiteName = "",
  websiteDescription = "",
  websiteUrl = "",
  pageName = "",
  pageDescription = "",
  pageUrl = "",
  language = "en"
} = {}) {
  const clean = value => String(value || "").trim().slice(0, 500);
  const origin = (() => {
    try { const url = new URL(websiteUrl); return url.protocol === "https:" ? url.origin : ""; } catch { return ""; }
  })();
  const canonicalPageUrl = (() => {
    try { const url = new URL(pageUrl); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
  })();
  if (!origin || !canonicalPageUrl) return "";
  const websiteId = `${origin}/#website`;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": websiteId,
      "url": origin,
      "name": clean(websiteName),
      "description": clean(websiteDescription),
      "inLanguage": clean(language) || "en"
    },
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${canonicalPageUrl}#webpage`,
      "url": canonicalPageUrl,
      "name": clean(pageName),
      "description": clean(pageDescription),
      "isPartOf": { "@id": websiteId },
      "inLanguage": clean(language) || "en"
    }
  ];
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
