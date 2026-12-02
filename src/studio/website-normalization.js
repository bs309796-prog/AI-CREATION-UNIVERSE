export const WEBSITE_SECTION_TYPES = [
  "hero", "about", "features", "services", "gallery",
  "testimonials", "pricing", "faq", "stats", "team",
  "products", "blog", "contact", "form", "login", "register", "cta", "image", "footer"
];

export function normalizeWebsitePages(inputPages, {
  nextId,
  slugify,
  safeLinkTarget,
  safeImageSource,
  normalizeSectionDesign
}) {
  if (typeof nextId !== "function" || typeof slugify !== "function") {
    throw new TypeError("Website page normalization requires ID and slug helpers.");
  }

  const usedSlugs = new Set();
  const usedIds = new Set();
  const createId = value => {
    let id = typeof value === "string" && value.trim()
      ? value.trim().slice(0, 80)
      : nextId();
    while (usedIds.has(id)) id = nextId();
    usedIds.add(id);
    return id;
  };

  const pages = Array.isArray(inputPages)
    ? inputPages
        .filter(page => page && typeof page === "object" && !Array.isArray(page))
        .slice(0, 8)
    : [];

  return pages.map((page, index) => {
    const title = String(page.title || `Page ${index + 1}`).slice(0, 100);
    let slug = index === 0 ? "index" : slugify(page.slug || title);
    if (index > 0 && slug === "index") slug = "page";
    const baseSlug = slug;
    let suffix = 2;
    while (usedSlugs.has(slug)) slug = `${baseSlug}-${suffix++}`;
    usedSlugs.add(slug);

    const sections = (Array.isArray(page.sections) ? page.sections : [])
      .filter(section => section && typeof section === "object" && !Array.isArray(section))
      .slice(0, 20)
      .map(section => ({
        id: createId(section.id),
        type: WEBSITE_SECTION_TYPES.includes(section.type) ? section.type : "about",
        title: String(section.title || "").slice(0, 150),
        subtitle: String(section.subtitle || "").slice(0, 500),
        content: String(section.content || "").slice(0, 3000),
        buttonText: String(section.buttonText || "").slice(0, 80),
        buttonUrl: typeof safeLinkTarget === "function" ? safeLinkTarget(section.buttonUrl, "") : "",
        image: typeof safeImageSource === "function" ? safeImageSource(section.image) : "",
        imageAlt: String(section.imageAlt || "").slice(0, 300),
        iconImage: typeof safeImageSource === "function" ? safeImageSource(section.iconImage) : "",
        ...(typeof normalizeSectionDesign === "function" ? normalizeSectionDesign(section) : {}),
        heroBackgroundImage: typeof safeImageSource === "function" ? safeImageSource(section.heroBackgroundImage) : "",
        items: Array.isArray(section.items)
          ? section.items.slice(0, 12)
              .filter(item => typeof item === "string" || typeof item === "number")
              .map(item => String(item).slice(0, 300))
          : []
      }));

    return {
      id: createId(page.id),
      title,
      slug,
      seoTitle: String(page.seoTitle || page.seo?.title || "").slice(0, 150),
      seoDescription: String(page.seoDescription || page.seo?.description || "").slice(0, 300),
      socialImageUrl: typeof safeImageSource === "function" ? safeImageSource(page.socialImageUrl) : "",
      noIndex: page.noIndex === true,
      sections
    };
  });
}
