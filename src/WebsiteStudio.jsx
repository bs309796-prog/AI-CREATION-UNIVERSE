import { getPlatformAuthHeaders } from "./platform-auth-client.js";
import { createWebsiteProjectId, createWebsiteOwnerKey } from "./studio/website-project-identity.js";
import { serializeWebsiteProjectBackup, parseWebsiteProjectBackup, MAX_WEBSITE_PROJECT_BACKUP_BYTES } from "./studio/website-project-backup.js";
import { getOwnerCredential, hasOwnerCredential, setOwnerCredential } from "./studio/owner-credential-vault.js";
import { normalizeCloudProjectDirectory, upsertCloudProjectDirectory } from "./studio/cloud-project-directory.js";
import { verifyAndCacheOwnerCredential } from "./studio/owner-credential-session.js";
import { loadCloudProjectWithSessionCredential } from "./studio/cloud-project-session-load.js";
import { toggleWebsiteStudioSectionSelection, removeWebsiteStudioSectionFromSelection } from "./studio/section-selection.js";
import { normalizeBoundedIntegerDraft } from "./studio/bounded-number.js";
import { recordWebsiteHistoryChange, resetWebsiteHistory, undoWebsiteHistory, redoWebsiteHistory, getWebsiteHistoryShortcut } from "./studio/website-history.js";

import React, { useState, useEffect, useMemo, useRef } from "react";
import JSZip from "jszip";
import { getContactSubmitUrl, safeLinkTarget } from "./studio/website-links.js";
import { safePublishedUrl } from "./studio/website-urls.js";
import { safeSupabasePublicKey } from "./studio/website-api-integrations.js";
import { csvCell } from "./studio/csv.js";
import { normalizeSectionDesign } from "./studio/section-design.js";
import { normalizeWebsiteDesignTokens } from "./studio/design-tokens.js";
import { createReusableComponentPackage, parseReusableComponentPackage } from "./studio/reusable-component-package.js";
import { attachReusableComponentLink, updateWebsiteLinkedComponent, removeReusableComponentAndDetach, detachReusableComponentInstance, createUniqueReusableComponentId, createUniqueSectionId, createUniquePageId } from "./studio/reusable-component-links.js";
import { auditCustomHtmlAccessibility, findSectionsMissingImageAltText } from "./studio/accessibility-audit.js";
import { countUnbundledAssetReferences, countUnbundledNavigationReferences, countUnbundledStylesheetReferences, countUnbundledCssReferences, countRemovedSrcsetReferences, sanitizeImportedHtmlDocument, buildStandaloneHtmlImportWarnings } from "./studio/html-import.js";
import { buildWebsiteStructuredData } from "./studio/structured-data.js";
import { REDUCED_MOTION_CSS, KEYBOARD_FOCUS_CSS } from "./studio/accessibility-css.js";
import { safeImageSource, validateImageUploadFile, getScaledImageDimensions } from "./studio/website-images.js";
import { MAX_CUSTOM_FONT_FILE_BYTES, MAX_CUSTOM_FONT_COUNT, MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS, getEmbeddedFontByteLength, validateCustomFontFile } from "./studio/website-fonts.js";
import { renderWebsiteMediaMarkup } from "./studio/website-media-markup.js";
import { normalizeMediaFolders, normalizeMediaMetadataAssignments, normalizeMediaLibraryAssets, addMediaAsset, stableMediaId, restoreImportedMediaRights, safeVideoUrl, safeAudioUrl, safeVideoCaptionsUrl, canReuseEmbeddedImage, getEmbeddedImagePayloadSize, collectWebsiteMediaAssets, searchMediaAssets, listMediaFolders, updateMediaFolderAssignment, updateMediaAssetMetadataInWebsite, removeMediaAssetFromWebsite, pruneMediaFolderAssignments, pruneMediaMetadataAssignments, buildMediaRightsManifest, buildExportedMediaRightsManifest, normalizeImportedMediaRightsManifest } from "./studio/media-library.js";
import { normalizeWebsiteLanguage, WEBSITE_LANGUAGES } from "./studio/website-language.js";
import { triggerBlobDownload } from "./studio/zip-download.js";
import { normalizeWebsitePages, normalizeReusableComponents, WEBSITE_SECTION_TYPES, slugifyPortablePath as slugify, uniqueWebsitePageSlug as uniquePageSlug } from "./studio/website-normalization.js";
import { getWebsitePageFileName, getWebsitePageHref, getWebsitePageSitemapPath } from "./studio/website-routing.js";
import { buildOfflineWebsitePageHTML } from "./studio/offline-website-navigation.js";
import { reorderSectionById } from "./studio/section-reorder.js";
import { classifyWebsiteStudioFeedback, getWebsiteStudioRecoveryGuidance } from "./studio/feedback.js";
import { restoreCurrentWebsite, persistCurrentWebsite, flushCurrentWebsiteBeforeSwitch, isValidLocalWebsiteProject, scheduleCurrentWebsiteAutosave, attachCurrentWebsiteFlush, appendLocalVersionSnapshot, stripOwnerKeyFromPersistedProject, stripOwnerKeysFromLocalVersionHistory } from "./studio/website-autosave.js";
import { filterBlogPosts } from "./studio/blog-admin.js";
import { prepareWebsiteZipImport, prepareWebsiteFolderImport } from "./studio/zip-import.js";
import { prepareBlogPostPayload } from "./studio/blog-post-validation.js";
import { filterStoreOrders, STORE_ORDER_FILTER_STATUSES, buildStoreOrdersCsv, buildStoreProductsCsv, filterStoreProducts, STORE_PRODUCT_FILTER_STATUSES, filterStoreCategories, buildStoreCategoriesCsv } from "./studio/store-admin.js";
import { createWebsiteStudioDiagnostics, observeWebsiteStudioPerformance, buildWebsiteStudioDiagnosticReport, WEBSITE_STUDIO_PERFORMANCE_BUDGETS, getWebsiteStudioPerformanceBudgetStatus } from "./studio/performance-diagnostics.js";
import { PROMPT_LIBRARY_STORAGE_KEY, PROMPT_HISTORY_RETENTION_OPTIONS, createEmptyPromptLibrary, normalizePromptLibrary, recordPromptHistoryEntry, setPromptHistoryEnabled, setPromptHistoryRetention, clearPromptHistory, saveReusablePrompt, removeReusablePrompt } from "./studio/prompt-library.js";

const SECTION_TYPES = WEBSITE_SECTION_TYPES;

const makeId = () => Math.random().toString(36).slice(2, 10);
const makeProjectId = createWebsiteProjectId;
const makeOwnerKey = createWebsiteOwnerKey;

function renderBlogInlinePreview(source) {
  const value = String(source || "");
  const pattern = /(\*\*.+?\*\*|\*[^*]+?\*|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;
  const output = [];
  let offset = 0, match, index = 0;
  while ((match = pattern.exec(value))) {
    if (match.index > offset) output.push(value.slice(offset, match.index));
    const token = match[0], key = "inline-" + index++;
    if (token.startsWith("**")) output.push(React.createElement("strong", { key }, token.slice(2, -2)));
    else if (token.startsWith("*") && !token.startsWith("![")) output.push(React.createElement("em", { key }, token.slice(1, -1)));
    else {
      const split = token.indexOf("](");
      const label = token.startsWith("![") ? token.slice(2, split) : token.slice(1, split);
      const destination = token.slice(split + 2, -1);
      try {
        const url = new URL(destination, globalThis.location?.href || "https://preview.invalid/");
        if (token.startsWith("![")) {
          if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
            output.push(React.createElement("img", { key, src: url.href, alt: label, loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", style: { maxWidth: "100%", height: "auto", borderRadius: 8 } }));
          } else output.push(token);
        } else if ((url.protocol === "https:" && !url.username && !url.password) ||
          (destination.startsWith("/") && !destination.startsWith("//") && url.origin === (globalThis.location?.origin || "https://preview.invalid")) ||
          destination.startsWith("#")) {
          const external = url.protocol === "https:" && url.origin !== (globalThis.location?.origin || "https://preview.invalid");
          output.push(React.createElement("a", { key, href: destination, target: external ? "_blank" : undefined, rel: external ? "noopener noreferrer" : undefined }, label));
        } else output.push(token);
      } catch { output.push(token); }
    }
    offset = match.index + token.length;
  }
  if (offset < value.length) output.push(value.slice(offset));
  return output;
}

export function renderBlogMarkdownPreview(markdown) {
  const lines = String(markdown || "").split(/\r?\n/);
  const blocks = [];
  let paragraph = [], list = null, code = [], inCode = false;
  const fence = String.fromCharCode(96).repeat(3);
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(React.createElement("p", { key: "p-" + blocks.length, style: { whiteSpace: "pre-wrap" } }, renderBlogInlinePreview(paragraph.join(" "))));
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      const Tag = list.type;
      blocks.push(React.createElement(Tag, { key: "list-" + blocks.length }, list.items.map((item, i) => React.createElement("li", { key: i }, renderBlogInlinePreview(item)))));
      list = null;
    }
  };
  for (const line of lines) {
    if (line.trim().startsWith(fence)) {
      flushParagraph(); flushList();
      if (inCode) {
        blocks.push(React.createElement("pre", { key: "code-" + blocks.length, style: { overflowX: "auto", padding: 10, borderRadius: 8, background: "rgba(100,116,139,.12)" } }, React.createElement("code", null, code.join("\n"))));
        code = [];
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) { code.push(line); continue; }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph(); flushList();
      const Tag = "h" + heading[1].length;
      blocks.push(React.createElement(Tag, { key: "h-" + blocks.length }, renderBlogInlinePreview(heading[2])));
    } else if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      flushParagraph();
      const ordered = /^\s*\d+\.\s+/.test(line), type = ordered ? "ol" : "ul";
      if (!list || list.type !== type) { flushList(); list = { type, items: [] }; }
      list.items.push(line.replace(/^\s*(?:[-*]|\d+\.)\s+/, ""));
    } else if (/^>\s?/.test(line)) {
      flushParagraph(); flushList();
      blocks.push(React.createElement("blockquote", { key: "q-" + blocks.length }, renderBlogInlinePreview(line.replace(/^>\s?/, ""))));
    } else if (line.trim() === "---") {
      flushParagraph(); flushList(); blocks.push(React.createElement("hr", { key: "hr-" + blocks.length }));
    } else if (!line.trim()) {
      flushParagraph(); flushList();
    } else {
      flushList(); paragraph.push(line);
    }
  }
  flushParagraph(); flushList();
  if (inCode && code.length) blocks.push(React.createElement("pre", { key: "code-" + blocks.length }, React.createElement("code", null, code.join("\n"))));
  return blocks.length ? blocks : [React.createElement("p", { key: "empty", style: { opacity: .65 } }, "Your article preview will appear here as you write.")];
}

const safeThemeColor = (value, fallback) =>
  typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;

function normalizeCustomFonts(value) {
  if (!Array.isArray(value)) return [];
  const fonts = [];
  const usedIds = new Set();
  const usedNames = new Set();
  let totalBytes = 0;
  for (const font of value.slice(0, MAX_CUSTOM_FONT_COUNT)) {
    if (!font || typeof font !== "object" || typeof font.dataUrl !== "string") continue;
    const match = font.dataUrl.match(/^data:font\/(woff2|woff|ttf|otf);base64,([A-Za-z0-9+/]+={0,2})$/);
    const embeddedBytes = getEmbeddedFontByteLength(font.dataUrl);
    if (!match || embeddedBytes === null || embeddedBytes > MAX_CUSTOM_FONT_FILE_BYTES ||
        font.dataUrl.length > MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS ||
        totalBytes + font.dataUrl.length > MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS) continue;
    const name = String(font.name || "Custom Font").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, " ").slice(0, 48);
    if (!name || usedNames.has(name.toLowerCase())) continue;
    let id = /^[A-Za-z0-9_-]{1,80}$/.test(String(font.id || "")) && !usedIds.has(String(font.id))
      ? String(font.id)
      : makeId();
    while (usedIds.has(id)) id = makeId();
    usedIds.add(id);
    usedNames.add(name.toLowerCase());
    fonts.push({
      id,
      name,
      format: ({ woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" })[match[1]],
      dataUrl: font.dataUrl
    });
    totalBytes += font.dataUrl.length;
  }
  return fonts;
}

const safeFontFamily = (value, customFonts = []) => {
  const allowed = [
    "Arial, sans-serif",
    "Georgia, serif",
    "'Trebuchet MS', sans-serif",
    "Verdana, sans-serif"
  ];
  if (allowed.includes(value)) return value;
  return customFonts.some(font => value === `"${font.name}", sans-serif`)
    ? value
    : "Arial, sans-serif";
};

function buildCustomFontFaceCSS(customFonts = []) {
  return normalizeCustomFonts(customFonts).map(font =>
    `@font-face{font-family:"${font.name}";src:url("${font.dataUrl}") format("${font.format}");font-display:swap}`
  ).join("\n");
}

const starterWebsite = (createIdentity = true) => ({
  // Generate a private identity only when a genuinely new project is created.
  // Normalizing/importing an existing project must never mint replacement credentials.
  projectId: createIdentity ? makeProjectId() : "",
  ownerKey: createIdentity ? makeOwnerKey() : "",
  name: "My Website",
  header: { brandText: "", showBrand: true, showNavigation: true, sticky: false },
  footer: { text: "", show: true },
  integrations: { supabase: { url: "", anonKey: "" }, rest: { baseUrl: "" } },
  theme: {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7",
    font: "Arial, sans-serif",
    headingFont: "Arial, sans-serif",
    bodyFontSize: 18,
    sectionSpacing: 65,
    designTokens: normalizeWebsiteDesignTokens({}, { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#6c5ce7", bodyFontSize: 18, sectionSpacing: 65 })
  },
  seo: {
    title: "My Website",
    description: "Welcome to my website.",
    language: "en",
    faviconUrl: ""
  },
  customCode: { html: "", css: "", js: "", react: "" },
  customFonts: [],
  mediaLibraryAssets: [],
  mediaFolders: {},
  mediaMetadata: {},
  reusableComponents: [],
  publishedUrl: "",
  hostingProvider: "pages",
  customDomain: null,
  pages: [{
    id: makeId(),
    title: "Home",
    slug: "index",
    seoTitle: "",
    seoDescription: "",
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
      { type: "faq", title: "Frequently Asked Questions", items: ["How do I get started? Explore the product and contact our team for guidance.", "Can I change plans? Contact our team to discuss available options."] },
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
    id: "news", label: "News / Magazine", name: "News Publication",
    theme: { background: "#ffffff", surface: "#f1f5f9", text: "#172033", accent: "#b91c1c", font: "Arial, sans-serif" },
    seo: { title: "News Publication", description: "Latest stories, reporting, analysis, and updates.", language: "en" },
    sections: [
      { type: "hero", title: "The Stories That Matter", subtitle: "Independent reporting, useful context, and thoughtful coverage of the latest developments.", buttonText: "Explore Headlines" },
      { type: "stats", title: "Our Coverage", items: ["Breaking updates", "In-depth explainers", "Local voices and perspectives"] },
      { type: "gallery", title: "Featured Stories", items: ["Top story of the day", "Latest analysis and opinion", "People making a difference"] },
      { type: "features", title: "Explore Our Sections", items: ["World and national news", "Business and technology", "Culture, science and community"] },
      { type: "about", title: "About the Publication", content: "Explain your editorial mission, reporting standards, corrections policy, and how readers can contact the newsroom." },
      { type: "contact", title: "Contact the Newsroom", content: "Send news tips, corrections, feedback, or questions to the editorial team." }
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
      { type: "contact", title: "Need Help Choosing?", content: "Ask us about products, availability, or product details." }
    ]
  },
  {
    id: "gaming", label: "Gaming / Esports", name: "Gaming Community",
    theme: { background: "#080d1b", surface: "#141d35", text: "#f8fafc", accent: "#22d3ee", font: "Arial, sans-serif" },
    seo: { title: "Gaming and Esports Community", description: "A home for competitive gaming, community events, teams, and updates.", language: "en" },
    sections: [
      { type: "hero", title: "Enter the Arena", subtitle: "Discover tournaments, meet your squad, follow the latest community events, and level up together.", buttonText: "Join the Community", buttonUrl: "#contact" },
      { type: "features", title: "Built for Every Player", items: ["Community tournaments", "Team and player spotlights", "Guides, updates, and events"] },
      { type: "stats", title: "The Community at a Glance", items: ["Weekly community events", "Open team recruitment", "Players of every skill level"] },
      { type: "gallery", title: "Moments from the Arena", items: ["Tournament highlights", "Team showcases", "Community game nights"] },
      { type: "team", title: "Meet the Squad", items: ["Team Captain", "Community Manager", "Tournament Organizer"] },
      { type: "faq", title: "Player FAQ", items: ["How can I join? Send a message through the contact form.", "Can new players participate? Community events can welcome players of different skill levels."] },
      { type: "contact", title: "Join the Next Match", content: "Tell us your player name, favourite game, and how you would like to participate." }
    ]
  }
];

function normalizeSharedDomain(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const hostname = String(value.domain || "").trim().toLowerCase().replace(/\.$/, "");
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname)) return null;
  const cleanRecord = record => {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
    return {
      type: String(record.type || "txt").slice(0, 20),
      name: String(record.name || "").slice(0, 253),
      value: String(record.value || "").slice(0, 500)
    };
  };
  return {
    domain: hostname,
    status: ["pending", "verified", "failed"].includes(value.status) ? value.status : "pending",
    tlsStatus: ["pending", "active", "failed"].includes(value.tlsStatus) ? value.tlsStatus : "pending",
    isPrimary: value.isPrimary === true,
    providerStatus: String(value.providerStatus || "").slice(0, 60),
    sslStatus: String(value.sslStatus || "").slice(0, 60),
    cnameTarget: String(value.cnameTarget || "").toLowerCase().slice(0, 253),
    ownershipVerification: cleanRecord(value.ownershipVerification),
    sslValidationRecords: Array.isArray(value.sslValidationRecords)
      ? value.sslValidationRecords.slice(0, 10).map(record => ({
          txt_name: String(record?.txt_name || "").slice(0, 253),
          txt_value: String(record?.txt_value || "").slice(0, 500),
          cname: String(record?.cname || "").slice(0, 253),
          cname_target: String(record?.cname_target || "").slice(0, 253),
          status: String(record?.status || "").slice(0, 40)
        }))
      : [],
    verificationErrors: Array.isArray(value.verificationErrors)
      ? value.verificationErrors.slice(0, 10).map(item => String(item).slice(0, 500))
      : [],
    sslErrors: Array.isArray(value.sslErrors)
      ? value.sslErrors.slice(0, 10).map(item => String(item?.message || item).slice(0, 500))
      : []
  };
}

function normalizeWebsite(input, identityFallback = null) {
  const base = starterWebsite(false);
  if (!input || typeof input !== "object") return base;
  const validProjectId = value => typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  const validOwnerKey = value => typeof value === "string" &&
    /^[A-Za-z0-9_-]{40,64}$/.test(value);

  const customFonts = normalizeCustomFonts(input.customFonts);
  const designTokens = normalizeWebsiteDesignTokens(input.theme?.designTokens, input.theme);
  const pages = normalizeWebsitePages(input.pages, {
    nextId: makeId,
    slugify,
    safeLinkTarget,
    safeImageSource,
    safeVideoUrl,
    safeAudioUrl,
    safeVideoCaptionsUrl,
    normalizeSectionDesign
  });
  const safePages = pages.length ? pages : base.pages;
  const reusableComponents = normalizeReusableComponents(input.reusableComponents, {
    nextId: makeId, slugify, safeLinkTarget, safeImageSource, safeVideoUrl, safeAudioUrl, safeVideoCaptionsUrl, normalizeSectionDesign
  });
  const mediaLibraryAssets = normalizeMediaLibraryAssets(input.mediaLibraryAssets);
  const mediaCatalog = collectWebsiteMediaAssets({
    pages: safePages,
    customFonts,
    mediaLibraryAssets,
    seo: { faviconUrl: safeImageSource(input.seo?.faviconUrl || "") },
    mediaFolders: input.mediaFolders,
    mediaMetadata: input.mediaMetadata
  });

  return {
    projectId: validProjectId(input.projectId) ? input.projectId : (validProjectId(identityFallback?.projectId) ? identityFallback.projectId : ""),
    ownerKey: validOwnerKey(input.ownerKey) ? input.ownerKey : (validOwnerKey(identityFallback?.ownerKey) ? identityFallback.ownerKey : ""),
    name: String(input.name || input.siteName || base.name).slice(0, 100),
    header: {
      brandText: String(input.header?.brandText ?? "").slice(0, 100),
      showBrand: input.header?.showBrand !== false,
      showNavigation: input.header?.showNavigation !== false,
      sticky: input.header?.sticky === true
    },
    footer: {
      text: String(input.footer?.text ?? "").slice(0, 300),
      show: input.footer?.show !== false
    },
    integrations: {
      supabase: {
        url: safePublicHttpsOrigin(input.integrations?.supabase?.url),
        anonKey: safeSupabasePublicKey(input.integrations?.supabase?.anonKey)
      },
      rest: { baseUrl: safePublicHttpsBase(input.integrations?.rest?.baseUrl) }
    },
    theme: {
      background: designTokens.colors.background,
      surface: designTokens.colors.surface,
      text: designTokens.colors.text,
      accent: designTokens.colors.accent,
      font: safeFontFamily(input.theme?.font, customFonts),
      headingFont: safeFontFamily(input.theme?.headingFont || input.theme?.font, customFonts),
      bodyFontSize: designTokens.typography.bodySize,
      sectionSpacing: designTokens.spacing.section,
      designTokens
    },
    customFonts,
    mediaLibraryAssets,
    mediaFolders: pruneMediaFolderAssignments(normalizeMediaFolders(input.mediaFolders), mediaCatalog),
    mediaMetadata: pruneMediaMetadataAssignments(normalizeMediaMetadataAssignments(input.mediaMetadata), mediaCatalog),
    importedMediaRightsManifest: normalizeImportedMediaRightsManifest(input.importedMediaRightsManifest),
    reusableComponents,
    seo: {
      title: String(input.seo?.title || base.seo.title).slice(0, 150),
      description: String(input.seo?.description || base.seo.description).slice(0, 300),
      language: normalizeWebsiteLanguage(input.seo?.language, base.seo.language),
      faviconUrl: safeImageSource(input.seo?.faviconUrl || "")
    },
    customCode: {
      html: typeof input.customCode?.html === "string" ? input.customCode.html.slice(0, 100000) : "",
      css: typeof input.customCode?.css === "string" ? input.customCode.css.slice(0, 100000) : "",
      js: typeof input.customCode?.js === "string" ? input.customCode.js.slice(0, 50000) : "",
      react: typeof input.customCode?.react === "string" ? input.customCode.react.slice(0, 100000) : ""
    },
    publishedUrl: safePublishedUrl(input.publishedUrl),
    hostingProvider: input.hostingProvider === "shared" ? "shared" : "pages",
    customDomain: input.customDomain && typeof input.customDomain === "object" ? input.customDomain : null,
    sharedDomain: normalizeSharedDomain(input.sharedDomain),
    pages: safePages
  };
}

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

function safePublicHttpsOrigin(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return "";
    return url.origin;
  } catch {
    return "";
  }
}

function safePublicHttpsBase(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

const safeScriptJSON = value => JSON.stringify(value)
  .replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

function getPagesProjectName(_siteName, projectId) {
  return `acu-site-${String(projectId).replace(/-/g, "").slice(0, 8)}`;
}

function buildSeoFiles(website, baseUrl) {
  const urls = website.pages.filter(page => page.noIndex !== true).map(page => {
    const path = getWebsitePageSitemapPath(page.slug);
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

function auditWebsite(website, { inboxActivated = false } = {}) {
  const findings = [];
  const add = (level, message, location = "Website") => findings.push({ level, message, location });
  try {
    const projectBytes = new TextEncoder().encode(JSON.stringify(website)).length;
    if (projectBytes > 1500 * 1024) {
      add("error", "This project is larger than the 1.5 MB Cloud Save limit. Reduce embedded images, icons, custom fonts or custom code before publishing.", "Project Size");
    } else if (projectBytes > 1350 * 1024) {
      add("warning", "This project is close to the 1.5 MB Cloud Save limit. Consider reducing embedded assets before adding more content.", "Project Size");
    }
  } catch {
    add("warning", "Project size could not be estimated. Verify Cloud Save before publishing.", "Project Size");
  }

  if (!website.seo?.title?.trim()) add("error", "Add an SEO title.", "SEO");
  else if (website.seo.title.trim().length > 60) add("warning", "Keep the SEO title near 60 characters where practical.", "SEO");
  if (!website.seo?.description?.trim()) add("error", "Add an SEO description.", "SEO");
  else if (website.seo.description.trim().length < 50 || website.seo.description.trim().length > 160) {
    add("warning", "Aim for an SEO description between 50 and 160 characters.", "SEO");
  }

  const textContrast = contrastRatio(website.theme?.text, website.theme?.background);
  if (textContrast !== null && textContrast < 4.5) add("warning", `Text/background contrast is ${textContrast.toFixed(2)}:1; aim for at least 4.5:1.`, "Accessibility");
  const buttonContrast = contrastRatio("#ffffff", website.theme?.accent);
  if (buttonContrast !== null && buttonContrast < 4.5) add("warning", `White text on the accent color has ${buttonContrast.toFixed(2)}:1 contrast.`, "Accessibility");

  const usedSlugs = new Set();
  const seenPageSeoTitles = new Set();
  const seenPageSeoDescriptions = new Set();
  let hasContactForms = false;
  website.pages.forEach((page, pageIndex) => {
    const pageLocation = page.title || `Page ${pageIndex + 1}`;
    if (!page.title?.trim()) add("warning", "Give this page a descriptive name.", `Page ${pageIndex + 1}`);
    const pageSeoTitle = String(page.seoTitle || (page.slug === "index"
      ? website.seo?.title || website.name
      : `${page.title} | ${website.name}`)).trim();
    const pageSeoDescription = String(page.seoDescription || website.seo?.description || "").trim();
    if (!pageSeoTitle) add("error", "Add an SEO title for this page.", pageLocation);
    else {
      if (pageSeoTitle.length > 60) add("warning", "Keep this page's SEO title near 60 characters where practical.", pageLocation);
      const titleKey = pageSeoTitle.toLowerCase();
      if (seenPageSeoTitles.has(titleKey)) add("warning", "This page shares its SEO title with another page. Give each page a unique title.", pageLocation);
      seenPageSeoTitles.add(titleKey);
    }
    if (!pageSeoDescription) add("error", "Add an SEO description for this page or a website-wide fallback.", pageLocation);
    else {
      if (pageSeoDescription.length < 50 || pageSeoDescription.length > 160) {
        add("warning", "Aim for this page's SEO description between 50 and 160 characters.", pageLocation);
      }
      const descriptionKey = pageSeoDescription.toLowerCase();
      if (seenPageSeoDescriptions.has(descriptionKey)) add("warning", "This page shares its SEO description with another page. Write a unique description.", pageLocation);
      seenPageSeoDescriptions.add(descriptionKey);
    }
    if (page.slug !== "index" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug || "")) {
      add("error", "This page URL slug is invalid. Use lowercase letters, numbers and hyphens.", page.title || `Page ${pageIndex + 1}`);
    }
    if (usedSlugs.has(page.slug)) add("error", "Two pages use the same URL slug.", page.title || `Page ${pageIndex + 1}`);
    usedSlugs.add(page.slug);

    if (!page.sections.length) add("warning", "Add at least one content section to this page.", page.title || `Page ${pageIndex + 1}`);
    const hasH1 = page.sections.some(section => section.type === "hero" && section.title?.trim()) ||
      /<h1\b/i.test(website.customCode?.html || "");
    if (!hasH1) add("warning", "Add a clear main heading (H1).", page.title || `Page ${pageIndex + 1}`);

    const hasContactSection = page.sections.some(section => section.type === "contact" || section.type === "form");
    if (hasContactSection) hasContactForms = true;
    page.sections.forEach(section => {
      const safeButtonUrl = safeLinkTarget(section.buttonUrl, "");
      if (!["contact", "form", "login", "register", "footer"].includes(section.type) && section.buttonText?.trim() && section.buttonUrl?.trim() && !safeButtonUrl) {
        add("warning", "This button link is not supported and will fall back to the contact section.", section.title || page.title);
      }
      if (!["contact", "form", "login", "register", "footer"].includes(section.type) && section.buttonText?.trim() && !safeButtonUrl && !hasContactSection) {
        add("warning", "This button defaults to #contact, but this page has no contact section. Add a contact section or set a supported button link.", section.title || page.title);
      }
      if (section.backgroundColor && section.textColor) {
        const sectionContrast = contrastRatio(section.textColor, section.backgroundColor);
        if (sectionContrast !== null && sectionContrast < 4.5) {
          add("warning", `Section text/background contrast is ${sectionContrast.toFixed(2)}:1; aim for at least 4.5:1.`, section.title || page.title);
        }
      }
    });
  });

  findSectionsMissingImageAltText(website.pages).forEach(finding => {
    add("warning", "Add descriptive alt text to this image.", finding.location);
  });

  if (hasContactForms && !inboxActivated) {
    add("warning", "Save this website to Cloud and activate its private Owner Inbox before publishing. Contact submissions are not delivered until the inbox is active.", "Contact Forms");
  }
  const hasAuthForms = website.pages.some(page =>
    page.sections.some(section => section.type === "login" || section.type === "register")
  );
  if (hasAuthForms && !(website.integrations?.supabase?.url && website.integrations?.supabase?.anonKey)) {
    add("error", "Login and registration sections require a Supabase Project URL and public publishable/anon key in Database & API Integrations. Configure Supabase Auth before publishing these forms.", "Login / Registration");
  }

  const customHTML = website.customCode?.html || "";
  const customCSS = website.customCode?.css || "";
  const customJS = website.customCode?.js || "";
  const customReact = website.customCode?.react || "";
  const customAccessibilityFindings = auditCustomHtmlAccessibility(customHTML);
  customAccessibilityFindings.forEach(finding => {
    add("warning", finding.message, "Accessibility / Custom HTML");
  });

  const customAnchors = [...customHTML.matchAll(/<a\b([^>]*)>/gi)];
  let invalidCustomLinks = 0;
  let unsafeBlankLinks = 0;
  for (const match of customAnchors) {
    const attributes = match[1] || "";
    const href = attributes.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (href && !safeLinkTarget(href, "")) invalidCustomLinks += 1;
    if (/\btarget\s*=\s*(["'])_blank\1/i.test(attributes) &&
        !/\brel\s*=\s*(["'])[^"']*\b(?:noopener|noreferrer)\b[^"']*\1/i.test(attributes)) {
      unsafeBlankLinks += 1;
    }
  }
  if (invalidCustomLinks) add("warning", `${invalidCustomLinks} custom HTML link(s) use unsupported or unsafe destinations.`, "Custom HTML");
  if (unsafeBlankLinks) add("warning", `${unsafeBlankLinks} custom HTML link(s) open a new tab without rel="noopener" or rel="noreferrer".`, "Custom HTML");
  if (/@import\s+(?:url\s*\()?\s*["']?https?:\/\//i.test(customCSS)) {
    add("info", "Custom CSS imports an external stylesheet. Verify its source, availability and privacy implications.", "Custom CSS");
  }
  if (/<form\b/i.test(customHTML)) {
    add("info", "Custom HTML forms are not automatically connected to Owner Inbox. Configure and secure your own backend endpoint.", "Custom HTML");
  }
  const customSource = `${customHTML}\n${customCSS}\n${customJS}\n${customReact}`;
  const publicWebsiteSource = JSON.stringify({
    name: website.name,
    seo: website.seo,
    header: website.header,
    footer: website.footer,
    theme: website.theme,
    integrations: website.integrations,
    customFonts: website.customFonts,
    pages: website.pages,
    customCode: website.customCode
  });
  if (website.ownerKey && publicWebsiteSource.includes(website.ownerKey)) {
    add("error", "Your private Website Owner Key appears in website content or custom code. Remove it before publishing; never place Owner Keys in public website files.", "Security");
  }
  const privateCredentialPatterns = [
    /\bAIza[0-9A-Za-z_-]{20,}\b/,
    /\bsk-[A-Za-z0-9_-]{20,}\b/,
    /\bsk_(?:live|test)_[A-Za-z0-9]{20,}\b/,
    /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\b(?:SUPABASE_)?SERVICE_ROLE_KEY\s*[:=]\s*["']?[^"'\s,;]{20,}/i,
    /\b(?:DATABASE_URL|POSTGRES_URL)\s*[:=]\s*["']?postgres(?:ql)?:\/\/[^\s"'@]+:[^\s"'@]+@/i,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/
  ];
  if (privateCredentialPatterns.some(pattern => pattern.test(publicWebsiteSource))) {
    add("error", "A private API/cloud credential appears in public website content. Remove it and store the credential in a secured server-side Worker secret.", "Security");
  }
  const possibleSecretPatterns = [
    /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|service[_-]?role|secret)\s*[:=]\s*["']?[^"'\s,;]{16,}/i,
    /[?&](?:api[_-]?key|client[_-]?secret|access[_-]?token)=([^&#\s]{16,})/i,
    /\bAuthorization\s*:\s*Bearer\s+[A-Za-z0-9._-]{20,}/i
  ];
  if (possibleSecretPatterns.some(pattern => pattern.test(publicWebsiteSource))) {
    add("warning", "A value labelled as an API key or access token may be private. Verify it is safe to expose; otherwise move it to a secured server-side Worker secret.", "Security");
  }
  if (/\beval\s*\(|new\s+Function\s*\(|document\.write\s*\(/i.test(customSource)) {
    add("warning", "Custom code contains dynamic code execution or document.write. Review it carefully before publishing.", "Custom Code");
  }
  if (/<script\b[^>]*\bsrc\s*=|<iframe\b|<object\b|<embed\b/i.test(customHTML)) {
    add("warning", "Custom HTML loads external scripts or embedded content. Verify every source and its trustworthiness.", "Custom HTML");
  }
  if (/\bon[a-z]+\s*=/i.test(customHTML)) {
    add("warning", "Custom HTML contains inline event handlers. Review their behavior and security before publishing.", "Custom HTML");
  }
  if (/\b(fetch|XMLHttpRequest|WebSocket)\b/i.test(customJS)) {
    add("info", "Custom JavaScript makes network requests. Verify endpoint, CORS, data handling and that no private secret is exposed.", "Custom Code");
  }
  if (customJS.trim() || customReact.trim()) add("info", "Review custom JavaScript/React source and test it on a controlled published staging site before public launch; custom JavaScript is disabled in the sandboxed preview.", "Custom Code");
  if (website.pages.length > 1) add("info", `Sitemap includes ${website.pages.length} pages.`, "SEO");

  const mediaAssets = collectWebsiteMediaAssets(website);
  const unverifiedRights = mediaAssets.filter(asset => ["unknown", "permission-pending", "client-provided"].includes(asset.rightsStatus));
  if (unverifiedRights.length) {
    add("warning", `${unverifiedRights.length} media asset(s) have unverified or pending usage rights. Confirm ownership/permission and record required attribution before publishing.`, "Media Rights");
  }
  const missingAttribution = mediaAssets.filter(asset => asset.rightsStatus.startsWith("cc-by") && !asset.attribution);
  if (missingAttribution.length) {
    add("error", `${missingAttribution.length} Creative Commons BY asset(s) are missing required creator attribution.`, "Media Rights");
  }
  const missingLicenseTerms = mediaAssets.filter(asset => asset.rightsStatus === "licensed" && !asset.licenseUrl);
  if (missingLicenseTerms.length) {
    add("warning", `${missingLicenseTerms.length} licensed asset(s) have no license terms URL recorded.`, "Media Rights");
  }
  const embeddedMediaChars = getEmbeddedImagePayloadSize(website);
  if (embeddedMediaChars > 900000) {
    add("error", "Embedded image data exceeds the 900 KB project media quota. Remove or optimize images before saving or publishing.", "Media Storage");
  }

  if (!findings.length) add("success", "No common SEO, accessibility or media-rights issues were detected.", "Website");
  return findings;
}

function sanitizePreviewCustomHTML(source) {
  const html = typeof source === "string" ? source : "";
  if (typeof DOMParser === "undefined") {
    return html
      .replace(/<script\b[^>]*>[\s\S]*?(?:<\/script\s*>|$)/gi, "")
      .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, "")
      .replace(/<(object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<(?:object|embed|base)\b[^>]*\/?>/gi, "")
      .replace(/<meta\b[^>]*\bhttp-equiv\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\s+(srcdoc|formaction|action|method|target)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/href\s*=\s*(["'])\s*(?:javascript:|data:|vbscript:|file:|blob:)[\s\S]*?\1/gi, "")
      .replace(/(?:src|xlink:href)\s*=\s*(["'])\s*(?:javascript:|data:text\/html|vbscript:|file:)[\s\S]*?\1/gi, "");
  }
  const parsed = new DOMParser().parseFromString(html, "text/html");
  parsed.querySelectorAll("script, iframe, object, embed, base, meta[http-equiv]").forEach(node => node.remove());
  parsed.querySelectorAll("form").forEach(form => {
    form.removeAttribute("action");
    form.removeAttribute("method");
    form.removeAttribute("target");
    form.setAttribute("data-acu-preview-form", "disabled");
    form.querySelectorAll("button:not([type]), button[type='submit'], input[type='submit']").forEach(control => {
      control.setAttribute("disabled", "disabled");
    });
  });
  parsed.querySelectorAll("*").forEach(node => {
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction" ||
          (name === "href" && /^(?:javascript:|data:|vbscript:|file:|blob:)/i.test(value)) ||
          ((name === "src" || name === "xlink:href") && /^(?:javascript:|data:text\/html|vbscript:|file:)/i.test(value))) {
        node.removeAttribute(attribute.name);
      }
    }
  });
  return parsed.body.innerHTML;
}

function buildPublicCatalogBootstrap(website, page, isPreviewDocument) {
  if (isPreviewDocument || !page.sections.some(section => ["products", "blog"].includes(section.type))) return "";
  const projectId = safeScriptJSON(website.projectId);
  const apiBase = safeScriptJSON(window.location.origin);
  return `<script>
(() => {
 const projectId = ${projectId};
 const apiBase = ${apiBase};
 const apiURL = path => new URL(path, apiBase).toString();
 const money = (minor, currency) => new Intl.NumberFormat(undefined, {style:"currency",currency:currency||"INR"}).format((Number(minor)||0)/100);
 const node = (tag, value, cls) => { const el=document.createElement(tag); if(cls)el.className=cls; el.textContent=value==null?"":String(value); return el; };
 const cart = new Map(); let settings={currency:"INR",shipping_fee_minor:0,cod_enabled:1,tax_rate_bps:0,tax_label:"Tax",tax_shipping_enabled:0,terms_url:"",privacy_policy_url:"",shipping_policy_url:"",returns_policy_url:""};
 let panel,toggle,itemsNode,totalNode,statusNode,form;
 function renderCart(){
  if(!panel)return;
  const submitButton=form?.querySelector("[data-cart-submit]");
  if(submitButton)submitButton.disabled=!cart.size||!settings.cod_enabled;
  toggle.textContent="Cart ("+[...cart.values()].reduce((n,x)=>n+x.quantity,0)+")";
  itemsNode.replaceChildren(); let subtotal=0;
  for(const [id,item] of cart){
   subtotal+=item.product.priceMinor*item.quantity;
   const row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #ddd";
   row.append(node("span",item.product.name));
   const decrease=node("button","−");decrease.type="button";decrease.setAttribute("aria-label","Decrease "+item.product.name+" quantity");decrease.disabled=item.quantity<=1;
   decrease.addEventListener("click",()=>{const current=cart.get(id);if(!current||current.quantity<=1)return;current.quantity-=1;renderCart();});
   const quantity=node("span",String(item.quantity),"cart-quantity");quantity.setAttribute("aria-live","polite");
   const increase=node("button","+");increase.type="button";increase.setAttribute("aria-label","Increase "+item.product.name+" quantity");increase.disabled=item.quantity>=20||(item.product.inventoryQuantity!=null&&item.quantity>=item.product.inventoryQuantity);
   increase.addEventListener("click",()=>{const current=cart.get(id);if(!current)return;if(current.quantity>=20){statusNode.textContent="Maximum quantity per product is 20.";return;}if(current.product.inventoryQuantity!=null&&current.quantity>=current.product.inventoryQuantity){statusNode.textContent="Not enough stock.";return;}current.quantity+=1;renderCart();});
   const remove=node("button","Remove");remove.type="button";remove.setAttribute("aria-label","Remove "+item.product.name+" from cart");remove.addEventListener("click",()=>{cart.delete(id);renderCart();});
   const price=node("strong",money(item.product.priceMinor*item.quantity,item.product.currency)+" ");
   const actions=document.createElement("span");actions.append(decrease,quantity,increase,price,remove);row.append(actions);itemsNode.append(row);
  }
  const shipping=Number(settings.shipping_fee_minor)||0,taxRate=Number(settings.tax_rate_bps)||0,taxBase=subtotal+(settings.tax_shipping_enabled?shipping:0),tax=Math.round(taxBase*taxRate/10000);
  totalNode.textContent="Estimated subtotal "+money(subtotal,settings.currency)+" · Shipping "+money(shipping,settings.currency)+" · "+(settings.tax_label||"Tax")+" "+money(tax,settings.currency)+" · Estimated total "+money(subtotal+shipping+tax,settings.currency)+". Final total is calculated by the server at checkout.";
 }
 function renderPolicyLinks(){
  if(!panel)return;
  const container=panel.querySelector("[data-cart-policies]");if(!container)return;
  container.replaceChildren();
  const links=[["Terms & Conditions",settings.terms_url],["Privacy Policy",settings.privacy_policy_url],["Shipping Policy",settings.shipping_policy_url],["Returns & Refunds",settings.returns_policy_url]].filter(([,href])=>typeof href==="string"&&href.trim());
  container.append(node("strong","Store policies"));
  if(!links.length){container.append(node("p","Store policies have not been configured by the owner."));return;}
  const list=document.createElement("div");list.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin:7px 0";
  for(const [label,href] of links){
   try{const url=new URL(href,window.location.href);if(url.protocol!=="https:"&&url.origin!==window.location.origin)continue;const link=node("a",label);link.href=href;if(url.origin!==window.location.origin){link.target="_blank";link.rel="noopener noreferrer";}list.append(link);}catch{}
  }
  container.append(list,node("p","Review the store policies before placing your order."));
 }
 function ensureCart(){
  if(panel)return;
  toggle=node("button","Cart (0)");toggle.type="button";toggle.style.cssText="position:fixed;right:18px;bottom:18px;z-index:9998;padding:13px 18px;border:0;border-radius:999px;background:#111827;color:#fff;font-weight:800;box-shadow:0 8px 28px #0003;cursor:pointer";
  panel=document.createElement("aside");panel.hidden=true;panel.style.cssText="position:fixed;right:16px;bottom:76px;z-index:9999;width:min(440px,calc(100vw - 32px));max-height:78vh;overflow:auto;padding:18px;background:#fff;color:#111827;border:1px solid #cbd5e1;border-radius:16px;box-shadow:0 18px 55px #0004;text-align:left";
  panel.innerHTML='<h2 style="margin:0 0 12px;color:#111827">Your Cart & Checkout</h2><div data-cart-items></div><p data-cart-total style="font-weight:800"></p><form data-cart-form style="display:grid;gap:9px"><label>Name<input name="name" required maxlength="120"></label><label>Email<input name="email" type="email" required maxlength="254"></label><label>Phone<input name="phone" type="tel" required maxlength="32"></label><label>Address<input name="line1" required maxlength="180"></label><label>City<input name="city" required maxlength="80"></label><label>State<input name="state" maxlength="80"></label><label>Postal code<input name="postalCode" required maxlength="20"></label><label>Country<input name="country" required maxlength="80"></label><label>Order note<textarea name="note" maxlength="500"></textarea></label><div data-cart-policies role="group" aria-label="Store policies"></div><label style="display:flex;gap:8px;align-items:flex-start;font-size:12px"><input name="marketingEmailConsent" type="checkbox" /> Optional: save my consent to receive product updates and offers by email when email delivery is available. This is not required to place an order.</label><button type="submit" data-cart-submit>Place Cash-on-Delivery Order</button></form><p data-cart-status role="status" aria-live="polite"></p>';
  itemsNode=panel.querySelector("[data-cart-items]");totalNode=panel.querySelector("[data-cart-total]");statusNode=panel.querySelector("[data-cart-status]");form=panel.querySelector("[data-cart-form]");renderPolicyLinks();
  toggle.addEventListener("click",()=>{panel.hidden=!panel.hidden;toggle.setAttribute("aria-expanded",String(!panel.hidden));});
  form.addEventListener("submit",async event=>{
   event.preventDefault();if(!cart.size){statusNode.textContent="Your cart is empty.";return;}
   const f=new FormData(form),button=form.querySelector("button[type=submit]");
   const customer={name:f.get("name"),email:f.get("email"),phone:f.get("phone")};
   const shippingAddress={line1:f.get("line1"),city:f.get("city"),state:f.get("state"),postalCode:f.get("postalCode"),country:f.get("country")};
   const orderItems=[...cart.values()].map(x=>({productId:x.product.id,quantity:x.quantity}));
   button.disabled=true;statusNode.textContent="Placing your order...";
   try{
    const response=await fetch(apiURL("/api/website-store?projectId="+encodeURIComponent(projectId)),{method:"POST",mode:"cors",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId,action:"place_order",paymentMethod:"cash_on_delivery",customer,shippingAddress,customerNote:f.get("note"),marketingEmailConsent:f.get("marketingEmailConsent")==="on",items:orderItems})});
    const data=await response.json().catch(()=>({}));if(!response.ok||!data.success)throw new Error(data.error||"Checkout could not be completed.");
    cart.clear();form.reset();statusNode.textContent="Order placed: "+data.order.orderNumber+". Server-calculated total: "+money(data.order.totalMinor,data.order.currency)+". Payment is due on delivery. Email confirmation is not sent because email delivery is not configured.";renderCart();
   }catch(error){statusNode.textContent=error.message||"Checkout could not be completed.";}
   finally{button.disabled=false;}
  });
  document.body.append(toggle,panel);renderCart();
 }
 async function loadProducts(){
  const roots=[...document.querySelectorAll('[data-acu-catalog="products"]')];if(!roots.length)return;
  try{
   const response=await fetch(apiURL("/api/website-store?projectId="+encodeURIComponent(projectId)),{mode:"cors",credentials:"omit"});
   const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"Store catalog unavailable.");
   settings=data.settings||settings;
   if(panel)renderPolicyLinks();
   for(const root of roots){
    root.replaceChildren();
    const toolbar=node("div","","storefront-toolbar");
    const search=document.createElement("input");search.type="search";search.placeholder="Search products";search.setAttribute("aria-label","Search products");
    const category=document.createElement("select");category.setAttribute("aria-label","Filter products by category");
    const all=node("option","All categories");all.value="";category.append(all);
    for(const item of data.categories||[]){const option=node("option",item.name);option.value=item.id;category.append(option);}
    toolbar.append(search,category);root.append(toolbar);
    const grid=node("div","","storefront-product-grid");root.append(grid);
    const status=node("p","","storefront-catalog-status");status.setAttribute("aria-live","polite");status.setAttribute("role","status");root.append(status);
    let requestVersion=0;
    const render=async()=>{
     const version=++requestVersion,params=new URLSearchParams({projectId});
     if(search.value.trim())params.set("search",search.value.trim());
     if(category.value)params.set("categoryId",category.value);
     status.textContent="Loading products...";
     try{
      const result=await fetch(apiURL("/api/website-store?"+params.toString()),{mode:"cors",credentials:"omit"});
      const catalog=await result.json();if(!result.ok||!catalog.success)throw new Error(catalog.error||"Store catalog unavailable.");
      if(version!==requestVersion)return;
      settings=catalog.settings||settings;renderPolicyLinks();
      const products=Array.isArray(catalog.products)?catalog.products:[];
      grid.replaceChildren();
      if(!products.length){status.textContent=(search.value.trim()||category.value)?"No products match your filters.":"No products are currently available.";return;}
      status.textContent=products.length+" product"+(products.length===1?"":"s");
      for(const product of products){
       const card=node("article","","product-card");
       if(product.imageUrl){const img=node("img");img.src=product.imageUrl;img.alt=product.name;img.loading="lazy";img.decoding="async";img.className="product-image";card.append(img);}
       const categoryName=(catalog.categories||data.categories||[]).find(item=>item.id===product.categoryId)?.name;
       card.append(node("span",categoryName||"PRODUCT","catalog-label"),node("h3",product.name),node("strong",money(product.priceMinor,product.currency),"catalog-price"));
       if(product.compareAtMinor!=null)card.append(node("del",money(product.compareAtMinor,product.currency),"catalog-compare-price"));
       if(product.description)card.append(node("p",product.description));
       if(product.inventoryQuantity!=null)card.append(node("small",product.inventoryQuantity+" in stock"));
       const add=node("button","Add to Cart","catalog-action");add.type="button";add.disabled=product.inventoryQuantity===0;
       add.addEventListener("click",()=>{const current=cart.get(product.id),quantity=(current?.quantity||0)+1;if(quantity>20){ensureCart();statusNode.textContent="Maximum quantity per product is 20.";return;}if(product.inventoryQuantity!=null&&quantity>product.inventoryQuantity){ensureCart();statusNode.textContent="Not enough stock.";return;}cart.set(product.id,{product,quantity});ensureCart();renderCart();});
       card.append(add);grid.append(card);
      }
     }catch(error){if(version!==requestVersion)return;grid.replaceChildren();status.textContent=error.message||"Store catalog unavailable.";root.setAttribute("data-acu-catalog-error",status.textContent);}
    };
    search.addEventListener("input",render);category.addEventListener("change",render);render();
   }
  }catch(error){roots.forEach(root=>{root.setAttribute("data-acu-catalog-error",error.message||"Store unavailable");const status=node("p",error.message||"Store catalog unavailable.","storefront-catalog-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");root.append(status);});}
 }
 function appendInline(parent,source){
  const value=String(source||""),pattern=/(\\*\\*.+?\\*\\*|\\*[^*]+?\\*|!\\[[^\\]]*\\]\\([^)]+\\)|\\[[^\\]]+\\]\\([^)]+\\))/g;
  let offset=0,match;
  while((match=pattern.exec(value))){
   if(match.index>offset)parent.append(document.createTextNode(value.slice(offset,match.index)));
   const token=match[0];
   if(token.startsWith("**")){const el=document.createElement("strong");el.textContent=token.slice(2,-2);parent.append(el);}
   else if(token.startsWith("*")&&!token.startsWith("![")){const el=document.createElement("em");el.textContent=token.slice(1,-1);parent.append(el);}
   else if(token.startsWith("![")){
    const split=token.indexOf("]("),alt=token.slice(2,split),destination=token.slice(split+2,-1);
    try{
     const url=new URL(destination,window.location.href);
     if(url.protocol==="https:"&&url.hostname&&!url.username&&!url.password){
      const img=document.createElement("img");img.src=url.href;img.alt=alt;img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";img.style.maxWidth="100%";img.style.height="auto";img.style.borderRadius="12px";parent.append(img);
     }else parent.append(document.createTextNode(token));
    }catch{parent.append(document.createTextNode(token));}
   }
   else{
    const split=token.indexOf("]("),label=token.slice(1,split),destination=token.slice(split+2,-1);
    try{
     const url=new URL(destination,window.location.href);
     if((url.protocol==="https:"&&!url.username&&!url.password)||((destination.startsWith("/")&&!destination.startsWith("//"))&&url.origin===window.location.origin)||destination.startsWith("#")){
      const link=document.createElement("a");link.href=destination;link.textContent=label;
      if(url.origin!==window.location.origin&&url.protocol==="https:"){link.target="_blank";link.rel="noopener noreferrer";}
      parent.append(link);
     }else parent.append(document.createTextNode(token));
    }catch{parent.append(document.createTextNode(token));}
   }
   offset=match.index+token.length;
  }
  if(offset<value.length)parent.append(document.createTextNode(value.slice(offset)));
 }
 function renderMarkdown(container,markdown){
  container.replaceChildren();
  let list=null,codeNode=null;
  const fence=String.fromCharCode(96).repeat(3);
  for(const line of String(markdown||"").split(String.fromCharCode(10))){
   if(line.trim().startsWith(fence)){
    list=null;
    if(codeNode){codeNode=null;}else{const pre=document.createElement("pre");codeNode=document.createElement("code");pre.append(codeNode);container.append(pre);}
    continue;
   }
   if(codeNode){codeNode.append(document.createTextNode(line+String.fromCharCode(10)));continue;}
   const headingLevel=line.startsWith("### ")?3:line.startsWith("## ")?2:line.startsWith("# ")?1:0;
   if(headingLevel){list=null;const heading=document.createElement("h"+headingLevel);appendInline(heading,line.slice(headingLevel+1).trim());container.append(heading);continue;}
   const unordered=line.startsWith("- ")||line.startsWith("* "),ordered=/^\\d+\\. /.test(line);
   if(unordered||ordered){
    const kind=ordered?"OL":"UL";
    if(!list||list.tagName!==kind){list=document.createElement(kind.toLowerCase());container.append(list);}
    const item=document.createElement("li");appendInline(item,ordered?line.replace(/^\\d+\\. /,""):line.slice(2));list.append(item);continue;
   }
   if(line.startsWith(">")){list=null;const quote=document.createElement("blockquote");appendInline(quote,line.slice(1).trim());container.append(quote);continue;}
   if(line.trim()==="---"){list=null;container.append(document.createElement("hr"));continue;}
   if(!line.trim()){list=null;continue;}
   list=null;const paragraph=document.createElement("p");appendInline(paragraph,line);container.append(paragraph);
  }
 }
 function setArticleMeta(post){
  document.title=(post.seoTitle||post.title)+" | "+document.title.split(" | ").slice(-1)[0];
  const setMeta=(attribute,key,value)=>{
   let tag=document.head.querySelector('meta['+attribute+'="'+key+'"]');
   if(!tag){tag=document.createElement("meta");tag.setAttribute(attribute,key);document.head.append(tag);}
   tag.setAttribute("content",value||"");
  };
  setMeta("name","description",post.seoDescription||post.excerpt||"");
  setMeta("property","og:title",post.seoTitle||post.title);
  setMeta("property","og:description",post.seoDescription||post.excerpt||"");
  let canonical=document.head.querySelector('link[rel="canonical"]');
  if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.append(canonical);}
  canonical.href=window.location.href;
 }
 async function loadBlog(){
  const roots=[...document.querySelectorAll('[data-acu-catalog="blog"]')];if(!roots.length)return;
  try{
   const params=new URLSearchParams(window.location.search),articleSlug=params.get("article");
   if(articleSlug){
    const response=await fetch(apiURL("/api/website-blog?projectId="+encodeURIComponent(projectId)+"&slug="+encodeURIComponent(articleSlug)),{mode:"cors",credentials:"omit"});
    const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"Article unavailable.");
    const post=data.post;setArticleMeta(post);
    for(const root of roots){
     root.replaceChildren();const article=node("article","","blog-article-detail");
     const back=node("a","← All articles");const backUrl=new URL(window.location.href);backUrl.searchParams.delete("article");back.href=backUrl.pathname+backUrl.search+backUrl.hash;article.append(back);
     if(post.coverImageUrl){try{const url=new URL(post.coverImageUrl,window.location.href);if(url.protocol==="https:"&&url.hostname&&!url.username&&!url.password){const img=node("img");img.src=url.href;img.alt=post.title;img.decoding="async";img.referrerPolicy="no-referrer";img.className="product-image";article.append(img);}}catch{}}
     const categoryLink=node("a",post.categoryName||"ARTICLE","catalog-label");
     if(post.categoryId){const categoryUrl=new URL(window.location.href);categoryUrl.searchParams.delete("article");categoryUrl.searchParams.set("categoryId",post.categoryId);categoryLink.href=categoryUrl.pathname+categoryUrl.search+categoryUrl.hash;}
     article.append(categoryLink,node("h1",post.title),node("p",post.excerpt));
     article.append(node("small",[post.authorName,post.publishedAt?new Date(post.publishedAt).toLocaleDateString():""].filter(Boolean).join(" · ")));
     if(post.tags?.length)article.append(node("p",post.tags.join(" · "),"blog-tags"));
     const body=document.createElement("div");body.className="blog-article-content";renderMarkdown(body,post.contentMarkdown);article.append(body);root.append(article);
    }
    return;
   }
   for(const root of roots){
    root.replaceChildren();
    const toolbar=node("div","","blog-listing-toolbar");
    const searchInput=document.createElement("input");searchInput.type="search";searchInput.placeholder="Search articles, summaries or tags";searchInput.setAttribute("aria-label","Search articles");
    const categorySelect=document.createElement("select");categorySelect.setAttribute("aria-label","Filter articles by category");
    const initialCategoryId=new URLSearchParams(window.location.search).get("categoryId")||"";
    let categoryInitialized=false;
    const allCategories=node("option","All categories");allCategories.value="";categorySelect.append(allCategories);
    const searchButton=node("button","Search");searchButton.type="button";
    toolbar.append(searchInput,categorySelect,searchButton);root.append(toolbar);
    const listing=node("div","","blog-article-list");root.append(listing);
    const status=node("p","","blog-listing-status");status.setAttribute("aria-live","polite");root.append(status);
    const more=node("button","Load more articles");more.type="button";more.hidden=true;root.append(more);
    let cursor=null,busy=false,hasLoaded=false;
    const fetchPage=async(reset=false)=>{
     if(busy)return;busy=true;searchButton.disabled=true;more.disabled=true;status.textContent="Loading articles…";
     if(reset){cursor=null;listing.replaceChildren();more.hidden=true;}
     try{
      const query=new URLSearchParams({projectId,limit:"12"});const term=searchInput.value.trim();if(term)query.set("q",term);const categoryId=categorySelect.value||(!categoryInitialized?initialCategoryId:"");if(categoryId)query.set("categoryId",categoryId);if(cursor)query.set("cursor",cursor);
      const response=await fetch(apiURL("/api/website-blog?"+query.toString()),{mode:"cors",credentials:"omit"});
      const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"Blog unavailable.");
      if(reset&&Array.isArray(data.categories)){
       const selectedCategory=categorySelect.value||initialCategoryId;
       categorySelect.replaceChildren();const allOption=node("option","All categories");allOption.value="";categorySelect.append(allOption);
       for(const category of data.categories){const option=node("option",category.name);option.value=category.id;categorySelect.append(option);}
       categorySelect.value=selectedCategory;
       categoryInitialized=true;
      }
      if(reset&&!data.posts.length){status.textContent=term?"No articles match your search.":"No published articles yet.";}
      else status.textContent="";
      for(const post of data.posts){
       const card=node("article","","article-card");
       if(post.coverImageUrl){try{const url=new URL(post.coverImageUrl,window.location.href);if(url.protocol==="https:"&&url.hostname&&!url.username&&!url.password){const img=node("img");img.src=url.href;img.alt=post.title;img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";img.className="product-image";card.append(img);}}catch{}}
       const categoryLink=node("a",post.categoryName||"ARTICLE","catalog-label");
       if(post.categoryId){const categoryUrl=new URL(window.location.href);categoryUrl.searchParams.delete("article");categoryUrl.searchParams.set("categoryId",post.categoryId);categoryLink.href=categoryUrl.pathname+categoryUrl.search+categoryUrl.hash;}
       card.append(categoryLink,node("h3",post.title),node("p",post.excerpt));
       card.append(node("small",[post.authorName,post.publishedAt?new Date(post.publishedAt).toLocaleDateString():""].filter(Boolean).join(" · ")));
       const open=node("a","Read full article");const articleUrl=new URL(window.location.href);articleUrl.searchParams.set("article",post.slug);open.href=articleUrl.pathname+articleUrl.search+articleUrl.hash;card.append(open);
       listing.append(card);
      }
      cursor=data.nextCursor||null;more.hidden=!data.hasMore||!cursor;hasLoaded=true;
     }catch(error){status.textContent=error.message||"Blog unavailable.";}
     finally{busy=false;searchButton.disabled=false;more.disabled=false;}
    };
    searchButton.addEventListener("click",()=>fetchPage(true));
    searchInput.addEventListener("keydown",event=>{if(event.key==="Enter")fetchPage(true);});
    categorySelect.addEventListener("change",()=>fetchPage(true));
    more.addEventListener("click",()=>fetchPage(false));
    await fetchPage(true);
   }
  }catch(error){roots.forEach(root=>root.setAttribute("data-acu-catalog-error",error.message||"Blog unavailable"));}
 }
 loadProducts();loadBlog();
})();
</script>`;
}

function makePageHTML(website, page, canonicalOverride = "", publishContext = {}) {
  const isPreviewDocument = !["publish", "export"].includes(publishContext.mode);
  const theme = website.theme || {};
  const customCode = website.customCode || {};
  const rawCustomHTML = typeof page.customHTML === "string" && page.customHTML ? page.customHTML : (typeof customCode.html === "string" ? customCode.html : "");
  const customHTML = isPreviewDocument ? sanitizePreviewCustomHTML(rawCustomHTML) : rawCustomHTML;
  const customCSS = `${typeof customCode.css === "string" ? customCode.css : ""}
${typeof page.customCSS === "string" ? page.customCSS : ""}`;
  const customJS = !isPreviewDocument && typeof customCode.js === "string" ? customCode.js : "";
  const customFontCSS = buildCustomFontFaceCSS(website.customFonts);
  const supabaseUrl = safePublicHttpsOrigin(website.integrations?.supabase?.url);
  const supabaseAnonKey = safeSupabasePublicKey(website.integrations?.supabase?.anonKey);
  const supabaseBootstrap = !isPreviewDocument && supabaseUrl && supabaseAnonKey
    ? `<script>window.acuSupabaseReady=import("https://esm.sh/@supabase/supabase-js@2").then(({createClient})=>{window.acuSupabase=createClient(${safeScriptJSON(supabaseUrl)},${safeScriptJSON(supabaseAnonKey)});return window.acuSupabase;}).catch(error=>{console.error("Supabase integration could not initialize:",error);throw error;});</script>`
    : "";
  const supabaseAuthConfigured = !isPreviewDocument && Boolean(supabaseUrl && supabaseAnonKey);
  const supabaseAuthBootstrap = supabaseAuthConfigured
    ? `<script>
document.querySelectorAll("[data-acu-auth-form]").forEach(form=>{
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const status=form.querySelector("[data-acu-auth-status]");
    const button=form.querySelector("button[type=submit]");
    const fields=new FormData(form);
    const email=String(fields.get("email")||"").trim();
    const password=String(fields.get("password")||"");
    const action=form.dataset.acuAuthForm;
    if(status)status.textContent=action==="register"?"Creating your account...":"Signing you in...";
    if(button)button.disabled=true;
    try{
      if(!window.acuSupabaseReady)throw new Error("Authentication is not configured for this website.");
      const client=await window.acuSupabaseReady;
      let result;
      if(action==="register"){
        const confirmPassword=String(fields.get("confirmPassword")||"");
        if(password!==confirmPassword)throw new Error("Passwords do not match.");
        result=await client.auth.signUp({email,password});
      }else{
        result=await client.auth.signInWithPassword({email,password});
      }
      if(result.error)throw result.error;
      if(status)status.textContent=action==="register"
        ? "Registration submitted. Check your email if confirmation is required."
        : "You are signed in successfully.";
      form.reset();
    }catch(error){
      if(status)status.textContent=error?.message||"Authentication could not be completed.";
    }finally{
      if(button)button.disabled=false;
    }
  });
});
</script>`
    : "";
  const restBaseUrl = safePublicHttpsBase(website.integrations?.rest?.baseUrl);
  const restBootstrap = !isPreviewDocument && restBaseUrl
    ? `<script>window.acuApiRequest=async function(path,options={}){const base=new URL(${safeScriptJSON(restBaseUrl)});if(!base.pathname.endsWith("/"))base.pathname+="/";const target=new URL(String(path||"").replace(/^\\/+/, ""),base);if(target.origin!==base.origin||!target.pathname.startsWith(base.pathname))throw new Error("API request must stay inside the configured HTTPS API base path.");const method=String(options.method||"GET").toUpperCase();if(!["GET","POST","PUT","PATCH","DELETE"].includes(method))throw new Error("Unsupported API method.");const headers={"Accept":"application/json",...(options.headers||{})};const body=options.body===undefined?undefined:(typeof options.body==="string"?options.body:JSON.stringify(options.body));if(body!==undefined&&!Object.keys(headers).some(key=>key.toLowerCase()==="content-type"))headers["Content-Type"]="application/json";const response=await fetch(target.toString(),{...options,method,headers,body});if(!response.ok)throw new Error("API request failed (HTTP "+response.status+").");const type=response.headers.get("content-type")||"";return type.includes("application/json")?response.json():response.text();};</script>`
    : "";
  const activeSharedDomain = website.sharedDomain?.status === "verified" &&
    website.sharedDomain?.tlsStatus === "active" && website.sharedDomain?.isPrimary &&
    website.sharedDomain?.domain ? website.sharedDomain.domain : "";
  const canonicalBase = canonicalOverride ||
    (activeSharedDomain
      ? `https://${activeSharedDomain}`
      : website.customDomain?.status === "active" && website.customDomain?.domain
        ? `https://${website.customDomain.domain}`
        : website.publishedUrl || `https://${getPagesProjectName(website.name, website.projectId)}.pages.dev`);
  const canonicalPath = page.slug === "index" ? "/" : `/${slugify(page.slug)}.html`;
  const pageSeoTitle = page.seoTitle?.trim() || (page.slug === "index"
    ? website.seo?.title || website.name
    : `${page.title} | ${website.name}`);
  const pageSeoDescription = page.seoDescription?.trim() || website.seo?.description || "";
  const socialImageSection = page.sections.find(section =>
    section.type === "hero" && (section.heroBackgroundImage || section.image)
  ) || page.sections.find(section => section.image);
  const socialImageCandidate = page.socialImageUrl || socialImageSection?.heroBackgroundImage || socialImageSection?.image || "";
  const socialImage = /^https:\/\//i.test(socialImageCandidate)
    ? safeImageSource(socialImageCandidate)
    : "";
  const socialImageAlt = socialImageSection?.imageAlt || socialImageSection?.title || page.title || website.name;
  const faviconUrl = safeImageSource(website.seo?.faviconUrl || "");
  const canonicalOrigin = canonicalBase.endsWith("/") ? canonicalBase.slice(0, -1) : canonicalBase;
  // Shared-hosted published forms must go through the same-host Worker route,
  // which derives the tenant from its verified hostname. Pages-hosted forms
  // use the central endpoint, which independently checks the browser Origin.
  const contactApiUrl = isPreviewDocument
    ? "#preview-only"
    : publishContext.mode === "publish" && publishContext.hostingProvider === "shared"
      ? `${canonicalOrigin}/api/contact-submit`
      : getContactSubmitUrl(window.location.origin);
  const canonicalUrl = `${canonicalOrigin}${canonicalPath}`;
  const structuredData = buildWebsiteStructuredData({
    websiteName: website.name,
    websiteDescription: website.seo?.description,
    websiteUrl: canonicalOrigin,
    pageName: pageSeoTitle,
    pageDescription: pageSeoDescription,
    pageUrl: canonicalUrl,
    language: website.seo?.language || "en"
  });
  const header = website.header || {};
  const footer = website.footer || {};
  const nav = header.showNavigation === false ? "" : website.pages.map(p => {
    // In the rendered preview, route navigation through the parent editor.
    if (isPreviewDocument) {
      return `<a href="#acu-preview-${escapeHTML(p.id)}" data-acu-preview-page="${escapeHTML(p.id)}">${escapeHTML(p.title)}</a>`;
    }
    // Exported ZIP navigation stays inside the current document so Android file/content
    // URI providers do not need to grant access to sibling HTML files.
    if (publishContext.mode === "export") {
      const targetSlug = slugify(p.slug);
      return `<a href="#acu-page-${escapeHTML(targetSlug)}" data-acu-offline-page="${escapeHTML(targetSlug)}">${escapeHTML(p.title)}</a>`;
    }
    // Published navigation targets remain ordinary page URLs.
    const targetHref = getWebsitePageHref(p.slug);
    return `<a href="${escapeHTML(targetHref)}">${escapeHTML(p.title)}</a>`;
  }).join("");
  const headerBrand = header.showBrand === false ? "" : `<strong>${escapeHTML(header.brandText || website.name)}</strong>`;
  const headerStyle = header.sticky === true ? "position:sticky;top:0;z-index:20;" : "";
  const footerHTML = footer.show === false || page.sections.some(section => section.type === "footer")
    ? ""
    : `<footer class="site-footer">${escapeHTML(footer.text || `© ${website.name}. All rights reserved.`)}</footer>`;
  const publicCatalogBootstrap = buildPublicCatalogBootstrap(website, page, isPreviewDocument);

  const sections = page.sections.map(section => {
    const title = section.title ? `<h2>${escapeHTML(section.title)}</h2>` : "";
    const content = section.content ? `<p>${escapeHTML(section.content).replace(/\n/g, "<br>")}</p>` : "";
    const imageSource = safeImageSource(section.image);
    const image = imageSource ? `<img class="section-image" src="${escapeHTML(imageSource)}" alt="${escapeHTML(section.imageAlt || section.title || "")}" loading="lazy" decoding="async">` : "";
    const iconSource = safeImageSource(section.iconImage);
    const icon = iconSource ? `<img class="section-icon" src="${escapeHTML(iconSource)}" alt="" aria-hidden="true">` : "";
    const media = renderWebsiteMediaMarkup(section);
    const items = Array.isArray(section.items) && section.items.length
      ? `<div class="items">${section.items.map(item => `<article>${escapeHTML(item)}</article>`).join("")}</div>` : "";
    const button = section.buttonText
      ? `<a class="cta-button" href="${escapeHTML(safeLinkTarget(section.buttonUrl, "#contact"))}">${escapeHTML(section.buttonText)}</a>` : "";
    const design = normalizeSectionDesign(section, theme.designTokens);
    const designStyles = [
      design.backgroundColor ? `background-color:${design.backgroundColor}` : "",
      design.textColor ? `color:${design.textColor}` : "",
      `text-align:${design.textAlign}`,
      `padding-block:${design.paddingY}px`,
      design.cornerRadius ? `border-radius:${design.cornerRadius}px` : "",
      design.shadow === "soft" ? "box-shadow:0 8px 28px rgba(15,23,42,.10)" : "",
      design.shadow === "lifted" ? "box-shadow:0 18px 48px rgba(15,23,42,.18)" : ""
    ].filter(Boolean);
    const designStyle = designStyles.length ? ` style="${escapeHTML(designStyles.join(";"))}"` : "";

    if (section.type === "hero") {
      const heroSource = safeImageSource(section.heroBackgroundImage || section.image);
      const heroStyles = [
        heroSource ? `--hero-background-image:url('${heroSource}')` : "",
        `--hero-overlay-opacity:${design.heroOverlayOpacity / 100}`,
        `--hero-background-position:${design.heroBackgroundPosition}`,
        ...designStyles
      ].filter(Boolean);
      const heroStyle = heroStyles.length ? ` style="${escapeHTML(heroStyles.join(";"))}"` : "";
      return `<section class="hero"${heroStyle}>
        <div class="hero-overlay" aria-hidden="true"></div>
        <div class="hero-content" style="text-align:${design.textAlign}">
          ${icon}
          <h1>${escapeHTML(section.title)}</h1>
          <p>${escapeHTML(section.subtitle)}</p>
          ${button}
          ${media}
        </div>
      </section>`;
    }
    if (section.type === "products" || section.type === "blog") {
      const cardClass = section.type === "products" ? "product-card" : "article-card";
      const cardLabel = section.type === "products" ? "Product" : "Article";
      const cards = Array.isArray(section.items) ? section.items.slice(0, 20) : [];
      const catalog = `<div class="catalog-grid" data-acu-catalog="${section.type}">${cards.map((item, index) => {
        const fields = String(item).split("|").map(part => part.trim());
        const heading = fields[0] || (cardLabel + " " + (index + 1));
        const detail = section.type === "products" ? fields[2] : fields.slice(1).join(" | ");
        const comparePrice = section.type === "products" ? fields[3] : "";
        const productAction = section.type === "products" && fields[4]
          ? `<a class="catalog-action" href="${escapeHTML(safeLinkTarget(fields[4], "#contact"))}" rel="noopener noreferrer">${escapeHTML(fields[5] || "View Product")}</a>`
          : "";
        const productImage = section.type === "products" && fields[6] ? safeImageSource(fields[6]) : "";
        const productImageHTML = productImage
          ? `<img class="product-image" src="${escapeHTML(productImage)}" alt="${escapeHTML(heading)}" loading="lazy" decoding="async">`
          : "";
        return `<article class="${cardClass}">${productImageHTML}<span class="catalog-label">${cardLabel} ${index + 1}</span><h3>${escapeHTML(heading)}</h3>${section.type === "products" && fields[1] ? `<strong class="catalog-price">${escapeHTML(fields[1])}</strong>` : ""}${comparePrice ? `<del class="catalog-compare-price">${escapeHTML(comparePrice)}</del>` : ""}${detail ? `<p>${escapeHTML(detail)}</p>` : fields[1] && section.type === "blog" ? `<p>${escapeHTML(fields[1])}</p>` : ""}${productAction}</article>`;
      }).join("")}</div>`;
      return `<section class="${section.type}-section"${designStyle}>${title}${content}${image}${media}${catalog}${button}</section>`;
    }
    if (section.type === "features" || section.type === "services" ||
        section.type === "gallery" || section.type === "team" ||
        section.type === "testimonials" || section.type === "pricing" ||
        section.type === "faq" || section.type === "stats") {
      return `<section${designStyle}>${icon}${title}${content}${image}${media}${items}${button}</section>`;
    }
    if (section.type === "login" || section.type === "register") {
      const action = section.type;
      const configured = supabaseAuthConfigured;
      const label = action === "register" ? "Create Account" : "Sign In";
      return `<section class="auth-section"${designStyle}>${icon}${title}${content}${media}
        <form class="auth-form" data-acu-auth-form="${action}">
          <label>Email address<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="you@example.com"></label>
          <label>Password<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="${action === "register" ? "new-password" : "current-password"}" placeholder="At least 8 characters"></label>
          ${action === "register" ? '<label>Confirm password<input name="confirmPassword" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Enter password again"></label>' : ""}
          <button type="submit" ${configured ? "" : "disabled"}>${escapeHTML(section.buttonText || label)}</button>
          <p class="auth-status" data-acu-auth-status role="status" aria-live="polite">${configured ? "" : "Website owner must configure Supabase Auth before this form can be used."}</p>
          <p class="auth-privacy-note">Your credentials are securely handled by the website owner's configured Supabase Auth project. Use a unique password.</p>
        </form>
      </section>`;
    }
    if (section.type === "contact" || section.type === "form") {
      return `<section id="contact"${designStyle}>${icon}${title}${content}${media}<form class="contact-form" data-contact-form method="POST" action="${escapeHTML(contactApiUrl)}" enctype="application/x-www-form-urlencoded">
        <input type="hidden" name="projectId" value="${escapeHTML(website.projectId)}">
        <label>Your name<input name="name" required maxlength="100" autocomplete="name" placeholder="Your name"></label>
        <label>Email address<input name="email" required type="email" maxlength="254" autocomplete="email" placeholder="Email address"></label>
        <label>Your message<textarea name="message" required maxlength="5000" placeholder="Your message"></textarea></label>
        <label class="contact-trap" aria-hidden="true">Leave this field empty<input name="website" tabindex="-1" autocomplete="off"></label>
        ${isPreviewDocument ? "<p class=\"contact-preview-note\">Preview only — publish the website to enable contact submissions.</p>" : ""}
        <button type="submit" ${isPreviewDocument ? "disabled" : ""}>${escapeHTML(section.buttonText || "Send Message")}</button><p class="contact-privacy-note">Your contact details are sent to this website owner so they can respond. Please do not submit sensitive information.</p><p class="contact-status" role="status" aria-live="polite"></p>
      </form></section>`;
    }
    if (section.type === "cta") return `<section class="cta"${designStyle}>${icon}${title}${content}${media}${button}</section>`;
    if (section.type === "image") return `<section${designStyle}>${icon}${title}${image}${content}${media}${button}</section>`;
    if (section.type === "footer") return `<footer${designStyle}>${icon}${content || escapeHTML(website.name)}${media}</footer>`;
    return `<section${designStyle}>${icon}${title}${content}${image}${media}${items}${button}</section>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="${escapeHTML(website.seo?.language || "en")}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${isPreviewDocument ? `<meta http-equiv="Content-Security-Policy" content="default-src 'self' https: data: blob:; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline' https: data:; img-src 'self' https: data: blob:; font-src 'self' https: data:; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'">` : ""}
<title>${escapeHTML(pageSeoTitle)}</title>
<meta name="description" content="${escapeHTML(pageSeoDescription)}">

${faviconUrl ? `<link rel="icon" href="${escapeHTML(faviconUrl)}">` : ""}
${structuredData ? `<script type="application/ld+json">${structuredData}</script>` : ""}
<link rel="canonical" href="${escapeHTML(canonicalUrl)}">
<meta property="og:url" content="${escapeHTML(canonicalUrl)}">
<meta name="robots" content="${page.noIndex === true ? "noindex, nofollow" : "index,follow"}">
<meta name="theme-color" content="${escapeHTML(theme.accent || "#2563eb")}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHTML(pageSeoTitle)}">
<meta property="og:description" content="${escapeHTML(pageSeoDescription)}">
${socialImage ? `<meta property="og:image" content="${escapeHTML(socialImage)}">
<meta property="og:image:alt" content="${escapeHTML(socialImageAlt)}">` : ""}
<meta name="twitter:card" content="${socialImage ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${escapeHTML(pageSeoTitle)}">
<meta name="twitter:description" content="${escapeHTML(pageSeoDescription)}">
${socialImage ? `<meta name="twitter:image" content="${escapeHTML(socialImage)}">` : ""}
<style>
${customFontCSS}
*{box-sizing:border-box}body{margin:0;font-family:${theme.font || "Arial,sans-serif"};font-size:${Math.max(14,Math.min(22,Number(theme.bodyFontSize)||18))}px;background:${theme.background || "#fff"};color:${theme.text || "#172033"}}
section{padding:${Math.max(32,Math.min(100,Number(theme.sectionSpacing)||65))}px 7%;text-align:center}h1,h2,h3{font-family:${theme.headingFont || theme.font || "Arial,sans-serif"}}h2{font-size:clamp(24px,3vw,34px)}p{font-size:inherit}section:nth-child(even){background:${theme.surface || "#f3f4f6"}}
.hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:clamp(430px,68vh,760px);padding:clamp(76px,11vw,150px) 7%;background-color:${theme.accent || "#6c5ce7"};background-image:linear-gradient(110deg,rgba(5,9,18,var(--hero-overlay-opacity,.62)),rgba(5,9,18,calc(var(--hero-overlay-opacity,.62)*.58))),var(--hero-background-image,none);background-size:cover;background-position:var(--hero-background-position,center);background-repeat:no-repeat;color:white}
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
.product-image{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;margin:0 0 16px;background:${theme.background || "#fff"}}
.product-card h3,.article-card h3{font-size:18px;line-height:1.45;margin:12px 0 0;overflow-wrap:anywhere}
.catalog-label{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${theme.accent || "#6c5ce7"}}
.catalog-price{display:block;margin-top:10px;font-size:20px;color:${theme.accent || "#6c5ce7"}}
.product-card{box-shadow:0 8px 24px rgba(15,23,42,.07)}
.article-card{border-left:4px solid ${theme.accent || "#6c5ce7"}}
.catalog-compare-price{display:block;color:#64748b;font-size:13px;margin-top:3px}
.catalog-action{display:inline-block;margin-top:14px;padding:9px 14px;border-radius:8px;background:${theme.accent || "#6c5ce7"};color:#fff;text-decoration:none;font-weight:700}
.section-image{display:block;width:auto;max-width:100%;height:auto;max-height:420px;object-fit:contain;border-radius:12px}.section-icon{display:block;width:56px;height:56px;object-fit:contain;margin:0 auto 16px}
.contact-form,.auth-form{max-width:500px;margin:25px auto;display:grid;gap:12px;text-align:left}
.contact-form label,.auth-form label{display:grid;gap:6px;text-align:left}
.contact-form button:disabled,.auth-form button:disabled{opacity:.6;cursor:not-allowed}
.auth-status{font-size:14px;margin:4px 0}.auth-privacy-note{font-size:12px;opacity:.78;margin:0}
.contact-status{font-size:14px;margin:4px 0}.contact-preview-note{font-size:13px;padding:10px;background:#fff7ed;color:#9a3412;border-radius:7px}.contact-privacy-note{font-size:12px;opacity:.78;margin:0}.contact-trap{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}
input,textarea{width:100%;padding:13px;border:1px solid #ccc;border-radius:7px;font:inherit}
textarea{min-height:120px}footer,.site-footer{padding:30px;text-align:center;background:${theme.surface || "#f3f4f6"};color:${theme.text || "#172033"}}
.skip-link{position:absolute;left:-9999px;top:0;padding:10px;background:${theme.accent || "#6c5ce7"};color:#fff;z-index:1000}.skip-link:focus{left:12px;top:12px}
@media(max-width:600px){section{padding:45px 5%}nav{gap:12px}.hero{min-height:520px;padding:82px 6%}.hero h1{font-size:clamp(34px,10vw,52px)}.hero p{font-size:16px}.hero .cta-button{width:min(100%,280px);text-align:center}}
${customCSS}
${REDUCED_MOTION_CSS}
${KEYBOARD_FOCUS_CSS}
</style>
</head>
<body>
<a class="skip-link" href="#main-content">Skip to content</a>
<nav aria-label="Main navigation" style="${headerStyle}">${headerBrand}${nav}</nav>
<main id="main-content">${sections}${customHTML}</main>
${footerHTML}
<!-- Native form submission is intentional: it works from Android file/content URIs
     where cross-origin fetch may be blocked. The endpoint returns a confirmation page. -->
${supabaseBootstrap}
${supabaseAuthBootstrap}
${restBootstrap}
${publicCatalogBootstrap}
<script>${customJS}</script>
${isPreviewDocument ? `<script>
document.addEventListener("click", function(event) {
  const link = event.target.closest("a[data-acu-preview-page]");
  if (!link) return;
  event.preventDefault();
  parent.postMessage({
    type: "acu-website-preview:navigate",
    pageId: link.getAttribute("data-acu-preview-page")
  }, "*");
});
</script>` : ""}
</body></html>`;
}


function parseImportedExistingHTML(source, fileName) {
  if (typeof DOMParser === "undefined") {
    throw new Error("This browser does not support HTML import.");
  }
  const document = new DOMParser().parseFromString(source, "text/html");


  const inlineStyles = Array.from(document.querySelectorAll("style"))
    .map(node => node.textContent || "")
    .filter(Boolean);
  const unbundledAssetCount = countUnbundledAssetReferences(document.querySelectorAll("[src], [poster]"));
  const unbundledNavigationCount = countUnbundledNavigationReferences(document.querySelectorAll("a[href]"));
  const unbundledStylesheetCount = countUnbundledStylesheetReferences(document.querySelectorAll('link[rel~="stylesheet"]'));
  const unbundledCssReferenceCount = countUnbundledCssReferences(inlineStyles);
  const removedSrcsetCount = countRemovedSrcsetReferences(document.querySelectorAll("[srcset]"));

  const linkedStyles = Array.from(document.querySelectorAll('link[rel~="stylesheet"]'))
    .map(node => node.getAttribute("href") || "")
    .map(href => {
      try {
        const url = new URL(href);
        return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
      } catch {
        return "";
      }
    })
    .filter(Boolean);
  const { removedFormCount } = sanitizeImportedHtmlDocument(document);
  document.querySelectorAll("style, link[rel~=\"stylesheet\"]").forEach(node => node.remove());

  const bodyHTML = document.body.innerHTML.trim();
  const css = [
    ...inlineStyles,
    ...linkedStyles.map(href => `@import url(${JSON.stringify(href)});`)
  ].join("\n\n");
  if (!bodyHTML) throw new Error("The selected HTML file has no page content to import.");
  if (bodyHTML.length > 100000 || css.length > 100000) {
    throw new Error("Imported HTML or CSS is larger than the 100 KB editor limit. Reduce the file size and try again.");
  }
  const fallbackName = String(fileName || "Imported Website").replace(/\.(html?|xhtml)$/i, "");
  return {
    name: String(document.title || fallbackName || "Imported Website").trim().slice(0, 100),
    description: String(document.querySelector('meta[name="description"]')?.getAttribute("content") || "").trim().slice(0, 300),
    language: ["en", "hi", "en-IN", "hi-IN"].includes(document.documentElement.lang)
      ? document.documentElement.lang
      : "en",
    html: bodyHTML,
    css,
    warnings: buildStandaloneHtmlImportWarnings({
      unbundledAssetCount,
      unbundledNavigationCount,
      unbundledStylesheetCount,
      unbundledCssReferenceCount,
      removedSrcsetCount,
      removedFormCount,
      retainedExternalStylesheetCount: linkedStyles.length
    })
  };
}

function BoundedNumberInput({ id, value, min, max, onCommit, ariaLabel, style }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commitDraft = () => {
    const nextValue = normalizeBoundedIntegerDraft(draft, min, max);
    if (nextValue === null) {
      setDraft(String(value));
      return;
    }
    setDraft(String(nextValue));
    if (nextValue !== value) onCommit(nextValue);
  };

  return <input
    id={id}
    type="number"
    min={min}
    max={max}
    step="1"
    inputMode="numeric"
    style={style}
    aria-label={ariaLabel}
    value={draft}
    onChange={event => setDraft(event.target.value)}
    onBlur={commitDraft}
    onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
  />;
}

export default function WebsiteStudio({ onBack }) {
  const [performanceMetrics, setPerformanceMetrics] = useState({});
  const [diagnosticsNotice, setDiagnosticsNotice] = useState("");
  const diagnosticsRef = useRef(null);
  const localAutosaveFailureNotifiedRef = useRef(false);
  const legacyOwnerKeyMigratedRef = useRef(false);
  const editorMountedAtRef = useRef(globalThis.performance?.now?.() ?? Date.now());
  if (!diagnosticsRef.current) diagnosticsRef.current = createWebsiteStudioDiagnostics();
  useEffect(() => {
    const editorReadyMs = (globalThis.performance?.now?.() ?? Date.now()) - editorMountedAtRef.current;
    diagnosticsRef.current?.record("editor_ready", { area: "editor", outcome: "success", durationMs: editorReadyMs });
    setPerformanceMetrics(current => ({ ...current, editorReadyMs }));
  }, []);
  useEffect(() => observeWebsiteStudioPerformance(metric => {
    setPerformanceMetrics(current => ({ ...current, [metric.name]: metric.value }));
  }), []);
  const copyLocalDiagnostics = async () => {
    const report = buildWebsiteStudioDiagnosticReport({
      metrics: performanceMetrics,
      events: diagnosticsRef.current?.snapshot() || []
    });
    try {
      if (!globalThis.navigator?.clipboard?.writeText) throw new Error("Clipboard is unavailable in this browser.");
      await globalThis.navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setDiagnosticsNotice("Privacy-safe report copied. It has not been sent anywhere.");
    } catch {
      setDiagnosticsNotice("Could not copy the report. Browser clipboard permission may be unavailable.");
    }
  };
  const clearLocalDiagnostics = () => {
    diagnosticsRef.current?.clear();
    setPerformanceMetrics({});
    setDiagnosticsNotice("Local diagnostics cleared.");
  };
  const [website, setWebsite] = useState(() => restoreCurrentWebsite(
    () => window.localStorage,
    normalizeWebsite,
    starterWebsite,
    error => console.warn("Could not restore the current Website Studio project:", error?.message || error),
    (projectId, ownerKey) => {
      try {
        setOwnerCredential(projectId, ownerKey);
        legacyOwnerKeyMigratedRef.current = true;
      } catch { /* Invalid legacy credentials are discarded and must be re-verified. */ }
    }
  ));
  const currentWebsiteRef = useRef(website);
  currentWebsiteRef.current = website;
  const [showMediaLibrary, setShowMediaLibrary] = useState(false);
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaTypeFilter, setMediaTypeFilter] = useState("all");
  const [mediaFolderFilter, setMediaFolderFilter] = useState("all");
  const [mediaFolderDraft, setMediaFolderDraft] = useState("");
  const [mediaNameDraft, setMediaNameDraft] = useState("");
  const [mediaAltDraft, setMediaAltDraft] = useState("");
  const [mediaRightsDraft, setMediaRightsDraft] = useState("unknown");
  const [mediaAttributionDraft, setMediaAttributionDraft] = useState("");
  const [mediaLicenseUrlDraft, setMediaLicenseUrlDraft] = useState("");
  const [mediaSourceUrlDraft, setMediaSourceUrlDraft] = useState("");
  const [mediaUrlDraft, setMediaUrlDraft] = useState("");
  const [mediaUrlType, setMediaUrlType] = useState("image");
  const [selectedMediaId, setSelectedMediaId] = useState("");
  const mediaAssets = useMemo(() => collectWebsiteMediaAssets(website), [website]);
  const mediaFolders = useMemo(() => listMediaFolders(mediaAssets), [mediaAssets]);
  const filteredMediaAssets = useMemo(() => searchMediaAssets(mediaAssets, {
    query: mediaSearch, type: mediaTypeFilter, folder: mediaFolderFilter
  }), [mediaAssets, mediaSearch, mediaTypeFilter, mediaFolderFilter]);
  const selectedMediaAsset = mediaAssets.find(asset => asset.id === selectedMediaId) || null;
  useEffect(() => {
    const folders = pruneMediaFolderAssignments(website.mediaFolders, mediaAssets);
    const metadata = pruneMediaMetadataAssignments(website.mediaMetadata, mediaAssets);
    if (JSON.stringify(folders) !== JSON.stringify(website.mediaFolders || {}) ||
        JSON.stringify(metadata) !== JSON.stringify(website.mediaMetadata || {})) {
      setWebsite(current => ({ ...current, mediaFolders: folders, mediaMetadata: metadata }));
    }
  }, [website, mediaAssets]);
  const [activePageId, setActivePageId] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [selectedSectionIds, setSelectedSectionIds] = useState([]);
  const preserveSectionSelectionPageRef = useRef(null);
  const pendingManagerFocusRef = useRef(null);
  const [collapsedLayerPageIds, setCollapsedLayerPageIds] = useState([]);
  const [reusableComponentName, setReusableComponentName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [promptLibrary, setPromptLibrary] = useState(createEmptyPromptLibrary);
  const [promptLibraryLoaded, setPromptLibraryLoaded] = useState(false);
  const [promptLibraryNotice, setPromptLibraryNotice] = useState("");
  const [reusablePromptName, setReusablePromptName] = useState("");
  const [showPromptLibrary, setShowPromptLibrary] = useState(false);
  const [loading, setLoading] = useState(false);
  const generationAbortControllerRef = useRef(null);
  const [generationError, setGenerationError] = useState("");
  const [lastGenerationMode, setLastGenerationMode] = useState("");
  const [lastGenerationSelection, setLastGenerationSelection] = useState(null);
  const [pendingAIRevision, setPendingAIRevision] = useState(null);
  const [message, setMessageText] = useState("");
  const [messageSeverity, setMessageSeverity] = useState("info");
  const setMessage = (nextMessage, severity) => {
    setMessageText(nextMessage);
    setMessageSeverity(severity || classifyWebsiteStudioFeedback(nextMessage));
  };
  useEffect(() => {
    if (website?.projectId && website?.ownerKey) {
      try { setOwnerCredential(website.projectId, website.ownerKey); }
      catch { /* Invalid credentials are never persisted or regenerated. */ }
    }
  }, [website?.projectId, website?.ownerKey]);
  useEffect(() => {
    if (!legacyOwnerKeyMigratedRef.current) return;
    legacyOwnerKeyMigratedRef.current = false;
    setMessage("A legacy Owner Key was moved into this browser session and removed from device storage. Download a Private JSON Backup before closing this session.");
  }, []);
  const [device, setDevice] = useState("desktop");
  const [imageStatus, setImageStatus] = useState("");
  const [showSEO, setShowSEO] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [previewMode, setPreviewMode] = useState("visual");
  const [projectName, setProjectName] = useState("My Website Project");
  const [selectedTemplate, setSelectedTemplate] = useState("business");
  const [inboxMessages, setInboxMessages] = useState([]);
  const [inboxHasMore, setInboxHasMore] = useState(false);
  const [inboxRetentionDays, setInboxRetentionDays] = useState("90");
  const [inboxLoading, setInboxLoading] = useState(false);
  const [ownerKeyVisible, setOwnerKeyVisible] = useState(false);
  const [blogPosts, setBlogPosts] = useState([]);
  const [blogPostSearch, setBlogPostSearch] = useState("");
  const [blogPostStatus, setBlogPostStatus] = useState("all");
  const [blogCategories, setBlogCategories] = useState([]);
  const [blogLoading, setBlogLoading] = useState(false);
  const [blogCategoryName, setBlogCategoryName] = useState("");
  const [blogCategoryDraft, setBlogCategoryDraft] = useState({ id: "", name: "" });
  const [blogDraft, setBlogDraft] = useState({ id: "", title: "", slug: "", excerpt: "", contentMarkdown: "", authorName: "", coverImageUrl: "", tags: "", categoryId: "", status: "draft", seoTitle: "", seoDescription: "" });
  const [blogImageUrl, setBlogImageUrl] = useState("");
  const [blogImageAlt, setBlogImageAlt] = useState("");
  const blogContentRef = useRef(null);
  const [storeProducts, setStoreProducts] = useState([]);
  const [storeCategories, setStoreCategories] = useState([]);
  const [storeProductSearch, setStoreProductSearch] = useState("");
  const [storeProductStatus, setStoreProductStatus] = useState("all");
  const [storeCategorySearch, setStoreCategorySearch] = useState("");
  const [storeSettings, setStoreSettings] = useState({ store_name: "", currency: "INR", cod_enabled: 1, shipping_fee_minor: 0, tax_rate_bps: 0, tax_label: "Tax", tax_shipping_enabled: 0, low_stock_threshold: 5, terms_url: "", privacy_policy_url: "", shipping_policy_url: "", returns_policy_url: "" });
  const [storeOrders, setStoreOrders] = useState([]);
  const [storeOrderSearch, setStoreOrderSearch] = useState("");
  const [storeOrderStatus, setStoreOrderStatus] = useState("all");
  const [storeLoading, setStoreLoading] = useState(false);
  const [storeCategoryDraft, setStoreCategoryDraft] = useState({ id: "", name: "" });
  const [storeDraft, setStoreDraft] = useState({ id: "", name: "", slug: "", sku: "", description: "", imageUrl: "", price: "", compareAtPrice: "", currency: "INR", inventoryQuantity: "", categoryId: "", isActive: true });
  const filteredStoreOrders = filterStoreOrders(storeOrders, storeOrderSearch, storeOrderStatus);
  const filteredStoreProducts = filterStoreProducts(storeProducts, storeProductSearch, storeProductStatus);
  const filteredStoreCategories = filterStoreCategories(storeCategories, storeCategorySearch);
  const lowStockProducts = storeProducts.filter(product => product.isActive && product.inventoryQuantity != null && Number(product.inventoryQuantity) <= Number(storeSettings.low_stock_threshold ?? 5));
  const [inboxActivated, setInboxActivated] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [versionHistory, setVersionHistory] = useState([]);
  const [showProjects, setShowProjects] = useState(false);
  const [savedProjects, setSavedProjects] = useState([]);
  const [cloudHistory, setCloudHistory] = useState([]);
  const [cloudProjects, setCloudProjects] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("acu-website-cloud-project-index") || "[]");
      return normalizeCloudProjectDirectory(saved, safePublishedUrl);
    } catch {
      return [];
    }
  });
  const [showCloudProjects, setShowCloudProjects] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [ownerKeyPromptProjectId, setOwnerKeyPromptProjectId] = useState("");
  const [ownerKeyPromptDraft, setOwnerKeyPromptDraft] = useState("");
  const [ownerKeyPromptBusy, setOwnerKeyPromptBusy] = useState(false);
  const ownerKeyDialogRef = useRef(null);
  const ownerKeyInputRef = useRef(null);
  const ownerKeyReturnFocusRef = useRef(null);
  const [showCloudHistory, setShowCloudHistory] = useState(false);
  const [sharedReleases, setSharedReleases] = useState([]);
  const [currentSharedReleaseId, setCurrentSharedReleaseId] = useState("");
  const [showSharedReleases, setShowSharedReleases] = useState(false);
  const [sharedReleaseLoading, setSharedReleaseLoading] = useState(false);
  const [qualityReport, setQualityReport] = useState([]);
  const [showQualityReport, setShowQualityReport] = useState(false);
  const [aiQualityFindings, setAIQualityFindings] = useState([]);
  const [showAIQualityReview, setShowAIQualityReview] = useState(false);
  const [pendingQualityFix, setPendingQualityFix] = useState(null);
  const [publishedUrl, setPublishedUrl] = useState(website.publishedUrl || "");
  const [customDomainInput, setCustomDomainInput] = useState("");
  const [customDomainResult, setCustomDomainResult] = useState(website.customDomain || null);
  const [sharedDomainInput, setSharedDomainInput] = useState("");
  const [sharedDomainResult, setSharedDomainResult] = useState(website.sharedDomain || null);
  const [sharedDomainCapability, setSharedDomainCapability] = useState(null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const undoStackRef = useRef(undoStack);
  const redoStackRef = useRef(redoStack);
  undoStackRef.current = undoStack;
  redoStackRef.current = redoStack;
  const historyReadyRef = useRef(false);
  const historyProjectIdRef = useRef(website.projectId);
  const previousWebsiteRef = useRef(null);
  const skipHistoryRef = useRef(false);

  // Replacing a project/backup/version is a history boundary even when the
  // imported project keeps the same projectId. Never let Undo restore snapshots
  // from the document that was open before this replacement.
  const replaceWebsiteAndResetHistory = nextWebsite => {
    historyProjectIdRef.current = nextWebsite.projectId;
    previousWebsiteRef.current = nextWebsite;
    skipHistoryRef.current = true;
    const resetHistory = resetWebsiteHistory();
    undoStackRef.current = resetHistory.undoStack;
    redoStackRef.current = resetHistory.redoStack;
    setUndoStack(resetHistory.undoStack);
    setRedoStack(resetHistory.redoStack);
    // A project replacement also invalidates editor selection, even when the
    // replacement reuses the same page/section IDs (for example cloud copies).
    setActiveSectionId(null);
    setSelectedSectionIds([]);
    setWebsite(nextWebsite);
  };

  const importRef = useRef(null);
  const existingHtmlImportRef = useRef(null);
  const existingZipImportRef = useRef(null);
  const existingFolderImportRef = useRef(null);
  const importProjectButtonRef = useRef(null);
  const importHtmlButtonRef = useRef(null);
  const importZipButtonRef = useRef(null);
  const importFolderButtonRef = useRef(null);
  const uploadMediaButtonRef = useRef(null);
  const previewFrameRef = useRef(null);
  const imageRef = useRef(null);
  const iconRef = useRef(null);
  const customFontRef = useRef(null);
  const mediaAssetRef = useRef(null);

  const applyTemplate = () => {
    const template = WEBSITE_TEMPLATES.find(item => item.id === selectedTemplate);
    if (!template) return;
    if (!window.confirm("Apply this template? It replaces the current page content and custom code. Duplicate or save your current project first if you want to keep it.")) return;
    const nextWebsite = normalizeWebsite({
      ...website,
      name: template.name,
      header: { ...(website.header || {}), brandText: template.name },
      footer: { ...(website.footer || {}), text: `© ${template.name}. All rights reserved.`, show: true },
      theme: template.theme,
      seo: template.seo,
      customCode: { html: "", css: "", js: "", react: "" },
      pages: [{ title: "Home", slug: "index", sections: template.sections }]
    }, website);
    replaceWebsiteAndResetHistory(nextWebsite);
    setProjectName(`${template.name} Project`.slice(0, 80));
    setActivePageId(nextWebsite.pages[0]?.id || null);
    setActiveSectionId(null);
    setSelectedSectionIds([]);
    setMessage(`${template.label} template applied. Edit the content, then save or publish your website.`);
  };

  const activePage = website.pages.find(p => p.id === activePageId) || website.pages[0];
  const activeSection = activePage?.sections.find(s => s.id === activeSectionId);

  useEffect(() => {
    const targetId = pendingManagerFocusRef.current;
    if (!targetId) return;
    pendingManagerFocusRef.current = null;
    document.getElementById(targetId)?.focus();
  }, [website.pages, activePage?.id, activePage?.sections]);

  const selectSectionInPage = (pageId, sectionId, multiSelect = false) => {
    const samePage = activePageId === pageId;
    if (!samePage) preserveSectionSelectionPageRef.current = pageId;
    setActivePageId(pageId);
    if (multiSelect && samePage) {
      const selection = toggleWebsiteStudioSectionSelection(selectedSectionIds, sectionId, activeSectionId);
      setSelectedSectionIds(selection.selectedSectionIds);
      setActiveSectionId(selection.activeSectionId);
    } else {
      setActiveSectionId(sectionId);
      setSelectedSectionIds([sectionId]);
    }
  };

  useEffect(() => {
    if (preserveSectionSelectionPageRef.current === activePageId) {
      preserveSectionSelectionPageRef.current = null;
      return;
    }
    preserveSectionSelectionPageRef.current = null;
    setSelectedSectionIds([]);
  }, [activePageId]);

  const alignSelectedSections = textAlign => {
    if (!activePage || selectedSectionIds.length < 2) return;
    const selectedIds = new Set(selectedSectionIds);
    const pageId = activePage.id;
    setWebsite(current => current.pages.some(page => page.id === pageId)
      ? selectedSectionIds.reduce((next, sectionId) => updateWebsiteLinkedComponent(next, pageId, sectionId, { textAlign }), current)
      : current);
    setMessage(`Aligned ${selectedIds.size} selected sections.`);
  };

  useEffect(() => {
    if (!activePageId && website.pages[0]) setActivePageId(website.pages[0].id);
  }, [website.pages, activePageId]);

  useEffect(() => {
    const projectId = localStorage.getItem("acu-open-account-project-id");
    if (!projectId) return;
    localStorage.removeItem("acu-open-account-project-id");
    let cancelled = false;
    (async () => {
      try {
        const authHeaders = await getPlatformAuthHeaders();
        if (!authHeaders.Authorization) throw new Error("Sign in under My Account before opening account cloud projects.");
        const response = await fetch("/api/cloud-project", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ action: "account_load", projectId })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || "Account cloud project could not be opened.");
        if (cancelled) return;
        const loaded = normalizeWebsite(data.project);
        replaceWebsiteAndResetHistory(loaded);
        setActivePageId(loaded.pages[0]?.id || null);
        setActiveSectionId(null);
        setMessage("Account cloud project opened: " + (data.projectName || loaded.name));
      } catch (error) {
        if (!cancelled) setMessage(error.message || "Could not open account cloud project.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Keep publish/domain panels in sync when the website or its hosting state changes.
  useEffect(() => {
    setPublishedUrl(website.publishedUrl || "");
    setCustomDomainResult(website.customDomain || null);
    setCustomDomainInput("");
    setSharedDomainInput(website.sharedDomain?.domain || "");
    setSharedDomainResult(website.sharedDomain || null);
    setSharedReleases([]);
    setCurrentSharedReleaseId("");
    setShowSharedReleases(false);
  }, [website.projectId, website.publishedUrl, website.customDomain, website.sharedDomain]);

  // Read shared custom-domain readiness without exposing credentials or changing provider state.
  useEffect(() => {
    let current = true;
    if (website.hostingProvider !== "shared" || !publishedUrl) {
      setSharedDomainCapability(null);
      return () => { current = false; };
    }
    setSharedDomainCapability(null);
    fetch("/api/shared-domain", { cache: "no-store" })
      .then(async response => ({ ...(await response.json().catch(() => ({}))), httpReady: response.ok }))
      .then(data => { if (current) setSharedDomainCapability(data); })
      .catch(() => {
        if (current) setSharedDomainCapability({ ready: false, message: "Could not read shared custom-domain readiness in this environment." });
      });
    return () => { current = false; };
  }, [website.projectId, website.hostingProvider, publishedUrl]);

  // Keep Rendered Website preview navigation inside the editor. Only accept
  // messages from this exact sandboxed iframe and only for pages in this project.
  useEffect(() => {
    const handlePreviewNavigation = event => {
      if (event.source !== previewFrameRef.current?.contentWindow) return;
      if (event.data?.type !== "acu-website-preview:navigate") return;
      const targetPage = website.pages.find(page => page.id === event.data.pageId);
      if (!targetPage) return;
      setActivePageId(targetPage.id);
      setActiveSectionId(null);
    };
    window.addEventListener("message", handlePreviewNavigation);
    return () => window.removeEventListener("message", handlePreviewNavigation);
  }, [website.pages]);

  // Inbox messages and retention controls are project-scoped. Activation is set
  // explicitly by cloud load/save versus local/import flows so a cloud-loaded
  // project's already-active inbox is not incorrectly reset after the load.
  useEffect(() => {
    setInboxMessages([]);
    setInboxHasMore(false);
    setInboxRetentionDays("90");
  }, [website.projectId]);

  // Keep up to 50 website snapshots for reliable Undo / Redo.
  useEffect(() => {
    if (!historyReadyRef.current) {
      historyReadyRef.current = true;
      historyProjectIdRef.current = website.projectId;
      previousWebsiteRef.current = website;
      return;
    }
    if (historyProjectIdRef.current !== website.projectId) {
      historyProjectIdRef.current = website.projectId;
      previousWebsiteRef.current = website;
      skipHistoryRef.current = false;
      const resetHistory = resetWebsiteHistory();
      undoStackRef.current = resetHistory.undoStack;
      redoStackRef.current = resetHistory.redoStack;
      setUndoStack(resetHistory.undoStack);
      setRedoStack(resetHistory.redoStack);
      setActivePageId(website.pages[0]?.id || null);
      setActiveSectionId(null);
      return;
    }
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      previousWebsiteRef.current = website;
      return;
    }
    const history = recordWebsiteHistoryChange(undoStackRef.current, redoStackRef.current, previousWebsiteRef.current);
    undoStackRef.current = history.undoStack;
    redoStackRef.current = history.redoStack;
    setUndoStack(history.undoStack);
    setRedoStack(history.redoStack);
    previousWebsiteRef.current = website;
  }, [website]);

  const undoWebsiteChange = () => {
    const history = undoWebsiteHistory(undoStackRef.current, redoStackRef.current, website);
    if (!history.changed) return;
    skipHistoryRef.current = true;
    previousWebsiteRef.current = history.website;
    undoStackRef.current = history.undoStack;
    redoStackRef.current = history.redoStack;
    setRedoStack(history.redoStack);
    setUndoStack(history.undoStack);
    setWebsite(history.website);
    setMessage("Last change undone.");
  };

  const redoWebsiteChange = () => {
    const history = redoWebsiteHistory(undoStackRef.current, redoStackRef.current, website);
    if (!history.changed) return;
    skipHistoryRef.current = true;
    previousWebsiteRef.current = history.website;
    undoStackRef.current = history.undoStack;
    redoStackRef.current = history.redoStack;
    setUndoStack(history.undoStack);
    setRedoStack(history.redoStack);
    setWebsite(history.website);
    setMessage("Change restored.");
  };

  // Standard editor shortcuts are active only inside Website Studio. Native
  // text-field/contenteditable undo remains untouched.
  useEffect(() => {
    const handleHistoryShortcut = event => {
      if (!event.target?.closest?.(".website-studio-workspace")) return;
      const action = getWebsiteHistoryShortcut(event);
      if (!action) return;
      event.preventDefault();
      if (action === "undo") undoWebsiteChange();
      else redoWebsiteChange();
    };
    window.addEventListener("keydown", handleHistoryShortcut);
    return () => window.removeEventListener("keydown", handleHistoryShortcut);
  }, [website, undoStack, redoStack]);

  // A device-local directory stores project metadata only. Owner Keys remain
  // in the in-memory credential vault and are never written to browser storage.
  useEffect(() => {
    try {
      localStorage.setItem("acu-website-cloud-project-index", JSON.stringify(
        normalizeCloudProjectDirectory(cloudProjects, safePublishedUrl)
      ));
    } catch (error) {
      console.warn("Could not save the local cloud-project directory:", error?.message || error);
    }
  }, [cloudProjects]);

  // Keep project content and its stable Website ID on this device. The private
  // Owner Key is stripped by persistCurrentWebsite and stays in the memory-only vault.
  useEffect(() => scheduleCurrentWebsiteAutosave(
    window.setTimeout.bind(window),
    window.clearTimeout.bind(window),
    () => {
      const saved = persistCurrentWebsite(
        () => window.localStorage,
        website,
        error => console.warn("Could not persist the current Website Studio project:", error?.message || error)
      );
      if (saved) {
        localAutosaveFailureNotifiedRef.current = false;
      } else if (!localAutosaveFailureNotifiedRef.current) {
        localAutosaveFailureNotifiedRef.current = true;
        diagnosticsRef.current?.record("project_save", {
          area: "projects",
          outcome: "error",
          reasonCode: "quota"
        });
        setMessage("Device autosave failed because browser storage is full or unavailable. Your current editor content is still open, but the latest changes may not survive a reload. Download a private project backup before leaving, then free device storage and retry.", "warning");
      }
    },
    250
  ), [website]);

  useEffect(() => attachCurrentWebsiteFlush(
    window,
    () => currentWebsiteRef.current,
    () => window.localStorage,
    error => console.warn("Could not flush the current Website Studio project:", error?.message || error)
  ), []);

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

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY);
      setPromptLibrary(normalizePromptLibrary(stored ? JSON.parse(stored) : null));
    } catch {
      setPromptLibrary(createEmptyPromptLibrary());
      setPromptLibraryNotice("Local prompt storage is unavailable. Prompts will remain only in this open session.");
    }
    setPromptLibraryLoaded(true);
  }, []);

  useEffect(() => {
    if (!promptLibraryLoaded) return;
    try {
      window.localStorage.setItem(PROMPT_LIBRARY_STORAGE_KEY, JSON.stringify(normalizePromptLibrary(promptLibrary)));
    } catch {
      setPromptLibraryNotice("Could not save the prompt library on this device. Your current prompt remains in the editor.");
    }
  }, [promptLibrary, promptLibraryLoaded]);

  const trackPromptHistory = (mode, value = prompt) => {
    const text = String(value || "").trim();
    if (!text) return;
    setPromptLibrary(current => current.historyEnabled
      ? recordPromptHistoryEntry(current, { id: makeId(), text, mode, now: Date.now() })
      : current);
  };

  const updateWebsite = (changes) => setWebsite(current => ({ ...current, ...changes }));

  const moveSelectedMediaToFolder = () => {
    if (!selectedMediaAsset) return;
    const nextFolders = updateMediaFolderAssignment(website.mediaFolders, selectedMediaAsset.id, mediaFolderDraft);
    updateWebsite({ mediaFolders: nextFolders });
    const folder = nextFolders[selectedMediaAsset.id] || "Unsorted";
    setMediaFolderDraft(folder === "Unsorted" ? "" : folder);
    setMessage(folder === "Unsorted" ? "Moved to Unsorted." : `Moved to ${folder}.`, "success");
  };

  const addMediaUrlToLibrary = () => {
    const source = String(mediaUrlDraft || "").trim();
    const type = mediaUrlType;
    const existing = mediaAssets.find(asset => asset.source === source &&
      (asset.type === type || ((type === "image" || type === "icon") && (asset.type === "image" || asset.type === "icon"))));
    if (existing) {
      setSelectedMediaId(existing.id);
      setMediaNameDraft(existing.name);
      setMediaAltDraft(existing.alt || "");
      setMediaRightsDraft(existing.rightsStatus || "unknown");
      setMediaAttributionDraft(existing.attribution || "");
      setMediaLicenseUrlDraft(existing.licenseUrl || "");
      setMediaSourceUrlDraft(existing.sourceUrl || "");
      setMediaFolderDraft(existing.folder === "Unsorted" ? "" : existing.folder);
      setMessage("This URL is already available in the Project Media Library.", "success");
      return;
    }
    let name = "Linked " + type;
    try {
      const url = new URL(source);
      const lastPart = url.pathname.split("/").filter(Boolean).pop();
      if (lastPart) name = decodeURIComponent(lastPart).slice(0, 120) || name;
    } catch {
      setMessage("Enter a valid HTTPS media URL without username or password credentials.", "warning");
      return;
    }
    const result = addMediaAsset(website.mediaLibraryAssets, {
      id: makeId(), name, type, source, folder: "Unsorted", alt: ""
    });
    if (!result.added) {
      const message = result.reason === "limit"
        ? "The Project Media Library is full (50 assets). Remove an asset before adding another."
        : result.reason === "duplicate"
          ? "This media URL is already in the Project Media Library."
          : type === "video"
            ? "Use an HTTPS video URL ending in .mp4, .webm, .ogv, .mov or .m4v without credentials."
            : type === "audio"
              ? "Use an HTTPS audio URL ending in .mp3, .m4a, .aac, .wav, .ogg, .oga, .opus or .flac without credentials."
              : "Enter a valid supported HTTPS media URL.";
      setMessage(message, "warning");
      return;
    }
    updateWebsite({ mediaLibraryAssets: result.assets });
    setSelectedMediaId(stableMediaId(type, source));
    setMediaNameDraft(name);
    setMediaAltDraft("");
    setMediaRightsDraft("unknown");
    setMediaAttributionDraft("");
    setMediaLicenseUrlDraft("");
    setMediaSourceUrlDraft("");
    setMediaFolderDraft("");
    setMediaUrlDraft("");
    setMessage("Secure media URL added to the Project Media Library. It is ready to reuse.", "success");
  };

  const saveSelectedMediaMetadata = () => {
    if (!selectedMediaAsset) return;
    if (mediaRightsDraft.startsWith("cc-by") && !mediaAttributionDraft.trim()) {
      setMessage("Add the creator attribution required by this Creative Commons license before saving.", "warning");
      return;
    }
    if (mediaRightsDraft === "licensed" && !mediaLicenseUrlDraft.trim()) {
      setMessage("Add the license terms URL so this licensed asset can be reviewed.", "warning");
      return;
    }
    setWebsite(current => updateMediaAssetMetadataInWebsite(current, selectedMediaAsset.id, {
      name: mediaNameDraft,
      alt: mediaAltDraft,
      rightsStatus: mediaRightsDraft,
      attribution: mediaAttributionDraft,
      licenseUrl: mediaLicenseUrlDraft,
      sourceUrl: mediaSourceUrlDraft
    }));
    setMessage("Media ownership, license and attribution details saved to this project.", "success");
  };

  const deleteSelectedMediaAsset = () => {
    if (!selectedMediaAsset) return;
    const detail = selectedMediaAsset.type === "font"
      ? `Remove custom font “${selectedMediaAsset.name}” from this project?`
      : `Remove “${selectedMediaAsset.name}” and all managed page references (${selectedMediaAsset.usageCount} use(s))?`;
    if (!window.confirm(detail)) return;
    setWebsite(current => removeMediaAssetFromWebsite(current, selectedMediaAsset));
    setSelectedMediaId("");
    setMessage(`Removed ${selectedMediaAsset.name} from the project media library.`, "success");
  };

  const blogCMSRequest = async (action, extra = {}) => {
    const authHeaders = await getPlatformAuthHeaders();
    if (!website.ownerKey && !authHeaders.Authorization) throw new Error("पहले Website को Save to Cloud करें या My Account में sign in करें।");
    const response = await fetch("/api/website-blog", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ projectId: website.projectId, ownerKey: website.ownerKey, action, ...extra })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.error || "Blog CMS request failed.");
    return data;
  };

  const loadBlogCMS = async () => {
    setBlogLoading(true);
    try {
      const [posts, categories] = await Promise.all([
        blogCMSRequest("list"),
        blogCMSRequest("list_categories")
      ]);
      setBlogPosts(posts.posts || []);
      setBlogCategories(categories.categories || []);
      setMessage("Blog CMS content loaded securely for this website.");
    } catch (error) {
      setMessage(error.message || "Could not load Blog CMS.");
    } finally {
      setBlogLoading(false);
    }
  };

  const insertBlogImage = (asCover = false) => {
    const candidate = String(blogImageUrl || "").trim();
    let safeUrl = "";
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" && parsed.hostname && !parsed.username && !parsed.password && candidate.length <= 2048) safeUrl = parsed.href;
    } catch {}
    if (!safeUrl) {
      setMessage("Image URL must be a valid HTTPS address without embedded credentials.");
      return;
    }
    const alt = String(blogImageAlt || "").trim().slice(0, 180) || "Article image";
    if (asCover) {
      setBlogDraft(old => ({ ...old, coverImageUrl: safeUrl }));
      setMessage("Cover image URL added. Check its preview before saving.");
    } else {
      const markdown = `![${alt.split("]").join("").replaceAll("\\n", " ").replaceAll("\\r", " ")}](${safeUrl})`;
      const textarea = blogContentRef.current;
      const selectionStart = Number.isInteger(textarea?.selectionStart) ? textarea.selectionStart : blogDraft.contentMarkdown.length;
      const selectionEnd = Number.isInteger(textarea?.selectionEnd) ? textarea.selectionEnd : selectionStart;
      let nextCursor = selectionStart;
      setBlogDraft(old => {
        const source = String(old.contentMarkdown || "");
        const start = Math.min(selectionStart, source.length);
        const end = Math.min(Math.max(selectionEnd, start), source.length);
        const before = source.slice(0, start);
        const after = source.slice(end);
        const prefix = before ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
        const suffix = after ? (after.startsWith("\n") ? "" : "\n\n") : "\n";
        const insertion = prefix + markdown + suffix;
        nextCursor = before.length + insertion.length;
        return { ...old, contentMarkdown: before + insertion + after };
      });
      window.setTimeout(() => {
        const editor = blogContentRef.current;
        if (!editor) return;
        editor.focus();
        editor.setSelectionRange(nextCursor, nextCursor);
      }, 0);
      setMessage("Image Markdown inserted at the cursor position.");
    }
  };

  const saveBlogDraft = async () => {
    const prepared = prepareBlogPostPayload(blogDraft);
    if (prepared.errors.length) {
      setMessage(prepared.errors.join(" "));
      return;
    }
    setBlogLoading(true);
    try {
      const payload = prepared.payload;
      const data = await blogCMSRequest(blogDraft.id ? "update_post" : "create_post", payload);
      setBlogDraft({ id: "", title: "", slug: "", excerpt: "", contentMarkdown: "", authorName: "", coverImageUrl: "", tags: "", categoryId: "", status: "draft", seoTitle: "", seoDescription: "" });
      const [posts, categories] = await Promise.all([blogCMSRequest("list"), blogCMSRequest("list_categories")]);
      setBlogPosts(posts.posts || []);
      setBlogCategories(categories.categories || []);
      setMessage(blogDraft.id ? "Article updated." : "Article saved to Blog CMS.");
    } catch (error) {
      setMessage(error.message || "Could not save article.");
    } finally {
      setBlogLoading(false);
    }
  };

  const createBlogCategory = async () => {
    if (!blogCategoryName.trim()) return;
    setBlogLoading(true);
    try {
      await blogCMSRequest("create_category", { name: blogCategoryName.trim() });
      const data = await blogCMSRequest("list_categories");
      setBlogCategories(data.categories || []);
      setBlogCategoryName("");
      setMessage("Blog category created.");
    } catch (error) {
      setMessage(error.message || "Could not create category.");
    } finally {
      setBlogLoading(false);
    }
  };

  const saveBlogCategory = async () => {
    if (!blogCategoryDraft.name.trim()) return;
    setBlogLoading(true);
    try {
      await blogCMSRequest(blogCategoryDraft.id ? "update_category" : "create_category", {
        ...(blogCategoryDraft.id ? { id: blogCategoryDraft.id } : {}),
        name: blogCategoryDraft.name.trim()
      });
      const data = await blogCMSRequest("list_categories");
      setBlogCategories(data.categories || []);
      setBlogCategoryDraft({ id: "", name: "" });
      setBlogCategoryName("");
      setMessage(blogCategoryDraft.id ? "Blog category updated." : "Blog category created.");
    } catch (error) {
      setMessage(error.message || "Could not save Blog category.");
    } finally {
      setBlogLoading(false);
    }
  };

  const deleteBlogCategory = async id => {
    if (!window.confirm("Delete this Blog category? Articles will remain published but become uncategorized.")) return;
    setBlogLoading(true);
    try {
      await blogCMSRequest("delete_category", { id });
      const data = await blogCMSRequest("list_categories");
      setBlogCategories(data.categories || []);
      if (blogDraft.categoryId === id) setBlogDraft(old => ({ ...old, categoryId: "" }));
      if (blogCategoryDraft.id === id) setBlogCategoryDraft({ id: "", name: "" });
      setMessage("Blog category deleted.");
    } catch (error) {
      setMessage(error.message || "Could not delete Blog category.");
    } finally {
      setBlogLoading(false);
    }
  };

  const storeRequest = async (action, extra = {}) => {
    const authHeaders = await getPlatformAuthHeaders();
    if (!website.ownerKey && !authHeaders.Authorization) throw new Error("पहले Website को Save to Cloud करें या My Account में sign in करें।");
    const response = await fetch("/api/website-store", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders }, body: JSON.stringify({ projectId: website.projectId, ownerKey: website.ownerKey, action, ...extra }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.error || "Store request failed.");
    return data;
  };
  const loadStoreWorkspace = async () => {
    setStoreLoading(true);
    try {
      const [p, cats, orders, settings] = await Promise.all([storeRequest("list_products"), storeRequest("list_categories"), storeRequest("list_orders"), storeRequest("get_settings")]);
      setStoreProducts(p.products || []); setStoreCategories(cats.categories || []); setStoreOrders(orders.orders || []); setStoreSettings(settings.settings || { store_name: "", currency: "INR", cod_enabled: 1, shipping_fee_minor: 0, tax_rate_bps: 0, tax_label: "Tax", tax_shipping_enabled: 0, low_stock_threshold: 5, terms_url: "", privacy_policy_url: "", shipping_policy_url: "", returns_policy_url: "" });
      setMessage("Store catalog and orders loaded for this website.");
    } catch (error) { setMessage(error.message || "Could not load Store Manager."); }
    finally { setStoreLoading(false); }
  };
  const saveStoreSettings = async () => {
    const fee = Number(storeSettings.shipping_fee_major ?? (Number(storeSettings.shipping_fee_minor || 0) / 100));
    const taxRate = Number(storeSettings.tax_rate_percent ?? (Number(storeSettings.tax_rate_bps || 0) / 100));
    const lowStockThreshold = Number(storeSettings.low_stock_threshold ?? 5);
    if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100 || !Number.isInteger(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 100000) { setMessage("Enter a valid shipping fee, tax rate and whole-number low-stock threshold from 0 to 100000."); return; }
    setStoreLoading(true);
    try {
      const data = await storeRequest("update_settings", {
        storeName: storeSettings.store_name || "",
        currency: storeSettings.currency || "INR",
        codEnabled: !!storeSettings.cod_enabled,
        shippingFeeMinor: Math.round(fee * 100),
        taxRateBps: Math.round(taxRate * 100),
        taxLabel: storeSettings.tax_label || "Tax",
        taxShippingEnabled: !!storeSettings.tax_shipping_enabled,
        lowStockThreshold,
        termsUrl: storeSettings.terms_url || "",
        privacyPolicyUrl: storeSettings.privacy_policy_url || "",
        shippingPolicyUrl: storeSettings.shipping_policy_url || "",
        returnsPolicyUrl: storeSettings.returns_policy_url || ""
      });
      setStoreSettings(data.settings);
      setStoreDraft(old => ({ ...old, currency: data.settings.currency }));
      setMessage("Store settings saved.");
    } catch (error) { setMessage(error.message || "Could not save store settings."); }
    finally { setStoreLoading(false); }
  };

  const saveStoreCategory = async () => {
    if (!storeCategoryDraft.name.trim()) return;
    setStoreLoading(true);
    try {
      await storeRequest(storeCategoryDraft.id ? "update_category" : "create_category", {
        ...(storeCategoryDraft.id ? { id: storeCategoryDraft.id } : {}),
        name: storeCategoryDraft.name.trim()
      });
      const data = await storeRequest("list_categories");
      setStoreCategories(data.categories || []);
      setStoreCategoryDraft({ id: "", name: "" });
      setMessage(storeCategoryDraft.id ? "Store category updated." : "Store category created.");
    } catch (error) { setMessage(error.message || "Could not save store category."); }
    finally { setStoreLoading(false); }
  };
  const deleteStoreCategory = async id => {
    if (!window.confirm("Delete this category? Products in it will remain in the store but become uncategorized.")) return;
    setStoreLoading(true);
    try {
      await storeRequest("delete_category", { id });
      const [cats, products] = await Promise.all([storeRequest("list_categories"), storeRequest("list_products")]);
      setStoreCategories(cats.categories || []);
      setStoreProducts(products.products || []);
      if (storeCategoryDraft.id === id) setStoreCategoryDraft({ id: "", name: "" });
      setStoreDraft(old => old.categoryId === id ? { ...old, categoryId: "" } : old);
      setMessage("Store category deleted; products were kept.");
    } catch (error) { setMessage(error.message || "Could not delete store category."); }
    finally { setStoreLoading(false); }
  };
  const saveStoreProduct = async () => {
    const priceMajor = Number(storeDraft.price), compareMajor = storeDraft.compareAtPrice === "" ? null : Number(storeDraft.compareAtPrice);
    if (!Number.isFinite(priceMajor) || priceMajor < 0 || (compareMajor !== null && (!Number.isFinite(compareMajor) || compareMajor < 0))) { setMessage("Please enter a valid product price."); return; }
    setStoreLoading(true);
    try {
      const payload = { ...storeDraft, priceMinor: Math.round(priceMajor * 100), compareAtMinor: compareMajor === null ? null : Math.round(compareMajor * 100), inventoryQuantity: storeDraft.inventoryQuantity === "" ? null : Number(storeDraft.inventoryQuantity) };
      await storeRequest(storeDraft.id ? "update_product" : "create_product", payload);
      const data = await storeRequest("list_products"); setStoreProducts(data.products || []);
      setStoreDraft({ id: "", name: "", slug: "", sku: "", description: "", imageUrl: "", price: "", compareAtPrice: "", currency: "INR", inventoryQuantity: "", categoryId: "", isActive: true });
      setMessage("Product saved to the real Store catalog.");
    } catch (error) { setMessage(error.message || "Could not save product."); }
    finally { setStoreLoading(false); }
  };
  const editStoreProduct = product => setStoreDraft({
    id: product.id, name: product.name || "", slug: product.slug || "", sku: product.sku || "", description: product.description || "",
    imageUrl: product.imageUrl || "", price: (product.priceMinor / 100).toFixed(2),
    compareAtPrice: product.compareAtMinor == null ? "" : (product.compareAtMinor / 100).toFixed(2),
    currency: product.currency || "INR", inventoryQuantity: product.inventoryQuantity == null ? "" : String(product.inventoryQuantity),
    categoryId: product.categoryId || "", isActive: !!product.isActive
  });
  const archiveStoreProduct = async id => {
    if (!window.confirm("Archive this product? It will disappear from the public catalog but remain in existing order records.")) return;
    setStoreLoading(true);
    try { await storeRequest("archive_product", { id }); const data = await storeRequest("list_products"); setStoreProducts(data.products || []); setMessage("Product archived."); }
    catch (error) { setMessage(error.message || "Could not archive product."); }
    finally { setStoreLoading(false); }
  };
  const downloadStoreOrdersCsv = () => {
    if (!filteredStoreOrders.length) return;
    const blob = new Blob(["\uFEFF", buildStoreOrdersCsv(filteredStoreOrders)], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `${slugify(website.name)}-store-orders.csv`, {
      documentRef: document,
      urlApi: URL,
      schedule: window.setTimeout.bind(window),
      revokeDelayMs: 60000
    });
    setMessage(`Exported ${filteredStoreOrders.length} Store orders to CSV.`);
  };

  const downloadStoreProductsCsv = () => {
    if (!filteredStoreProducts.length) return;
    const blob = new Blob(["\uFEFF", buildStoreProductsCsv(filteredStoreProducts)], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `${slugify(website.name)}-store-products.csv`, {
      documentRef: document,
      urlApi: URL,
      schedule: window.setTimeout.bind(window),
      revokeDelayMs: 60000
    });
    setMessage(`Exported ${filteredStoreProducts.length} Store products to CSV.`);
  };
  const downloadStoreCategoriesCsv = () => {
    if (!filteredStoreCategories.length) return;
    const blob = new Blob(["\uFEFF", buildStoreCategoriesCsv(filteredStoreCategories)], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `${slugify(website.name)}-store-categories.csv`, { documentRef: document, urlApi: URL, schedule: window.setTimeout.bind(window), revokeDelayMs: 60000 });
    setMessage(`Exported ${filteredStoreCategories.length} Store categories to CSV.`);
  };
  const updateStoreOrderStatus = async (id, status) => {
    setStoreLoading(true);
    try { await storeRequest("update_order_status", { id, status }); const [data, products] = await Promise.all([storeRequest("list_orders"), storeRequest("list_products")]); setStoreOrders(data.orders || []); setStoreProducts(products.products || []); setMessage("Order status updated."); }
    catch (error) { setMessage(error.message || "Could not update order."); }
    finally { setStoreLoading(false); }
  };
  const markStoreOrderPaid = async id => {
    if (!window.confirm("Confirm that Cash on Delivery payment has actually been collected for this delivered order?")) return;
    setStoreLoading(true);
    try { await storeRequest("mark_order_paid", { id }); const data = await storeRequest("list_orders"); setStoreOrders(data.orders || []); setMessage("COD payment marked as collected."); }
    catch (error) { setMessage(error.message || "Could not update payment status."); }
    finally { setStoreLoading(false); }
  };

  const editBlogPost = post => setBlogDraft({
    id: post.id, title: post.title || "", slug: post.slug || "", excerpt: post.excerpt || "",
    contentMarkdown: post.contentMarkdown || "", authorName: post.authorName || "",
    coverImageUrl: post.coverImageUrl || "", tags: (post.tags || []).join(", "),
    categoryId: post.categoryId || "", status: post.status || "draft",
    seoTitle: post.seoTitle || "", seoDescription: post.seoDescription || ""
  });

  const deleteBlogPost = async id => {
    if (!window.confirm("Delete this article permanently?")) return;
    setBlogLoading(true);
    try {
      await blogCMSRequest("delete_post", { id });
      const data = await blogCMSRequest("list");
      setBlogPosts(data.posts || []);
      setMessage("Article deleted.");
    } catch (error) {
      setMessage(error.message || "Could not delete article.");
    } finally {
      setBlogLoading(false);
    }
  };

  const updatePage = (pageId, changes) => {
    setWebsite(current => ({
      ...current,
      pages: current.pages.map(page => page.id === pageId ? { ...page, ...changes } : page)
    }));
  };

  const detachActiveReusableComponent = () => {
    if (!activePage || !activeSection?.linkedComponentId) return;
    setWebsite(current => detachReusableComponentInstance(current, activePage.id, activeSection.id));
    setMessage("This section is now independent. Other linked instances remain connected.");
  };

  const updateSection = (sectionId, changes) => {
    if (!activePage) return;
    const pageId = activePage.id;
    setWebsite(current => updateWebsiteLinkedComponent(current, pageId, sectionId, changes));
  };

  const useSelectedMediaAsset = (target) => {
    if (!selectedMediaAsset) return;
    if (selectedMediaAsset.type === "font") {
      const family = selectedMediaAsset.family || `"${selectedMediaAsset.name}", sans-serif`;
      updateWebsite({ theme: {
        ...website.theme,
        font: target === "heading" ? website.theme.font : family,
        headingFont: target === "body" ? website.theme.headingFont : family
      } });
      setMessage(`Applied ${selectedMediaAsset.name} to ${target === "heading" ? "headings" : "body text"}.`, "success");
      return;
    }
    if (!activeSection) {
      setMessage("Select a section first, then choose where to use this media asset.", "warning");
      return;
    }
    const field = selectedMediaAsset.type === "video" ? "videoUrl"
      : selectedMediaAsset.type === "audio" ? "audioUrl"
      : target === "hero" ? "heroBackgroundImage"
      : target === "icon" || selectedMediaAsset.type === "icon" ? "iconImage" : "image";
    if (!canReuseEmbeddedImage(website, activeSection.id, field, selectedMediaAsset.source, 900000, selectedMediaAsset.libraryAssetId || "")) {
      setMessage("This reuse would exceed the 900 KB embedded-image budget for reliable Cloud Save. Remove another embedded image or use a secure HTTPS image URL.", "warning");
      return;
    }
    const pageId = activePage.id;
    const sectionId = activeSection.id;
    const libraryAssetId = selectedMediaAsset.libraryAssetId;
    const changes = { [field]: selectedMediaAsset.source };
    if (field === "image") changes.imageAlt = selectedMediaAsset.alt || "";
    setWebsite(current => {
      const updated = updateWebsiteLinkedComponent(current, pageId, sectionId, changes);
      return libraryAssetId
        ? { ...updated, mediaLibraryAssets: (updated.mediaLibraryAssets || []).filter(asset => asset.id !== libraryAssetId) }
        : updated;
    });
    setMessage(`Applied ${selectedMediaAsset.name} to the selected section.`, "success");
  };

  const addPage = () => {
    if (website.pages.length >= 8) return setMessage("Maximum 8 pages allowed.");
    const title = `New Page ${website.pages.length}`;
    const page = {
      id: createUniquePageId(website.pages, makeId()), title, slug: uniquePageSlug(title, website.pages),
      seoTitle: "",
      seoDescription: "",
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
      id: createUniquePageId(website.pages, makeId()),
      title: `${page.title} Copy`,
      slug: uniquePageSlug(page.title + "-copy", website.pages),
      sections: page.sections.map((s, index, copied) => ({ ...s, id: createUniqueSectionId(copied.slice(0, index), makeId()), linkedComponentId: "" }))
    };
    updateWebsite({ pages: [...website.pages, copy] });
    setActivePageId(copy.id);
  };

  const deletePage = (pageId) => {
    if (website.pages.length <= 1) return setMessage("At least one page is required.");
    if (!window.confirm("Delete this page and all of its sections? This action cannot be undone. Save a project backup first if needed.")) return;
    const pages = website.pages.filter(p => p.id !== pageId);
    if (pages.length === website.pages.length) return;
    pendingManagerFocusRef.current = "ws-pages-manager-heading";
    updateWebsite({ pages });
    if (activePageId === pageId) {
      setActivePageId(pages[0].id);
      setActiveSectionId(null);
    }
  };

  const saveActiveSectionAsReusable = () => {
    if (!activeSection) return setMessage("Select a section before saving it as a reusable component.");
    const name = String(reusableComponentName || activeSection.title || activeSection.type || "Reusable Component").trim().slice(0, 80);
    if (!name) return setMessage("Enter a name for this reusable component.");
    if ((website.reusableComponents || []).length >= 30) {
      return setMessage("Maximum 30 reusable components reached. Delete one before saving another.");
    }
    const snapshot = JSON.parse(JSON.stringify({ ...activeSection, linkedComponentId: "" }));
    setWebsite(current => {
      const reusableComponents = current.reusableComponents || [];
      if (reusableComponents.length >= 30) return current;
      const id = createUniqueReusableComponentId(reusableComponents, makeId());
      return {
        ...current,
        reusableComponents: [
          ...reusableComponents,
          { id, name, section: { ...snapshot, id: makeId() } }
        ]
      };
    });
    setReusableComponentName("");
    setMessage("Reusable component saved in this website project.");
  };

  const insertReusableComponent = (componentId, linkMode = "copy") => {
    if (!activePage) return setMessage("Select a page before inserting a reusable component.");
    if (activePage.sections.length >= 20) return setMessage("Maximum 20 sections per page.");
    const component = (website.reusableComponents || []).find(item => item.id === componentId);
    if (!component) return;
    let section = { ...JSON.parse(JSON.stringify(component.section)), id: createUniqueSectionId(activePage.sections, makeId()), linkedComponentId: "" };
    if (linkMode === "linked") section = attachReusableComponentLink(section, component.id);
    if (Array.isArray(section.items)) section.items = [...section.items];
    updatePage(activePage.id, { sections: [...activePage.sections, section] });
    setActiveSectionId(section.id);
    setSelectedSectionIds([section.id]);
    setMessage("Reusable component inserted into the selected page.");
  };

  const exportReusableComponent = componentId => {
    const component = (website.reusableComponents || []).find(item => item.id === componentId);
    if (!component) return;
    try {
      const bundle = createReusableComponentPackage(component, {
        nextId: makeId, slugify, safeLinkTarget, safeImageSource, normalizeSectionDesign
      });
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `${slugify(component.name)}-acu-component.json`, {
        documentRef: document,
        urlApi: URL,
        schedule: window.setTimeout.bind(window),
        revokeDelayMs: 60000
      });
      setMessage("Reusable component package exported. It contains section data only, not project credentials.");
    } catch (error) {
      setMessage(error.message || "Could not export this reusable component.");
    }
  };

  const importReusableComponent = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size <= 0 || file.size > 256 * 1024) {
        throw new Error("Reusable component JSON must be between 1 byte and 256 KB.");
      }
      if ((website.reusableComponents || []).length >= 30) {
        throw new Error("Maximum 30 reusable components reached. Delete one before importing another.");
      }
      const parsed = parseWebsiteProjectBackup(await file.text());
      const component = parseReusableComponentPackage(parsed, {
        nextId: makeId, slugify, safeLinkTarget, safeImageSource, normalizeSectionDesign
      });
      setWebsite(current => {
        const reusableComponents = current.reusableComponents || [];
        if (reusableComponents.length >= 30) return current;
        const id = createUniqueReusableComponentId(reusableComponents, component.id);
        return {
          ...current,
          reusableComponents: [...reusableComponents, { ...component, id }]
        };
      });
      setMessage(`Imported "${component.name}". Its semantic design-token references use this project's token palette.`);
    } catch (error) {
      setMessage(error.message || "Could not import this reusable component package.");
    } finally {
      event.target.value = "";
    }
  };

  const deleteReusableComponent = componentId => {
    setWebsite(current => removeReusableComponentAndDetach(current, componentId));
    setMessage("Reusable component removed. Linked sections were detached and their current content was preserved.");
  };

  const addSection = (type) => {
    if (!activePage || activePage.sections.length >= 20) {
      return setMessage("Maximum 20 sections per page.");
    }
    const section = {
      id: createUniqueSectionId(activePage.sections, makeId()), type, title: type.charAt(0).toUpperCase() + type.slice(1),
      subtitle: "Write a short subtitle here.",
      content: "Add your content here.",
      buttonText: type === "hero" || type === "cta" ? "Learn More" : "",
      items: type === "features" || type === "services" ? ["First item", "Second item", "Third item"] : []
    };
    updatePage(activePage.id, { sections: [...activePage.sections, section] });
    setActiveSectionId(section.id);
    setSelectedSectionIds([section.id]);
  };

  const removeSection = (sectionId) => {
    if (!activePage) return;
    if (typeof window !== "undefined" && !window.confirm("Delete this section? This action cannot be undone.")) return;
    pendingManagerFocusRef.current = "ws-section-manager-heading";
    updatePage(activePage.id, {
      sections: activePage.sections.filter(s => s.id !== sectionId)
    });
    const selection = removeWebsiteStudioSectionFromSelection(selectedSectionIds, sectionId, activeSectionId);
    setSelectedSectionIds(selection.selectedSectionIds);
    if (activeSectionId === sectionId) setActiveSectionId(selection.activeSectionId);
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
      id: createUniqueSectionId(activePage.sections, makeId()),
      // Duplicating a linked instance creates an independent copy by default.
      linkedComponentId: "",
      items: Array.isArray(source.items) ? [...source.items] : []
    };
    const sections = [...activePage.sections];
    sections.splice(sourceIndex + 1, 0, duplicate);
    updatePage(activePage.id, { sections });
    setActiveSectionId(duplicate.id);
    setSelectedSectionIds([duplicate.id]);
    setMessage("Section duplicated successfully.");
  };

  const movePage = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= website.pages.length) return;
    const pages = [...website.pages];
    const movedPage = pages[index];
    [pages[index], pages[target]] = [pages[target], pages[index]];
    pages[0] = { ...pages[0], slug: "index" };
    for (let pageIndex = 1; pageIndex < pages.length; pageIndex += 1) {
      if (pages[pageIndex].slug === "index") {
        pages[pageIndex] = {
          ...pages[pageIndex],
          slug: uniquePageSlug(pages[pageIndex].title, pages, pages[pageIndex].id)
        };
      }
    }
    setWebsite(old => ({ ...old, pages }));
    setMessage(`${movedPage.title} moved to position ${target + 1} of ${pages.length}.`);
  };

  const onPageDrop = (event, targetIndex) => {
    event.preventDefault();
    const draggedPageId = event.dataTransfer.getData("application/x-acu-page-id") || event.dataTransfer.getData("text/plain");
    if (!draggedPageId) return;
    const sourceIndex = website.pages.findIndex(page => page.id === draggedPageId);
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0 ||
        sourceIndex >= website.pages.length || targetIndex < 0 ||
        targetIndex >= website.pages.length || sourceIndex === targetIndex) return;
    const pages = [...website.pages];
    const [moved] = pages.splice(sourceIndex, 1);
    pages.splice(targetIndex, 0, moved);
    pages[0] = { ...pages[0], slug: "index" };
    for (let pageIndex = 1; pageIndex < pages.length; pageIndex += 1) {
      if (pages[pageIndex].slug === "index") {
        pages[pageIndex] = {
          ...pages[pageIndex],
          slug: uniquePageSlug(pages[pageIndex].title, pages, pages[pageIndex].id)
        };
      }
    }
    setWebsite(old => ({ ...old, pages }));
    setMessage(`${moved.title} moved to position ${targetIndex + 1} of ${pages.length}.`);
  };

  const moveSection = (index, direction) => {
    if (!activePage) return;
    const target = index + direction;
    const movedSection = activePage.sections[index];
    const reordered = reorderSectionById(activePage.sections, movedSection?.id, target);
    if (!reordered.movedSection) return;
    updatePage(activePage.id, { sections: reordered.sections });
    setMessage(`${reordered.movedSection.title || reordered.movedSection.type} moved to position ${target + 1} of ${reordered.sections.length}.`);
  };

  const onSectionDrop = (event, targetIndex) => {
    event.preventDefault();
    const draggedSectionId = event.dataTransfer.getData("application/x-acu-section-id") || event.dataTransfer.getData("text/plain");
    if (!draggedSectionId || !activePage) return;
    const reordered = reorderSectionById(activePage.sections, draggedSectionId, targetIndex);
    if (!reordered.movedSection) return;
    updatePage(activePage.id, { sections: reordered.sections });
    setMessage(`${reordered.movedSection.title || reordered.movedSection.type} moved to position ${targetIndex + 1} of ${reordered.sections.length}.`);
  };

  const cancelGeneration = () => {
    generationAbortControllerRef.current?.abort();
  };

  const generationErrorMessage = (error, fallback) =>
    error?.name === "AbortError"
      ? "Generation cancelled. You can retry the same request."
      : (error?.message || fallback);

    const generateWebsite = async () => {
    trackPromptHistory("website");
    if (!prompt.trim()) return setMessage("पहले अपनी website का idea लिखें।");
    setLastGenerationMode("website");
    setGenerationError("");
    setLoading(true);
    const controller = new AbortController();
    generationAbortControllerRef.current = controller;
    setMessage("AI आपकी पूरी वेबसाइट बना रहा है...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "fullWebsite" }),
        signal: controller.signal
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
      const generated = normalizeWebsite({
        ...(data.website || data),
        // Provider output must never overwrite trusted publishing identity or domain state.
        projectId: website.projectId,
        ownerKey: website.ownerKey,
        publishedUrl: website.publishedUrl,
        hostingProvider: website.hostingProvider,
        customDomain: website.customDomain,
        // Uploaded project fonts are user-owned assets; a fresh AI design must not discard them.
        customFonts: website.customFonts || []
      }, website);
      replaceWebsiteAndResetHistory(generated);
      setActivePageId(generated.pages[0].id);
      setActiveSectionId(null);
      setGenerationError("");
      setMessage("AI Website successfully generated!" + (data.usage?.creditUsed ? " Daily limit पूरी होने पर 1 credit इस्तेमाल हुआ; शेष credits: " + data.usage.creditsRemaining + "." : ""));
    } catch (error) {
      const errorMessage = generationErrorMessage(error, "AI generation failed. Please try again.");
      setGenerationError(errorMessage);
      setMessage(errorMessage);
    } finally {
      if (generationAbortControllerRef.current === controller) generationAbortControllerRef.current = null;
      setLoading(false);
    }
  };

  const createAIRevisionPayload = current => ({
    name: current.name,
    theme: current.theme,
    seo: current.seo,
    customFontNames: (current.customFonts || []).map(font => font.name),
    pages: current.pages.map(page => ({
      id: page.id,
      title: page.title,
      slug: page.slug,
      seoTitle: page.seoTitle || "",
      seoDescription: page.seoDescription || "",
      socialImageUrl: page.socialImageUrl || "",
      noIndex: page.noIndex === true,
      sections: page.sections.map(section => ({
        id: section.id,
        type: section.type,
        title: String(section.title || "").slice(0, 150),
        subtitle: String(section.subtitle || "").slice(0, 500),
        content: String(section.content || "").slice(0, 3000),
        buttonText: String(section.buttonText || "").slice(0, 80),
        buttonUrl: String(section.buttonUrl || "").slice(0, 2048),
        image: /^https:\/\//i.test(section.image || "") ? section.image : "",
        iconImage: /^https:\/\//i.test(section.iconImage || "") ? section.iconImage : "",
        heroBackgroundImage: /^https:\/\//i.test(section.heroBackgroundImage || "") ? section.heroBackgroundImage : "",
        hasLocalImage: String(section.image || "").startsWith("data:image/"),
        hasLocalHeroBackgroundImage: String(section.heroBackgroundImage || "").startsWith("data:image/"),
        hasLocalIconImage: String(section.iconImage || "").startsWith("data:image/"),
        imageAlt: String(section.imageAlt || "").slice(0, 300),
        backgroundColor: section.backgroundColor || "",
        textColor: section.textColor || "",
        textAlign: section.textAlign || "center",
        paddingY: section.paddingY,
        cornerRadius: section.cornerRadius,
        shadow: section.shadow,
        heroOverlayOpacity: section.heroOverlayOpacity,
        heroBackgroundPosition: section.heroBackgroundPosition,
        items: Array.isArray(section.items) ? section.items.slice(0, 12).map(item => String(item).slice(0, 300)) : []
      }))
    }))
  });

    const reviseWebsiteWithAI = async () => {
    trackPromptHistory("revision");
    if (!prompt.trim()) return setMessage("पहले बताइए कि मौजूदा वेबसाइट में क्या बदलाव चाहिए।");
    if (!website.pages?.length) return setMessage("AI editing के लिए पहले एक वेबसाइट बनाइए।");
    setLastGenerationMode("revise");
    setGenerationError("");
    setLoading(true);
    const controller = new AbortController();
    generationAbortControllerRef.current = controller;
    setMessage("AI आपकी मौजूदा वेबसाइट में बताए गए बदलाव कर रहा है...");
    try {
      const revisionWebsite = createAIRevisionPayload(currentWebsiteRef.current);
      if (JSON.stringify(revisionWebsite).length > 40000) {
        throw new Error("यह वेबसाइट AI Update के लिए बहुत बड़ी है। बदलाव को छोटा करें या कुछ content कम करके फिर कोशिश करें।");
      }
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "reviseWebsite", website: revisionWebsite }),
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : null;
      if (!data) {
        throw new Error(response.ok
          ? "AI server returned an unexpected response. Please try again."
          : `AI server request failed (HTTP ${response.status}).`);
      }
      if (!response.ok || !data.success || !data.website) {
        throw new Error(data.error || `Website revision failed (HTTP ${response.status}).`);
      }

      const current = currentWebsiteRef.current;
      const revisedPages = data.website.pages.map((page, pageIndex) => {
        const previousPage = current.pages.find(item => item.id === page.id) ||
          current.pages.find(item => item.slug === page.slug) ||
          current.pages[pageIndex] ||
          null;
        const claimedSectionIds = new Set();
        const revisedSections = page.sections.map((section, sectionIndex) => {
          const sectionTitle = String(section.title || "").trim().toLowerCase();
          let previousSection = previousPage?.sections?.find(item =>
            item.id === section.id && !claimedSectionIds.has(item.id)
          );
          if (!previousSection && sectionTitle) {
            previousSection = previousPage?.sections?.find(item =>
              !claimedSectionIds.has(item.id) &&
              item.type === section.type &&
              String(item.title || "").trim().toLowerCase() === sectionTitle
            );
          }
          if (!previousSection) {
            const indexedSection = previousPage?.sections?.[sectionIndex];
            if (indexedSection && !claimedSectionIds.has(indexedSection.id)) previousSection = indexedSection;
          }
          if (previousSection?.id) claimedSectionIds.add(previousSection.id);
          const removeSectionImage = section.removeImage === true ||
            (section.removeHeroBackgroundImage === true && section.type === "hero");
          const imageChanged = removeSectionImage || Boolean(section.image && section.image !== previousSection?.image);
          return {
            ...(previousSection || {}),
            ...section,
            id: previousSection?.id || section.id,
            image: removeSectionImage ? "" : (section.image || previousSection?.image || ""),
            iconImage: section.removeIconImage === true ? "" : (section.iconImage || previousSection?.iconImage || ""),
            imageAlt: removeSectionImage
              ? ""
              : imageChanged
                ? (section.imageAlt || "")
                : (section.imageAlt?.trim() ? section.imageAlt : (previousSection?.imageAlt || "")),
            heroBackgroundImage: section.removeHeroBackgroundImage === true
              ? ""
              : (section.heroBackgroundImage || previousSection?.heroBackgroundImage || "")
          };
        });
        return {
          ...page,
          id: previousPage?.id || page.id,
          seoTitle: page.seoTitle ?? previousPage?.seoTitle ?? "",
          seoDescription: page.seoDescription ?? previousPage?.seoDescription ?? "",
          sections: revisedSections
        };
      });
      const revised = normalizeWebsite({
        ...current,
        ...data.website,
        pages: revisedPages,
        // Preserve the user's private project identity and all hosting/inbox state.
        projectId: current.projectId,
        ownerKey: current.ownerKey,
        publishedUrl: current.publishedUrl,
        hostingProvider: current.hostingProvider,
        customDomain: current.customDomain,
        sharedDomain: current.sharedDomain,
        customCode: current.customCode,
        header: current.header,
        footer: current.footer
      }, current);
      replaceWebsiteAndResetHistory(revised);
      setActivePageId(revised.pages[0]?.id || null);
      setActiveSectionId(null);
      setGenerationError("");
      setMessage("AI ने आपकी मौजूदा वेबसाइट में बदलाव लागू कर दिए हैं। बाकी content और project identity सुरक्षित रखी गई है।" + (data.usage?.creditUsed ? " Daily limit पूरी होने पर 1 credit इस्तेमाल हुआ; शेष credits: " + data.usage.creditsRemaining + "." : ""));
    } catch (error) {
      const errorMessage = generationErrorMessage(error, "AI website revision failed. Please try again.");
      setGenerationError(errorMessage);
      setMessage(errorMessage);
    } finally {
      if (generationAbortControllerRef.current === controller) generationAbortControllerRef.current = null;
      setLoading(false);
    }
  };

    const reviseSelectedWithAI = async (scope, target = null) => {
    trackPromptHistory("selection");
    if (!prompt.trim()) return setMessage("पहले बताइए कि चुने हुए page या section में क्या बदलाव चाहिए।");
    const current = currentWebsiteRef.current;
    const pageId = target?.pageId || activePageId;
    const selectedPage = current.pages.find(page => page.id === pageId) || current.pages[0];
    if (!selectedPage) return setMessage("AI editing के लिए पहले एक वेबसाइट बनाइए।");
    const sectionId = target?.sectionId || activeSectionId;
    const selectedSection = scope === "section"
      ? selectedPage.sections.find(section => section.id === sectionId)
      : null;
    if (scope === "section" && !selectedSection) {
      return setMessage("पहले Layers या page editor में एक section चुनिए।");
    }

    const selection = { scope, pageId: selectedPage.id, ...(scope === "section" ? { sectionId: selectedSection.id } : {}) };
    setLastGenerationMode(scope === "section" ? "selection-section" : "selection-page");
    setLastGenerationSelection(selection);
    setPendingAIRevision(null);
    setGenerationError("");
    setLoading(true);
    const controller = new AbortController();
    generationAbortControllerRef.current = controller;
    setMessage(scope === "section"
      ? "AI चुने हुए section के लिए बदलाव तैयार कर रहा है..."
      : "AI चुने हुए page के लिए बदलाव तैयार कर रहा है...");
    try {
      const revisionWebsite = createAIRevisionPayload(current);
      if (JSON.stringify(revisionWebsite).length > 40000) {
        throw new Error("यह वेबसाइट AI Update के लिए बहुत बड़ी है। बदलाव को छोटा करें या कुछ content कम करके फिर कोशिश करें।");
      }
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
        body: JSON.stringify({
          prompt: prompt.trim(),
          mode: "reviseSelection",
          website: revisionWebsite,
          selection
        }),
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : null;
      if (!data) {
        throw new Error(response.ok
          ? "AI server returned an unexpected response. Please try again."
          : `AI server request failed (HTTP ${response.status}).`);
      }
      if (!response.ok || !data.success || data.mode !== "reviseSelection" || !data.patch?.value) {
        throw new Error(data.error || `Selected AI edit failed (HTTP ${response.status}).`);
      }
      if (data.patch.scope !== scope || data.patch.pageId !== selection.pageId ||
          (scope === "section" && data.patch.sectionId !== selection.sectionId)) {
        throw new Error("AI returned a patch for a different selection. Nothing was applied.");
      }
      const before = scope === "section" ? selectedSection : selectedPage;
      setPendingAIRevision({
        scope,
        pageId: selection.pageId,
        sectionId: selection.sectionId || null,
        before: JSON.parse(JSON.stringify(before)),
        after: JSON.parse(JSON.stringify(data.patch.value))
      });
      setGenerationError("");
      setMessage("AI suggestion ready. Review the differences below; nothing has been applied yet.");
    } catch (error) {
      const errorMessage = generationErrorMessage(error, "Selected AI edit failed. Please try again.");
      setGenerationError(errorMessage);
      setMessage(errorMessage);
    } finally {
      if (generationAbortControllerRef.current === controller) generationAbortControllerRef.current = null;
      setLoading(false);
    }
  };

  const applyPendingAIRevision = () => {
    if (!pendingAIRevision) return;
    const current = currentWebsiteRef.current;
    let pageFound = false;
    let sectionFound = pendingAIRevision.scope !== "section";
    const pages = current.pages.map(page => {
      if (page.id !== pendingAIRevision.pageId) return page;
      pageFound = true;
      if (pendingAIRevision.scope === "page") {
        return { ...page, ...pendingAIRevision.after, id: page.id };
      }
      const sections = page.sections.map(section => {
        if (section.id !== pendingAIRevision.sectionId) return section;
        sectionFound = true;
        return { ...section, ...pendingAIRevision.after, id: section.id };
      });
      return { ...page, sections };
    });
    if (!pageFound || !sectionFound) {
      setPendingAIRevision(null);
      setMessage("The selected page or section changed before confirmation. Review the current website and try again.", "warning");
      return;
    }
    const revised = normalizeWebsite({ ...current, pages }, current);
    replaceWebsiteAndResetHistory(revised);
    setActivePageId(pendingAIRevision.pageId);
    if (pendingAIRevision.scope === "section") setActiveSectionId(pendingAIRevision.sectionId);
    setPendingAIRevision(null);
    setGenerationError("");
    setMessage("AI changes applied after your confirmation.");
  };

  const discardPendingAIRevision = () => {
    setPendingAIRevision(null);
    setMessage("AI suggestion discarded. Your website was not changed.");
  };

    const generateCodeWebsite = async () => {
    trackPromptHistory("code");
    if (!prompt.trim()) return setMessage("पहले अपनी website का idea लिखें।");
    setLastGenerationMode("code");
    setGenerationError("");
    setLoading(true);
    const controller = new AbortController();
    generationAbortControllerRef.current = controller;
    setMessage("AI HTML, CSS, JavaScript और React source तैयार कर रहा है...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "fullCode" }),
        signal: controller.signal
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
      setGenerationError("");
      setMessage("AI ने HTML, CSS, JavaScript और React source तैयार कर दिया है। Preview में HTML/CSS और सुरक्षित assets देखें; custom JavaScript, forms और API/auth calls preview में बंद हैं। React JSX अलग Vite starter source के रूप में export होता है।" + (data.usage?.creditUsed ? " Daily limit पूरी होने पर 1 credit इस्तेमाल हुआ; शेष credits: " + data.usage.creditsRemaining + "." : ""));
    } catch (error) {
      const errorMessage = generationErrorMessage(error, "AI code generation failed. Please try again.");
      setGenerationError(errorMessage);
      setMessage(errorMessage);
    } finally {
      if (generationAbortControllerRef.current === controller) generationAbortControllerRef.current = null;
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

  const fetchOwnerInboxPage = async (beforeId = null) => {
    const response = await fetch("/api/contact-inbox/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + website.ownerKey },
      body: JSON.stringify({ projectId: website.projectId, limit: 100, beforeId })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.error || "Inbox could not be loaded.");
    return data;
  };

  const loadOwnerInbox = async ({ append = false } = {}) => {
    setInboxLoading(true);
    try {
      const beforeId = append && inboxMessages.length ? inboxMessages[inboxMessages.length - 1].id : null;
      const data = await fetchOwnerInboxPage(beforeId);
      const page = Array.isArray(data.messages) ? data.messages : [];
      setInboxMessages(current => append ? [...current, ...page] : page);
      setInboxHasMore(Boolean(data.hasMore));
      setInboxRetentionDays(String(data.retentionDays || 90));
      setInboxActivated(true);
      setMessage("Inbox loaded: " + ((append ? inboxMessages.length : 0) + page.length) + " message(s).");
    } catch (error) {
      setMessage(error.message || "Inbox could not be loaded.");
    } finally {
      setInboxLoading(false);
    }
  };

  const saveOwnerInboxRetention = async () => {
    setInboxLoading(true);
    try {
      const response = await fetch("/api/contact-inbox/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${website.ownerKey}` },
        body: JSON.stringify({
          projectId: website.projectId,
          action: "setRetention",
          retentionDays: Number(inboxRetentionDays)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Retention setting could not be saved.");
      setInboxRetentionDays(String(data.retentionDays));
      setMessage(`Owner Inbox retention saved: ${data.retentionDays} days. ${data.expiredDeleted || 0} expired message(s) removed.`);
      await loadOwnerInbox();
    } catch (error) {
      setMessage(error.message || "Retention setting could not be saved.");
    } finally {
      setInboxLoading(false);
    }
  };

  const markOwnerInboxMessageRead = async (messageId) => {
    setInboxLoading(true);
    try {
      const response = await fetch("/api/contact-inbox/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${website.ownerKey}` },
        body: JSON.stringify({ projectId: website.projectId, action: "markRead", messageId })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Message could not be marked as read.");
      setInboxMessages(current => current.map(item =>
        item.id === messageId ? { ...item, isRead: true } : item
      ));
      setMessage("Message marked as read.");
    } catch (error) {
      setMessage(error.message || "Message could not be marked as read.");
    } finally {
      setInboxLoading(false);
    }
  };

  const deleteOwnerInboxMessage = async (messageId) => {
    if (!window.confirm("Delete this contact message permanently?")) return;
    setInboxLoading(true);
    try {
      const response = await fetch("/api/contact-inbox/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${website.ownerKey}` },
        body: JSON.stringify({ projectId: website.projectId, action: "delete", messageId })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Message could not be deleted.");
      setInboxMessages(current => current.filter(item => item.id !== messageId));
      setMessage("Contact message deleted.");
    } catch (error) {
      setMessage(error.message || "Message could not be deleted.");
    } finally {
      setInboxLoading(false);
    }
  };

  const exportOwnerInboxCSV = async () => {
    if (!inboxMessages.length) return setMessage("There are no inbox messages to export.");
    setInboxLoading(true);
    try {
      const allMessages = [...inboxMessages];
      let beforeId = allMessages[allMessages.length - 1]?.id ?? null;
      let hasMore = inboxHasMore;
      // Fetch older pages so export is not silently limited to the first 100 messages.
      // A hard cap protects the editor from unbounded memory use.
      while (hasMore && allMessages.length < 5000) {
        const data = await fetchOwnerInboxPage(beforeId);
        const page = Array.isArray(data.messages) ? data.messages : [];
        if (!page.length) break;
        allMessages.push(...page);
        beforeId = page[page.length - 1].id;
        hasMore = Boolean(data.hasMore);
      }
      const rows = [["Name", "Email", "Message", "Received At"], ...allMessages.map(item => [item.name, item.email, item.message, item.createdAt])];
      const csv = "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = slugify(website.name || "website") + "-contact-inbox.csv";
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000); }
      setMessage(hasMore ? "Exported latest " + allMessages.length + " messages. Older messages remain; load older messages and export again." : "Exported all " + allMessages.length + " contact message(s) to CSV.");
    } catch (error) {
      setMessage(error.message || "Inbox export failed.");
    } finally {
      setInboxLoading(false);
    }
  };

  const copyOwnerKey = async () => {
    const currentOwnerKey = getOwnerCredential(website.projectId) || website.ownerKey || "";
    if (!currentOwnerKey) {
      setMessage("इस Website का Owner Key अभी इस session में उपलब्ध नहीं है। पहले इसे verify करें या private backup restore करें।", "warning");
      return;
    }
    try {
      await navigator.clipboard.writeText(currentOwnerKey);
      setMessage("Private Owner Key copied. इसे किसी के साथ share न करें।");
    } catch {
      setOwnerKeyVisible(true);
      setMessage("Copy unavailable. Owner Key को manually copy करें और सुरक्षित रखें।");
    }
  };

    const requestAIQualityReview = async () => {
    trackPromptHistory("quality", "Review this website for safe, specific SEO, clarity and accessibility improvements.");
    const current = currentWebsiteRef.current;
    if (!current.pages?.length) return setMessage("AI quality review के लिए पहले एक website बनाइए।");
    setLoading(true);
    setGenerationError("");
    setPendingQualityFix(null);
    setAIQualityFindings([]);
    setShowAIQualityReview(true);
    const controller = new AbortController();
    generationAbortControllerRef.current = controller;
    setMessage("AI आपकी website के SEO और accessibility सुधारों की समीक्षा कर रहा है...");
    try {
      const revisionWebsite = createAIRevisionPayload(current);
      if (JSON.stringify(revisionWebsite).length > 40000) {
        throw new Error("यह website AI review के लिए बहुत बड़ी है। पहले कुछ content कम करके फिर कोशिश करें।");
      }
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
        body: JSON.stringify({
          prompt: "Review this website for safe, specific SEO, clarity and accessibility improvements.",
          mode: "qualityReview",
          website: revisionWebsite
        }),
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : null;
      if (!data) throw new Error(response.ok ? "AI review returned an unexpected response." : `AI review failed (HTTP ${response.status}).`);
      if (!response.ok || !data.success || data.mode !== "qualityReview" || !Array.isArray(data.findings)) {
        throw new Error(data.error || `AI quality review failed (HTTP ${response.status}).`);
      }
      const pageFields = new Set(["seoTitle", "seoDescription"]);
      const sectionFields = new Set(["title", "subtitle", "content", "buttonText", "imageAlt"]);
      const safeFindings = data.findings.slice(0, 20).flatMap((finding, index) => {
        const page = current.pages.find(item => item.id === finding.pageId);
        const allowed = finding.scope === "page" ? pageFields : finding.scope === "section" ? sectionFields : null;
        if (!page || !allowed?.has(finding.field)) return [];
        const target = finding.scope === "page" ? page : page.sections.find(item => item.id === finding.sectionId);
        if (!target || (target[finding.field] || "") !== finding.currentValue ||
            typeof finding.suggestedValue !== "string" || !finding.suggestedValue.trim() ||
            finding.suggestedValue === finding.currentValue) return [];
        return [{
          ...finding,
          id: `${finding.scope}:${finding.pageId}:${finding.sectionId || ""}:${finding.field}:${index}`
        }];
      });
      setAIQualityFindings(safeFindings);
      setMessage(safeFindings.length
        ? `AI review तैयार है: ${safeFindings.length} safe suggestion(s). किसी भी बदलाव को लागू करने से पहले आपकी पुष्टि जरूरी है।`
        : "AI review पूरा हुआ। कोई सुरक्षित text सुधार सुझाव नहीं मिला।");
    } catch (error) {
      const errorMessage = generationErrorMessage(error, "AI quality review failed. Your website was not changed.");
      setGenerationError(errorMessage);
      setMessage(errorMessage);
    } finally {
      if (generationAbortControllerRef.current === controller) generationAbortControllerRef.current = null;
      setLoading(false);
    }
  };

  const applyPendingQualityFix = () => {
    if (!pendingQualityFix) return;
    const pageFields = new Set(["seoTitle", "seoDescription"]);
    const sectionFields = new Set(["title", "subtitle", "content", "buttonText", "imageAlt"]);
    const allowed = pendingQualityFix.scope === "page" ? pageFields : sectionFields;
    if (!allowed.has(pendingQualityFix.field) || typeof pendingQualityFix.suggestedValue !== "string") {
      setPendingQualityFix(null);
      setMessage("यह AI सुझाव सुरक्षित रूप से लागू नहीं किया जा सकता। Website में कोई बदलाव नहीं हुआ।", "warning");
      return;
    }
    const current = currentWebsiteRef.current;
    let targetFound = false;
    const pages = current.pages.map(page => {
      if (page.id !== pendingQualityFix.pageId) return page;
      if (pendingQualityFix.scope === "page") {
        if ((page[pendingQualityFix.field] || "") !== pendingQualityFix.currentValue) return page;
        targetFound = true;
        return { ...page, [pendingQualityFix.field]: pendingQualityFix.suggestedValue };
      }
      const sections = page.sections.map(section => {
        if (section.id !== pendingQualityFix.sectionId) return section;
        if ((section[pendingQualityFix.field] || "") !== pendingQualityFix.currentValue) return section;
        targetFound = true;
        return { ...section, [pendingQualityFix.field]: pendingQualityFix.suggestedValue };
      });
      return { ...page, sections };
    });
    if (!targetFound) {
      setPendingQualityFix(null);
      setMessage("Website इस सुझाव के बाद बदल चुकी है। पुराना सुझाव लागू नहीं किया गया।", "warning");
      return;
    }
    const revised = normalizeWebsite({ ...current, pages }, current);
    updateWebsite(revised);
    setAIQualityFindings(items => items.filter(item => item.id !== pendingQualityFix.id));
    setPendingQualityFix(null);
    setMessage("आपकी पुष्टि के बाद चुना हुआ AI quality सुधार लागू कर दिया गया।");
  };

  const discardPendingQualityFix = () => {
    setPendingQualityFix(null);
    setMessage("AI quality suggestion छोड़ दिया गया। Website में कोई बदलाव नहीं हुआ।");
  };

  const runWebsiteAudit = () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    try {
      const report = auditWebsite(website, { inboxActivated });
      setQualityReport(report);
      setShowQualityReport(true);
      const errors = report.filter(item => item.level === "error").length;
      const warnings = report.filter(item => item.level === "warning").length;
      setMessage(`Pre-publish check complete: ${errors} error(s), ${warnings} warning(s).`);
      diagnosticsRef.current?.record("quality_check", { area: "quality", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
    } catch (error) {
      diagnosticsRef.current?.record("quality_check", { area: "quality", outcome: "error", reasonCode: "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error?.message || "Pre-publish check could not be completed. Your current editor content was not changed.");
    }
  };

  const beginOwnerKeyReentry = projectId => {
    if (!projectId || hasOwnerCredential(projectId)) return;
    setOwnerKeyPromptDraft("");
    setOwnerKeyPromptProjectId(projectId);
  };

  const cancelOwnerKeyReentry = () => {
    setOwnerKeyPromptDraft("");
    setOwnerKeyPromptProjectId("");
    setOwnerKeyPromptBusy(false);
  };

  // Keep keyboard focus inside the Owner Key verification dialog and return it
  // to the control that opened the dialog when the dialog closes.
  useEffect(() => {
    if (!ownerKeyPromptProjectId) return undefined;
    const dialog = ownerKeyDialogRef.current;
    const previousFocus = document.activeElement && typeof document.activeElement.focus === "function"
      ? document.activeElement
      : null;
    ownerKeyReturnFocusRef.current = previousFocus;
    const focusableSelector = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusableElements = () => dialog
      ? Array.from(dialog.querySelectorAll(focusableSelector)).filter(element =>
          !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true")
      : [];
    ownerKeyInputRef.current?.focus();

    const handleDialogKeyDown = event => {
      if (event.key !== "Tab") return;
      const focusable = getFocusableElements();
      if (!focusable.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusIsOutside = !dialog?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || focusIsOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusIsOutside)) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleDialogFocusIn = event => {
      if (dialog && !dialog.contains(event.target)) {
        ownerKeyInputRef.current?.focus();
      }
    };

    // Listen at document level so Tab is still trapped if focus is moved
    // outside the dialog by browser chrome, assistive technology or scripts.
    document.addEventListener("keydown", handleDialogKeyDown, true);
    document.addEventListener("focusin", handleDialogFocusIn, true);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown, true);
      document.removeEventListener("focusin", handleDialogFocusIn, true);
      const returnTarget = ownerKeyReturnFocusRef.current;
      ownerKeyReturnFocusRef.current = null;
      if (returnTarget?.isConnected && typeof returnTarget.focus === "function") {
        returnTarget.focus({ preventScroll: true });
      }
    };
  }, [ownerKeyPromptProjectId]);

  const submitOwnerKeyReentry = async event => {
    event.preventDefault();
    const projectId = ownerKeyPromptProjectId;
    if (!projectId || ownerKeyPromptBusy) return;
    setOwnerKeyPromptBusy(true);
    try {
      await verifyAndCacheOwnerCredential(projectId, ownerKeyPromptDraft);
      setMessage("Owner Key verified for this Website. It is available only in this browser session and was not saved by this verification step.", "success");
      cancelOwnerKeyReentry();
    } catch (error) {
      setMessage(error?.message || "Owner Key verification failed. The key was not saved to this session.", "warning");
      setOwnerKeyPromptDraft("");
    } finally {
      setOwnerKeyPromptBusy(false);
    }
  };

  const rememberCloudProject = (project, name = projectName) => {
    if (!project?.projectId) return;
    try {
      setCloudProjects(current => upsertCloudProjectDirectory(
        current, project, name, safePublishedUrl
      ));
    } catch {
      setMessage("Cloud project was saved, but its local directory shortcut could not be updated.");
    }
  };

  const forgetCloudProject = (projectId) => {
    setCloudProjects(current => current.filter(item => item.projectId !== projectId));
    setMessage("Removed this cloud-project shortcut from this device. The cloud project itself was not deleted.");
  };

  const openCloudProjectEntry = async (entry) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    setCloudLoading(true);
    try {
      const result = await loadCloudProjectWithSessionCredential({
        projectId: entry.projectId,
        getCredential: getOwnerCredential,
        loadProject: (projectId, ownerKey) => cloudProjectAction("load", {}, { projectId, ownerKey }),
        normalizeProject: normalizeWebsite,
        currentWebsite: website
      });
      const { data, project: loaded } = result;
      replaceWebsiteAndResetHistory(loaded);
      setProjectName(data.projectName || entry.projectName || "Website Project");
      setActivePageId(loaded.pages[0]?.id || null);
      setActiveSectionId(null);
      setInboxActivated(true);
      setShowCloudProjects(false);
      setShowCloudHistory(false);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(`Cloud project opened — version ${data.version}. Owner Key remains in this browser session only.`);
    } catch (error) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "network", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Could not open this cloud project. Verify its original Owner Key or restore its private backup.");
    } finally {
      setCloudLoading(false);
    }
  };

  const cloudProjectAction = async (action, extra = {}, identity = website) => {
    const response = await fetch("/api/cloud-project", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await getPlatformAuthHeaders()) },
      body: JSON.stringify({
        action,
        projectId: identity.projectId,
        ownerKey: getOwnerCredential(identity.projectId) || identity.ownerKey || "",
        ...extra
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.error || `Cloud project ${action} failed (HTTP ${response.status}).`);
    }
    if (action === "save") {
      rememberCloudProject(extra.project || identity, extra.projectName || projectName);
      setInboxActivated(true);
    }
    return data;
  };

  const sharedReleaseAction = async (action, releaseId = "") => {
    const response = await fetch("/api/rollback-shared-website", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        projectId: website.projectId,
        ownerKey: website.ownerKey,
        ...(releaseId ? { releaseId } : {})
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.error || `Shared release ${action} failed (HTTP ${response.status}).`);
    }
    return data;
  };

  const loadSharedReleases = async () => {
    setSharedReleaseLoading(true);
    try {
      const data = await sharedReleaseAction("list");
      setSharedReleases(data.releases || []);
      setCurrentSharedReleaseId(data.currentReleaseId || "");
      setShowSharedReleases(true);
    } catch (error) {
      setMessage(error.message || "Could not load shared website releases.");
    } finally {
      setSharedReleaseLoading(false);
    }
  };

  const restoreSharedRelease = async (releaseId) => {
    if (!window.confirm("Restore this website release? The current release will remain available in history for another rollback.")) return;
    setCloudLoading(true);
    try {
      const data = await sharedReleaseAction("rollback", releaseId);
      const restoredProject = { ...website, publishedUrl: data.url, hostingProvider: "shared" };
      updateWebsite({ publishedUrl: data.url, hostingProvider: "shared" });
      setPublishedUrl(data.url);
      await cloudProjectAction("save", { projectName, project: restoredProject });
      setMessage(data.message || "Website release restored.");
      await loadSharedReleases();
    } catch (error) {
      setMessage(error.message || "Could not restore the selected website release.");
    } finally {
      setCloudLoading(false);
    }
  };

  const publishWebsite = async () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    if (!website.pages.length) return setMessage("Add at least one page before publishing.");
    // Publishing always saves to Cloud first, which activates the private Owner Inbox.
    const report = auditWebsite(website, { inboxActivated: true });
    setQualityReport(report);
    setShowQualityReport(true);
    const blockingErrors = report.filter(item => item.level === "error");
    if (blockingErrors.length) {
      setMessage(`Publishing blocked: fix ${blockingErrors.length} error(s) in the pre-publish report first.`);
      return;
    }
    setCloudLoading(true);
    try {
      await cloudProjectAction("save", { projectName, project: website });
      setInboxActivated(true);
      const hostingResponse = await fetch("/api/publish-shared-website", {
        method: "GET",
        cache: "no-store"
      });
      const hostingStatus = await hostingResponse.json().catch(() => ({}));
      if (hostingStatus.enabled && !hostingStatus.ready) {
        throw new Error(hostingStatus.message || "Shared hosting is enabled but not ready. Existing Pages publishing was not attempted.");
      }
      // Keep already-custom-domain Pages sites on their existing publisher until
      // shared-hosting custom-domain verification and TLS are implemented.
      const useSharedHosting = Boolean(hostingStatus.ready && website.customDomain?.status !== "active");
      const sharedHostname = `site-${website.projectId.toLowerCase()}.${hostingStatus.baseDomain || ""}`;
      const activeSharedDomain = website.sharedDomain?.status === "verified" &&
        website.sharedDomain?.tlsStatus === "active" && website.sharedDomain?.isPrimary &&
        website.sharedDomain?.domain ? website.sharedDomain.domain : "";
      const seoBaseUrl = useSharedHosting
        ? activeSharedDomain ? `https://${activeSharedDomain}` : `https://${sharedHostname}`
        : website.customDomain?.status === "active" && website.customDomain?.domain
          ? `https://${website.customDomain.domain}`
          : publishedUrl || `https://${getPagesProjectName(website.name, website.projectId)}.pages.dev`;
      const seoFiles = buildSeoFiles(website, seoBaseUrl);
      const files = [
        {
          path: "index.html",
          content: makePageHTML(website, website.pages[0], seoBaseUrl, { mode: "publish", hostingProvider: useSharedHosting ? "shared" : "pages" }),
          contentType: "text/html; charset=utf-8"
        },
        ...website.pages.slice(1).map(page => ({
          path: `${slugify(page.slug)}.html`,
          content: makePageHTML(website, page, seoBaseUrl, { mode: "publish", hostingProvider: useSharedHosting ? "shared" : "pages" }),
          contentType: "text/html; charset=utf-8"
        })),
        { path: "sitemap.xml", content: seoFiles.sitemap, contentType: "application/xml; charset=utf-8" },
        { path: "robots.txt", content: seoFiles.robots, contentType: "text/plain; charset=utf-8" }
      ];
      let data;
      if (useSharedHosting) {
        const sharedResponse = await fetch("/api/publish-shared-website", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: website.projectId,
            ownerKey: website.ownerKey,
            projectName: website.name || projectName,
            files: files.map(file => ({ path: file.path, content: file.content }))
          })
        });
        data = await sharedResponse.json().catch(() => ({}));
        if (!sharedResponse.ok || !data.success || !data.url) {
          throw new Error(data.error || `Shared hosting publish failed (HTTP ${sharedResponse.status}).`);
        }
      } else {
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
        data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success || !data.url) {
          throw new Error(data.error || `Publishing failed (HTTP ${response.status}).`);
        }
      }
      setPublishedUrl(data.url);
      const publishedProject = {
        ...website,
        publishedUrl: data.url,
        hostingProvider: useSharedHosting ? "shared" : "pages"
      };
      updateWebsite({ publishedUrl: data.url, hostingProvider: publishedProject.hostingProvider });
      await cloudProjectAction("save", { projectName, project: publishedProject });
      setMessage(data.message || "Website published successfully.");
      diagnosticsRef.current?.record("website_publish", { area: "publish", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
    } catch (error) {
      diagnosticsRef.current?.record("website_publish", { area: "publish", outcome: "error", reasonCode: "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Website publishing failed. Check Cloudflare Pages configuration.");
    } finally {
      setCloudLoading(false);
    }
  };

  const manageSharedDomain = async (action = "add") => {
    const domain = String(action === "add" ? sharedDomainInput : sharedDomainResult?.domain || sharedDomainInput).trim();
    if (!domain) return setMessage("Enter a custom domain first.");
    if (action === "remove" && !window.confirm(
      `Remove ${domain} from this shared-hosted website? Its platform subdomain will remain available. You must also remove the old DNS CNAME and validation TXT records.`
    )) return;
    if (action === "primary" && !window.confirm(
      `Have you already pointed ${domain} to the displayed CNAME target and allowed DNS to propagate? Only confirm after both hostname and TLS statuses are active.`
    )) return;
    setCloudLoading(true);
    try {
      const response = await fetch("/api/shared-domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          projectId: website.projectId,
          ownerKey: website.ownerKey,
          domain
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Shared custom-domain ${action} failed (HTTP ${response.status}).`);
      }
      if (action === "remove") {
        setSharedDomainResult(null);
        setSharedDomainInput("");
        updateWebsite({ sharedDomain: null });
        await cloudProjectAction("save", {
          projectName,
          project: { ...website, sharedDomain: null }
        });
        setMessage(data.message || "Custom domain removed; platform hostname remains active.");
        return;
      }
      const updated = { ...(sharedDomainResult || {}), ...data };
      setSharedDomainResult(updated);
      setSharedDomainInput(data.domain || domain);
      updateWebsite({ sharedDomain: updated });
      await cloudProjectAction("save", {
        projectName,
        project: { ...website, sharedDomain: updated }
      });
      setMessage(data.message || "Shared custom-domain status updated.");
    } catch (error) {
      setMessage(error.message || "Could not manage the shared custom domain.");
    } finally {
      setCloudLoading(false);
    }
  };

  const addCustomDomain = async () => {
    if (website.hostingProvider === "shared") {
      return manageSharedDomain("add");
    }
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
    if (website.hostingProvider === "shared") {
      return manageSharedDomain(action);
    }
    const domain = customDomainResult?.domain || customDomainInput;
    if (!domain) return setMessage("Enter or add a custom domain first.");
    if (action === "remove" && !window.confirm(
      `Remove ${domain} from this Cloudflare Pages website? The website will remain published at its Pages URL.`
    )) return;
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
      if (action === "remove") {
        setCustomDomainResult(null);
        setCustomDomainInput("");
        updateWebsite({ customDomain: null });
        await cloudProjectAction("save", {
          projectName,
          project: { ...website, customDomain: null }
        });
        setMessage(data.message || "Custom domain removed. Your Pages website remains online.");
        return;
      }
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
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    try {
      const projectBytes = new TextEncoder().encode(JSON.stringify(website)).length;
      if (projectBytes > 1500 * 1024) {
        diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
        setMessage("Cloud Save limit is 1.5 MB. Reduce embedded images, icons, custom fonts or custom code, then try again.");
        return;
      }
    } catch {
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      return setMessage("Project size could not be estimated. Export a private JSON backup before trying Cloud Save.");
    }
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("save", { projectName, project: website });
      setInboxActivated(true);
      setMessage(`Cloud save successful — version ${data.version}.`);
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
    } catch (error) {
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "error", reasonCode: "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Cloud save failed. Check D1 setup and try again.");
    } finally {
      setCloudLoading(false);
    }
  };

  const loadCloudProject = async () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("load");
      const loaded = normalizeWebsite({ ...data.project, ownerKey: website.ownerKey }, website);
      replaceWebsiteAndResetHistory(loaded);
      rememberCloudProject(loaded, data.projectName || projectName);
      setInboxActivated(true);
      setActivePageId(loaded.pages[0]?.id || null);
      setActiveSectionId(null);
      setProjectName(data.projectName || projectName);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(`Cloud project loaded — version ${data.version}.`);
    } catch (error) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "network", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Cloud load failed. Import the private backup first if this is a new device.");
    } finally {
      setCloudLoading(false);
    }
  };

  const loadCloudHistory = async () => {
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("history");
      const seenVersions = new Set();
      const safeVersions = [];
      for (const entry of Array.isArray(data.versions) ? data.versions : []) {
        const version = entry && Number(entry.version);
        const savedAt = typeof entry?.savedAt === "string" && Number.isFinite(Date.parse(entry.savedAt))
          ? entry.savedAt
          : null;
        if (!Number.isSafeInteger(version) || version < 1 || !savedAt || seenVersions.has(version)) continue;
        seenVersions.add(version);
        safeVersions.push({ version, savedAt });
        if (safeVersions.length >= 20) break;
      }
      setCloudHistory(safeVersions);
      setShowCloudHistory(true);
      setMessage(`Cloud version history loaded: ${safeVersions.length} valid version(s).`);
    } catch (error) {
      setMessage(error.message || "Could not load cloud version history.");
    } finally {
      setCloudLoading(false);
    }
  };

  const restoreCloudVersion = async (version) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    if (!Number.isSafeInteger(version) || version < 1) {
      setMessage("This cloud version entry is invalid. Your current editor content was not changed.");
      return;
    }
    if (!window.confirm(`Restore cloud version ${version}? This creates a new current version.`)) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "cancelled", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      return;
    }
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("restore", { version });
      if (!data.project || typeof data.project !== "object" || Array.isArray(data.project) ||
          data.project.projectId !== website.projectId || !Array.isArray(data.project.pages)) {
        throw new Error("The cloud version is damaged or belongs to another website. Your current editor content was not changed.");
      }
      const restored = normalizeWebsite(data.project, website);
      replaceWebsiteAndResetHistory(restored);
      rememberCloudProject(restored, projectName);
      setInboxActivated(true);
      setActivePageId(restored.pages[0]?.id || null);
      setActiveSectionId(null);
      setShowCloudHistory(false);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(data.message || `Cloud version ${version} restored.`);
    } catch (error) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "network", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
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
      rememberCloudProject(website, data.projectName || projectName);
      setMessage("Cloud project renamed successfully.");
    } catch (error) {
      setMessage(error.message || "Cloud project rename failed.");
    } finally {
      setCloudLoading(false);
    }
  };

  const deleteCloudProject = async () => {
    const hostingNotice = website.hostingProvider === "shared"
      ? " Its shared-hosted public website, platform subdomain, and release files will also be removed. Remove any connected Cloudflare for SaaS custom domains in Publish & Domains before deleting this project."
      : " Any Pages-published website and connected custom domain will stay online, but its contact inbox will be removed and its forms will stop storing messages.";
    if (!window.confirm("Delete this cloud project, its saved versions, and its Owner Inbox messages? Local copies and private backups will remain." + hostingNotice)) return;
    setCloudLoading(true);
    try {
      const data = await cloudProjectAction("delete");
      setCloudProjects(current => current.filter(item => item.projectId !== website.projectId));
      setShowCloudHistory(false);
      setCloudHistory([]);
      setInboxActivated(false);
      setInboxMessages([]);
      setInboxHasMore(false);
      if (website.hostingProvider === "shared") {
        updateWebsite({ publishedUrl: "", hostingProvider: "pages" });
        setPublishedUrl("");
      }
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
        hostingProvider: "pages",
        customDomain: null,
        sharedDomain: null
      };
      setOwnerCredential(duplicate.projectId, duplicate.ownerKey);
      const duplicateName = `${projectName.trim() || "Website Project"} Copy`.slice(0, 80);
      const data = await cloudProjectAction("save", {
        projectName: duplicateName,
        project: duplicate
      }, duplicate);
      replaceWebsiteAndResetHistory(duplicate);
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

  const getPrivateBackupProject = () => {
    const ownerKey = getOwnerCredential(website.projectId) || website.ownerKey || "";
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      throw new Error("Verify this Website's original Owner Key before exporting its private recovery backup.");
    }
    return { ...website, ownerKey };
  };

  const downloadPrivateBackup = () => {
    try {
      const blob = new Blob([serializeWebsiteProjectBackup(getPrivateBackupProject())], { type: "application/json" });
      triggerBlobDownload(blob, `${slugify(website.name)}-PRIVATE-project-backup.json`, {
        documentRef: document,
        urlApi: URL,
        schedule: window.setTimeout.bind(window),
        revokeDelayMs: 60000
      });
      setMessage("Private backup downloaded. इसमें Owner Key है—इसे public website/ZIP में upload न करें।");
    } catch (error) {
      setMessage(error.message || "Verify the original Owner Key before downloading a private backup.");
    }
  };

  const sanitizeLocalProjectMap = source => {
    const safe = {};
    let migrated = false;
    for (const [name, project] of Object.entries(source || {})) {
      if (project?.ownerKey && project?.projectId) {
        try { setOwnerCredential(project.projectId, project.ownerKey); }
        catch { /* Invalid legacy credentials are discarded. */ }
        migrated = true;
      }
      const clean = stripOwnerKeyFromPersistedProject(project);
      if (clean !== project) migrated = true;
      Object.defineProperty(safe, name, { value: clean, enumerable: true, configurable: true, writable: true });
    }
    return { safe, migrated };
  };

  const sanitizeLocalHistory = history => {
    const source = Array.isArray(history) ? history : [];
    for (const entry of source) {
      if (entry?.project?.ownerKey && entry.project.projectId) {
        try { setOwnerCredential(entry.project.projectId, entry.project.ownerKey); }
        catch { /* Invalid legacy credentials are discarded. */ }
      }
    }
    return stripOwnerKeysFromLocalVersionHistory(source);
  };

  // One-time migration removes credentials written by older builds from all
  // device-persistent project and history records while retaining valid keys
  // only in the module-scoped session vault for this browser session.
  useEffect(() => {
    let migrated = false;
    try {
      const rawProjects = localStorage.getItem("acu-website-projects");
      if (rawProjects) {
        const parsed = JSON.parse(rawProjects);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const { safe, migrated: projectMigration } = sanitizeLocalProjectMap(parsed);
          if (projectMigration) {
            localStorage.setItem("acu-website-projects", JSON.stringify(safe));
            migrated = true;
          }
        }
      }
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key?.startsWith("acu-website-history-")) continue;
        const rawHistory = localStorage.getItem(key);
        if (!rawHistory) continue;
        const parsedHistory = JSON.parse(rawHistory);
        if (!Array.isArray(parsedHistory)) continue;
        const safeHistory = sanitizeLocalHistory(parsedHistory);
        if (JSON.stringify(safeHistory) !== JSON.stringify(parsedHistory)) {
          localStorage.setItem(key, JSON.stringify(safeHistory));
          migrated = true;
        }
      }
    } catch (error) {
      console.warn("Could not complete the legacy local Owner Key migration:", error?.message || error);
    }
    if (migrated) {
      setMessage("Legacy Owner Keys were moved into this browser session and removed from device storage. Download Private JSON Backup before closing this session.");
    }
  }, []);

  const refreshSavedProjects = () => {
    try {
      const raw = localStorage.getItem("acu-website-projects");
      const parsed = raw ? JSON.parse(raw) : {};
      const source = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      const { safe, migrated } = sanitizeLocalProjectMap(source);
      if (migrated) {
        localStorage.setItem("acu-website-projects", JSON.stringify(safe));
        setMessage("Legacy Owner Keys were moved to this browser session and removed from device storage. Download Private JSON Backup before closing this session.");
      }
      const entries = Object.entries(safe).map(([name, project]) => ({ name, project }));
      setSavedProjects(entries.sort((a, b) => a.name.localeCompare(b.name)));
    } catch {
      setSavedProjects([]);
      setMessage("Could not read saved projects on this device.");
    }
  };

  const openSavedProject = (name) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const entry = savedProjects.find(item => item.name === name);
    if (!entry) return;
    if (!isValidLocalWebsiteProject(entry.project)) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Could not open the saved project. Its local data is malformed; the current editor content was not replaced.");
      return;
    }
    if (!flushCurrentWebsiteBeforeSwitch(
      () => window.localStorage,
      currentWebsiteRef.current,
      error => console.warn("Could not protect the current project before switching:", error?.message || error)
    )) {
      setMessage("Project switch cancelled because the current changes could not be saved on this device. Free browser storage or export a private JSON backup, then try again.", "warning");
      return;
    }
    try {
      const loaded = normalizeWebsite(entry.project, website);
      replaceWebsiteAndResetHistory(loaded);
      setProjectName(name);
      setActivePageId(loaded.pages[0]?.id || null);
      setActiveSectionId(null);
      setInboxActivated(false);
      setShowProjects(false);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(`Opened "${name}" from this device.`);
    } catch {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Could not open the saved project. Its local data may be damaged; the current editor content was not replaced.");
    }
  };

  const renameSavedProject = (name) => {
    const nextName = window.prompt("Enter a new project name:", name)?.trim().slice(0, 80);
    if (!nextName || nextName === name) return;
    try {
      const parsedSaved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      const { safe: saved } = sanitizeLocalProjectMap(parsedSaved);
      if (Object.prototype.hasOwnProperty.call(saved, nextName)) return setMessage("A project with that name already exists.");
      const oldHistoryKey = `acu-website-history-${slugify(name)}`;
      const newHistoryKey = `acu-website-history-${slugify(nextName)}`;
      const oldHistoryRaw = localStorage.getItem(oldHistoryKey);
      const oldHistory = oldHistoryRaw
        ? JSON.stringify(sanitizeLocalHistory(JSON.parse(oldHistoryRaw)))
        : "";
      // Copy sanitized history before committing the project-list rename.
      if (oldHistory) localStorage.setItem(newHistoryKey, oldHistory);
      Object.defineProperty(saved, nextName, { value: saved[name], enumerable: true, configurable: true, writable: true });
      delete saved[name];
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      let historyCleanupWarning = "";
      if (oldHistory) {
        try {
          localStorage.removeItem(oldHistoryKey);
        } catch {
          historyCleanupWarning = " The old history copy could not be cleared from device storage.";
        }
      }
      if (projectName === name) setProjectName(nextName);
      refreshSavedProjects();
      setMessage("Local project renamed." + historyCleanupWarning);
    } catch {
      setMessage("Could not rename the local project.");
    }
  };

  const duplicateSavedProject = (name) => {
    try {
      const parsedSaved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      const { safe: saved } = sanitizeLocalProjectMap(parsedSaved);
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
        hostingProvider: "pages",
        customDomain: null,
        sharedDomain: null
      }, website);
      setOwnerCredential(duplicate.projectId, duplicate.ownerKey);
      Object.defineProperty(saved, nextName, { value: stripOwnerKeyFromPersistedProject(duplicate), enumerable: true, configurable: true, writable: true });
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      refreshSavedProjects();
      setMessage(`Created local copy "${nextName}". Its new Owner Key is only in this browser session; open it and download a Private JSON Backup before closing.`);
    } catch {
      setMessage("Could not duplicate the local project. Device storage may be full.");
    }
  };

  const deleteSavedProject = (name) => {
    if (!window.confirm(`Delete the local saved copy "${name}"? This does not delete its cloud copy or published website.`)) return;
    try {
      const parsedSaved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      const { safe: saved } = sanitizeLocalProjectMap(parsedSaved);
      delete saved[name];
      localStorage.setItem("acu-website-projects", JSON.stringify(saved));
      let historyCleanupWarning = "";
      try {
        localStorage.removeItem(`acu-website-history-${slugify(name)}`);
      } catch {
        historyCleanupWarning = " Its old local version history could not be cleared from device storage.";
      }
      refreshSavedProjects();
      setMessage("Local saved copy deleted. Cloud copy and published website are unchanged." + historyCleanupWarning);
    } catch {
      setMessage("Could not delete the local saved copy.");
    }
  };

  const loadVersionHistory = (name = projectName) => {
    try {
      const historyKey = `acu-website-history-${slugify(name)}`;
      const raw = localStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      const validHistory = Array.isArray(history)
        ? history.filter(entry => entry && typeof entry === "object" && !Array.isArray(entry) &&
          Number.isSafeInteger(entry.version) && entry.version > 0 &&
          entry.project && typeof entry.project === "object" && !Array.isArray(entry.project))
        : [];
      const safeHistory = sanitizeLocalHistory(validHistory);
      if (Array.isArray(history) && JSON.stringify(safeHistory) !== JSON.stringify(history)) {
        localStorage.setItem(historyKey, JSON.stringify(safeHistory));
      }
      setVersionHistory(safeHistory.slice(-5).reverse());
      if (!Array.isArray(history) || validHistory.length !== history.length) {
        setMessage("Some damaged local version-history entries were skipped. Your current project was not changed.");
      } else if (safeHistory.some((entry, index) => JSON.stringify(entry) !== JSON.stringify(validHistory[index]))) {
        setMessage("Legacy Owner Keys were moved to this browser session and removed from local version history. Download a Private JSON Backup before closing.");
      }
    } catch {
      setVersionHistory([]);
      setMessage("Could not read local version history.");
    }
  };

  const restoreHistoryVersion = (entry) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    if (!entry?.project) return;
    if (!window.confirm(`Restore version ${entry.version}? The current editor content will be replaced. Save a backup first if needed.`)) {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "cancelled", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      return;
    }
    try {
      const restored = normalizeWebsite(entry.project, website);
      replaceWebsiteAndResetHistory(restored);
      setActivePageId(restored.pages[0]?.id || null);
      setActiveSectionId(null);
      setShowHistory(false);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(`Version ${entry.version} restored in the editor. Press Save to update the saved project.`);
    } catch {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Could not restore this version. Its local history entry may be damaged; the current editor content was not replaced.");
    }
  };

  const saveProject = () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const name = projectName.trim().slice(0, 80);
    if (!name) {
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      return setMessage("Please enter a project name before saving.");
    }

    try {
      const key = "acu-website-projects";
      const raw = localStorage.getItem(key);
      const parsedSaved = raw ? JSON.parse(raw) : {};
      if (!parsedSaved || typeof parsedSaved !== "object" || Array.isArray(parsedSaved)) {
        throw new Error("Saved project list is invalid.");
      }
      const { safe: saved } = sanitizeLocalProjectMap(parsedSaved);
      const alreadyExists = Object.prototype.hasOwnProperty.call(saved, name);
      if (alreadyExists && !window.confirm(`A project named "${name}" already exists. Overwrite its saved version?`)) {
        diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "cancelled", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
        return setMessage("Save cancelled. The existing saved project was kept unchanged.");
      }
      const previousVersion = alreadyExists ? saved[name] : website;
      Object.defineProperty(saved, name, {
        value: stripOwnerKeyFromPersistedProject(website),
        enumerable: true,
        configurable: true,
        writable: true
      });
      localStorage.setItem(key, JSON.stringify(saved));

      let historyMessage = "";
      try {
        const historyKey = `acu-website-history-${slugify(name)}`;
        const rawHistory = localStorage.getItem(historyKey);
        const history = sanitizeLocalHistory(rawHistory ? JSON.parse(rawHistory) : []);
        const appended = appendLocalVersionSnapshot(history, previousVersion, new Date().toISOString());
        localStorage.setItem(historyKey, JSON.stringify(appended.history));
        historyMessage = appended.skippedCount
          ? " Version history was recovered; damaged or duplicate entries were skipped."
          : " Version history updated.";
      } catch {
        historyMessage = " Version history could not be stored because device storage is limited.";
      }

      setProjectName(name);
      setShowHistory(false);
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage((alreadyExists
        ? "Existing project updated on this device. It is not cloud-synced."
        : "New project saved on this device. It is not cloud-synced.") +
        " The Owner Key stays only in this browser session; download a Private JSON Backup before closing." + historyMessage);
    } catch (error) {
      diagnosticsRef.current?.record("project_save", { area: "projects", outcome: "error", reasonCode: error?.name === "QuotaExceededError" ? "quota" : "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error?.name === "QuotaExceededError"
        ? "Device storage is full. Export JSON or remove large images."
        : "Save failed. Please export a JSON backup and try again.");
    }
  };

  const loadProject = () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    try {
      const raw = localStorage.getItem("acu-website-projects");
      const saved = raw ? JSON.parse(raw) : {};
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
        throw new Error("Saved project list is invalid.");
      }
      const names = Object.keys(saved);
      if (!names.length) return setMessage("No saved projects found on this device.");
      const choice = window.prompt("Saved projects on this device:\n" + names.join("\n") + "\n\nType project name to load:", names[0]);
      if (!choice) {
        diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "cancelled", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(saved, choice)) {
        return setMessage("Project name not found. Please choose an exact saved name.");
      }
      if (!isValidLocalWebsiteProject(saved[choice])) {
        diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
        setMessage("Could not load saved project. Its local data is malformed; the current editor content was not replaced.");
        return;
      }
    if (!flushCurrentWebsiteBeforeSwitch(
      () => window.localStorage,
      currentWebsiteRef.current,
      error => console.warn("Could not protect the current project before switching:", error?.message || error)
    )) {
      setMessage("Project switch cancelled because the current changes could not be saved on this device. Free browser storage or export a private JSON backup, then try again.", "warning");
      return;
    }
      const loaded = normalizeWebsite(saved[choice], website);
      replaceWebsiteAndResetHistory(loaded);
      setInboxActivated(false);
      setActivePageId(loaded.pages[0].id);
      setActiveSectionId(null);
      setProjectName(choice);
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Project loaded from this device.");
    } catch {
      diagnosticsRef.current?.record("project_load", { area: "projects", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Could not load saved project. The local project data may be damaged.");
    }
  };

  const downloadProjectJSON = () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    try {
      const blob = new Blob([serializeWebsiteProjectBackup(getPrivateBackupProject())], { type: "application/json" });
      triggerBlobDownload(blob, `${slugify(website.name)}-PRIVATE-project-backup.json`, {
        documentRef: document,
        urlApi: URL,
        schedule: window.setTimeout.bind(window),
        revokeDelayMs: 60000
      });
      diagnosticsRef.current?.record("website_export", { area: "export", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Private JSON backup exported. इसमें Owner Key है—इसे public website/ZIP या किसी के साथ share न करें।");
    } catch (error) {
      diagnosticsRef.current?.record("website_export", { area: "export", outcome: "error", reasonCode: "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "JSON backup export failed. Check available device storage and try again.");
    }
  };

  const recordWebsiteImportCancelled = () => {
    diagnosticsRef.current?.record("website_import", { area: "import", outcome: "cancelled", durationMs: 0 });
  };

  const importProject = async (event) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const file = event.target.files?.[0];
    if (!file) {
      recordWebsiteImportCancelled();
      return;
    }
    try {
      if (file.size > MAX_WEBSITE_PROJECT_BACKUP_BYTES) {
        throw new Error("Project file is larger than 10 MB.");
      }
      const rawProject = parseWebsiteProjectBackup(await file.text());
      if (!rawProject || typeof rawProject !== "object" ||
          typeof rawProject.projectId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawProject.projectId) ||
          typeof rawProject.ownerKey !== "string" ||
          !/^[A-Za-z0-9_-]{40,64}$/.test(rawProject.ownerKey)) {
        throw new Error("This backup is missing its original Website ID or private Owner Key. No replacement key was created.");
      }
      // A backup file is user-controlled. First authenticate its original
      // project identity, then restore provider/domain state only from D1.
      const importedDomain = String(rawProject.customDomain?.domain || "").trim().toLowerCase().replace(/\.$/, "");
      const validImportedDomain = importedDomain.length <= 253 &&
        /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(importedDomain) &&
        !importedDomain.endsWith(".pages.dev");
      let trustedCloudProject = null;
      let trustedCloudProjectName = "";
      try {
        const cloudData = await cloudProjectAction("load", {}, {
          projectId: rawProject.projectId,
          ownerKey: rawProject.ownerKey
        });
        trustedCloudProject = cloudData.project || null;
        trustedCloudProjectName = String(cloudData.projectName || "").slice(0, 80);
      } catch {
        // An offline or non-cloud backup can still be imported locally, but
        // provider status from the file itself is never trusted.
      }
      const imported = normalizeWebsite({
        ...rawProject,
        publishedUrl: trustedCloudProject
          ? trustedCloudProject.publishedUrl || ""
          : rawProject.hostingProvider === "shared"
            ? ""
            : rawProject.publishedUrl,
        hostingProvider: trustedCloudProject?.hostingProvider || "pages",
        sharedDomain: trustedCloudProject ? trustedCloudProject.sharedDomain || null : null,
        customDomain: trustedCloudProject
          ? trustedCloudProject.customDomain || null
          : validImportedDomain
            ? { domain: importedDomain, status: "pending" }
            : null
      }, { projectId: rawProject.projectId, ownerKey: rawProject.ownerKey });
      replaceWebsiteAndResetHistory(imported);
      setInboxActivated(Boolean(trustedCloudProject));
      if (trustedCloudProject) {
        rememberCloudProject(imported, trustedCloudProjectName || `${imported.name || "Website"} Project`);
      }
      setProjectName(trustedCloudProjectName || `${imported.name || "Website"} Project`.slice(0, 80));
      setActivePageId(imported.pages[0].id);
      setActiveSectionId(null);
      setShowQualityReport(false);
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(trustedCloudProject
        ? "Backup imported. Verified cloud hosting settings were restored from your authenticated project."
        : "Backup imported locally. Saved hosting/domain status was not trusted; re-publish and re-verify before using the old URL.");
    } catch (error) {
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "error", reasonCode: error?.message?.includes("larger than") ? "validation" : "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message === "Project file is larger than 10 MB."
        ? error.message
        : "Invalid project JSON file.");
    }
    event.target.value = "";
  };


  const importExistingHTML = async (event) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const file = event.target.files?.[0];
    if (!file) {
      recordWebsiteImportCancelled();
      return;
    }
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("HTML file is larger than 5 MB.");
      }
      const imported = parseImportedExistingHTML(await file.text(), file.name);
      const fresh = starterWebsite();
      const next = normalizeWebsite({
        ...fresh,
        name: imported.name,
        header: { ...fresh.header, brandText: imported.name },
        seo: {
          title: imported.name,
          description: imported.description || `Welcome to ${imported.name}.`,
          language: imported.language
        },
        customCode: {
          html: imported.html,
          css: imported.css,
          js: "",
          react: ""
        },
        pages: [{
          id: makeId(),
          title: "Home",
          slug: "index",
          seoTitle: imported.name,
          seoDescription: imported.description,
          sections: []
        }],
        publishedUrl: "",
        hostingProvider: "pages",
        customDomain: null,
        sharedDomain: null
      });
      replaceWebsiteAndResetHistory(next);
      setPreviewMode("rendered");
      setProjectName(`${imported.name} Project`.slice(0, 80));
      setActivePageId(next.pages[0].id);
      setActiveSectionId(null);
      setInboxActivated(false);
      setPublishedUrl("");
      setCustomDomainResult(null);
      setCustomDomainInput("");
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(`Existing HTML imported into a new project. Open Advanced Code Editor to edit its HTML/CSS. ${imported.warnings.join(" ")}`);
    } catch (error) {
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Could not import this HTML file.");
    }
    event.target.value = "";
  };

  const applyImportedWebsite = (imported, sourceLabel) => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const fresh = starterWebsite();
    const restoredMedia = restoreImportedMediaRights(imported.mediaRightsManifest, imported.mediaAssets);
    const next = normalizeWebsite({
      ...fresh,
      name: imported.name,
      header: { ...fresh.header, brandText: imported.name },
      seo: {
        title: imported.name,
        description: imported.description || `Welcome to ${imported.name}.`,
        language: imported.language
      },
      customCode: imported.pages ? { html: "", css: "", js: "", react: "" } : {
        html: imported.html,
        css: imported.css,
        js: "",
        react: ""
      },
      mediaLibraryAssets: restoredMedia.mediaLibraryAssets,
      mediaMetadata: restoredMedia.mediaMetadata,
      importedMediaRightsManifest: normalizeImportedMediaRightsManifest(imported.mediaRightsManifest),
      pages: imported.pages?.length ? imported.pages.map((page, index) => ({
        id: makeId(),
        title: page.title,
        slug: index === 0 ? "index" : page.slug,
        seoTitle: page.title,
        seoDescription: index === 0 ? imported.description : "",
        customHTML: page.html,
        customCSS: page.css || imported.css,
        sections: []
      })) : [{
        id: makeId(),
        title: "Home",
        slug: "index",
        seoTitle: imported.name,
        seoDescription: imported.description,
        sections: []
      }],
      publishedUrl: "",
      hostingProvider: "pages",
      customDomain: null,
      sharedDomain: null
    });
    replaceWebsiteAndResetHistory(next);
    setPreviewMode("rendered");
    setProjectName(`${imported.name} Project`.slice(0, 80));
    setActivePageId(next.pages[0].id);
    setActiveSectionId(null);
    setInboxActivated(false);
    setPublishedUrl("");
    setCustomDomainResult(null);
    setCustomDomainInput("");
    const rightsManifestNotice = imported.mediaRightsManifest
      ? ` MEDIA-RIGHTS.txt: safely restored ${restoredMedia.restoredCount} exact asset-ID match(es) from ${restoredMedia.manifestRecordCount} record(s); ${restoredMedia.unmatchedCount} unmatched record(s) remain retained for manual review. No name-based or approximate matching was used.`
      : "";
    diagnosticsRef.current?.record("website_import", { area: "import", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
    setMessage(`${sourceLabel} imported as a new project with ${imported.pages?.length || 1} page(s). ${imported.importedAssetCount} local asset(s) were embedded.${rightsManifestNotice} ${imported.warnings.join(" ")}`);
  };

  const importExistingWebsiteZip = async event => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const file = event.target.files?.[0];
    if (!file) {
      recordWebsiteImportCancelled();
      return;
    }
    try {
      const imported = await prepareWebsiteZipImport(file, {
        JSZip, DOMParserCtor: DOMParser, safeLinkTarget, safeImageSource
      });
      applyImportedWebsite(imported, "Website ZIP");
    } catch (error) {
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Could not import this website ZIP.");
    } finally {
      event.target.value = "";
    }
  };

  const importExistingWebsiteFolder = async event => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const files = event.target.files;
    if (!files?.length) {
      recordWebsiteImportCancelled();
      return;
    }
    try {
      const imported = await prepareWebsiteFolderImport(files, {
        DOMParserCtor: DOMParser, safeLinkTarget, safeImageSource
      });
      applyImportedWebsite(imported, "Website folder");
    } catch (error) {
      diagnosticsRef.current?.record("website_import", { area: "import", outcome: "error", reasonCode: "validation", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage(error.message || "Could not import this website folder.");
    } finally {
      event.target.value = "";
    }
  };

  const exportWebsite = async () => {
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    try {
      const report = auditWebsite(website, { inboxActivated });
      setQualityReport(report);
      setShowQualityReport(true);
      const securityErrors = report.filter(item => item.level === "error" && item.location === "Security");
      if (securityErrors.length) {
        setMessage("ZIP export blocked: remove the private Website Owner Key or exposed private credentials from public content first.");
        return;
      }
      const zip = new JSZip();
      const offlinePages = website.pages.map(page => ({
        slug: slugify(page.slug),
        title: page.seoTitle?.trim() || page.title || website.name,
        html: makePageHTML(website, page, "", { mode: "export" })
      }));
      offlinePages.forEach(page => {
        const offlineHTML = buildOfflineWebsitePageHTML(page.html, offlinePages, page.slug);
        zip.file(getWebsitePageFileName(page.slug), offlineHTML);
      });
      const activeSharedDomain = website.sharedDomain?.status === "verified" &&
        website.sharedDomain?.tlsStatus === "active" && website.sharedDomain?.isPrimary &&
        website.sharedDomain?.domain ? website.sharedDomain.domain : "";
      const seoBaseUrl = activeSharedDomain
        ? `https://${activeSharedDomain}`
        : website.customDomain?.status === "active" && website.customDomain?.domain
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
        const reactFontCSS = (website.customFonts || []).map((font, index) => {
          const extension = font.format === "woff2" ? "woff2"
            : font.format === "woff" ? "woff"
              : font.format === "truetype" ? "ttf"
                : font.format === "opentype" ? "otf" : "";
          const base64 = String(font.dataUrl || "").match(/^data:font\/(?:woff2|woff|ttf|otf);base64,([A-Za-z0-9+/]+={0,2})$/)?.[1];
          if (!extension || !base64) return "";
          const fileName = `font-${index + 1}-${slugify(font.name)}.${extension}`;
          zip.file(`react-source/public/fonts/${fileName}`, base64, { base64: true });
          return `@font-face{font-family:"${font.name}";src:url("/fonts/${fileName}") format("${font.format}");font-display:swap;}`;
        }).filter(Boolean).join("\n");
        zip.file("react-source/src/style.css", `${reactFontCSS}\nbody{font-family:${website.theme?.font || "Arial, sans-serif"};}\n`);
        zip.file("react-source/index.html",
          '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>React Website</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>\n'
        );
        zip.file("react-source/package.json", JSON.stringify({
          name: slugify(website.name) + "-react-source",
          version: "1.0.0",
          private: true,
          type: "module",
          scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
          dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
          devDependencies: { "@vitejs/plugin-react": "^4.3.4", vite: "^6.0.5" }
        }, null, 2));
        zip.file("react-source/vite.config.js",
          'import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n'
        );
        zip.file("react-source/README.md",
          "# React website source\\n\\n" +
          "Standalone Vite + React project.\\n\\n" +
          "## Requirements\\n\\nNode.js 20 or newer (LTS recommended) and npm.\\n\\n" +
          "## Install and run\\n\\nRun these commands in this folder:\\n\\n" +
          "```sh\\nnpm install\\nnpm run dev\\n```\\n\\n" +
          "Open the local URL printed by Vite. Edit src/App.jsx to customize your website.\\n\\n" +
          "## Production build\\n\\n```sh\\nnpm run build\\nnpm run preview\\n```\\n\\n" +
          "The optimized production files are written to dist/.\\n"
        ); 
        zip.file("react-source/README.txt",
          "# React website source\\n\\n" +
          "Standalone Vite + React project.\\n\\n" +
          "## Requirements\\n\\nNode.js 20 or newer (LTS recommended) and npm.\\n\\n" +
          "## Install and run\\n\\nRun these commands in this folder:\\n\\n" +
          "```sh\\nnpm install\\nnpm run dev\\n```\\n\\n" +
          "Open the local URL printed by Vite. Edit src/App.jsx to customize your website.\\n\\n" +
          "## Production build\\n\\n```sh\\nnpm run build\\nnpm run preview\\n```\\n\\n" +
          "The optimized production files are written to dist/.\\n"
        );      }

      const mediaRightsManifest = buildExportedMediaRightsManifest(collectWebsiteMediaAssets(website), website.importedMediaRightsManifest);
      if (mediaRightsManifest) zip.file("MEDIA-RIGHTS.txt", mediaRightsManifest);
      zip.file("README.txt",
        `${website.name}\n\nWebsite exported from AI Creation Universe.\nFirst extract the entire ZIP into one folder, then open the extracted index.html. Do not preview index.html from inside the ZIP archive because some Android file managers cannot resolve sibling pages while browsing an archive.\n\nThe source folder contains editable custom HTML, CSS and JavaScript. If a React component was added, the react-source folder contains a Vite React starter project.\n\nContact forms send messages to the AI Creation Universe contact service and require the website owner's inbox to be activated first. For security, submissions are accepted only from this project's platform-published URL or a verified custom domain saved in Website Studio. If you host this ZIP on an unrelated third-party domain, configure your own backend endpoint in Database & API Integrations. The exported form contains the public Website ID only; never put your private Owner Key in public files.`
      );
      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });
      triggerBlobDownload(blob, `${slugify(website.name)}-website.zip`, {
        documentRef: document,
        urlApi: URL,
        schedule: window.setTimeout.bind(window),
        revokeDelayMs: 60000
      });
      diagnosticsRef.current?.record("website_export", { area: "export", outcome: "success", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("Website ZIP exported successfully.");
    } catch (error) {
      diagnosticsRef.current?.record("website_export", { area: "export", outcome: "error", reasonCode: "unknown", durationMs: (globalThis.performance?.now?.() ?? Date.now()) - startedAt });
      setMessage("ZIP export failed: " + error.message);
    }
  };

  const uploadMediaLibraryAsset = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const fileValidation = await validateImageUploadFile(file, {
        allowedTypes: ["image/png", "image/jpeg", "image/webp"],
        maxBytes: 5 * 1024 * 1024
      });
      if (!fileValidation.valid) {
        if (fileValidation.reason === "mime") throw new Error("Choose a PNG, JPG or WebP image for the Media Library.");
        if (fileValidation.reason === "signature") throw new Error("The file content does not match its image MIME type.");
        if (fileValidation.reason === "size") throw new Error("Media Library images must be smaller than 5 MB before optimization.");
        if (fileValidation.reason === "empty") throw new Error("Choose a non-empty image file.");
        throw new Error("The selected image file could not be read safely.");
      }
      const objectUrl = URL.createObjectURL(file);
      let outputBlob;
      try {
        const image = new Image();
        const loaded = new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = () => reject(new Error("Image could not be decoded."));
        });
        image.src = objectUrl;
        await loaded;
        const dimensions = getScaledImageDimensions(image.naturalWidth, image.naturalHeight, 1400);
        if (!dimensions) throw new Error("Image dimensions could not be read.");
        const canvas = document.createElement("canvas");
        canvas.width = dimensions.width;
        canvas.height = dimensions.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Image optimization is unavailable in this browser.");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.78));
        if (!outputBlob) outputBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.76));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
      if (!outputBlob || outputBlob.size > 300 * 1024) {
        throw new Error("Optimized image must be under 300 KB. Choose a smaller image.");
      }
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Media upload failed. Please try again."));
        reader.readAsDataURL(outputBlob);
      });
      if (typeof dataUrl !== "string" || !safeImageSource(dataUrl)) {
        throw new Error("Optimized image format is not supported.");
      }
      const existingAsset = mediaAssets.find(asset => (asset.type === "image" || asset.type === "icon") && asset.source === dataUrl);
      if (existingAsset) {
        setSelectedMediaId(existingAsset.id);
        setMediaNameDraft(existingAsset.name);
        setMediaAltDraft(existingAsset.alt || "");
        setMediaFolderDraft(existingAsset.folder === "Unsorted" ? "" : existingAsset.folder);
        setMessage("This image is already available in the Project Media Library.", "success");
        return;
      }
      if (getEmbeddedImagePayloadSize(website) + dataUrl.length > 900000) {
        throw new Error("Keep all embedded project images and Media Library assets under 900 KB for reliable Cloud Save.");
      }
      const result = addMediaAsset(website.mediaLibraryAssets, {
        id: makeId(),
        name: String(file.name || "Uploaded image").replace(/\.[^.]+$/, "").slice(0, 120),
        type: "image",
        source: dataUrl,
        folder: "Unsorted",
        alt: ""
      });
      if (!result.added) {
        if (result.reason === "limit") throw new Error("The Project Media Library is full (50 assets). Remove an asset before adding another.");
        if (result.reason === "duplicate") throw new Error("This image is already in the Project Media Library.");
        if (result.reason === "quota") throw new Error("Keep all embedded project images and Media Library assets under 900 KB for reliable Cloud Save.");
        throw new Error("The selected image could not be added to the Project Media Library.");
      }
      updateWebsite({ mediaLibraryAssets: result.assets });
      setSelectedMediaId(stableMediaId("image", dataUrl));
      setMediaNameDraft(String(file.name || "Uploaded image").replace(/\.[^.]+$/, "").slice(0, 120));
      setMediaAltDraft("");
      setMediaRightsDraft("unknown");
      setMediaAttributionDraft("");
      setMediaLicenseUrlDraft("");
      setMediaSourceUrlDraft("");
      setMediaFolderDraft("");
      setMessage("Image optimized and added to the Project Media Library. It is ready to reuse in any section.", "success");
    } catch (error) {
      setMessage(error.message || "Media Library upload failed.");
    } finally {
      event.target.value = "";
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !activeSection) return;
    const fileValidation = await validateImageUploadFile(file, {
      allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
      maxBytes: 5 * 1024 * 1024
    });
    if (!fileValidation.valid) {
      event.target.value = "";
      if (fileValidation.reason === "mime") return setMessage("Choose a PNG, JPG, WebP or GIF image.");
      if (fileValidation.reason === "signature") return setMessage("The file content does not match its image MIME type.");
      if (fileValidation.reason === "size") return setMessage("Original image must be smaller than 5 MB.");
      return setMessage("Choose a readable, non-empty image file.");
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
            const dimensions = getScaledImageDimensions(image.naturalWidth, image.naturalHeight, maxDimension);
            if (!dimensions) throw new Error("Image dimensions could not be read.");
            const canvas = document.createElement("canvas");
            canvas.width = dimensions.width;
            canvas.height = dimensions.height;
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
      if (!canReuseEmbeddedImage(website, activeSection.id, field, dataUrl)) {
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

  const uploadIcon = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !activeSection) return;
    try {
      const fileValidation = await validateImageUploadFile(file, {
        allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
        maxBytes: 120 * 1024
      });
      if (!fileValidation.valid) {
        if (fileValidation.reason === "mime") throw new Error("Choose a PNG, JPG, WebP or GIF icon.");
        if (fileValidation.reason === "signature") throw new Error("The file content does not match its image MIME type.");
        if (fileValidation.reason === "size") throw new Error("Icon files must be smaller than 120 KB.");
        throw new Error("Choose a readable, non-empty icon file.");
      }
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Icon upload failed. Please try again."));
        reader.readAsDataURL(file);
      });
      if (typeof dataUrl !== "string" || !safeImageSource(dataUrl)) throw new Error("This icon format is not supported.");
      if (!canReuseEmbeddedImage(website, activeSection.id, "iconImage", dataUrl)) {
        throw new Error("Keep all uploaded images and icons under 900 KB total. Use HTTPS URLs for additional assets.");
      }
      updateSection(activeSection.id, { iconImage: dataUrl });
      setMessage("Icon uploaded and added to the selected section.");
    } catch (error) {
      setMessage(error.message || "Icon upload failed.");
    } finally {
      event.target.value = "";
    }
  };

  const uploadCustomFont = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const validation = await validateCustomFontFile(file);
      if (!validation.valid) throw new Error(validation.message);
      const format = validation.format;
      if ((website.customFonts || []).length >= MAX_CUSTOM_FONT_COUNT) throw new Error("You can upload up to 4 custom fonts.");
      const fontName = String(file.name || "Custom Font").replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, " ").slice(0, 48) || "Custom Font";
      if ((website.customFonts || []).some(font => font.name.toLowerCase() === fontName.toLowerCase())) {
        throw new Error("A font with this name is already uploaded. Rename the file and try again.");
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      const dataUrl = `data:${format.mime};base64,${btoa(binary)}`;
      const total = (website.customFonts || []).reduce((sum, font) => sum + font.dataUrl.length, 0);
      if (total + dataUrl.length > MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS) throw new Error("Total embedded custom font data must stay under 360 KB.");
      const font = { id: makeId(), name: fontName, format: format.cssFormat, dataUrl };
      const customFonts = [...(website.customFonts || []), font];
      updateWebsite({ customFonts, theme: { ...website.theme, font: `"${fontName}", sans-serif` } });
      setMessage(`Custom font "${fontName}" uploaded and applied to the website.`);
    } catch (error) {
      setMessage(error.message || "Custom font upload failed.");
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

  const performanceEvents = diagnosticsRef.current?.snapshot() || [];
  const latestSaveDiagnostic = [...performanceEvents].reverse().find(event => event.name === "project_save");
  const latestQualityDiagnostic = [...performanceEvents].reverse().find(event => event.name === "quality_check");
  const latestProjectLoadDiagnostic = [...performanceEvents].reverse().find(event => event.name === "project_load");
  const latestImportDiagnostic = [...performanceEvents].reverse().find(event => event.name === "website_import");
  const latestExportDiagnostic = [...performanceEvents].reverse().find(event => event.name === "website_export");
  const latestPublishDiagnostic = [...performanceEvents].reverse().find(event => event.name === "website_publish");

  const previewPage = (page) => {
    const theme = website.theme;
    return (
      <div style={{ background: theme.background, color: theme.text, fontFamily: theme.font, minHeight: 400 }}>
        <style>{buildCustomFontFaceCSS(website.customFonts)}</style>
        <nav aria-label="Website preview navigation" style={{
          padding: 14, background: theme.surface, display: "flex", flexWrap: "wrap",
          gap: 14, alignItems: "center",
          position: website.header?.sticky ? "sticky" : "relative",
          top: website.header?.sticky ? 0 : undefined,
          zIndex: website.header?.sticky ? 5 : undefined
        }}>
          {website.header?.showBrand !== false && <strong>{website.header?.brandText || website.name}</strong>}
          {website.header?.showNavigation !== false && website.pages.map(p => (
            <button key={p.id} onClick={() => setActivePageId(p.id)} aria-current={p.id === activePageId ? "page" : undefined}
              style={{ border: 0, background: "transparent", color: theme.text, cursor: "pointer" }}>
              {p.title}
            </button>
          ))}
        </nav>
        <main id="studio-preview-main">
        {page.sections.map(section => (
          <section key={section.id} tabIndex={0} aria-label={`Select ${section.title || section.type} section in Preview`}
            onClick={() => { setActiveSectionId(section.id); setSelectedSectionIds([section.id]); }}
            onKeyDown={event => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setActiveSectionId(section.id);
                setSelectedSectionIds([section.id]);
              }
            }}
            style={{
              position: "relative", overflow: "hidden",
              padding: section.type === "hero" ? "clamp(72px, 11vw, 140px) 24px" : (theme.sectionSpacing || 65) + "px 7%",
              minHeight: section.type === "hero" ? 360 : undefined,
              display: section.type === "hero" ? "flex" : "block",
              flexDirection: "column", alignItems: "center", justifyContent: "center",
              textAlign: normalizeSectionDesign(section, theme.designTokens).textAlign, cursor: "pointer",
              backgroundColor: section.type === "hero" ? (theme.designTokens?.colors?.accent || theme.accent) : (normalizeSectionDesign(section, theme.designTokens).backgroundColor || "transparent"),
              backgroundImage: section.type === "hero" && (section.heroBackgroundImage || section.image)
                ? `linear-gradient(110deg,rgba(5,9,18,${normalizeSectionDesign(section, theme.designTokens).heroOverlayOpacity / 100}),rgba(5,9,18,${normalizeSectionDesign(section).heroOverlayOpacity / 100 * .58})),url("${section.heroBackgroundImage || section.image}")`
                : undefined,
              backgroundSize: "cover",
              backgroundPosition: section.type === "hero" ? normalizeSectionDesign(section, theme.designTokens).heroBackgroundPosition : "center",
              color: section.type === "hero" ? "#fff" : (normalizeSectionDesign(section, theme.designTokens).textColor || theme.text),
              border: activeSectionId === section.id ? "2px solid #f59e0b" : "2px solid transparent",
              borderRadius: (section.cornerRadius || 0) + "px",
              boxShadow: section.shadow === "lifted" ? "0 18px 48px rgba(15,23,42,.18)" : section.shadow === "soft" ? "0 8px 28px rgba(15,23,42,.10)" : "none"
            }}>
            {section.type === "hero" ? (
              <div style={{ width: "min(100%, 900px)", position: "relative", zIndex: 1 }}>
                {section.iconImage && <img src={section.iconImage} alt="" aria-hidden="true" style={{ width: 56, height: 56, objectFit: "contain", margin: "0 auto 16px" }} />}
                {section.title && <h1 style={{ fontFamily: theme.headingFont || theme.font, fontSize: "clamp(34px, 6vw, 64px)", lineHeight: 1.08, textShadow: "0 3px 18px #0008" }}>{section.title}</h1>}
                {section.subtitle && <p style={{ fontSize: "clamp(15px, 2vw, 20px)", textShadow: "0 2px 12px #0008" }}>{section.subtitle}</p>}
                {section.buttonText && <button style={{ background: "#fff", color: "#172033", border: 0, padding: "13px 24px", borderRadius: 8, fontWeight: 800 }}>{section.buttonText}</button>}
              </div>
            ) : (
              <>
                {section.iconImage && <img src={section.iconImage} alt="" aria-hidden="true" style={{ width: 48, height: 48, objectFit: "contain", margin: "0 auto 12px" }} />}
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
                          {section.type === "products" && fields[6] && safeImageSource(fields[6]) && <img src={safeImageSource(fields[6])} alt={fields[0] || `Product ${i + 1}`} loading="lazy" decoding="async" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 8, marginBottom: 12 }} />}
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
                {section.buttonText && !["contact", "form", "login", "register", "footer"].includes(section.type) && <button style={{ background: theme.accent, color: "white", border: 0, padding: "10px 18px", borderRadius: 7 }}>{section.buttonText}</button>}
              </>
            )}
            {(section.type === "login" || section.type === "register") && (
              <form onSubmit={e => {
                e.preventDefault();
                const status = e.currentTarget.querySelector('[role="status"]');
                if (status) status.textContent = "Preview only — configure Supabase Auth and publish the website to enable account access.";
              }}
                onClick={e => e.stopPropagation()}
                style={{ maxWidth: 400, margin: "15px auto", display: "grid", gap: 10, textAlign: "left" }}>
                <label>Email address<input type="email" required disabled placeholder="you@example.com" /></label>
                <label>Password<input type="password" required minLength={8} disabled placeholder="At least 8 characters" /></label>
                {section.type === "register" && <label>Confirm password<input type="password" required minLength={8} disabled placeholder="Enter password again" /></label>}
                <button type="submit" disabled>{section.buttonText || (section.type === "register" ? "Create Account" : "Sign In")}</button>
                <p style={{ fontSize: 13, padding: 10, background: "#fff7ed", color: "#9a3412", borderRadius: 7 }}>Preview only — configure Supabase Auth and publish the website to enable account access.</p>
                <p role="status" aria-live="polite"></p>
              </form>
            )}
            {(section.type === "contact" || section.type === "form") && (
              <form onSubmit={e => {
                e.preventDefault();
                const status = e.currentTarget.querySelector('[role="status"]');
                if (status) status.textContent = "Preview only — publish the website to enable contact submissions.";
              }}
                onClick={e => e.stopPropagation()}
                style={{ maxWidth: 400, margin: "15px auto", display: "grid", gap: 10, textAlign: "left" }}>
                <input type="hidden" name="projectId" value={website.projectId} />
                <label>Your name<input name="name" required maxLength="100" aria-label="Your name" placeholder="Your name" /></label>
                <label>Email address<input name="email" required type="email" maxLength="254" aria-label="Email address" placeholder="Email address" /></label>
                <label>Your message<textarea name="message" required maxLength="5000" aria-label="Your message" placeholder="Your message" /></label>
                <label aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>Leave empty<input name="website" tabIndex="-1" autoComplete="off" /></label>
                <p style={{ fontSize: 13, padding: 10, background: "#fff7ed", color: "#9a3412", borderRadius: 7 }}>Preview only — publish the website to enable contact submissions.</p><button type="submit" disabled>{section.buttonText || "Send Message"}</button><p style={{ fontSize: 12, opacity: 0.78, margin: 0 }}>Your contact details are sent to this website owner so they can respond. Please do not submit sensitive information.</p><p role="status" aria-live="polite"></p>
              </form>
            )}
          </section>
        ))}
        </main>
        {website.footer?.show !== false && !page.sections.some(section => section.type === "footer") && (
          <footer style={{ padding: 24, background: theme.surface, color: theme.text, textAlign: "center" }}>
            {website.footer?.text || `© ${website.name}. All rights reserved.`}
          </footer>
        )}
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
        .website-studio-workspace :is(button, a[href], input:not([type="hidden"]), select, textarea, summary, audio[controls], video[controls], [contenteditable="true"], [role="button"], [role="tab"], [tabindex]):focus-visible { outline: 3px solid #facc15 !important; outline-offset: 3px !important; scroll-margin: 8px; }
        .website-studio-workspace .studio-panel { min-width: 0; width: 100%; padding: 18px; border: 1px solid #64748b; border-radius: 14px; background: rgba(15,23,42,.96); }
        .website-studio-workspace .studio-columns { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 18px; align-items: start; }
        .website-studio-workspace .studio-section-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; align-items: stretch; }
        .website-studio-workspace .studio-section-row button { min-width: 44px; }
        .website-studio-workspace .studio-page-row > button:not(:first-child),
        .website-studio-workspace .studio-section-row > button:not(.studio-section-name) { flex: 0 0 44px; min-width: 44px; }
        .website-studio-workspace .studio-layers-tree button,
        .website-studio-workspace .studio-multi-select-toolbar button { min-width: 44px; min-height: 44px; }
        .website-studio-workspace .studio-section-row .studio-section-name { flex: 1 1 100%; width: auto !important; min-width: 44px !important; max-width: 100%; min-height: 44px; flex-shrink: 1; white-space: normal; overflow-wrap: anywhere; text-align: left; }
        .website-studio-workspace .studio-panel, .website-studio-workspace .studio-layers-tree,
        .website-studio-workspace .studio-layers-tree ul, .website-studio-workspace .studio-layers-tree li,
        .website-studio-workspace .studio-layers-tree li > div { min-width: 0; max-width: 100%; }
        .website-studio-workspace .studio-layers-tree ul { overflow-wrap: anywhere; }
        .website-studio-workspace .studio-layers-tree li > div > button { min-width: 44px; max-width: 100%; overflow-wrap: anywhere; }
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
            <span>✦ AI generation & editing</span><span>◇ Visual editing</span><span>▣ Responsive preview</span><span>▧ Images, icons & fonts</span><span>✓ Forms & authentication</span><span>↗ Publish & export</span>
          </div>
        </div>
        <div className="ws-studio-intro-art" aria-hidden="true"><div className="ws-studio-orbit"></div><div className="ws-studio-window"><div></div><i></i><i></i><i></i><b></b></div><span>LIVE BUILDER</span></div>
      </section>
      <details className="studio-panel" style={{ margin: "0 0 14px", padding: "12px 16px" }}>
        <summary style={{ cursor: "pointer", fontWeight: 800, minHeight: 44, display: "flex", alignItems: "center" }}>New here? Quick start guide</summary>
        <ol style={{ margin: "10px 0 8px", paddingLeft: 22, lineHeight: 1.7 }}>
          <li><strong>Describe your website:</strong> enter the goal, business or topic, audience and preferred style in the AI Generator, then generate a starting draft.</li>
          <li><strong>Build your pages:</strong> use Pages Manager to add or rename pages, then add, edit and reorder sections. Select a section to change its content and design.</li>
          <li><strong>Check every screen:</strong> switch between desktop, tablet and mobile preview. Review links, images, forms, accessibility and the Pre-publish Quality Check.</li>
          <li><strong>Save a backup:</strong> use Save Local or Save to Cloud, and export a Private JSON backup before major changes. The private backup contains sensitive owner credentials; never share it publicly.</li>
          <li><strong>Publish when ready:</strong> export a Website ZIP for independent hosting, or use Publish / Update Website after reviewing the domain, contact inbox and publishing settings.</li>
        </ol>
        <p style={{ margin: 0, fontSize: 12, opacity: 0.85 }}>Tip: work page by page. Save after important milestones. The automated quality check is helpful, but it does not replace testing the published website on real devices.</p>
      </details>
      <details className="studio-panel" style={{ margin: "0 0 14px", padding: "12px 16px" }}>
        <summary style={{ cursor: "pointer", fontWeight: 800, minHeight: 44, display: "flex", alignItems: "center" }}>Tool guide: what each Website Studio control does</summary>
        <div id="ws-toolbar-help" style={{ marginTop: 10 }}>
          <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "8px 18px", margin: 0 }}>
            <div><dt><strong>Undo / Redo</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Reverse your latest editor change or restore a change you just reversed.</dd></div>
            <div><dt><strong>Save Local / Load Local</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Save a project in this browser or reopen a local project on this device.</dd></div>
            <div><dt><strong>My Projects / My Cloud Projects</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Browse saved projects. Cloud projects use a private Owner Key and are not automatically an account-wide workspace.</dd></div>
            <div><dt><strong>Media Library</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Organize images, icons, fonts, video and audio, including alt text, attribution and usage-rights notes.</dd></div>
            <div><dt><strong>Cloud Versions / Local History</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Review saved snapshots and restore an earlier version. Restoring creates a new current version.</dd></div>
            <div><dt><strong>Import JSON / HTML / ZIP / Folder</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Bring an existing project or website into the editor. Review imported links, forms, scripts and media before publishing.</dd></div>
            <div><dt><strong>Export Private JSON</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Create a private project backup. It includes the Owner Key; keep it secure and never share it publicly.</dd></div>
            <div><dt><strong>Export Website ZIP</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Download the website source files for independent hosting. Test the extracted ZIP on your target devices before launch.</dd></div>
            <div><dt><strong>Pre-publish Quality Check</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Review common SEO, content and accessibility issues. Automated checks do not replace manual testing.</dd></div>
            <div><dt><strong>Publish / Update Website</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>Publish the current version or update an existing site after checking content, forms, links, domains and permissions.</dd></div>
            <div><dt><strong>Performance and privacy-safe diagnostics</strong></dt><dd style={{ margin: "3px 0 0", fontSize: 13 }}>View local aggregate performance measurements and engineering targets. Copying a report is optional and manual; diagnostics are not uploaded or stored, and sensitive project/account content is excluded.</dd></div>
          </dl>
          <p role="note" style={{ margin: "12px 0 0", fontSize: 12, opacity: 0.85 }}>Safety tip: save a backup before large edits. Never publish private Owner Keys, API secrets or customer data. Preview-only authentication and payment placeholders are not production integrations.</p>
        </div>
      </details>
      <details className="studio-panel" style={{ margin: "0 0 14px", padding: "12px 16px" }}>
        <summary style={{ cursor: "pointer", fontWeight: 800, minHeight: 44, display: "flex", alignItems: "center" }}>Performance and privacy-safe diagnostics</summary>
        <div style={{ marginTop: 10 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13 }}>Diagnostics stay in this page's memory. Nothing is uploaded or saved. A copied report contains aggregate timings and allowlisted operation outcomes only; it excludes website content, prompts, project names or IDs, Owner Keys, account details, cookies, tokens, IP addresses, URLs and form contents.</p>
          <ul style={{ margin: "8px 0", paddingLeft: 20, fontSize: 13 }}>
            {getWebsiteStudioPerformanceBudgetStatus(performanceMetrics).map(item => <li key={item.name}>{item.name === "worstInteractionMs" ? "Worst observed interaction (proxy, not official INP)" : item.name}: {item.value === null ? "Not measured" : item.value} (target: {item.budget}) — {item.status}</li>)}
            <li>First Contentful Paint (context metric, no target): {performanceMetrics.firstContentfulPaintMs == null ? "Not measured" : `${performanceMetrics.firstContentfulPaintMs.toFixed(1)} ms`}</li>
            <li>Time to First Byte (context metric, no target): {performanceMetrics.timeToFirstByteMs == null ? "Not measured" : `${performanceMetrics.timeToFirstByteMs.toFixed(1)} ms`}</li>
            <li>Last Save operation: {latestSaveDiagnostic?.durationMs == null ? "Not measured yet" : `${latestSaveDiagnostic.durationMs.toFixed(1)} ms (${latestSaveDiagnostic.outcome}) — ${latestSaveDiagnostic.durationMs <= WEBSITE_STUDIO_PERFORMANCE_BUDGETS.saveFeedbackMs ? "within target" : "over target"}; operation-time proxy, not UI paint timing`}</li>
            <li>Last Project Load / Restore: {latestProjectLoadDiagnostic?.durationMs == null ? "Not measured yet" : `${latestProjectLoadDiagnostic.durationMs.toFixed(1)} ms (${latestProjectLoadDiagnostic.outcome})`}</li>
            <li>Last Website Import: {latestImportDiagnostic?.durationMs == null ? "Not measured yet" : `${latestImportDiagnostic.durationMs.toFixed(1)} ms (${latestImportDiagnostic.outcome})`}</li>
            <li>Last Website Export: {latestExportDiagnostic?.durationMs == null ? "Not measured yet" : `${latestExportDiagnostic.durationMs.toFixed(1)} ms (${latestExportDiagnostic.outcome})`}</li>
            <li>Last Publish / Update: {latestPublishDiagnostic?.durationMs == null ? "Not measured yet" : `${latestPublishDiagnostic.durationMs.toFixed(1)} ms (${latestPublishDiagnostic.outcome})`}</li>
            <li>Save operation target: {WEBSITE_STUDIO_PERFORMANCE_BUDGETS.saveFeedbackMs} ms</li>
            <li>Last Quality Check: {latestQualityDiagnostic?.durationMs == null ? "Not measured yet" : `${latestQualityDiagnostic.durationMs.toFixed(1)} ms (${latestQualityDiagnostic.outcome}) — ${latestQualityDiagnostic.durationMs <= WEBSITE_STUDIO_PERFORMANCE_BUDGETS.qualityCheckMs ? "within target" : "over target"}`}</li>
            <li>Quality Check target: {WEBSITE_STUDIO_PERFORMANCE_BUDGETS.qualityCheckMs} ms</li>
            <li>Initial JavaScript target: {Math.round(WEBSITE_STUDIO_PERFORMANCE_BUDGETS.initialJavaScriptGzipBytes / 1024)} KiB gzip</li>
            <li>Website Studio chunk target: {Math.round(WEBSITE_STUDIO_PERFORMANCE_BUDGETS.studioChunkGzipBytes / 1024)} KiB gzip</li>
          </ul>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" style={buttonStyle} onClick={copyLocalDiagnostics}>Copy privacy-safe diagnostics</button>
            <button type="button" style={buttonStyle} onClick={clearLocalDiagnostics}>Clear local diagnostics</button>
          </div>
          <p role="status" aria-live="polite" style={{ margin: "8px 0 0", fontSize: 12 }}>{diagnosticsNotice}</p>
        </div>
      </details>
      <div className="ws-studio-toolbar" role="group" aria-label="Website Studio editing toolbar" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 18 }}>
        <button style={buttonStyle} onClick={onBack}>← Back</button>
        <h2 style={{ margin: 0, flex: 1 }}>Website Studio</h2>
        <button style={buttonStyle} onClick={undoWebsiteChange} disabled={!undoStack.length} title="Undo last website change">↶ Undo</button>
        <button style={buttonStyle} onClick={redoWebsiteChange} disabled={!redoStack.length} title="Redo undone website change">↷ Redo</button>
        <button style={buttonStyle} onClick={saveProject}>Save Local</button>
        <button style={buttonStyle} onClick={loadProject}>Load Local</button>
        <button style={buttonStyle} onClick={() => { refreshSavedProjects(); setShowProjects(true); }}>My Projects</button>
        <button style={buttonStyle} onClick={() => setShowMediaLibrary(value => !value)} aria-expanded={showMediaLibrary}>Media Library ({mediaAssets.length})</button>
        <button style={buttonStyle} onClick={saveCloudProject} disabled={cloudLoading}>{cloudLoading ? "Cloud..." : "Save to Cloud"}</button>
        <button style={buttonStyle} onClick={() => setShowCloudProjects(true)}>My Cloud Projects ({cloudProjects.length})</button>
        <button style={buttonStyle} onClick={loadCloudProject} disabled={cloudLoading}>Load from Cloud</button>
        <button style={buttonStyle} onClick={loadCloudHistory} disabled={cloudLoading}>Cloud Versions</button>
        <button style={buttonStyle} onClick={() => { const next = !showHistory; setShowHistory(next); if (next) loadVersionHistory(); }}>Local History</button>
        <button style={buttonStyle} onClick={downloadProjectJSON} title="Exports a private backup that includes the Owner Key">Export Private JSON</button>
        <button ref={importProjectButtonRef} type="button" style={buttonStyle} onClick={() => importRef.current?.click()}>Import JSON</button>
        <button ref={importHtmlButtonRef} type="button" style={buttonStyle} onClick={() => existingHtmlImportRef.current?.click()}>Import Existing HTML</button>
        <button ref={importZipButtonRef} type="button" style={buttonStyle} onClick={() => existingZipImportRef.current?.click()}>Import Website ZIP</button>
        <button ref={importFolderButtonRef} type="button" style={buttonStyle} onClick={() => existingFolderImportRef.current?.click()}>Import Website Folder</button>
        <button style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff" }} onClick={exportWebsite}>Export Website ZIP</button>
        <button style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={publishWebsite} disabled={cloudLoading}>{cloudLoading ? "Publishing..." : "Publish / Update Website"}</button>
        {website.hostingProvider === "shared" && <button style={buttonStyle} onClick={loadSharedReleases} disabled={sharedReleaseLoading || cloudLoading}>{sharedReleaseLoading ? "Loading releases..." : "Shared Release History"}</button>}
        <button style={buttonStyle} onClick={runWebsiteAudit}>Pre-publish Quality Check</button>
        <button type="button" style={buttonStyle} onClick={requestAIQualityReview} disabled={loading || !website.pages?.length}>{loading ? "Reviewing..." : "AI Quality & Accessibility Review"}</button>
        <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={event => { importProject(event); importProjectButtonRef.current?.focus({ preventScroll: true }); }} onCancel={() => { recordWebsiteImportCancelled(); importProjectButtonRef.current?.focus({ preventScroll: true }); }} />
        <input ref={existingHtmlImportRef} type="file" accept=".html,.htm,text/html" hidden onChange={event => { importExistingHTML(event); importHtmlButtonRef.current?.focus({ preventScroll: true }); }} onCancel={() => { recordWebsiteImportCancelled(); importHtmlButtonRef.current?.focus({ preventScroll: true }); }} />
        <input ref={existingZipImportRef} type="file" accept=".zip,application/zip" hidden onChange={event => { importExistingWebsiteZip(event); importZipButtonRef.current?.focus({ preventScroll: true }); }} onCancel={() => { recordWebsiteImportCancelled(); importZipButtonRef.current?.focus({ preventScroll: true }); }} />
        <input ref={existingFolderImportRef} type="file" accept=".html,.htm,.css,.png,.jpg,.jpeg,.gif,.webp,.woff,.woff2,.ttf,.otf" webkitdirectory="" directory="" multiple hidden onChange={event => { importExistingWebsiteFolder(event); importFolderButtonRef.current?.focus({ preventScroll: true }); }} onCancel={() => { recordWebsiteImportCancelled(); importFolderButtonRef.current?.focus({ preventScroll: true }); }} />
        <input ref={mediaAssetRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => { uploadMediaLibraryAsset(event); uploadMediaButtonRef.current?.focus({ preventScroll: true }); }} onCancel={() => uploadMediaButtonRef.current?.focus({ preventScroll: true })} />
      </div>

      {showMediaLibrary && <section className="studio-panel" aria-labelledby="ws-media-library-heading" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div><h3 id="ws-media-library-heading" style={{ margin: 0 }}>Project Media Library</h3><p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.8 }}>Organize project images, icons, fonts and linked media. Upload optimized standalone images here, then reuse them in any section. Folder, accessibility and rights metadata are saved with the project.</p><p aria-live="polite" style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.8 }}>Standalone assets: {website.mediaLibraryAssets?.length || 0}/50 · Embedded image payload: {(getEmbeddedImagePayloadSize(website) / 1024).toFixed(1)} KB / 900 KB</p></div>
          <button type="button" style={buttonStyle} onClick={() => setShowMediaLibrary(false)}>Close</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 8, marginTop: 12 }}>
          <input aria-label="Search media library" style={inputStyle} value={mediaSearch} onChange={event => setMediaSearch(event.target.value)} placeholder="Search name, alt text or folder" />
          <select aria-label="Filter media type" style={inputStyle} value={mediaTypeFilter} onChange={event => setMediaTypeFilter(event.target.value)}><option value="all">All media types</option><option value="image">Images</option><option value="icon">Icons</option><option value="font">Fonts</option><option value="video">Videos</option><option value="audio">Audio</option></select>
          <select aria-label="Filter media folder" style={inputStyle} value={mediaFolderFilter} onChange={event => setMediaFolderFilter(event.target.value)}><option value="all">All folders</option>{mediaFolders.map(folder => <option key={folder} value={folder}>{folder}</option>)}</select>
          <button ref={uploadMediaButtonRef} type="button" style={buttonStyle} onClick={() => mediaAssetRef.current?.click()}>Upload to Media Library</button>
          <select aria-label="Media URL type" style={inputStyle} value={mediaUrlType} onChange={event => setMediaUrlType(event.target.value)}><option value="image">Image URL</option><option value="video">Video URL</option><option value="audio">Audio URL</option></select>
          <input aria-label="Secure media URL" style={inputStyle} value={mediaUrlDraft} onChange={event => setMediaUrlDraft(event.target.value)} placeholder="https://example.com/media-file" />
          <button type="button" style={buttonStyle} onClick={addMediaUrlToLibrary}>Add HTTPS URL</button>
          <button type="button" style={buttonStyle} onClick={() => imageRef.current?.click()} disabled={!activeSection}>Upload image to selected section</button>
          <button type="button" style={buttonStyle} onClick={() => iconRef.current?.click()} disabled={!activeSection}>Upload icon to selected section</button>
          <button type="button" style={buttonStyle} onClick={() => customFontRef.current?.click()}>Upload custom font</button>
        </div>
        {website.importedMediaRightsManifest && <div role="note" style={{ marginTop: 12, padding: 12, border: "1px solid #64748b", borderRadius: 10 }}>
          <strong>Retained imported media-rights record</strong>
          <p style={{ margin: "4px 0 8px", fontSize: 12, opacity: 0.85 }}>This original record is saved with the project and private backup. It is not automatically matched to imported files or applied as verified rights metadata. Review the Asset IDs and attribution before publishing.</p>
          <textarea aria-label="Retained imported media-rights manifest" readOnly rows={6} value={website.importedMediaRightsManifest} style={{ ...inputStyle, fontFamily: "monospace", fontSize: 12 }} />
        </div>}
        {selectedMediaAsset && <div style={{ marginTop: 12, padding: 12, border: "1px solid #64748b", borderRadius: 10 }}>
          {(selectedMediaAsset.rightsStatus === "unknown" || selectedMediaAsset.rightsStatus === "permission-pending" || selectedMediaAsset.rightsStatus === "client-provided") && <p role="note" style={{ width: "100%", margin: "0 0 8px", color: "#fbbf24", fontSize: 12 }}>Usage rights need review before publishing. Confirm ownership or permission and record any required attribution.</p>}
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {selectedMediaAsset.type === "font" ? <strong style={{ fontSize: 28 }}>Aa</strong> : selectedMediaAsset.type === "video" ? <strong aria-label="Video asset">▶ VIDEO</strong> : selectedMediaAsset.type === "audio" ? <strong aria-label="Audio asset">♫ AUDIO</strong> : <img src={selectedMediaAsset.source} alt={selectedMediaAsset.alt || selectedMediaAsset.name} style={{ width: 76, height: 58, objectFit: "cover", borderRadius: 7 }} />}
            <div style={{ minWidth: 0, flex: 1 }}><strong>{selectedMediaAsset.name}</strong><p style={{ margin: "3px 0", fontSize: 12 }}>{selectedMediaAsset.type.toUpperCase()} · {selectedMediaAsset.folder} · {selectedMediaAsset.usageCount} use(s){selectedMediaAsset.sizeBytes ? ` · ${(selectedMediaAsset.sizeBytes / 1024).toFixed(1)} KB` : " · external URL"}</p><small>{selectedMediaAsset.usageLabels?.join(" · ")}</small></div>
          </div>
          {selectedMediaAsset.type === "video" && <video aria-label={"Preview video: " + selectedMediaAsset.name} controls preload="none" playsInline referrerPolicy="no-referrer" src={selectedMediaAsset.source} style={{ display: "block", width: "100%", maxWidth: 520, maxHeight: 240, borderRadius: 8, background: "#020617", marginTop: 10 }} />}
          {selectedMediaAsset.type === "audio" && <audio aria-label={"Preview audio: " + selectedMediaAsset.name} controls preload="none" referrerPolicy="no-referrer" src={selectedMediaAsset.source} style={{ display: "block", width: "100%", maxWidth: 520, marginTop: 10 }} />}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            {selectedMediaAsset.type === "image" && <><button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("image")} disabled={!activeSection}>Use as section image</button><button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("hero")} disabled={!activeSection}>Use as hero background</button><button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("icon")} disabled={!activeSection}>Use as section icon</button></>}
            {selectedMediaAsset.type === "icon" && <button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("icon")} disabled={!activeSection}>Use as section icon</button>}
            {(selectedMediaAsset.type === "video" || selectedMediaAsset.type === "audio") && <button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset(selectedMediaAsset.type)} disabled={!activeSection}>Use in selected section</button>}
            {selectedMediaAsset.type === "font" && <><button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("body")}>Use for body text</button><button type="button" style={buttonStyle} onClick={() => useSelectedMediaAsset("heading")}>Use for headings</button></>}
            <input aria-label="Media display name" style={{ ...inputStyle, flex: "1 1 180px", margin: 0 }} maxLength={120} value={mediaNameDraft} onChange={event => setMediaNameDraft(event.target.value)} placeholder="Media name" />
            <input aria-label="Media alt text" style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} maxLength={180} value={mediaAltDraft} onChange={event => setMediaAltDraft(event.target.value)} placeholder="Accessibility alt text" />
            <select aria-label="Media rights status" style={{ ...inputStyle, flex: "1 1 190px", margin: 0 }} value={mediaRightsDraft} onChange={event => setMediaRightsDraft(event.target.value)}>
              <option value="unknown">Rights not recorded</option><option value="original">Original / created by me</option><option value="owned">Owned / purchased rights</option><option value="public-domain">Public domain</option><option value="cc0">CC0</option><option value="cc-by">CC BY — attribution</option><option value="cc-by-sa">CC BY-SA — share alike</option><option value="cc-by-nc">CC BY-NC — non-commercial</option><option value="cc-by-nd">CC BY-ND — no derivatives</option><option value="cc-by-nc-sa">CC BY-NC-SA — non-commercial / share alike</option><option value="cc-by-nc-nd">CC BY-NC-ND — non-commercial / no derivatives</option><option value="licensed">Licensed — check terms</option><option value="client-provided">Client-provided — confirm permission</option><option value="permission-pending">Permission pending</option>
            </select>
            <input aria-label="Media attribution" style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} maxLength={240} value={mediaAttributionDraft} onChange={event => setMediaAttributionDraft(event.target.value)} placeholder="Creator / required attribution" />
            <input aria-label="Media license URL" style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} maxLength={2048} value={mediaLicenseUrlDraft} onChange={event => setMediaLicenseUrlDraft(event.target.value)} placeholder="https://... license terms" />
            <input aria-label="Original media source URL" style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} maxLength={2048} value={mediaSourceUrlDraft} onChange={event => setMediaSourceUrlDraft(event.target.value)} placeholder="https://... original source" />
            <small style={{ flex: "1 1 100%", opacity: .8 }}>Record only rights you have verified. This is project documentation, not a legal license check; externally linked media may still have separate usage terms.</small>
            <button type="button" style={buttonStyle} onClick={saveSelectedMediaMetadata}>Save details</button>
            <input aria-label="Selected media folder name" style={{ ...inputStyle, flex: "1 1 180px", margin: 0 }} maxLength={32} value={mediaFolderDraft} onChange={event => setMediaFolderDraft(event.target.value)} placeholder="Folder name" />
            <button type="button" style={buttonStyle} onClick={moveSelectedMediaToFolder}>Move to folder</button>
            <button type="button" style={{ ...buttonStyle, color: "#fecaca", borderColor: "#b91c1c" }} onClick={deleteSelectedMediaAsset}>Delete from project</button>
          </div>
        </div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 8, marginTop: 12 }}>
          {filteredMediaAssets.map(asset => <button key={asset.id} type="button" onClick={() => { setSelectedMediaId(asset.id); setMediaFolderDraft(asset.folder === "Unsorted" ? "" : asset.folder); setMediaNameDraft(asset.name); setMediaAltDraft(asset.alt || ""); setMediaRightsDraft(asset.rightsStatus || "unknown"); setMediaAttributionDraft(asset.attribution || ""); setMediaLicenseUrlDraft(asset.licenseUrl || ""); setMediaSourceUrlDraft(asset.sourceUrl || ""); }} aria-pressed={selectedMediaId === asset.id} style={{ textAlign: "left", padding: 10, borderRadius: 9, border: selectedMediaId === asset.id ? "2px solid #a78bfa" : "1px solid #64748b", background: selectedMediaId === asset.id ? "rgba(109,40,217,.25)" : "rgba(15,23,42,.65)", color: "#f8fafc", minWidth: 0 }}>
            <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
              {asset.type === "font" ? <strong style={{ width: 54, textAlign: "center", fontSize: 23 }}>Aa</strong> : asset.type === "video" ? <strong style={{ width: 54, textAlign: "center" }}>▶</strong> : asset.type === "audio" ? <strong style={{ width: 54, textAlign: "center" }}>♫</strong> : <img src={asset.source} alt="" aria-hidden="true" style={{ width: 54, height: 44, objectFit: "cover", borderRadius: 6 }} />}
              <span style={{ minWidth: 0 }}><strong style={{ display: "block", overflowWrap: "anywhere" }}>{asset.name}</strong><small>{asset.type} · {asset.folder}</small></span>
            </div>
          </button>)}
        </div>
        {!filteredMediaAssets.length && <p role="status" style={{ marginTop: 12, fontSize: 13 }}>{mediaAssets.length ? "No media matches these filters." : "No media assets are currently used in this project. Add an image, icon or font through the section and Theme controls, or add video/audio URLs in section settings to list them here."}</p>}
      </section>}

      {cloudLoading && <p role="status" aria-live="polite" aria-atomic="true" style={{ fontSize: 12, margin: "0 0 10px", color: "#475569" }}>Website Studio operation in progress. Please wait…</p>}
      {message && <div role={messageSeverity === "error" ? "alert" : "status"} aria-live={messageSeverity === "error" || messageSeverity === "warning" ? "assertive" : "polite"} aria-atomic="true" data-feedback-severity={messageSeverity} style={{ padding: 10, background: messageSeverity === "error" ? "#fee2e2" : messageSeverity === "warning" ? "#fef3c7" : messageSeverity === "success" ? "#dcfce7" : "#eef2ff", color: "#1f2937", borderRadius: 8, marginBottom: 12 }}>{message}{(messageSeverity === "error" || messageSeverity === "warning") && <p role="note" style={{ margin: "8px 0 0", fontSize: 12 }}>{getWebsiteStudioRecoveryGuidance(message)}</p>}</div>}
      {showSharedReleases && <div className="studio-panel" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0 }}>Shared Website Releases</h3>{sharedReleaseLoading && <span role="status" aria-live="polite">Loading shared release history…</span>}
          <button style={buttonStyle} onClick={() => setShowSharedReleases(false)}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>Restore a previous published version. The current version is kept in history.</p>
        {sharedReleases.length ? sharedReleases.map(release => (
          <div key={release.releaseId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: 10, marginTop: 8, border: "1px solid #64748b", borderRadius: 8 }}>
            <div style={{ minWidth: 0 }}>
              <strong>{release.status === "published" ? "Active release" : "Previous release"}</strong>
              <p style={{ margin: "4px 0 0", fontSize: 12, overflowWrap: "anywhere" }}>
                Created {new Date(release.createdAt).toLocaleString()}
                {release.archivedAt ? ` · Archived ${new Date(release.archivedAt).toLocaleString()}` : ""}
                {" · "}{release.releaseId}
              </p>
            </div>
            <button style={buttonStyle} onClick={() => restoreSharedRelease(release.releaseId)}
              disabled={cloudLoading || release.releaseId === currentSharedReleaseId}>
              {release.releaseId === currentSharedReleaseId ? "Currently Live" : "Restore"}
            </button>
          </div>
        )) : <p style={{ fontSize: 13 }}>No completed shared-hosting releases were found.</p>}
      </div>}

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
      {showAIQualityReview && <section className="studio-panel" aria-label="AI quality and accessibility suggestions" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>AI Quality &amp; Accessibility Review</h3>
          <button type="button" style={buttonStyle} onClick={() => { setShowAIQualityReview(false); setPendingQualityFix(null); }}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>AI suggestions are limited to safe text fields. URLs, code, styles, forms, IDs and account settings cannot be changed by this repair flow. Review every suggestion before applying it.</p>
        {aiQualityFindings.length ? aiQualityFindings.map(item => <article key={item.id} style={{ marginTop: 9, padding: 10, border: "1px solid #64748b", borderRadius: 8 }}>
          <strong>{String(item.severity || "low").toUpperCase()} · {item.scope === "page" ? "Page" : "Section"} · {item.field}</strong>
          <p style={{ margin: "5px 0" }}>{item.reason}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
            <div><strong>Current</strong><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12, margin: "4px 0" }}>{item.currentValue || "(empty)"}</pre></div>
            <div><strong>Suggestion</strong><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12, margin: "4px 0" }}>{item.suggestedValue}</pre></div>
          </div>
          <button type="button" style={buttonStyle} onClick={() => setPendingQualityFix(item)}>Review &amp; choose this fix</button>
        </article>) : <p role="status" aria-live="polite" style={{ marginTop: 10 }}>No safe AI text suggestions are currently available.</p>}
        {pendingQualityFix && <div role="group" aria-label="Confirm selected AI quality repair" style={{ marginTop: 12, padding: 12, border: "2px solid #0f766e", borderRadius: 9 }}>
          <strong>Confirm this repair?</strong>
          <p style={{ fontSize: 13 }}>Only <strong>{pendingQualityFix.field}</strong> will change. Your other page, section, design and account settings remain untouched.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={applyPendingQualityFix}>Confirm &amp; Apply Fix</button>
            <button type="button" style={buttonStyle} onClick={discardPendingQualityFix}>Cancel / Discard</button>
          </div>
        </div>}
      </section>}
      {publishedUrl && <div className="studio-panel" style={{ marginBottom: 14 }}>
        <p style={{ margin: "0 0 12px", overflowWrap: "anywhere" }}>Published website: <a href={publishedUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#7dd3fc" }}>{publishedUrl}</a></p>
        {website.hostingProvider === "shared" ? (
          <>
            {!sharedDomainCapability?.ready && <p style={{ fontSize: 13, color: "#fbbf24" }}>
              Shared custom domains are not available in this environment yet. {sharedDomainCapability?.message || "Checking configuration..."}
            </p>}
            {sharedDomainCapability?.ready && !sharedDomainCapability?.creationEnabled && <p style={{ fontSize: 13, color: "#fbbf24" }}>
              New shared custom-domain connections are disabled. Existing domains can still be checked or removed.
            </p>}
            <label>Custom Domain</label>
            <input aria-label="Custom domain for shared hosting" style={inputStyle} value={sharedDomainInput} disabled={!sharedDomainCapability?.ready || !sharedDomainCapability?.creationEnabled}
              onChange={e => setSharedDomainInput(e.target.value)}
              placeholder="www.example.com or shop.example.com" />
            <button style={buttonStyle} onClick={() => manageSharedDomain("add")}
              disabled={cloudLoading || !sharedDomainCapability?.ready || !sharedDomainCapability?.creationEnabled || !sharedDomainInput.trim()}>
              {cloudLoading ? "Connecting..." : "Connect Shared Custom Domain"}
            </button>
            {sharedDomainResult && <div style={{ marginTop: 10, fontSize: 13 }}>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>
                <button style={buttonStyle} onClick={() => manageSharedDomain("status")} disabled={cloudLoading || !sharedDomainCapability?.ready}>Refresh Domain Status</button>
                <button style={buttonStyle} onClick={() => manageSharedDomain("retry")} disabled={cloudLoading || !sharedDomainCapability?.ready}>Retry Verification</button>
                <button style={buttonStyle} onClick={() => manageSharedDomain("primary")} disabled={cloudLoading || !sharedDomainCapability?.ready || !sharedDomainCapability?.creationEnabled || sharedDomainResult.status !== "verified" || sharedDomainResult.tlsStatus !== "active"}>Make Primary Domain</button>
                <button style={buttonStyle} onClick={() => manageSharedDomain("remove")} disabled={cloudLoading || !sharedDomainCapability?.ready}>Remove Domain</button>
              </div>
              <p>Domain: <strong>{sharedDomainResult.domain}</strong> · Hostname: <strong>{sharedDomainResult.providerStatus || sharedDomainResult.status}</strong> · TLS: <strong>{sharedDomainResult.sslStatus || sharedDomainResult.tlsStatus}</strong></p>
              {sharedDomainResult.isPrimary && <p><strong>Primary custom domain</strong></p>}
              <p>DNS CNAME: <strong>{sharedDomainResult.domain}</strong> → <strong>{sharedDomainResult.cnameTarget}</strong></p>
              {sharedDomainResult.ownershipVerification?.name && <p>Ownership TXT name: <strong>{sharedDomainResult.ownershipVerification.name}</strong><br />Ownership TXT value: <strong>{sharedDomainResult.ownershipVerification.value}</strong></p>}
              {(sharedDomainResult.sslValidationRecords || []).map((record, index) => (
                <div key={index} style={{ padding: 8, border: "1px solid #64748b", borderRadius: 7, marginTop: 7 }}>
                  {record.txt_name && <p>Certificate TXT name: <strong>{record.txt_name}</strong></p>}
                  {record.txt_value && <p>Certificate TXT value: <strong>{record.txt_value}</strong></p>}
                  {record.cname && <p>Certificate CNAME: <strong>{record.cname}</strong> → <strong>{record.cname_target}</strong></p>}
                </div>
              ))}
              {(sharedDomainResult.verificationErrors || []).map((error, index) => <p key={index} style={{ color: "#fca5a5" }}>{error}</p>)}
              {(sharedDomainResult.sslErrors || []).map((error, index) => <p key={index} style={{ color: "#fca5a5" }}>{error.message || String(error)}</p>)}
              <p>Wait until Cloudflare reports hostname <strong>active</strong> and TLS <strong>active</strong>. Then point the CNAME to the target above, allow DNS to propagate, and only then make this the primary domain. Apex/root domains may require Cloudflare DNS flattening or a supported ALIAS record.</p>
            </div>}
          </>
        ) : <>
        <label>Custom Domain</label>
        <input aria-label="Custom domain" style={inputStyle} value={customDomainInput} onChange={e => setCustomDomainInput(e.target.value)}
          placeholder="www.example.com or example.com" />
        <button style={buttonStyle} onClick={addCustomDomain} disabled={cloudLoading || !customDomainInput.trim()}>
          {cloudLoading ? "Connecting..." : "Connect Custom Domain"}
        </button>
        {customDomainResult && <div style={{ marginTop: 10, fontSize: 13 }}>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>
            <button style={buttonStyle} onClick={() => refreshCustomDomain("status")} disabled={cloudLoading}>Check DNS Status</button>
            <button style={buttonStyle} onClick={() => refreshCustomDomain("retry")} disabled={cloudLoading}>Retry Verification</button>
            <button style={buttonStyle} onClick={() => refreshCustomDomain("remove")} disabled={cloudLoading}>Remove Domain</button>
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
        </>}
      </div>}

      {showProjects && <div className="studio-panel" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0 }}>My Saved Projects</h3>
          <button style={buttonStyle} onClick={() => setShowProjects(false)}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>These are saved on this device. Owner Keys are kept only in this browser session, never in local storage; download a Private JSON Backup before closing. Each project can also be saved to Cloud after its original Owner Key is verified.</p>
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

      {ownerKeyPromptProjectId && <div ref={ownerKeyDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="owner-key-reentry-title" className="studio-panel" style={{ marginBottom: 18, border: "2px solid #38bdf8" }}>
        <h3 id="owner-key-reentry-title">Verify Website Owner Key</h3>
        <p id="owner-key-reentry-instructions" style={{ fontSize: 13 }}>इस Website का original private Owner Key डालें। यह केवल server पर verify होगा और सफल होने पर सिर्फ इस browser session की memory में रहेगा। इसे local storage या backup में इस step से save नहीं किया जाएगा।</p>
        <form onSubmit={submitOwnerKeyReentry}>
          <label htmlFor="owner-key-reentry-input" style={{ display: "block", fontSize: 13, marginBottom: 6 }}>Original Owner Key</label>
          <input
            id="owner-key-reentry-input"
            aria-describedby="owner-key-reentry-instructions"
            ref={ownerKeyInputRef}
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={ownerKeyPromptDraft}
            onChange={event => setOwnerKeyPromptDraft(event.target.value)}
            style={{ width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 8, border: "1px solid #64748b", background: "#0f172a", color: "#fff" }}
          />
          <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>Website ID: {ownerKeyPromptProjectId}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="submit" style={buttonStyle} disabled={ownerKeyPromptBusy || !ownerKeyPromptDraft}> {ownerKeyPromptBusy ? "Verifying…" : "Verify Owner Key"} </button>
            <button type="button" style={buttonStyle} onClick={cancelOwnerKeyReentry} disabled={ownerKeyPromptBusy}>Cancel</button>
          </div>
        </form>
      </div>}

      {showCloudProjects && <div className="studio-panel" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0 }}>My Cloud Projects on This Device</h3>
          <button style={buttonStyle} onClick={() => setShowCloudProjects(false)}>Close</button>
        </div>
        <p style={{ fontSize: 13 }}>This private device-only list remembers cloud project IDs and display details only. Owner Keys are never stored in this directory; verify the original key again after a new browser session. This is not an account-wide list and does not sync to other devices. Keep your private JSON backups safe.</p>
        {cloudProjects.length ? cloudProjects.map(entry => (
          <div key={entry.projectId} style={{ padding: 10, marginTop: 8, border: "1px solid #64748b", borderRadius: 9 }}>
            <strong>{entry.projectName}</strong>
            <p style={{ margin: "4px 0 8px", fontSize: 13 }}>{entry.websiteName} · {entry.publishedUrl ? "Published" : "Not published"} · Updated locally {new Date(entry.updatedAt).toLocaleString()}</p>
            <p style={{ margin: "4px 0 8px", fontSize: 12, overflowWrap: "anywhere" }}>Website ID: {entry.projectId}</p>
            <p role="status" style={{ margin: "4px 0 8px", fontSize: 12, color: hasOwnerCredential(entry.projectId) ? "#86efac" : "#cbd5e1" }}>
              {hasOwnerCredential(entry.projectId) ? "Owner Key verified for this browser session." : "Owner Key not verified in this browser session."}
            </p>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <button style={buttonStyle} onClick={() => beginOwnerKeyReentry(entry.projectId)} disabled={cloudLoading || ownerKeyPromptBusy || hasOwnerCredential(entry.projectId)}>
                {hasOwnerCredential(entry.projectId) ? "Verified This Session" : "Verify Owner Key"}
              </button>
              <button style={buttonStyle} onClick={() => openCloudProjectEntry(entry)} disabled={cloudLoading}>Open Cloud Project</button>
              <button style={buttonStyle} onClick={() => forgetCloudProject(entry.projectId)} disabled={cloudLoading}>Forget on This Device</button>
            </div>
          </div>
        )) : <p style={{ fontSize: 13 }}>No cloud projects are remembered on this device yet. Open a project and choose Save to Cloud.</p>}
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
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div><h3 style={{ marginTop: 0 }}>Blog CMS — Articles & Categories</h3>
            <p style={{ fontSize: 13, margin: 0 }}>Create, edit, categorize, draft and publish real articles stored in the website's private cloud database.</p></div>
          <button style={buttonStyle} onClick={loadBlogCMS} disabled={blogLoading}>{blogLoading ? "Loading..." : "Refresh CMS"}</button>
        </div>
        <div style={{ marginTop: 14, padding: 12, border: "1px solid #64748b", borderRadius: 10 }}>
          <strong>Store Settings</strong>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, marginTop: 8 }}>
            <div><label htmlFor="ws-store-name">Store name</label><input id="ws-store-name" style={inputStyle} value={storeSettings.store_name || ""} onChange={event => setStoreSettings(old => ({ ...old, store_name: event.target.value }))} placeholder="Your store name" /></div>
            <div><label htmlFor="ws-store-currency">Store currency</label><select id="ws-store-currency" style={inputStyle} value={storeSettings.currency || "INR"} onChange={event => { setStoreSettings(old => ({ ...old, currency: event.target.value })); setStoreDraft(old => ({ ...old, currency: event.target.value })); }}><option value="INR">INR — Indian Rupee</option><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option></select></div>
            <div><label htmlFor="ws-store-shipping-fee">Shipping fee ({storeSettings.currency})</label><input id="ws-store-shipping-fee" style={inputStyle} inputMode="decimal" value={storeSettings.shipping_fee_major ?? (Number(storeSettings.shipping_fee_minor || 0) / 100).toFixed(2)} onChange={event => setStoreSettings(old => ({ ...old, shipping_fee_major: event.target.value }))} placeholder="0.00" /></div>
            <div><label htmlFor="ws-store-tax-label">Tax label</label><input id="ws-store-tax-label" style={inputStyle} maxLength={40} value={storeSettings.tax_label || "Tax"} onChange={event => setStoreSettings(old => ({ ...old, tax_label: event.target.value }))} placeholder="GST / VAT / Sales tax" /></div>
            <div><label htmlFor="ws-store-tax-rate">Tax rate (%)</label><input id="ws-store-tax-rate" style={inputStyle} type="number" min="0" max="100" step="0.01" inputMode="decimal" value={storeSettings.tax_rate_percent ?? (Number(storeSettings.tax_rate_bps || 0) / 100).toFixed(2)} onChange={event => setStoreSettings(old => ({ ...old, tax_rate_percent: event.target.value }))} placeholder="0.00" /></div>
            <div><label htmlFor="ws-store-low-stock-threshold">Low-stock alert threshold (units)</label><input id="ws-store-low-stock-threshold" style={inputStyle} type="number" min="0" max="100000" step="1" inputMode="numeric" value={storeSettings.low_stock_threshold ?? 5} onChange={event => setStoreSettings(old => ({ ...old, low_stock_threshold: event.target.value }))} /></div>
            <div><label htmlFor="ws-store-terms-url">Terms &amp; Conditions URL</label><input id="ws-store-terms-url" style={inputStyle} maxLength={2048} value={storeSettings.terms_url || ""} onChange={event => setStoreSettings(old => ({ ...old, terms_url: event.target.value }))} placeholder="https://... or /terms" /></div>
            <div><label htmlFor="ws-store-privacy-url">Privacy Policy URL</label><input id="ws-store-privacy-url" style={inputStyle} maxLength={2048} value={storeSettings.privacy_policy_url || ""} onChange={event => setStoreSettings(old => ({ ...old, privacy_policy_url: event.target.value }))} placeholder="https://... or /privacy" /></div>
            <div><label htmlFor="ws-store-shipping-policy-url">Shipping Policy URL</label><input id="ws-store-shipping-policy-url" style={inputStyle} maxLength={2048} value={storeSettings.shipping_policy_url || ""} onChange={event => setStoreSettings(old => ({ ...old, shipping_policy_url: event.target.value }))} placeholder="https://... or /shipping" /></div>
            <div><label htmlFor="ws-store-returns-policy-url">Returns &amp; Refunds Policy URL</label><input id="ws-store-returns-policy-url" style={inputStyle} maxLength={2048} value={storeSettings.returns_policy_url || ""} onChange={event => setStoreSettings(old => ({ ...old, returns_policy_url: event.target.value }))} placeholder="https://... or /returns" /></div>
            <div><label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={!!storeSettings.tax_shipping_enabled} onChange={event => setStoreSettings(old => ({ ...old, tax_shipping_enabled: event.target.checked ? 1 : 0 }))} /> Apply tax to shipping</label><label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={!!storeSettings.cod_enabled} onChange={event => setStoreSettings(old => ({ ...old, cod_enabled: event.target.checked ? 1 : 0 }))} /> Enable Cash on Delivery</label><button style={{ ...buttonStyle, marginTop: 8 }} onClick={saveStoreSettings} disabled={storeLoading}>Save Store Settings</button></div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10, marginTop: 12 }}>
          <div>
            <label htmlFor="ws-blog-category-name">{blogCategoryDraft.id ? "Edit Blog category" : "New Blog category"}</label>
            <input id="ws-blog-category-name" style={inputStyle} value={blogCategoryDraft.id ? blogCategoryDraft.name : blogCategoryName} onChange={event => blogCategoryDraft.id ? setBlogCategoryDraft(old => ({ ...old, name: event.target.value })) : setBlogCategoryName(event.target.value)} placeholder="e.g. Tutorials" />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              <button style={buttonStyle} onClick={blogCategoryDraft.id ? saveBlogCategory : createBlogCategory} disabled={blogLoading || !(blogCategoryDraft.id ? blogCategoryDraft.name : blogCategoryName).trim()}>{blogCategoryDraft.id ? "Update Category" : "Add Category"}</button>
              {blogCategoryDraft.id && <button style={buttonStyle} onClick={() => setBlogCategoryDraft({ id: "", name: "" })}>Cancel</button>}
            </div>
            {blogCategories.map(category => <div key={category.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: 7, padding: 7, border: "1px solid #64748b", borderRadius: 7 }}>
              <span style={{ fontSize: 13 }}>{category.name}</span>
              <span style={{ display: "flex", gap: 5 }}>
                <button style={buttonStyle} onClick={() => setBlogCategoryDraft({ id: category.id, name: category.name })} disabled={blogLoading}>Edit</button>
                <button style={buttonStyle} onClick={() => deleteBlogCategory(category.id)} disabled={blogLoading}>Delete</button>
              </span>
            </div>)}
          </div>
          <div>
            <label htmlFor="ws-blog-title">Article title</label>
            <input id="ws-blog-title" style={inputStyle} value={blogDraft.title} onChange={event => setBlogDraft(old => ({ ...old, title: event.target.value }))} placeholder="Article headline" />
            <label htmlFor="ws-blog-slug">URL slug</label>
            <input id="ws-blog-slug" style={inputStyle} value={blogDraft.slug} onChange={event => setBlogDraft(old => ({ ...old, slug: event.target.value }))} placeholder="article-url-slug" />
            <label htmlFor="ws-blog-author">Author</label>
            <input id="ws-blog-author" style={inputStyle} value={blogDraft.authorName} onChange={event => setBlogDraft(old => ({ ...old, authorName: event.target.value }))} placeholder="Author name" />
            <label htmlFor="ws-blog-category">Category</label>
            <select id="ws-blog-category" style={inputStyle} value={blogDraft.categoryId} onChange={event => setBlogDraft(old => ({ ...old, categoryId: event.target.value }))}>
              <option value="">Uncategorized</option>
              {blogCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <label htmlFor="ws-blog-status">Status</label>
            <select id="ws-blog-status" style={inputStyle} value={blogDraft.status} onChange={event => setBlogDraft(old => ({ ...old, status: event.target.value }))}>
              <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="ws-blog-excerpt">Short excerpt</label>
            <textarea id="ws-blog-excerpt" style={{ ...inputStyle, minHeight: 78 }} value={blogDraft.excerpt} onChange={event => setBlogDraft(old => ({ ...old, excerpt: event.target.value }))} placeholder="A short article summary" />
            <label htmlFor="ws-blog-cover-url">Article cover image (HTTPS URL)</label>
            <input id="ws-blog-cover-url" style={inputStyle} value={blogDraft.coverImageUrl} onChange={event => setBlogDraft(old => ({ ...old, coverImageUrl: event.target.value }))} placeholder="https://..." />
            {(() => { try { const url = new URL(blogDraft.coverImageUrl); if (url.protocol === "https:" && url.hostname && !url.username && !url.password) return <img src={url.href} alt="Article cover preview" loading="lazy" referrerPolicy="no-referrer" style={{ display: "block", width: "100%", maxHeight: 150, objectFit: "cover", borderRadius: 8, marginTop: 8 }} />; } catch {} return null; })()}

            <label htmlFor="ws-blog-tags">Tags (comma separated)</label>
            <input id="ws-blog-tags" style={inputStyle} value={blogDraft.tags} onChange={event => setBlogDraft(old => ({ ...old, tags: event.target.value }))} placeholder="AI, Design, Tutorials" />
          </div>
        </div>
        <label htmlFor="ws-blog-content">Article content (Markdown)</label>
        <p style={{ fontSize: 12, opacity: .8, margin: "4px 0 8px" }}>Rich content supports headings, lists, links and inline images: ![Alt text](https://example.com/image.jpg). Images must use HTTPS URLs; raw HTML is not rendered.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, padding: 10, border: "1px solid #64748b", borderRadius: 8, marginBottom: 8 }}>
          <div><label htmlFor="ws-blog-image-url">Image HTTPS URL</label><input id="ws-blog-image-url" style={inputStyle} type="url" value={blogImageUrl} onChange={event => setBlogImageUrl(event.target.value)} placeholder="https://example.com/image.jpg" /></div>
          <div><label htmlFor="ws-blog-image-alt">Image alt text</label><input id="ws-blog-image-alt" style={inputStyle} value={blogImageAlt} onChange={event => setBlogImageAlt(event.target.value)} maxLength={180} placeholder="Describe the image" /></div>
          <div style={{ display: "flex", gap: 6, alignItems: "end", flexWrap: "wrap" }}>
            <button type="button" style={buttonStyle} onClick={() => insertBlogImage(false)} disabled={!blogImageUrl.trim()}>Insert into Article</button>
            <button type="button" style={buttonStyle} onClick={() => insertBlogImage(true)} disabled={!blogImageUrl.trim()}>Use as Cover</button>
          </div>
        </div>
                <textarea id="ws-blog-content" ref={blogContentRef} aria-label="Article Markdown content" style={{ ...inputStyle, minHeight: 180, fontFamily: "monospace" }} value={blogDraft.contentMarkdown} onChange={event => setBlogDraft(old => ({ ...old, contentMarkdown: event.target.value }))} placeholder="# Your article\n\nWrite the complete article here..." />
        <section aria-label="Live article preview" style={{ marginTop: 12, padding: 16, border: "1px solid #64748b", borderRadius: 10, background: "rgba(100,116,139,.06)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}><strong>Live Article Preview</strong><small style={{ opacity: .7 }}>Updates as you type</small></div>
          {blogDraft.coverImageUrl.trim() && (() => { try { const url = new URL(blogDraft.coverImageUrl); if (url.protocol === "https:" && url.hostname && !url.username && !url.password) return <img src={url.href} alt={blogDraft.title.trim() ? blogDraft.title + " cover" : "Article cover"} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ display: "block", width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 8, marginBottom: 14 }} />; } catch {} return null; })()}
          {blogDraft.title.trim() && <h2 style={{ marginTop: 0 }}>{blogDraft.title}</h2>}
          {blogDraft.excerpt.trim() && <p style={{ opacity: .8 }}>{blogDraft.excerpt}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 12, opacity: .78, marginBottom: 12 }}>
            {blogDraft.authorName.trim() && <span>By {blogDraft.authorName.trim()}</span>}
            {blogDraft.categoryId && <span>{blogCategories.find(category => category.id === blogDraft.categoryId)?.name || "Selected category"}</span>}
            <span style={{ padding: "2px 7px", borderRadius: 999, border: "1px solid currentColor" }}>{blogDraft.status === "published" ? "Published" : blogDraft.status === "scheduled" ? "Scheduled" : "Draft preview"}</span>
            {blogDraft.slug.trim() && <span>/{blogDraft.slug.trim()}</span>}
          </div>
          {String(blogDraft.tags || "").split(",").map(tag => tag.trim()).filter(Boolean).length > 0 && <div aria-label="Article tags preview" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>{String(blogDraft.tags || "").split(",").map(tag => tag.trim()).filter(Boolean).map((tag, index) => <span key={tag + index} style={{ borderRadius: 999, padding: "3px 8px", background: "rgba(100,116,139,.16)", fontSize: 12 }}>#{tag}</span>)}</div>}
          <div style={{ lineHeight: 1.7, overflowWrap: "anywhere" }}>{renderBlogMarkdownPreview(blogDraft.contentMarkdown)}</div>
          {(blogDraft.seoTitle.trim() || blogDraft.seoDescription.trim()) && <div style={{ marginTop: 16, paddingTop: 10, borderTop: "1px solid #64748b", fontSize: 12, opacity: .75 }}><strong>Search preview</strong>{blogDraft.seoTitle.trim() && <div>{blogDraft.seoTitle}</div>}{blogDraft.seoDescription.trim() && <div>{blogDraft.seoDescription}</div>}</div>}
        </section>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10 }}>
          <div><label htmlFor="ws-blog-seo-title">SEO title</label><input id="ws-blog-seo-title" style={inputStyle} value={blogDraft.seoTitle} onChange={event => setBlogDraft(old => ({ ...old, seoTitle: event.target.value }))} /></div>
          <div><label htmlFor="ws-blog-seo-description">SEO description</label><input id="ws-blog-seo-description" style={inputStyle} value={blogDraft.seoDescription} onChange={event => setBlogDraft(old => ({ ...old, seoDescription: event.target.value }))} /></div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <button style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={saveBlogDraft} disabled={blogLoading || !blogDraft.title.trim()}>{blogDraft.id ? "Update Article" : "Save Article"}</button>
          <button style={buttonStyle} onClick={() => setBlogDraft({ id: "", title: "", slug: "", excerpt: "", contentMarkdown: "", authorName: "", coverImageUrl: "", tags: "", categoryId: "", status: "draft", seoTitle: "", seoDescription: "" })}>Clear Editor</button>
        </div>
        <div style={{ marginTop: 16 }}>
          <strong>Saved Articles ({blogPosts.length})</strong>{blogLoading && <span role="status" aria-live="polite" style={{ fontSize: 12 }}>Loading articles…</span>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, margin: "10px 0" }}>
            <input style={inputStyle} type="search" aria-label="Search saved articles" value={blogPostSearch} onChange={event => setBlogPostSearch(event.target.value)} placeholder="Search title, excerpt, author, tags or slug" />
            <select style={inputStyle} aria-label="Filter articles by status" value={blogPostStatus} onChange={event => setBlogPostStatus(event.target.value)}>
              <option value="all">All statuses</option><option value="draft">Drafts</option><option value="published">Published</option><option value="archived">Archived</option>
            </select>
          </div>
          <small>{filterBlogPosts(blogPosts, blogPostSearch, blogPostStatus).length} matching article(s)</small>
          {filterBlogPosts(blogPosts, blogPostSearch, blogPostStatus).length ? filterBlogPosts(blogPosts, blogPostSearch, blogPostStatus).map(post => <div key={post.id} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 10, borderBottom: "1px solid #475569" }}>
            <span><strong>{post.title}</strong><small style={{ display: "block" }}>{post.status} · /{post.slug} · {post.authorName || "No author"}</small></span>
            <span style={{ display: "flex", gap: 6 }}><button style={buttonStyle} onClick={() => editBlogPost(post)}>Edit</button><button style={{ ...buttonStyle, background: "#991b1b", color: "#fff" }} onClick={() => deleteBlogPost(post.id)} disabled={blogLoading}>Delete</button></span>
          </div>) : <p style={{ fontSize: 13 }}>{blogPosts.length ? "No articles match the current search and status filter." : "No CMS articles loaded yet. Save the website to Cloud first, then refresh the CMS."}</p>}
        </div>
        <p style={{ fontSize: 12, opacity: .8, marginBottom: 0 }}>Publishing here stores the article in the CMS API. Public article rendering and the complete website-side blog experience are a separate integration step; drafts are never returned by the public listing endpoint.</p>
      </div>

      <div className="studio-panel" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div><h3 style={{ marginTop: 0 }}>Online Store Manager — Products & Orders</h3><p style={{ fontSize: 13, margin: 0 }}>Tenant-isolated product catalog, categories, stock tracking and Cash-on-Delivery order management.</p></div>
          <button style={buttonStyle} onClick={loadStoreWorkspace} disabled={storeLoading}>{storeLoading ? "Loading..." : "Refresh Store"}</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10, marginTop: 12 }}>
          <div>
            <label htmlFor="ws-store-category-name">{storeCategoryDraft.id ? "Edit product category" : "New product category"}</label>
            <input id="ws-store-category-name" style={inputStyle} value={storeCategoryDraft.name} onChange={event => setStoreCategoryDraft(old => ({ ...old, name: event.target.value }))} placeholder="e.g. Gaming Accessories" />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              <button style={buttonStyle} onClick={saveStoreCategory} disabled={storeLoading || !storeCategoryDraft.name.trim()}>{storeCategoryDraft.id ? "Update Category" : "Add Category"}</button>
              {storeCategoryDraft.id && <button style={buttonStyle} onClick={() => setStoreCategoryDraft({ id: "", name: "" })}>Cancel</button>}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}><input aria-label="Search categories" style={{ ...inputStyle, flex: "1 1 150px" }} value={storeCategorySearch} onChange={event => setStoreCategorySearch(event.target.value)} placeholder="Search categories..." /><button style={buttonStyle} onClick={downloadStoreCategoriesCsv} disabled={!filteredStoreCategories.length || storeLoading}>Export Filtered Categories CSV</button></div>
            {filteredStoreCategories.length ? filteredStoreCategories.map(category => <div key={category.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: 7, padding: 7, border: "1px solid #64748b", borderRadius: 7 }}>
              <span style={{ fontSize: 13 }}>{category.name}</span>
              <span style={{ display: "flex", gap: 5 }}><button style={buttonStyle} onClick={() => setStoreCategoryDraft({ id: category.id, name: category.name })} disabled={storeLoading}>Edit</button><button style={buttonStyle} onClick={() => deleteStoreCategory(category.id)} disabled={storeLoading}>Delete</button></span>
            </div>) : <p style={{ fontSize: 13 }}>{storeCategories.length ? "No categories match your search." : "No categories created yet."}</p>}
          </div>
          <div><label htmlFor="ws-store-product-name">Product name</label><input id="ws-store-product-name" style={inputStyle} value={storeDraft.name} onChange={event => setStoreDraft(old => ({ ...old, name: event.target.value }))} placeholder="Product name" /><label htmlFor="ws-store-product-slug">URL slug</label><input id="ws-store-product-slug" style={inputStyle} value={storeDraft.slug} onChange={event => setStoreDraft(old => ({ ...old, slug: event.target.value }))} placeholder="product-name" /><label htmlFor="ws-store-product-sku">SKU (optional)</label><input id="ws-store-product-sku" style={inputStyle} value={storeDraft.sku} onChange={event => setStoreDraft(old => ({ ...old, sku: event.target.value }))} placeholder="Auto-generated if blank" /></div>
          <div><label htmlFor="ws-store-product-currency">Product currency</label><select id="ws-store-product-currency" style={inputStyle} value={storeDraft.currency} onChange={event => setStoreDraft(old => ({ ...old, currency: event.target.value }))}><option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option></select><label htmlFor="ws-store-product-price">Price ({storeDraft.currency})</label><input id="ws-store-product-price" style={inputStyle} inputMode="decimal" value={storeDraft.price} onChange={event => setStoreDraft(old => ({ ...old, price: event.target.value }))} placeholder="e.g. 1299.00" /><label htmlFor="ws-store-product-compare-price">Compare-at price</label><input id="ws-store-product-compare-price" style={inputStyle} inputMode="decimal" value={storeDraft.compareAtPrice} onChange={event => setStoreDraft(old => ({ ...old, compareAtPrice: event.target.value }))} placeholder="Optional" /><label htmlFor="ws-store-product-inventory">Inventory quantity (blank = unlimited)</label><input id="ws-store-product-inventory" style={inputStyle} inputMode="numeric" value={storeDraft.inventoryQuantity} onChange={event => setStoreDraft(old => ({ ...old, inventoryQuantity: event.target.value }))} placeholder="Available stock" /></div>
          <div><label htmlFor="ws-store-product-category">Category</label><select id="ws-store-product-category" style={inputStyle} value={storeDraft.categoryId} onChange={event => setStoreDraft(old => ({ ...old, categoryId: event.target.value }))}><option value="">Uncategorized</option>{storeCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select><label htmlFor="ws-store-product-image">Product image (HTTPS URL)</label><input id="ws-store-product-image" style={inputStyle} value={storeDraft.imageUrl} onChange={event => setStoreDraft(old => ({ ...old, imageUrl: event.target.value }))} placeholder="https://..." /><label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={storeDraft.isActive} onChange={event => setStoreDraft(old => ({ ...old, isActive: event.target.checked }))} /> Active in public catalog</label></div>
        </div>
        <label htmlFor="ws-store-product-description">Product description</label><textarea id="ws-store-product-description" style={{ ...inputStyle, minHeight: 90 }} value={storeDraft.description} onChange={event => setStoreDraft(old => ({ ...old, description: event.target.value }))} placeholder="Product features, specifications and details" />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={saveStoreProduct} disabled={storeLoading || !storeDraft.name.trim() || storeDraft.price === ""}>{storeDraft.id ? "Update Product" : "Save Product"}</button><button style={buttonStyle} onClick={() => setStoreDraft({ id: "", name: "", slug: "", sku: "", description: "", imageUrl: "", price: "", compareAtPrice: "", currency: "INR", inventoryQuantity: "", categoryId: "", isActive: true })}>Clear Product Editor</button></div>
        <div style={{ marginTop: 16 }}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong>Catalog Products ({filteredStoreProducts.length} of {storeProducts.length})</strong>{storeLoading && <span role="status" aria-live="polite" style={{ fontSize: 12 }}>Loading store data…</span>}<button style={buttonStyle} onClick={downloadStoreProductsCsv} disabled={!filteredStoreProducts.length || storeLoading}>Export Filtered Products CSV</button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 8, marginTop: 9 }}><div><label htmlFor="store-product-search">Search products</label><input id="store-product-search" style={inputStyle} value={storeProductSearch} onChange={event => setStoreProductSearch(event.target.value)} placeholder="Name, slug, SKU, description..." /></div><div><label htmlFor="store-product-status">Filter catalog</label><select id="store-product-status" style={inputStyle} value={storeProductStatus} onChange={event => setStoreProductStatus(event.target.value)}>{STORE_PRODUCT_FILTER_STATUSES.map(status => <option key={status} value={status}>{status === "all" ? "All products" : status === "active" ? "Active products" : "Archived products"}</option>)}</select></div></div>
          {filteredStoreProducts.length ? filteredStoreProducts.map(product => <div key={product.id} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 10, borderBottom: "1px solid #475569" }}><span><strong>{product.name}</strong><small style={{ display: "block" }}>{product.sku} · {product.currency} {(product.priceMinor / 100).toFixed(2)} · {product.inventoryQuantity == null ? "Unlimited stock" : product.inventoryQuantity + " in stock"} · {product.isActive ? "Active" : "Archived"}</small></span><span style={{ display: "flex", gap: 6 }}><button style={buttonStyle} onClick={() => editStoreProduct(product)}>Edit</button><button style={{ ...buttonStyle, background: "#991b1b", color: "#fff" }} onClick={() => archiveStoreProduct(product.id)} disabled={storeLoading || !product.isActive}>Archive</button></span></div>) : <p style={{ fontSize: 13 }}>{storeProducts.length ? "No products match the current search or catalog filter." : "No catalog products loaded. Save the website to Cloud, then refresh Store Manager."}</p>}
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" data-low-stock-alert-count={lowStockProducts.length} style={{ marginTop: 14, padding: 12, border: "1px solid #b45309", borderRadius: 9 }}>
          <strong>Low-stock alerts ({lowStockProducts.length})</strong>
          {lowStockProducts.length ? lowStockProducts.map(product => <p key={product.id} style={{ margin: "6px 0 0", fontSize: 13 }}>{product.inventoryQuantity === 0 ? "Out of stock" : "Low stock"}: {product.name} — {product.inventoryQuantity} remaining (threshold {storeSettings.low_stock_threshold ?? 5}).</p>) : <p style={{ margin: "6px 0 0", fontSize: 13 }}>No active products are at or below the low-stock threshold. Unlimited-stock products are excluded.</p>}
          <p style={{ margin: "6px 0 0", fontSize: 11, opacity: .8 }}>In-app owner alert; refresh Store Manager to check the latest stock. No email or external notification is sent.</p>
        </div>
        <div style={{ marginTop: 18 }}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong>Customer Orders ({filteredStoreOrders.length} of {storeOrders.length})</strong><button style={buttonStyle} onClick={downloadStoreOrdersCsv} disabled={!filteredStoreOrders.length || storeLoading}>Export Filtered Orders CSV</button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 8, marginTop: 9 }}><div><label htmlFor="store-order-search">Search orders</label><input id="store-order-search" style={inputStyle} value={storeOrderSearch} onChange={event => setStoreOrderSearch(event.target.value)} placeholder="Order number, customer, email, phone..." /></div><div><label htmlFor="store-order-status">Filter by status</label><select id="store-order-status" style={inputStyle} value={storeOrderStatus} onChange={event => setStoreOrderStatus(event.target.value)}>{STORE_ORDER_FILTER_STATUSES.map(status => <option key={status} value={status}>{status === "all" ? "All statuses" : status.charAt(0).toUpperCase() + status.slice(1)}</option>)}</select></div></div>
          {filteredStoreOrders.length ? filteredStoreOrders.map(order => <div key={order.id} style={{ marginTop: 10, padding: 12, border: "1px solid #64748b", borderRadius: 9 }}><strong>{order.orderNumber}</strong> · {order.customerName} · {order.currency} {(order.totalMinor / 100).toFixed(2)}<small style={{ display: "block" }}>{order.customerEmail} · {order.customerPhone} · Cash on Delivery · {order.paymentStatus}</small><small style={{ display: "block" }}>Marketing email consent: {order.marketingEmailConsent ? "Opted in" : "Not opted in"} · Email delivery: not configured</small><details style={{ marginTop: 7 }}><summary>Transactional order email preview (not sent)</summary><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11 }}>{order.emailPreview?.text || "Email preview is not available."}</pre></details><details style={{ marginTop: 5 }}><summary>Status update email preview (not sent)</summary><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11 }}>{order.statusEmailPreview?.text || "Status email preview is not available."}</pre></details><small style={{ display: "block" }}>Subtotal {order.currency} {(order.subtotalMinor / 100).toFixed(2)} · Shipping {order.currency} {(order.shippingMinor / 100).toFixed(2)} · {order.taxLabel || "Tax"} {order.currency} {(Number(order.taxMinor || 0) / 100).toFixed(2)} ({(Number(order.taxRateBps || 0) / 100).toFixed(2)}%)</small><small style={{ display: "block" }}>{order.shippingAddress?.line1}, {order.shippingAddress?.city}, {order.shippingAddress?.postalCode}, {order.shippingAddress?.country}</small><div style={{ marginTop: 8, padding: 8, borderRadius: 7, background: "rgba(100,116,139,.12)" }}><strong style={{ fontSize: 12 }}>Order items</strong>{Array.isArray(order.items) && order.items.length ? order.items.map((item, index) => <div key={`${item.sku_snapshot || item.product_name_snapshot}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 12, marginTop: 5 }}><span>{item.product_name_snapshot} · {item.sku_snapshot} × {item.quantity}</span><span>{order.currency} {(Number(item.line_total_minor || 0) / 100).toFixed(2)}</span></div>) : <small style={{ display: "block", marginTop: 4 }}>No item details are available for this order.</small>}</div><div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}><span>Order status: <strong>{order.status}</strong></span>{order.status === "delivered" && order.paymentStatus !== "paid" && <button style={buttonStyle} onClick={() => markStoreOrderPaid(order.id)} disabled={storeLoading}>Confirm COD Payment Collected</button>}<select aria-label={`Update status for order ${order.orderNumber}`} style={{ ...inputStyle, width: 190, margin: 0 }} value={order.status} disabled={storeLoading || ["delivered", "cancelled"].includes(order.status)} onChange={event => updateStoreOrderStatus(order.id, event.target.value)}><option value={order.status}>{order.status}</option>{({ placed: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"], processing: ["shipped", "cancelled"], shipped: ["delivered", "cancelled"] }[order.status] || []).map(status => <option key={status} value={status}>{status}</option>)}</select></div></div>) : <p style={{ fontSize: 13 }}>{storeOrders.length ? "No orders match the current search or status filter." : "No customer orders loaded."}</p>}
        </div>
        <p style={{ fontSize: 12, opacity: .8, marginBottom: 0 }}>Checkout currently supports Cash on Delivery, server-calculated subtotal/shipping/manual tax, immutable order tax snapshots, atomic stock reservation and cancellation restocking. Online payment gateway, signed webhooks, refunds, invoices and carrier/shipping-provider integrations remain separate development tasks.</p>
      </div>

      <div className="studio-panel" style={{ marginBottom: 18 }}>
        <h3>🔐 Website Owner Inbox</h3>
        <p style={{ fontSize: 13 }}>हर website का अलग private Owner Key होता है। Save to Cloud करने पर Owner Inbox अपने-आप activate हो जाता है। Private JSON backup सुरक्षित रखें। Owner Key public HTML या Website ZIP में शामिल नहीं किया जाएगा।</p>
        <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>Website ID: {website.projectId}</p>
        {inboxLoading && <p role="status" aria-live="polite" aria-atomic="true" style={{ fontSize: 12 }}>Owner Inbox is loading or processing your request…</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {!inboxActivated && <button style={buttonStyle} onClick={activateOwnerInbox}>Activate Owner Inbox</button>}
          <button style={buttonStyle} onClick={loadOwnerInbox} disabled={inboxLoading}>{inboxLoading ? "Loading..." : "Refresh Inbox"}</button>
          <button style={buttonStyle} onClick={exportOwnerInboxCSV} disabled={!inboxMessages.length || inboxLoading}>{inboxLoading ? "Working..." : "Export All Inbox CSV"}</button>
          <button style={buttonStyle} onClick={downloadPrivateBackup}>Download Private Backup</button>
          <button style={buttonStyle} onClick={copyOwnerKey}>Copy Owner Key</button>
          <button style={buttonStyle} onClick={() => setOwnerKeyVisible(v => !v)}>{ownerKeyVisible ? "Hide Key" : "Show Key"}</button>
        </div>
        {ownerKeyVisible && <p style={{ padding: 10, background: "#fff", color: "#111827", overflowWrap: "anywhere", borderRadius: 8 }}>{getOwnerCredential(website.projectId) || website.ownerKey}</p>}
        <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap", marginTop: 12 }}>
          <label style={{ display: "grid", gap: 6, fontSize: 13, flex: "1 1 220px" }}>
            Automatic message retention
            <select style={inputStyle} value={inboxRetentionDays}
              onChange={event => setInboxRetentionDays(event.target.value)} disabled={!inboxActivated || inboxLoading}>
              <option value="30">Delete after 30 days</option>
              <option value="90">Delete after 90 days (default)</option>
              <option value="180">Delete after 180 days</option>
              <option value="365">Delete after 365 days</option>
            </select>
          </label>
          <button style={buttonStyle} onClick={saveOwnerInboxRetention}
            disabled={!inboxActivated || inboxLoading}>Save Retention</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.8 }}>Expired messages are removed when the inbox is refreshed or retention is saved. Daily scheduled cleanup requires the shared-hosting Worker, which is not active in the current free-tier setup. You can export messages before their retention period ends.</p>
        <p style={{ fontSize: 12, color: "#fbbf24" }}>महत्वपूर्ण: Owner Key खोने पर Inbox access वापस पाना संभव नहीं हो सकता। इसे private रखें। Cloud Save या Inbox activation के लिए D1 migration और binding सही होना जरूरी है।</p>
        {inboxMessages.length > 0 ? <>{inboxMessages.map(item => (
          <div key={item.id} style={{ marginTop: 10, padding: 12, border: "1px solid #64748b", borderRadius: 8 }}>
            <strong>{item.name}</strong> · <a href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a>
            <p style={{ whiteSpace: "pre-wrap" }}>{item.message}</p>
            <small>{item.isRead ? "Read" : "New"} · {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
            <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {!item.isRead && <button type="button" style={buttonStyle}
                disabled={inboxLoading} onClick={() => markOwnerInboxMessageRead(item.id)}>Mark as Read</button>}
              <button type="button" style={{ ...buttonStyle, background: "#991b1b", color: "#fff" }}
                disabled={inboxLoading} onClick={() => deleteOwnerInboxMessage(item.id)}>Delete Message</button>
            </div>
          </div>
        ))}{inboxHasMore && <button type="button" style={{ ...buttonStyle, width: "100%", marginTop: 10 }} disabled={inboxLoading} onClick={() => loadOwnerInbox({ append: true })}>{inboxLoading ? "Loading..." : "Load Older Messages"}</button>}</> : <p style={{ fontSize: 13 }}>अभी inbox में कोई message दिखाई नहीं दे रहा।</p>}
      </div>

      <div className="studio-panel" style={{ marginBottom: 14 }}>
        <h3 style={{ marginTop: 0 }}>Start from a Website Template</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label htmlFor="ws-template-select">Website template</label>
          <select id="ws-template-select" style={{ ...inputStyle, flex: "1 1 220px", margin: 0 }} value={selectedTemplate}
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
          <label htmlFor="ws-project-name">Project name</label>
          <input id="ws-project-name" style={inputStyle} value={projectName} onChange={e => setProjectName(e.target.value)} placeholder="Project name for saving" />
          <label htmlFor="ws-generation-prompt">Describe the website you want to create</label>
          <textarea id="ws-generation-prompt" style={{ ...inputStyle, minHeight: 100 }} value={prompt} maxLength={5000}
            onChange={e => { setPrompt(e.target.value); setGenerationError(""); }}
            placeholder="Describe your website. Example: Create a modern gaming website with Home, About, Services, Gallery and Contact pages..." />
          <small style={{ display: "block", textAlign: "right", opacity: .75 }}>{prompt.length.toLocaleString()} / 5,000 characters</small>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" style={buttonStyle} onClick={() => setShowPromptLibrary(value => !value)} aria-expanded={showPromptLibrary}>Prompt History &amp; Reusable Prompts</button>
          </div>
          {showPromptLibrary && <section aria-label="Prompt history and reusable prompts" style={{ marginTop: 10, padding: 12, border: "1px solid #64748b", borderRadius: 9 }}>
            <h4 style={{ margin: "0 0 8px" }}>Privacy &amp; Retention</h4>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={promptLibrary.historyEnabled} onChange={event => setPromptLibrary(current => setPromptHistoryEnabled(current, event.target.checked))} />
              Save prompt history on this device (opt-in)
            </label>
            <p style={{ fontSize: 12, margin: "6px 0" }}>History is off by default. When enabled, prompt text, mode and date are saved in this browser only; they are not uploaded to ACU servers. Turning it off clears saved history. Do not put passwords, API keys or customer secrets in prompts.</p>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <label htmlFor="ws-prompt-retention" style={{ fontSize: 13 }}>History retention</label>
              <select id="ws-prompt-retention" style={{ ...inputStyle, width: 130, margin: 0 }} value={promptLibrary.retentionDays} disabled={!promptLibrary.historyEnabled}
                onChange={event => setPromptLibrary(current => setPromptHistoryRetention(current, event.target.value))}>
                {PROMPT_HISTORY_RETENTION_OPTIONS.map(days => <option key={days} value={days}>{days} days</option>)}
              </select>
              <button type="button" style={buttonStyle} disabled={!promptLibrary.history.length} onClick={() => setPromptLibrary(current => clearPromptHistory(current))}>Clear History</button>
            </div>
            <h4 style={{ margin: "14px 0 6px" }}>Recent Prompts ({promptLibrary.history.length})</h4>
            {promptLibrary.history.length ? promptLibrary.history.map(item => <div key={item.id} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 7, borderTop: "1px solid #64748b" }}>
              <div style={{ minWidth: 0, flex: "1 1 220px" }}><strong style={{ fontSize: 12 }}>{item.mode}</strong><p style={{ margin: "3px 0", fontSize: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.text}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
              <button type="button" style={buttonStyle} onClick={() => setPrompt(item.text)}>Use prompt</button>
            </div>) : <p style={{ fontSize: 12 }}>No saved prompt history. Turn on the opt-in above to record future prompts.</p>}
            <divider />
            <h4 style={{ margin: "10px 0 6px" }}>Save a Reusable Prompt</h4>
            <input aria-label="Reusable prompt name" style={inputStyle} maxLength={60} value={reusablePromptName} onChange={event => setReusablePromptName(event.target.value)} placeholder="Name this reusable prompt" />
            <button type="button" style={buttonStyle} disabled={!prompt.trim() || !reusablePromptName.trim() || promptLibrary.reusablePrompts.length >= 20}
              onClick={() => {
                const next = saveReusablePrompt(promptLibrary, { id: makeId(), name: reusablePromptName, text: prompt, now: Date.now() });
                if (next.reusablePrompts.length === promptLibrary.reusablePrompts.length) {
                  setPromptLibraryNotice("Reusable prompt needs a name and text; the library limit is 20.");
                  return;
                }
                setPromptLibrary(next);
                setReusablePromptName("");
                setPromptLibraryNotice("Reusable prompt saved on this device.");
              }}>Save Current Prompt</button>
            <h4 style={{ margin: "14px 0 6px" }}>Reusable Prompts ({promptLibrary.reusablePrompts.length}/20)</h4>
            <p style={{ fontSize: 12, margin: "0 0 6px" }}>Reusable prompts are saved only when you press Save Current Prompt and remain until you delete them.</p>
            {promptLibrary.reusablePrompts.length ? promptLibrary.reusablePrompts.map(item => <div key={item.id} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: 7, borderTop: "1px solid #64748b" }}>
              <div style={{ minWidth: 0, flex: "1 1 220px" }}><strong style={{ fontSize: 13 }}>{item.name}</strong><p style={{ margin: "3px 0", fontSize: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.text}</p></div>
              <div style={{ display: "flex", gap: 6 }}><button type="button" style={buttonStyle} onClick={() => setPrompt(item.text)}>Use</button><button type="button" style={buttonStyle} onClick={() => setPromptLibrary(current => removeReusablePrompt(current, item.id))}>Delete</button></div>
            </div>) : <p style={{ fontSize: 12 }}>No reusable prompts saved yet.</p>}
            <p role="status" aria-live="polite" style={{ fontSize: 12, marginBottom: 0 }}>{promptLibraryNotice}</p>
          </section>}
          <button disabled={loading} style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff", width: "100%", opacity: loading ? .6 : 1 }}
            onClick={generateWebsite}>{loading ? "Generating..." : "✨ Generate Full Website with AI"}</button>
          <button disabled={loading} style={{ ...buttonStyle, width: "100%", marginTop: 8, opacity: loading ? .6 : 1 }}
            onClick={reviseWebsiteWithAI}>{loading ? "Updating..." : "✏️ Update Existing Website with AI"}</button>
          <small style={{ display: "block", marginTop: 4 }}>ऊपर बदलाव लिखें — जैसे नया section जोड़ें, रंग बदलें, Home page सुधारें या Contact page अपडेट करें। AI मौजूदा वेबसाइट को बदलेगा, नई वेबसाइट शुरू नहीं करेगा।</small>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginTop: 8 }}>
            <button type="button" disabled={loading || !website.pages?.length} style={{ ...buttonStyle, width: "100%", opacity: loading ? .6 : 1 }}
              onClick={() => reviseSelectedWithAI("page", { pageId: activePageId })}>✏️ AI Edit Selected Page</button>
            <button type="button" disabled={loading || !website.pages?.length || !activeSectionId} style={{ ...buttonStyle, width: "100%", opacity: loading || !activeSectionId ? .55 : 1 }}
              onClick={() => reviseSelectedWithAI("section", { pageId: activePageId, sectionId: activeSectionId })}>✏️ AI Edit Selected Section</button>
          </div>
          <small style={{ display: "block", marginTop: 4 }}>पहले Pages Manager में page और Layers &amp; Structure में section चुनें। AI सुझाव पहले दिखाएगा; आपकी पुष्टि के बिना वेबसाइट नहीं बदलेगा।</small>
          {pendingAIRevision && <section aria-label="Review selected AI changes" style={{ marginTop: 12, padding: 12, border: "1px solid #0f766e", borderRadius: 10, background: "#f0fdfa", color: "#111827" }}>
            <h4 style={{ margin: "0 0 6px" }}>Review AI Changes — {pendingAIRevision.scope === "page" ? "Selected Page" : "Selected Section"}</h4>
            <p style={{ margin: "0 0 10px", fontSize: 13 }}>नीचे बदलाव देखें। अभी तक आपकी वेबसाइट में कुछ लागू नहीं हुआ है।</p>
            {Object.keys({ ...pendingAIRevision.before, ...pendingAIRevision.after }).filter(key =>
              JSON.stringify(pendingAIRevision.before[key]) !== JSON.stringify(pendingAIRevision.after[key])
            ).map(key => <details key={key} style={{ margin: "8px 0", padding: 8, background: "#fff", borderRadius: 6 }}>
              <summary><strong>{key}</strong> — changed</summary>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginTop: 8 }}>
                <div><strong>Before</strong><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11, maxHeight: 220, overflow: "auto" }}>{JSON.stringify(pendingAIRevision.before[key] ?? null, null, 2)}</pre></div>
                <div><strong>After</strong><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11, maxHeight: 220, overflow: "auto" }}>{JSON.stringify(pendingAIRevision.after[key] ?? null, null, 2)}</pre></div>
              </div>
            </details>)}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              <button type="button" style={{ ...buttonStyle, background: "#0f766e", color: "#fff" }} onClick={applyPendingAIRevision}>Confirm &amp; Apply Changes</button>
              <button type="button" style={{ ...buttonStyle, background: "#991b1b", color: "#fff" }} onClick={discardPendingAIRevision}>Discard Suggestion</button>
            </div>
          </section>}
          <button type="button" disabled={loading} aria-describedby="ws-code-generation-limits" style={{ ...buttonStyle, width: "100%", marginTop: 8, opacity: loading ? .6 : 1 }}
            onClick={generateCodeWebsite}>{loading ? "Generating..." : "</> Generate HTML / CSS / JS / React Code"}</button>
          <p id="ws-code-generation-limits" style={{ fontSize: 12, lineHeight: 1.5, margin: "6px 0 0" }}>
            <strong>Code generation limits:</strong> AI returns starter source, not a guaranteed production-ready app. It does not automatically create or configure a backend, database, payment gateway, email or WhatsApp service. Rendered preview blocks custom JavaScript, external scripts, form submissions and live API/auth calls. React JSX is exported separately as a Vite starter project. Review and test generated code before publishing.
          </p>
          {loading && <>
            <div className="ws-generation-status" role="status" aria-live="polite" aria-busy="true">
              <div className="ws-generation-track" role="progressbar" aria-label="Website generation progress" aria-valuetext="Generation in progress; no fixed percentage is available">
                <div className="ws-generation-bar" />
              </div>
              <p>AI is generating and validating your website/code. No fixed percentage is shown because generation time depends on the request and provider.</p>
            </div>
            <button type="button" style={{ ...buttonStyle, width: "100%", marginTop: 8 }} onClick={cancelGeneration}>Cancel Generation</button>
          </>}
          {generationError && <div role="alert" style={{ margin: "10px 0", padding: 10, border: "1px solid #b45309", borderRadius: 8 }}>
            <p style={{ margin: "0 0 8px", fontSize: 12 }}>Generation failed. You can retry the same request.</p>
            <button type="button" style={buttonStyle} onClick={() =>
              lastGenerationMode === "code" ? generateCodeWebsite() :
              lastGenerationMode === "revise" ? reviseWebsiteWithAI() :
              lastGenerationMode === "selection-page" ? reviseSelectedWithAI("page", lastGenerationSelection) :
              lastGenerationMode === "selection-section" ? reviseSelectedWithAI("section", lastGenerationSelection) : generateWebsite()
            } disabled={loading}>
              Retry {lastGenerationMode === "code" ? "Code Generation" : lastGenerationMode === "revise" ? "Website Update" : lastGenerationMode.startsWith("selection-") ? "Selected AI Edit" : "Website Generation"}
            </button>
          </div>}

          <hr />
          <h3 id="ws-pages-manager-heading" tabIndex={-1}>Pages Manager</h3>
          {website.pages.map((page, index) => (
            <div key={page.id} className="studio-page-row"
              onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
              onDrop={e => onPageDrop(e, index)}
              style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 7, alignItems: "center" }}>
              <button type="button" draggable style={{ ...buttonStyle, flex: 1, minWidth: 120, textAlign: "left", background: activePage?.id === page.id ? "#ede9fe" : "#fff" }}
                onDragStart={e => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("application/x-acu-page-id", page.id); e.dataTransfer.setData("text/plain", page.id); }}
                aria-current={activePage?.id === page.id ? "page" : undefined}
                onClick={() => { setActivePageId(page.id); setActiveSectionId(null); setSelectedSectionIds([]); }}>
                ⠿ {page.title} <small>/{page.slug === "index" ? "" : page.slug}</small>
              </button>
              <button type="button" style={buttonStyle} title="Move page up" aria-label={`Move page ${page.title} up`} aria-describedby="ws-page-reorder-help" disabled={index === 0} onClick={() => movePage(index, -1)}>↑</button>
              <button type="button" style={buttonStyle} title="Move page down" aria-label={`Move page ${page.title} down`} aria-describedby="ws-page-reorder-help" disabled={index === website.pages.length - 1} onClick={() => movePage(index, 1)}>↓</button>
              <button type="button" style={buttonStyle} title="Rename page" aria-label={`Rename page ${page.title}`} onClick={() => renamePage(page.id)}>✎</button>
              <button type="button" style={buttonStyle} title="Duplicate page" aria-label={`Duplicate page ${page.title}`} onClick={() => duplicatePage(page.id)}>⧉</button>
              <button type="button" style={buttonStyle} title="Delete page" aria-label={`Delete page ${page.title}`} onClick={() => deletePage(page.id)}>×</button>
            </div>
          ))}
          <small id="ws-page-reorder-help">Drag pages to reorder them, or use the labelled Move page up/down buttons for keyboard and touch-friendly reordering.</small>
          <button style={{ ...buttonStyle, width: "100%" }} onClick={addPage}>+ Add Page</button>

          <section className="studio-layers-tree" aria-label="Website layers and structure" style={{ border: "1px solid #cbd5e1", borderRadius: 10, padding: 10, margin: "12px 0", background: "#f8fafc" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0 }}>Layers &amp; Structure</h3>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" style={buttonStyle} onClick={() => setCollapsedLayerPageIds([])}>Expand all</button>
                <button type="button" style={buttonStyle} onClick={() => setCollapsedLayerPageIds(website.pages.map(page => page.id))}>Collapse all</button>
              </div>
            </div>
            <p style={{ margin: "6px 0", fontSize: 12, color: "#475569" }}>Browse the nested page and section lists. Use Tab to reach controls; Ctrl/Cmd-click or press Ctrl/Cmd+Space on section names to select multiple sections on the active page.</p>
            <ul aria-label="Website pages and sections" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {website.pages.map((page, pageIndex) => {
                const expanded = !collapsedLayerPageIds.includes(page.id);
                return (
                  <li key={page.id} style={{ margin: "4px 0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" style={{ ...buttonStyle, minWidth: 44 }} aria-label={expanded ? `Collapse page ${page.title}` : `Expand page ${page.title}`} aria-expanded={expanded}
                        onClick={() => setCollapsedLayerPageIds(current => expanded ? [...current, page.id] : current.filter(id => id !== page.id))}>{expanded ? "▾" : "▸"}</button>
                      <button type="button" style={{ ...buttonStyle, flex: 1, textAlign: "left", background: activePage?.id === page.id ? "#ede9fe" : "#fff" }} aria-current={activePage?.id === page.id ? "page" : undefined}
                        onClick={() => { setActivePageId(page.id); setActiveSectionId(null); setSelectedSectionIds([]); }}>📄 {page.title} <small>({page.sections.length})</small></button>
                      <button type="button" style={buttonStyle} title="Move page up" aria-label={`Move page ${page.title} up`} aria-describedby="ws-page-reorder-help" disabled={pageIndex === 0} onClick={() => movePage(pageIndex, -1)}>↑</button>
                      <button type="button" style={buttonStyle} title="Move page down" aria-label={`Move page ${page.title} down`} aria-describedby="ws-page-reorder-help" disabled={pageIndex === website.pages.length - 1} onClick={() => movePage(pageIndex, 1)}>↓</button>
                    </div>
                    {expanded && (
                      <ul style={{ listStyle: "none", paddingLeft: 30, margin: "4px 0" }}>
                        {page.sections.map((section, sectionIndex) => (
                          <li key={section.id} style={{ margin: "3px 0" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                              <button type="button" style={{ ...buttonStyle, flex: "1 1 44px", width: "auto", minWidth: 44, minHeight: 44, maxWidth: "100%", alignSelf: "stretch", textAlign: "left", whiteSpace: "normal", overflowWrap: "anywhere", background: selectedSectionIds.includes(section.id) ? "#dbeafe" : "#fff", outline: activePage?.id === page.id && activeSectionId === section.id ? "2px solid #2563eb" : "none" }}
                                aria-label={`Select ${section.type} section ${section.title || "Untitled"} on ${page.title}`}
                                aria-pressed={activePage?.id === page.id && selectedSectionIds.includes(section.id)}
                                aria-keyshortcuts="Control+Space Meta+Space"
                                onClick={event => selectSectionInPage(page.id, section.id, event.ctrlKey || event.metaKey)}
                                onKeyDown={event => {
                                  if ((event.ctrlKey || event.metaKey) && event.code === "Space") {
                                    event.preventDefault();
                                    selectSectionInPage(page.id, section.id, true);
                                  }
                                }}>
                                {sectionIndex + 1}. {section.type.toUpperCase()} — {section.title || "Untitled"}
                              </button>
                              <button type="button" style={buttonStyle} title="Move section up in active page" aria-label={`Move ${section.title || section.type} up in layers`} aria-describedby="ws-section-reorder-help" disabled={activePage?.id !== page.id || sectionIndex === 0} onClick={() => moveSection(sectionIndex, -1)}>↑</button>
                              <button type="button" style={buttonStyle} title="Move section down in active page" aria-label={`Move ${section.title || section.type} down in layers`} aria-describedby="ws-section-reorder-help" disabled={activePage?.id !== page.id || sectionIndex === page.sections.length - 1} onClick={() => moveSection(sectionIndex, 1)}>↓</button>
                            </div>
                          </li>
                        ))}
                        {page.sections.length === 0 && <li><small>No sections yet</small></li>}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <hr />
          <h3 id="ws-section-manager-heading" tabIndex={-1}>Section Manager</h3>
          <label htmlFor="ws-add-section-type">Add a section</label>
          <select id="ws-add-section-type" style={inputStyle} defaultValue="" onChange={e => { if (e.target.value) addSection(e.target.value); e.target.value = ""; }}>
            <option value="" disabled>+ Add a section</option>
            {SECTION_TYPES.map(type => <option key={type} value={type}>{type.toUpperCase()}</option>)}
          </select>
          {activePage?.sections.length > 0 && (
            <div className="studio-multi-select-toolbar" role="group" aria-label="Multi-section alignment tools" style={{ display: "grid", gap: 6, padding: 8, border: "1px solid #cbd5e1", borderRadius: 8, marginBottom: 8 }}>
              <small aria-live="polite">{selectedSectionIds.length} sections selected. Ctrl/Cmd-click or Ctrl/Cmd+Space section names to select multiple.</small>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" style={buttonStyle} disabled={selectedSectionIds.length < 2} onClick={() => alignSelectedSections("left")}>Align left</button>
                <button type="button" style={buttonStyle} disabled={selectedSectionIds.length < 2} onClick={() => alignSelectedSections("center")}>Align center</button>
                <button type="button" style={buttonStyle} disabled={selectedSectionIds.length < 2} onClick={() => alignSelectedSections("right")}>Align right</button>
                <button type="button" style={buttonStyle} disabled={selectedSectionIds.length === 0} onClick={() => setSelectedSectionIds(activeSectionId ? [activeSectionId] : [])}>Select active only</button>
              </div>
            </div>
          )}
          {activePage?.sections.map((section, index) => (
            <div className="studio-section-row" key={section.id}
              onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
              onDrop={e => onSectionDrop(e, index)}
              style={{}}>
              <button className="studio-section-name" type="button" draggable aria-label={`Select ${section.type} section ${section.title || "Untitled"}`} aria-pressed={selectedSectionIds.includes(section.id)} style={{ ...buttonStyle, background: selectedSectionIds.includes(section.id) ? "#dbeafe" : activeSectionId === section.id ? "#ede9fe" : "#fff", outline: selectedSectionIds.includes(section.id) ? "2px solid #2563eb" : "none" }}
                aria-keyshortcuts="Control+Space Meta+Space"
               onDragStart={event => {
                 event.dataTransfer.effectAllowed = "move";
                 event.dataTransfer.setData("application/x-acu-section-id", section.id);
                 event.dataTransfer.setData("text/plain", section.id);
               }}
               onDragOver={event => {
                 event.preventDefault();
                 event.dataTransfer.dropEffect = "move";
               }}
               onClick={event => selectSectionInPage(activePage.id, section.id, event.ctrlKey || event.metaKey)}
               onKeyDown={event => {
                 if ((event.ctrlKey || event.metaKey) && event.code === "Space") {
                   event.preventDefault();
                   selectSectionInPage(activePage.id, section.id, true);
                 }
               }}>
                ⠿ {section.type}: {section.title || "Untitled"}
              </button>
              <button type="button" style={buttonStyle} title="Move section up" aria-label={`Move ${section.type} section up`} aria-describedby="ws-section-reorder-help" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button>
              <button type="button" style={buttonStyle} title="Move section down" aria-label={`Move ${section.type} section down`} aria-describedby="ws-section-reorder-help" disabled={index === activePage.sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>
              <button style={buttonStyle} title="Duplicate section" aria-label="Duplicate section"
                disabled={activePage.sections.length >= 20}
                onClick={() => duplicateSection(section.id)}>⧉</button>
              <button type="button" style={buttonStyle} title="Delete section" aria-label={`Delete ${section.type} section`} onClick={() => removeSection(section.id)}>×</button>
            </div>
          ))}
          <small id="ws-section-reorder-help">Sections को drag करके क्रम बदलें, या keyboard और touch-friendly reordering के लिए labelled Move section up/down buttons इस्तेमाल करें।</small>
          <hr />
          <h4>Reusable Component Library</h4>
          <p style={{ fontSize: 12 }}>Save a designed section once, then insert copies on any page in this website.</p>
          <label htmlFor="ws-reusable-component-name">Reusable component name</label>
          <input id="ws-reusable-component-name" style={inputStyle} value={reusableComponentName} maxLength={80}
            onChange={event => setReusableComponentName(event.target.value)} placeholder="Component name (e.g. Premium Hero)" />
          <button type="button" style={{ ...buttonStyle, width: "100%" }} onClick={saveActiveSectionAsReusable} disabled={!activeSection}>Save Selected Section as Component</button>
          <label htmlFor="ws-import-reusable-component" style={{ display: "block", marginTop: 10 }}>Import component package (.json)</label>
          <input id="ws-import-reusable-component" type="file" accept=".json,application/json" style={inputStyle} onChange={importReusableComponent} />
          {(website.reusableComponents || []).length ? (website.reusableComponents || []).map(component => (
            <div key={component.id} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 7 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, overflowWrap: "anywhere" }}><strong>{component.name}</strong><small style={{ display: "block", opacity: .7 }}>{component.section?.type || "section"}</small></span>
              <button type="button" style={buttonStyle} onClick={() => insertReusableComponent(component.id, "copy")} disabled={!activePage || activePage.sections.length >= 20}>Insert Copy</button>
              <button type="button" style={buttonStyle} onClick={() => insertReusableComponent(component.id, "linked")} disabled={!activePage || activePage.sections.length >= 20}>Insert Linked</button>
              <button type="button" style={buttonStyle} onClick={() => exportReusableComponent(component.id)} aria-label={"Export reusable component " + component.name}>Export</button>
              <button type="button" style={buttonStyle} onClick={() => deleteReusableComponent(component.id)} aria-label={"Delete reusable component " + component.name}>×</button>
            </div>
          )) : <small>No reusable components saved yet.</small>}
          <small style={{ display: "block", marginTop: 8 }}>Linked instances update together when edited. Deleting a component detaches linked sections without deleting their content.</small>
        </div>

        <div className="studio-live-editor" style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, minWidth: 0 }}>
          <div className="ws-editor-heading"><span className="ws-studio-eyebrow">DESIGN WORKSPACE</span><h3>Live Editor</h3><p>Edit the selected page and section. Changes update your preview.</p></div>
          <label htmlFor="ws-website-name">Website Name</label>
          <input id="ws-website-name" style={inputStyle} value={website.name} onChange={e => updateWebsite({ name: e.target.value })} />

          {activePage && <>
            <label htmlFor="ws-page-name">Page Name</label>
            <input id="ws-page-name" style={inputStyle} value={activePage.title}
              onChange={e => updatePage(activePage.id, { title: e.target.value })} />
            <label htmlFor="ws-page-slug">Page URL Slug</label>
            <input id="ws-page-slug" style={inputStyle} value={activePage.slug === "index" ? "" : activePage.slug}
              disabled={activePage.id === website.pages[0]?.id}
              placeholder={activePage.id === website.pages[0]?.id ? "Homepage URL: /" : "about-us"}
              onChange={e => updatePage(activePage.id, {
                slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)
              })}
              onBlur={() => {
                if (activePage.id !== website.pages[0]?.id) {
                  const slug = uniquePageSlug(activePage.slug || activePage.title, website.pages, activePage.id);
                  if (slug !== activePage.slug) updatePage(activePage.id, { slug });
                }
              }} />
            <small>{activePage.id === website.pages[0]?.id
              ? "The first page is always the homepage and uses /."
              : "Use lowercase letters, numbers and hyphens. The URL is checked for duplicates when you leave this field."}</small>
            <label htmlFor="ws-page-seo-title">Page SEO Title (optional)</label>
            <input id="ws-page-seo-title" style={inputStyle} value={activePage.seoTitle || ""} maxLength={150}
              onChange={e => updatePage(activePage.id, { seoTitle: e.target.value.slice(0, 150) })}
              placeholder={activePage.slug === "index" ? website.seo.title : `${activePage.title} | ${website.name}`} />
            <label htmlFor="ws-page-seo-description">Page SEO Description (optional)</label>
            <textarea id="ws-page-seo-description" style={inputStyle} rows={3} value={activePage.seoDescription || ""} maxLength={300}
              onChange={e => updatePage(activePage.id, { seoDescription: e.target.value.slice(0, 300) })}
              placeholder={website.seo.description || "Describe this page for search engines."} />
            <small>Leave these blank to use the website-wide SEO defaults.</small>
            <label htmlFor="ws-page-social-image">Social Share Image URL (Open Graph / WhatsApp)</label>
            <input id="ws-page-social-image" style={inputStyle} type="url" value={activePage.socialImageUrl || ""} maxLength={2048}
              onChange={e => updatePage(activePage.id, { socialImageUrl: e.target.value.slice(0, 2048) })}
              placeholder="https://example.com/social-preview.jpg" />
            <small>Use a public HTTPS image (ideally 1200 × 630). If blank, the page hero/section image is used automatically.</small>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
              <input type="checkbox" aria-label="Hide this page from search engine indexing" checked={activePage.noIndex === true}
                onChange={e => updatePage(activePage.id, { noIndex: e.target.checked })} />
              Hide this page from search engine indexing (noindex)
            </label>
            <small>Useful for private thank-you or campaign pages. This also removes the page from sitemap.xml.</small>
          </>}

          {activeSection ? <>
            <hr />
            <h3>Edit Selected Section</h3>
            {activeSection.linkedComponentId && <>
              <p role="status" style={{ fontSize: 13, padding: 9, borderRadius: 8, background: "#eef2ff", color: "#3730a3" }}>
                Linked to: {(website.reusableComponents || []).find(item => item.id === activeSection.linkedComponentId)?.name || "Reusable component"}
              </p>
              <button type="button" style={buttonStyle} onClick={detachActiveReusableComponent}>
                Unlink This Section
              </button>
            </>}
            <label htmlFor="ws-section-type">Section Type</label>
            <select id="ws-section-type" style={inputStyle} value={activeSection.type}
              onChange={e => updateSection(activeSection.id, { type: e.target.value })}>
              {SECTION_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
            <label htmlFor="ws-section-title">Heading / Title</label>
            <input id="ws-section-title" style={inputStyle} value={activeSection.title || ""}
              onChange={e => updateSection(activeSection.id, { title: e.target.value })} />
            <label htmlFor="ws-section-subtitle">Subtitle</label>
            <textarea id="ws-section-subtitle" style={inputStyle} value={activeSection.subtitle || ""}
              onChange={e => updateSection(activeSection.id, { subtitle: e.target.value })} />
            <label htmlFor="ws-section-content">Content</label>
            <textarea id="ws-section-content" style={{ ...inputStyle, minHeight: 100 }} value={activeSection.content || ""}
              onChange={e => updateSection(activeSection.id, { content: e.target.value })} />
            <h4>Section Design</h4>
            <label htmlFor="ws-section-background">Section Background Color</label>
            <input id="ws-section-background" type="color" style={{ ...inputStyle, height: 46, padding: 4 }}
              value={normalizeSectionDesign(activeSection, website.theme.designTokens).backgroundColor || website.theme.surface || "#ffffff"}
              onChange={e => updateSection(activeSection.id, { backgroundColor: e.target.value, backgroundToken: "" })} />
            <label htmlFor="ws-section-background-token">Background Design Token</label>
            <select id="ws-section-background-token" style={inputStyle} value={activeSection.backgroundToken || ""}
              onChange={e => updateSection(activeSection.id, { backgroundToken: e.target.value, backgroundColor: "" })}>
              <option value="">Custom / none</option><option value="background">Background</option><option value="surface">Surface</option><option value="accent">Accent</option><option value="text">Text</option>
            </select>
            <label htmlFor="ws-section-text-color">Section Text Color</label>
            <input id="ws-section-text-color" type="color" style={{ ...inputStyle, height: 46, padding: 4 }}
              value={normalizeSectionDesign(activeSection, website.theme.designTokens).textColor || website.theme.text || "#172033"}
              onChange={e => updateSection(activeSection.id, { textColor: e.target.value, textToken: "" })} />
            <label htmlFor="ws-section-text-token">Text Design Token</label>
            <select id="ws-section-text-token" style={inputStyle} value={activeSection.textToken || ""}
              onChange={e => updateSection(activeSection.id, { textToken: e.target.value, textColor: "" })}>
              <option value="">Custom / none</option><option value="text">Text</option><option value="background">Background</option><option value="surface">Surface</option><option value="accent">Accent</option>
            </select>
            <label htmlFor="ws-section-text-align">Text Alignment</label>
            <select id="ws-section-text-align" style={inputStyle} value={activeSection.textAlign || "center"}
              onChange={e => updateSection(activeSection.id, { textAlign: e.target.value })}>
              <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
            </select>
            <label htmlFor="ws-section-padding-y">Vertical Spacing: {activeSection.paddingY ?? 65}px</label>
            <input id="ws-section-padding-y" type="range" min="24" max="160" step="1" style={{ ...inputStyle, padding: 0 }}
              value={activeSection.paddingY ?? 65}
              onChange={e => updateSection(activeSection.id, { paddingY: Number(e.target.value) })} />
            <label htmlFor="ws-section-padding-y-exact">Exact vertical spacing (24–160 px)</label>
            <BoundedNumberInput id="ws-section-padding-y-exact" min={24} max={160} style={inputStyle}
              ariaLabel="Exact vertical spacing in pixels" value={activeSection.paddingY ?? 65}
              onCommit={value => updateSection(activeSection.id, { paddingY: value })} />
            <label htmlFor="ws-section-corner-radius">Corner Radius: {activeSection.cornerRadius ?? 0}px</label>
            <input id="ws-section-corner-radius" type="range" min="0" max="40" step="1" style={{ ...inputStyle, padding: 0 }}
              value={activeSection.cornerRadius ?? 0}
              onChange={e => updateSection(activeSection.id, { cornerRadius: Number(e.target.value) })} />
            <label htmlFor="ws-section-corner-radius-exact">Exact corner radius (0–40 px)</label>
            <BoundedNumberInput id="ws-section-corner-radius-exact" min={0} max={40} style={inputStyle}
              ariaLabel="Exact corner radius in pixels" value={activeSection.cornerRadius ?? 0}
              onCommit={value => updateSection(activeSection.id, { cornerRadius: value })} />
            <label htmlFor="ws-section-shadow">Section Shadow</label>
            <select id="ws-section-shadow" style={inputStyle} value={activeSection.shadow || "none"}
              onChange={e => updateSection(activeSection.id, { shadow: e.target.value })}>
              <option value="none">No shadow</option><option value="soft">Soft</option><option value="lifted">Lifted</option>
            </select>
            {activeSection.type === "hero" && <>
              <label htmlFor="ws-hero-overlay-opacity">Hero Image Overlay: {normalizeSectionDesign(activeSection, website.theme.designTokens).heroOverlayOpacity}%</label>
              <input id="ws-hero-overlay-opacity" type="range" min="0" max="90" step="1" style={{ ...inputStyle, padding: 0 }}
                value={normalizeSectionDesign(activeSection).heroOverlayOpacity}
                onChange={e => updateSection(activeSection.id, { heroOverlayOpacity: Number(e.target.value) })} />
              <label htmlFor="ws-hero-overlay-opacity-exact">Exact overlay opacity (0–90%)</label>
              <BoundedNumberInput id="ws-hero-overlay-opacity-exact" min={0} max={90} style={inputStyle}
                ariaLabel="Exact hero image overlay opacity percentage" value={normalizeSectionDesign(activeSection).heroOverlayOpacity}
                onCommit={value => updateSection(activeSection.id, { heroOverlayOpacity: value })} />
              <label htmlFor="ws-hero-image-position">Hero Image Position</label>
              <select id="ws-hero-image-position" style={inputStyle} value={normalizeSectionDesign(activeSection, website.theme.designTokens).heroBackgroundPosition}
                onChange={e => updateSection(activeSection.id, { heroBackgroundPosition: e.target.value })}>
                <option value="center">Center</option><option value="center top">Top</option>
                <option value="center bottom">Bottom</option><option value="left center">Left</option>
                <option value="right center">Right</option><option value="left top">Top left</option>
                <option value="right top">Top right</option><option value="left bottom">Bottom left</option>
                <option value="right bottom">Bottom right</option>
              </select>
            </>}
            {activeSection.type !== "footer" && <>
              <label htmlFor="ws-section-button-text">{["contact", "form"].includes(activeSection.type) ? "Submit Button Text" : "Button Text"}</label>
              <input id="ws-section-button-text" style={inputStyle} value={activeSection.buttonText || ""}
                onChange={e => updateSection(activeSection.id, { buttonText: e.target.value })} />
              {!["contact", "form"].includes(activeSection.type) && <>
                <label htmlFor="ws-section-button-url">Button Link (optional)</label>
                <input id="ws-section-button-url" style={inputStyle} value={activeSection.buttonUrl || ""}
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
              <label htmlFor="ws-section-image-upload">Upload section image</label>
              <input
                id="ws-section-image-upload"
                ref={imageRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={uploadImage}
                style={{ ...inputStyle, padding: 10, background: "#fff", border: "1px solid #8b5cf6" }}
              />
              <label htmlFor="ws-section-image-url">Image URL (HTTPS)</label>
              <input id="ws-section-image-url" key={activeSection.id + "-image-url-" + (activeSection.type === "hero" ? activeSection.heroBackgroundImage || activeSection.image || "" : activeSection.image || "")} type="url" style={inputStyle}
                defaultValue={activeSection.type === "hero" ? activeSection.heroBackgroundImage || activeSection.image || "" : activeSection.image || ""}
                placeholder="https://example.com/your-image.webp"
                onBlur={e => {
                  const safeUrl = safeImageSource(e.target.value);
                  updateSection(activeSection.id, activeSection.type === "hero"
                    ? { heroBackgroundImage: safeUrl, image: safeUrl }
                    : { image: safeUrl });
                  if (e.target.value && !safeUrl) setMessage("Please use a valid HTTPS image URL or upload an image file.");
                }} />
              <small style={{ color: "#6b7280" }}>Paste a direct HTTPS image link, or upload an image file above.</small>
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
                <label htmlFor="ws-section-image-alt">Image Alt Text (Accessibility)</label>
                <input id="ws-section-image-alt" style={inputStyle} value={activeSection.imageAlt || ""}
                  onChange={e => updateSection(activeSection.id, { imageAlt: e.target.value.slice(0, 300) })}
                  placeholder="Describe what this image shows" />
                <small style={{ color: "#6b7280" }}>Describe the image for screen readers and accessibility.</small>
              </>}
              {imageStatus === "checking" && <p style={{ fontSize: 12, color: "#64748b" }}>Checking image load...</p>}
              {imageStatus === "ready" && <p role="status" style={{ fontSize: 12, color: "#16a34a" }}>Image loaded successfully.</p>}
              {imageStatus === "error" && <p role="alert" style={{ fontSize: 12, color: "#dc2626" }}>Image could not load. Please choose another image.</p>}
              <small style={{ color: "#6b7280" }}>PNG, JPG, WebP or GIF · Original file up to 5 MB; optimized output up to 300 KB</small>
            </div>
            <div style={{ margin: "14px 0", padding: 14, border: "1px solid #64748b", borderRadius: 12, background: "rgba(15,23,42,.55)" }}>
              <h4>Section Icon</h4>
              <p style={{ margin: "0 0 10px", fontSize: 12 }}>Upload a small PNG, JPG, WebP or GIF icon, or paste a direct HTTPS icon URL.</p>
              <input ref={iconRef} type="file" aria-label="Upload section icon" accept="image/png,image/jpeg,image/webp,image/gif" style={{ ...inputStyle, padding: 9 }} onChange={uploadIcon} />
              <label htmlFor="ws-section-icon-url">Icon URL (HTTPS)</label>
              <input id="ws-section-icon-url" type="url" style={inputStyle} key={activeSection.id + "-icon-url-" + (activeSection.iconImage || "")}
                defaultValue={activeSection.iconImage?.startsWith("https://") ? activeSection.iconImage : ""}
                placeholder="https://example.com/icon.webp"
                onBlur={e => {
                  const safeUrl = safeImageSource(e.target.value);
                  updateSection(activeSection.id, { iconImage: safeUrl });
                  if (e.target.value && !safeUrl) setMessage("Please use a valid HTTPS icon URL or upload an icon file.");
                }} />
              {activeSection.iconImage && <>
                <img src={activeSection.iconImage} alt="Selected icon preview" style={{ width: 54, height: 54, objectFit: "contain", margin: "8px 0" }} />
                <button type="button" style={buttonStyle} onClick={() => updateSection(activeSection.id, { iconImage: "" })}>Remove Icon</button>
              </>}
              <small>Icon uploads are limited to 120 KB and share the project's 900 KB embedded-image budget.</small>
            </div>
            <div style={{ margin: "14px 0", padding: 14, border: "1px solid #64748b", borderRadius: 12, background: "rgba(15,23,42,.55)" }}>
              <h4>Video & Audio Media</h4>
              <label htmlFor="ws-section-video-url">Video URL (HTTPS)</label>
              <input id="ws-section-video-url" type="url" style={inputStyle} key={activeSection.id + "-video-url-" + (activeSection.videoUrl || "")}
                defaultValue={activeSection.videoUrl || ""} placeholder="https://example.com/video.mp4"
                onBlur={event => {
                  const safeUrl = safeVideoUrl(event.target.value);
                  updateSection(activeSection.id, { videoUrl: safeUrl });
                  if (event.target.value && !safeUrl) setMessage("Use an HTTPS video URL ending in .mp4, .webm, .ogv, .mov or .m4v without credentials.", "warning");
                }} />
              {activeSection.videoUrl && <>
                <video controls playsInline preload="none" referrerPolicy="no-referrer" poster={safeImageSource(activeSection.image || activeSection.heroBackgroundImage) || undefined}
                  aria-label={activeSection.videoCaption || activeSection.title || "Section video"}
                  style={{ display: "block", width: "100%", maxHeight: 240, margin: "8px 0", borderRadius: 8 }}>
                  <source src={activeSection.videoUrl} />
                  {activeSection.videoCaptionsUrl && <track kind="captions" src={activeSection.videoCaptionsUrl} srcLang={activeSection.videoCaptionsLanguage || "en"} label="Captions" default />}
                  Your browser does not support HTML video.
                </video>
                <label htmlFor="ws-section-video-caption">Video caption / description</label>
                <input id="ws-section-video-caption" style={inputStyle} maxLength={300} value={activeSection.videoCaption || ""}
                  onChange={event => updateSection(activeSection.id, { videoCaption: event.target.value.slice(0, 300) })} />
                <label htmlFor="ws-section-video-captions-url">Captions file URL (WebVTT .vtt, HTTPS)</label>
                <input id="ws-section-video-captions-url" type="url" style={inputStyle} key={activeSection.id + "-video-captions-" + (activeSection.videoCaptionsUrl || "")}
                  defaultValue={activeSection.videoCaptionsUrl || ""} placeholder="https://example.com/captions-en.vtt"
                  onBlur={event => {
                    const safeUrl = safeVideoCaptionsUrl(event.target.value);
                    updateSection(activeSection.id, { videoCaptionsUrl: safeUrl });
                    if (event.target.value && !safeUrl) setMessage("Use a valid HTTPS WebVTT (.vtt) captions URL.", "warning");
                  }} />
                <label htmlFor="ws-section-video-captions-language">Captions language (BCP 47)</label>
                <input id="ws-section-video-captions-language" style={inputStyle} maxLength={12}
                  value={activeSection.videoCaptionsLanguage || "en"}
                  onChange={event => updateSection(activeSection.id, { videoCaptionsLanguage: event.target.value.slice(0, 12) })} />
                <label htmlFor="ws-section-video-transcript">Video transcript (optional)</label>
                <textarea id="ws-section-video-transcript" rows={5} maxLength={10000} style={inputStyle}
                  value={activeSection.videoTranscript || ""}
                  onChange={event => updateSection(activeSection.id, { videoTranscript: event.target.value.slice(0, 10000) })}
                  placeholder="Add a text transcript of the spoken video content." />
                <button type="button" style={buttonStyle} onClick={() => updateSection(activeSection.id, { videoUrl: "", videoCaption: "", videoTranscript: "", videoCaptionsUrl: "", videoCaptionsLanguage: "en" })}>Remove Video</button>
              </>}
              <label htmlFor="ws-section-audio-url">Audio URL (HTTPS)</label>
              <input id="ws-section-audio-url" type="url" style={inputStyle} key={activeSection.id + "-audio-url-" + (activeSection.audioUrl || "")}
                defaultValue={activeSection.audioUrl || ""} placeholder="https://example.com/audio.mp3"
                onBlur={event => {
                  const safeUrl = safeAudioUrl(event.target.value);
                  updateSection(activeSection.id, { audioUrl: safeUrl });
                  if (event.target.value && !safeUrl) setMessage("Use an HTTPS audio URL ending in .mp3, .m4a, .aac, .wav, .ogg, .oga, .opus or .flac without credentials.", "warning");
                }} />
              {activeSection.audioUrl && <>
                <audio controls preload="none" referrerPolicy="no-referrer" src={activeSection.audioUrl} aria-label={activeSection.audioCaption || activeSection.title || "Section audio"}
                  style={{ display: "block", width: "100%", margin: "8px 0" }}>
                  Your browser does not support HTML audio.
                </audio>
                <label htmlFor="ws-section-audio-caption">Audio caption / description</label>
                <input id="ws-section-audio-caption" style={inputStyle} maxLength={300} value={activeSection.audioCaption || ""}
                  onChange={event => updateSection(activeSection.id, { audioCaption: event.target.value.slice(0, 300) })} />
                <label htmlFor="ws-section-audio-transcript">Audio transcript (recommended)</label>
                <textarea id="ws-section-audio-transcript" rows={5} maxLength={10000} style={inputStyle}
                  value={activeSection.audioTranscript || ""}
                  onChange={event => updateSection(activeSection.id, { audioTranscript: event.target.value.slice(0, 10000) })}
                  placeholder="Add a text transcript so visitors can read the audio content." />
                <button type="button" style={buttonStyle} onClick={() => updateSection(activeSection.id, { audioUrl: "", audioCaption: "", audioTranscript: "" })}>Remove Audio</button>
              </>}
              <small>HTTPS media only. Playback is user-controlled and does not autoplay. Add WebVTT captions for spoken video and a readable transcript for video/audio so visitors who cannot hear the media can still access its content.</small>
            </div>
            <h4>{activeSection.type === "products" ? "Products (Name | Price | Description | Compare-at Price | CTA URL | CTA Label | Image URL)" : activeSection.type === "blog" ? "Articles (Title | Summary | Optional details)" : "Items / Cards"}</h4>
            {["products", "blog"].includes(activeSection.type) && <small style={{ display: "block", marginBottom: 10, color: "#64748b" }}>{activeSection.type === "products" ? "Example: Classic T-Shirt | ₹799 | Soft cotton, available in multiple sizes | ₹999 | https://example.com/product | Buy Now | https://example.com/product.jpg — use an HTTPS image URL." : "Example: How to Start a Blog | A beginner-friendly guide to publishing your first article."}</small>}
            {(activeSection.items || []).map((item, index) => (
              <div key={index} style={{ display: "flex", gap: 5, alignItems: "center" }}>
                <input aria-label={`Item ${index + 1} content`} style={inputStyle} value={item} onChange={e => updateItem(index, e.target.value)} />
                <button type="button" style={buttonStyle} title="Duplicate item" aria-label={`Duplicate item ${index + 1}`} disabled={(activeSection.items || []).length >= 12} onClick={() => duplicateItem(index)}>⧉</button>
                <button type="button" style={buttonStyle} title="Remove item" aria-label={`Remove item ${index + 1}`} onClick={() => updateSection(activeSection.id, { items: activeSection.items.filter((_, i) => i !== index) })}>×</button>
              </div>
            ))}
            <button style={buttonStyle} disabled={(activeSection.items || []).length >= 12} onClick={() => updateSection(activeSection.id, { items: [...(activeSection.items || []), "New item"] })}>+ Add Item</button>
            {(activeSection.items || []).length >= 12 && <small>Maximum 12 items per section.</small>}
          </> : <p>Select a section from the Section Manager to edit it.</p>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowTheme(!showTheme)}>🎨 Theme Settings</button>
          {showTheme && <div style={{ marginTop: 12 }}>
            {["background", "surface", "text", "accent"].map(key => (
              <label key={key} style={{ display: "block", marginBottom: 10 }}>
                {key.toUpperCase()}
                <input type="color" aria-label={`${key} theme color`} value={website.theme[key] || "#ffffff"}
                  onChange={e => updateWebsite({ theme: { ...website.theme, [key]: e.target.value, designTokens: { ...website.theme.designTokens, colors: { ...website.theme.designTokens?.colors, [key]: e.target.value } } } })}
                  style={{ display: "block", width: "100%", height: 38 }} />
              </label>
            ))}
            <label htmlFor="ws-theme-font">Font Family</label>
            <select id="ws-theme-font" style={inputStyle} value={website.theme.font}
              onChange={e => updateWebsite({ theme: { ...website.theme, font: e.target.value } })}>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'Trebuchet MS', sans-serif">Trebuchet</option>
              <option value="Verdana, sans-serif">Verdana</option>
              {(website.customFonts || []).map(font => <option key={font.id} value={`"${font.name}", sans-serif`}>{font.name} (uploaded)</option>)}
            </select>
            <label htmlFor="ws-theme-heading-font">Heading Font</label>
            <select id="ws-theme-heading-font" style={inputStyle} value={website.theme.headingFont || website.theme.font} onChange={e => updateWebsite({ theme: { ...website.theme, headingFont: e.target.value } })}>
              <option value="Arial, sans-serif">Arial</option><option value="Georgia, serif">Georgia</option><option value="'Trebuchet MS', sans-serif">Trebuchet</option><option value="Verdana, sans-serif">Verdana</option>
            </select>
            <label htmlFor="ws-theme-body-font-size">Body Font Size ({website.theme.bodyFontSize || 18}px)</label>
            <input id="ws-theme-body-font-size" type="range" min="14" max="22" value={website.theme.bodyFontSize || 18} onChange={e => updateWebsite({ theme: { ...website.theme, bodyFontSize: Number(e.target.value), designTokens: { ...website.theme.designTokens, typography: { ...website.theme.designTokens?.typography, bodySize: Number(e.target.value) } } } })} style={{ width: "100%" }} />
            <label htmlFor="ws-theme-body-font-size-exact">Exact body font size (14–22 px)</label>
            <BoundedNumberInput id="ws-theme-body-font-size-exact" min={14} max={22} style={inputStyle}
              ariaLabel="Exact body font size in pixels" value={website.theme.bodyFontSize || 18}
              onCommit={value => updateWebsite({ theme: { ...website.theme, bodyFontSize: value, designTokens: { ...website.theme.designTokens, typography: { ...website.theme.designTokens?.typography, bodySize: value } } } })} />
            <label htmlFor="ws-theme-section-spacing">Section Spacing ({website.theme.sectionSpacing || 65}px)</label>
            <input id="ws-theme-section-spacing" type="range" min="32" max="100" step="4" value={website.theme.sectionSpacing || 65} onChange={e => updateWebsite({ theme: { ...website.theme, sectionSpacing: Number(e.target.value), designTokens: { ...website.theme.designTokens, spacing: { ...website.theme.designTokens?.spacing, section: Number(e.target.value) } } } })} style={{ width: "100%" }} />
            <label htmlFor="ws-theme-section-spacing-exact">Exact section spacing (32–100 px)</label>
            <BoundedNumberInput id="ws-theme-section-spacing-exact" min={32} max={100} style={inputStyle}
              ariaLabel="Exact section spacing in pixels" value={website.theme.sectionSpacing || 65}
              onCommit={value => updateWebsite({ theme: { ...website.theme, sectionSpacing: value, designTokens: { ...website.theme.designTokens, spacing: { ...website.theme.designTokens?.spacing, section: value } } } })} />
            <label htmlFor="ws-custom-font-upload">Upload Custom Font (.woff2, .woff, .ttf, .otf)</label>
            <input id="ws-custom-font-upload" ref={customFontRef} type="file" aria-label="Upload custom font" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" style={inputStyle} onChange={uploadCustomFont} />
            {(website.customFonts || []).map(font => <div key={font.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: 8, border: "1px solid #64748b", borderRadius: 8, marginTop: 7 }}>
              <span style={{ fontSize: 12 }}>{font.name}</span>
              <button type="button" style={buttonStyle} onClick={() => {
                const remaining = website.customFonts.filter(item => item.id !== font.id);
                updateWebsite({ customFonts: remaining, theme: { ...website.theme, font: website.theme.font === `"${font.name}", sans-serif` ? "Arial, sans-serif" : website.theme.font } });
              }}>Remove Font</button>
            </div>)}
            <small>Upload up to 4 custom fonts. Each file is limited to 120 KB; total embedded font data is limited to 360 KB.</small>
            <hr />
            <h4>Header Settings</h4>
            <label htmlFor="ws-header-brand-text">Header Brand / Logo Text</label>
            <input id="ws-header-brand-text" style={inputStyle} maxLength={100} value={website.header?.brandText || website.name}
              onChange={e => updateWebsite({ header: { ...(website.header || {}), brandText: e.target.value } })} />
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={website.header?.showBrand !== false}
                onChange={e => updateWebsite({ header: { ...(website.header || {}), showBrand: e.target.checked } })} />
              Show brand text
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={website.header?.showNavigation !== false}
                onChange={e => updateWebsite({ header: { ...(website.header || {}), showNavigation: e.target.checked } })} />
              Show page navigation
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={website.header?.sticky === true}
                onChange={e => updateWebsite({ header: { ...(website.header || {}), sticky: e.target.checked } })} />
              Keep header visible while scrolling
            </label>
            <hr />
            <h4>Footer Settings</h4>
            <label htmlFor="ws-footer-text">Footer Text</label>
            <textarea id="ws-footer-text" style={inputStyle} maxLength={300} value={website.footer?.text ?? ""}
              onChange={e => updateWebsite({ footer: { ...(website.footer || {}), text: e.target.value } })} />
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={website.footer?.show !== false}
                onChange={e => updateWebsite({ footer: { ...(website.footer || {}), show: e.target.checked } })} />
              Show site footer
            </label>
          </div>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowIntegrations(!showIntegrations)}>🔌 Database & API Integrations</button>
          {showIntegrations && <div style={{ marginTop: 12 }}>
            <h4>Supabase Database</h4>
            <label htmlFor="ws-supabase-url">Supabase Project URL</label>
            <input id="ws-supabase-url" style={inputStyle} type="url" placeholder="https://your-project.supabase.co"
              value={website.integrations?.supabase?.url || ""}
              onChange={e => updateWebsite({ integrations: {
                ...(website.integrations || {}),
                supabase: { ...(website.integrations?.supabase || {}), url: e.target.value }
              } })} />
            <label htmlFor="ws-supabase-anon-key">Supabase Publishable / Anon Key</label>
            <textarea id="ws-supabase-anon-key" style={inputStyle} rows={3} placeholder="sb_publishable_... or legacy anon JWT"
              value={website.integrations?.supabase?.anonKey || ""}
              onChange={e => updateWebsite({ integrations: {
                ...(website.integrations || {}),
                supabase: { ...(website.integrations?.supabase || {}), anonKey: e.target.value }
              } })} />
            <p style={{ fontSize: 12, opacity: 0.85 }}>This key is public by design and will be included in exported website code. Enable Supabase Row Level Security (RLS) and write strict policies for every exposed table. Never enter a service_role key or database password here.</p>
            <h4>Public REST API</h4>
            <label htmlFor="ws-rest-api-base-url">HTTPS API Base URL</label>
            <input id="ws-rest-api-base-url" style={inputStyle} type="url" placeholder="https://api.example.com/v1"
              value={website.integrations?.rest?.baseUrl || ""}
              onChange={e => updateWebsite({ integrations: {
                ...(website.integrations || {}),
                rest: { ...(website.integrations?.rest || {}), baseUrl: e.target.value }
              } })} />
            <p style={{ fontSize: 12, opacity: 0.85 }}>The exported site exposes <code>window.acuApiRequest(path, options)</code> for this HTTPS origin. The API must allow browser CORS requests. Configure private API credentials on your own server/Worker; do not put secret keys in Website Studio or custom JavaScript.</p>
            <button style={buttonStyle} onClick={() => {
              const example = website.integrations?.supabase?.url && website.integrations?.supabase?.anonKey
                ? "await window.acuSupabaseReady;\nconst { data, error } = await window.acuSupabase.from('your_table').select('*');\nif (error) throw error;\nconsole.log(data);"
                : "const data = await window.acuApiRequest('/your-endpoint');\nconsole.log(data);";
              updateWebsite({ customCode: { ...(website.customCode || {}), js: [website.customCode?.js || "", example].filter(Boolean).join("\n\n") } });
              setShowCode(true);
              setMessage("Integration example added to Custom JavaScript. Replace the example table or endpoint before publishing.");
            }}>Insert JavaScript Example</button>
          </div>}
          <hr />
          <button style={buttonStyle} onClick={() => setShowSEO(!showSEO)}>🔎 SEO Settings</button>
          {showSEO && <div style={{ marginTop: 12 }}>
            <label htmlFor="ws-site-seo-title">SEO Title</label>
            <input id="ws-site-seo-title" style={inputStyle} value={website.seo.title}
              onChange={e => updateWebsite({ seo: { ...website.seo, title: e.target.value } })} />
            <label htmlFor="ws-site-seo-description">SEO Description</label>
            <textarea id="ws-site-seo-description" style={inputStyle} value={website.seo.description}
              onChange={e => updateWebsite({ seo: { ...website.seo, description: e.target.value } })} />
            <label htmlFor="ws-site-favicon-url">Favicon URL (browser tab icon)</label>
            <input id="ws-site-favicon-url" style={inputStyle} type="url" value={website.seo.faviconUrl || ""}
              onChange={e => updateWebsite({ seo: { ...website.seo, faviconUrl: e.target.value.slice(0, 2048) } })}
              placeholder="https://example.com/favicon.png" />
            <small>Use an HTTPS image URL. It will appear as the browser tab icon on every page.</small>
            <label htmlFor="ws-site-language">Website Language</label>
            <select id="ws-site-language" style={inputStyle} value={website.seo.language || "en"}
              onChange={e => updateWebsite({ seo: { ...website.seo, language: e.target.value } })}>
              {WEBSITE_LANGUAGES.map(language => <option key={language.value} value={language.value}>{language.label}</option>)}
            </select>
          </div>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowCode(!showCode)}>{"</>"} Advanced Code Editor</button>
          {showCode && <div style={{ marginTop: 12 }}>
            <p id="ws-code-editor-help" style={{ fontSize: 13 }}>Custom HTML is safety-filtered and custom CSS is shown in the rendered preview. Custom JavaScript is included in the published/exported website but is not executed in preview. React JSX is exported separately as Vite starter source and is not rendered in this preview. These are plain-text code editors; advanced syntax tooling is not included.</p>
            <label htmlFor="ws-custom-html">Custom HTML</label>
            <textarea id="ws-custom-html" aria-describedby="ws-code-editor-help" spellCheck={false}
              autoCapitalize="off" autoCorrect="off"
              style={{ ...inputStyle, minHeight: 180, fontFamily: "monospace" }}
              value={website.customCode?.html || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), html: e.target.value } })}
              placeholder="<section><h2>My custom section</h2></section>" />
            <label htmlFor="ws-custom-css">Custom CSS</label>
            <textarea id="ws-custom-css" aria-describedby="ws-code-editor-help" spellCheck={false}
              autoCapitalize="off" autoCorrect="off"
              style={{ ...inputStyle, minHeight: 160, fontFamily: "monospace" }}
              value={website.customCode?.css || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), css: e.target.value } })}
              placeholder=".my-section { padding: 40px; }" />
            <label htmlFor="ws-custom-js">Custom JavaScript</label>
            <textarea id="ws-custom-js" aria-describedby="ws-code-editor-help" spellCheck={false}
              autoCapitalize="off" autoCorrect="off"
              style={{ ...inputStyle, minHeight: 160, fontFamily: "monospace" }}
              value={website.customCode?.js || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), js: e.target.value } })}
              placeholder="document.addEventListener('DOMContentLoaded', () => { console.log('Website ready'); });" />
            <label htmlFor="ws-custom-react">React Component (JSX)</label>
            <textarea id="ws-custom-react" aria-describedby="ws-code-editor-help" spellCheck={false}
              autoCapitalize="off" autoCorrect="off"
              style={{ ...inputStyle, minHeight: 180, fontFamily: "monospace" }}
              value={website.customCode?.react || ""}
              onChange={e => updateWebsite({ customCode: { ...(website.customCode || {}), react: e.target.value } })}
              placeholder="export default function App() { return <main><h1>Hello world</h1></main>; }" />
          </div>}
        </div>
      </div>

      <div className="studio-preview-panel" style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, marginTop: 18 }}>
        <div className="ws-preview-heading" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
          <div><span className="ws-studio-eyebrow">REAL-TIME RESPONSIVE PREVIEW</span><h3 style={{ margin: "5px 0 0", flex: 1 }}>Live Website Preview</h3></div>
          <button type="button" style={{ ...buttonStyle, background: previewMode === "visual" ? "#ede9fe" : "#fff" }}
            aria-pressed={previewMode === "visual"}
            onClick={() => setPreviewMode("visual")}>Visual Editor</button>
          <button type="button" style={{ ...buttonStyle, background: previewMode === "rendered" ? "#ede9fe" : "#fff" }}
            aria-pressed={previewMode === "rendered"}
            onClick={() => setPreviewMode("rendered")}>Rendered Website</button>
          <div role="group" aria-label="Preview device size" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["desktop", "tablet", "mobile"].map(size => (
              <button type="button" key={size} style={{ ...buttonStyle, background: device === size ? "#ede9fe" : "#fff" }}
                aria-pressed={device === size}
                onClick={() => setDevice(size)}>{size}</button>
            ))}
          </div>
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
            ref={previewFrameRef}
            title="Rendered website preview"
            sandbox="allow-scripts"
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
          Preview mode: select a page or section to edit. Rendered preview safety-filters custom HTML and disables form submissions, custom JavaScript, external scripts and live API/auth integrations. External images, fonts and CSS resources may still load. Published/exported sites may run reviewed custom code and use configured integrations. Export ZIP creates standalone HTML pages and shared navigation.
        </p>
      </div>
    </div>
  );
}
