// Keep exported HTML filenames consistent across ZIP entries, navigation and the start page.
export function getWebsiteExportPageFilename(page, index) {
  if (index === 0) return "index.html";
  const rawSlug = typeof page?.slug === "string" ? page.slug : "page";
  const slug = rawSlug.toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "page";
  return (slug === "index" ? "page" : slug) + ".html";
}

export function getWebsiteExportPageLinks(pages) {
  if (!Array.isArray(pages)) return [];
  return pages.map((page, index) => ({
    pageId: String(page?.id || ""),
    title: String(page?.title || "Page " + (index + 1)),
    filename: getWebsiteExportPageFilename(page, index)
  }));
}
