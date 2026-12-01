
import React, { useState, useEffect, useRef } from "react";
import JSZip from "jszip";
import { safeLinkTarget } from "./studio/website-links.js";

const SECTION_TYPES = [
  "hero", "about", "features", "services", "gallery",
  "testimonials", "pricing", "faq", "stats", "team",
  "products", "blog", "contact", "form", "cta", "image", "footer"
];

const makeId = () => Math.random().toString(36).slice(2, 10);
const makeProjectId = () => {
  if (!globalThis.crypto?.randomUUID) throw new Error("Secure ID generation is unavailable in this browser.");
  return globalThis.crypto.randomUUID();
};
const makeOwnerKey = () => {
  if (!globalThis.crypto?.getRandomValues) throw new Error("Secure key generation is unavailable in this browser.");
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};
const slugify = (value) =>
  String(value || "page").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";

const uniquePageSlug = (value, pages, excludeId = null) => {
  let base = slugify(value);
  if (base === "index") base = "page";
  const used = new Set(
    pages.filter(page => page.id !== excludeId).map(page => slugify(page.slug))
  );
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate) || candidate === "index") {
    candidate = base + "-" + suffix++;
  }
  return candidate;
};

const safeThemeColor = (value, fallback) =>
  typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;

const safeFontFamily = (value) => {
  const allowed = [
    "Arial, sans-serif",
    "Georgia, serif",
    "'Trebuchet MS', sans-serif",
    "Verdana, sans-serif"
  ];
  return allowed.includes(value) ? value : "Arial, sans-serif";
};

const starterWebsite = (createIdentity = true) => ({
  // Generate a private identity only when a genuinely new project is created.
  // Normalizing/importing an existing project must never mint replacement credentials.
  projectId: createIdentity ? makeProjectId() : "",
  ownerKey: createIdentity ? makeOwnerKey() : "",
  name: "My Website",
  theme: {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7",
    font: "Arial, sans-serif",
    headingFont: "Arial, sans-serif",
    bodyFontSize: 18,
    sectionSpacing: 65
  },
  seo: {
    title: "My Website",
    description: "Welcome to my website.",
    language: "en"
  },
  headerFooter: { showBrand: true, brandText: "My Website", layout: "standard", sticky: false, showNavigation: true, navAlignment: "right", navStyle: "plain", navGap: 20, headerBackgroundColor: "#f3f4f6", headerTextColor: "#172033", showFooter: true, footerText: "© 2026 My Website. All rights reserved.", footerBackgroundColor: "#f3f4f6", footerTextColor: "#172033" },
  customCode: { html: "", css: "", js: "", react: "" },
  publishedUrl: "",
  customDomain: null,
  pages: [{
    id: makeId(),
    title: "Home",
    slug: "index",
    sections: [
      {
        id: makeId(), type: "hero", title: "Create Something Amazing",
        subtitle: "Build your online presence with AI Creation Universe.",
        buttonText: "Get Started"
      },
      {
        id: makeId(), type: "features", title: "Our Features",
        items: ["Modern Design", "Easy to Use", "Mobile Friendly"]
      },
      {
        id: makeId(), type: "about", title: "About Us",
        content: "Write something about your website or business here."
      },
      {
        id: makeId(), type: "contact", title: "Contact Us",
        content: "We would love to hear from you."
      }
    ]
  }]
});

const WEBSITE_TEMPLATES = [
  {
    id: "business", label: "Business / Agency", name: "Business Website",
    theme: { background: "#ffffff", surface: "#f1f5f9", text: "#0f172a", accent: "#2563eb", font: "Arial, sans-serif" },
    seo: { title: "Business Website", description: "Professional services for growing businesses.", language: "en" },
    sections: [
      { type: "hero", title: "Grow Your Business With Confidence", subtitle: "Practical expertise, thoughtful service, and measurable results for your next stage of growth.", buttonText: "Book a Consultation" },
      { type: "features", title: "Why Choose Us", items: ["Experienced team", "Clear communication", "Results you can measure"] },
      { type: "services", title: "Our Services", items: ["Strategy and consulting", "Creative solutions", "Ongoing support"] },
      { type: "about", title: "Built Around Your Goals", content: "Tell visitors who you help, what makes your approach different, and how you make their work easier." },
      { type: "testimonials", title: "What Clients Say", items: ["A thoughtful partner from the first conversation.", "Professional service and a great experience."] },
      { type: "contact", title: "Let's Talk", content: "Share what you are working on and our team will get back to you." }
    ]
  },
  {
    id: "portfolio", label: "Personal Portfolio", name: "Creative Portfolio",
    theme: { background: "#0f172a", surface: "#1e293b", text: "#f8fafc", accent: "#a78bfa", font: "Georgia, serif" },
    seo: { title: "Creative Portfolio", description: "Selected work, experience, and creative projects.", language: "en" },
    sections: [
      { type: "hero", title: "Hello, I'm Alex", subtitle: "Designer, maker, and problem solver. I turn thoughtful ideas into useful digital experiences.", buttonText: "Explore My Work" },
      { type: "about", title: "A Little About Me", content: "Introduce yourself, your background, the problems you enjoy solving, and the people you love working with." },
      { type: "gallery", title: "Selected Projects", items: ["Brand identity redesign", "Responsive website concept", "Mobile app experience"] },
      { type: "features", title: "What I Do", items: ["Visual design", "Web development", "Creative direction"] },
      { type: "testimonials", title: "Kind Words", items: ["Creative, reliable, and detail-oriented.", "Made the whole process feel easy."] },
      { type: "contact", title: "Work With Me", content: "Have a project in mind? Send a short note and let's start a conversation." }
    ]
  },
  {
    id: "restaurant", label: "Restaurant / Cafe", name: "Restaurant Website",
    theme: { background: "#fffaf0", surface: "#fef0d8", text: "#3b2416", accent: "#c2410c", font: "Georgia, serif" },
    seo: { title: "Restaurant and Cafe", description: "Fresh food, warm hospitality, and memorable moments.", language: "en" },
    sections: [
      { type: "hero", title: "Fresh Flavours, Made With Love", subtitle: "Seasonal ingredients, comforting favourites, and a welcoming table for everyone.", buttonText: "View Our Menu" },
      { type: "about", title: "Our Story", content: "Share the story behind your kitchen, the ingredients you love, and the hospitality guests can expect." },
      { type: "features", title: "Guest Favourites", items: ["Freshly prepared daily", "Locally sourced ingredients", "Vegetarian-friendly choices"] },
      { type: "gallery", title: "A Taste of Our Place", items: ["Signature dishes", "Freshly baked treats", "A warm and welcoming space"] },
      { type: "pricing", title: "Popular Menu Picks", items: ["Breakfast special — ₹199", "Chef's choice — ₹299", "Dessert and coffee — ₹149"] },
      { type: "contact", title: "Visit or Contact Us", content: "Add your address, opening hours, and reservation details here." }
    ]
  },
  {
    id: "saas", label: "SaaS / App Landing Page", name: "Product Landing Page",
    theme: { background: "#ffffff", surface: "#eef2ff", text: "#111827", accent: "#4f46e5", font: "Arial, sans-serif" },
    seo: { title: "Product Landing Page", description: "A clearer, faster way to get important work done.", language: "en" },
    sections: [
      { type: "hero", title: "Work Smarter. Move Faster.", subtitle: "One simple workspace to organise your work, collaborate with your team, and make progress.", buttonText: "Get Started" },
      { type: "features", title: "Everything You Need", items: ["One organised workspace", "Simple team collaboration", "Useful insights at a glance"] },
      { type: "stats", title: "Designed for Momentum", items: ["Save time every week", "Keep projects organised", "Bring your team together"] },
      { type: "pricing", title: "Simple Plans", items: ["Starter — Free", "Pro — ₹499/month", "Team — ₹999/month"] },
      { type: "faq", title: "Frequently Asked Questions", items: ["How do I get started? Create an account and follow the setup guide.", "Can I change plans? Yes, update your plan whenever you need."] },
      { type: "cta", title: "Ready to Get Started?", subtitle: "Try a simpler way to move your work forward.", buttonText: "Start Now" },
      { type: "contact", title: "Talk to Our Team", content: "Send your question and we will help you find the right plan." }
    ]
  },
  {
    id: "blog", label: "Blog / Publication", name: "Personal Blog",
    theme: { background: "#ffffff", surface: "#f8fafc", text: "#1f2937", accent: "#0f766e", font: "Georgia, serif" },
    seo: { title: "Personal Blog", description: "Stories, insights, and ideas worth sharing.", language: "en" },
    sections: [
      { type: "hero", title: "Ideas Worth Sharing", subtitle: "Notes, stories, and practical lessons from the things I explore.", buttonText: "Read the Latest" },
      { type: "about", title: "Welcome to My Blog", content: "Introduce the topics you write about and the readers you hope to help." },
      { type: "blog", title: "Featured Articles", content: "Add your article titles and short summaries here.", items: ["A practical guide for beginners | A clear introduction to the topic.", "Lessons learned from a new project | Useful takeaways from real experience.", "Ideas that changed how I work | Practical inspiration for readers."] },
      { type: "features", title: "Topics I Cover", items: ["Technology and creativity", "Personal growth", "Useful how-to guides"] },
      { type: "contact", title: "Stay in Touch", content: "Invite readers to share feedback, questions, and story ideas." }
    ]
  },
  {
    id: "store", label: "Online Store Showcase", name: "Online Store",
    theme: { background: "#ffffff", surface: "#f5f5f4", text: "#292524", accent: "#0f766e", font: "Arial, sans-serif" },
    seo: { title: "Online Store", description: "Discover useful products selected with care.", language: "en" },
    sections: [
      { type: "hero", title: "Find Something You'll Love", subtitle: "Explore a considered collection of products chosen for quality, value, and everyday use.", buttonText: "Explore Collection" },
      { type: "features", title: "Shop With Confidence", items: ["Carefully selected products", "Helpful customer support", "Clear product information"] },
      { type: "gallery", title: "Featured Collection", items: ["Everyday essentials", "New arrivals", "Customer favourites"] },
      { type: "products", title: "Featured Products", content: "Add your real product names, prices, and descriptions before publishing.", items: ["Everyday Essentials | ₹499 | A useful everyday pick", "Popular Choice | ₹899 | A customer favourite", "Premium Selection | ₹1,499 | A premium option"] },
      { type: "pricing", title: "Special Offers", items: ["Seasonal collection", "Bundle savings", "New arrivals"] },
      { type: "testimonials", title: "Customer Feedback", items: ["Great quality and helpful support.", "Easy to browse and a smooth experience."] },
      { type: "contact", title: "Need Help Choosing?", content: "Ask us about products, availability, or your order." }
    ]
  }
];

function normalizeWebsite(input, identityFallback = null) {
  const base = starterWebsite(false);
  if (!input || typeof input !== "object") return base;
  const validProjectId = value => typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  const validOwnerKey = value => typeof value === "string" &&
    /^[A-Za-z0-9_-]{40,64}$/.test(value);

  const usedSlugs = new Set();
  const usedIds = new Set();
  const nextId = (value) => {
    let id = typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : makeId();
    while (usedIds.has(id)) id = makeId();
    usedIds.add(id);
    return id;
  };
  const pages = Array.isArray(input.pages) && input.pages.length
    ? input.pages.slice(0, 8).map((page, index) => {
        const id = nextId(page.id);
        const title = String(page.title || `Page ${index + 1}`).slice(0, 100);
        let slug = index === 0 ? "index" : slugify(page.slug || page.title);
        if (index > 0 && slug === "index") slug = "page";
        const baseSlug = slug;
        let suffix = 2;
        while (usedSlugs.has(slug)) slug = baseSlug + "-" + suffix++;
        usedSlugs.add(slug);
        return {
          id,
          title,
          slug,
          sections: (Array.isArray(page.sections) ? page.sections : [])
            .slice(0, 20)
            .map(section => ({
              id: nextId(section.id),
              type: SECTION_TYPES.includes(section.type) ? section.type : "about",
              title: String(section.title || "").slice(0, 150),
              subtitle: String(section.subtitle || "").slice(0, 500),
              content: String(section.content || "").slice(0, 3000),
              buttonText: String(section.buttonText || "").slice(0, 80),
              buttonUrl: safeLinkTarget(section.buttonUrl, ""),
              image: safeImageSource(section.image),
              imageAlt: String(section.imageAlt || "").slice(0, 300),
              heroBackgroundImage: safeImageSource(section.heroBackgroundImage),
              items: Array.isArray(section.items) ? section.items.map(String).slice(0, 12) : []
            }))
        };
      })
    : base.pages;

  return {
    projectId: validProjectId(input.projectId) ? input.projectId : (validProjectId(identityFallback?.projectId) ? identityFallback.projectId : ""),
    ownerKey: validOwnerKey(input.ownerKey) ? input.ownerKey : (validOwnerKey(identityFallback?.ownerKey) ? identityFallback.ownerKey : ""),
    name: String(input.name || input.siteName || base.name).slice(0, 100),
    theme: {
      background: safeThemeColor(input.theme?.background, base.theme.background),
      surface: safeThemeColor(input.theme?.surface, base.theme.surface),
      text: safeThemeColor(input.theme?.text, base.theme.text),
      accent: safeThemeColor(input.theme?.accent, base.theme.accent),
      font: safeFontFamily(input.theme?.font),
      headingFont: safeFontFamily(input.theme?.headingFont || input.theme?.font),
      bodyFontSize: Math.max(14, Math.min(22, Number.isFinite(Number(input.theme?.bodyFontSize)) ? Number(input.theme.bodyFontSize) : 18)),
      sectionSpacing: Math.max(32, Math.min(100, Number.isFinite(Number(input.theme?.sectionSpacing)) ? Number(input.theme.sectionSpacing) : 65))
    },
    seo: {
      title: String(input.seo?.title || base.seo.title).slice(0, 150),
      description: String(input.seo?.description || base.seo.description).slice(0, 300),
      language: ["en", "hi", "en-IN", "hi-IN"].includes(input.seo?.language)
        ? input.seo.language
        : base.seo.language
    },
    headerFooter: {
      showBrand: input.headerFooter?.showBrand !== false,
      brandText: String(input.headerFooter?.brandText || input.name || base.name).slice(0, 100),
      layout: ["standard", "centered", "minimal"].includes(input.headerFooter?.layout) ? input.headerFooter.layout : "standard",
      sticky: input.headerFooter?.sticky === true,
      showNavigation: input.headerFooter?.showNavigation !== false,
      navAlignment: ["left", "center", "right"].includes(input.headerFooter?.navAlignment) ? input.headerFooter.navAlignment : "right",
      navStyle: ["plain", "pills", "underline"].includes(input.headerFooter?.navStyle) ? input.headerFooter.navStyle : "plain",
      navGap: Math.max(4, Math.min(48, Number.isFinite(Number(input.headerFooter?.navGap)) ? Number(input.headerFooter.navGap) : 20)),
      headerBackgroundColor: safeThemeColor(input.headerFooter?.headerBackgroundColor, base.theme.surface),
      headerTextColor: safeThemeColor(input.headerFooter?.headerTextColor, base.theme.text),
      showFooter: input.headerFooter?.showFooter !== false,
      footerText: String(input.headerFooter?.footerText || ("© 2026 " + (input.name || base.name) + ". All rights reserved.")).slice(0, 500),
      footerBackgroundColor: safeThemeColor(input.headerFooter?.footerBackgroundColor, base.theme.surface),
      footerTextColor: safeThemeColor(input.headerFooter?.footerTextColor, base.theme.text)
    },
    customCode: {
      html: typeof input.customCode?.html === "string" ? input.customCode.html.slice(0, 100000) : "",
      css: typeof input.customCode?.css === "string" ? input.customCode.css.slice(0, 100000) : "",
      js: typeof input.customCode?.js === "string" ? input.customCode.js.slice(0, 50000) : "",
      react: typeof input.customCode?.react === "string" ? input.customCode.react.slice(0, 100000) : ""
    },
    publishedUrl: typeof input.publishedUrl === "string" ? input.publishedUrl.slice(0, 2048) : "",
    customDomain: input.customDomain && typeof input.customDomain === "object" ? input.customDomain : null,
    pages
  };
}

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

