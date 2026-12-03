import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Pages Manager exposes native keyboard-operable page reorder controls", () => {
  assert.ok(source.includes('aria-label={`Move page ${page.title} up`}'));
  assert.ok(source.includes('aria-label={`Move page ${page.title} down`}'));
  assert.ok(source.includes("disabled={index === 0} onClick={() => movePage(index, -1)}"));
  assert.ok(source.includes("disabled={index === website.pages.length - 1} onClick={() => movePage(index, 1)}"));
  assert.ok(source.includes("Drag pages to reorder them, or use the up/down buttons."));
});

test("Section Manager exposes native keyboard-operable section reorder controls", () => {
  assert.ok(source.includes('aria-label={`Move ${section.type} section up`}'));
  assert.ok(source.includes('aria-label={`Move ${section.type} section down`}'));
  assert.ok(source.includes("disabled={index === 0} onClick={() => moveSection(index, -1)}"));
  assert.ok(source.includes("disabled={index === activePage.sections.length - 1} onClick={() => moveSection(index, 1)}"));
});

test("Page and section reorder controls are semantic native buttons in their manager regions", () => {
  const pagesHeading = source.indexOf("<h3>Pages Manager</h3>");
  const sectionsHeading = source.indexOf("<h3>Section Manager</h3>", pagesHeading);
  const reusableHeading = source.indexOf("<h4>Reusable Component Library</h4>", sectionsHeading);

  assert.ok(pagesHeading >= 0, "Pages Manager heading exists");
  assert.ok(sectionsHeading > pagesHeading, "Section Manager follows Pages Manager");
  assert.ok(reusableHeading > sectionsHeading, "Reusable Component Library follows Section Manager");

  const pageControls = source.slice(pagesHeading, sectionsHeading);
  const sectionControls = source.slice(sectionsHeading, reusableHeading);

  assert.ok(pageControls.includes('<button type="button"'));
  assert.ok(pageControls.includes('aria-label={`Move page ${page.title} up`}'));
  assert.ok(sectionControls.includes('<button type="button"'));
  assert.ok(sectionControls.includes('aria-label={`Move ${section.type} section up`}'));
});
