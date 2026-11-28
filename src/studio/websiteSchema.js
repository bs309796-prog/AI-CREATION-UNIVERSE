
export const DEFAULT_WEBSITE = {
  id: "",
  name: "My Website",
  description: "A modern AI-generated website",
  theme: {
    mode: "dark",
    background: "#0b1020",
    surface: "#151d32",
    text: "#ffffff",
    accent: "#7c5cff",
    font: "Inter"
  },
  pages: [
    {
      id: "home",
      title: "Home",
      slug: "/",
      sections: [
        {
          id: "hero",
          type: "hero",
          title: "Create Something Amazing",
          subtitle: "Build your next big idea with AI.",
          buttonText: "Get Started",
          image: ""
        },
        {
          id: "about",
          type: "about",
          title: "About Us",
          content: "Tell visitors about your website and your vision."
        },
        {
          id: "features",
          type: "features",
          title: "Our Features",
          items: [
            "Easy to use",
            "Modern design",
            "AI powered"
          ]
        },
        {
          id: "contact",
          type: "contact",
          title: "Contact Us",
          content: "We would love to hear from you."
        }
      ]
    }
  ],
  settings: {
    responsive: true,
    seo: {
      title: "My Website",
      description: "A website created with AI Creation Universe"
    }
  }
};

export function createWebsiteSchema(name = "My Website") {
  const website = JSON.parse(JSON.stringify(DEFAULT_WEBSITE));

  website.id = `site_${Date.now()}`;
  website.name = name;
  website.settings.seo.title = name;

  return website;
}

export function normalizeWebsiteSchema(input) {
  if (!input || typeof input !== "object") {
    return createWebsiteSchema();
  }

  const fallback = createWebsiteSchema();

  const website = {
    ...fallback,
    ...input,
    theme: {
      ...fallback.theme,
      ...(input.theme || {})
    },
    settings: {
      ...fallback.settings,
      ...(input.settings || {}),
      seo: {
        ...fallback.settings.seo,
        ...(input.settings?.seo || {})
      }
    }
  };

  website.pages = Array.isArray(input.pages)
    ? input.pages.map((page, index) => ({
        id: page.id || `page_${index + 1}`,
        title: page.title || `Page ${index + 1}`,
        slug: page.slug || `/page-${index + 1}`,
        sections: Array.isArray(page.sections)
          ? page.sections
          : []
      }))
    : fallback.pages;

  return website;
}

export function validateWebsiteSchema(website) {
  const errors = [];

  if (!website || typeof website !== "object") {
    return {
      valid: false,
      errors: ["Website data is invalid."]
    };
  }

  if (!website.name || typeof website.name !== "string") {
    errors.push("Website name is required.");
  }

  if (!Array.isArray(website.pages) || website.pages.length === 0) {
    errors.push("At least one website page is required.");
  }

  if (Array.isArray(website.pages)) {
    website.pages.forEach((page, index) => {
      if (!page.title) {
        errors.push(`Page ${index + 1} needs a title.`);
      }

      if (!Array.isArray(page.sections)) {
        errors.push(`Page ${index + 1} has invalid sections.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function addWebsitePage(website, title = "New Page") {
  const updated = normalizeWebsiteSchema(website);
  const slug = `/${title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-")}`;

  updated.pages.push({
    id: `page_${Date.now()}`,
    title,
    slug: slug === "/" ? "/new-page" : slug,
    sections: []
  });

  return updated;
}

export function addWebsiteSection(website, pageId, section) {
  const updated = normalizeWebsiteSchema(website);

  updated.pages = updated.pages.map(page => {
    if (page.id !== pageId) return page;

    return {
      ...page,
      sections: [
        ...page.sections,
        {
          id: `section_${Date.now()}`,
          ...section
        }
      ]
    };
  });

  return updated;
}

export function removeWebsitePage(website, pageId) {
  const updated = normalizeWebsiteSchema(website);

  if (updated.pages.length <= 1) return updated;

  updated.pages = updated.pages.filter(
    page => page.id !== pageId
  );

  return updated;
}

export function removeWebsiteSection(website, pageId, sectionId) {
  const updated = normalizeWebsiteSchema(website);

  updated.pages = updated.pages.map(page => {
    if (page.id !== pageId) return page;

    return {
      ...page,
      sections: page.sections.filter(
        section => section.id !== sectionId
      )
    };
  });

  return updated;
}
