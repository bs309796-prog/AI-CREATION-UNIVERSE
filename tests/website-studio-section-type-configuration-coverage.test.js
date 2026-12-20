import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WEBSITE_SECTION_TYPES } from "../src/studio/website-normalization.js";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("all registered section types are exposed in both Add Section and Edit Section controls", () => {
  assert.equal(WEBSITE_SECTION_TYPES.length, 19);
  assert.equal(new Set(WEBSITE_SECTION_TYPES).size, WEBSITE_SECTION_TYPES.length);
  for (const type of WEBSITE_SECTION_TYPES) {
    assert.ok(editor.includes(`{SECTION_TYPES.map(type => <option key={type} value={type}>`), "section options must be generated from the shared registry");
    assert.ok(editor.includes(`type === "${type}"`) || editor.includes(`type !== "${type}"`) ||
      editor.includes(`"${type}"`), `registered type ${type} must be referenced by the editor/renderer`);
  }
  assert.match(editor, /id="ws-add-section-type"/);
  assert.match(editor, /id="ws-section-type"/);
});

test("every section type is covered by a generated website renderer branch", () => {
  const rendererStart = editor.indexOf("const sections = page.sections.map(section => {");
  const rendererEnd = editor.indexOf("return `<!DOCTYPE html>", rendererStart);
  assert.notEqual(rendererStart, -1, "generated section renderer must exist");
  assert.notEqual(rendererEnd, -1, "generated HTML boundary must exist");
  const renderer = editor.slice(rendererStart, rendererEnd);
  const renderedTypes = new Set([
    "hero",
    "products", "blog",
    "features", "services", "gallery", "team", "testimonials", "pricing", "faq", "stats",
    "login", "register",
    "contact", "form",
    "cta", "image", "footer"
  ]);
  assert.deepEqual([...renderedTypes].sort(), WEBSITE_SECTION_TYPES.filter(type => type !== "about").sort());
  for (const type of WEBSITE_SECTION_TYPES.filter(type => type !== "about")) {
    assert.ok(renderer.includes(`"${type}"`), `renderer must handle ${type}`);
  }
  assert.match(renderer, /return `<section class="\$\{section\.type\}-section"/, "about and future generic content sections use the safe generic section renderer");
});

test("common section design and content configuration controls are present", () => {
  for (const id of [
    "ws-section-title", "ws-section-subtitle", "ws-section-content",
    "ws-section-background", "ws-section-background-token",
    "ws-section-text-color", "ws-section-text-token", "ws-section-text-align",
    "ws-section-padding-y", "ws-section-padding-y-exact",
    "ws-section-corner-radius", "ws-section-corner-radius-exact", "ws-section-shadow",
    "ws-section-button-text", "ws-section-button-url",
    "ws-section-image-upload", "ws-section-image-url", "ws-section-icon-url",
    "ws-section-video-url", "ws-section-audio-url"
  ]) assert.ok(editor.includes(`id="${id}"`), `missing configuration control: ${id}`);
});

test("hero, catalog, form/auth and media-specific settings are represented", () => {
  for (const id of [
    "ws-hero-overlay-opacity", "ws-hero-overlay-opacity-exact", "ws-hero-image-position",
    "ws-section-image-alt", "ws-section-video-caption", "ws-section-video-captions-url",
    "ws-section-video-captions-language", "ws-section-audio-caption"
  ]) assert.ok(editor.includes(`id="${id}"`), `missing specialised control: ${id}`);
  assert.match(editor, /activeSection\.type === "products" \? "Products/);
  assert.match(editor, /activeSection\.type === "blog" \? "Articles/);
  assert.match(editor, /activeSection\.type === "hero" &&/);
  assert.match(editor, /\["contact", "form"\]\.includes\(activeSection\.type\)/);
  assert.match(editor, /section\\.type === "login" \\|\\| section\\.type === "register"/);
  assert.match(editor, /Maximum 12 items per section/);
});
