import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Pages Manager clears stale section selection when switching pages", () => {
  const pagesManagerStart = editor.indexOf('id="ws-pages-manager-heading"');
  const pagesManagerEnd = editor.indexOf('id="ws-page-reorder-help"', pagesManagerStart);
  assert.notEqual(pagesManagerStart, -1, "Pages Manager should exist");
  assert.notEqual(pagesManagerEnd, -1, "Pages Manager reorder help should exist");
  const pagesManager = editor.slice(pagesManagerStart, pagesManagerEnd);
  assert.ok(
    pagesManager.includes("setActivePageId(page.id); setActiveSectionId(null); setSelectedSectionIds([]);"),
    "changing pages must clear the active section and multi-selection"
  );
});
