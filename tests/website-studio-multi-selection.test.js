import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio supports modifier-based multi-selection of sections", () => {
  assert.match(editor, /const \[selectedSectionIds, setSelectedSectionIds\] = useState\(\[\]\)/);
  assert.match(editor, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(editor, /toggleWebsiteStudioSectionSelection\(selectedSectionIds, section\.id, activeSectionId\)/);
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
  assert.match(editor, /useEffect\(\(\) => \{\s*setSelectedSectionIds\(\[\]\);\s*\}, \[activePageId\]\)/);
});
