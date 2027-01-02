import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWebsitePages, WEBSITE_SECTION_TYPES, slugifyPortablePath, uniqueWebsitePageSlug } from "../src/studio/website-normalization.js";
import { safeVideoUrl, safeAudioUrl, safeVideoCaptionsUrl } from "../src/studio/media-library.js";

let idCounter = 0;
const helpers = {
  nextId: () => `generated-${++idCounter}`,
  slugify: value => String(value || "page").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page",
  safeLinkTarget: (value, fallback = "") => /^https:\/\//i.test(String(value || "")) ? value : fallback,
  safeImageSource: value => /^https:\/\//i.test(String(value || "")) ? value : "",
  safeVideoUrl,
  safeAudioUrl,
  safeVideoCaptionsUrl,
  normalizeSectionDesign: section => ({
    backgroundColor: /^#[0-9a-f]{6}$/i.test(section.backgroundColor || "") ? section.backgroundColor : undefined
  })
};

test("Website Studio exposes each supported section type exactly once", () => {
  assert.equal(new Set(WEBSITE_SECTION_TYPES).size, WEBSITE_SECTION_TYPES.length);
  assert.ok(WEBSITE_SECTION_TYPES.includes("products"));
  assert.ok(WEBSITE_SECTION_TYPES.includes("blog"));
});

test("normalization ignores malformed pages and sections without throwing", () => {
  const pages = normalizeWebsitePages([
    null,
    "not a page",
    [],
    { title: "Home", sections: [null, "bad", [], { type: "hero", title: "Welcome" }] }
  ], helpers);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].slug, "index");
  assert.equal(pages[0].sections.length, 1);
  assert.equal(pages[0].sections[0].type, "hero");
});

test("normalization caps pages and sections and creates unique slugs and IDs", () => {
  const source = Array.from({ length: 10 }, (_, index) => ({
    id: "duplicate-id",
    title: `Page ${index + 1}`,
    slug: index === 0 ? "index" : "same",
    sections: Array.from({ length: 25 }, (_, sectionIndex) => ({
      id: "duplicate-section",
      type: "unknown",
      title: "x".repeat(200),
      items: ["ok", 2, { unsafe: true }, false]
    }))
  }));
  const pages = normalizeWebsitePages(source, helpers);
  assert.equal(pages.length, 8);
  assert.deepEqual(pages.map(page => page.slug), [
    "index", "same", "same-2", "same-3", "same-4", "same-5", "same-6", "same-7"
  ]);
  assert.equal(new Set(pages.map(page => page.id)).size, 8);
  assert.equal(pages[0].sections.length, 20);
  assert.equal(new Set(pages[0].sections.map(section => section.id)).size, 20);
  assert.equal(pages[0].sections[0].type, "about");
  assert.equal(pages[0].sections[0].title.length, 150);
  assert.deepEqual(pages[0].sections[0].items, ["ok", "2"]);
});

test("normalization preserves valid design, CTA and HTTPS image values only", () => {
  const [page] = normalizeWebsitePages([{
    title: "Home",
    sections: [{
      type: "hero",
      buttonUrl: "https://example.com",
      image: "https://cdn.example.com/hero.webp",
      iconImage: "javascript:alert(1)",
      heroBackgroundImage: "http://example.com/bg.webp",
      backgroundColor: "#123456"
    }]
  }], helpers);
  assert.equal(page.sections[0].buttonUrl, "https://example.com");
  assert.equal(page.sections[0].image, "https://cdn.example.com/hero.webp");
  assert.equal(page.sections[0].iconImage, "");
  assert.equal(page.sections[0].heroBackgroundImage, "");
  assert.equal(page.sections[0].backgroundColor, "#123456");
});

test("page-level social share images accept HTTPS sources only", () => {
  const [page] = normalizeWebsitePages([{
    title: "About",
    socialImageUrl: "https://cdn.example.com/about-share.png",
    sections: []
  }], helpers);
  assert.equal(page.socialImageUrl, "https://cdn.example.com/about-share.png");
  const [unsafe] = normalizeWebsitePages([{
    title: "Unsafe",
    socialImageUrl: "javascript:alert(1)",
    sections: []
  }], helpers);
  assert.equal(unsafe.socialImageUrl, "");
});

test("page indexing preference is normalized to an explicit boolean", () => {
  const [hidden, visible] = normalizeWebsitePages([
    { title: "Private thank you", noIndex: true, sections: [] },
    { title: "Public home", noIndex: "true", sections: [] }
  ], helpers);
  assert.equal(hidden.noIndex, true);
  assert.equal(visible.noIndex, false);
});


test("page and section ID collisions use bounded deterministic suffixes", () => {
  const pages = normalizeWebsitePages([{
    id: "shared",
    title: "Home",
    sections: [{ id: "shared", type: "hero" }, { id: "shared", type: "about" }]
  }], { ...helpers, nextId: () => "shared" });
  assert.deepEqual(
    [pages[0].id, ...pages[0].sections.map(section => section.id)],
    ["shared-3", "shared", "shared-2"]
  );
});

test("repeated generated page and section IDs cannot cause an infinite retry loop", () => {
  const pages = normalizeWebsitePages([{
    title: "Home",
    sections: [{ type: "hero" }, { type: "about" }]
  }], { ...helpers, nextId: () => "repeat-id" });
  assert.deepEqual(
    [pages[0].id, ...pages[0].sections.map(section => section.id)],
    ["repeat-id-3", "repeat-id", "repeat-id-2"]
  );
});

