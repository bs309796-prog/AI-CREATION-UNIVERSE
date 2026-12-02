import test from "node:test";
import assert from "node:assert/strict";
import {
  countUnbundledAssetReferences,
  countUnbundledNavigationReferences,
  countUnbundledStylesheetReferences,
  countUnbundledCssReferences
} from "../src/studio/html-import.js";

function element(tagName, attributes = {}) {
  return {
    tagName,
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name) ? attributes[name] : null;
    }
  };
}

test("counts relative image and media paths before sanitization", () => {
  const elements = [
    element("IMG", { src: "assets/hero.webp" }),
    element("VIDEO", { poster: "./media/poster.jpg" }),
    element("SOURCE", { src: "https://cdn.example.com/video.mp4" }),
    element("IMG", { src: "data:image/png;base64,AAAA" }),
    element("AUDIO", { src: "" })
  ];
  assert.equal(countUnbundledAssetReferences(elements), 2);
});

test("counts relative page links but ignores external, contact and fragment links", () => {
  const links = [
    element("A", { href: "about.html" }),
    element("A", { href: "./services.html" }),
    element("A", { href: "https://example.com" }),
    element("A", { href: "mailto:hello@example.com" }),
    element("A", { href: "#contact" })
  ];
  assert.equal(countUnbundledNavigationReferences(links), 2);
});

test("counts local stylesheet links but preserves external HTTPS stylesheets", () => {
  const links = [
    element("LINK", { rel: "stylesheet", href: "css/site.css" }),
    element("LINK", { rel: "preload", href: "fonts/site.woff2" }),
    element("LINK", { rel: "stylesheet", href: "https://cdn.example.com/site.css" })
  ];
  assert.equal(countUnbundledStylesheetReferences(links), 1);
});

test("counts relative CSS url and import references, excluding portable URLs", () => {
  const css = [
    ".hero{background:url('../images/hero.webp')}",
    "@import 'theme.css';",
    ".logo{background:url(data:image/png;base64,AAAA)}",
    ".icon{background:url(#icon)}",
    ".remote{background:url(https://cdn.example.com/bg.jpg)}"
  ];
  assert.equal(countUnbundledCssReferences(css), 2);
});
