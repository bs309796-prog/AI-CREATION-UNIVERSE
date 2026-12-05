import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio exposes hierarchical layers through native nested lists", () => {
  assert.ok(editor.includes('className="studio-layers-tree"'));
  assert.ok(editor.includes('<ul aria-label="Website pages and sections"'));
  assert.ok(editor.includes('<ul style={{ listStyle: "none", paddingLeft: 30, margin: "4px 0" }}>'));
  assert.ok(!editor.includes('role="tree"'));
  assert.ok(!editor.includes('role="treeitem"'));
  assert.ok(editor.includes('<li key={page.id} style={{ margin: "4px 0" }}>'));
  assert.ok(editor.includes('onClick={() => setCollapsedLayerPageIds([])}>Expand all'));
  assert.ok(editor.includes('onClick={() => setCollapsedLayerPageIds(website.pages.map(page => page.id))}>Collapse all'));
});

test("layers navigation can select pages and multi-select sections", () => {
  assert.ok(editor.includes('setActivePageId(page.id); setActiveSectionId(null); setSelectedSectionIds([]);'));
  assert.ok(editor.includes('setActivePageId(page.id);'));
  assert.ok(editor.includes('setActiveSectionId(section.id);'));
  assert.ok(editor.includes('const selectSectionInPage = (pageId, sectionId, multiSelect = false) => {'));
  assert.ok(editor.includes('const samePage = activePageId === pageId;'));
  assert.ok(editor.includes('if (multiSelect && samePage)'));
  assert.ok(editor.includes('selectSectionInPage(page.id, section.id, event.ctrlKey || event.metaKey)'));
  assert.ok(editor.includes('event.code === "Space"'));
  assert.ok(editor.includes('aria-pressed={activePage?.id === page.id && selectedSectionIds.includes(section.id)}'));
  assert.ok(editor.includes('aria-label={`Select ${section.type} section ${section.title || "Untitled"} on ${page.title}`}'));
});

test("layer tree expansion is independently controlled per page", () => {
  assert.ok(editor.includes('const [collapsedLayerPageIds, setCollapsedLayerPageIds] = useState([]);'));
  assert.ok(editor.includes('setCollapsedLayerPageIds(current => expanded ? [...current, page.id] : current.filter(id => id !== page.id))'));
});

test("layers tree exposes accessible page and section reorder controls", () => {
  assert.ok(editor.includes('aria-label={`Move page ${page.title} up`}'));
  assert.ok(editor.includes('aria-label={`Move page ${page.title} down`}'));
  assert.ok(editor.includes('aria-label={`Move ${section.title || section.type} up in layers`}'));
  assert.ok(editor.includes('aria-label={`Move ${section.title || section.type} down in layers`}'));
  assert.ok(editor.includes('onClick={() => movePage(pageIndex, -1)}'));
  assert.ok(editor.includes('onClick={() => moveSection(sectionIndex, -1)}'));
  assert.ok(editor.includes('disabled={activePage?.id !== page.id || sectionIndex === 0}'));
});

test("deleting a section removes it from the Layers multi-selection", () => {
  const start = editor.indexOf("const removeSection =");
  const end = editor.indexOf("const duplicateSection", start);
  assert.ok(start >= 0 && end > start, "remove section handler must exist");
  const handler = editor.slice(start, end);
  assert.match(handler, /removeWebsiteStudioSectionFromSelection\(selectedSectionIds, sectionId, activeSectionId\)/);
  assert.match(handler, /setSelectedSectionIds\(selection\.selectedSectionIds\)/);
  assert.match(handler, /if \(activeSectionId === sectionId\) setActiveSectionId\(selection\.activeSectionId\)/);
});
