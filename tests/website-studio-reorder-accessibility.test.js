import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Pages Manager exposes native keyboard-operable page reorder controls", () => {
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\}/);
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\}/);
  assert.match(source, /disabled=\{index === 0\} onClick=\{\(\) => movePage\(index, -1\)\}/);
  assert.match(source, /disabled=\{index === website\.pages\.length - 1\} onClick=\{\(\) => movePage\(index, 1\)\}/);
  assert.match(source, /Drag pages to reorder them, or use the up\/down buttons\./);
});

test("Section Manager exposes native keyboard-operable section reorder controls", () => {
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section up\x60\}/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section down\x60\}/);
  assert.match(source, /disabled=\{index === 0\} onClick=\{\(\) => moveSection\(index, -1\)\}/);
  assert.match(source, /disabled=\{index === activePage\.sections\.length - 1\} onClick=\{\(\) => moveSection\(index, 1\)\}/);
});

test("Page and section reorder buttons use semantic native button elements", () => {
  const pageControls = source.slice(source.indexOf("Pages Manager"), source.indexOf("Section Manager"));
  const sectionControls = source.slice(source.indexOf("Section Manager"), source.indexOf("Preview"));
  assert.match(pageControls, /<button type="button"[^>]*aria-label=\{\x60Move page/);
  assert.match(sectionControls, /<button type="button"[^>]*aria-label=\{\x60Move \$\{section\.type\} section/);
});