const safeImageSource = (value) => {
  const source = String(value || "").trim();
  const isDataImage = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(source);
  const isHttpsImage = /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[a-z0-9._~!$&'()*+,;=:@%/?#-]*)?$/i.test(source);
  return isDataImage || isHttpsImage ? source : "";
};

function getPagesProjectName(_siteName, projectId) {
  return `acu-site-${String(projectId).replace(/-/g, "").slice(0, 8)}`;
}

function buildSeoFiles(website, baseUrl) {
  const urls = website.pages.map(page => {
    const path = page.slug === "index" ? "/" : `/${slugify(page.slug)}.html`;
    return `  <url><loc>${escapeHTML(baseUrl + path)}</loc></url>`;
  }).join("\n");
  return {
    sitemap: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    robots: `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`
  };
}

function colorLuminance(hex) {
  const value = String(hex || "").replace("#", "");
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return null;
  const expanded = value.length === 3 ? value.split("").map(char => char + char).join("") : value;
  const channels = [0, 2, 4].map(index => parseInt(expanded.slice(index, index + 2), 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(first, second) {
  const a = colorLuminance(first);
  const b = colorLuminance(second);
  if (a === null || b === null) return null;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function auditWebsite(website) {
  const findings = [];
  const add = (level, message, location = "Website") => findings.push({ level, message, location });

  if (!website.seo?.title?.trim()) add("error", "Add an SEO title.", "SEO");
  if (!website.seo?.description?.trim()) add("error", "Add an SEO description.", "SEO");
  else if (website.seo.description.trim().length < 50 || website.seo.description.trim().length > 160) {
    add("warning", "Aim for an SEO description between 50 and 160 characters.", "SEO");
  }

  const textContrast = contrastRatio(website.theme?.text, website.theme?.background);
  if (textContrast !== null && textContrast < 4.5) add("warning", `Text/background contrast is ${textContrast.toFixed(2)}:1; aim for at least 4.5:1.`, "Accessibility");
  const buttonContrast = contrastRatio("#ffffff", website.theme?.accent);
  if (buttonContrast !== null && buttonContrast < 4.5) add("warning", `White text on the accent color has ${buttonContrast.toFixed(2)}:1 contrast.`, "Accessibility");

  website.pages.forEach((page, pageIndex) => {
    const hasH1 = page.sections.some(section => section.type === "hero" && section.title?.trim()) ||
      /<h1\b/i.test(website.customCode?.html || "");
    if (!hasH1) add("warning", "Add a clear main heading (H1).", page.title || `Page ${pageIndex + 1}`);

    const hasContactSection = page.sections.some(section => section.type === "contact" || section.type === "form");
    page.sections.forEach(section => {
      const safeButtonUrl = safeLinkTarget(section.buttonUrl, "");
      if (!["contact", "form", "footer"].includes(section.type) && section.buttonText?.trim() && section.buttonUrl?.trim() && !safeButtonUrl) {
        add("warning", "This button link is not supported and will fall back to the contact section.", section.title || page.title);
      }
      if (!["contact", "form", "footer"].includes(section.type) && section.buttonText?.trim() && !safeButtonUrl && !hasContactSection) {
        add("warning", "This button defaults to #contact, but this page has no contact section. Add a contact section or set a supported button link.", section.title || page.title);
      }
      if (section.image && section.type !== "hero" && !section.imageAlt?.trim()) {
        add("warning", "Add descriptive alt text to this image.", section.title || page.title);
      }
    });
  });

  const missingCustomAlt = (website.customCode?.html || "").match(/<img\b(?![^>]*\balt\s*=)[^>]*>/gi) || [];
  if (missingCustomAlt.length) add("warning", `${missingCustomAlt.length} custom HTML image(s) are missing alt attributes.`, "Custom HTML");
  if (website.customCode?.js?.trim()) add("info", "Review custom JavaScript in Rendered Website preview before publishing.", "Custom Code");
  if (website.pages.length > 1) add("info", `Sitemap includes ${website.pages.length} pages.`, "SEO");

  if (!findings.length) add("success", "No common SEO or accessibility issues were detected.", "Website");
  return findings;
}

function makePageHTML(website, page) {
  const theme = website.theme || {};
  const customCode = website.customCode || {};
  const customHTML = typeof customCode.html === "string" ? customCode.html : "";
  const customCSS = typeof customCode.css === "string" ? customCode.css : "";
  const customJS = typeof customCode.js === "string" ? customCode.js : "";
  const contactApiUrl = `${window.location.origin}/api/contact-submit`;
  const canonicalBase = website.customDomain?.status === "active" && website.customDomain?.domain
    ? `https://${website.customDomain.domain}`
    : website.publishedUrl || `https://${getPagesProjectName(website.name, website.projectId)}.pages.dev`;
  const canonicalPath = page.slug === "index" ? "/" : `/${slugify(page.slug)}.html`;
  const canonicalOrigin = canonicalBase.endsWith("/") ? canonicalBase.slice(0, -1) : canonicalBase;
  const canonicalUrl = `${canonicalOrigin}${canonicalPath}`;
  const nav = website.pages.map(p => {
    // Keep navigation targets identical to the filenames written into the ZIP.
    const targetFile = p.slug === "index" ? "index.html" : `${slugify(p.slug)}.html`;
    return `<a href="./${escapeHTML(targetFile)}">${escapeHTML(p.title)}</a>`;
  }).join("");
  const headerFooter = website.headerFooter || {};
  const headerLayout = ["standard", "centered", "minimal"].includes(headerFooter.layout) ? headerFooter.layout : "standard";
  const navAlignment = ["left", "center", "right"].includes(headerFooter.navAlignment) ? headerFooter.navAlignment : "right";
  const navStyle = ["plain", "pills", "underline"].includes(headerFooter.navStyle) ? headerFooter.navStyle : "plain";
  const navGap = Math.max(4, Math.min(48, Number(headerFooter.navGap) || 20));
  const header = '<header class="site-header layout-' + headerLayout + ' nav-align-' + navAlignment + (headerFooter.sticky ? ' is-sticky' : '') + '">' +
    (headerFooter.showBrand !== false ? '<a class="site-brand" href="./index.html">' + escapeHTML(headerFooter.brandText || website.name) + '</a>' : '') +
    (headerFooter.showNavigation === false ? "" : '<nav class="nav-style-' + navStyle + '" aria-label="Main navigation" style="--nav-gap:' + navGap + 'px">' + nav + '</nav>') + '</header>';
  const globalFooter = headerFooter.showFooter === false ? "" :
    '<footer class="site-footer" style="background:' + safeThemeColor(headerFooter.footerBackgroundColor, theme.surface || "#f3f4f6") + ';color:' + safeThemeColor(headerFooter.footerTextColor, theme.text || "#172033") + '">' + escapeHTML(headerFooter.footerText || ("© 2026 " + website.name + ". All rights reserved.")) + '</footer>';

  const sections = page.sections.map(section => {
    const title = section.title ? `<h2>${escapeHTML(section.title)}</h2>` : "";
    const content = section.content ? `<p>${escapeHTML(section.content).replace(/\n/g, "<br>")}</p>` : "";
    const image = section.image ? `<img class="section-image" src="${escapeHTML(section.image)}" alt="${escapeHTML(section.imageAlt || section.title || "")}">` : "";
    const items = Array.isArray(section.items) && section.items.length
      ? `<div class="items">${section.items.map(item => `<article>${escapeHTML(item)}</article>`).join("")}</div>` : "";
    const button = section.buttonText
      ? `<a class="cta-button" href="${escapeHTML(safeLinkTarget(section.buttonUrl, "#contact"))}">${escapeHTML(section.buttonText)}</a>` : "";

    if (section.type === "hero") {
      const heroSource = safeImageSource(section.heroBackgroundImage || section.image);
      const heroStyle = heroSource
        ? ` style="--hero-background-image:url(&quot;${escapeHTML(heroSource)}&quot;)"`
        : "";
      return `<section class="hero"${heroStyle}>
        <div class="hero-overlay" aria-hidden="true"></div>
        <div class="hero-content">
          <h1>${escapeHTML(section.title)}</h1>
          <p>${escapeHTML(section.subtitle)}</p>
          ${button}
        </div>
      </section>`;
    }
    if (section.type === "products" || section.type === "blog") {
      const cardClass = section.type === "products" ? "product-card" : "article-card";
      const cardLabel = section.type === "products" ? "Product" : "Article";
      const cards = Array.isArray(section.items) ? section.items.slice(0, 20) : [];
      const catalog = `<div class="catalog-grid">${cards.map((item, index) => {
        const fields = String(item).split("|").map(part => part.trim());
        const heading = fields[0] || (cardLabel + " " + (index + 1));
        const detail = section.type === "products" ? fields[2] : fields.slice(1).join(" | ");
        const comparePrice = section.type === "products" ? fields[3] : "";
        const productAction = section.type === "products" && fields[4]
          ? `<a class="catalog-action" href="${escapeHTML(safeLinkTarget(fields[4], "#contact"))}" rel="noopener noreferrer">${escapeHTML(fields[5] || "View Product")}</a>`
          : "";
        return `<article class="${cardClass}"><span class="catalog-label">${cardLabel} ${index + 1}</span><h3>${escapeHTML(heading)}</h3>${section.type === "products" && fields[1] ? `<strong class="catalog-price">${escapeHTML(fields[1])}</strong>` : ""}${comparePrice ? `<del class="catalog-compare-price">${escapeHTML(comparePrice)}</del>` : ""}${detail ? `<p>${escapeHTML(detail)}</p>` : fields[1] && section.type === "blog" ? `<p>${escapeHTML(fields[1])}</p>` : ""}${productAction}</article>`;
      }).join("")}</div>`;
      return `<section class="${section.type}-section">${title}${content}${image}${catalog}${button}</section>`;
    }
    if (section.type === "features" || section.type === "services" ||
        section.type === "gallery" || section.type === "team" ||
        section.type === "testimonials" || section.type === "pricing" ||
        section.type === "faq" || section.type === "stats") {
      return `<section>${title}${content}${image}${items}${button}</section>`;
    }
    if (section.type === "contact" || section.type === "form") {
      return `<section id="contact">${title}${content}<form class="contact-form" data-contact-form method="POST" action="${escapeHTML(contactApiUrl)}" enctype="application/x-www-form-urlencoded">
        <input type="hidden" name="projectId" value="${escapeHTML(website.projectId)}">
        <label>Your name<input name="name" required maxlength="100" autocomplete="name" placeholder="Your name"></label>
        <label>Email address<input name="email" required type="email" maxlength="254" autocomplete="email" placeholder="Email address"></label>
        <label>Your message<textarea name="message" required maxlength="5000" placeholder="Your message"></textarea></label>
        <label class="contact-trap" aria-hidden="true">Leave this field empty<input name="website" tabindex="-1" autocomplete="off"></label>
        <button type="submit">${escapeHTML(section.buttonText || "Send Message")}</button><p class="contact-status" role="status" aria-live="polite"></p>
      </form></section>`;
    }
    if (section.type === "cta") return `<section class="cta">${title}${content}${button}</section>`;
    if (section.type === "image") return `<section>${title}${image}${content}${button}</section>`;
    if (section.type === "footer") return `<footer>${content || escapeHTML(website.name)}</footer>`;
    return `<section>${title}${content}${image}${items}${button}</section>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="${escapeHTML(website.seo?.language || "en")}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(website.seo?.title || website.name)}</title>
<meta name="description" content="${escapeHTML(website.seo?.description || "")}">
<link rel="canonical" href="${escapeHTML(canonicalUrl)}">
<meta property="og:url" content="${escapeHTML(canonicalUrl)}">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="${escapeHTML(theme.accent || "#2563eb")}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHTML(website.seo?.title || website.name)}">
<meta property="og:description" content="${escapeHTML(website.seo?.description || "")}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escapeHTML(website.seo?.title || website.name)}">
<meta name="twitter:description" content="${escapeHTML(website.seo?.description || "")}">
<style>
*{box-sizing:border-box}body{margin:0;font-family:${theme.font || "Arial,sans-serif"};font-size:${Math.max(14,Math.min(22,Number(theme.bodyFontSize)||18))}px;background:${theme.background || "#fff"};color:${theme.text || "#172033"}}
.site-header{display:flex;gap:24px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:18px 6%;background:${safeThemeColor(headerFooter.headerBackgroundColor, theme.surface || "#f3f4f6")}}
.site-header.is-sticky{position:sticky;top:0;z-index:1000}
.site-header.layout-centered{justify-content:center;flex-direction:column;gap:12px;text-align:center}
.site-header.layout-centered nav{justify-content:center}
.site-header.layout-minimal{padding-top:12px;padding-bottom:12px}
.site-brand{color:${safeThemeColor(headerFooter.headerTextColor, theme.text || "#172033")};font-size:20px;font-weight:800;text-decoration:none;letter-spacing:-.02em}
.site-header nav{display:flex;gap:var(--nav-gap,20px);flex-wrap:wrap;align-items:center}
.site-header.nav-align-left{justify-content:flex-start}
.site-header.nav-align-center{justify-content:center}
.site-header.nav-align-right{justify-content:space-between}
.site-header nav a{color:${safeThemeColor(headerFooter.headerTextColor, theme.text || "#172033")};text-decoration:none;font-weight:bold}
.site-header nav.nav-style-pills a{padding:8px 13px;border-radius:999px;background:rgba(127,127,127,.13)}
.site-header nav.nav-style-underline a{padding:8px 2px;border-bottom:2px solid transparent}
.site-header nav.nav-style-underline a:hover{border-bottom-color:${theme.accent || "#6c5ce7"};text-decoration:none}
.site-header nav a:hover{text-decoration:underline;text-underline-offset:4px}
section{padding:${Math.max(32,Math.min(100,Number(theme.sectionSpacing)||65))}px 7%;text-align:center}h1,h2,h3{font-family:${theme.headingFont || theme.font || "Arial,sans-serif"}}h2{font-size:clamp(24px,3vw,34px)}p{font-size:inherit}section:nth-child(even){background:${theme.surface || "#f3f4f6"}}
.hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:clamp(430px,68vh,760px);padding:clamp(76px,11vw,150px) 7%;background-color:${theme.accent || "#6c5ce7"};background-image:linear-gradient(110deg,rgba(5,9,18,.82),rgba(5,9,18,.48)),var(--hero-background-image,none);background-size:cover;background-position:center;background-repeat:no-repeat;color:white}
.hero-overlay{position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 75% 45%,rgba(25,217,255,.12),transparent 45%)}
.hero-content{position:relative;z-index:1;width:min(100%,980px);margin:auto;text-align:center}
.hero h1{max-width:950px;margin:0 auto 18px;font-size:clamp(36px,6.5vw,76px);line-height:1.05;letter-spacing:-.04em;text-shadow:0 4px 28px rgba(0,0,0,.35)}
.hero p{max-width:760px;margin:0 auto 28px;color:rgba(255,255,255,.9);font-size:clamp(16px,2vw,21px);line-height:1.65}
h1{font-size:clamp(32px,5vw,58px);margin:10px 0}h2{font-size:32px}
p{font-size:18px;line-height:1.7}.cta-button,button{display:inline-block;background:${theme.accent || "#6c5ce7"};color:white;padding:13px 24px;border:0;border-radius:8px;text-decoration:none;cursor:pointer}
.hero .cta-button{background:#fff;color:#172033;font-weight:800;box-shadow:0 8px 24px rgba(0,0,0,.22)}
.items{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:18px;margin-top:25px}
.items article{background:${theme.surface || "#f3f4f6"};padding:25px;border-radius:12px}
.catalog-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:18px;margin:26px 0}
.product-card,.article-card{background:${theme.surface || "#f3f4f6"};padding:22px;border-radius:14px;border:1px solid rgba(100,116,139,.18);min-width:0}
.product-card h3,.article-card h3{font-size:18px;line-height:1.45;margin:12px 0 0;overflow-wrap:anywhere}
.catalog-label{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${theme.accent || "#6c5ce7"}}
.catalog-price{display:block;margin-top:10px;font-size:20px;color:${theme.accent || "#6c5ce7"}}
.product-card{box-shadow:0 8px 24px rgba(15,23,42,.07)}
.article-card{border-left:4px solid ${theme.accent || "#6c5ce7"}}
.catalog-compare-price{display:block;color:#64748b;font-size:13px;margin-top:3px}
.catalog-action{display:inline-block;margin-top:14px;padding:9px 14px;border-radius:8px;background:${theme.accent || "#6c5ce7"};color:#fff;text-decoration:none;font-weight:700}
.section-image{max-width:100%;max-height:420px;object-fit:cover;border-radius:12px}
.contact-form{max-width:500px;margin:25px auto;display:grid;gap:12px;text-align:left}
.contact-form label{display:grid;gap:6px;text-align:left}.contact-form button:disabled{opacity:.6;cursor:wait}
.contact-status{font-size:14px;margin:4px 0}.contact-trap{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}
input,textarea{width:100%;padding:13px;border:1px solid #ccc;border-radius:7px;font:inherit}
textarea{min-height:120px}footer{padding:30px;text-align:center;background:${theme.surface || "#f3f4f6"}}
@media(max-width:600px){section{padding:45px 5%}nav{gap:12px}.hero{min-height:520px;padding:82px 6%}.hero h1{font-size:clamp(34px,10vw,52px)}.hero p{font-size:16px}.hero .cta-button{width:min(100%,280px);text-align:center}}
${customCSS}
</style>
</head>
<body>
${header}
<main>${sections}${customHTML}</main>
${globalFooter}
<!-- Native form submission is intentional: it works from Android file/content URIs
     where cross-origin fetch may be blocked. The endpoint returns a confirmation page. -->
<script>${customJS}</script>
</body></html>`;
}

export default function WebsiteStudio({ onBack }) {
  const [website, setWebsite] = useState(() => {
    try {
      const current = localStorage.getItem("acu-website-current-project");
      if (current) return normalizeWebsite(JSON.parse(current));
    } catch (error) {
      console.warn("Could not restore the current Website Studio project:", error?.message || error);
    }
    return starterWebsite();
  });
  const [activePageId, setActivePageId] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [device, setDevice] = useState("desktop");
  const [imageStatus, setImageStatus] = useState("");
  const [showSEO, setShowSEO] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [showHeaderFooter, setShowHeaderFooter] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [previewMode, setPreviewMode] = useState("visual");
  const [projectName, setProjectName] = useState("My Website Project");
  const [selectedTemplate, setSelectedTemplate] = useState("business");
  const [inboxMessages, setInboxMessages] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [ownerKeyVisible, setOwnerKeyVisible] = useState(false);
  const [inboxActivated, setInboxActivated] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [versionHistory, setVersionHistory] = useState([]);
  const [showProjects, setShowProjects] = useState(false);
  const [savedProjects, setSavedProjects] = useState([]);
  const [cloudHistory, setCloudHistory] = useState([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [showCloudHistory, setShowCloudHistory] = useState(false);
  const [qualityReport, setQualityReport] = useState([]);
  const [showQualityReport, setShowQualityReport] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState(website.publishedUrl || "");
  const [customDomainInput, setCustomDomainInput] = useState("");
  const [customDomainResult, setCustomDomainResult] = useState(website.customDomain || null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const historyReadyRef = useRef(false);
  const previousWebsiteRef = useRef(null);
  const skipHistoryRef = useRef(false);
  const importRef = useRef(null);
  const imageRef = useRef(null);

  const applyTemplate = () => {
    const template = WEBSITE_TEMPLATES.find(item => item.id === selectedTemplate);
    if (!template) return;
    if (!window.confirm("Apply this template? It replaces the current page content and custom code. Duplicate or save your current project first if you want to keep it.")) return;
    const nextWebsite = normalizeWebsite({
      ...website,
      name: template.name,
      theme: template.theme,
      seo: template.seo,
      customCode: { html: "", css: "", js: "", react: "" },
      pages: [{ title: "Home", slug: "index", sections: template.sections }]
    }, website);
    setWebsite(nextWebsite);
    setProjectName(`${template.name} Project`.slice(0, 80));
    setActivePageId(nextWebsite.pages[0]?.id || null);
    setActiveSectionId(null);
    setMessage(`${template.label} template applied. Edit the content, then save or publish your website.`);
  };

  const activePage = website.pages.find(p => p.id === activePageId) || website.pages[0];
  const activeSection = activePage?.sections.find(s => s.id === activeSectionId);

  useEffect(() => {
    if (!activePageId && website.pages[0]) setActivePageId(website.pages[0].id);
  }, [website.pages, activePageId]);

  // Keep publish and custom-domain panels in sync when another project is loaded.
  useEffect(() => {
    setPublishedUrl(website.publishedUrl || "");
    setCustomDomainResult(website.customDomain || null);
    setCustomDomainInput("");
  }, [website.projectId, website.publishedUrl, website.customDomain]);

  // Keep up to 50 website snapshots for reliable Undo / Redo.
  useEffect(() => {
    if (!historyReadyRef.current) {
      historyReadyRef.current = true;
      previousWebsiteRef.current = website;
      return;
    }
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      previousWebsiteRef.current = website;
      return;
    }
    setUndoStack(stack => [...stack, previousWebsiteRef.current].filter(Boolean).slice(-50));
    setRedoStack([]);
    previousWebsiteRef.current = website;
  }, [website]);

  const undoWebsiteChange = () => {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    skipHistoryRef.current = true;
    previousWebsiteRef.current = previous;
    setRedoStack(stack => [...stack, website].slice(-50));
    setUndoStack(stack => stack.slice(0, -1));
    setWebsite(previous);
    setMessage("Last change undone.");
  };

  const redoWebsiteChange = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    skipHistoryRef.current = true;
    previousWebsiteRef.current = next;
    setUndoStack(stack => [...stack, website].slice(-50));
    setRedoStack(stack => stack.slice(0, -1));
    setWebsite(next);
    setMessage("Change restored.");
  };

  // Keep the current project (including its stable Website ID and private Owner Key)
  // on this device so a reload or route remount does not silently create a new identity.
  useEffect(() => {
    try {
      localStorage.setItem("acu-website-current-project", JSON.stringify(website));
    } catch (error) {
      console.warn("Could not persist the current Website Studio project:", error?.message || error);
    }
  }, [website]);

  useEffect(() => {
    setPublishedUrl(website.publishedUrl || "");
    setCustomDomainResult(website.customDomain || null);
  }, [website.projectId, website.publishedUrl, website.customDomain]);

  useEffect(() => {
    const source = activeSection?.type === "hero"
      ? activeSection.heroBackgroundImage || activeSection.image
      : activeSection?.image;
    if (!source) {
      setImageStatus("");
      return;
    }
    let mounted = true;
    setImageStatus("checking");
    const probe = new Image();
    probe.onload = () => mounted && setImageStatus("ready");
    probe.onerror = () => mounted && setImageStatus("error");
    probe.src = source;
    return () => {
      mounted = false;
      probe.onload = null;
      probe.onerror = null;
    };
  }, [activeSection?.id, activeSection?.heroBackgroundImage, activeSection?.image]);

  const updateWebsite = (changes) => setWebsite(current => ({ ...current, ...changes }));

  const updatePage = (pageId, changes) => {
    setWebsite(current => ({
      ...current,
      pages: current.pages.map(page => page.id === pageId ? { ...page, ...changes } : page)
    }));
  };

  const updateSection = (sectionId, changes) => {
    if (!activePage) return;
    const pageId = activePage.id;
    setWebsite(current => ({
      ...current,
      pages: current.pages.map(page => page.id !== pageId ? page : ({
        ...page,
        sections: page.sections.map(section =>
          section.id === sectionId ? { ...section, ...changes } : section
        )
      }))
    }));
  };

  const addPage = () => {
    if (website.pages.length >= 8) return setMessage("Maximum 8 pages allowed.");
    const title = `New Page ${website.pages.length}`;
    const page = {
      id: makeId(), title, slug: uniquePageSlug(title, website.pages),
      sections: [{ id: makeId(), type: "hero", title, subtitle: "Add your page content here.", buttonText: "" }]
    };
    updateWebsite({ pages: [...website.pages, page] });
    setActivePageId(page.id);
    setActiveSectionId(null);
  };

  const renamePage = (pageId) => {
    const page = website.pages.find(p => p.id === pageId);
    const title = window.prompt("Enter page name:", page?.title || "");
    if (!title?.trim()) return;
    updatePage(pageId, { title: title.trim(), slug: pageId === website.pages[0].id ? "index" : uniquePageSlug(title, website.pages, pageId) });
  };

  const duplicatePage = (pageId) => {
    if (website.pages.length >= 8) return setMessage("Maximum 8 pages allowed.");
    const page = website.pages.find(p => p.id === pageId);
    if (!page) return;
    const copy = {
      ...JSON.parse(JSON.stringify(page)),
      id: makeId(),
      title: `${page.title} Copy`,
      slug: uniquePageSlug(page.title + "-copy", website.pages),
      sections: page.sections.map(s => ({ ...s, id: makeId() }))
    };
    updateWebsite({ pages: [...website.pages, copy] });
    setActivePageId(copy.id);
  };

  const deletePage = (pageId) => {
    if (website.pages.length <= 1) return setMessage("At least one page is required.");
    if (!window.confirm("Delete this page?")) return;
    const pages = website.pages.filter(p => p.id !== pageId);
    if (pages.length === website.pages.length) return;
    updateWebsite({ pages });
    if (activePageId === pageId) {
      setActivePageId(pages[0].id);
      setActiveSectionId(null);
    }
  };

  const addSection = (type) => {
    if (!activePage || activePage.sections.length >= 20) {
      return setMessage("Maximum 20 sections per page.");
    }
    const section = {
      id: makeId(), type, title: type.charAt(0).toUpperCase() + type.slice(1),
      subtitle: "Write a short subtitle here.",
      content: "Add your content here.",
      buttonText: type === "hero" || type === "cta" ? "Learn More" : "",
      items: type === "features" || type === "services" ? ["First item", "Second item", "Third item"] : []
    };
    updatePage(activePage.id, { sections: [...activePage.sections, section] });
    setActiveSectionId(section.id);
  };

  const removeSection = (sectionId) => {
    if (!activePage) return;
    updatePage(activePage.id, {
      sections: activePage.sections.filter(s => s.id !== sectionId)
    });
    setActiveSectionId(null);
  };

  const duplicateSection = (sectionId) => {
    if (!activePage) return;
    if (activePage.sections.length >= 20) {
      return setMessage("Maximum 20 sections per page.");
    }
    const sourceIndex = activePage.sections.findIndex(section => section.id === sectionId);
    if (sourceIndex < 0) return;
    const source = activePage.sections[sourceIndex];
    const duplicate = {
      ...source,
      id: makeId(),
      items: Array.isArray(source.items) ? [...source.items] : []
    };
    const sections = [...activePage.sections];
    sections.splice(sourceIndex + 1, 0, duplicate);
    updatePage(activePage.id, { sections });
    setActiveSectionId(duplicate.id);
    setMessage("Section duplicated successfully.");
  };

  const moveSection = (index, direction) => {
    if (!activePage) return;
    const sections = [...activePage.sections];
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updatePage(activePage.id, { sections });
  };

  const onSectionDrop = (event, targetIndex) => {
    event.preventDefault();
    const sourceIndex = Number(event.dataTransfer.getData("section-index"));
    if (!Number.isInteger(sourceIndex) || !activePage ||
        sourceIndex < 0 || sourceIndex >= activePage.sections.length ||
        targetIndex < 0 || targetIndex >= activePage.sections.length ||
        sourceIndex === targetIndex) return;
    const sections = [...activePage.sections];
    const [moved] = sections.splice(sourceIndex, 1);
    sections.splice(targetIndex, 0, moved);
    updatePage(activePage.id, { sections });
  };

  const generateWebsite = async () => {
    if (!prompt.trim()) return setMessage("पहले अपनी website का idea लिखें।");
    setLoading(true);
    setMessage("AI आपकी पूरी वेबसाइट बना रहा है...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "fullWebsite" })
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json()
        : null;
      if (!data) {
        throw new Error(response.ok
          ? "AI server returned an unexpected response. Please try again."
          : `AI server request failed (HTTP ${response.status}). Please check the API deployment.`);
      }
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Website generation failed (HTTP ${response.status}).`);
      }
      const generated = normalizeWebsite(data.website || data, website);
      setWebsite(generated);
      setActivePageId(generated.pages[0].id);
      setActiveSectionId(null);
      setMessage("AI Website successfully generated!");
    } catch (error) {
      setMessage(error.message || "AI generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const generateCodeWebsite = async () => {
    if (!prompt.trim()) return setMessage("पहले अपनी website का idea लिखें।");
    setLoading(true);
    setMessage("AI HTML, CSS, JavaScript और React source तैयार कर रहा है...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "fullCode" })
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : null;
      if (!data) {
        throw new Error(response.ok
          ? "AI server returned an unexpected response. Please try again."
          : `AI server request failed (HTTP ${response.status}).`);
      }
      if (!response.ok || !data.success || !data.customCode) {
        throw new Error(data.error || `AI code generation failed (HTTP ${response.status}).`);
      }
      setWebsite(current => ({
        ...current,
        customCode: { ...(current.customCode || {}), ...data.customCode }
      }));
      setShowCode(true);
      setPreviewMode("rendered");
      setMessage("AI ने HTML, CSS, JavaScript और React source तैयार कर दिया है। Preview जाँचें और ZIP export करें।");
    } catch (error) {
      setMessage(error.message || "AI code generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const activateOwnerInbox = async () => {
    try {
      const response = await fetch("/api/contact-inbox/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: website.projectId, ownerKey: website.ownerKey, siteName: website.name })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Inbox activation failed.");
      setInboxActivated(true);
      setMessage("Owner Inbox activated. अब private Project JSON backup सुरक्षित रखें।");
    } catch (error) {
      setMessage(error.message || "Owner Inbox could not be activated.");
    }
  };

  const loadOwnerInbox = async () => {
    setInboxLoading(true);
    try {
      const response = await fetch("/api/contact-inbox/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${website.ownerKey}` },
        body: JSON.stringify({ projectId: website.projectId })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Inbox could not be loaded.");
      setInboxMessages(Array.isArray(data.messages) ? data.messages : []);
      setInboxActivated(true);
      setMessage(`Inbox loaded: ${(data.messages || []).length} message(s).`);
    } catch (error) {
      setMessage(error.message || "Inbox could not be loaded.");
    } finally {
      setInboxLoading(false);
    }
  };

  const copyOwnerKey = async () => {
    try {
      await navigator.clipboard.writeText(website.ownerKey);
      setMessage("Private Owner Key copied. इसे किसी के साथ share न करें।");
    } catch {
      setOwnerKeyVisible(true);
      setMessage("Copy unavailable. Owner Key को manually copy करें और सुरक्षित रखें।");
    }
  };

  const runWebsiteAudit = () => {
    const report = auditWebsite(website);
    setQualityReport(report);
    setShowQualityReport(true);
    const errors = report.filter(item => item.level === "error").length;
    const warnings = report.filter(item => item.level === "warning").length;
    setMessage(`Pre-publish check complete: ${errors} error(s), ${warnings} warning(s).`);
  };

  const cloudProjectAction = async (action, extra = {}, identity = website) => {
    const response = await fetch("/api/cloud-project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        projectId: identity.projectId,
        ownerKey: identity.ownerKey,
        ...extra
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.error || `Cloud project ${action} failed (HTTP ${response.status}).`);
    }
    return data;
  };

  const publishWebsite = async () => {
    if (!website.pages.length) return setMessage("Add at least one page before publishing.");
    setCloudLoading(true);
    try {
      await cloudProjectAction("save", { projectName, project: website });
      setInboxActivated(true);
      const seoBaseUrl = website.customDomain?.status === "active" && website.customDomain?.domain
        ? `https://${website.customDomain.domain}`
        : publishedUrl || `https://${getPagesProjectName(website.name, website.projectId)}.pages.dev`;
      const seoFiles = buildSeoFiles(website, seoBaseUrl);
      const files = [
        {
          path: "index.html",
          content: makePageHTML(website, website.pages[0]),
          contentType: "text/html; charset=utf-8"
        },
        ...website.pages.slice(1).map(page => ({
          path: `${slugify(page.slug)}.html`,
          content: makePageHTML(website, page),
          contentType: "text/html; charset=utf-8"
        })),
        { path: "sitemap.xml", content: seoFiles.sitemap, contentType: "application/xml; charset=utf-8" },
        { path: "robots.txt", content: seoFiles.robots, contentType: "text/plain; charset=utf-8" }
      ];
      const response = await fetch("/api/publish-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: website.projectId,
          ownerKey: website.ownerKey,
          projectName: website.name || projectName,
          files
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || !data.url) {
        throw new Error(data.error || `Publishing failed (HTTP ${response.status}).`);
      }
      setPublishedUrl(data.url);
      const publishedProject = { ...website, publishedUrl: data.url };
      updateWebsite({ publishedUrl: data.url });
      await cloudProjectAction("save", { projectName, project: publishedProject });
      setMessage(data.message || "Website published successfully.");
    } catch (error) {
      setMessage(error.message || "Website publishing failed. Check Cloudflare Pages configuration.");
    } finally {
      setCloudLoading(false);
    }
  };

  const addCustomDomain = async () => {
    if (!publishedUrl) return setMessage("Publish the website before connecting a custom domain.");
    setCloudLoading(true);
    try {
      const response = await fetch("/api/custom-domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: website.projectId,
          ownerKey: website.ownerKey,
          projectName: website.name || projectName,
          domain: customDomainInput
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || `Custom domain setup failed (HTTP ${response.status}).`);
      setCustomDomainResult(data);
      const domainProject = { ...website, customDomain: data };
      updateWebsite({ customDomain: data });
      await cloudProjectAction("save", { projectName, project: domainProject });
      setMessage(data.message || "Custom domain added.");
    } catch (error) {
      setMessage(error.message || "Could not connect the custom domain.");
    } finally {
      setCloudLoading(false);
    }
  };

  const refreshCustomDomain = async (action = "status") => {
    const domain = customDomainResult?.domain || customDomainInput;
    if (!domain) return setMessage("Enter or add a custom domain first.");
    setCloudLoading(true);
    try {
      const response = await fetch("/api/custom-domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          projectId: website.projectId,
          ownerKey: website.ownerKey,
          projectName: website.name || projectName,
          domain
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || `Custom domain ${action} failed (HTTP ${response.status}).`);
      const updatedDomain = {
        ...customDomainResult,
        ...data,
        validation: data.validation || customDomainResult?.validation || null,
        verification: data.verification || customDomainResult?.verification || null,
        cnameTarget: data.cnameTarget || customDomainResult?.cnameTarget || ""
      };
      setCustomDomainResult(updatedDomain);
      const domainProject = { ...website, customDomain: updatedDomain };
      updateWebsite({ customDomain: updatedDomain });
      await cloudProjectAction("save", { projectName, project: domainProject });
      setMessage(data.message || "Custom domain status updated.");
    } catch (error) {
      setMessage(error.message || "Could not update custom domain status.");
    } finally {
      setCloudLoading(false);
    }
  };

  const saveCloudProject = async () => {
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("save", { projectName, project: website });
      setInboxActivated(true);
      setMessage(`Cloud save successful — version ${data.version}.`);
    } catch (error) {
      setMessage(error.message || "Cloud save failed. Check D1 setup and try again.");
    } finally {
      setCloudLoading(false);
    }
  };

  const loadCloudProject = async () => {
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("load");
      const loaded = normalizeWebsite(data.project, website);
      setWebsite(loaded);
      setInboxActivated(true);
      setActivePageId(loaded.pages[0]?.id || null);
      setActiveSectionId(null);
      setProjectName(data.projectName || projectName);
      setMessage(`Cloud project loaded — version ${data.version}.`);
    } catch (error) {
      setMessage(error.message || "Cloud load failed. Import the private backup first if this is a new device.");
    } finally {
      setCloudLoading(false);
    }
  };

  const loadCloudHistory = async () => {
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("history");
      setCloudHistory(Array.isArray(data.versions) ? data.versions : []);
      setShowCloudHistory(true);
      setMessage(`Cloud version history loaded: ${(data.versions || []).length} version(s).`);
    } catch (error) {
      setMessage(error.message || "Could not load cloud version history.");
    } finally {
      setCloudLoading(false);
    }
  };

  const restoreCloudVersion = async (version) => {
    if (!window.confirm(`Restore cloud version ${version}? This creates a new current version.`)) return;
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("restore", { version });
      const restored = normalizeWebsite(data.project, website);
      setWebsite(restored);
      setActivePageId(restored.pages[0]?.id || null);
      setActiveSectionId(null);
      setShowCloudHistory(false);
      setMessage(data.message || `Cloud version ${version} restored.`);
    } catch (error) {
      setMessage(error.message || "Cloud version restore failed.");
    } finally {
      setCloudLoading(false);
    }
  };

  const renameCloudProject = async () => {
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("rename", { projectName });
      setProjectName(data.projectName || projectName);
      setMessage("Cloud project renamed successfully.");
    } catch (error) {
      setMessage(error.message || "Cloud project rename failed.");
    } finally {
      setCloudLoading(false);
    }
  };

  const deleteCloudProject = async () => {
    if (!window.confirm("Delete this cloud project, its saved versions, and its Owner Inbox messages? Local copies and private backups will remain. Any already-published website and custom domain will stay online, but its contact inbox will be removed and its forms will stop storing messages.")) return;
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("delete");
      setShowCloudHistory(false);
      setCloudHistory([]);
      setInboxActivated(false);
      setInboxMessages([]);
      setMessage(data.message || "Cloud project deleted.");
    } catch (error) {
      setMessage(error.message || "Cloud project deletion failed.");
    } finally {
      setCloudLoading(false);
    }
  };

  const duplicateCloudProject = async () => {
    setCloudLoading(true);
    try {
      const duplicate = {
        ...website,
        projectId: makeProjectId(),
        ownerKey: makeOwnerKey(),
        name: `${website.name} Copy`,
        publishedUrl: "",
        customDomain: null
      };
      const duplicateName = `${projectName.trim() || "Website Project"} Copy`.slice(0, 80);
      const data = await cloudProjectAction("save", {
        projectName: duplicateName,
        project: duplicate
      }, duplicate);
      setWebsite(duplicate);
      setInboxActivated(true);
      setProjectName(duplicateName);
      setShowCloudHistory(false);
      setOwnerKeyVisible(true);
      setMessage(`Cloud project duplicated as version ${data.version}. Download a new private backup to protect its new Owner Key.`);
    } catch (error) {
      setMessage(error.message || "Cloud project duplication failed.");
    } finally {
      setCloudLoading(false);
    }
  };

  const downloadPrivateBackup = () => {
    const blob = new Blob([JSON.stringify(website, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(website.name)}-PRIVATE-project-backup.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Private backup downloaded. इसमें Owner Key है—इसे public website/ZIP में upload न करें।");
  };

  const refreshSavedProjects = () => {
    try {
      const raw = localStorage.getItem("acu-website-projects");
      const saved = raw ? JSON.parse(raw) : {};
      const entries = saved && typeof saved === "object" && !Array.isArray(saved)
        ? Object.entries(saved).map(([name, project]) => ({ name, project }))
        : [];
      setSavedProjects(entries.sort((a, b) => a.name.localeCompare(b.name)));
    } catch {
      setSavedProjects([]);
      setMessage("Could not read saved projects on this device.");
    }
  };

  const openSavedProject = (name) => {
    const entry = savedProjects.find(item => item.name === name);
    if (!entry) return;
    const loaded = normalizeWebsite(entry.project, website);
    setWebsite(loaded);
    setProjectName(name);
    setActivePageId(loaded.pages[0]?.id || null);
    setActiveSectionId(null);
    setInboxActivated(false);
    setShowProjects(false);
    setMessage(`Opened "${name}" from this device.`);
  };

  const renameSavedProject = (name) => {
    const nextName = window.prompt("Enter a new project name:", name)?.trim().slice(0, 80);
    if (!nextName || nextName === name) return;
    try {
      const saved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      if (Object.prototype.hasOwnProperty.call(saved, nextName)) return setMessage("A project with that name already exists.");
      Object.defineProperty(saved, nextName, { value: saved[name], enumerable: true, configurable: true, writable: true });
      delete saved[name];
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      const oldHistoryKey = `acu-website-history-${slugify(name)}`;
      const newHistoryKey = `acu-website-history-${slugify(nextName)}`;
      const oldHistory = localStorage.getItem(oldHistoryKey);
      if (oldHistory) {
        localStorage.setItem(newHistoryKey, oldHistory);
        localStorage.removeItem(oldHistoryKey);
      }
      if (projectName === name) setProjectName(nextName);
      refreshSavedProjects();
      setMessage("Local project renamed.");
    } catch {
      setMessage("Could not rename the local project.");
    }
  };

  const duplicateSavedProject = (name) => {
    try {
      const saved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      const original = saved[name];
      if (!original) return;
      let nextName = `${name} Copy`.slice(0, 80);
      let suffix = 2;
      while (Object.prototype.hasOwnProperty.call(saved, nextName)) {
        nextName = `${name} Copy ${suffix++}`.slice(0, 80);
      }
      const duplicate = normalizeWebsite({
        ...original,
        projectId: makeProjectId(),
        ownerKey: makeOwnerKey(),
        name: `${original.name} Copy`,
        publishedUrl: "",
        customDomain: null
      }, website);
      Object.defineProperty(saved, nextName, { value: duplicate, enumerable: true, configurable: true, writable: true });
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      refreshSavedProjects();
      setMessage(`Created local copy "${nextName}". Save it to Cloud separately if needed.`);
    } catch {
      setMessage("Could not duplicate the local project. Device storage may be full.");
    }
  };

  const deleteSavedProject = (name) => {
    if (!window.confirm(`Delete the local saved copy "${name}"? This does not delete its cloud copy or published website.`)) return;
    try {
      const saved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      delete saved[name];
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      localStorage.removeItem(`acu-website-history-${slugify(name)}`);
      refreshSavedProjects();
      setMessage("Local saved copy deleted. Cloud copy and published website are unchanged.");
    } catch {
      setMessage("Could not delete the local saved copy.");
    }
  };

  const loadVersionHistory = (name = projectName) => {
    try {
      const historyKey = `acu-website-history-${slugify(name)}`;
      const raw = localStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      setVersionHistory(Array.isArray(history) ? history.slice().reverse() : []);
    } catch {
      setVersionHistory([]);
      setMessage("Could not read local version history.");
    }
  };

  const restoreHistoryVersion = (entry) => {
    if (!entry?.project || !window.confirm(`Restore version ${entry.version}? The current editor content will be replaced. Save a backup first if needed.`)) return;
    const restored = normalizeWebsite(entry.project, website);
    setWebsite(restored);
    setActivePageId(restored.pages[0]?.id || null);
    setActiveSectionId(null);
    setShowHistory(false);
    setMessage(`Version ${entry.version} restored in the editor. Press Save to update the saved project.`);
  };

  const saveProject = () => {
    const name = projectName.trim().slice(0, 80);
    if (!name) return setMessage("Please enter a project name before saving.");

    try {
      const key = "acu-website-projects";
      const raw = localStorage.getItem(key);
      const saved = raw ? JSON.parse(raw) : {};
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
        throw new Error("Saved project list is invalid.");
      }
      const alreadyExists = Object.prototype.hasOwnProperty.call(saved, name);
      if (alreadyExists && !window.confirm(`A project named "${name}" already exists. Overwrite its saved version?`)) {
        return setMessage("Save cancelled. The existing saved project was kept unchanged.");
      }
      const previousVersion = alreadyExists ? saved[name] : website;
      Object.defineProperty(saved, name, {
        value: website,
        enumerable: true,
        configurable: true,
        writable: true
      });
      localStorage.setItem(key, JSON.stringify(saved));

      let historyMessage = "";
      try {
        const historyKey = `acu-website-history-${slugify(name)}`;
        const rawHistory = localStorage.getItem(historyKey);
        const history = rawHistory ? JSON.parse(rawHistory) : [];
        const safeHistory = Array.isArray(history) ? history : [];
        const nextVersion = (safeHistory[safeHistory.length - 1]?.version || 0) + 1;
        safeHistory.push({
          version: nextVersion,
          savedAt: new Date().toISOString(),
          project: previousVersion
        });
        localStorage.setItem(historyKey, JSON.stringify(safeHistory.slice(-5)));
        historyMessage = " Version history updated.";
      } catch {
        historyMessage = " Version history could not be stored because device storage is limited.";
      }

      setProjectName(name);
      setShowHistory(false);
      setMessage((alreadyExists
        ? "Existing project updated on this device. It is not cloud-synced."
        : "New project saved on this device. It is not cloud-synced.") + historyMessage);
    } catch (error) {
      setMessage(error?.name === "QuotaExceededError"
        ? "Device storage is full. Export JSON or remove large images."
        : "Save failed. Please export a JSON backup and try again.");
    }
  };

  const loadProject = () => {
    try {
      const raw = localStorage.getItem("acu-website-projects");
      const saved = raw ? JSON.parse(raw) : {};
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
        throw new Error("Saved project list is invalid.");
      }
      const names = Object.keys(saved);
      if (!names.length) return setMessage("No saved projects found on this device.");
      const choice = window.prompt("Saved projects on this device:\n" + names.join("\n") + "\n\nType project name to load:", names[0]);
      if (!choice) return;
      if (!Object.prototype.hasOwnProperty.call(saved, choice)) {
        return setMessage("Project name not found. Please choose an exact saved name.");
      }
      const loaded = normalizeWebsite(saved[choice], website);
      setWebsite(loaded);
      setActivePageId(loaded.pages[0].id);
      setActiveSectionId(null);
      setProjectName(choice);
      setMessage("Project loaded from this device.");
    } catch {
      setMessage("Could not load saved project. The local project data may be damaged.");
    }
  };

  const downloadProjectJSON = () => {
    const blob = new Blob([JSON.stringify(website, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(website.name)}-PRIVATE-project-backup.json`;
    a.click();
    // Keep the object URL alive long enough for mobile browsers to start the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Private JSON backup exported. इसमें Owner Key है—इसे public website/ZIP या किसी के साथ share न करें।");
  };

  const importProject = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Project file is larger than 10 MB.");
      }
      const rawProject = JSON.parse(await file.text());
      if (!rawProject || typeof rawProject !== "object" ||
          typeof rawProject.projectId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawProject.projectId) ||
          typeof rawProject.ownerKey !== "string" ||
          !/^[A-Za-z0-9_-]{40,64}$/.test(rawProject.ownerKey)) {
        throw new Error("This backup is missing its original Website ID or private Owner Key. No replacement key was created.");
      }
      const imported = normalizeWebsite(rawProject);
      setWebsite(imported);
      setInboxActivated(false);
      setProjectName(`${imported.name || "Website"} Project`.slice(0, 80));
      setActivePageId(imported.pages[0].id);
      setMessage("Project imported successfully.");
    } catch (error) {
      setMessage(error.message === "Project file is larger than 10 MB."
        ? error.message
        : "Invalid project JSON file.");
    }
    event.target.value = "";
  };

  const exportWebsite = async () => {
    try {
      const zip = new JSZip();
      zip.file("index.html", makePageHTML(website, website.pages[0]));
      website.pages.slice(1).forEach(page => {
        zip.file(`${slugify(page.slug)}.html`, makePageHTML(website, page));
      });
      const seoBaseUrl = website.customDomain?.status === "active" && website.customDomain?.domain
        ? `https://${website.customDomain.domain}`
        : publishedUrl || `https://${getPagesProjectName(website.name, website.projectId)}.pages.dev`;
      const seoFiles = buildSeoFiles(website, seoBaseUrl);
      zip.file("sitemap.xml", seoFiles.sitemap);
      zip.file("robots.txt", seoFiles.robots);

      const customCode = website.customCode || {};
      zip.file("source/custom.html", customCode.html || "");
      zip.file("source/styles.css", customCode.css || "");
      zip.file("source/script.js", customCode.js || "");
      if (customCode.react?.trim()) {
        zip.file("react-source/src/App.jsx", customCode.react);
        zip.file("react-source/src/main.jsx",
          'import React from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./style.css";\ncreateRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);\n'
        );
        zip.file("react-source/src/style.css", "/* Add your React app styles here. */\n");
        zip.file("react-source/index.html",
          '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>React Website</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>\n'
        );
        zip.file("react-source/package.json", JSON.stringify({
          name: slugify(website.name) + "-react-source",
          version: "1.0.0",
          private: true,
          type: "module",
          scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
          dependencies: { "@vitejs/plugin-react": "^4.3.4", vite: "^6.0.5", react: "^19.0.0", "react-dom": "^19.0.0" },
          devDependencies: {}
        }, null, 2));
        zip.file("react-source/vite.config.js",
          'import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n'
        );
        zip.file("react-source/README.txt",
          "React source starter. Install Node.js, run npm install, then npm run dev. Edit src/App.jsx to customize your React website.\n"
        );
      }

      zip.file("README.txt",
        `${website.name}\n\nWebsite exported from AI Creation Universe.\nOpen index.html to view your website.\n\nThe source folder contains editable custom HTML, CSS and JavaScript. If a React component was added, the react-source folder contains a Vite React starter project.\n\nContact forms send messages to the AI Creation Universe contact service and require the website owner's inbox to be activated first. The exported form contains the public Website ID only; never put your private Owner Key in public files.`
      );
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slugify(website.name)}-website.zip`;
      a.click();
      // Delay cleanup so the browser can finish opening the generated ZIP download.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Website ZIP exported successfully.");
    } catch (error) {
      setMessage("ZIP export failed: " + error.message);
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !activeSection) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      event.target.value = "";
      return setMessage("Choose a PNG, JPG, WebP or GIF image.");
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      return setMessage("Original image must be smaller than 5 MB.");
    }

    setMessage("Optimizing image for fast loading and cloud storage...");
    try {
      let outputBlob = file;
      if (file.type !== "image/gif") {
        const objectUrl = URL.createObjectURL(file);
        try {
          const image = new Image();
          const imageLoaded = new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error("Image could not be decoded."));
          });
          image.src = objectUrl;
          await imageLoaded;
          const drawScaled = (maxDimension) => {
            const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Image optimization is unavailable in this browser.");
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            return canvas;
          };
          let canvas = drawScaled(1400);
          outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.78));
          if (!outputBlob) outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.76));
          if (!outputBlob) throw new Error("Image could not be compressed.");
          if (outputBlob.size > 300 * 1024) {
            canvas = drawScaled(1000);
            outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.64));
            if (!outputBlob) outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.62));
          }
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      } else if (file.size > 300 * 1024) {
        throw new Error("Animated GIFs must be smaller than 300 KB. Use an optimized GIF.");
      }

      if (!outputBlob || outputBlob.size > 300 * 1024) {
        throw new Error("Image is still too large after optimization. Choose a smaller image.");
      }
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Image upload failed. Please try again."));
        reader.readAsDataURL(outputBlob);
      });
      if (typeof dataUrl !== "string" || !safeImageSource(dataUrl)) {
        throw new Error("Optimized image format is not supported.");
      }
      const field = activeSection.type === "hero" ? "heroBackgroundImage" : "image";
      const embeddedImageBytes = website.pages.reduce((total, page) =>
        total + (page.sections || []).reduce((pageTotal, section) =>
          pageTotal + ["image", "heroBackgroundImage"].reduce((sectionTotal, imageField) => {
            const source = section[imageField];
            return sectionTotal + (typeof source === "string" && source.startsWith("data:image/") ? source.length : 0);
          }, 0), 0), 0);
      const previousImage = typeof activeSection[field] === "string" && activeSection[field].startsWith("data:image/")
        ? activeSection[field].length : 0;
      if (embeddedImageBytes - previousImage + dataUrl.length > 900000) {
        throw new Error("Keep all uploaded images in this project under 900 KB total for reliable Cloud Save. Use image URLs for additional images.");
      }
      updateSection(activeSection.id, { [field]: dataUrl });
      setMessage(`Image optimized to ${Math.round(outputBlob.size / 1024)} KB and added to the selected section.`);
    } catch (error) {
      setMessage(error.message || "Image upload failed. Please try another image.");
    } finally {
      event.target.value = "";
    }
  };

  const updateItem = (index, value) => {
    if (!activeSection || index < 0 || index >= (activeSection.items || []).length) return;
    const items = [...(activeSection.items || [])];
    items[index] = value;
    updateSection(activeSection.id, { items });
  };

  const duplicateItem = (index) => {
    if (!activeSection) return;
    const items = [...(activeSection.items || [])];
    if (items.length >= 12) return setMessage("Maximum 12 items per section.");
    if (index < 0 || index >= items.length) return;
    items.splice(index + 1, 0, items[index]);
    updateSection(activeSection.id, { items });
    setMessage("Item duplicated successfully.");
  };

  const previewPage = (page) => {
    const theme = website.theme;
    return (
      <div style={{ background: theme.background, color: theme.text, fontFamily: theme.font, fontSize: (theme.bodyFontSize || 18) + "px", minHeight: 400 }}>
        <header style={{ padding: 14, background: website.headerFooter?.headerBackgroundColor || theme.surface, color: website.headerFooter?.headerTextColor || theme.text, display: "flex", flexWrap: "wrap", gap: 14,
          alignItems: "center", justifyContent: website.headerFooter?.layout === "centered" ? "center" : "space-between",
          flexDirection: website.headerFooter?.layout === "centered" ? "column" : "row",
          position: website.headerFooter?.sticky ? "sticky" : "relative", top: 0, zIndex: 5 }}>
          {website.headerFooter?.showBrand !== false && <strong>{website.headerFooter?.brandText || website.name}</strong>}
          {website.headerFooter?.showNavigation !== false && <nav aria-label="Main navigation" style={{
            display: "flex", flexWrap: "wrap", gap: (website.headerFooter?.navGap || 20), justifyContent: website.headerFooter?.navAlignment === "left" ? "flex-start" : website.headerFooter?.navAlignment === "center" ? "center" : "flex-end"
          }}>
            {website.pages.map(p => <button key={p.id} onClick={() => setActivePageId(p.id)}
              style={{ border: 0, borderBottom: website.headerFooter?.navStyle === "underline" ? "2px solid currentColor" : "0", borderRadius: website.headerFooter?.navStyle === "pills" ? 999 : 0, padding: website.headerFooter?.navStyle === "pills" ? "8px 13px" : "6px 2px", background: website.headerFooter?.navStyle === "pills" ? "rgba(127,127,127,.13)" : "transparent", color: website.headerFooter?.headerTextColor || theme.text, cursor: "pointer" }}>{p.title}</button>)}
          </nav>}
        </header>
        {page.sections.map(section => (
          <section key={section.id} onClick={() => setActiveSectionId(section.id)}
            style={{
              position: "relative", overflow: "hidden",
              padding: section.type === "hero" ? "clamp(72px, 11vw, 140px) 24px" : (theme.sectionSpacing || 65) + "px 7%",
              minHeight: section.type === "hero" ? 360 : undefined,
              display: section.type === "hero" ? "flex" : "block",
              flexDirection: "column", alignItems: "center", justifyContent: "center",
              textAlign: "center", cursor: "pointer",
              backgroundColor: section.type === "hero" ? theme.accent : "transparent",
              backgroundImage: section.type === "hero" && (section.heroBackgroundImage || section.image)
                ? `linear-gradient(110deg,rgba(5,9,18,.82),rgba(5,9,18,.48)),url("${section.heroBackgroundImage || section.image}")`
                : undefined,
              backgroundSize: "cover", backgroundPosition: "center",
              color: section.type === "hero" ? "#fff" : theme.text,
              border: activeSectionId === section.id ? "2px solid #f59e0b" : "2px solid transparent"
            }}>
            {section.type === "hero" ? (
              <div style={{ width: "min(100%, 900px)", position: "relative", zIndex: 1 }}>
                {section.title && <h1 style={{ fontFamily: theme.headingFont || theme.font, fontSize: "clamp(34px, 6vw, 64px)", lineHeight: 1.08, textShadow: "0 3px 18px #0008" }}>{section.title}</h1>}
                {section.subtitle && <p style={{ fontSize: "clamp(15px, 2vw, 20px)", textShadow: "0 2px 12px #0008" }}>{section.subtitle}</p>}
                {section.buttonText && <button style={{ background: "#fff", color: "#172033", border: 0, padding: "13px 24px", borderRadius: 8, fontWeight: 800 }}>{section.buttonText}</button>}
              </div>
            ) : (
              <>
                {section.image && <img src={section.image} alt={section.imageAlt || section.title || ""} style={{ maxWidth: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 10 }} />}
                {section.title && <h2 style={{ fontFamily: theme.headingFont || theme.font }}>{section.title}</h2>}
                {section.subtitle && <p>{section.subtitle}</p>}
                {section.content && <p style={{ whiteSpace: "pre-wrap" }}>{section.content}</p>}
                {section.items?.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, width: "100%", maxWidth: 1000, margin: "18px auto" }}>
                    {section.items.map((item, i) => {
                      const fields = String(item).split("|").map(part => part.trim());
                      return (
                        <article key={i} style={{ background: theme.surface, padding: 18, borderRadius: 10, border: section.type === "products" ? `1px solid ${theme.accent}55` : "1px solid transparent", textAlign: "left" }}>
                          {["products", "blog"].includes(section.type) && <small style={{ color: theme.accent, fontWeight: 800 }}>{section.type === "products" ? `PRODUCT ${i + 1}` : `ARTICLE ${i + 1}`}</small>}
                          <h3 style={{ margin: "8px 0" }}>{fields[0] || `Item ${i + 1}`}</h3>
                          {section.type === "products" && fields[1] && <strong style={{ display: "block", color: theme.accent, fontSize: 19 }}>{fields[1]}</strong>}
                          {section.type === "products" && fields[3] && <del style={{ display: "block", color: "#64748b", fontSize: 13 }}>{fields[3]}</del>}
                          {(section.type === "blog" ? fields.slice(1) : [fields[2]]).filter(Boolean).join(" | ") && <p style={{ margin: "8px 0 0", fontSize: 14 }}>{(section.type === "blog" ? fields.slice(1) : [fields[2]]).filter(Boolean).join(" | ")}</p>}
                          {section.type === "products" && fields[4] && <a href={safeLinkTarget(fields[4], "#contact")} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 12, padding: "8px 12px", borderRadius: 7, background: theme.accent, color: "#fff", textDecoration: "none", fontWeight: 700 }}>{fields[5] || "View Product"}</a>}
                        </article>
                      );
                    })}
                  </div>
                )}
                {section.buttonText && !["contact", "form", "footer"].includes(section.type) && <button style={{ background: theme.accent, color: "white", border: 0, padding: "10px 18px", borderRadius: 7 }}>{section.buttonText}</button>}
              </>
            )}
            {(section.type === "contact" || section.type === "form") && (
              <form onSubmit={async e => {
                e.preventDefault();
                const form = e.currentTarget;
                const button = form.querySelector('button[type="submit"]');
                const status = form.querySelector('[role="status"]');
                const values = Object.fromEntries(new FormData(form).entries());
                button.disabled = true; status.textContent = "Sending...";
                try {
                  const response = await fetch("/api/contact-submit", {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=UTF-8" },
                    body: JSON.stringify(values)
                  });
                  const result = await response.json().catch(() => ({}));
                  if (!response.ok || !result.success) throw new Error(result.error || "Message could not be sent.");
                  form.reset(); status.textContent = "Message sent successfully.";
                } catch (error) { status.textContent = error.message || "Please try again later."; }
                finally { button.disabled = false; }
              }}
                onClick={e => e.stopPropagation()}
                style={{ maxWidth: 400, margin: "15px auto", display: "grid", gap: 10, textAlign: "left" }}>
                <input type="hidden" name="projectId" value={website.projectId} />
                <label>Your name<input name="name" required maxLength="100" aria-label="Your name" placeholder="Your name" /></label>
                <label>Email address<input name="email" required type="email" maxLength="254" aria-label="Email address" placeholder="Email address" /></label>
                <label>Your message<textarea name="message" required maxLength="5000" aria-label="Your message" placeholder="Your message" /></label>
                <label aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>Leave empty<input name="website" tabIndex="-1" autoComplete="off" /></label>
                <button type="submit">{section.buttonText || "Send Message"}</button><p role="status" aria-live="polite"></p>
              </form>
            )}
          </section>
        ))}
        {website.headerFooter?.showFooter !== false && <footer style={{ padding: 24, textAlign: "center", background: website.headerFooter?.footerBackgroundColor || theme.surface, color: website.headerFooter?.footerTextColor || theme.text }}>
          {website.headerFooter?.footerText || ("© 2026 " + website.name + ". All rights reserved.")}
        </footer>}
      </div>
    );
  };

  const inputStyle = {
    width: "100%", padding: "12px 14px", border: "1px solid #94a3b8",
    borderRadius: 9, margin: "7px 0 14px", boxSizing: "border-box",
    background: "#ffffff", color: "#111827", fontSize: 16, lineHeight: 1.45,
    minHeight: 46
  };
  const buttonStyle = {
    padding: "11px 14px", border: "1px solid #cbd5e1",
    borderRadius: 9, background: "#fff", color: "#111827", cursor: "pointer",
    fontSize: 15, fontWeight: 600, minHeight: 44
  };

  return (
    <div className="website-studio-workspace" style={{ padding: 16, color: "#f8fafc", maxWidth: 1500, margin: "auto", width: "100%", boxSizing: "border-box" }}>
      <style>{`
        .website-studio-workspace, .website-studio-workspace * { box-sizing: border-box; }
        .website-studio-workspace h2, .website-studio-workspace h3,
        .website-studio-workspace h4, .website-studio-workspace label,
        .website-studio-workspace small, .website-studio-workspace p {
          color: #f8fafc;
        }
        .website-studio-workspace h3 { font-size: 20px; line-height: 1.3; font-weight: 800; margin: 14px 0 12px; }
        .website-studio-workspace label { display: block; font-size: 15px; font-weight: 700; margin: 10px 0 4px; }
        .website-studio-workspace input, .website-studio-workspace textarea,
        .website-studio-workspace select { font-size: 16px; color: #111827; background: #fff; }
        .website-studio-workspace button { touch-action: manipulation; }
        .website-studio-workspace .studio-panel { min-width: 0; width: 100%; padding: 18px; border: 1px solid #64748b; border-radius: 14px; background: rgba(15,23,42,.96); }
        .website-studio-workspace .studio-columns { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 18px; align-items: start; }
        .website-studio-workspace .studio-section-row { display: flex; gap: 8px; margin-bottom: 8px; align-items: stretch; }
        .website-studio-workspace .studio-section-row button { min-width: 44px; }
        .website-studio-workspace .studio-section-row .studio-section-name { flex: 1; min-width: 0; white-space: normal; overflow-wrap: anywhere; text-align: left; }
        @media (max-width: 900px) {
          .website-studio-workspace { padding: 12px !important; }
          .website-studio-workspace .studio-columns { grid-template-columns: minmax(0,1fr) !important; }
          .website-studio-workspace .studio-panel { padding: 16px; }
          .website-studio-workspace h2 { font-size: 24px; }
          .website-studio-workspace h3 { font-size: 21px; }
        }
      `}</style>
      <section className="ws-studio-intro">
        <div className="ws-studio-intro-copy">
          <span className="ws-studio-eyebrow">AI CREATION UNIVERSE / WEBSITE STUDIO</span>
          <h1>Build a complete website. <em>Your way.</em></h1>
          <p>Generate with AI, design every page, edit each section, preview every screen size, and publish when your site is ready.</p>
          <div className="ws-studio-capabilities">
            <span>✦ AI generation</span><span>◇ Visual editing</span><span>▣ Responsive preview</span><span>↗ Publish & export</span>
          </div>
        </div>
        <div className="ws-studio-intro-art" aria-hidden="true"><div className="ws-studio-orbit"></div><div className="ws-studio-window"><div></div><i></i><i></i><i></i><b></b></div><span>LIVE BUILDER</span></div>
      </section>
      <div className="ws-studio-toolbar" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 18 }}>
        <button style={buttonStyle} onClick={onBack}>← Back</button>
        <h2 style={{ margin: 0, flex: 1 }}>Website Studio</h2>
        <button style={buttonStyle} onClick={undoWebsiteChange} disabled={!undoStack.length} title="Undo last website change">↶ Undo</button>
        <button style={buttonStyle} onClick={redoWebsiteChange} disabled={!redoStack.length} title="Redo undone website change">↷ Redo</button>
        <button style={buttonStyle} onClick={saveProject}>Save Local</button>
        <button style={buttonStyle} onClick={loadProject}>Load Local</button>
        <button style={buttonStyle} onClick={() => { refreshSavedProjects(); setShowProjects(true); }}>My Projects</button>
        <button style={buttonStyle} onClick={saveCloudProject} disabled={cloudLoading}>{cloudLoading ? "Cloud..." : "Save to Cloud"}</button>
        <button style={buttonStyle} onClick={loadCloudProject} disabled={cloudLoading}>Load from Cloud</button>
        <button style={buttonStyle} onClick={loadCloudHistory} disabled={cloudLoading}>Cloud Versions</button>
        <button style={buttonStyle} onClick={() => { const next = !showHistory; setShowHistory(next); if (next) loadVersionHistory(); }}>Local History</button>
        <button style={buttonStyle} onClick={downloadProjectJSON} title="Exports a private backup that includes the Owner Key">Export Private JSON</button>
        <button style={buttonStyle} onClick={() => importRef.current?.click()}>Import JSON</button>
        <button style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff" }} onClick={exportWebsite}>Export Website ZIP</button>
        <button style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={publishWebsite} disabled={cloudLoading}>{cloudLoading ? "Publishing..." : "Publish / Update Website"}</button>
        <button style={buttonStyle} onClick={runWebsiteAudit}>Pre-publish Quality Check</button>
        <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importProject} />
      </div>

      {message && <div style={{ padding: 10, background: "#eef2ff", borderRadius: 8, marginBottom: 12 }}>{message}</div>}
      {showQualityReport && <div className="studio-panel" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0 }}>Pre-publish Quality Check</h3>
          <button style={buttonStyle} onClick={() => setShowQualityReport(false)}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>This automated check covers common SEO and accessibility issues; it does not replace real-device or browser testing.</p>
        {qualityReport.map((item, index) => (
          <div key={index} style={{ padding: 9, marginTop: 7, border: "1px solid #64748b", borderRadius: 8 }}>
            <strong>{item.level.toUpperCase()}</strong> · {item.location}<p style={{ margin: "4px 0 0", fontSize: 13 }}>{item.message}</p>
          </div>
        ))}
      </div>}
      {publishedUrl && <div className="studio-panel" style={{ marginBottom: 14 }}>
        <p style={{ margin: "0 0 12px", overflowWrap: "anywhere" }}>Published website: <a href={publishedUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#7dd3fc" }}>{publishedUrl}</a></p>
        <label>Custom Domain</label>
        <input style={inputStyle} value={customDomainInput} onChange={e => setCustomDomainInput(e.target.value)}
          placeholder="www.example.com or example.com" />
        <button style={buttonStyle} onClick={addCustomDomain} disabled={cloudLoading || !customDomainInput.trim()}>
          {cloudLoading ? "Connecting..." : "Connect Custom Domain"}
        </button>
        {customDomainResult && <div style={{ marginTop: 10, fontSize: 13 }}>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>
            <button style={buttonStyle} onClick={() => refreshCustomDomain("status")} disabled={cloudLoading}>Check DNS Status</button>
            <button style={buttonStyle} onClick={() => refreshCustomDomain("retry")} disabled={cloudLoading}>Retry Verification</button>
          </div>
          <p>Domain: <strong>{customDomainResult.domain}</strong> · Status: <strong>{customDomainResult.status}</strong></p>
          {customDomainResult.validation?.status && <p>DNS validation: <strong>{customDomainResult.validation.status}</strong></p>}
          {customDomainResult.verification?.status && <p>Domain verification: <strong>{customDomainResult.verification.status}</strong></p>}
          {customDomainResult.validation?.error_message && <p>Validation detail: {customDomainResult.validation.error_message}</p>}
          {customDomainResult.verification?.error_message && <p>Verification detail: {customDomainResult.verification.error_message}</p>}
          <p>For a subdomain, create this DNS record: CNAME <strong>{customDomainResult.domain}</strong> → <strong>{customDomainResult.cnameTarget}</strong>.</p>
          <p>For an apex/root domain (example.com), add the domain as a Cloudflare zone and point its nameservers to Cloudflare. Follow any TXT/HTTP validation shown here. Cloudflare activates HTTPS after verification.</p>
          {customDomainResult.validation?.txt_name && <p>TXT name: <strong>{customDomainResult.validation.txt_name}</strong><br />TXT value: <strong>{customDomainResult.validation.txt_value}</strong></p>}
          <p>HTTPS certificate activates after Cloudflare verifies the domain and DNS.</p>
          <p>After the domain status becomes active, click Publish / Update Website once more so each page's canonical URL and sitemap use your custom domain.</p>
        </div>}
      </div>}

      {showProjects && <div className="studio-panel" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0 }}>My Saved Projects</h3>
          <button style={buttonStyle} onClick={() => setShowProjects(false)}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>These are saved on this device. Each project can also be saved to Cloud using its private Owner Key.</p>
        {savedProjects.length ? savedProjects.map(entry => (
          <div key={entry.name} style={{ padding: 10, marginTop: 8, border: "1px solid #64748b", borderRadius: 9 }}>
            <strong>{entry.name}</strong>
            <p style={{ margin: "4px 0 8px", fontSize: 13 }}>{entry.project?.name || "Website"} · {entry.project?.pages?.length || 0} page(s) {entry.project?.publishedUrl ? "· Published" : ""}</p>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <button style={buttonStyle} onClick={() => openSavedProject(entry.name)}>Open</button>
              <button style={buttonStyle} onClick={() => renameSavedProject(entry.name)}>Rename</button>
              <button style={buttonStyle} onClick={() => duplicateSavedProject(entry.name)}>Duplicate</button>
              <button style={buttonStyle} onClick={() => deleteSavedProject(entry.name)}>Delete Local</button>
            </div>
          </div>
        )) : <p style={{ fontSize: 13 }}>No local projects saved yet. Use Save Local to create one.</p>}
      </div>}

      {showCloudHistory && <div className="studio-panel" style={{ marginBottom: 18 }}>
        <h3>Cloud Version History</h3>
        <p style={{ fontSize: 13 }}>Up to 20 cloud snapshots are retained for this Website ID. Restore creates a new current version.</p>
        {cloudHistory.length ? cloudHistory.map(entry => (
          <div key={entry.version} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 9, borderBottom: "1px solid #475569" }}>
            <span>Version {entry.version} · {entry.savedAt ? new Date(entry.savedAt).toLocaleString() : ""}</span>
            <button style={buttonStyle} onClick={() => restoreCloudVersion(entry.version)} disabled={cloudLoading}>Restore</button>
          </div>
        )) : <p style={{ fontSize: 13 }}>No cloud versions found. Save this project to cloud first.</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <button style={buttonStyle} onClick={renameCloudProject} disabled={cloudLoading}>Rename Cloud Project</button>
          <button style={buttonStyle} onClick={duplicateCloudProject} disabled={cloudLoading}>Duplicate Cloud Project</button>
          <button style={buttonStyle} onClick={deleteCloudProject} disabled={cloudLoading}>Delete Cloud Project</button>
          <button style={buttonStyle} onClick={() => setShowCloudHistory(false)}>Close</button>
        </div>
      </div>}

      {showHistory && <div className="studio-panel" style={{ marginBottom: 18 }}>
        <h3>Local Version History</h3>
        <p style={{ fontSize: 13 }}>Up to five saved snapshots are kept on this device. Cloud snapshots are available separately under Cloud Version History.</p>
        {versionHistory.length ? versionHistory.map(entry => (
          <div key={entry.version + "-" + entry.savedAt} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 9, borderBottom: "1px solid #475569" }}>
            <span>Version {entry.version} · {entry.savedAt ? new Date(entry.savedAt).toLocaleString() : ""}</span>
            <button style={buttonStyle} onClick={() => restoreHistoryVersion(entry)}>Restore</button>
          </div>
        )) : <p style={{ fontSize: 13 }}>No saved versions yet. Save the project to create a version snapshot.</p>}
      </div>}

      <div className="studio-panel" style={{ marginBottom: 18 }}>
        <h3>🔐 Website Owner Inbox</h3>
        <p style={{ fontSize: 13 }}>हर website का अलग private Owner Key होता है। Save to Cloud करने पर Owner Inbox अपने-आप activate हो जाता है। Private JSON backup सुरक्षित रखें। Owner Key public HTML या Website ZIP में शामिल नहीं किया जाएगा।</p>
        <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>Website ID: {website.projectId}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {!inboxActivated && <button style={buttonStyle} onClick={activateOwnerInbox}>Activate Owner Inbox</button>}
          <button style={buttonStyle} onClick={loadOwnerInbox} disabled={inboxLoading}>{inboxLoading ? "Loading..." : "Refresh Inbox"}</button>
          <button style={buttonStyle} onClick={downloadPrivateBackup}>Download Private Backup</button>
          <button style={buttonStyle} onClick={copyOwnerKey}>Copy Owner Key</button>
          <button style={buttonStyle} onClick={() => setOwnerKeyVisible(v => !v)}>{ownerKeyVisible ? "Hide Key" : "Show Key"}</button>
        </div>
        {ownerKeyVisible && <p style={{ padding: 10, background: "#fff", color: "#111827", overflowWrap: "anywhere", borderRadius: 8 }}>{website.ownerKey}</p>}
        <p style={{ fontSize: 12, color: "#fbbf24" }}>महत्वपूर्ण: Owner Key खोने पर Inbox access वापस पाना संभव नहीं हो सकता। इसे private रखें। Cloud Save या Inbox activation के लिए D1 migration और binding सही होना जरूरी है।</p>
        {inboxMessages.length > 0 ? inboxMessages.map(item => (
          <div key={item.id} style={{ marginTop: 10, padding: 12, border: "1px solid #64748b", borderRadius: 8 }}>
            <strong>{item.name}</strong> · <a href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a>
            <p style={{ whiteSpace: "pre-wrap" }}>{item.message}</p>
            <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
          </div>
        )) : <p style={{ fontSize: 13 }}>अभी inbox में कोई message दिखाई नहीं दे रहा।</p>}
      </div>

      <div className="studio-panel" style={{ marginBottom: 14 }}>
        <h3 style={{ marginTop: 0 }}>Start from a Website Template</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} value={selectedTemplate}
            onChange={e => setSelectedTemplate(e.target.value)}>
            {WEBSITE_TEMPLATES.map(template => <option key={template.id} value={template.id}>{template.label}</option>)}
          </select>
          <button style={buttonStyle} onClick={applyTemplate}>Apply Template</button>
        </div>
        <p style={{ fontSize: 12, marginBottom: 0 }}>Choose a ready-made layout for a business, portfolio, restaurant, SaaS, blog, or store. Applying it replaces the current page content.</p>
      </div>

      <div className="studio-columns">
        <div className="studio-panel">
          <h3>AI Website Generator</h3>
          <input style={inputStyle} value={projectName} onChange={e => setProjectName(e.target.value)} placeholder="Project name for saving" />
          <textarea style={{ ...inputStyle, minHeight: 100 }} value={prompt}
            onChange={e => setPrompt(e.target.value)}
            placeholder="Describe your website. Example: Create a modern gaming website with Home, About, Services, Gallery and Contact pages..." />
          <button disabled={loading} style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff", width: "100%", opacity: loading ? .6 : 1 }}
            onClick={generateWebsite}>{loading ? "Generating..." : "✨ Generate Full Website with AI"}</button>
          <button disabled={loading} style={{ ...buttonStyle, width: "100%", marginTop: 8, opacity: loading ? .6 : 1 }}
            onClick={generateCodeWebsite}>{loading ? "Generating..." : "</> Generate HTML / CSS / JS / React Code"}</button>

          <hr />
          <h3>Pages Manager</h3>
          {website.pages.map(page => (
            <div key={page.id} style={{ display: "flex", gap: 5, marginBottom: 7, alignItems: "center" }}>
              <button style={{ ...buttonStyle, flex: 1, textAlign: "left", background: activePage?.id === page.id ? "#ede9fe" : "#fff" }}
                onClick={() => { setActivePageId(page.id); setActiveSectionId(null); }}>
                {page.title} <small>/{page.slug === "index" ? "" : page.slug}</small>
              </button>
              <button type="button" style={buttonStyle} title="Rename page" aria-label={`Rename page ${page.title}`} onClick={() => renamePage(page.id)}>✎</button>
              <button type="button" style={buttonStyle} title="Duplicate page" aria-label={`Duplicate page ${page.title}`} onClick={() => duplicatePage(page.id)}>⧉</button>
              <button type="button" style={buttonStyle} title="Delete page" aria-label={`Delete page ${page.title}`} onClick={() => deletePage(page.id)}>×</button>
            </div>
          ))}
          <button style={{ ...buttonStyle, width: "100%" }} onClick={addPage}>+ Add Page</button>

          <hr />
          <h3>Section Manager</h3>
          <select style={inputStyle} defaultValue="" onChange={e => { if (e.target.value) addSection(e.target.value); e.target.value = ""; }}>
            <option value="" disabled>+ Add a section</option>
            {SECTION_TYPES.map(type => <option key={type} value={type}>{type.toUpperCase()}</option>)}
          </select>
          {activePage?.sections.map((section, index) => (
            <div className="studio-section-row" key={section.id} draggable
              onDragStart={e => e.dataTransfer.setData("section-index", String(index))}
              onDragOver={e => e.preventDefault()}
              onDrop={e => onSectionDrop(e, index)}
              style={{}}>
              <button className="studio-section-name" style={{ ...buttonStyle, background: activeSectionId === section.id ? "#ede9fe" : "#fff" }}
                onClick={() => setActiveSectionId(section.id)}>
                ⠿ {section.type}: {section.title || "Untitled"}
              </button>
              <button type="button" style={buttonStyle} title="Move section up" aria-label={`Move ${section.type} section up`} disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button>
              <button type="button" style={buttonStyle} title="Move section down" aria-label={`Move ${section.type} section down`} disabled={index === activePage.sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>
              <button style={buttonStyle} title="Duplicate section" aria-label="Duplicate section"
                disabled={activePage.sections.length >= 20}
                onClick={() => duplicateSection(section.id)}>⧉</button>
              <button type="button" style={buttonStyle} title="Delete section" aria-label={`Delete ${section.type} section`} onClick={() => removeSection(section.id)}>×</button>
            </div>
          ))}
          <small>Sections को ऊपर/नीचे खिसकाएँ या drag करके क्रम बदलें।</small>
        </div>

        <div className="studio-live-editor" style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, minWidth: 0 }}>
          <div className="ws-editor-heading"><span className="ws-studio-eyebrow">DESIGN WORKSPACE</span><h3>Live Editor</h3><p>Edit the selected page and section. Changes update your preview.</p></div>
          <label>Website Name</label>
          <input style={inputStyle} value={website.name} onChange={e => updateWebsite({ name: e.target.value })} />

          {activePage && <>
            <label>Page Name</label>
            <input style={inputStyle} value={activePage.title}
              onChange={e => updatePage(activePage.id, { title: e.target.value })} />
          </>}

          {activeSection ? <>
            <hr />
            <h3>Edit Selected Section</h3>
            <label>Section Type</label>
            <select style={inputStyle} value={activeSection.type}
              onChange={e => updateSection(activeSection.id, { type: e.target.value })}>
              {SECTION_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
            <label>Heading / Title</label>
            <input style={inputStyle} value={activeSection.title || ""}
              onChange={e => updateSection(activeSection.id, { title: e.target.value })} />
            <label>Subtitle</label>
            <textarea style={inputStyle} value={activeSection.subtitle || ""}
              onChange={e => updateSection(activeSection.id, { subtitle: e.target.value })} />
            <label>Content</label>
            <textarea style={{ ...inputStyle, minHeight: 100 }} value={activeSection.content || ""}
              onChange={e => updateSection(activeSection.id, { content: e.target.value })} />
            {activeSection.type !== "footer" && <>
              <label>{["contact", "form"].includes(activeSection.type) ? "Submit Button Text" : "Button Text"}</label>
              <input style={inputStyle} value={activeSection.buttonText || ""}
                onChange={e => updateSection(activeSection.id, { buttonText: e.target.value })} />
              {!["contact", "form"].includes(activeSection.type) && <>
                <label>Button Link (optional)</label>
                <input style={inputStyle} value={activeSection.buttonUrl || ""}
                  onChange={e => updateSection(activeSection.id, { buttonUrl: e.target.value.slice(0, 2048) })}
                  placeholder="#contact, ./about.html, https://example.com, mailto:you@example.com" />
              </>}
            </>}
            <div style={{ margin: "14px 0", padding: 14, border: "2px solid #6c5ce7", borderRadius: 12, background: "#f5f3ff" }}>
              <h4 style={{ margin: "0 0 8px", color: "#4c1d95" }}>
                {activeSection.type === "hero" ? "🖼️ HERO BACKGROUND IMAGE" : "🖼️ SECTION IMAGE"}
              </h4>
              <p style={{ margin: "0 0 10px", fontSize: 13, color: "#4b5563" }}>
                {activeSection.type === "hero"
                  ? "Upload the large background photo for your website's hero banner."
                  : "Upload an image for this section."}
              </p>
              <input
                ref={imageRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={uploadImage}
                style={{ ...inputStyle, padding: 10, background: "#fff", border: "1px solid #8b5cf6" }}
              />
              {(activeSection.type === "hero" ? activeSection.heroBackgroundImage || activeSection.image : activeSection.image) && (
                <>
                  <img
                    src={activeSection.type === "hero" ? activeSection.heroBackgroundImage || activeSection.image : activeSection.image}
                    alt="Selected section background preview"
                    style={{ display: "block", width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 8, margin: "8px 0" }}
                  />
                  <button type="button" style={buttonStyle} aria-label="Remove section image" onClick={() => updateSection(activeSection.id, activeSection.type === "hero"
                    ? { heroBackgroundImage: "", image: "" }
                    : { image: "" })}>Remove Image</button>
                </>
              )}
              {activeSection.type !== "hero" && activeSection.image && <>
                <label>Image Alt Text (Accessibility)</label>
                <input style={inputStyle} value={activeSection.imageAlt || ""}
                  onChange={e => updateSection(activeSection.id, { imageAlt: e.target.value.slice(0, 300) })}
                  placeholder="Describe what this image shows" />
                <small style={{ color: "#6b7280" }}>Describe the image for screen readers and accessibility.</small>
              </>}
              {imageStatus === "checking" && <p style={{ fontSize: 12, color: "#64748b" }}>Checking image load...</p>}
              {imageStatus === "ready" && <p role="status" style={{ fontSize: 12, color: "#16a34a" }}>Image loaded successfully.</p>}
              {imageStatus === "error" && <p role="alert" style={{ fontSize: 12, color: "#dc2626" }}>Image could not load. Please choose another image.</p>}
              <small style={{ color: "#6b7280" }}>PNG, JPG, WebP or GIF · Original file up to 5 MB; optimized output up to 300 KB</small>
            </div>
            <h4>{activeSection.type === "products" ? "Products (Name | Price | Description | Compare-at Price | CTA URL | CTA Label)" : activeSection.type === "blog" ? "Articles (Title | Summary | Optional details)" : "Items / Cards"}</h4>
            {["products", "blog"].includes(activeSection.type) && <small style={{ display: "block", marginBottom: 10, color: "#64748b" }}>{activeSection.type === "products" ? "Example: Classic T-Shirt | ₹799 | Soft cotton, available in multiple sizes | ₹999 | https://example.com/product | Buy Now" : "Example: How to Start a Blog | A beginner-friendly guide to publishing your first article."}</small>}
            {(activeSection.items || []).map((item, index) => (
              <div key={index} style={{ display: "flex", gap: 5, alignItems: "center" }}>
                <input style={inputStyle} value={item} onChange={e => updateItem(index, e.target.value)} />
                <button type="button" style={buttonStyle} title="Duplicate item" aria-label={`Duplicate item ${index + 1}`} disabled={(activeSection.items || []).length >= 12} onClick={() => duplicateItem(index)}>⧉</button>
                <button type="button" style={buttonStyle} title="Remove item" aria-label={`Remove item ${index + 1}`} onClick={() => updateSection(activeSection.id, { items: activeSection.items.filter((_, i) => i !== index) })}>×</button>
              </div>
            ))}
            <button style={buttonStyle} disabled={(activeSection.items || []).length >= 12} onClick={() => updateSection(activeSection.id, { items: [...(activeSection.items || []), "New item"] })}>+ Add Item</button>
            {(activeSection.items || []).length >= 12 && <small>Maximum 12 items per section.</small>}
          </> : <p>Select a section from the Section Manager to edit it.</p>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowHeaderFooter(!showHeaderFooter)}>▤ Global Header & Footer Builder</button>
          {showHeaderFooter && <div style={{ marginTop: 12, padding: 12, border: "1px solid #cbd5e1", borderRadius: 10 }}>
            <h4 style={{ marginTop: 0 }}>Global Header</h4>
            <label><input type="checkbox" checked={website.headerFooter?.showBrand !== false} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, showBrand: e.target.checked } })} /> Show brand / logo text</label>
            <label>Brand / Logo Text</label>
            <input style={inputStyle} maxLength={100} value={website.headerFooter?.brandText || website.name} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, brandText: e.target.value } })} />
            <label>Navigation Layout</label>
            <select style={inputStyle} value={website.headerFooter?.layout || "standard"} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, layout: e.target.value } })}>
              <option value="standard">Brand left · Menu right</option>
              <option value="centered">Centered brand and menu</option>
              <option value="minimal">Minimal header</option>
            </select>
            <label><input type="checkbox" checked={website.headerFooter?.showNavigation !== false} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, showNavigation: e.target.checked } })} /> Show page navigation</label>
            <label>Navigation Alignment</label>
            <select style={inputStyle} value={website.headerFooter?.navAlignment || "right"} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, navAlignment: e.target.value } })}>
              <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
            </select>
            <label>Navigation Link Style</label>
            <select style={inputStyle} value={website.headerFooter?.navStyle || "plain"} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, navStyle: e.target.value } })}>
              <option value="plain">Plain Links</option><option value="pills">Rounded Pills</option><option value="underline">Underline on Hover</option>
            </select>
            <label>Navigation Spacing ({website.headerFooter?.navGap || 20}px)</label>
            <input type="range" min="4" max="48" step="2" value={website.headerFooter?.navGap || 20} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, navGap: Number(e.target.value) } })} style={{ width: "100%" }} />
            <label><input type="checkbox" checked={website.headerFooter?.sticky === true} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, sticky: e.target.checked } })} /> Sticky header while scrolling</label>
            <label>Header Background Color</label>
            <input type="color" value={website.headerFooter?.headerBackgroundColor || website.theme.surface} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, headerBackgroundColor: e.target.value } })} style={{ display: "block", width: "100%", height: 40 }} />
            <label>Header Text Color</label>
            <input type="color" value={website.headerFooter?.headerTextColor || website.theme.text} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, headerTextColor: e.target.value } })} style={{ display: "block", width: "100%", height: 40 }} />
            <hr />
            <h4>Global Footer</h4>
            <label><input type="checkbox" checked={website.headerFooter?.showFooter !== false} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, showFooter: e.target.checked } })} /> Show footer on every page</label>
            <label>Footer Text</label>
            <textarea style={inputStyle} maxLength={500} value={website.headerFooter?.footerText || ""} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, footerText: e.target.value } })} placeholder="© 2026 Your Brand. All rights reserved." />
            <label>Footer Background Color</label>
            <input type="color" value={website.headerFooter?.footerBackgroundColor || website.theme.surface} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, footerBackgroundColor: e.target.value } })} style={{ display: "block", width: "100%", height: 40 }} />
            <label>Footer Text Color</label>
            <input type="color" value={website.headerFooter?.footerTextColor || website.theme.text} onChange={e => updateWebsite({ headerFooter: { ...website.headerFooter, footerTextColor: e.target.value } })} style={{ display: "block", width: "100%", height: 40 }} />
            <small style={{ color: "#64748b" }}>Global settings are saved with the project and included in rendered preview, ZIP export and published pages.</small>
          </div>}
          <hr />
          <button style={buttonStyle} onClick={() => setShowTheme(!showTheme)}>🎨 Theme Settings</button>
          {showTheme && <div style={{ marginTop: 12 }}>
            {["background", "surface", "text", "accent"].map(key => (
              <label key={key} style={{ display: "block", marginBottom: 10 }}>
                {key.toUpperCase()}
                <input type="color" value={website.theme[key] || "#ffffff"}
                  onChange={e => updateWebsite({ theme: { ...website.theme, [key]: e.target.value } })}
                  style={{ display: "block", width: "100%", height: 38 }} />
              </label>
            ))}
            <label>Font Family</label>
            <select style={inputStyle} value={website.theme.font}
              onChange={e => updateWebsite({ theme: { ...website.theme, font: e.target.value } })}>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'Trebuchet MS', sans-serif">Trebuchet</option>
              <option value="Verdana, sans-serif">Verdana</option>
            </select>
            <label>Heading Font</label>
            <select style={inputStyle} value={website.theme.headingFont || website.theme.font} onChange={e => updateWebsite({ theme: { ...website.theme, headingFont: e.target.value } })}>
              <option value="Arial, sans-serif">Arial</option><option value="Georgia, serif">Georgia</option><option value="'Trebuchet MS', sans-serif">Trebuchet</option><option value="Verdana, sans-serif">Verdana</option>
            </select>
            <label>Body Font Size ({website.theme.bodyFontSize || 18}px)</label>
            <input type="range" min="14" max="22" value={website.theme.bodyFontSize || 18} onChange={e => updateWebsite({ theme: { ...website.theme, bodyFontSize: Number(e.target.value) } })} style={{ width: "100%" }} />
            <label>Section Spacing ({website.theme.sectionSpacing || 65}px)</label>
            <input type="range" min="32" max="100" step="4" value={website.theme.sectionSpacing || 65} onChange={e => updateWebsite({ theme: { ...website.theme, sectionSpacing: Number(e.target.value) } })} style={{ width: "100%" }} />
          </div>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowSEO(!showSEO)}>🔎 SEO Settings</button>
          {showSEO && <div style={{ marginTop: 12 }}>
            <label>SEO Title</label>
            <input style={inputStyle} value={website.seo.title}
              onChange={e => updateWebsite({ seo: { ...website.seo, title: e.target.value } })} />
            <label>SEO Description</label>
            <textarea style={inputStyle} value={website.seo.description}
              onChange={e => updateWebsite({ seo: { ...website.seo, description: e.target.value } })} />
            <label>Website Language</label>
            <select style={inputStyle} value={website.seo.language || "en"}
              onChange={e => updateWebsite({ seo: { ...website.seo, language: e.target.value } })}>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi (India)</option>
            </select>
          </div>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowCode(!showCode)}>{"</>"} Advanced Code Editor</button>
          {showCode && <div style={{ marginTop: 12 }}>
            <p style={{ fontSize: 13 }}>Custom HTML, CSS and JavaScript are included in the live HTML preview and exported website. React component code is exported separately as a Vite starter source file.</p>
            <label>Custom HTML</label>
            <textarea style={{ ...inputStyle, minHeight: 180, fontFamily: "monospace" }}
              value={website.customCode?.html || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), html: e.target.value } })}
              placeholder="<section><h2>My custom section</h2></section>" />
            <label>Custom CSS</label>
            <textarea style={{ ...inputStyle, minHeight: 160, fontFamily: "monospace" }}
              value={website.customCode?.css || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), css: e.target.value } })}
              placeholder=".my-section { padding: 40px; }" />
            <label>Custom JavaScript</label>
            <textarea style={{ ...inputStyle, minHeight: 160, fontFamily: "monospace" }}
              value={website.customCode?.js || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), js: e.target.value } })}
              placeholder="document.addEventListener('DOMContentLoaded', () => { console.log('Website ready'); });" />
            <label>React Component (JSX)</label>
            <textarea style={{ ...inputStyle, minHeight: 180, fontFamily: "monospace" }}
              value={website.customCode?.react || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), react: e.target.value } })}
              placeholder="export default function App() { return <main><h1>Hello world</h1></main>; }" />
          </div>}
        </div>
      </div>

      <div className="studio-preview-panel" style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, marginTop: 18 }}>
        <div className="ws-preview-heading" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
          <div><span className="ws-studio-eyebrow">REAL-TIME RESPONSIVE PREVIEW</span><h3 style={{ margin: "5px 0 0", flex: 1 }}>Live Website Preview</h3></div>
          <button style={{ ...buttonStyle, background: previewMode === "visual" ? "#ede9fe" : "#fff" }}
            onClick={() => setPreviewMode("visual")}>Visual Editor</button>
          <button style={{ ...buttonStyle, background: previewMode === "rendered" ? "#ede9fe" : "#fff" }}
            onClick={() => setPreviewMode("rendered")}>Rendered Website</button>
          {["desktop", "tablet", "mobile"].map(size => (
            <button key={size} style={{ ...buttonStyle, background: device === size ? "#ede9fe" : "#fff" }}
              onClick={() => setDevice(size)}>{size}</button>
          ))}
        </div>
        {previewMode === "visual" ? (
          <div style={{
            margin: "auto", width: device === "mobile" ? "375px" : device === "tablet" ? "768px" : "100%",
            maxWidth: "100%", border: "1px solid #aaa", borderRadius: 8, overflow: "auto"
          }}>
            {activePage && previewPage(activePage)}
          </div>
        ) : (
          <iframe
            title="Rendered website preview"
            sandbox="allow-scripts allow-forms"
            referrerPolicy="no-referrer"
            srcDoc={activePage ? makePageHTML(website, activePage) : ""}
            style={{
              display: "block", margin: "auto",
              width: device === "mobile" ? "375px" : device === "tablet" ? "768px" : "100%",
              maxWidth: "100%", height: 650, border: "1px solid #aaa", borderRadius: 8,
              background: "#fff"
            }}
          />
        )}
        <p style={{ fontSize: 12, opacity: .7 }}>
          Preview mode: select a page or section to edit. Export ZIP creates standalone HTML pages and shared navigation.
        </p>
      </div>
    </div>
  );
}
