import test from "node:test";
import assert from "node:assert/strict";
import { buildWebsiteStructuredData } from "../src/studio/structured-data.js";

test("builds WebSite and WebPage metadata linked by stable IDs", () => {
  const raw = buildWebsiteStructuredData({
    websiteName: "ACU Studio",
    websiteDescription: "Create a site",
    websiteUrl: "https://example.com",
    pageName: "About",
    pageDescription: "About this site",
    pageUrl: "https://example.com/about.html",
    language: "en"
  });
  const data = JSON.parse(raw);
  assert.equal(data.length, 2);
  assert.equal(data[0]["@type"], "WebSite");
  assert.equal(data[1]["@type"], "WebPage");
  assert.equal(data[1].isPartOf["@id"], data[0]["@id"]);
  assert.equal(data[1].url, "https://example.com/about.html");
});

test("escapes script-breaking characters in JSON-LD output", () => {
  const raw = buildWebsiteStructuredData({
    websiteName: "</script><script>alert(1)</script>",
    websiteUrl: "https://example.com",
    pageUrl: "https://example.com/",
    pageName: "Safe"
  });
  assert.equal(raw.includes("</script>"), false);
  assert.equal(raw.includes("<script"), false);
  const parsed = JSON.parse(raw);
  assert.equal(parsed[0].name, "</script><script>alert(1)</script>");
});

test("omits structured data for invalid or non-HTTP canonical URLs", () => {
  assert.equal(buildWebsiteStructuredData({ websiteUrl: "not-a-url", pageUrl: "https://example.com" }), "");
  assert.equal(buildWebsiteStructuredData({ websiteUrl: "https://example.com", pageUrl: "javascript:alert(1)" }), "");
});

test("bounds metadata strings and provides a language fallback", () => {
  const raw = buildWebsiteStructuredData({
    websiteName: "A".repeat(700),
    websiteUrl: "https://example.com",
    pageUrl: "https://example.com/",
    pageName: "Home"
  });
  const data = JSON.parse(raw);
  assert.equal(data[0].name.length, 500);
  assert.equal(data[0].inLanguage, "en");
});
