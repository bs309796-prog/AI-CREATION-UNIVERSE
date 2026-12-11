import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Live editor visible labels target their corresponding controls", () => {
  const pairs = [
    ["ws-website-name", "Website Name"], ["ws-page-name", "Page Name"],
    ["ws-page-slug", "Page URL Slug"], ["ws-page-seo-title", "Page SEO Title (optional)"],
    ["ws-page-seo-description", "Page SEO Description (optional)"],
    ["ws-page-social-image", "Social Share Image URL (Open Graph / WhatsApp)"],
    ["ws-section-type", "Section Type"], ["ws-section-title", "Heading / Title"],
    ["ws-section-subtitle", "Subtitle"], ["ws-section-content", "Content"],
    ["ws-section-background", "Section Background Color"], ["ws-section-text-color", "Section Text Color"],
    ["ws-section-text-align", "Text Alignment"], ["ws-section-shadow", "Section Shadow"],
    ["ws-hero-image-position", "Hero Image Position"], ["ws-section-image-url", "Image URL (HTTPS)"],
    ["ws-section-image-alt", "Image Alt Text (Accessibility)"], ["ws-section-icon-url", "Icon URL (HTTPS)"],
    ["ws-theme-font", "Font Family"], ["ws-theme-heading-font", "Heading Font"]
  ];
  for (const [id, label] of pairs) {
    assert.ok(source.includes('<label htmlFor="' + id + '">' + label + '</label>'), "label " + id);
    assert.ok(source.includes('id="' + id + '"'), "control " + id);
  }
});

test("Live editor label IDs are unique", () => {
  const ids = [...source.matchAll(/id="(ws-[^"]+)"/g)].map(match => match[1]);
  for (const id of ids) assert.equal(ids.filter(value => value === id).length, 1, "duplicate id " + id);
});
