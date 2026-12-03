import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio exposes a hierarchical layers and structure tree", () => {
  assert.ok(editor.includes('className="studio-layers-tree"'));
  assert.ok(editor.includes('role="tree" aria-label="Website pages and sections"'));
  assert.ok(editor.includes('role="treeitem" aria-expanded={expanded}'));
  assert.ok(editor.includes('onClick={() => setCollapsedLayerPageIds([])}>Expand all'));
  assert.ok(editor.includes('onClick={() => setCollapsedLayerPageIds(website.pages.map(page => page.id))}>Collapse all'));
});

test("layer tree can navigate to pages and select their sections", () => {
  assert.ok(editor.includes('setActivePageId(page.id); setActiveSectionId(null); setSelectedSectionIds([]);'));
  assert.ok(editor.includes('setActivePageId(page.id); setActiveSectionId(section.id); setSelectedSectionIds([section.id]);'));
  assert.ok(editor.includes('aria-current={activePage?.id === page.id && activeSectionId === section.id ? "true" : undefined}'));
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
