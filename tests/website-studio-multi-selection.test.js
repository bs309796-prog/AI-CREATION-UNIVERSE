import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio supports modifier-based multi-selection of sections", () => {
  assert.match(editor, /const \[selectedSectionIds, setSelectedSectionIds\] = useState\(\[\]\)/);
  assert.match(editor, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(editor, /toggleWebsiteStudioSectionSelection\(selectedSectionIds, sectionId, activeSectionId\)/);
  assert.match(editor, /selectSectionInPage\(page\.id, section\.id, event\.ctrlKey \|\| event\.metaKey\)/);
  assert.match(editor, /selectedSectionIds\.includes\(section\.id\)/);
});

test("multi-section alignment is disabled until at least two sections are selected", () => {
  assert.match(editor, /const alignSelectedSections = textAlign =>/);
  assert.match(editor, /selectedSectionIds\.length < 2/);
  assert.match(editor, /Align left/);
  assert.match(editor, /Align center/);
  assert.match(editor, /Align right/);
  assert.match(editor, /updateWebsiteLinkedComponent\(next, pageId, sectionId, \{ textAlign \}\)/);
});

test("changing active page clears prior multi-selection", () => {
  assert.match(editor, /useEffect\(\(\) => \{\s*if \(preserveSectionSelectionPageRef\.current === activePageId\)[\s\S]*?setSelectedSectionIds\(\[\]\);\s*\}, \[activePageId\]\)/);
  assert.match(editor, /setActivePageId\(page\.id\); setActiveSectionId\(null\); setSelectedSectionIds\(\[\]\);/);
});


test("multi-section selection is keyboard accessible with Control or Meta plus Space", () => {
  assert.match(editor, /const selectSectionInPage = \(pageId, sectionId, multiSelect = false\) =>/);
  assert.equal((editor.match(/aria-keyshortcuts="Control\+Space Meta\+Space"/g) || []).length, 2);
  assert.equal((editor.match(/event\.code === "Space"/g) || []).length, 2);
  assert.equal((editor.match(/event\.preventDefault\(\);\s*selectSectionInPage\([^;]+, true\);/g) || []).length, 2);
  assert.match(editor, /Ctrl\/Cmd-click or press Ctrl\/Cmd\+Space/);
});


test("selecting a layer on another page preserves that section as selected", () => {
  assert.match(editor, /const preserveSectionSelectionPageRef = useRef\(null\)/);
  assert.match(editor, /const samePage = activePageId === pageId/);
  assert.match(editor, /if \(!samePage\) preserveSectionSelectionPageRef\.current = pageId/);
  assert.match(editor, /if \(preserveSectionSelectionPageRef\.current === activePageId\) \{\s*preserveSectionSelectionPageRef\.current = null;\s*return;/);
  assert.match(editor, /setSelectedSectionIds\(\[sectionId\]\)/);
});

test("adding, inserting and duplicating a section synchronize the active editor target with selection", () => {
  assert.match(editor, /updatePage\(activePage\.id, \{ sections: \[\.\.\.activePage\.sections, section\]\s*\}\);\s*setActiveSectionId\(section\.id\);\s*setSelectedSectionIds\(\[section\.id\]\);/);
  assert.match(editor, /setActiveSectionId\(section\.id\);\s*setSelectedSectionIds\(\[section\.id\]\);\s*setMessage\(\"Reusable component inserted into the selected page\.\"/);
  assert.match(editor, /setActiveSectionId\(duplicate\.id\);\s*setSelectedSectionIds\(\[duplicate\.id\]\);/);
});

test("clicking a rendered preview section makes it the sole active selection", () => {
  assert.match(editor, /<section key=\{section\.id\} tabIndex=\{0\} aria-label=\{`Select \\$\{section\.title \\|\\| section\.type\} section in Preview`\}\\s*onClick=\{\(\) => \{ setActiveSectionId\(section\.id\); setSelectedSectionIds\(\[section\.id\]\); \}\}/);
});

test("applying a template clears stale section selection", () => {
  assert.match(editor, /setActiveSectionId\(null\);\s*setSelectedSectionIds\(\[\]\);\s*setMessage\(/);
});
