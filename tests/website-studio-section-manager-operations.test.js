import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function functionBody(name, nextName) {
  const start = editor.indexOf(`const ${name} =`);
  assert.notEqual(start, -1, `${name} handler must exist`);
  const end = nextName ? editor.indexOf(`const ${nextName} =`, start + 1) : -1;
  return editor.slice(start, end < 0 ? editor.length : end);
}

test("Section Manager adds bounded sections with unique IDs and starter content", () => {
  const body = functionBody("addSection", "removeSection");
  assert.match(body, /activePage\.sections\.length\s*>=\s*20/);
  assert.match(body, /createUniqueSectionId\(activePage\.sections/);
  assert.match(body, /type,\s*title:/);
  assert.match(body, /subtitle:\s*"Write a short subtitle here\."/);
  assert.match(body, /content:\s*"Add your content here\."/);
  assert.match(body, /updatePage\(activePage\.id,\s*\{\s*sections:/);
  assert.match(body, /setActiveSectionId\(section\.id\)/);
});

test("Section Manager edits the selected section through linked-component-aware updates", () => {
  const body = functionBody("updateSection", "useSelectedMediaAsset");
  assert.match(body, /if\s*\(!activePage\)\s*return/);
  assert.match(body, /updateWebsiteLinkedComponent\(current,\s*pageId,\s*sectionId,\s*changes\)/);
});

test("Section Manager duplicate creates a new independent section immediately after its source", () => {
  const body = functionBody("duplicateSection", "movePage");
  assert.match(body, /activePage\.sections\.length\s*>=\s*20/);
  assert.match(body, /findIndex\(section\s*=>\s*section\.id\s*===\s*sectionId\)/);
  assert.match(body, /createUniqueSectionId\(activePage\.sections/);
  assert.match(body, /linkedComponentId:\s*""/);
  assert.match(body, /items:\s*Array\.isArray\(source\.items\)\s*\?\s*\[\.\.\.source\.items\]/);
  assert.match(body, /sections\.splice\(sourceIndex\s*\+\s*1,\s*0,\s*duplicate\)/);
  assert.match(body, /setActiveSectionId\(duplicate\.id\)/);
});

test("Section Manager delete requires confirmation and updates selection safely", () => {
  const body = functionBody("removeSection", "duplicateSection");
  assert.match(body, /window\.confirm/);
  assert.match(body, /pendingManagerFocusRef\.current\s*=\s*"ws-section-manager-heading"/);
  assert.match(body, /sections:\s*activePage\.sections\.filter\(s\s*=>\s*s\.id\s*!==\s*sectionId\)/);
  assert.match(body, /removeWebsiteStudioSectionFromSelection/);
  assert.match(body, /setActiveSectionId\(selection\.activeSectionId\)/);
});

test("Section Manager button and drag reorder operations share guarded lossless reorder logic", () => {
  const buttonMove = functionBody("moveSection", "onSectionDrop");
  assert.match(buttonMove, /target\s*=\s*index\s*\+\s*direction/);
  assert.match(buttonMove, /reorderSectionById\(activePage\.sections,\s*movedSection\?\.id,\s*target\)/);
  assert.match(buttonMove, /updatePage\(activePage\.id,\s*\{\s*sections:\s*reordered\.sections\s*\}\)/);

  const dragMove = functionBody("onSectionDrop", "generateWebsite");
  assert.match(dragMove, /application\/x-acu-section-id/);
  assert.match(dragMove, /if\s*\(!draggedSectionId\s*\|\|\s*!activePage\)\s*return/);
  assert.match(dragMove, /reorderSectionById\(activePage\.sections,\s*draggedSectionId,\s*targetIndex\)/);
  assert.match(dragMove, /if\s*\(!reordered\.movedSection\)\s*return/);
  assert.match(dragMove, /updatePage\(activePage\.id,\s*\{\s*sections:\s*reordered\.sections\s*\}\)/);
});

test("Section Manager exposes accessible add, duplicate, delete and reorder controls", () => {
  const start = editor.indexOf('id="ws-section-manager-heading"');
  const end = editor.indexOf('id="ws-section-reorder-help"', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const manager = editor.slice(start, end + 250);
  assert.match(manager, /className="studio-section-name" type="button" draggable/);
  assert.match(manager, /onDragStart=\{event => \{/);
  assert.match(manager, /setData\("application\/x-acu-section-id", section\.id\)/);
  assert.match(manager, /onDragOver=\{event => \{/);
  for (const text of ["ws-add-section-type", "Duplicate section", "Delete section", "Move section up", "Move section down"]) {
    assert.ok(manager.includes(text), `Section Manager must expose ${text}`);
  }
});
