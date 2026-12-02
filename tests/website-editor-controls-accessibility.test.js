import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio generation and section controls have programmatic labels", () => {
  const controlIds = [
    "ws-project-name",
    "ws-generation-prompt",
    "ws-add-section-type",
    "ws-section-padding-y",
    "ws-section-corner-radius",
    "ws-hero-overlay-opacity",
    "ws-section-button-text",
    "ws-section-button-url",
    "ws-section-image-upload",
    "ws-template-select",
    "ws-reusable-component-name",
    "ws-theme-body-font-size",
    "ws-theme-section-spacing",
    "ws-header-brand-text",
    "ws-footer-text",
    "ws-supabase-url",
    "ws-supabase-anon-key",
    "ws-rest-api-base-url",
    "ws-site-seo-title",
    "ws-site-seo-description",
    "ws-site-favicon-url",
    "ws-site-language",
    "ws-custom-font-upload"
  ];

  for (const id of controlIds) {
    assert.match(source, new RegExp('htmlFor="' + id + '"'), id + " must have a matching visible label");
    assert.match(source, new RegExp('id="' + id + '"'), id + " control must expose the matching id");
  }
});

test("dynamic section item fields have unique, descriptive accessible names", () => {
  assert.match(source, /aria-label=\{\x60Item \$\{index \+ 1\} content\x60\}/);\n  assert.match(source, /aria-label=\{\x60\$\{key\} theme color\x60\}/);\n  assert.match(source, /aria-label="Hide this page from search engine indexing"/);
});

test("advanced code fields retain label, help and mobile keyboard protections", () => {
  for (const id of ["ws-custom-html", "ws-custom-css", "ws-custom-js", "ws-custom-react"]) {
    assert.match(source, new RegExp('htmlFor="' + id + '"'));
    assert.match(source, new RegExp('id="' + id + '" aria-describedby="ws-code-editor-help" spellCheck=\{false\}'));
  }
  assert.match(source, /autoCapitalize="off" autoCorrect="off"/);
});
