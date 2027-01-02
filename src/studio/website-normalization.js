export const WEBSITE_SECTION_TYPES = [
  "hero", "about", "features", "services", "gallery",
  "testimonials", "pricing", "faq", "stats", "team",
  "products", "blog", "contact", "form", "login", "register", "cta", "image", "footer"
];

const WINDOWS_RESERVED_FILE_STEMS = new Set([
  "con", "prn", "aux", "nul",
  "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9",
  "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9"
]);

export function slugifyPortablePath(value) {
  const normalized = String(value || "page").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
  const slug = normalized.slice(0, 64).replace(/-+$/g, "") || "page";
  return WINDOWS_RESERVED_FILE_STEMS.has(slug) ? slug + "-page" : slug;
}

function uniqueSlugFromUsed(value, usedSlugs) {
  let base = slugifyPortablePath(value);
  if (base === "index") base = "page";
  let candidate = base;
  let suffix = 2;
  while (usedSlugs.has(candidate) || candidate === "index") {
    const suffixText = `-${suffix++}`;
    const prefix = base.slice(0, 64 - suffixText.length).replace(/-+$/g, "") || "page";
    candidate = prefix + suffixText;
  }
  return candidate;
}

export function uniqueWebsitePageSlug(value, pages, excludeId = null) {
  const usedSlugs = new Set(
    (Array.isArray(pages) ? pages : [])
      .filter(page => page && typeof page === "object" && page.id !== excludeId)
      .map(page => slugifyPortablePath(page.slug))
  );
  return uniqueSlugFromUsed(value, usedSlugs);
}

export function normalizeWebsitePages(inputPages, {
  nextId,
  slugify,
  safeLinkTarget,
  safeImageSource,
  safeVideoUrl,
  safeAudioUrl,
  safeVideoCaptionsUrl,
  normalizeSectionDesign
}) {
  if (typeof nextId !== "function" || typeof slugify !== "function") {
    throw new TypeError("Website page normalization requires ID and slug helpers.");
  }

  const usedSlugs = new Set();
  const usedIds = new Set();
  const createId = value => {
    let id = typeof value === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(value.trim())
      ? value.trim()
      : nextId();
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      throw new TypeError("The website ID helper must return a safe ID.");
    }
    if (usedIds.has(id)) {
      const base = id.slice(0, 70);
      let suffix = 2;
      while (usedIds.has(`${base}-${suffix}`)) suffix += 1;
      id = `${base}-${suffix}`;
    }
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
    const slug = index === 0 ? "index" : uniqueSlugFromUsed(page.slug || title, usedSlugs);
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
        videoUrl: typeof safeVideoUrl === "function" ? safeVideoUrl(section.videoUrl) : "",
        audioUrl: typeof safeAudioUrl === "function" ? safeAudioUrl(section.audioUrl) : "",
        videoCaptionsUrl: typeof safeVideoCaptionsUrl === "function" ? safeVideoCaptionsUrl(section.videoCaptionsUrl) : "",
        videoCaptionsLanguage: /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(String(section.videoCaptionsLanguage || "en").trim().slice(0, 12))
          ? String(section.videoCaptionsLanguage || "en").trim().slice(0, 12) : "en",
        videoCaption: String(section.videoCaption || "").slice(0, 300),
        videoTranscript: String(section.videoTranscript || "").slice(0, 10000),
        audioCaption: String(section.audioCaption || "").slice(0, 300),
        audioTranscript: String(section.audioTranscript || "").slice(0, 10000),
        ...(typeof normalizeSectionDesign === "function" ? normalizeSectionDesign(section) : {}),
        backgroundToken: ["background", "surface", "text", "accent"].includes(section.backgroundToken) ? section.backgroundToken : "",
        textToken: ["background", "surface", "text", "accent"].includes(section.textToken) ? section.textToken : "",
        linkedComponentId: typeof section.linkedComponentId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(section.linkedComponentId) ? section.linkedComponentId : "",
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
      customHTML: typeof page.customHTML === "string" ? page.customHTML.slice(0, 100000) : "",
      customCSS: typeof page.customCSS === "string" ? page.customCSS.slice(0, 100000) : "",
      socialImageUrl: typeof safeImageSource === "function" ? safeImageSource(page.socialImageUrl) : "",
      noIndex: page.noIndex === true,
      sections
    };
  });
}

export function normalizeReusableComponents(inputComponents, options) {
  if (!options || typeof options.nextId !== "function") {
    throw new TypeError("Reusable component normalization requires an ID helper.");
  }
  const usedIds = new Set();
  const result = [];
  for (const component of (Array.isArray(inputComponents) ? inputComponents : [])) {
    if (result.length >= 30) break;
    if (!component || typeof component !== "object" || Array.isArray(component) ||
        !component.section || typeof component.section !== "object" || Array.isArray(component.section)) continue;
    const normalized = normalizeWebsitePages([{
      id: "reusable-component",
      title: "Reusable Component",
      slug: "reusable-component",
      sections: [component.section]
    }], options);
    const section = normalized[0]?.sections?.[0];
    if (!section) continue;
    // A library source is a template, never an instance linked to another symbol.
    section.linkedComponentId = "";
    let id = typeof component.id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(component.id)
      ? component.id : options.nextId();
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      throw new TypeError("The reusable component ID helper must return a safe ID.");
    }
    if (usedIds.has(id)) {
      const base = id.slice(0, 70);
      let suffix = 2;
      while (usedIds.has(`${base}-${suffix}`)) suffix += 1;
      id = `${base}-${suffix}`;
    }
    usedIds.add(id);
    result.push({
      id,
      name: String(component.name || section.title || "Reusable Component").trim().slice(0, 80) || "Reusable Component",
      section
    });
  }
  return result;
}
