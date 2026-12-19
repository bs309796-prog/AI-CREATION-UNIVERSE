import test from "node:test";
import assert from "node:assert/strict";
import { getWebsitePageFileName, getWebsitePageHref, getWebsitePageSitemapPath } from "../src/studio/website-routing.js";

test("home and secondary pages share consistent HTML navigation and sitemap routes", () => {
  assert.equal(getWebsitePageFileName("index"), "index.html");
  assert.equal(getWebsitePageHref("index"), "./index.html");
  assert.equal(getWebsitePageSitemapPath("index"), "/");
  assert.equal(getWebsitePageFileName("about-us"), "about-us.html");
  assert.equal(getWebsitePageHref("about-us"), "./about-us.html");
  assert.equal(getWebsitePageSitemapPath("about-us"), "/about-us.html");
});

test("every generated internal navigation href resolves to a generated page file", () => {
  const pages = [
    { slug: "index" },
    { slug: "about-us" },
    { slug: "contact-us" },
    { slug: "services-2" }
  ];
  const generatedFiles = new Set(pages.map(page => getWebsitePageFileName(page.slug)));
  const navigationTargets = pages.map(page => getWebsitePageHref(page.slug).slice(2));
  assert.equal(new Set(generatedFiles).size, pages.length);
  for (const target of navigationTargets) assert.ok(generatedFiles.has(target), target);
});

test("route helpers canonicalize unsafe and reserved stems consistently", () => {
  assert.equal(getWebsitePageFileName("../About Team"), "about-team.html");
  assert.equal(getWebsitePageHref("CON"), "./con-page.html");
  assert.equal(getWebsitePageSitemapPath("LPT1"), "/lpt1-page.html");
});
