import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

const panels = [
  ["Theme Settings", "ws-theme-settings", "Theme settings"],
  ["Database & API Integrations", "ws-integration-settings", "Database and API integrations"],
  ["SEO Settings", "ws-seo-settings", "SEO settings"],
  ["Advanced Code Editor", "ws-advanced-code", "Advanced code editor"]
];

test("editor disclosure controls expose their expanded state and target region", () => {
  for (const [label, id, regionLabel] of panels) {
    assert.match(source, new RegExp('aria-expanded=\\{show(?:Theme|Integrations|SEO|Code)\\}[^>]*aria-controls="' + id + '"'), label);
    assert.ok(source.includes('id="' + id + '"'), label + " region id");
    assert.ok(source.includes('aria-label="' + regionLabel + '"'), label + " accessible region name");
  }
});

test("mobile editor controls retain usable touch targets and prevent horizontal overflow", () => {
  assert.match(source, /button\\s*\\{[^}]*min-height:\\s*44px/s);
  assert.match(source, /input, \\.website-studio-workspace textarea, \\.website-studio-workspace select \\{[^}]*max-width:\\s*100%/s);
  assert.match(source, /\\.studio-accordion-content \\{[^}]*min-width:\\s*0/);
  assert.match(source, /@media \\(max-width:\\s*900px\\)/);
});
