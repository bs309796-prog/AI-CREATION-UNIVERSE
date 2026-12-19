import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Pages Manager exposes native keyboard-operable page reorder controls", () => {
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\}/);
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\}/);
  assert.match(source, /disabled=\{index === 0\} onClick=\{\(\) => movePage\(index, -1\)\}/);
  assert.match(source, /disabled=\{index === website\.pages\.length - 1\} onClick=\{\(\) => movePage\(index, 1\)\}/);
  assert.match(source, /Drag pages to reorder them, or use the labelled Move page up\/down buttons for keyboard and touch-friendly reordering\./);
});

test("Section Manager exposes native keyboard-operable section reorder controls", () => {
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section up\x60\}/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section down\x60\}/);
  assert.match(source, /disabled=\{index === 0\} onClick=\{\(\) => moveSection\(index, -1\)\}/);
  assert.match(source, /disabled=\{index === activePage\.sections\.length - 1\} onClick=\{\(\) => moveSection\(index, 1\)\}/);
});

test("Page and section reorder controls use semantic native button elements", () => {
  const pageStart = source.indexOf('id="ws-pages-manager-heading"');
  const sectionStart = source.indexOf('id="ws-section-manager-heading"');
  const reusableStart = source.indexOf("<h4>Reusable Component Library</h4>", sectionStart);
  assert.ok(pageStart >= 0 && sectionStart > pageStart && reusableStart > sectionStart, "manager boundaries must exist in source");
  const pageControls = source.slice(pageStart, sectionStart);
  const sectionControls = source.slice(sectionStart, reusableStart);
  assert.match(pageControls, /<button type="button"[^>]*aria-label=\{\x60Move page/);
  assert.match(sectionControls, /<button type="button"[^>]*aria-label=\{\x60Move \$\{section\.type\} section/);
});

test("deleting a non-selected section preserves the active section selection", () => {
  const start = source.indexOf("const removeSection");
  const end = source.indexOf("const duplicateSection", start);
  assert.ok(start >= 0 && end > start, "section removal handler must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /removeWebsiteStudioSectionFromSelection\(selectedSectionIds, sectionId, activeSectionId\)/);
  assert.match(handler, /if \(activeSectionId === sectionId\) setActiveSectionId\(selection\.activeSectionId\)/);
});

test("Section Manager exposes multi-selection state to assistive technology", () => {
  assert.match(source, /aria-pressed=\{selectedSectionIds\.includes\(section\.id\)\}/);
});

test("page and section move buttons reference their keyboard and touch instructions", () => {
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section up\x60\} aria-describedby="ws-section-reorder-help"/);
});


test("page and section reorder actions announce the completed position through the live feedback region", () => {
  assert.match(source, /setMessage\(\x60\$\{movedPage\.title\} moved to position \$\{target \+ 1\} of \$\{pages\.length\}\.\x60\)/);
  assert.match(source, /setMessage\(\x60\$\{moved\.title\} moved to position \$\{targetIndex \+ 1\} of \$\{pages\.length\}\.\x60\)/);
  assert.match(source, /setMessage\(\x60\$\{reordered\.movedSection\.title \|\| reordered\.movedSection\.type\} moved to position \$\{target \+ 1\} of \$\{reordered\.sections\.length\}\.\x60\)/);
  assert.match(source, /role=\{messageSeverity === "error" \? "alert" : "status"\} aria-live=\{messageSeverity === "error" \|\| messageSeverity === "warning" \? "assertive" : "polite"\}/);
});

test("reorder live feedback is atomic so assistive technology receives each complete update", () => {
  assert.match(source, /aria-atomic="true" data-feedback-severity=\{messageSeverity\}/);
});
