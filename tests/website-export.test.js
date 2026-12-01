import test from "node:test";
import assert from "node:assert/strict";
import { getWebsiteExportPageFilename, getWebsiteExportPageLinks } from "../src/studio/website-export.js";

test("export keeps the first page as index.html and gives other pages their matching HTML filenames", () => {
  const pages = [
    { id: "home", title: "Home", slug: "index" },
    { id: "about", title: "About", slug: "about" },
    { id: "our-work", title: "Our Work", slug: "our-work" }
  ];
  assert.deepEqual(pages.map(getWebsiteExportPageFilename), [
    "index.html", "about.html", "our-work.html"
  ]);
});

test("export filenames cannot escape the extracted website folder", () => {
  const pages = [
    { slug: "../../private" },
    { slug: "index" },
    { slug: " Café & Tea " },
    { slug: "" }
  ];
  assert.deepEqual(pages.map(getWebsiteExportPageFilename), [
    "private.html", "page.html", "caf-tea.html", "page.html"
  ]);
  for (const filename of pages.map(getWebsiteExportPageFilename)) {
    assert.equal(filename.includes("/"), false);
    assert.equal(filename.includes("\\\\"), false);
    assert.match(filename, /^[a-z0-9-]+\\.html$/);
  }
});

test("start-page links use the same exact filenames as ZIP page entries", () => {
  const pages = [
    { id: "home", title: "Home", slug: "index" },
    { id: "contact", title: "Contact", slug: "contact-us" }
  ];
  assert.deepEqual(getWebsiteExportPageLinks(pages), [
    { pageId: "home", title: "Home", filename: "index.html" },
    { pageId: "contact", title: "Contact", filename: "contact-us.html" }
  ]);
});

test("empty or invalid page collections produce no start-page links", () => {
  assert.deepEqual(getWebsiteExportPageLinks(null), []);
  assert.deepEqual(getWebsiteExportPageLinks([]), []);
});