test("unsafe generated page or section IDs are rejected", () => {
  assert.throws(() => normalizeWebsitePages([{
    title: "Home", sections: []
  }], { ...helpers, nextId: () => "../unsafe" }), /safe ID/);
});


test("portable website paths avoid Windows-reserved file stems", () => {
  for (const reserved of ["CON", "PRN", "AUX", "NUL", "COM1", "COM9", "LPT1", "LPT9"]) {
    assert.equal(slugifyPortablePath(reserved), reserved.toLowerCase() + "-page");
  }
  assert.equal(slugifyPortablePath("About Us"), "about-us");
});

test("normalized page slugs stay extractable on Windows", () => {
  const pages = normalizeWebsitePages([
    { title: "Home", slug: "index", sections: [] },
    { title: "System", slug: "CON", sections: [] },
    { title: "Printer", slug: "LPT1", sections: [] }
  ], { ...helpers, slugify: slugifyPortablePath });
  assert.deepEqual(pages.map(page => page.slug), ["index", "con-page", "lpt1-page"]);
});


test("portable website page paths stay within bounded filename length", () => {
  const slug = slugifyPortablePath("very-long-page-name-".repeat(30));
  assert.equal(slug.length, 64);
  assert.match(slug, /^[a-z0-9-]+$/);
});


test("section normalization accepts safe HTTPS video/audio URLs and bounds captions", () => {
  const [page] = normalizeWebsitePages([{
    title: "Home",
    sections: [{
      type: "about",
      videoUrl: "https://cdn.example.test/demo.mp4",
      audioUrl: "https://cdn.example.test/guide.mp3",
      videoCaptionsUrl: "https://cdn.example.test/captions-en.vtt",
      videoCaptionsLanguage: "en-US",
      videoCaption: "V".repeat(400),
      audioCaption: "Listen"
    }, {
      type: "about",
      videoUrl: "http://cdn.example.test/insecure.mp4",
      audioUrl: "https://user:pass@cdn.example.test/private.mp3"
    }]
  }], helpers);
  assert.equal(page.sections[0].videoUrl, "https://cdn.example.test/demo.mp4");
  assert.equal(page.sections[0].audioUrl, "https://cdn.example.test/guide.mp3");
  assert.equal(page.sections[0].videoCaptionsUrl, "https://cdn.example.test/captions-en.vtt");
  assert.equal(page.sections[0].videoCaptionsLanguage, "en-US");
  assert.equal(page.sections[0].videoCaption.length, 300);
  assert.equal(page.sections[0].audioCaption, "Listen");
  assert.equal(page.sections[1].videoUrl, "");
  assert.equal(page.sections[1].audioUrl, "");
});


test("unique page slugs skip existing suffixes and preserve route-safe reserved-name handling", () => {
  const pages = [
    { id: "home", slug: "index" },
    { id: "about", slug: "about" },
    { id: "about-copy", slug: "about-2" }
  ];
  assert.equal(uniqueWebsitePageSlug("About", pages), "about-3");
  assert.equal(uniqueWebsitePageSlug("About", pages, "about"), "about");
  assert.equal(uniqueWebsitePageSlug("index", []), "page");
  assert.equal(uniqueWebsitePageSlug("CON", []), "con-page");
  assert.equal(uniqueWebsitePageSlug("../About?team", []), "about-team");
});

test("duplicate long page slugs remain unique, bounded and portable after suffixing", () => {
  const longSlug = "a".repeat(64);
  const pages = normalizeWebsitePages([
    { id: "home", title: "Home", slug: "index", sections: [] },
    { id: "long-1", title: "Long one", slug: longSlug, sections: [] },
    { id: "long-2", title: "Long two", slug: longSlug, sections: [] },
    { id: "long-3", title: "Long three", slug: longSlug, sections: [] },
    { id: "long-4", title: "Long four", slug: longSlug, sections: [] }
  ], helpers);
  const slugs = pages.map(page => page.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs.slice(1)) {
    assert.ok(slug.length <= 64, slug);
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, slug);
    assert.equal(slugifyPortablePath(slug), slug);
  }
  assert.deepEqual(slugs.slice(1).map(slug => slug.length), [64, 64, 64, 64]);
});


test("page normalization preserves bounded imported page HTML and CSS independently", () => {
  const pages = normalizeWebsitePages([
    { id: "home", title: "Home", slug: "index", customHTML: "<h1>Home</h1>", customCSS: "h1{color:red}", sections: [] },
    { id: "about", title: "About", slug: "about", customHTML: "<h1>About</h1>", customCSS: "h1{color:blue}", sections: [] }
  ], helpers);
  assert.equal(pages[0].customHTML, "<h1>Home</h1>");
  assert.equal(pages[0].customCSS, "h1{color:red}");
  assert.equal(pages[1].customHTML, "<h1>About</h1>");
  assert.equal(pages[1].customCSS, "h1{color:blue}");
  const bounded = normalizeWebsitePages([{
    id: "bounded", title: "Bounded", slug: "index",
    customHTML: "x".repeat(100001), customCSS: "y".repeat(100001), sections: []
  }], helpers)[0];
  assert.equal(bounded.customHTML.length, 100000);
  assert.equal(bounded.customCSS.length, 100000);
});
