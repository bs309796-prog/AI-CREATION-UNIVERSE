import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  countUnbundledAssetReferences,
  countUnbundledNavigationReferences,
  countUnbundledStylesheetReferences,
  countUnbundledCssReferences,
  countRemovedSrcsetReferences
} from "../src/studio/html-import.js";

const editorSource = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function element(tagName, attributes = {}) {
  return {
    tagName,
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name) ? attributes[name] : null;
    }
  };
}

test("counts relative and ephemeral blob image/media paths before sanitization", () => {
  const elements = [
    element("IMG", { src: "assets/hero.webp" }),
    element("VIDEO", { poster: "./media/poster.jpg" }),
    element("SOURCE", { src: "https://cdn.example.com/video.mp4" }),
    element("IMG", { src: "data:image/png;base64,AAAA" }),
    element("IMG", { src: "blob:https://studio.example/temporary-image-id" }),
    element("AUDIO", { src: "" })
  ];
  assert.equal(countUnbundledAssetReferences(elements), 3);
});

test("counts relative and ephemeral blob page links but ignores external, contact and fragment links", () => {
  const links = [
    element("A", { href: "about.html" }),
    element("A", { href: "./services.html" }),
    element("A", { href: "https://example.com" }),
    element("A", { href: "mailto:hello@example.com" }),
    element("A", { href: "#contact" }),
    element("A", { href: "blob:https://studio.example/temporary-download-id" }),
    element("A", { href: "data:text/html,not-a-portable-page" }),
    element("A", { href: "https://user:password@example.com/private" })
  ];
  assert.equal(countUnbundledNavigationReferences(links), 5);
});

test("counts local stylesheet links but preserves external HTTPS stylesheets", () => {
  const links = [
    element("LINK", { rel: "stylesheet", href: "css/site.css" }),
    element("LINK", { rel: "preload", href: "fonts/site.woff2" }),
    element("LINK", { rel: "stylesheet", href: "https://cdn.example.com/site.css" }),
    element("LINK", { rel: "stylesheet", href: "https://user:password@cdn.example.com/private.css" })
  ];
  assert.equal(countUnbundledStylesheetReferences(links), 2);
});

test("counts relative and ephemeral blob CSS references, excluding portable URLs", () => {
  const css = [
    ".hero{background:url('../images/hero.webp')}",
    "@import 'theme.css';",
    ".logo{background:url(data:image/png;base64,AAAA)}",
    ".icon{background:url(#icon)}",
    ".remote{background:url(https://cdn.example.com/bg.jpg)}",
    ".temporary{background:url(blob:https://studio.example/temporary-image-id)}",
    ".credentialed{background:url(https://user:password@cdn.example.com/private.jpg)}",
    ".svg{background:url(data:image/svg+xml;base64,PHN2Zz4=)}",
    ".invalid{background:url(mailto:private@example.com)}",
    ".escaped-url{background:u\\72l(assets/escaped.webp)}",
    "@\\69mport 'theme.css';"
  ];
  assert.equal(countUnbundledCssReferences(css), 8);
});

test("HTML import records missing local references before sanitizing their attributes", () => {
  const start = editorSource.indexOf("function parseImportedExistingHTML");
  const end = editorSource.indexOf("export default function WebsiteStudio", start);
  assert.ok(start >= 0 && end > start, "HTML import parser must exist");
  const parser = editorSource.slice(start, end);
  const countIndex = parser.indexOf("countUnbundledAssetReferences");
  const sanitizeIndex = parser.indexOf("sanitizeImportedHtmlDocument");
  assert.ok(countIndex >= 0 && sanitizeIndex > countIndex, "asset references must be counted before the shared sanitizer removes unsafe or relative paths");
  assert.match(parser, /unbundledNavigationCount \?/);
  assert.match(parser, /unbundledStylesheetCount \?/);
  assert.match(parser, /unbundledCssReferenceCount \?/);
  assert.match(parser, /removedSrcsetCount \?/);
  assert.match(parser, /removedFormCount \?/);
});

test("counts responsive srcset attributes that single-file import removes", () => {
  const images = [
    element("IMG", { srcset: "hero-2x.webp 2x" }),
    element("SOURCE", { srcset: "video-720.mp4 720w" }),
    element("IMG", { src: "https://cdn.example.com/hero.webp" })
  ];
  assert.equal(countRemovedSrcsetReferences(images), 2);
});


test("counts video source and poster references independently", () => {
  const video = element("VIDEO", {
    src: "https://cdn.example.com/video.mp4",
    poster: "assets/poster.webp"
  });
  assert.equal(countUnbundledAssetReferences([video]), 1);
});


test("counts media sources rejected by the HTML import image-source sanitizer", () => {
  const references = [
    element("VIDEO", { src: "data:video/mp4;base64,AAAA" }),
    element("IMG", { src: "data:image/svg+xml;base64,PHN2Zz4=" }),
    element("IMG", { src: "https://user:password@cdn.example.com/hero.webp" }),
    element("IMG", { src: "https://cdn.example.com/safe.webp" })
  ];
  assert.equal(countUnbundledAssetReferences(references), 3);
});


test("counts CSS-escaped url() and @import references after token normalization", () => {
  const css = [
    ".hero{background:u\\72l('../images/hero.webp')}",
    "@\\69mport 'theme.css';"
  ];
  assert.equal(countUnbundledCssReferences(css), 2);
});
